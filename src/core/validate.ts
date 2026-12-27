/** Checks whether painted stickers form a puzzle that can exist, and says what is wrong in plain words. */
import { L } from './i18n'
import { applyAlg, applyMove, getPuzzle, orientations, type Puzzle, type PuzzleId } from './puzzle'
import { E_SLOTS, C_SLOTS, oddPerm, readCorners, readEdges } from './cubie'
import { PYRA_EDGE_SLOTS, slot } from './slots'
import { axialSlots, cname, tipSlots } from '../solve/ctx'

export interface Problem { text: string; stickers: number[] }
type S = (string | null)[]

export function validate(id: PuzzleId, st: S): Problem[] {
  const p = getPuzzle(id), out: Problem[] = []
  const per = p.stickers.length / p.colors.length, empty = st.flatMap((x, i) => x ? [] : [i])
  if (empty.length) return [{ text: L(`${empty.length} sticker${empty.length > 1 ? 's' : ''} still to colour.`, `Noch ${empty.length} Sticker ohne Farbe.`), stickers: empty }]
  const s = st as string[]
  for (const c of p.colors) {
    const n = s.filter(x => x === c).length
    if (n > per) out.push({ text: L(`Too many ${cname(c)} stickers: ${n} instead of ${per}.`, `Zu viele Sticker in der Farbe ${cname(c)}: ${n} statt ${per}.`), stickers: [] })
    if (n < per) out.push({ text: L(`Too few ${cname(c)} stickers: ${n} instead of ${per}.`, `Zu wenige Sticker in der Farbe ${cname(c)}: ${n} statt ${per}.`), stickers: [] })
  }
  const pieces = p.isCube ? cubePieces(p, s) : pyraPieces(p, s)
  return pieces.length ? [...out, ...pieces] : out
}

function dupes(vals: string[], where: (i: number) => number[], what: string): Problem[] {
  return vals.flatMap((v, i) => vals.indexOf(v) < i ? [{ text: L(`There are two ${what} with ${cname(v)}. One of them must be something else.`, `Es gibt zwei ${what} mit ${cname(v)}. Eine davon muss anders sein.`), stickers: [...where(vals.indexOf(v)), ...where(i)] }] : [])
}

const orbitCache = new Map<string, Set<number>>()
function orbit(p: Puzzle, start: number) {
  const k = p.id + start
  if (!orbitCache.has(k)) {
    const seen = new Set([start]), q = [start], ids = p.stickers.map((_, i) => i)
    const ms = [...'URFDLB'].flatMap(f => [f, f + 'w']).map(m => applyMove(p, ids, m))
    for (const a of q) for (const m of ms) { const to = m.indexOf(a); if (!seen.has(to)) { seen.add(to); q.push(to) } }
    orbitCache.set(k, seen)
  }
  return orbitCache.get(k)!
}
const FACE_OF: Record<string, string> = { W: 'U', R: 'R', G: 'F', Y: 'D', O: 'L', B: 'B' }

