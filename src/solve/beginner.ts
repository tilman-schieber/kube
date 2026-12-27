/** Layer-by-layer with the daisy ("yellow flower"). Works on 3x3 and on reduced 4x4/5x5; corner stages also on 2x2. */
import { L } from '../core/i18n'
import { YAWS, UTURNS, Ctx, tag } from './ctx'
import { parseAlg } from '../core/puzzle'
import { CORNER_SLOTS, yawName } from '../core/slots'

const TOP = ['UF', 'UR', 'UB', 'UL']
export const SIDES = ['G', 'R', 'B', 'O']
export const PAIRS = ['GR', 'RB', 'BO', 'OG']
export const RIGHTY = "R U R' U'"
export const DROP = "R' D' R D"
export const ALG = {
  right: "U R U' R' U' F' U F", left: "U' L' U L U F U' F'",
  cross: "F R U R' U' F'", sune: "R U R' U R U2 R'", niklas: "U R U' L' U R' U' L",
}
const say = (yaw: string) => yaw ? L('Turn the whole cube', 'Ganzen Würfel drehen') : ''
export const len = (...a: string[]) => a.reduce((n, x) => n + parseAlg(x).length, 0)

/** Get yellow on top (white below). */
export function hold(c: Ctx, top = 'Y', why = L('Hold the cube with the <b>yellow centre on top</b>, so white is at the bottom. We build the white side first, but upside down: that way you can always see the pieces you still need.', 'Halte den Würfel so, dass das <b>gelbe Zentrum oben</b> ist; Weiß ist dann unten. Wir bauen zuerst die weiße Seite, aber kopfüber: So siehst du immer die Steine, die noch fehlen.')) {
  if (c.cen('U') === top) return
  const t = ['x2', 'z2', 'x', "x'", 'z', "z'"].find(m => c.clone().run(m).cen('U') === top)!
  c.step(L('Pick up the cube', 'Nimm den Würfel in die Hand'), why, []).part(L('Turn the whole cube', 'Ganzen Würfel drehen'), c.cen('D') === top ? 'z2' : t)
}

export const petals = (c: Ctx) => SIDES.filter(x => { const l = c.findEdge('W' + x); return c.cen(l[0]) === 'Y' }).length
export const crossDone = (c: Ctx) => SIDES.filter(x => c.edgeOk('W' + x)).length

