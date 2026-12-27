import { L } from '../core/i18n'
import { classify, type RGB } from '../core/classify'
import { getPuzzle, type PuzzleId } from '../core/puzzle'
import { centroid, facePolys, shrink, sides } from './face'
import { h } from './dom'

const BOX = 480 // working resolution of the square camera picture
const INSET = 0.12

/** Guided side-by-side scan. Calls back with one colour per sticker. */
export function scanner(id: PuzzleId, done: (colors: string[], unsure: number[]) => void): { el: HTMLElement; stop: () => void } {
  const p = getPuzzle(id), order = sides(id), per = p.stickers.length / p.faces.length
  const samples: (RGB[] | null)[] = p.faces.map(() => null)
  let at = 0, stream: MediaStream | null = null, stopped = false
  const video = h('video', { playsinline: true, muted: true, autoplay: true }); video.muted = true
  const overlay = h('div', { class: 'overlay' }), work = h('canvas', { width: BOX, height: BOX }), ctx = work.getContext('2d', { willReadFrequently: true })!
  const msg = h('p', { class: 'scan-msg' }), title = h('h3'), how = h('p'), dots = h('div', { class: 'scan-dots' })
  const shoot = h('button', { class: 'btn primary', onclick: () => capture(video, video.videoWidth, video.videoHeight) }, L('Take this side', 'Seite aufnehmen'))
  const file = h('input', { type: 'file', accept: 'image/*', capture: 'environment', class: 'visually-hidden', id: 'scan-file', onchange: async () => {
    const f = file.files?.[0]; file.value = ''; if (!f) return
    try { const b = await createImageBitmap(f); capture(b, b.width, b.height); b.close() } catch { say(L('That file could not be read as a picture. Try another one.', 'Diese Datei ließ sich nicht als Bild lesen. Versuch eine andere.')) }
  } })
  const back = h('button', { class: 'btn quiet', onclick: () => { if (at) { at--; samples[order[at].face] = null; show() } } }, L('Redo last side', 'Letzte Seite wiederholen'))
  const frame = h('div', { class: 'camera' }, video, overlay)
  const el = h('div', { class: 'scan' }, frame, h('div', { class: 'scan-side' }, dots, title, how, msg, h('div', { class: 'row' }, shoot, h('label', { class: 'btn', for: 'scan-file' }, L('Use a photo', 'Foto verwenden')), file, back)))
  const say = (t: string) => { msg.textContent = t }

  /** Sticker outlines inside the square picture, in 0..1. */
  const outline = (face: number) => { const { size, polys } = facePolys(p, face), k = (1 - 2 * INSET) / Math.max(...size), ox = (1 - size[0] * k) / 2, oy = (1 - size[1] * k) / 2; return polys.map(q => q.map(([x, y]) => [ox + x * k, oy + y * k] as [number, number])) }

  function show() {
    const s = order[at]
    title.textContent = L(`${s.name} side (${at + 1} of ${order.length})`, `${s.name} (${at + 1} von ${order.length})`); how.innerHTML = s.how; back.disabled = at === 0
    overlay.innerHTML = `<svg viewBox="0 0 1 1">${outline(s.face).map(q => `<polygon points="${shrink(q, 0.9).map(v => v.join()).join(' ')}"/>`).join('')}</svg>`
    dots.replaceChildren(...order.map((o, i) => {
      const sm = samples[o.face], { size, polys } = facePolys(p, o.face)
      return h('span', { class: 'scan-dot' + (i === at ? ' on' : ''), title: o.name, html: `<svg viewBox="-.05 -.05 ${size[0] + .1} ${size[1] + .1}">${polys.map((q, j) => `<polygon points="${shrink(q, .9).map(v => v.join()).join(' ')}" fill="${sm ? `rgb(${sm[j].map(Math.round).join()})` : 'none'}"/>`).join('')}</svg>` })
    }))
  }
  function capture(src: CanvasImageSource, w: number, hh: number) {
    if (!w || !hh) return say(L('The camera is not ready yet. Give it a second.', 'Die Kamera ist noch nicht bereit. Warte einen Moment.'))
    const m = Math.min(w, hh); ctx.drawImage(src, (w - m) / 2, (hh - m) / 2, m, m, 0, 0, BOX, BOX)
    const face = order[at].face
    samples[face] = outline(face).map(q => {
      const [cx, cy] = centroid(q).map(x => Math.round(x * BOX)), edge = Math.hypot(q[1][0] - q[0][0], q[1][1] - q[0][1]) * BOX, r = Math.max(2, Math.round(edge * (p.isCube ? 0.2 : 0.13)))
      const d = ctx.getImageData(cx - r, cy - r, 2 * r + 1, 2 * r + 1).data, ch: number[][] = [[], [], []]
      for (let i = 0; i < d.length; i += 4) for (let k = 0; k < 3; k++) ch[k].push(d[i + k])
      return ch.map(a => a.sort((x, y) => x - y)[a.length >> 1]) as RGB // median ignores glare and logos
    })
    frame.classList.remove('flash'); void frame.offsetWidth; frame.classList.add('flash'); say('')
    if (++at < order.length) return show()
    at = order.length - 1; show()
    const all: RGB[] = []; samples.forEach((s, f) => s!.forEach((c, j) => { all[f * per + j] = c }))
    const r = classify(p, all); stop(); done(r.colors, r.unsure)
  }
  function stop() { stopped = true; stream?.getTracks().forEach(t => t.stop()); stream = null }
  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) { shoot.disabled = true; frame.classList.add('nocam'); return say(L('Live camera needs a secure (https) page. You can still take a photo of each side with “Use a photo”.', 'Die Live-Kamera braucht eine sichere Seite (https). Du kannst trotzdem mit „Foto verwenden“ von jeder Seite ein Foto machen.')) }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' }, width: { ideal: 1280 }, height: { ideal: 960 } }, audio: false })
      if (stopped) return s.getTracks().forEach(t => t.stop())
      stream = s; video.srcObject = s; await video.play().catch(() => {})
    } catch (e) {
      shoot.disabled = true; frame.classList.add('nocam')
      say((e as Error).name === 'NotAllowedError' ? L('The browser blocked the camera. Allow it in the site settings, or use a photo of each side.', 'Der Browser hat die Kamera blockiert. Erlaube sie in den Website-Einstellungen oder nimm ein Foto von jeder Seite.') : L('No camera found. You can use a photo of each side instead.', 'Keine Kamera gefunden. Du kannst stattdessen ein Foto von jeder Seite nehmen.'))
    }
  }
  show(); void start()
  return { el, stop }
}