function cubePieces(p: Puzzle, s0: string[]): Problem[] {
  const n = p.n, out: Problem[] = []
  let s = s0, back = p.stickers.map((_, i) => i)
  if (n % 2) {
    const mid = (n * n - 1) / 2, cs = p.faces.map((_, f) => s[f * n * n + mid]), all = p.faces.map((_, f) => f * n * n + mid)
    if (new Set(cs).size < 6) return [{ text: L('Every side needs a middle sticker of a different colour.', 'Jede Seite braucht in der Mitte eine andere Farbe.'), stickers: all }]
    const o = orientations(p).find(o => { const t = applyAlg(p, s, o); return p.faces.every((f, k) => FACE_OF[t[k * n * n + mid]] === f.name) })
    if (!o) return [{ text: L('The middle stickers don’t fit a standard cube (white opposite yellow, green opposite blue, red opposite orange; with white on top and green in front, red is on the right).', 'Die mittleren Sticker passen nicht zu einem normalen Würfel (Weiß gegenüber Gelb, Grün gegenüber Blau, Rot gegenüber Orange; mit Weiß oben und Grün vorne ist Rot rechts).'), stickers: all }]
    s = applyAlg(p, s, o); back = applyAlg(p, back, o)
  }
  const at = (idx: number[]) => idx.map(i => back[i])
  const letters = s.map(c => FACE_OF[c])
  const { cp, co } = readCorners(p, letters)
  cp.forEach((x, i) => {
    if (x >= 0) return
    const idx = slot(p, C_SLOTS[i]), v = idx.map(k => s[k]).join('')
    const mirror = readMirror(v)
    out.push({ text: mirror ? L(`The ${cname(v)} corner has two colours swapped: such a corner exists only as its mirror image.`, `Bei der Ecke ${cname(v)} sind zwei Farben vertauscht: So eine Ecke gibt es nur spiegelverkehrt.`) : L(`No corner has the colours ${cname(v)}.`, `Keine Ecke hat die Farben ${cname(v)}.`), stickers: at(idx) })
  })
  const sortC = (v: string) => [...v].sort().join('')
  if (!out.length) out.push(...dupes(C_SLOTS.map(c => sortC(slot(p, c).map(i => s[i]).join(''))), i => at(slot(p, C_SLOTS[i])), L('corners', 'Ecken')))
  let ep: number[] = [], eo: number[] = []
  if (n % 2) {
    ({ ep, eo } = readEdges(p, letters)); let bad = false
    ep.forEach((x, i) => { if (x < 0) { bad = true; const idx = slot(p, E_SLOTS[i]); out.push({ text: L(`No edge has the colours ${cname(idx.map(k => s[k]).join(''))}.`, `Keine Kante hat die Farben ${cname(idx.map(k => s[k]).join(''))}.`), stickers: at(idx) }) } })
    if (!bad) out.push(...dupes(E_SLOTS.map((_, i) => sortC(slot(p, E_SLOTS[i]).map(k => s[k]).join(''))), i => at(slot(p, E_SLOTS[i])), n === 3 ? L('edges', 'Kanten') : L('middle edges', 'Mittelkanten')))
  }
  if (n > 3) {
    const wings = p.pieces.filter(q => q.stickers.length === 2 && !(n === 5 && q.center.some(x => Math.abs(x) < 0.1)))
    const orb = orbit(p, wings[0].stickers[0])
    const vals = wings.map(w => { const [a, b] = w.stickers; return orb.has(a) ? s[a] + s[b] : s[b] + s[a] }); let bad = false
    vals.forEach((v, i) => { if (E_SLOTS.every(e => ![e, e[1] + e[0]].includes(FACE_OF[v[0]] + FACE_OF[v[1]]))) { bad = true; out.push({ text: L(`No edge piece has the colours ${cname(v)}.`, `Kein Kantenstein hat die Farben ${cname(v)}.`), stickers: at(wings[i].stickers) }) } })
    if (!bad) vals.forEach((v, i) => { const j = vals.indexOf(v); if (j < i) out.push({ text: L(`The edge pieces with ${cname(v)} can’t both sit like this. Check these two, and their partners, for swapped colours.`, `Die Kantensteine mit ${cname(v)} können nicht beide so sitzen. Prüf diese zwei und ihre Partner auf vertauschte Farben.`), stickers: at([...wings[j].stickers, ...wings[i].stickers]) }) })
    if (n === 5) for (const c of p.colors) {
      const cross = p.pieces.filter(q => q.stickers.length === 1 && q.center.filter(x => Math.abs(x) < 0.1).length === 1 && s[q.stickers[0]] === c)
      if (cross.length !== 4) { out.push({ text: L(`The ${cname(c)} centre pieces don’t add up: there must be 4 next to the middles and 4 on their diagonals, but I count ${cross.length} next to the middles.`, `Bei den Zentrumssteinen in der Farbe ${cname(c)} stimmt etwas nicht: 4 müssen direkt neben den Mitten liegen und 4 diagonal dazu, aber ich zähle ${cross.length} direkt daneben.`), stickers: at(cross.flatMap(q => q.stickers)) }); break }
    }
  }
  if (out.length) return out
  if (co.reduce((a, b) => a + b) % 3) out.push({ text: L('All pieces exist, but one corner is twisted. Most likely the colours of one corner are entered in the wrong rotation. (Or a corner of your real cube was twisted by hand.)', 'Alle Steine gibt es, aber eine Ecke ist verdreht. Wahrscheinlich sind die Farben einer Ecke in der falschen Drehung eingetragen. (Oder jemand hat an deinem echten Würfel eine Ecke von Hand verdreht.)'), stickers: at(C_SLOTS.flatMap(c => slot(p, c))) })
  if (n % 2 && eo.reduce((a, b) => a + b) % 2) out.push({ text: L('All pieces exist, but one edge is flipped. Most likely two colours of one edge are swapped.', 'Alle Steine gibt es, aber eine Kante ist gekippt. Wahrscheinlich sind zwei Farben einer Kante vertauscht.'), stickers: at(E_SLOTS.flatMap(c => slot(p, c))) })
  if (n % 2 && !out.length && oddPerm(cp) !== oddPerm(ep)) out.push({ text: L('All pieces exist, but two of them are swapped, which turning can never do. Compare the sides once more. (If your cube fell apart and was put back together, this can be real.)', 'Alle Steine gibt es, aber zwei davon sind vertauscht, was durch Drehen nie passieren kann. Vergleich die Seiten noch einmal. (Falls dein Würfel auseinandergefallen ist und wieder zusammengesetzt wurde, kann das stimmen.)'), stickers: [] })
  return out
}
const readMirror = (v: string) => { const f = [...v].map(c => FACE_OF[c]); return C_SLOTS.some(c => [...c].sort().join() === [...f].sort().join()) }