export function daisy(c: Ctx) {
  c.stage = 'daisy'
  if (SIDES.every(x => c.edgeOk('W' + x) || c.findEdge('W' + x)[0] === 'U')) return
  for (let guard = 0; guard < 12; guard++) {
    const todo = SIDES.filter(x => c.findEdge('W' + x)[0] !== 'U')
    if (!todo.length) return
    type Opt = { x: string; yaw: string; parts: [string, string][]; kind: string; cost: number }
    let best: Opt | null = null
    const free = (k: Ctx, spot: string) => k.at(spot)[0] !== 'W'
    /** Shortest top turn that leaves a petal-free spot above. */
    const clear = (k: Ctx, spot: string) => UTURNS.slice().sort((a, b) => len(a) - len(b)).find(u => free(k.clone().run(u), spot))!
    for (const x of todo) for (let y = 0; y < 4; y++) {
      const loc = yawName(c.findEdge('W' + x), y), k = c.clone().run(YAWS[y]), parts: [string, string][] = []
      let kind = ''
      const go = (label: string, m: string) => { if (m) { parts.push([label, m]); k.run(m) } }
      const lift: Record<string, [string, string]> = { RF: ["F'", 'UF'], LF: ['F', 'UF'], FR: ['R', 'UR'], FL: ["L'", 'UL'] }
      const doLift = (l: string) => { go(L('Make room above', 'Oben Platz machen'), clear(k, lift[l][1])); go(L('Lift the petal', 'Blütenblatt anheben'), lift[l][0]) }
      if (lift[loc]) { kind = 'side'; doLift(loc) }
      else if (loc === 'DF') { kind = 'down'; go(L('Make room above', 'Oben Platz machen'), clear(k, 'UF')); go(L('Swing it up', 'Nach oben schwingen'), 'F2') }
      else if (loc === 'FD') { kind = 'tucked'; go(L('Make room above', 'Oben Platz machen'), clear(k, 'UF')); go(L('Bring it to the side', 'Zur Seite holen'), "F'"); doLift('FR') }
      else if (loc === 'FU') { kind = 'flipped'; go(L('Bring it to the side', 'Zur Seite holen'), 'F'); doLift('FR') }
      else continue
      const cost = parts.reduce((n, p) => n + len(p[1]), 0) + (y ? 1.5 : 0)
      if (!best || cost < best.cost) best = { x, yaw: YAWS[y], parts, kind, cost }
    }
    const b = best!, piece = tag('W' + b.x), why: Record<string, string> = {
      side: L(`The ${piece} edge sits in the middle layer. One turn of the side that does <em>not</em> hold its white sticker lifts it to the top, white facing up.`, `Die Kante ${piece} steckt in der mittleren Ebene. Dreh die Seite, auf der ihr weißer Sticker <em>nicht</em> liegt, einmal: Schon ist sie oben, mit Weiß nach oben.`),
      down: L(`The ${piece} edge is at the bottom with white facing the table. Turn its side twice and it lands on top, white up.`, `Die Kante ${piece} ist unten, Weiß zeigt zum Tisch. Dreh ihre Seite zweimal, dann landet sie oben, mit Weiß nach oben.`),
      tucked: L(`The ${piece} edge is at the bottom, but white faces sideways. Going straight up would leave white on the side, so first bring it to the middle layer, then lift it.`, `Die Kante ${piece} ist unten, aber Weiß zeigt zur Seite. Auf direktem Weg wäre Weiß auch oben an der Seite. Hol sie darum zuerst in die mittlere Ebene und heb sie dann an.`),
      flipped: L(`The ${piece} edge is already on top, but white faces sideways. Move it down into the middle layer, then lift it the other way round.`, `Die Kante ${piece} ist schon oben, aber Weiß zeigt zur Seite. Bring sie hinunter in die mittlere Ebene und heb sie dann andersherum wieder an.`),
    }
    c.step(L(`Petal ${petals(c) + 1}: ${tag('W' + b.x)}`, `Blütenblatt ${petals(c) + 1}: ${tag('W' + b.x)}`), why[b.kind] + (b.parts[0][0] === L('Make room above', 'Oben Platz machen') ? L(' The spot above is taken by another petal, so first turn the top until an empty spot is there.', ' Am Platz darüber sitzt schon ein anderes Blütenblatt. Dreh darum zuerst oben, bis dort ein freier Platz ist.') : ''), [c.findEdge('W' + b.x), 'U'])
    c.part(say(b.yaw), b.yaw)
    for (const [l, m] of b.parts) c.part(l, m)
  }
  throw new Error('daisy stuck')
}

export function whiteCross(c: Ctx) {
  c.stage = 'cross'
  for (let guard = 0; guard < 5; guard++) {
    const todo = SIDES.filter(x => !c.edgeOk('W' + x))
    if (!todo.length) return
    let best = { x: '', u: '', y: 0, cost: 99 }
    for (const x of todo) for (const u of UTURNS) for (let y = 0; y < 4; y++) {
      if (c.clone().run(YAWS[y]).run(u).findEdge('W' + x) !== 'UF' || yawName(c.faceOf(x), y) !== 'F') continue
      const cost = len(u) + (y ? 1.2 : 0); if (cost < best.cost) best = { x, u, y, cost }
    }
    const { x } = best
    c.step(L(`Fold down ${tag('W' + x)}`, `${tag('W' + x)} herunterklappen`), L(`Look at the <em>side</em> sticker of this petal: it is ${tag(x)}. Turn the top until it sits above the ${tag(x)} centre. Now the front side twice: the petal swings to the white side and matches both centres.`, `Schau auf den <em>seitlichen</em> Sticker dieses Blütenblatts: Er ist ${tag(x)}. Dreh oben, bis er über dem Zentrum ${tag(x)} steht. Dann die Vorderseite zweimal: Das Blütenblatt klappt auf die weiße Seite und passt zu beiden Zentren.`), [c.findEdge('W' + x), c.faceOf(x)])
    c.part(say(YAWS[best.y]), YAWS[best.y]).part(L('Match side colour and centre', 'Seitenfarbe zum Zentrum'), best.u).part(L('Fold it down', 'Herunterklappen'), 'F2')
  }
  throw new Error('cross stuck')
}

