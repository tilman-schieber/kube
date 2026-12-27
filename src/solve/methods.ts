import { L } from '../core/i18n'
import { applyAlg, getPuzzle, isSolved, type PuzzleId } from '../core/puzzle'
import { CORNER_SLOTS, EDGE_SLOTS, UTURNS, edgeGroup, slot } from '../core/slots'
import { SIDES, beginner2, beginner3, crossDone, middleDone, petals, placedCorners, sideMatches, whiteCorners, yellowEdgesUp } from './beginner'
import { centresDone, edgesDone, reduceThen } from './big'
import { anyFace, bothFaces, cfop, ortega, pairsDone } from './cfop'
import { Ctx, axialSlots, faceCentre, tidy, tipSlots, type Plan } from './ctx'
import { fast2, fast3, fastBig, fastPyra } from './fast'
import { axialsDone, baseDone, pyraBeginner, tipsDone } from './pyra'

/** Goal picture: colours per sticker, '.' = not important yet. */
export interface Pic { id: PuzzleId; colors: string[]; note?: string }
export interface Stage { title: string; goal: string; spot?: string; pic?: (id: PuzzleId) => Pic; max: number; score: (c: Ctx) => number }

const keep3 = (names: string[], whiteUp = false, note?: string) => (): Pic => {
  const p = getPuzzle('3'), base = whiteUp ? p.solved : applyAlg(p, p.solved, 'z2'), on = new Set(names.flatMap(n => slot(p, n)))
  return { id: '3', colors: base.map((c, i) => on.has(i) ? c : '.'), note }
}
const keep2 = (names: string[], whiteUp = false, note?: string, only?: string) => (): Pic => {
  const p = getPuzzle('2'), base = whiteUp ? p.solved : applyAlg(p, p.solved, 'z2'), on = new Set(names.flatMap(n => slot(p, n)))
  return { id: '2', colors: base.map((c, i) => on.has(i) && (!only || only.includes(c)) ? c : '.'), note }
}
const CEN = [...'URFDLB'], BOT = EDGE_SLOTS.slice(4, 8), BOTC = CORNER_SLOTS.slice(4), MID = EDGE_SLOTS.slice(8), TOPE = EDGE_SLOTS.slice(0, 4), TOPC = CORNER_SLOTS.slice(0, 4)
const BELOW = L('Seen from the white side', 'Von der weißen Seite gesehen')
const two3 = [...CEN, ...BOT, ...BOTC, ...MID]
const topOnly = (pic: Pic, extra: string[], id: '2' | '3' = '3') => { const p = getPuzzle(id), base = applyAlg(p, p.solved, 'z2'); for (const n of extra) { const i = slot(p, n)[0]; pic.colors[i] = base[i] } return pic }
const full = (id: PuzzleId): Pic => { const p = getPuzzle(id); return { id, colors: p.isCube ? applyAlg(p, p.solved, 'z2') : p.solved.slice() } }
const big = (centres: string, edges: boolean, white = true) => (id: PuzzleId): Pic => {
  const p = getPuzzle(id), base = white ? p.solved : applyAlg(p, p.solved, 'z2')
  const on = new Set(p.faces.flatMap(f => { const k = faceCentre(p, f.name); return centres.includes(base[k[0]]) ? k : [] }))
  if (edges) EDGE_SLOTS.forEach(e => edgeGroup(p, e).forEach(i => on.add(i)))
  return { id, colors: base.map((c, i) => on.has(i) ? c : '.') }
}
const pyr = (f: (add: (idx: number[]) => void) => void) => (): Pic => {
  const p = getPuzzle('pyra'), on = new Set<number>(); f(i => i.forEach(x => on.add(x)))
  return { id: 'pyra', colors: p.solved.map((c, i) => on.has(i) ? c : '.') }
}
const P = () => getPuzzle('pyra'), V = ['U', 'L', 'R', 'B']
const solved = (c: Ctx) => isSolved(c.p, c.s) ? 1 : 0
const flat = (c: Ctx, f: string, x: string) => { const i = c.face(f) * c.p.n ** 2; return Array.from({ length: c.p.n ** 2 }, (_, k) => c.s[i + k] === x).every(Boolean) }