function pyraPieces(p: Puzzle, s: string[]): Problem[] {
  const out: Problem[] = [], V = ['U', 'L', 'R', 'B'], std: string[] = p.faces.map((_, f) => p.solved[f * 9])
  const seen: string[] = []
  // Solved colours at each corner, clockwise order preserved by comparing against rotations.
  const cyc = (a: string[]) => a.map((_, i) => [...a.slice(i), ...a.slice(0, i)].join(''))
  const order = (idx: number[]) => { // sort stickers of a corner piece in a fixed rotational sense
    const faces = idx.map(i => p.stickers[i].face), v = V.find(v => axialSlots(p, v).every((i) => faces.includes(p.stickers[i].face)))!
    const seq = { U: 'FRL', L: 'FLD', R: 'FDR', B: 'RDL' }[v]!
    return [...seq].map(f => idx.find(i => p.faces[p.stickers[i].face].name === f)!)
  }
  const legal = new Set(V.flatMap(v => cyc(order(axialSlots(p, v)).map(i => p.solved[i]))))
  for (const v of V) for (const [what, idx] of [[L('corner piece', 'Eckblock'), axialSlots(p, v)], [L('tip', 'Spitze'), tipSlots(p, v)]] as const) {
    const cs = order(idx).map(i => s[i])
    if (new Set(cs).size < 3) out.push({ text: L(`This ${what} must show three different colours.`, `${what}: Hier müssen drei verschiedene Farben zu sehen sein.`), stickers: idx })
    else if (!legal.has(cs.join(''))) out.push({ text: L(`The ${cname(cs.join(''))} ${what} has two colours swapped.`, `${what} ${cname(cs.join(''))}: Zwei Farben sind vertauscht.`), stickers: idx })
  }
  if (out.length) return out
  for (const v of V) {
    const a = axialSlots(p, v).map(i => s[i]), t = tipSlots(p, v).map(i => s[i]), miss = std.find(c => !a.includes(c))!
    if (std.find(c => !t.includes(c)) !== miss) out.push({ text: L('This tip does not belong to the piece below it: tips can only spin, never move.', 'Diese Spitze gehört nicht zu dem Stein darunter: Spitzen können sich nur drehen, nie wandern.'), stickers: [...tipSlots(p, v), ...axialSlots(p, v)] })
    if (seen.includes(miss)) out.push({ text: L(`Two corners have the same three colours.`, `Zwei Ecken haben dieselben drei Farben.`), stickers: axialSlots(p, v) })
    seen.push(miss)
  }
  const e = PYRA_EDGE_SLOTS.map(x => slot(p, x)), vals = e.map(i => i.map(k => s[k]).sort().join(''))
  e.forEach((idx, i) => { if (vals[i][0] === vals[i][1]) out.push({ text: L(`An edge can’t have ${cname(vals[i][0])} twice.`, `Eine Kante kann nicht zweimal ${cname(vals[i][0])} haben.`), stickers: idx }) })
  if (!out.length) out.push(...dupes(vals, i => e[i], L('edges', 'Kanten')))
  if (out.length) return out
  // seen = colour opposite U, L, R, B = colour of faces D, R, L, F
  const [d, r, l, f] = seen, face: Record<string, string> = { [d]: 'D', [r]: 'R', [l]: 'L', [f]: 'F' }
  if (oddPerm(p.faces.map(x => std.indexOf({ D: d, R: r, L: l, F: f }[x.name]!)))) return [{ text: L('The corners don’t fit together: two corners are swapped. Check the order of the sides.', 'Die Ecken passen nicht zusammen: Zwei sind vertauscht. Prüf die Reihenfolge der Seiten.'), stickers: V.flatMap(v => axialSlots(p, v)) }]
  let flips = 0
  const perm = e.map(idx => { const a = idx.map(i => face[s[i]]).join(''), k = PYRA_EDGE_SLOTS.indexOf(a); if (k < 0) flips++; return k >= 0 ? k : PYRA_EDGE_SLOTS.indexOf(a[1] + a[0]) })
  if (flips % 2) out.push({ text: L('All pieces exist, but one edge is flipped. Most likely two colours of one edge are swapped.', 'Alle Steine gibt es, aber eine Kante ist gekippt. Wahrscheinlich sind zwei Farben einer Kante vertauscht.'), stickers: e.flat() })
  else if (oddPerm(perm)) out.push({ text: L('All pieces exist, but two edges are swapped, which turning can never do. Compare the sides once more.', 'Alle Steine gibt es, aber zwei Kanten sind vertauscht, was durch Drehen nie passieren kann. Vergleich die Seiten noch einmal.'), stickers: e.flat() })
  return out
}