export const whiteCorners = (c: Ctx) => PAIRS.filter(q => c.cornerOk('W' + q)).length
export function corners(c: Ctx) {
  c.stage = 'corners'
  const two = c.p.n === 2
  for (let guard = 0; guard < 12; guard++) {
    const todo = PAIRS.filter(q => !c.cornerOk('W' + q))
    if (!todo.length) return
    let best: { q: string; y: number; u: string; reps: number; out: boolean; cost: number } | null = null
    for (const q of todo) {
      const loc = c.findCorner('W' + q), home = c.home('W' + q)
      const inTop = loc.includes('U'), sameSlot = [...loc].sort().join() === [...home].sort().join()
      const aim = inTop || sameSlot ? home : loc
      for (let y = 0; y < 4; y++) {
        if (!isFR(yawName(aim, y))) continue
        for (const u of inTop ? UTURNS : ['']) {
          const k = c.clone().run(YAWS[y]).run(u)
          if (inTop && !isFR(k.findCorner('W' + q))) continue
          let reps = 1
          if (inTop || sameSlot) { k.run(RIGHTY); while (!k.cornerOk('W' + q) && reps < 7) { k.run(RIGHTY); reps++ } }
          const out = !inTop && !sameSlot, cost = reps * 4 + len(u) + (y ? 1.2 : 0) + (out ? 30 : 0)
          if (!best || cost < best.cost) best = { q, y, u, reps, out, cost }
        }
      }
    }
    const b = best!, t = tag('W' + b.q)
    if (b.out) {
      c.step(L(`Free ${t}`, `${t} befreien`), L(`This corner is in the bottom layer, but in the wrong place. Do the <b>righty trick</b> once and it pops out to the top, where we can work with it.`, `Diese Ecke ist in der unteren Ebene, aber am falschen Platz. Mach den <b>Rechts-Trick</b> einmal: Sie springt nach oben heraus, und dort können wir mit ihr arbeiten.`), [c.findCorner('W' + b.q)])
        .part(say(YAWS[b.y]), YAWS[b.y]).part(L('Righty trick', 'Rechts-Trick'), RIGHTY)
      continue
    }
    const below = two ? L('the gap where it belongs', 'die Lücke, in die sie gehört,') : L(`the gap between the ${tag(b.q[0])} and ${tag(b.q[1])} centres`, `die Lücke zwischen den Zentren ${tag(b.q[0])} und ${tag(b.q[1])}`)
    c.step(L(`Corner ${whiteCorners(c) + 1}: ${t}`, `Ecke ${whiteCorners(c) + 1}: ${t}`), c.findCorner('W' + b.q).includes('U')
      ? L(`Hold ${below} at the front right, and turn the top until the corner sits right above it. Repeat the <b>righty trick</b> until the corner drops in with white facing down. Here it takes ${b.reps === 1 ? 'just one round' : `${b.reps} rounds`}.`, `Halte ${below} vorne rechts und dreh oben, bis die Ecke genau darüber sitzt. Wiederhole den <b>Rechts-Trick</b>, bis die Ecke mit Weiß nach unten hineinfällt. Hier braucht es ${b.reps === 1 ? 'nur eine Runde' : `${b.reps} Runden`}.`)
      : L(`The corner is in the right place but twisted. Hold it at the front right and repeat the <b>righty trick</b> until white faces down. ${b.reps} rounds here.`, `Die Ecke ist am richtigen Platz, aber verdreht. Halte sie vorne rechts und wiederhole den <b>Rechts-Trick</b>, bis Weiß nach unten zeigt. Hier sind es ${b.reps} Runden.`),
      [c.findCorner('W' + b.q), ...(two ? [] : [c.faceOf(b.q[0]), c.faceOf(b.q[1])])])
    c.part(say(YAWS[b.y]), YAWS[b.y]).part(L('Bring it above the gap', 'Über die Lücke bringen'), b.u)
    for (let i = 0; i < b.reps; i++) c.part(L(`Righty trick ${b.reps > 1 ? i + 1 : ''}`, `Rechts-Trick ${b.reps > 1 ? i + 1 : ''}`).trim(), RIGHTY)
  }
  throw new Error('corners stuck')
}
const isFR = (n: string) => n.includes('F') && n.includes('R')