/** Most stickers of one colour collected on a single side. */
const gathered = (c: Ctx, x: string) => Math.max(...CEN.map(f => faceCentre(c.p, f).filter(i => c.s[i] === x).length)) / (c.p.n - 2) ** 2
const allCentres = (c: Ctx) => { const n = centresDone(c); return n === 6 ? 60 : n * 10 + Math.max(...['G', 'R', 'B', 'O'].map(x => gathered(c, x)).filter(v => v < 1), 0) * 9 }
export const STAGES: Record<string, Stage> = {
  daisy: { title: L('The flower', 'Die Blume'), max: 4, score: c => { const n = petals(c); return SIDES.every(x => c.edgeOk('W' + x) || c.findEdge('W' + x)[0] === (c.p.faces.find(f => c.cen(f.name) === 'Y')!.name)) ? 4 : Math.min(n, 3) },
    goal: L('Make a daisy: four white edge pieces around the <b>yellow</b> centre, like petals. The colours on the sides don’t matter yet.', 'Bau eine Blume: vier weiße Kantensteine rund um das <b>gelbe</b> Zentrum, wie Blütenblätter. Die Farben an den Seiten sind noch egal.'),
    spot: L('Look for white stickers on <em>edge</em> pieces: the ones with exactly two colours. Ignore the corners for now.', 'Such weiße Sticker auf <em>Kanten</em>: Das sind die Steine mit genau zwei Farben. Die Ecken kannst du vorerst ignorieren.'),
    pic: () => { const k = keep3(CEN)(), p = getPuzzle('3'); TOPE.forEach(e => { k.colors[slot(p, e)[0]] = 'W' }); return k } },
  cross: { title: L('White cross', 'Weißes Kreuz'), max: 4, score: crossDone, goal: L('Fold the petals down to the white side, one at a time, so that each also matches the centre next to it. You get a white cross whose arms fit the sides.', 'Klapp die Blütenblätter einzeln auf die weiße Seite, sodass jedes auch zum Zentrum daneben passt. Es entsteht ein weißes Kreuz, dessen Arme zu den Seiten passen.'),
    spot: L('A centre never moves. It tells you which colour its whole side will be.', 'Ein Zentrum bewegt sich nie. Es verrät dir, welche Farbe seine ganze Seite bekommt.'), pic: keep3([...CEN, ...TOPE], true, BELOW) },
  corners: { title: L('White corners', 'Weiße Ecken'), max: 4, score: whiteCorners, goal: L('Put the four white corners in. After this the white side and the first ring around it are done.', 'Setz die vier weißen Ecken ein. Danach sind die weiße Seite und der erste Ring darum fertig.'),
    spot: L('You need just one recipe here, the <b>righty trick</b>: right side up, top left, right side down, top right. Practise it until your hand does it alone. You will use it in almost every later stage.', 'Hier brauchst du nur eine Zugfolge, den <b>Rechts-Trick</b>: rechte Seite hoch, oben nach links, rechte Seite runter, oben nach rechts. Üb ihn, bis deine Hand ihn von selbst kann. Du brauchst ihn später immer wieder.'),
    pic: id => id === '2' ? keep2(TOPC, true, BELOW)() : keep3([...CEN, ...TOPE, ...TOPC], true, BELOW)() },
  middle: { title: L('Middle layer', 'Mittlere Ebene'), max: 4, score: middleDone, goal: L('Four edges fill the ring in the middle. Two of the three layers are then finished.', 'Vier Kanten füllen den Ring in der Mitte. Dann sind zwei der drei Ebenen fertig.'),
    spot: L('Look on top for edges <em>without yellow</em>. Those are the ones that belong in the middle.', 'Such oben nach Kanten <em>ohne Gelb</em>. Die gehören in die Mitte.'), pic: keep3(two3) },
  ycross: { title: L('Yellow cross', 'Gelbes Kreuz'), max: 4, score: yellowEdgesUp, goal: L('Turn the yellow edges up, so you see a yellow cross on top. The sides of the cross don’t have to match yet.', 'Dreh die gelben Kanten nach oben, sodass du oben ein gelbes Kreuz siehst. Die Seiten des Kreuzes müssen noch nicht passen.'),
    spot: L('There are only three pictures: a dot, an L or a line. Ignore the corners when you look.', 'Es gibt nur drei Bilder: Punkt, L oder Linie. Beachte die Ecken dabei nicht.'), pic: () => topOnly(keep3(two3)(), TOPE) },
  yedges: { title: L('Cross meets sides', 'Kreuz trifft Seiten'), max: 4, score: sideMatches, goal: L('Shuffle the yellow edges so that each one also matches its side.', 'Ordne die gelben Kanten so, dass jede auch zu ihrer Seite passt.'), pic: keep3([...two3, ...TOPE]) },
  ycorners: { title: L('Corners find home', 'Ecken nach Hause'), max: 4, score: placedCorners,
    goal: L('Bring every yellow corner to the place where it belongs. It may still be twisted; only the <em>place</em> counts.', 'Bring jede gelbe Ecke an den Platz, an den sie gehört. Sie darf noch verdreht sein; nur der <em>Platz</em> zählt.'),
    spot: L('A corner is at home when its three colours are the colours of the three sides it touches, in any order.', 'Eine Ecke ist zu Hause, wenn ihre drei Farben die Farben der drei Seiten sind, die sie berührt, egal in welcher Reihenfolge.'), pic: id => id === '2' ? keep2(BOTC)() : keep3([...two3, ...TOPE])() },
  ytwist: { title: L('Twist the corners', 'Ecken verdrehen'), max: 1, score: solved, goal: L('All that is left is twisting the corners on the spot. One recipe of four turns does it.', 'Jetzt müssen sich nur noch die Ecken an Ort und Stelle drehen. Eine Zugfolge aus vier Zügen genügt.'), pic: id => full(id === '2' ? '2' : '3') },

  fcross: { title: L('Cross in one go', 'Kreuz ohne Umweg'), max: 4, score: crossDone, goal: L('Build the white cross directly at the bottom, without the flower. Eight turns are always enough.', 'Bau das weiße Kreuz direkt unten, ohne die Blume. Acht Züge reichen immer.'), pic: keep3([...CEN, ...TOPE], true, BELOW) },
  f2l: { title: L('Corner + edge pairs', 'Paare aus Ecke + Kante'), max: 4, score: pairsDone, goal: L('Instead of corners first and edges later, put both in <b>together as a pair</b>. Four pairs finish the first two layers.', 'Statt erst die Ecken und später die Kanten setzt du beide <b>zusammen als Paar</b> ein. Vier Paare, und die ersten zwei Ebenen sind fertig.'),
    spot: L('Each pair is a white corner and the edge with its two other colours. Find both before you turn anything.', 'Ein Paar besteht aus einer weißen Ecke und der Kante mit ihren zwei anderen Farben. Such beide, bevor du etwas drehst.'), pic: keep3(two3) },
  eoll: { title: L('Yellow cross', 'Gelbes Kreuz'), max: 4, score: yellowEdgesUp, goal: L('Turn the yellow edges up. One recipe is always enough now, or two if you start from a dot.', 'Dreh die gelben Kanten nach oben. Jetzt genügt immer eine Zugfolge, oder zwei, wenn du mit einem Punkt beginnst.'), pic: () => topOnly(keep3(two3)(), TOPE) },
  coll: { title: L('Yellow side', 'Gelbe Seite'), max: 1, score: c => 'URFDLB'.split('').some(f => flat(c, f, 'Y')) || (c.p.n > 3 && c.p.faces.some(f => flat(c, f.name, 'Y'))) ? 1 : 0, goal: L('Turn all four corners at once, so that the whole top is yellow. Seven pictures, seven recipes.', 'Dreh alle vier Ecken auf einmal, sodass oben alles gelb ist. Sieben Bilder, sieben Zugfolgen.'), pic: () => topOnly(keep3(two3)(), [...TOPE, ...TOPC]) },
  cpll: { title: L('Place the corners', 'Ecken platzieren'), max: 1, score: c => { const t = c.p.faces.find(f => c.cen(f.name) === 'Y')!.name; if (t !== 'U') return 0; return UTURNS.some(u => placedCorners(c.clone().run(u)) === 4) ? 1 : 0 }, goal: L('Swap corners until every side has two matching corners. Two recipes cover every case.', 'Tausch Ecken, bis jede Seite zwei passende Ecken hat. Zwei Zugfolgen decken alle Fälle ab.'), pic: keep3([...two3, ...TOPC]) },
  epll: { title: L('Place the edges', 'Kanten platzieren'), max: 1, score: solved, goal: L('Only edges are left. Four recipes, and the cube is solved.', 'Nur noch die Kanten. Vier Zugfolgen, und der Würfel ist gelöst.'), pic: () => full('3') },

  oface: { title: L('One white side', 'Eine weiße Seite'), max: 1, score: c => anyFace(c, 'W') ? 1 : 0, goal: L('Gather the four white stickers on one side. Don’t worry about the ring around it.', 'Sammle die vier weißen Sticker auf einer Seite. Der Ring darum ist egal.'), pic: keep2(TOPC, true, BELOW, 'W') },
  ooll: { title: L('Yellow side', 'Gelbe Seite'), max: 1, score: c => bothFaces(c) ? 1 : 0, goal: L('Turn the whole opposite side yellow with one recipe. Seven pictures are possible.', 'Mach die ganze gegenüberliegende Seite mit einer Zugfolge gelb. Sieben Bilder sind möglich.'), pic: keep2(TOPC, false, undefined, 'Y') },
  opbl: { title: L('Both layers at once', 'Beide Ebenen auf einmal'), max: 1, score: solved, goal: L('Put the corners of the top <em>and</em> bottom layer in order with a single recipe.', 'Ordne die Ecken der oberen <em>und</em> der unteren Ebene mit einer einzigen Zugfolge.'), pic: () => full('2') },

  centre1: { title: L('White centre', 'Weißes Zentrum'), max: 1, score: c => gathered(c, 'W'), goal: L('On big cubes the centre is made of several pieces. First bring all the white ones together.', 'Bei großen Würfeln besteht das Zentrum aus mehreren Steinen. Bring zuerst alle weißen zusammen.'),
    spot: L('One idea carries this whole part: <b>up, away, down</b>. Wide turn up, move the pieces out of the way, wide turn back.', 'Eine Idee trägt diesen ganzen Teil: <b>hoch, weg, runter</b>. Breite Drehung hoch, die Steine aus dem Weg räumen, breite Drehung zurück.'), pic: big('W', false) },
  centre2: { title: L('Yellow centre', 'Gelbes Zentrum'), max: 1, score: c => gathered(c, 'Y'), goal: L('Build yellow on the side opposite white, without breaking white.', 'Bau Gelb gegenüber von Weiß, ohne Weiß kaputt zu machen.'), pic: big('Y', false, false) },
  centre3: { title: L('The other centres', 'Die übrigen Zentren'), max: 60, score: allCentres, goal: L('Now the four sides in between. When all six centres are done, you never have to think about them again.', 'Jetzt die vier Seiten dazwischen. Sind alle sechs Zentren fertig, musst du nie mehr an sie denken.'), pic: big('WYGRBO', false) },
  edges: { title: L('Pair the edges', 'Kanten paaren'), max: 12, score: edgesDone, goal: L('Join the edge pieces with the same two colours, until each of the twelve edges is one solid block. Then your cube behaves like a 3×3×3.', 'Verbinde die Kantensteine mit denselben zwei Farben, bis jede der zwölf Kanten ein fester Block ist. Dann verhält sich dein Würfel wie ein 3×3×3.'),
    spot: L('You need just one recipe: lower layers over, flip the edge at the front right, lower layers back.', 'Du brauchst nur eine Zugfolge: untere Ebenen hinüber, Kante vorne rechts kippen, untere Ebenen zurück.'), pic: big('WYGRBO', true) },

  tips: { title: L('Tips', 'Spitzen'), max: 4, score: tipsDone, goal: L('Start with a gift: the four tips only need a twist.', 'Zum Anfang ein Geschenk: Die vier Spitzen musst du nur drehen.'), pic: pyr(add => V.forEach(v => { add(tipSlots(P(), v)); add(axialSlots(P(), v)) })) },
  pcentre: { title: L('Centres', 'Mittelsteine'), max: 3, score: axialsDone, goal: L('Turn the corners until, on every side, the three triangles around the middle have the same colour. Now you know which colour each side will be.', 'Dreh die Ecken, bis auf jeder Seite die drei Dreiecke um die Mitte dieselbe Farbe haben. Jetzt weißt du, welche Farbe jede Seite bekommt.'), pic: pyr(add => V.forEach(v => { add(tipSlots(P(), v)); add(axialSlots(P(), v)) })) },
  pbase: { title: L('Bottom edges', 'Untere Kanten'), max: 3, score: baseDone, goal: L('Put in the three edges of the bottom layer. Only the top three edges are left after that.', 'Setz die drei Kanten der unteren Ebene ein. Danach fehlen nur noch die drei oberen.'), spot: L('The bottom colour never leaves the bottom. Look for edges that carry it.', 'Die Farbe der Unterseite bleibt immer unten. Such nach Kanten, die sie tragen.'),
    pic: pyr(add => { V.forEach(v => { add(tipSlots(P(), v)); add(axialSlots(P(), v)) }); ['FD', 'RD', 'LD'].forEach(e => add(slot(P(), e))) }) },
  plast: { title: L('Last three edges', 'Die letzten drei Kanten'), max: 1, score: solved, goal: L('Three edges, three recipes: circle left, circle right, or flip two.', 'Drei Kanten, drei Zugfolgen: Kreis links, Kreis rechts oder zwei kippen.'), pic: full },
  fast: { title: L('Shortest way', 'Kürzester Weg'), max: 1, score: solved, goal: L('Follow the computer’s route. Watch how pieces travel together, but don’t try to memorise it.', 'Folge der Route des Computers. Achte darauf, wie Steine gemeinsam wandern, aber versuch nicht, sie auswendig zu lernen.'), pic: full },
}

