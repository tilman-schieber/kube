import { L } from '../core/i18n'
import { getPuzzle, type Puzzle, type PuzzleId, type V2 } from '../core/puzzle'
import { HEX } from './dom'

const H = 3 * Math.sqrt(3) / 2
/** Flat outline of one side as you see it when it faces you. Returns polygons in a [w,h] box. */
export function facePolys(p: Puzzle, face: number): { size: V2; polys: V2[][] } {
  const per = p.stickers.length / p.faces.length, st = p.stickers.slice(face * per, (face + 1) * per)
  if (p.isCube) { const n = p.n; return { size: [n, n], polys: st.map((_, i) => { const r = Math.floor(i / n), c = i % n; return [[c, r], [c + 1, r], [c + 1, r + 1], [c, r + 1]] as V2[] }) } }
  // Triangle sides: front, right, left stand on their base; the bottom hangs from its front edge.
  const T: V2[] = p.faces[face].name === 'D' ? [[1.5, H], [3, 0], [0, 0]] : [[1.5, 0], [0, H], [3, H]]
  const polys: V2[][] = []
  const at = (r: number, c: number): V2 => [0, 1].map(k => T[0][k] + (T[1][k] - T[0][k]) * (r - c) / 3 + (T[2][k] - T[0][k]) * c / 3) as V2
  for (let r = 0; r < 3; r++) for (let k = 0; k < 2 * r + 1; k++) { const c = k >> 1; polys.push((k % 2 === 0 ? [[r, c], [r + 1, c], [r + 1, c + 1]] : [[r, c], [r + 1, c + 1], [r, c + 1]]).map(([a, b]) => at(a, b))) }
  return { size: [3, H], polys }
}
export const centroid = (q: V2[]): V2 => [0, 1].map(k => q.reduce((a, v) => a + v[k], 0) / q.length) as V2
export const shrink = (q: V2[], k: number) => { const c = centroid(q); return q.map(v => [c[0] + (v[0] - c[0]) * k, c[1] + (v[1] - c[1]) * k] as V2) }
const pts = (q: V2[]) => q.map(v => v.map(n => n.toFixed(3)).join()).join(' ')

export function faceSvg(p: Puzzle, face: number, colors: (string | null)[], opt: { bad?: Set<number>; cursor?: number } = {}) {
  const { size, polys } = facePolys(p, face), base = face * polys.length, k = p.isCube ? 0.88 : 0.8
  return `<svg viewBox="-0.08 -0.08 ${size[0] + 0.16} ${size[1] + 0.16}">` + polys.map((q, j) => {
    const i = base + j, c = colors[i]
    return `<polygon points="${pts(shrink(q, 1.02))}" fill="#17201f" data-i="${i}"/><polygon class="cell${c ? '' : ' empty'}${opt.bad?.has(i) ? ' bad' : ''}${opt.cursor === i ? ' cursor' : ''}" points="${pts(shrink(q, k))}" ${c ? `fill="${HEX[c]}"` : ''} data-i="${i}"/>`
  }).join('') + '</svg>'
}
/** Unfolded overview of all sides. */
export function netSvg(p: Puzzle, colors: (string | null)[], active: number, bad: Set<number>) {
  const [w, hh] = p.netSize, per = p.stickers.length / p.faces.length
  const draw = (f: number) => {
    const st = p.stickers.slice(f * per, (f + 1) * per), k = p.isCube ? 0.86 : 0.74
    // One clean outline around the whole side: a square, or the three tips of a triangle.
    const all = st.flatMap(s => s.net), mid = centroid(all), far = (q: V2) => Math.hypot(q[0] - mid[0], q[1] - mid[1]), reach = Math.max(...all.map(far))
    const rim = all.filter((q, i) => far(q) > reach - 0.05 && all.findIndex(o => Math.hypot(o[0] - q[0], o[1] - q[1]) < 0.05) === i).sort((a, b) => Math.atan2(a[1] - mid[1], a[0] - mid[0]) - Math.atan2(b[1] - mid[1], b[0] - mid[0]))
    return `<g data-face="${f}" class="netface${f === active ? ' on' : ''}"><polygon class="rim" points="${pts(rim)}"/>${st.map(s => `<polygon class="plate" points="${pts(shrink(s.net, 1.03))}" fill="#17201f"/>`).join('')}${st.map((s, j) => {
      const i = f * per + j, c = colors[i]
      return `<polygon class="cell${c ? '' : ' empty'}${bad.has(i) ? ' bad' : ''}" points="${pts(shrink(s.net, k))}" ${c ? `fill="${HEX[c]}"` : ''}/>`
    }).join('')}</g>`
  }
  // The active side goes last so that its outline stays on top.
  return `<svg viewBox="-0.2 -0.2 ${w + 0.4} ${hh + 0.4}">${p.faces.map((_, f) => f).sort((a, b) => +(a === active) - +(b === active)).map(draw).join('')}</svg>`
}

