/** "Shortest way" plans: optimal for 2x2 and Pyraminx, near-optimal for 3x3, short reduction for big cubes. */
import { L } from '../core/i18n'
import { applyAlg, isRotation, orientations } from '../core/puzzle'
import { oddPerm, readCubies } from '../core/cubie'
import { CORNER_SLOTS, slot } from '../core/slots'
import { FLIP_PARITY, SWAP_PARITY } from './beginner'
import { reduce } from './big'
import { Ctx, stepMoves, tidy, tipSlots } from './ctx'
import { kociemba } from './kociemba'
import { solveTips } from './pyra'
import { bidirectional } from './search'

const triples = (path: string[]) => { const out: string[][] = []; for (let i = 0; i < path.length; i += 4) out.push(path.slice(i, i + 4)); return out }
const target = (c: Ctx) => c.p.stickers.map(s => c.cen(c.p.faces[s.face].name))

export function fast2(c: Ctx) {
  c.stage = 'fast'
  // The search never moves the back-left-bottom corner, so aim for the hold in which it is already right.
  const anchor = slot(c.p, 'DBL')
  const goal = orientations(c.p).map(o => applyAlg(c.p, c.p.solved, o)).find(g => anchor.every(i => g[i] === c.s[i]))!
  const path = bidirectional(c.p, c.s, [goal], ['U', 'U2', "U'", 'R', 'R2', "R'", 'F', 'F2', "F'"], 11)!
  if (!path.length) return
  c.step(L(`${path.length} turns, and no way is shorter`, `${path.length} ${path.length === 1 ? 'Zug' : 'Züge'}, und kürzer geht es nicht`), L(`The computer searched from your cube <em>and</em> from the solved cube until both searches met in the middle. So this is a true shortest solution (no 2×2×2 ever needs more than 11 turns). Only top, right and front move: the back-left-bottom corner stays put as the anchor.`, `Der Computer hat von deinem Würfel <em>und</em> vom gelösten Würfel aus gesucht, bis sich beide Suchen in der Mitte trafen. Das ist also wirklich eine kürzeste Lösung (kein 2×2×2 braucht mehr als 11 Züge). Es bewegen sich nur oben, rechts und vorne: Die Ecke hinten links unten bleibt als Anker stehen.`), CORNER_SLOTS)
  triples(path).forEach((t, i) => c.part(i ? '' : L('Turn by turn', 'Zug um Zug'), t))
}
export function fastPyra(c: Ctx) {
  solveTips(c); c.stage = 'fast'
  const tips = new Set(['U', 'L', 'R', 'B'].flatMap(v => tipSlots(c.p, v))), mask = (s: string[]) => s.map((x, i) => tips.has(i) ? '.' : x)
  const path = bidirectional(c.p, mask(c.s), [mask(target(c))], ['U', "U'", 'L', "L'", 'R', "R'", 'B', "B'"], 11)!
  if (!path.length) return
  c.step(L(`${path.length} turns, and no way is shorter`, `${path.length} ${path.length === 1 ? 'Zug' : 'Züge'}, und kürzer geht es nicht`), L('The computer searched from your puzzle <em>and</em> from the solved one until both met in the middle, so this is a true shortest solution. Not counting tips, no Pyraminx ever needs more than 11 turns.', 'Der Computer hat von deinem Pyraminx <em>und</em> vom gelösten aus gesucht, bis sich beide Suchen in der Mitte trafen. Das ist also wirklich eine kürzeste Lösung. Ohne die Spitzen braucht kein Pyraminx mehr als 11 Züge.'), [])
  triples(path).forEach((t, i) => c.part(i ? '' : L('Turn by turn', 'Zug um Zug'), t))
}
export function letters3(c: Ctx) {
  const k = c.as3(), by: Record<string, string> = {}
  for (const f of 'URFDLB') by[k.cen(f)] = f
  return k.s.map(x => by[x])
}
export function fast3(c: Ctx) {
  c.stage = 'fast'
  const [a, b] = kociemba(letters3(c))
  if (a.length) {
    c.step(L('Phase 1: tame the cube', 'Phase 1: den Würfel zähmen'), L(`The computer first brings the cube into a state that can be finished with <b>half turns only</b> on the four sides (top and bottom may still turn freely). It does not look like progress, but look at top and bottom afterwards: only two colours are left there.`, `Der Computer bringt den Würfel zuerst in einen Zustand, der sich <b>nur mit halben Drehungen</b> der vier Seiten zu Ende lösen lässt (oben und unten dürfen sich weiter frei drehen). Das sieht nicht nach Fortschritt aus, aber schau danach oben und unten hin: Dort sind nur noch zwei Farben übrig.`), ['U', 'D'])
    triples(a).forEach((t, i) => c.part(i ? '' : L('Turn by turn', 'Zug um Zug'), t))
  }
  if (b.length) {
    c.step(L('Phase 2: finish', 'Phase 2: fertig lösen'), L(`Now only quarter turns of top and bottom and half turns of the sides are used. Together ${a.length + b.length} turns. Any cube can be solved in 20 or fewer, but no human finds such a path by looking: this is a route to watch, not one to memorise.`, `Jetzt kommen nur noch Vierteldrehungen oben und unten und halbe Drehungen der Seiten vor. Zusammen ${a.length + b.length} Züge. Jeder Würfel lässt sich in höchstens 20 Zügen lösen, aber kein Mensch findet so einen Weg mit bloßem Auge: Das ist eine Route zum Zuschauen, nicht zum Auswendiglernen.`), [])
    triples(b).forEach((t, i) => c.part(i ? '' : L('Turn by turn', 'Zug um Zug'), t))
  }
}
export function fastBig(c: Ctx) {
  // Greedy choices are rarely best overall: try slightly different ones and keep the shortest route.
  let best: Ctx | null = null, bestLen = Infinity, seed = 1
  for (let i = 0; i < 50; i++) {
    const k = c.clone()
    if (i) k.jitter = () => (seed = seed * 48271 % 2147483647) / 2147483647
    reduce(k)
    const n = tidy(k.steps).flatMap(stepMoves).filter(m => !isRotation(m)).length
    if (n < bestLen) { bestLen = n; best = k }
  }
  Object.assign(c, best, { stage: 'fast' })
  if (c.p.n === 4) {
    if (readCubies(letters3(c)).eo.reduce((a, b) => a + b) % 2) c.step(L('Parity: flip one edge', 'Parität: eine Kante kippen'), L('One edge block is upside down compared with a real 3×3×3. This recipe flips the edge at the top front.', 'Ein Kantenblock steht verglichen mit einem echten 3×3×3 auf dem Kopf. Diese Zugfolge kippt die Kante oben vorne.'), ['UF'], true).part(L('Flip', 'Kippen'), FLIP_PARITY)
    const q = readCubies(letters3(c))
    if (oddPerm(q.cp) !== oddPerm(q.ep)) c.step(L('Parity: swap two edges', 'Parität: zwei Kanten tauschen'), L('Two edge blocks have to trade places, which a 3×3×3 cannot do alone. The inner slice (<b>2R</b>) can.', 'Zwei Kantenblöcke müssen die Plätze tauschen, was ein 3×3×3 allein nicht kann. Die innere Scheibe (<b>2R</b>) kann es.'), ['UF', 'UB'], true).part(L('Swap', 'Tauschen'), SWAP_PARITY[4])
  }
  fast3(c)
}
