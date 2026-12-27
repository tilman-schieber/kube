import { L } from '../core/i18n'
import { applyAlg, getPuzzle, isSolved, scramble, type PuzzleId } from '../core/puzzle'
import { fixRotations, validate } from '../core/validate'
import { COLOR_NAMES } from '../solve/ctx'
import { HEX, h } from './dom'
import { faceSvg, netSvg, sides } from './face'
import { scanner } from './scan'
import { pretty } from './words'

export type Tab = 'paint' | 'scan' | 'scramble'
export function blank(id: PuzzleId): (string | null)[] {
  const p = getPuzzle(id), n = p.n
  return p.stickers.map((s, i) => p.isCube && n % 2 && i % (n * n) === (n * n - 1) / 2 ? p.solved[s.face * n * n] : null)
}
/** Screen for telling the app what the puzzle looks like. */
export function setupScreen(id: PuzzleId, initial: (string | null)[] | null, tab: Tab, save: (c: (string | null)[]) => void, next: (c: string[]) => void): { el: HTMLElement; stop: () => void } {
  const p = getPuzzle(id), order = sides(id), per = p.stickers.length / p.faces.length
  let colors = initial?.length === p.stickers.length ? initial.slice() : blank(id), active = p.colors[0] as string, si = 0, scan: ReturnType<typeof scanner> | null = null
  let unsure = new Set<number>(), notice = '', painting = false, cursor = -1, timer = 0
  const past: (string | null)[][] = []
  const body = h('div', { class: 'setup-body' }), off = new AbortController()
  const fixed = (i: number) => p.isCube && p.n % 2 === 1 && i % (p.n * p.n) === (p.n * p.n - 1) / 2

  const names: [Tab, string, string][] = [['paint', L('Paint it', 'Ausmalen'), L('Paint', 'Ausmalen')], ['scan', L('Scan with camera', 'Mit Kamera scannen'), L('Scan', 'Scannen')], ['scramble', L('Practise without a cube', 'Ohne Würfel üben'), L('Practise', 'Üben')]]
  const tabs = h('div', { class: 'tabs', role: 'tablist' }, names.map(([t, label, short]) => h('button', { role: 'tab', 'data-tab': t, onclick: () => open(t), 'aria-label': label }, h('span', { class: 'long' }, label), h('span', { class: 'short' }, short))))
  function open(t: Tab) {
    tab = t; scan?.stop(); scan = null; clearTimeout(timer)
    tabs.querySelectorAll('button').forEach(b => b.setAttribute('aria-selected', String(b.dataset.tab === t)))
    if (t === 'paint') return paint()
    if (t === 'scramble') return practise()
    scan = scanner(id, (c, u) => {
      remember(); let fixedBy: string[] = []
      const problems = validate(id, c)
      if (problems.length) { const f = fixRotations(id, c); if (f) { c = f.state; fixedBy = f.turned; u = [] } }
      colors = c; unsure = new Set(u); si = 0; save(colors)
      notice = fixedBy.length ? L(`I turned ${fixedBy.length === 1 ? 'one side' : `${fixedBy.length} sides`} (${fixedBy.map(n => order.find(o => p.faces[o.face].name === n)!.name.toLowerCase()).join(', ')}), because the cube only makes sense that way. Compare with yours.`, `Ich habe ${fixedBy.length === 1 ? 'eine Seite' : `${fixedBy.length} Seiten`} gedreht (${fixedBy.map(n => order.find(o => p.faces[o.face].name === n)!.name).join(', ')}), weil der Würfel nur so möglich ist. Vergleich ihn mit deinem.`)
        : validate(id, c).length ? L('Scan finished, but something doesn’t add up. Compare the marked stickers with your puzzle and repaint what is wrong.', 'Scan fertig, aber etwas geht nicht auf. Vergleich die markierten Sticker mit deinem Puzzle und mal die falschen neu aus.') : L('Scan finished. Compare it with your puzzle, side by side, then continue.', 'Scan fertig. Vergleich ihn Seite für Seite mit deinem Puzzle und mach dann weiter.')
      open('paint')
    })
    body.replaceChildren(scan.el)
  }
  const remember = () => { past.push(colors.slice()); if (past.length > 60) past.shift() }

  function paint() {
    const problems = validate(id, colors), empty = colors.filter(c => !c).length, ready = !problems.length
    const bad = new Set(empty ? [] : problems[0]?.stickers.length && problems[0].stickers.length < p.stickers.length / 3 ? problems.flatMap(q => q.stickers.length < p.stickers.length / 3 ? q.stickers : []) : []), side = order[si]
    if (!ready && !empty) unsure.forEach(i => bad.add(i))
    const big = h('div', { class: 'bigface', html: faceSvg(p, side.face, colors, { bad, cursor }) })
    const net = h('div', { class: 'net', html: netSvg(p, colors, side.face, bad) })
    const put = (e: PointerEvent) => {
      const t = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-i]'); if (!t || !big.contains(t)) return
      const i = +(t as SVGElement).dataset.i!; if (fixed(i) || colors[i] === active) { cursor = i; return }
      set(i, active)
    }
    const set = (i: number, c: string) => {
      const before = sideEmpty(si); colors[i] = c; cursor = i; unsure.delete(i); notice = ''; save(colors)
      big.innerHTML = faceSvg(p, side.face, colors, { cursor })
      if (before && !sideEmpty(si)) { const n = order.findIndex((_, k) => sideEmpty(k)); if (n >= 0) { clearTimeout(timer); timer = window.setTimeout(() => { if (!painting && tab === 'paint') { si = n; cursor = -1; paint() } }, 450) } }
    }
    big.addEventListener('pointerdown', e => { e.preventDefault(); painting = true; clearTimeout(timer); remember(); put(e) })
    big.addEventListener('pointermove', e => { if (painting) put(e) })
    net.addEventListener('click', e => { const g = (e.target as Element).closest<SVGElement>('[data-face]'); if (g) { si = order.findIndex(o => o.face === +g.dataset.face!); cursor = -1; paint() } })
    paintKey = set
    const count = (c: string) => colors.filter(x => x === c).length
    const palette = h('div', { class: 'palette', role: 'radiogroup', 'aria-label': L('Colour to paint with', 'Farbe zum Ausmalen') }, p.colors.map(c => h('button', {
      role: 'radio', 'aria-checked': String(c === active), 'aria-label': L(`${COLOR_NAMES[c]}, ${per - count(c)} left`, `${COLOR_NAMES[c]}, noch ${per - count(c)}`), title: L(`${COLOR_NAMES[c]} (key ${c})`, `${COLOR_NAMES[c]} (Taste ${c})`), class: 'paint', style: `--c:${HEX[c]}`, onclick: () => { active = c; paint() },
    }, h('span', { class: 'left' + (count(c) > per ? ' over' : '') }, count(c) === per ? '✓' : String(per - count(c))))))
    const go = (d: number) => { si = (si + d + order.length) % order.length; cursor = -1; paint() }
    const status = ready ? h('p', { class: 'status ok' }, isSolved(p, colors as string[]) ? L('This one is already solved. Mix it up first, or paint a scrambled one.', 'Der ist schon gelöst. Verdreh ihn zuerst oder mal einen verdrehten aus.') : L('This puzzle can be solved.', 'Dieses Puzzle ist lösbar.'))
      : empty ? h('p', { class: 'status' }, L(`${empty} sticker${empty > 1 ? 's' : ''} to go`, `Noch ${empty} Sticker`))
        : h('div', { class: 'status bad' }, h('b', {}, L('This can’t be right yet', 'Das kann noch nicht stimmen')), h('ul', {}, problems.slice(0, 4).map(q => h('li', {}, q.text))), problems.length > 4 ? L(`…and ${problems.length - 4} more`, `…und ${problems.length - 4} weitere`) : '')
    body.replaceChildren(h('div', { class: 'editor' },
      h('div', { class: 'edit-main' },
        h('div', { class: 'sidehead' }, h('button', { class: 'btn icon', 'aria-label': L('Previous side', 'Vorherige Seite'), onclick: () => go(-1) }, '‹'), h('h3', {}, L(`${side.name} side`, side.name)), h('button', { class: 'btn icon', 'aria-label': L('Next side', 'Nächste Seite'), onclick: () => go(1) }, '›')),
        h('p', { class: 'how', html: side.how }), big, palette),
      h('div', { class: 'edit-info' }, notice && h('p', { class: 'notice' }, notice), net, status,
        h('div', { class: 'row' },
          h('button', { class: 'btn primary', disabled: !ready || isSolved(p, colors as string[]), onclick: () => next(colors as string[]) }, L('Choose a method', 'Methode wählen')),
          h('button', { class: 'btn', disabled: !past.length, onclick: () => { colors = past.pop()!; notice = ''; save(colors); paint() } }, L('Undo', 'Rückgängig')),
          h('button', { class: 'btn quiet', onclick: () => { remember(); colors = blank(id); unsure.clear(); notice = ''; si = 0; save(colors); paint() } }, L('Clear', 'Leeren'))),
        h('p', { class: 'fine desktop' }, L(`Pick a colour, then click or drag over the stickers. Or type letters: ${p.colors.map(c => `${c} ${COLOR_NAMES[c]}`).join(', ')}.`, `Wähl eine Farbe und klick oder zieh über die Sticker. Oder tipp Buchstaben: ${p.colors.map(c => `${c} ${COLOR_NAMES[c]}`).join(', ')}.`)))))
  }
  let paintKey: (i: number, c: string) => void = () => {}
  const sideEmpty = (k: number) => colors.slice(order[k].face * per, (order[k].face + 1) * per).some(c => !c)
  window.addEventListener('pointerup', () => { if (painting) { painting = false; if (tab === 'paint') paint() } }, { signal: off.signal })
  window.addEventListener('pointercancel', () => { painting = false }, { signal: off.signal })
  window.addEventListener('keydown', e => {
    if (tab !== 'paint' || e.ctrlKey || e.metaKey || e.altKey) return
    const c = e.key.toUpperCase(), base = order[si].face * per
    if ((p.colors as string[]).includes(c)) {
      let i = cursor < base || cursor >= base + per ? base : cursor + 1; while (i < base + per && fixed(i)) i++
      if (i < base + per) { active = c; remember(); paintKey(i, c); const t = timer; paint(); timer = t }
    } else if (e.key === 'Backspace' && cursor >= base && cursor < base + per && !fixed(cursor)) {
      e.preventDefault(); remember(); clearTimeout(timer); colors[cursor] = null; do cursor--; while (cursor >= base && fixed(cursor)); save(colors); paint()
    }
  }, { signal: off.signal })

  function practise() {
    const ms = scramble(p), state = applyAlg(p, p.solved as string[], ms)
    body.replaceChildren(h('div', { class: 'practise' },
      h('div', {}, h('p', { class: 'lead' }, L('No puzzle at hand, or yours is solved? Learn on a mixed one on the screen.', 'Kein Puzzle zur Hand, oder deins ist schon gelöst? Lern an einem verdrehten auf dem Bildschirm.')),
        h('p', { class: 'fine' }, L(`To mix up your own solved puzzle the same way, hold it with ${p.isCube ? 'white on top and green' : 'yellow at the bottom and green'} in front, and do these turns:`, `Um dein eigenes gelöstes Puzzle genauso zu verdrehen, halt es mit ${p.isCube ? 'Weiß oben und Grün' : 'Gelb unten und Grün'} vorne und mach diese Züge:`)),
        h('p', { class: 'scr' }, ms.map(m => h('span', { class: 'mv' }, pretty(m)))),
        h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => { colors = state; save(colors); next(state) } }, L('Use this one', 'Diesen nehmen')), h('button', { class: 'btn', onclick: practise }, L('Mix again', 'Neu mischen')))),
      h('div', { class: 'net', html: netSvg(p, state, -1, new Set()) })))
  }
  const el = h('main', { class: 'page setup' }, h('h1', {}, L(`Show me your ${p.name}`, `Zeig mir deinen ${p.name}`)), tabs, body)
  open(tab)
  return { el, stop: () => { scan?.stop(); off.abort(); clearTimeout(timer) } }
}