export interface Side { face: number; name: string; how: string }
/** Order and holding instructions shared by painting and scanning. */
export function sides(id: PuzzleId): Side[] {
  const p = getPuzzle(id), f = (n: string) => p.faces.findIndex(x => x.name === n), odd = p.n % 2 === 1
  if (!p.isCube) return [
    { face: f('F'), name: L('Front', 'Vorderseite'), how: L('Stand the Pyraminx on one side, a flat side facing you. Use yellow as the bottom if you can.', 'Stell den Pyraminx auf eine Seite, eine flache Seite zu dir. Nimm wenn möglich Gelb als Boden.') },
    { face: f('R'), name: L('Right', 'Rechte Seite'), how: L('Keep it standing and turn it to the left until the next side faces you.', 'Lass ihn stehen und dreh ihn nach links, bis die nächste Seite zu dir zeigt.') },
    { face: f('L'), name: L('Left', 'Linke Seite'), how: L('Turn it to the left once more. This is the last standing side.', 'Dreh ihn noch einmal nach links. Das ist die letzte stehende Seite.') },
    { face: f('D'), name: L('Bottom', 'Unterseite'), how: L('Turn it back to the front side, then tip it backwards until the bottom faces you, point down.', 'Dreh ihn zurück zur Vorderseite und kipp ihn dann nach hinten, bis die Unterseite zu dir zeigt, Spitze nach unten.') },
  ]
  const c = (a: string, b: string) => odd ? a : b
  return [
    { face: f('F'), name: L('Front', 'Vorderseite'), how: c(L('Hold the cube with the <b>white centre on top</b> and the <b>green centre facing you</b>.', 'Halte den Würfel mit dem <b>weißen Zentrum oben</b> und dem <b>grünen Zentrum zu dir</b>.'), L('Hold the cube any way you like. The side facing you is the front; remember which one is on top.', 'Halte den Würfel, wie du willst. Die Seite, die zu dir zeigt, ist die Vorderseite; merk dir, welche oben ist.')) },
    { face: f('R'), name: L('Right', 'Rechte Seite'), how: L('Keep the top on top and turn the whole cube to the left, so the right side faces you.', 'Oben bleibt oben: Dreh den ganzen Würfel nach links, sodass die rechte Seite zu dir zeigt.') + c(L(' Its centre is red.', ' Ihr Zentrum ist rot.'), '') },
    { face: f('B'), name: L('Back', 'Rückseite'), how: L('Turn it to the left again.', 'Dreh ihn noch einmal nach links.') + c(L(' The centre is blue.', ' Das Zentrum ist blau.'), '') },
    { face: f('L'), name: L('Left', 'Linke Seite'), how: L('And once more to the left.', 'Und noch einmal nach links.') + c(L(' The centre is orange.', ' Das Zentrum ist orange.'), '') },
    { face: f('U'), name: L('Top', 'Oberseite'), how: L('Turn to the left one last time, back to the front side. Now tip the cube towards you, so the top faces you.', 'Dreh ihn ein letztes Mal nach links, zurück zur Vorderseite. Kipp ihn jetzt zu dir, sodass die Oberseite zu dir zeigt.') + c(L(' You see the white centre, with green below it.', ' Du siehst das weiße Zentrum, Grün liegt darunter.'), '') },
    { face: f('D'), name: L('Bottom', 'Unterseite'), how: L('Back to the front side, then tip the cube away from you until the bottom faces you.', 'Zurück zur Vorderseite. Kipp den Würfel dann von dir weg, bis die Unterseite zu dir zeigt.') + c(L(' You see the yellow centre, with green above it.', ' Du siehst das gelbe Zentrum, Grün liegt darüber.'), '') },
  ]
}