/** Rotates scanned sides in place until the cube is possible. Returns the fix, or null. */
export function fixRotations(id: PuzzleId, s: string[]): { state: string[]; turned: string[] } | null {
  const p = getPuzzle(id), per = p.stickers.length / p.faces.length, turns = p.isCube ? 4 : 3
  const rot = faceTurn(p)
  const variants = p.faces.map((_, f) => { const v = [s.slice(f * per, (f + 1) * per)]; for (let k = 1; k < turns; k++) v.push(rot.map(i => v[k - 1][i])); return v })
  const total = turns ** p.faces.length, combos = Array.from({ length: total }, (_, x) => p.faces.map((_, f) => Math.floor(x / turns ** f) % turns))
  combos.sort((a, b) => a.filter(Boolean).length - b.filter(Boolean).length)
  for (const c of combos) {
    const t = c.flatMap((k, f) => variants[f][k])
    if (!validate(id, t).length) return { state: t, turned: p.faces.filter((_, f) => c[f]).map(f => f.name) }
  }
  return null
}
/** Index map turning one face's stickers in place. */
function faceTurn(p: Puzzle): number[] {
  const n = p.n
  if (p.isCube) return Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return (n - 1 - c) * n + r })
  const net = p.stickers.slice(0, 9).map(s => [0, 1].map(k => s.net.reduce((a, q) => a + q[k], 0) / 3))
  const m = [0, 1].map(k => net.reduce((a, q) => a + q[k], 0) / 9), a = 2 * Math.PI / 3
  return net.map(([x, y]) => { const dx = x - m[0], dy = y - m[1], X = m[0] + dx * Math.cos(a) - dy * Math.sin(a), Y = m[1] + dx * Math.sin(a) + dy * Math.cos(a); return net.findIndex(q => Math.hypot(q[0] - X, q[1] - Y) < .1) })
}
