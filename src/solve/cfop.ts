/** Intermediate 3x3: cross, first two layers in pairs, then two-look last layer. Also Ortega for 2x2. */
import { L } from '../core/i18n'
import { applyAlg, parseAlg } from '../core/puzzle'
import { CORNER_SLOTS, slot, yawName } from '../core/slots'
import { PAIRS, SIDES, crossDone, flipParity, hold, len, placedCorners, yellowEdgesUp, SWAP_PARITY } from './beginner'
import { Ctx, UTURNS, YAWS, cname, tag, tryAlgs } from './ctx'
import { bfs, bidirectional } from './search'

const TOPE = ['UF', 'UR', 'UB', 'UL'], TOPC = CORNER_SLOTS.slice(0, 4)
export const OLL_CORNERS = [
  { name: 'Sune', alg: "R U R' U R U2 R'", see: L('One corner is yellow on top, like the head of a fish swimming to the front left.', 'Eine Ecke ist oben gelb, wie der Kopf eines Fisches, der nach vorne links schwimmt.') },
  { name: 'Antisune', alg: "R U2 R' U' R U' R'", see: L('One corner is yellow on top, and it is the mirror image of the Sune fish.', 'Eine Ecke ist oben gelb, und das Bild ist das Spiegelbild des Sune-Fisches.') },
  { name: 'H', alg: "R U R' U R U' R' U R U2 R'", see: L('No corner is yellow on top; the side stickers form two pairs of “headlights” on opposite sides.', 'Keine Ecke ist oben gelb; die seitlichen Sticker bilden zwei Paar „Scheinwerfer“ auf gegenüberliegenden Seiten.') },
  { name: 'Pi', alg: "R U2 R2 U' R2 U' R2 U2 R", see: L('No corner is yellow on top, and there is only one pair of yellow headlights.', 'Keine Ecke ist oben gelb, und es gibt nur ein Paar gelbe Scheinwerfer.') },
  { name: L('Headlights (U)', 'Scheinwerfer (U)'), alg: "R2 D R' U2 R D' R' U2 R'", see: L('Two corners are yellow on top; the other two show both their yellow stickers on the same side, like headlights.', 'Zwei Ecken sind oben gelb; die anderen zwei zeigen ihr Gelb auf derselben Seite, wie Scheinwerfer.') },
  { name: L('Chameleon (T)', 'Chamäleon (T)'), alg: "L F R' F' L' F R F'", see: L('Two corners are yellow on top; the other two show yellow on opposite sides.', 'Zwei Ecken sind oben gelb; die anderen zwei zeigen ihr Gelb auf gegenüberliegenden Seiten.') },
  { name: L('Bowtie (L)', 'Fliege (L)'), alg: "F' L F R' F' L' F R", see: L('Two <em>diagonal</em> corners are yellow on top.', 'Zwei <em>diagonal</em> gegenüberliegende Ecken sind oben gelb.') },
]
export const PLL_CORNERS = [
  { name: 'T-perm', alg: "R U R' U' R' F R2 U' R' U' R U R' F'" },
  { name: 'Y-perm', alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'" },
]
const pllEdges = (n: number) => [
  { name: 'Ua-perm', alg: "R U' R U R U R U' R' U' R2" }, { name: 'Ub-perm', alg: "R2 U R U R' U' R' U' R' U R'" },
  { name: 'H-perm', alg: n === 3 ? 'M2 U M2 U2 M2 U M2' : 'R2 U2 R U2 R2 U2 R2 U2 R U2 R2' },
  { name: 'Z-perm', alg: n === 3 ? "M' U M2 U M2 U M' U2 M2" : "R' U' R U' R U R U' R' U R U R2 U' R'" },
]

export function cross(c: Ctx) {
  c.stage = 'fcross'
  if (crossDone(c) === 4) return
  const k3 = c.as3(), p3 = k3.p
  const keep = new Set(SIDES.flatMap(x => slot(p3, k3.findEdge('W' + x))))
  const mask = k3.s.map((v, i) => keep.has(i) ? v : '.')
  const goal: string[] = k3.s.map(() => '.')
  for (const x of SIDES) { const sl = slot(p3, k3.home('W' + x)); goal[sl[0]] = 'W'; goal[sl[1]] = x }
  const moves = [...'URFDLB'].flatMap(f => [f, f + "'", f + '2'])
  const path = bidirectional(p3, mask, [goal], moves, 9)!
  c.step(L('Plan the whole cross', 'Plane das ganze Kreuz'), L(`The four white edges need only <b>${path.length} turn${path.length > 1 ? 's' : ''}</b> when you skip the daisy and place them directly. Before you start, follow each white edge with your eyes: where does it go, and which turn moves two edges at once? Good solvers plan this with their hands still.`, `Die vier weißen Kanten brauchen nur <b>${path.length} ${path.length > 1 ? 'Züge' : 'Zug'}</b>, wenn du die Blume überspringst und sie direkt einsetzt. Verfolge vor dem Start jede weiße Kante mit den Augen: Wohin gehört sie, und welcher Zug bewegt zwei Kanten auf einmal? Geübte planen das, ohne die Hände zu bewegen.`), SIDES.map(x => c.findEdge('W' + x)))
  // Break the solution where another edge locks into place for good.
  const sols = path.map((_, i) => { const k = c.clone().run(path.slice(0, i + 1)); return new Set(SIDES.filter(x => k.edgeOk('W' + x))) })
  let from = 0, known = new Set(SIDES.filter(x => c.edgeOk('W' + x) && sols.every(s => s.has(x))))
  path.forEach((_, i) => {
    const now = SIDES.filter(x => sols.slice(i).every(s => s.has(x))), fresh = now.filter(x => !known.has(x))
    if (fresh.length) { c.part(L(`Places ${fresh.map(x => cname('W' + x)).join(' + ')}`, `Setzt ein: ${fresh.map(x => cname('W' + x)).join(' + ')}`), path.slice(from, i + 1)); from = i + 1; known = new Set(now) }
  })
}

const pairOk = (c: Ctx, q: string) => c.cornerOk('W' + q) && c.edgeOk(q)
export const pairsDone = (c: Ctx) => PAIRS.filter(q => pairOk(c, q)).length
const T3 = (f: string) => [f, f + '2', f + "'"]
const F2L_MACROS = [['U'], ['U2'], ["U'"], ...T3('U').flatMap(u => [['R', u, "R'"], ["F'", u, 'F'], ["R'", u, 'R'], ['F', u, "F'"]]), ["R", "U", "R'", "U'"], ['R2', 'U2', "R'", "U'", 'R', "U'", "R'", 'U2', "R'"]]
export function f2l(c: Ctx) {
  c.stage = 'f2l'
  for (let guard = 0; guard < 9; guard++) {
    const todo = PAIRS.filter(q => !pairOk(c, q))
    if (!todo.length) return
    let best: { q: string; y: number; path: string[]; cost: number } | null = null
    for (const q of todo) {
      const home = c.home('W' + q), y = [0, 1, 2, 3].find(y => { const n = yawName(home, y); return n.includes('F') && n.includes('R') })!
      const k = c.as3().run(YAWS[y])
      const inPlay = (l: string) => l.includes('U') || (l.includes('F') && l.includes('R'))
      if (!inPlay(k.findCorner('W' + q)) || !inPlay(k.findEdge(q))) continue
      const others = PAIRS.filter(o => o !== q && pairOk(c, o))
      const watch = [...SIDES.flatMap(x => slot(k.p, k.home('W' + x))), ...others.flatMap(o => [...slot(k.p, k.home('W' + o)), ...slot(k.p, k.home(o))])]
      const target = [...slot(k.p, k.home('W' + q)), ...slot(k.p, k.home(q))]
      const want = (i: number) => k.cen(k.p.faces[k.p.stickers[i].face].name)
      const macros = F2L_MACROS.filter(m => { const s = applyAlg(k.p, k.s, m); return watch.every(i => s[i] === want(i)) })
      const key = (s: string[]) => { const t = Object.assign(k.clone(), { s }); return t.findCorner('W' + q) + t.findEdge(q) }
      const path = bfs(k.p, k.s, s => target.every(i => s[i] === want(i)) && watch.every(i => s[i] === want(i)), macros, key)
      if (!path) continue
      const cost = path.length + (y ? 1.2 : 0)
      if (!best || cost < best.cost) best = { q, y, path, cost }
    }
    if (!best) {
      // The partner is locked in another unsolved slot: kick it out.
      const q = todo[0], stuck = [c.findCorner('W' + q), c.findEdge(q)].find(l => !l.includes('U'))!
      const spots = [stuck].concat(todo.flatMap(o => [c.findCorner('W' + o), c.findEdge(o)]).filter(l => !l.includes('U')))
      const loc = spots[0], y = [0, 1, 2, 3].find(y => { const n = yawName(loc, y); return n.includes('F') && n.includes('R') })!
      c.step(L(`Free a piece of ${tag('W' + q)}`, `Einen Stein von ${tag('W' + q)} befreien`), L('One half of this pair is stuck in someone else’s slot. Take it out to the top layer first; with both halves on top the pair is easy to build.', 'Eine Hälfte dieses Paars steckt in einem fremden Platz. Hol sie zuerst in die obere Ebene; sind beide Hälften oben, ist das Paar leicht zu bauen.'), [c.findCorner('W' + q), c.findEdge(q)])
        .part(YAWS[y] ? L('Turn the whole cube', 'Ganzen Würfel drehen') : '', YAWS[y]).part(L('Take it out', 'Herausholen'), "R U R'")
      continue
    }
    const { q, y, path } = best, corner = c.findCorner('W' + q), edge = c.findEdge(q)
    const cu = corner.includes('U'), eu = edge.includes('U')
    const how = cu && eu ? (c.at(corner)[0] === 'W' && corner[0] === 'U' ? L('Both halves are on top, with white facing up. ', 'Beide Hälften sind oben, und Weiß zeigt nach oben. ') : L('Both halves are on top. ', 'Beide Hälften sind oben. ')) + L('Hide the corner in the slot, move the edge so that they meet, then put them in together.', 'Versteck die Ecke im Platz, bring die Kante so, dass sie sich treffen, und setz sie dann zusammen ein.')
      : cu ? L('The edge already sits in the slot, the corner is on top. Bring the edge out so that it joins the corner, then insert both.', 'Die Kante sitzt schon im Platz, die Ecke ist oben. Hol die Kante heraus, sodass sie zur Ecke kommt, und setz dann beide ein.')
        : eu ? L('The corner already sits in the slot, the edge is on top. Bring the corner out to meet the edge, then insert both.', 'Die Ecke sitzt schon im Platz, die Kante ist oben. Hol die Ecke heraus zur Kante und setz dann beide ein.')
          : L('Both halves are in the slot, but wrongly. Take them out, pair them up on top, and insert them again.', 'Beide Hälften sind im Platz, aber falsch. Hol sie heraus, verbinde sie oben und setz sie neu ein.')
    c.step(L(`Pair ${pairsDone(c) + 1}: corner ${tag('W' + q)} + edge ${tag(q)}`, `Paar ${pairsDone(c) + 1}: Ecke ${tag('W' + q)} + Kante ${tag(q)}`), L(`${how} The open slot is at the <b>front right</b>. Watch how the two pieces travel together at the end.`, `${how} Der offene Platz ist <b>vorne rechts</b>. Achte darauf, wie die zwei Steine am Schluss gemeinsam wandern.`), [corner, edge])
      .part(YAWS[y] ? L('Turn the whole cube', 'Ganzen Würfel drehen') : '', YAWS[y])
    let cut = path.length - 3
    while (cut > 0 && path[cut][0] === 'U') cut--
    if (cut > 0 && /^U/.test(path[cut - 1])) cut--
    if (cut > 0) c.part(L('Make the pair', 'Paar bilden'), path.slice(0, cut))
    c.part(L('Insert it', 'Einsetzen'), path.slice(Math.max(0, cut)))
  }
  throw new Error('f2l stuck')
}

const topY = (c: Ctx, l: string[]) => l.every(e => c.at(e)[0] === 'Y')
export function ollEdges(c: Ctx) {
  c.stage = 'eoll'
  flipParity(c)
  if (yellowEdgesUp(c) === 4) return
  const up = TOPE.filter(e => c.at(e)[0] === 'Y').length
  if (!up) {
    c.step(L('Yellow dot', 'Gelber Punkt'), L('No yellow edge faces up. Do the line recipe; an <b>L</b> or a line appears.', 'Keine gelbe Kante zeigt nach oben. Mach die Linien-Zugfolge; es entsteht ein <b>L</b> oder eine Linie.'), ['U'], true).part(L('Line recipe', 'Linien-Zugfolge'), "F R U R' U' F'")
  }
  const b = tryAlgs(c, [{ name: L('Line', 'Linie'), alg: "F R U R' U' F'" }, { name: L('L-shape', 'L-Form'), alg: "F U R U' R' F'" }], k => topY(k, TOPE), UTURNS, [''])!
  c.step(b.name, b.name === L('Line', 'Linie') ? L('Two opposite edges are yellow. Hold the line from <b>left to right</b>.', 'Zwei gegenüberliegende Kanten sind gelb. Halte die Linie von <b>links nach rechts</b>.') : L('Two neighbouring edges are yellow. Hold them at the <b>back and left</b>. Same idea as the line, but the inside is reversed: top first, then right.', 'Zwei benachbarte Kanten sind gelb. Halte sie <b>hinten und links</b>. Dieselbe Idee wie bei der Linie, nur innen umgekehrt: erst oben, dann rechts.'), ['U', ...TOPE.filter(e => c.at(e)[0] === 'Y')])
    .part(L('Position', 'In Position bringen'), b.pre).part(b.name + L(' recipe', ': Zugfolge'), b.alg)
}
export function ollCorners(c: Ctx) {
  c.stage = 'coll'
  if (topY(c, TOPC)) return
  const b = tryAlgs(c, OLL_CORNERS, k => topY(k, TOPC), UTURNS, [''])!
  c.step(b.name, L(`${OLL_CORNERS.find(a => a.name === b.name)!.see} There are only seven possible pictures; this one is <b>${b.name}</b>. It twists the corners and leaves everything else alone.`, `${OLL_CORNERS.find(a => a.name === b.name)!.see} Es gibt nur sieben mögliche Bilder; dieses heißt <b>${b.name}</b>. Die Zugfolge verdreht die Ecken und lässt alles andere in Ruhe.`), TOPC)
    .part(L('Position', 'In Position bringen'), b.pre).part(b.name, b.alg)
}
const cornersRel = (c: Ctx) => UTURNS.some(u => placedCorners(c.clone().run(u)) === 4)
const allTop = (c: Ctx) => SIDES.every(x => c.edgeOk('Y' + x)) && PAIRS.every(q => c.cornerOk('Y' + q))
export function pllCorners(c: Ctx) {
  c.stage = 'cpll'
  if (cornersRel(c)) return
  const b = tryAlgs(c, PLL_CORNERS, cornersRel, UTURNS, [''])!
  c.step(b.name === 'T-perm' ? L('Swap two neighbours: T-perm', 'Zwei Nachbarn tauschen: T-Perm') : L('Swap two diagonal corners: Y-perm', 'Zwei diagonale Ecken tauschen: Y-Perm'), b.name === 'T-perm'
    ? L('Look for a side whose two corners show the <b>same colour</b> (headlights). Hold them on the <b>left</b>: the T-perm swaps the two corners on the right.', 'Such eine Seite, deren zwei Ecken <b>dieselbe Farbe</b> zeigen (Scheinwerfer). Halte sie <b>links</b>: Der T-Perm tauscht die beiden Ecken rechts.')
    : L('No side has matching corner colours, so two <em>diagonal</em> corners have to swap. That is the Y-perm. Its second half is the beginning of the T-perm.', 'Keine Seite hat zwei gleiche Eckfarben, also müssen zwei <em>diagonale</em> Ecken tauschen. Das macht der Y-Perm. Seine zweite Hälfte ist der Anfang des T-Perms.'), TOPC)
    .part(L('Position', 'In Position bringen'), b.pre).part(b.name, b.alg)
}
export function pllEdgesStage(c: Ctx) {
  c.stage = 'epll'
  if (c.p.n === 4) {
    const k = UTURNS.map(u => c.clone().run(u)).find(k => placedCorners(k) === 4)!
    const pos = SIDES.map(x => TOPE.findIndex(e => k.at(e).includes(x))), home = SIDES.map(x => TOPE.findIndex(e => e.includes(k.faceOf(x))))
    let inv = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if ((pos[i] > pos[j]) !== (home[i] > home[j])) inv++
    if (inv % 2) {
      const b = tryAlgs(c, [{ name: 'x', alg: SWAP_PARITY[4] }], k => { const e = tryAlgs(k, pllEdges(4), allTop, UTURNS); return allTop(k) || !!e || UTURNS.some(u => allTop(k.clone().run(u))) }, UTURNS, [''])!
      c.step(L('Parity: two edges want to swap', 'Parität: Zwei Kanten wollen tauschen'), L('Only two edges are in the wrong place. On a 3×3×3 that is impossible; here it is a <b>4×4×4 special</b>. This recipe, using only the inner slice (<b>2R</b>) and double turns, swaps two opposite edges.', 'Nur zwei Kanten sind am falschen Platz. Beim 3×3×3 ist das unmöglich; hier ist es eine <b>Besonderheit des 4×4×4</b>. Diese Zugfolge, nur mit der inneren Scheibe (<b>2R</b>) und halben Drehungen, tauscht zwei gegenüberliegende Kanten.'), TOPE, true)
        .part(L('Position', 'In Position bringen'), b.pre).part(L('Swap', 'Tauschen'), b.alg)
    }
  }
  const done = UTURNS.find(u => allTop(c.clone().run(u)))
  if (done !== undefined) { if (done) c.step(L('Last turn!', 'Letzter Zug!'), L('Turn the top until everything lines up.', 'Dreh oben, bis alles zusammenpasst.'), TOPE).part(L('Line up', 'Ausrichten'), done); return }
  const b = tryAlgs(c, pllEdges(c.p.n), allTop, UTURNS)!
  const why: Record<string, string> = {
    Ua: L('One side is complete. Hold it at the <b>back</b>; the other three edges move around in a circle, <b>counter-clockwise</b>.', 'Eine Seite ist fertig. Halte sie <b>hinten</b>; die anderen drei Kanten wandern im Kreis, <b>gegen den Uhrzeigersinn</b>.'),
    Ub: L('One side is complete. Hold it at the <b>back</b>; the other three edges move around in a circle, <b>clockwise</b>.', 'Eine Seite ist fertig. Halte sie <b>hinten</b>; die anderen drei Kanten wandern im Kreis, <b>im Uhrzeigersinn</b>.'),
    'H-': L('Every edge has to trade places with the one <b>opposite</b>.', 'Jede Kante muss mit der <b>gegenüberliegenden</b> tauschen.'), 'Z-': L('Every edge has to trade places with a <b>neighbour</b>.', 'Jede Kante muss mit einer <b>benachbarten</b> tauschen.'),
  }
  c.step(b.name, L(`The corners are finished, only the edges are left. ${why[b.name.slice(0, 2)]}`, `Die Ecken sind fertig, nur die Kanten fehlen noch. ${why[b.name.slice(0, 2)]}`), TOPE).part(L('Position', 'In Position bringen'), b.pre).part(b.name, b.alg).part(L('Line up', 'Ausrichten'), b.post)
}
export function cfop(c: Ctx) {
  hold(c, 'Y', L('Hold the cube with <b>yellow on top</b> and white at the bottom. You will keep it like this for the whole solve, so you never have to flip the cube over.', 'Halte den Würfel mit <b>Gelb oben</b> und Weiß unten. So bleibt er während der ganzen Lösung, du musst ihn also nie umdrehen.'))
  cross(c); f2l(c); lastLayer2look(c)
}
export function lastLayer2look(c: Ctx) { ollEdges(c); ollCorners(c); pllCorners(c); pllEdgesStage(c) }

/* ---------- Ortega (2x2) ---------- */
const PBL = [
  { name: L('Diagonal both', 'Beide diagonal'), alg: 'R2 F2 R2', see: L('Both layers need a <b>diagonal</b> swap.', 'In beiden Ebenen müssen <b>diagonale</b> Ecken tauschen.') },
  { name: L('Neighbours both', 'Beide benachbart'), alg: "R2 U' B2 U2 R2 U' R2", see: L('Both layers have one matching side. Each needs two <b>neighbours</b> swapped.', 'Beide Ebenen haben eine passende Seite. In jeder müssen zwei <b>benachbarte</b> Ecken tauschen.') },
  { name: L('Neighbours one', 'Eine benachbart'), alg: "R U R' F' R U R' U' R' F R2 U' R'", see: L('One layer is finished; the other needs two <b>neighbours</b> swapped. Finished layer goes to the bottom.', 'Eine Ebene ist fertig; in der anderen müssen zwei <b>benachbarte</b> Ecken tauschen. Die fertige Ebene kommt nach unten.') },
  { name: L('Diagonal one', 'Eine diagonal'), alg: "F R U' R' U' R U R' F' R U R' U' R' F R F'", see: L('One layer is finished; the other needs a <b>diagonal</b> swap. Finished layer goes to the bottom.', 'Eine Ebene ist fertig; in der anderen müssen <b>diagonale</b> Ecken tauschen. Die fertige Ebene kommt nach unten.') },
  { name: L('Mixed', 'Gemischt'), alg: "R U' R F2 R' U R'", see: L('One layer needs a <b>diagonal</b> swap, the other a swap of <b>neighbours</b>.', 'In einer Ebene müssen <b>diagonale</b> Ecken tauschen, in der anderen <b>benachbarte</b>.') },
]
const faceAll = (c: Ctx, f: string, x: string) => { const i = c.face(f) * 4; return [0, 1, 2, 3].every(k => c.s[i + k] === x) }
export const anyFace = (c: Ctx, x: string) => c.p.faces.some(f => faceAll(c, f.name, x))
const bothFaces = (c: Ctx) => anyFace(c, 'W') && anyFace(c, 'Y')
const solved2 = (c: Ctx) => c.p.stickers.every((t, i) => c.s[i] === c.s[t.face * 4])
export function ortega(c: Ctx) {
  c.stage = 'oface'
  if (!anyFace(c, 'W')) {
    // Pick the hold in which a white sticker already faces down and the face needs fewest turns.
    let best: { o: string[]; path: string[]; cost: number } | null = null
    const moves = ['R', 'U', 'F'].flatMap(T3).map(m => [m])
    for (const o of ['', 'x', "x'", 'x2', 'z', "z'"]) for (const y of YAWS) {
      const k = c.clone().run(o).run(y)
      if (k.at('DBL')[0] !== 'W') continue
      const path = bfs(c.p, k.s, s => [0, 1, 2, 3].every(i => s[c.face('D') * 4 + i] === 'W'), moves, s => s.map(x => x === 'W' ? 1 : 0).join(''))!
      const cost = path.length + len(o, y) * .6
      if (!best || cost < best.cost) best = { o: parseAlg(o + ' ' + y), path, cost }
    }
    c.step(L('One white side', 'Eine weiße Seite'), L(`Collect all four white stickers on the bottom. Only white counts here: the colours <em>around the edge</em> do not have to match, and that is what makes this method quick. This takes ${best!.path.length} turn${best!.path.length > 1 ? 's' : ''}; try to see them before you start.`, `Sammle alle vier weißen Sticker unten. Hier zählt nur Weiß: Die Farben <em>rundherum</em> müssen nicht passen, und genau das macht diese Methode so schnell. Es braucht ${best!.path.length} ${best!.path.length > 1 ? 'Züge' : 'Zug'}; versuch sie zu sehen, bevor du anfängst.`), CORNER_SLOTS.filter(s => c.at(s).includes('W')))
      .part(L('Turn the whole cube', 'Ganzen Würfel drehen'), best!.o).part(L('Gather white', 'Weiß sammeln'), best!.path)
  } else if (!faceAll(c, 'D', 'W')) {
    c.step(L('White goes down', 'Weiß nach unten'), L('Hold the cube with the finished white side at the bottom.', 'Halte den Würfel mit der fertigen weißen Seite nach unten.'), []).part(L('Turn the whole cube', 'Ganzen Würfel drehen'), ['x2', 'x', "x'", 'z', "z'"].find(m => faceAll(c.clone().run(m), 'D', 'W'))!)
  }
  c.stage = 'ooll'
  if (!faceAll(c, 'U', 'Y')) {
    const b = tryAlgs(c, OLL_CORNERS, k => faceAll(k, 'U', 'Y'), UTURNS, [''])!
    c.step(b.name, L(`${OLL_CORNERS.find(a => a.name === b.name)!.see} That picture is called <b>${b.name}</b>. The recipe turns all yellow stickers up and keeps the white side white.`, `${OLL_CORNERS.find(a => a.name === b.name)!.see} Dieses Bild heißt <b>${b.name}</b>. Die Zugfolge dreht alle gelben Sticker nach oben und lässt die weiße Seite weiß.`), TOPC).part(L('Position', 'In Position bringen'), b.pre).part(b.name, b.alg)
  }
  c.stage = 'opbl'
  if (solved2(c)) return
  const done = UTURNS.find(u => solved2(c.clone().run(u)))
  if (done) { c.step(L('Last turn!', 'Letzter Zug!'), L('Turn the top until everything lines up.', 'Dreh oben, bis alles zusammenpasst.'), TOPC).part(L('Line up', 'Ausrichten'), done); return }
  const pre = ['', 'z2'].flatMap(z => YAWS.flatMap(y => UTURNS.map(u => [z, y, u].filter(Boolean).join(' '))))
  const b = tryAlgs(c, PBL, solved2, pre)!
  c.step(L('Fix both layers at once', 'Beide Ebenen auf einmal'), L(`Compare the corners along each side: two equal colours next to each other are a match. ${PBL.find(a => a.name === b.name)!.see}`, `Vergleiche die Ecken entlang jeder Seite: Zwei gleiche Farben nebeneinander passen zusammen. ${PBL.find(a => a.name === b.name)!.see}`), CORNER_SLOTS).part(L('Position', 'In Position bringen'), b.pre).part(b.name, b.alg).part(L('Line up', 'Ausrichten'), b.post)
}
export { bothFaces, solved2 }