export const middleDone = (c: Ctx) => PAIRS.filter(q => c.edgeOk(q)).length
export function middle(c: Ctx) {
  c.stage = 'middle'
  for (let guard = 0; guard < 12; guard++) {
    const todo = PAIRS.filter(q => !c.edgeOk(q))
    if (!todo.length) return
    let best: { q: string; y: number; u: string; right: boolean; cost: number } | null = null
    for (const q of todo) for (let y = 0; y < 4; y++) for (const u of UTURNS) {
      const k = c.clone().run(YAWS[y]).run(u), loc = k.findEdge(q)
      const [top, side] = loc === 'UF' ? [q[0], q[1]] : loc === 'FU' ? [q[1], q[0]] : ['', '']
      if (!top || k.cen('F') !== side) continue
      const cost = len(u) + (y ? 1.2 : 0)
      if (!best || cost < best.cost) best = { q, y, u, right: k.cen('R') === top, cost }
    }
    if (!best) {
      const q = todo.find(q => c.findEdge(q) !== undefined)!, loc = c.findEdge(q)
      const y = [0, 1, 2, 3].find(y => isFR(yawName(loc, y)))!
      c.step(L(`Free ${tag(q)}`, `${tag(q)} befreien`), L(`No useful edge is left on top: the ones we need are stuck in the middle layer, in the wrong place or flipped. Put any other edge into that spot with the same recipe, and ${tag(q)} pops out.`, `Oben ist keine brauchbare Kante mehr: Die gesuchten stecken in der mittleren Ebene, am falschen Platz oder verdreht. Setz mit derselben Zugfolge irgendeine andere Kante dort ein, und ${tag(q)} kommt heraus.`), [loc])
        .part(say(YAWS[y]), YAWS[y]).part(L('Insert to the right', 'Rechts einsetzen'), ALG.right)
      continue
    }
    const { q, right } = best, k = c.clone().run(YAWS[best.y]).run(best.u), side = k.cen('F'), top = side === q[0] ? q[1] : q[0]
    c.step(L(`Edge ${middleDone(c) + 1}: ${tag(q)}`, `Kante ${middleDone(c) + 1}: ${tag(q)}`), L(`This edge has no yellow, so it belongs in the middle layer. Match its side sticker with the ${tag(side)} centre. Its top sticker is ${tag(top)}, and that centre is on the <b>${right ? 'right' : 'left'}</b>. So: turn the edge <em>away</em> from its goal first, open the ${right ? 'right' : 'left'} side, and bring corner and edge back together.`, `Diese Kante hat kein Gelb, also gehört sie in die mittlere Ebene. Bring ihren seitlichen Sticker zum Zentrum ${tag(side)}. Ihr oberer Sticker ist ${tag(top)}, und dieses Zentrum liegt <b>${right ? 'rechts' : 'links'}</b>. Also: Dreh die Kante zuerst von ihrem Ziel <em>weg</em>, öffne die ${right ? 'rechte' : 'linke'} Seite und führe Ecke und Kante wieder zusammen.`), [c.findEdge(q), c.faceOf(q[0]), c.faceOf(q[1])])
    c.part(say(YAWS[best.y]), YAWS[best.y]).part(L('Match the side colour', 'Seitenfarbe anpassen'), best.u)
    const a = parseAlg(right ? ALG.right : ALG.left)
    c.part(L('Away, and open the slot', 'Weg damit, Platz öffnen'), a.slice(0, 4)).part(L('Bring the pair home', 'Das Paar nach Hause bringen'), a.slice(4))
  }
  throw new Error('middle stuck')
}

