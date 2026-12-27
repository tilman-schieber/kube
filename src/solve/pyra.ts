import { L } from '../core/i18n'
import { parseAlg } from '../core/puzzle'
import { slot } from '../core/slots'
import { Ctx, axialSlots, tag, tipSlots } from './ctx'
import { bfs } from './search'

const V = ['U', 'L', 'R', 'B'], VNAME: Record<string, string> = L({ U: 'top', L: 'left', R: 'right', B: 'back' }, { U: 'oben', L: 'links', R: 'rechts', B: 'hinten' })
const YAW3 = ['', 'y', "y'"], U3 = ['', 'U', "U'"]
const goalAt = (c: Ctx, i: number) => c.cen(c.p.faces[c.p.stickers[i].face].name)
const ok = (c: Ctx, idx: number[]) => idx.every(i => c.s[i] === goalAt(c, i))
/** Tip matches the block underneath it. */
const tipOk = (c: Ctx, v: string) => { const a = axialSlots(c.p, v); return tipSlots(c.p, v).every(i => c.s[i] === c.s[a.find(j => c.p.stickers[j].face === c.p.stickers[i].face)!]) }
export const tipsDone = (c: Ctx) => V.filter(v => tipOk(c, v)).length

export function solveTips(c: Ctx) {
  c.stage = 'tips'
  const bad = V.filter(v => !tipOk(c, v)); if (!bad.length) return
  c.step(L('Twist the four tips', 'Die vier Spitzen drehen'), L('The tiny tips only spin on the spot; they never mix with anything. Twist each one until it matches the colours of the piece right below it. That is already four pieces done.', 'Die kleinen Spitzen drehen sich nur an Ort und Stelle; sie mischen sich mit nichts. Dreh jede, bis sie zu den Farben des Steins direkt darunter passt. Damit sind schon vier Steine fertig.'), bad.flatMap(v => [...tipSlots(c.p, v), ...axialSlots(c.p, v)]))
  for (const v of bad) c.part(L(`Tip ${VNAME[v]}`, `Spitze ${VNAME[v]}`), [v.toLowerCase(), v.toLowerCase() + "'"].find(m => tipOk(c.clone().run(m), v))!)
}
/** The top corner may turn freely while working, so only the three lower ones count. */
export const axialsDone = (c: Ctx) => V.slice(1).filter(v => ok(c, axialSlots(c.p, v))).length
export function axials(c: Ctx) {
  c.stage = 'pcentre'
  const bad = V.filter(v => !ok(c, axialSlots(c.p, v))); if (!bad.length) return
  c.step(L('Match the centre pieces', 'Die Mittelsteine anpassen'), L(`Each corner carries a big three-coloured block that also only spins on the spot. On every side three of these triangles meet around the middle. Turn the left, right and back corners until all three show ${tag(c.cen('D'))} on the bottom, then turn the top corner to match.`, `Jede Ecke trägt einen großen dreifarbigen Block, der sich ebenfalls nur an Ort und Stelle dreht. Auf jeder Seite treffen sich drei dieser Dreiecke um die Mitte. Dreh die Ecken links, rechts und hinten, bis alle drei unten ${tag(c.cen('D'))} zeigen, und dann die obere Ecke passend dazu.`), bad.flatMap(v => axialSlots(c.p, v)))
  for (const v of [...bad.filter(v => v !== 'U'), ...bad.filter(v => v === 'U')]) c.part(L(`Corner ${VNAME[v]}`, `Ecke ${VNAME[v]}`), [v, v + "'"].find(m => ok(c.clone().run(m), axialSlots(c.p, v)))!)
}
const baseColors = (c: Ctx) => { const d = c.cen('D'); return ['F', 'R', 'L'].map(f => d + c.cen(f)) }
const eOk = (c: Ctx, cs: string) => c.findEdge(cs) === c.home(cs)
export const baseDone = (c: Ctx) => baseColors(c).filter(e => eOk(c, e)).length
export function base(c: Ctx) {
  c.stage = 'pbase'
  for (let g = 0; g < 4; g++) {
    const todo = baseColors(c).filter(e => !eOk(c, e)); if (!todo.length) break
    let best: { e: string; yaw: string; path: string[]; cost: number } | null = null
    for (const e of todo) {
      const yaw = YAW3.find(y => { const k = c.clone().run(y); return k.home(e) === 'DF' })!
      const k = c.clone().run(yaw), low = ['L', 'R', 'B'].flatMap(v => axialSlots(c.p, v))
      const keep = [...low, ...baseColors(k).filter(x => eOk(k, x) || x === e).flatMap(x => slot(c.p, k.home(x)))]
      const want = keep.map(i => goalAt(k, i)), track = [...baseColors(k).filter(x => eOk(k, x)), e]
      const key = (s: string[]) => { const t = Object.assign(k.clone(), { s }); return track.map(x => t.findEdge(x)).join() + low.map(i => s[i]).join('') }
      const path = bfs(c.p, k.s, s => keep.every((i, n) => s[i] === want[n]), ['U', "U'", 'R', "R'", 'L', "L'"].map(m => [m]), key, 60000)!
      const cost = path.length + (yaw ? 1.2 : 0)
      if (!best || cost < best.cost) best = { e, yaw, path, cost }
    }
    const { e, yaw, path } = best!, loc = c.findEdge(e)
    c.step(L(`Bottom edge ${baseDone(c) + 1}: ${tag(e)}`, `Untere Kante ${baseDone(c) + 1}: ${tag(e)}`), (loc.includes('D') ? L('This edge is stuck in the bottom layer the wrong way. First lift it to the top, then put it back correctly.', 'Diese Kante steckt falsch in der unteren Ebene. Heb sie zuerst nach oben und setz sie dann richtig wieder ein.') : L('Hold the gap at the bottom front. Idea: <b>open</b> the gap with a side turn, bring the edge over it with the top, and <b>close</b> the side again.', 'Halte die Lücke unten vorne. Die Idee: Mit einer Seite die Lücke <b>öffnen</b>, oben die Kante darüber drehen und die Seite wieder <b>schließen</b>.')) + L(' The centre pieces turn along and come back.', ' Die Mittelsteine drehen sich mit und kommen wieder zurück.'), slot(c.p, loc))
      .part(L('Turn the whole puzzle', 'Ganzen Pyraminx drehen'), yaw)
    let cut = Math.max(0, path.length - 3)
    if (cut === 1) cut = /^U/.test(path[0]) ? 1 : 0
    if (cut) c.part(/^U/.test(path[0]) && cut === 1 ? L('Bring it into position', 'In Position bringen') : L('Prepare', 'Vorbereiten'), path.slice(0, cut))
    c.part(L('Open, insert, close', 'Öffnen, einsetzen, schließen'), path.slice(cut))
  }
}
export const PYRA_ALGS = [
  { name: L('Circle one way', 'Im Kreis, linksherum'), alg: "R' U' R U' R' U' R", see: L('Three edges have to move around in a <b>circle</b>.', 'Drei Kanten müssen im <b>Kreis</b> wandern.') },
  { name: L('Circle the other way', 'Im Kreis, rechtsherum'), alg: "L U L' U L U L'", see: L('Three edges have to move around in a <b>circle</b>, the other way round.', 'Drei Kanten müssen im <b>Kreis</b> wandern, andersherum.') },
  { name: L('Flip two', 'Zwei kippen'), alg: "R' L R L' U L' U' L", see: L('Two edges are in the right place but <b>flipped</b>.', 'Zwei Kanten sind am richtigen Platz, aber <b>gekippt</b>.') },
]
const done = (c: Ctx) => c.p.stickers.every((_, i) => c.s[i] === goalAt(c, i))
export function lastThree(c: Ctx) {
  c.stage = 'plast'
  if (done(c)) return
  type N = { alg: number; pre: string; yaw: string }
  // At most two recipes are ever needed; take the shortest combination.
  let best: { ns: N[]; post: string; cost: number } | null = null
  const opts: N[] = PYRA_ALGS.flatMap((_, alg) => YAW3.flatMap(yaw => U3.map(pre => ({ alg, pre, yaw }))))
  const go = (k: Ctx, n: N) => k.clone().run(n.yaw).run(n.pre).run(PYRA_ALGS[n.alg].alg)
  const cost = (n: N) => (n.yaw ? 1 : 0) + (n.pre ? 1 : 0) + parseAlg(PYRA_ALGS[n.alg].alg).length
  const finish = (k: Ctx, ns: N[]) => { for (const u of U3) if (done(k.clone().run(u))) { const x = ns.reduce((a, n) => a + cost(n), u ? 1 : 0); if (!best || x < best.cost) best = { ns, post: u, cost: x } } }
  finish(c, [])
  const firsts = opts.map(n => ({ n, k: go(c, n) }))
  firsts.forEach(f => finish(f.k, [f.n]))
  if (!best) for (const f of firsts) for (const n of opts) finish(go(f.k, n), [f.n, n])
  const b = best as { ns: N[]; post: string } | null
  if (!b) throw new Error('last edges stuck')
  b.ns.forEach((n, i) => {
    const a = PYRA_ALGS[n.alg], ms = parseAlg(a.alg)
    c.step(a.name, (b.ns.length > 1 && i === 0 ? L('The edges need moving <em>and</em> flipping, so this takes two recipes. The first one gets us to an easy case. ', 'Die Kanten müssen wandern <em>und</em> kippen, darum braucht es zwei Zugfolgen. Die erste bringt uns zu einem einfachen Fall. ') : a.see + ' ') + (n.alg === 2 ? L('Right, left, undo both in the same order, then a small insert with the top.', 'Rechts, links, beides in derselben Reihenfolge zurück, dann oben eine kleine Zugfolge zum Einsetzen.') : L('Only two layers move, and the top always turns the same way: that gives it a nice rhythm.', 'Es bewegen sich nur zwei Ebenen, und oben dreht immer in dieselbe Richtung: Das gibt einen schönen Rhythmus.')), ['FL', 'FR', 'RL'], b.ns.length > 1 && i === 0)
      .part(L('Turn the whole puzzle', 'Ganzen Pyraminx drehen'), n.yaw).part(L('Turn the top', 'Oben drehen'), n.pre).part(a.name, ms)
    if (i === b.ns.length - 1) c.part(L('Line up the top', 'Oben ausrichten'), b.post)
  })
  if (!b.ns.length) c.step(L('Last turn!', 'Letzter Zug!'), L('Turn the top until it matches.', 'Dreh oben, bis es passt.'), []).part(L('Line up', 'Ausrichten'), b.post)
}
export function pyraBeginner(c: Ctx) { solveTips(c); axials(c); base(c); lastThree(c) }