export interface Method { id: string; name: string; level: string; blurb: string; stages: string[]; run: (c: Ctx) => void }
const B3 = ['daisy', 'cross', 'corners', 'middle', 'ycross', 'yedges', 'ycorners', 'ytwist'], C3 = ['fcross', 'f2l', 'eoll', 'coll', 'cpll', 'epll'], RED = ['centre1', 'centre2', 'centre3', 'edges']
const redB: Method = { id: 'beginner', name: L('Centres, edges, then the flower', 'Zentren, Kanten, dann die Blume'), level: L('Start here', 'Hier anfangen'), blurb: L('Turn the big cube into a 3×3×3, then finish with the beginner method. If you know the 3×3×3, you only learn three new ideas.', 'Mach aus dem großen Würfel einen 3×3×3 und löse ihn mit der Anfängermethode fertig. Wenn du den 3×3×3 kannst, lernst du nur drei neue Ideen.'), stages: [...RED, ...B3], run: c => reduceThen(c, beginner3) }
const redC: Method = { id: 'cfop', name: L('Centres, edges, then pairs', 'Zentren, Kanten, dann Paare'), level: L('Next step', 'Nächster Schritt'), blurb: L('The same reduction, finished with corner-edge pairs and one-look recipes for the last layer.', 'Derselbe Anfang, aber fertig gelöst mit Paaren aus Ecke und Kante und Zugfolgen für die letzte Ebene.'), stages: [...RED, ...C3], run: c => reduceThen(c, cfop) }
const fastBigM = (n: string): Method => ({ id: 'fast', name: L('Shortest way I can find', 'Kürzester Weg, den ich finde'), level: L('Just solve it', 'Einfach lösen'), blurb: L(`Nobody can compute the truly shortest ${n} solution in reasonable time. This compares 50 routes for centres and edges, then finishes like a computer.`, `Die wirklich kürzeste Lösung für einen ${n} kann niemand in vernünftiger Zeit berechnen. Hier werden 50 Routen für Zentren und Kanten verglichen, und den Schluss löst eine Computersuche.`), stages: [...RED, 'fast'], run: fastBig })
export const METHODS: Record<PuzzleId, Method[]> = {
  '2': [
    { id: 'beginner', name: L('Layer by layer', 'Ebene für Ebene'), level: L('Start here', 'Hier anfangen'), blurb: L('Build the white layer, then place and twist the yellow corners. Three short recipes, all of which you can reuse on the 3×3×3.', 'Bau die weiße Ebene, dann platzierst und verdrehst du die gelben Ecken. Drei kurze Zugfolgen, die du alle beim 3×3×3 wieder brauchst.'), stages: ['corners', 'ycorners', 'ytwist'], run: beginner2 },
    { id: 'ortega', name: 'Ortega', level: L('Next step', 'Nächster Schritt'), blurb: L('White side, yellow side, then both layers at once. Fewer turns, more pictures to recognise.', 'Weiße Seite, gelbe Seite, dann beide Ebenen auf einmal. Weniger Züge, dafür mehr Bilder zum Erkennen.'), stages: ['oface', 'ooll', 'opbl'], run: ortega },
    { id: 'fast', name: L('Shortest way', 'Kürzester Weg'), level: L('Just solve it', 'Einfach lösen'), blurb: L('The provably shortest solution, never more than 11 turns.', 'Die nachweislich kürzeste Lösung, nie mehr als 11 Züge.'), stages: ['fast'], run: fast2 },
  ],
  '3': [
    { id: 'beginner', name: L('The yellow flower', 'Die gelbe Blume'), level: L('Start here', 'Hier anfangen'), blurb: L('Make a daisy around the yellow centre, fold it into a white cross, and build up layer by layer. Few recipes, and a reason for each.', 'Bau eine Blume um das gelbe Zentrum, klapp sie zu einem weißen Kreuz und arbeite dich Ebene für Ebene hoch. Wenige Zugfolgen, und für jede einen Grund.'), stages: B3, run: beginner3 },
    { id: 'cfop', name: L('Cross, pairs, last layer', 'Kreuz, Paare, letzte Ebene'), level: L('Next step', 'Nächster Schritt'), blurb: L('The road to speedcubing (CFOP with a two-look last layer): solve corners and edges together, then recognise pictures on top.', 'Der Weg zum Speedcubing (CFOP mit letzter Ebene in Teilschritten): Ecken und Kanten zusammen lösen, dann oben Bilder erkennen.'), stages: C3, run: cfop },
    { id: 'fast', name: L('Shortest way', 'Kürzester Weg'), level: L('Just solve it', 'Einfach lösen'), blurb: L('About 20 turns, found by a two-phase computer search. Impressive to watch, impossible to do by eye.', 'Rund 20 Züge, gefunden von einer Computersuche in zwei Phasen. Beeindruckend anzusehen, mit bloßem Auge nicht zu schaffen.'), stages: ['fast'], run: fast3 },
  ],
  '4': [redB, redC, fastBigM('4×4×4')], '5': [redB, redC, fastBigM('5×5×5')],
  pyra: [
    { id: 'beginner', name: L('Tips, bottom, top', 'Spitzen, unten, oben'), level: L('Start here', 'Hier anfangen'), blurb: L('Tips and centres almost solve themselves. Then three bottom edges by understanding, and three top edges by recipe.', 'Spitzen und Mittelsteine lösen sich fast von selbst. Dann drei untere Kanten mit Verstehen und drei obere mit Zugfolgen.'), stages: ['tips', 'pcentre', 'pbase', 'plast'], run: pyraBeginner },
    { id: 'fast', name: L('Shortest way', 'Kürzester Weg'), level: L('Just solve it', 'Einfach lösen'), blurb: L('The provably shortest solution: at most 11 turns, plus the tips.', 'Die nachweislich kürzeste Lösung: höchstens 11 Züge, dazu die Spitzen.'), stages: ['tips', 'fast'], run: fastPyra },
  ],
}
export const getMethod = (id: PuzzleId, m: string) => METHODS[id].find(x => x.id === m)!

export function makePlan(id: PuzzleId, method: string, start: string[]): Plan {
  const c = new Ctx(id, start)
  if (!isSolved(c.p, start)) getMethod(id, method).run(c)
  // Picking up the cube belongs to whatever comes first.
  c.steps.forEach((x, i) => { x.stage ||= c.steps.slice(i).find(y => y.stage)?.stage ?? getMethod(id, method).stages[0] })
  return { puzzle: id, method, start: start.slice(), steps: tidy(c.steps) }
}
/** How far along the method a position is; grows with every finished piece of work. */
export function rank(id: PuzzleId, method: string, s: string[]): number {
  const c = new Ctx(id, s), st = getMethod(id, method).stages
  for (let i = 0; i < st.length; i++) {
    const v = STAGES[st[i]].score(c)
    if (v < STAGES[st[i]].max) return i * 100 + v
  }
  return st.length * 100
}