const eo = (c: Ctx) => TOP.map(e => c.at(e)[0] === 'Y')
export const yellowEdgesUp = (c: Ctx) => SIDES.filter(x => c.cen(c.findEdge('Y' + x)[0]) === 'Y').length
export const FLIP_PARITY = "Rw U2 x Rw U2 Rw U2 Rw' U2 Lw U2 Rw' U2 Rw U2 Rw' U2 Rw'"
export const SWAP_PARITY: Record<number, string> = { 4: '2R2 U2 2R2 Uw2 2R2 Uw2' }

/** 4x4 only: an odd number of flipped edges cannot happen on a 3x3. */
export function flipParity(c: Ctx) {
  if (c.p.n !== 4 || eo(c).filter(Boolean).length % 2 === 0) return
  const bad = eo(c), turn = UTURNS.find(u => { const e = eo(c.clone().run(u)); return !e[0] && (bad.filter(x => !x).length !== 3 || e[2]) })!
  c.step(L('Parity: one edge is flipped', 'Parität: Eine Kante ist gekippt'), L(`Count the edges showing yellow on top: ${bad.filter(Boolean).length}. On a 3×3×3 that number is always even, so this is a <b>4×4×4 special</b>: you paired up an edge the wrong way round and nobody could tell until now. This long sequence flips the front edge. You don't need to understand every move; read it slowly and don't lose your place.`, `Zähl die Kanten, die oben Gelb zeigen: ${bad.filter(Boolean).length}. Beim 3×3×3 ist diese Zahl immer gerade. Das hier ist also eine <b>Besonderheit des 4×4×4</b>: Eine Kante wurde verkehrt herum gepaart, und das war bis jetzt nicht zu erkennen. Diese lange Zugfolge kippt die vordere Kante. Du musst nicht jeden Zug verstehen; lies langsam und verlier die Stelle nicht.`), TOP.filter((_, i) => !bad[i]), true)
    .part(L('Bad edge to the front', 'Gekippte Kante nach vorne'), turn)
  const a = parseAlg(FLIP_PARITY)
  c.part(L('Flip it (1)', 'Kippen (1)'), a.slice(0, 7)).part(L('Flip it (2)', 'Kippen (2)'), a.slice(7))
  fixTilt(c)
}
/** The parity recipes may end in a different hold; bring yellow back up. */
export function fixTilt(c: Ctx) {
  if (c.cen('U') === 'Y') return
  c.part(L('Yellow back on top', 'Gelb wieder nach oben'), ['x', "x'", 'x2', 'z', "z'"].find(m => c.clone().run(m).cen('U') === 'Y')!)
}

export function yellowCross(c: Ctx) {
  c.stage = 'ycross'
  flipParity(c)
  for (let guard = 0; guard < 4; guard++) {
    const e = eo(c), n = e.filter(Boolean).length
    if (n === 4) return
    const kind = n === 0 ? 'dot' : e[0] === e[2] ? 'line' : 'L'
    // L points at 9 o'clock (back and left); the line lies left to right.
    const u = kind === 'dot' ? '' : UTURNS.slice().sort((a, b) => len(a) - len(b)).find(u => { const k = eo(c.clone().run(u)); return kind === 'line' ? k[1] && k[3] : k[2] && k[3] })!
    const txt = {
      dot: L('You see only the yellow <b>dot</b>: no yellow edge faces up. Do the recipe once from any side, and the dot becomes an L.', 'Du siehst nur den gelben <b>Punkt</b>: Keine gelbe Kante zeigt nach oben. Mach die Zugfolge einmal, egal von welcher Seite, und aus dem Punkt wird ein L.'),
      L: L('Two neighbouring yellow edges make an <b>L</b>. Hold it like clock hands at <b>9 o’clock</b>: one arm to the back, one to the left. The recipe turns it into a line.', 'Zwei benachbarte gelbe Kanten bilden ein <b>L</b>. Halte es wie Uhrzeiger auf <b>9 Uhr</b>: ein Arm nach hinten, einer nach links. Die Zugfolge macht daraus eine Linie.'),
      line: L('Two opposite yellow edges make a <b>line</b>. Hold it flat, from <b>left to right</b>. One more round finishes the cross.', 'Zwei gegenüberliegende gelbe Kanten bilden eine <b>Linie</b>. Halte sie waagrecht, von <b>links nach rechts</b>. Noch eine Runde, und das Kreuz ist fertig.'),
    }[kind]
    c.step({ dot: L('Dot → L', 'Punkt → L'), L: L('L → line', 'L → Linie'), line: L('Line → cross', 'Linie → Kreuz') }[kind], txt + L(' You already know most of it: it is the righty trick, wrapped in a front turn.', ' Das meiste davon kennst du schon: Es ist der Rechts-Trick, eingepackt in eine Drehung der Vorderseite.'), ['U', ...TOP.filter((_, i) => e[i])], kind === 'dot' || kind === 'L')
      .part(kind === 'line' ? L('Lay the line flat', 'Linie waagrecht legen') : L('Put the L at 9 o’clock', 'L auf 9 Uhr stellen'), u).part(L('Open', 'Öffnen'), 'F').part(L('Righty trick', 'Rechts-Trick'), RIGHTY).part(L('Close', 'Schließen'), "F'")
  }
  throw new Error('yellow cross stuck')
}

export const sideMatches = (c: Ctx) => SIDES.filter(x => c.edgeOk('Y' + x)).length
export function yellowEdges(c: Ctx) {
  c.stage = 'yedges'
  for (let guard = 0; guard < 4; guard++) {
    const opts = UTURNS.map(u => ({ u, n: sideMatches(c.clone().run(u)) })).sort((a, b) => b.n - a.n || len(a.u) - len(b.u)), o = opts[0]
    if (o.n === 4) {
      if (o.u) c.step(L('Line up the top', 'Oben ausrichten'), L('All four edges are in the right order. Just turn the top until the sides match their centres.', 'Alle vier Kanten sind in der richtigen Reihenfolge. Dreh nur noch oben, bis die Seiten zu ihren Zentren passen.'), TOP).part(L('Line up', 'Ausrichten'), o.u)
      return
    }
    const k = c.clone().run(o.u), ok = TOP.map(e => k.at(e)[1] === k.cen(e[1]))
    const adj = [0, 1, 2, 3].find(i => ok[i] && ok[(i + 1) % 4] && o.n === 2)
    if (adj !== undefined) {
      const y = [0, 1, 2, 3].find(y => [yawName('FRBL'[adj], y), yawName('FRBL'[(adj + 1) % 4], y)].sort().join('') === 'BR')!
      c.step(L('Two neighbours match', 'Zwei Nachbarn passen'), L('Turn the top until exactly two edges match their centres. They are next to each other: hold them at the <b>back</b> and on the <b>right</b>. The recipe swaps the other two.', 'Dreh oben, bis genau zwei Kanten zu ihren Zentren passen. Sie liegen nebeneinander: Halte sie <b>hinten</b> und <b>rechts</b>. Die Zugfolge tauscht die anderen beiden.'), TOP)
        .part(L('Find two matches', 'Zwei passende finden'), o.u).part(say(YAWS[y]), YAWS[y]).part(L('Right side up, top, down, top…', 'Rechts hoch, oben, runter, oben…'), "R U R' U").part(L('…up, top twice, down', '…hoch, oben zweimal, runter'), "R U2 R'").part(L('Line up', 'Ausrichten'), 'U')
    } else {
      c.step(L('Two opposites match', 'Zwei gegenüberliegende passen'), L('However you turn the top, the two matching edges are <b>opposite</b> each other. Do the recipe once from any side; afterwards two <em>neighbours</em> will match.', 'Wie du oben auch drehst: Die zwei passenden Kanten liegen einander <b>gegenüber</b>. Mach die Zugfolge einmal, egal von welcher Seite; danach passen zwei <em>benachbarte</em>.'), TOP, true)
        .part(L('Find two matches', 'Zwei passende finden'), o.u).part(L('Right side up, top, down, top…', 'Rechts hoch, oben, runter, oben…'), "R U R' U").part(L('…up, top twice, down', '…hoch, oben zweimal, runter'), "R U2 R'")
    }
  }
  throw new Error('yellow edges stuck')
}

const TOPC = CORNER_SLOTS.slice(0, 4) // URF UFL ULB UBR
const placed = (c: Ctx, sl: string) => { const v = c.at(sl); return [...sl].every(f => v.includes(c.cen(f))) }
export const placedCorners = (c: Ctx) => PAIRS.filter(q => { const l = c.findCorner('Y' + q), h = c.home('Y' + q); return [...l].sort().join() === [...h].sort().join() }).length
/** Sign of the top-corner permutation, relative to the centres. */
export function cornersOdd(c: Ctx) {
  const p = TOPC.map(sl => TOPC.findIndex(t => [...t].every(f => c.at(sl).includes(c.cen(f)))))
  let inv = 0; for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) if (p[i] > p[j]) inv++
  return inv % 2 === 1
}
export function placeCorners(c: Ctx) {
  c.stage = 'ycorners'
  const two = c.p.n === 2
  for (let guard = 0; guard < 6; guard++) {
    let pre = ''
    if (two) {
      const o = UTURNS.map(u => { const k = c.clone().run(u); return { u, n: placedCorners(k), odd: cornersOdd(k) } }).filter(o => !o.odd).sort((a, b) => b.n - a.n || len(a.u) - len(b.u))[0]
      pre = o.u
      if (o.n === 4) { if (pre) c.step(L('Turn the top into place', 'Oben passend drehen'), L('Every corner is now in the right order. Turn the top until each one carries the same side colours as the corner below it (yellow may still face any way).', 'Alle Ecken sind jetzt in der richtigen Reihenfolge. Dreh oben, bis jede dieselben Seitenfarben trägt wie die Ecke darunter (Gelb darf noch irgendwohin zeigen).'), TOPC).part(L('Line up', 'Ausrichten'), pre); return }
    }
    if (placedCorners(c) === 4) return
    if (!two && cornersOdd(c)) {
      c.step(L('Parity: two corners want to swap', 'Parität: Zwei Ecken wollen tauschen'), L('Exactly two corners would have to trade places, which can never happen on a 3×3×3. It is the second <b>4×4×4 special</b>. This short recipe, using only the inner slice (<b>2R</b>) and double turns, repairs it. Two edges move as well, so we match the edges again afterwards.', 'Genau zwei Ecken müssten die Plätze tauschen, was beim 3×3×3 nie vorkommt. Das ist die zweite <b>Besonderheit des 4×4×4</b>. Diese kurze Zugfolge, nur mit der inneren Scheibe (<b>2R</b>) und halben Drehungen, behebt das. Dabei wandern auch zwei Kanten, darum richten wir die Kanten danach noch einmal aus.'), TOPC, true)
        .part(L('Swap', 'Tauschen'), SWAP_PARITY[4])
      yellowEdges(c); c.stage = 'ycorners'
      continue
    }
    const k = c.clone().run(pre), good = TOPC.findIndex(s => placed(k, s))
    const y = good < 0 ? 0 : [0, 1, 2, 3].find(y => isFR(yawName(TOPC[good], y)))!
    c.step(good < 0 ? L('No corner fits yet', 'Noch passt keine Ecke') : L('One corner fits', 'Eine Ecke passt'), good < 0
      ? L(`Check each top corner: do its three colours belong to this place, in any order? Here none does. Do the recipe once from any side, and one corner will fit.`, `Prüf jede obere Ecke: Gehören ihre drei Farben an diesen Platz, egal in welcher Reihenfolge? Hier trifft das auf keine zu. Mach die Zugfolge einmal, egal von welcher Seite, dann passt eine Ecke.`)
      : L(`One corner already has the right three colours for its place (it may be twisted, that is fine). Hold it at the <b>front right</b>. The recipe leaves it alone and moves the other three around in a circle.`, `Eine Ecke hat schon die richtigen drei Farben für ihren Platz (sie darf verdreht sein). Halte sie <b>vorne rechts</b>. Die Zugfolge lässt sie in Ruhe und schiebt die anderen drei im Kreis weiter.`), good < 0 ? TOPC : [yawBack(k, TOPC[good], pre, c)], good < 0)
      .part(L('Turn the top', 'Oben drehen'), pre).part(say(YAWS[y]), YAWS[y]).part(L('Right side, left side…', 'Rechte Seite, linke Seite…'), "U R U' L'").part(L('…and back again', '…und wieder zurück'), "U R' U' L")
  }
  throw new Error('yellow corners stuck')
}
/** Where the corner that will sit in `sl` after `pre` is right now. */
function yawBack(k: Ctx, sl: string, _pre: string, c: Ctx) { return c.findCorner(k.at(sl)) }

export function twistCorners(c: Ctx) {
  c.stage = 'ytwist'
  let first = true
  for (let guard = 0; guard < 6; guard++) {
    const u = UTURNS.slice().sort((a, b) => len(a) - len(b)).find(u => c.clone().run(u).at('URF')[0] !== 'Y')
    if (u === undefined) break
    const k = c.clone().run(u); let reps = 0
    while (k.at('URF')[0] !== 'Y') { k.run(DROP); reps++ }
    const cs = c.clone().run(u).at('URF')
    c.step(first ? L(`Twist ${tag(cs)}`, `${tag(cs)} verdrehen`) : L(`Next corner: ${tag(cs)}`, `Nächste Ecke: ${tag(cs)}`), (first ? L('Hold the cube firmly: from now on the <b>same side stays in front</b> until the end. ', 'Halte den Würfel gut fest: Ab jetzt bleibt <b>dieselbe Seite vorne</b>, bis zum Schluss. ') : L('Turn <em>only the top</em> to bring the next twisted corner to the front right. ', 'Dreh <em>nur oben</em>, um die nächste verdrehte Ecke nach vorne rechts zu holen. ')) + L(`Repeat the recipe until its yellow sticker faces up (${reps} rounds). ${first ? 'The rest of the cube will look broken in between. <b>Keep going</b>, it repairs itself with the last corner.' : ''}`, `Wiederhole die Zugfolge, bis ihr gelber Sticker nach oben zeigt (${reps} Runden). ${first ? 'Der Rest des Würfels sieht zwischendurch kaputt aus. <b>Mach weiter</b>, mit der letzten Ecke repariert er sich von selbst.' : ''}`), [c.findCorner(cs)], true)
      .part(L('Bring it to the front right', 'Nach vorne rechts holen'), u)
    for (let i = 0; i < reps; i++) c.part(L(`Down, left, up, right${reps > 1 ? ` (${i + 1})` : ''}`, `Runter, links, hoch, rechts${reps > 1 ? ` (${i + 1})` : ''}`), DROP)
    first = false
  }
  const u = UTURNS.find(u => { const k = c.clone().run(u); return PAIRS.every(q => k.cornerOk('Y' + q)) })
  if (u === undefined) throw new Error('twist failed')
  if (u) c.step(L('Last turn!', 'Letzter Zug!'), L('Turn the top until everything lines up.', 'Dreh oben, bis alles zusammenpasst.'), TOPC).part(L('Line up', 'Ausrichten'), u)
}

export function beginner3(c: Ctx) {
  hold(c); daisy(c); whiteCross(c); corners(c); middle(c); yellowCross(c); yellowEdges(c); placeCorners(c); twistCorners(c)
}
export function beginner2(c: Ctx) {
  hold(c, 'Y', L('Hold the cube so the white layer we are building is at the <b>bottom</b>. A 2×2×2 has no centres, so one white corner acts as the anchor: everything else is matched to it.', 'Halte den Würfel so, dass die weiße Ebene, die wir bauen, <b>unten</b> ist. Ein 2×2×2 hat keine Zentren, darum dient eine weiße Ecke als Anker: Alles andere richtet sich nach ihr.'))
  corners(c); placeCorners(c); twistCorners(c)
}
