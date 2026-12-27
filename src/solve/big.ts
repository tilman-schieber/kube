/** Reduction for 4x4 and 5x5: build centres, pair edges, then solve as a 3x3. */
import { L } from '../core/i18n'
import { applyAlg, movePerm, parseAlg } from '../core/puzzle'
import { EDGE_SLOTS, UTURNS, YAWS, slot } from '../core/slots'
import { FLIP_PARITY, hold, len } from './beginner'
import { Ctx, COLOR_NAMES, faceCentre, tag } from './ctx'
import { pairTable } from './search'

const FACES = [...'URFDLB']
export const centreFull = (c: Ctx, f: string, col = c.cen(f)) => faceCentre(c.p, f).every(i => c.s[i] === col)
export const centresDone = (c: Ctx) => ['W', 'Y', 'G', 'R', 'B', 'O'].filter(x => FACES.some(f => centreFull(c, f, x))).length
const turns = (f: string) => ['', f, f + '2', f + "'"]
const inv = (m: string) => m.endsWith("'") ? m.slice(0, -1) : m.endsWith('2') ? m : m + "'"

function fillTop(c: Ctx, col: string, ring: boolean) {
  const n = c.p.n, top = faceCentre(c.p, 'U'), total = top.length
  const count = (s: string[]) => top.reduce((a, i) => a + (s[i] === col ? 1 : 0), 0)
  const locked = FACES.filter(f => f !== 'U' && centreFull(c, f)).map(f => c.cen(f))
  for (let guard = 0; guard < 30; guard++) {
    const have = count(c.s)
    if (have === total) return
    type O = { yaw: string; f: string; u: string; core: string[]; gain: number; score: number; kind: string }
    let best: O | null = null
    const consider = (kind: string, cores: (u: string) => string[][], src: 'F' | 'D') => {
      for (const yaw of ring ? ['', 'y2'] : YAWS) {
        const k0 = c.clone().run(yaw)
        if (locked.includes(k0.cen(src))) continue
        if (!faceCentre(c.p, src).some(i => k0.s[i] === col)) continue
        for (const f of turns(src)) for (const u of UTURNS) {
          const s1 = applyAlg(c.p, k0.s, [f, u].filter(Boolean))
          for (const t of ['U', "U'", 'U2']) for (const core of cores(t)) {
            const s2 = applyAlg(c.p, s1, core), gain = count(s2) - have
            if (gain <= 0) continue
            const cost = (yaw ? 1.2 : 0) + (f ? 1 : 0) + (u ? 1 : 0) + core.length
            const score = gain / (cost + 1) * (1 + 0.6 * c.jitter())
            if (!best || score > best.score) best = { yaw, f, u, core, gain, score, kind }
          }
        }
      }
    }
    const slices = ['Rw', "Lw'"]
    consider('lift', t => slices.map(s => [s, t, inv(s)]), 'F')
    if (!best) consider('under', t => slices.map(s => [s[0] + 'w2', t, s[0] + 'w2']), 'D')
    if (!best) {
      const all = n === 5 ? [...slices, "M'"] : slices
      consider('trick', t => t === 'U2' ? [] : all.flatMap(a => all.filter(b => b !== a).map(b => [a, t, b, inv(t), inv(a), t, inv(b), inv(t)])), 'F')
      const dbl = n === 5 ? ['Rw2', 'Lw2', 'M2'] : ['Rw2', 'Lw2']
      if (!best) consider('trick2', t => t === 'U2' ? [] : dbl.flatMap(a => dbl.filter(b => b !== a).map(b => [a, t, b, inv(t), a, t, b, inv(t)])), 'D')
    }
    const b = best as O | null
    if (!b) throw new Error('centres stuck')
    const k = c.clone().run(b.yaw), from = b.kind === 'under' || b.kind === 'trick2' ? 'D' : 'F'
    const pieces = b.gain === 1 ? L('one more piece', 'einen weiteren Stein') : L(`${b.gain} pieces at once`, `${b.gain} Steine auf einmal`)
    const text = {
      lift: L(`Bring ${pieces} up from the front. The idea is always the same: a wide turn carries a column <b>up</b>, a top turn moves the ${tag(col)} pieces <b>out of the way</b>, and the wide turn comes back <b>down</b>. Because it comes back, nothing else is damaged.`, `Hol ${pieces} von vorne herauf. Die Idee ist immer dieselbe: Eine breite Drehung trägt eine Spalte <b>hoch</b>, eine Drehung oben räumt die Steine in ${tag(col)} <b>aus dem Weg</b>, und die breite Drehung kommt wieder <b>herunter</b>. Weil sie zurückkommt, geht sonst nichts kaputt.`),
      under: L(`The missing pieces are on the bottom. Same idea as before, but the wide turn goes <b>twice</b> to reach the opposite side: across, turn the top, and back.`, `Die fehlenden Steine sind unten. Dieselbe Idee wie vorher, aber die breite Drehung geht <b>zweimal</b>, um die Gegenseite zu erreichen: hinüber, oben drehen, zurück.`),
      trick: L(`Only single pieces are left, so we need the <b>exchange trick</b>: it moves just three centre pieces and restores everything else. Up, turn, up with the other side, turn back, and then undo both slices.`, `Es fehlen nur noch einzelne Steine. Dafür gibt es den <b>Tausch-Trick</b>: Er bewegt nur drei Zentrumssteine und stellt alles andere wieder her. Hoch, drehen, mit der anderen Seite hoch, zurückdrehen, und dann beide Scheiben rückgängig machen.`),
      trick2: L(`The last single piece is on the bottom. Use the <b>exchange trick</b> with double turns, so that it reaches all the way across. It moves just three centre pieces and restores everything else.`, `Der gesuchte Stein ist unten. Nimm den <b>Tausch-Trick</b> mit halben Drehungen, damit er bis zur Gegenseite reicht. Er bewegt nur drei Zentrumssteine und stellt alles andere wieder her.`),
    }[b.kind]!
    const focus = [...top.filter(i => c.s[i] === col), ...faceCentre(c.p, from).filter(i => k.s[i] === col).map(i => backMap(c, b.yaw, i))]
    c.step(L(`${cap(COLOR_NAMES[col])} centre: ${have + b.gain} of ${total}`, `Zentrum ${COLOR_NAMES[col]}: ${have + b.gain} von ${total}`), text, focus)
      .part(L('Turn the whole cube', 'Ganzen Würfel drehen'), b.yaw).part(from === 'F' ? L('Turn the front so the pieces line up', 'Vorne drehen, bis die Steine passen') : L('Turn the bottom into position', 'Unten in Position drehen'), b.f).part(L('Turn the top so the gap lines up', 'Oben drehen, bis die Lücke passt'), b.u)
    if (b.kind.startsWith('trick')) c.part(L('Up, away', 'Hoch, weg'), b.core.slice(0, 2)).part(L('Other side up, back', 'Andere Seite hoch, zurück'), b.core.slice(2, 4)).part(L('Undo the first', 'Die erste rückgängig'), b.core.slice(4, 6)).part(L('Undo the second', 'Die zweite rückgängig'), b.core.slice(6))
    else c.part(L('Up, away, down', 'Hoch, weg, runter'), b.core)
  }
  throw new Error('centres loop')
}
const cap = (s: string) => s[0].toUpperCase() + s.slice(1)
const backMap = (c: Ctx, yaw: string, i: number) => yaw ? movePerm(c.p, yaw)[i] : i

const toTop = (c: Ctx, col: string) => ['', 'x', "x'", 'z', "z'", 'x2'].find(m => c.clone().run(m).cen('U') === col)!
export function centres(c: Ctx) {
  const four = c.p.n === 4
  c.stage = 'centre1'
  if (centresDone(c) < 6) {
    const go = (col: string, why: string, ring = false) => {
      if (FACES.some(f => centreFull(c, f, col))) return
      let t = toTop(c, col)
      if (ring) { // keep white and yellow left and right
        t = ['', 'x', "x'", 'x2'].flatMap(x => ['', 'z', "z'", 'y'].map(z => [z, x].filter(Boolean).join(' '))).filter(m => { const k = c.clone().run(m); return k.cen('U') === col && 'WY'.includes(k.cen('L')) }).sort((a, b) => len(a) - len(b))[0]
        // Prefer a hold whose front side is still unfinished.
        for (const m of [t, (t + ' y2').trim()]) { const k = c.clone().run(m); if (!centreFull(k, 'F')) { t = m; break } }
      }
      if (t) c.step(L(`Hold ${COLOR_NAMES[col]} on top`, `${cap(COLOR_NAMES[col])} nach oben`), why, []).part(L('Turn the whole cube', 'Ganzen Würfel drehen'), t)
      fillTop(c, col, ring)
    }
    go('W', four ? L('A 4×4×4 has no fixed centres: you decide which side becomes white. We start with the side that already has the most.', 'Ein 4×4×4 hat keine festen Zentren: Du entscheidest, welche Seite weiß wird. Wir beginnen mit der Seite, die schon am meisten Weiß hat.') : L('On a 5×5×5 the very middle of each side never moves, so it tells you which colour the side becomes. Start with white.', 'Beim 5×5×5 bewegt sich die Mitte jeder Seite nie; sie verrät dir, welche Farbe die Seite bekommt. Beginne mit Weiß.'))
    c.stage = 'centre2'
    go('Y', L('Yellow belongs <b>opposite</b> white. White now rests at the bottom and stays safe, because every wide turn we make comes back again.', 'Gelb gehört <b>gegenüber</b> von Weiß. Weiß liegt jetzt unten und bleibt heil, weil jede breite Drehung wieder zurückkommt.'))
    c.stage = 'centre3'
    const order = ['G', 'R', 'B', 'O'], done = (x: string) => FACES.some(f => centreFull(c, f, x))
    // Work around the belt so that the last two are neighbours.
    const start = [0, 1, 2, 3].map(i => [0, 1, 2, 3].map(k => order[(i + k) % 4])).sort((a, b) => run(b, done) - run(a, done))[0]
    for (const col of start) go(col, four ? L('Now the four sides around the belt. Keep white and yellow <b>left and right</b>. The order matters: going around the belt it is green, red, blue, orange, just like on a 3×3×3.', 'Jetzt die vier Seiten rundherum. Halte Weiß und Gelb <b>links und rechts</b>. Die Reihenfolge zählt: rundherum Grün, Rot, Blau, Orange, genau wie beim 3×3×3.') : L('Now the four sides around the belt. Keep white and yellow <b>left and right</b>, so the wide turns only travel through unfinished sides.', 'Jetzt die vier Seiten rundherum. Halte Weiß und Gelb <b>links und rechts</b>, dann laufen die breiten Drehungen nur durch unfertige Seiten.'), true)
  }
  c.useScheme = false
}
const run = (a: string[], done: (x: string) => boolean) => { let n = 0; while (n < 4 && done(a[n])) n++; return n }

/* ---------- edges ---------- */
/** Two families of wing stickers: turning layers never mixes them. */
function wingOrbit(c: Ctx) {
  const k = c.p.id
  if (!orbits.has(k)) {
    const [start] = wings(c, 'UF', 0), seen = new Set([start]), q = [start]
    const ms = FACES.flatMap(f => [f, f + 'w'])
    for (const a of q) for (const m of ms) { const to = movePerm(c.p, m).indexOf(a); if (!seen.has(to)) { seen.add(to); q.push(to) } }
    orbits.set(k, seen)
  }
  return orbits.get(k)!
}
const orbits = new Map<string, Set<number>>()
/** Wing of an edge slot at end 0/1, as [sticker on first face, sticker on second face]. */
function wings(c: Ctx, e: string, end: 0 | 1): [number, number] {
  const p = c.p, key = p.id + e + end
  if (!wcache.has(key)) {
    const [f, g] = [...e].map(x => c.face(x))
    const list = p.pieces.filter(q => q.stickers.length === 2 && q.stickers.some(i => p.stickers[i].face === f) && q.stickers.some(i => p.stickers[i].face === g))
    const axis = [0, 1, 2].find(ax => Math.abs(list[0].center[ax] - list[list.length - 1].center[ax]) > 0.5)!
    list.sort((a, b) => b.center[axis] - a.center[axis]) // end 0 = positive side (upper for FL/FR)
    const q = end === 0 ? list[0] : list[list.length - 1]
    wcache.set(key, [q.stickers.find(i => p.stickers[i].face === f)!, q.stickers.find(i => p.stickers[i].face === g)!])
  }
  return wcache.get(key)!
}
const wcache = new Map<string, [number, number]>()
export function edgePaired(c: Ctx, e: string) {
  const a = wings(c, e, 0), b = wings(c, e, 1)
  const ok = c.s[a[0]] === c.s[b[0]] && c.s[a[1]] === c.s[b[1]]
  if (c.p.n === 4) return ok
  const m = slot(c.p, e)
  return ok && c.s[m[0]] === c.s[a[0]] && c.s[m[1]] === c.s[a[1]]
}
export const edgesDone = (c: Ctx) => EDGE_SLOTS.filter(e => edgePaired(c, e)).length

const tables = new Map<string, ReturnType<typeof pairTable>>()
const SETUP = [...FACES.flatMap(f => [f, f + '2', f + "'"]), 'y', "y'", 'y2']
/** On a 5x5 the first return stroke takes three layers, which keeps the centres intact. */
const FLIP_PARITY_5 = FLIP_PARITY.replace("Rw' U2 Lw", "3Rw' U2 Lw")
const SWAP = parseAlg("Dw R F' U R' F Dw'")
export function pairEdges(c: Ctx) {
  c.stage = 'edges'
  const p = c.p, orb = wingOrbit(c), five = p.n === 5
  const table = (name: string, g: [number, number]) => { const k = p.id + name; if (!tables.has(k)) tables.set(k, pairTable(p, g, SETUP, 5)); return tables.get(k)! }
  const main = (w: [number, number]) => orb.has(w[0]) ? w[0] : w[1]
  const FLlow = wings(c, 'FL', 1), FLup = wings(c, 'FL', 0), FRup = wings(c, 'FR', 0)
  const lowSide = orb.has(FLlow[0]) ? 0 : 1 // face (F or L) on which the main sticker shows
  const allWings = EDGE_SLOTS.flatMap(e => ([0, 1] as const).map(end => ({ e, end, w: wings(c, e, end) })))
  const insert = five ? table('ins', [slot(p, 'FL')[lowSide], main(FRup)]) : table('ins', [main(FLup), main(FRup)])
  for (let guard = 0; guard < 60; guard++) {
    const open = EDGE_SLOTS.filter(e => !edgePaired(c, e))
    if (!open.length) return
    let best: { setup: string[]; colors: string; at: number[]; after: number } | null = null
    const s = c.s
    const col = (w: [number, number]) => { const m = main(w); return s[m] + s[m === w[0] ? w[1] : w[0]] }
    for (const e of open) {
      const cands: [number, number][] = [] // [tracked partner sticker, tracked wing sticker]
      if (five) {
        const m = slot(p, e)
        for (const t of allWings) {
          const k = col(t.w)
          const mid = s[m[0]] === k[0] && s[m[1]] === k[1] ? m[0] : s[m[1]] === k[0] && s[m[0]] === k[1] ? m[1] : -1
          if (mid < 0 || t.e === e) continue
          cands.push([mid, main(t.w)])
        }
      } else for (const end of [0, 1] as const) {
        const a = wings(c, e, end), k = col(a), t = allWings.find(t => col(t.w) === k[1] + k[0])!
        if (t.e !== e) cands.push([main(a), main(t.w)])
      }
      for (const [a, b] of cands) {
        const setup = insert(a, b); if (!setup) continue
        if (best && setup.length > best.setup.length + 1) continue
        const after = progress(c, applyAlg(p, s, [...setup, ...SWAP])) + c.jitter()
        if (!best || after * 2.5 - setup.length > best.after * 2.5 - best.setup.length) best = { setup, colors: '', at: [a, b], after }
      }
    }
    if (best) {
      const st = p.stickers[best.at[1]].piece, two = p.pieces[st].stickers.map(i => s[i]).join('')
      const last = open.length <= 2
      c.step(L(`Pair ${tag(two)}`, `${tag(two)} paaren`), L(`${five ? 'Take the middle piece of this edge and one of its two outer pieces.' : 'Find the two halves of this edge.'} Bring one to the <b>front left</b> and the other to the <b>upper front right</b>. The <b>swap move</b> drops the lower layers, flips the front-right edge, and brings the layers back: now the halves stand together.${last ? ' It works even for the last two edges, and nothing you already paired breaks.' : ''}`, `${five ? 'Nimm den mittleren Stein dieser Kante und einen seiner zwei äußeren Steine.' : 'Such die zwei Hälften dieser Kante.'} Bring den einen nach <b>vorne links</b> und den anderen nach <b>vorne rechts oben</b>. Der <b>Tausch-Zug</b> verschiebt die unteren Ebenen, kippt die Kante vorne rechts und schiebt die Ebenen zurück: Jetzt stehen die Hälften beisammen.${last ? ' Das klappt sogar bei den letzten zwei Kanten, und was schon gepaart ist, bleibt heil.' : ''}`),
        [...p.pieces[p.stickers[best.at[0]].piece].stickers, ...p.pieces[st].stickers])
        .part(L('Bring both to the front', 'Beide nach vorne holen'), best.setup).part(L('Lower layers over', 'Untere Ebenen hinüber'), SWAP.slice(0, 1)).part(L('Flip the edge', 'Kante kippen'), SWAP.slice(1, -1)).part(L('Lower layers back', 'Untere Ebenen zurück'), SWAP.slice(-1))
      continue
    }
    // 5x5: the right piece sits in its own edge the wrong way round. Trade it into another open edge first.
    const e = open[0]
    if (open.length > 1) {
      const kick = table('kick', [main(FLlow), main(FRup)])
      let k: { setup: string[]; w: number } | null = null
      for (const end of [0, 1] as const) {
        const w = wings(c, e, end), m = slot(p, e)
        if (s[w[0]] === s[m[0]] && s[w[1]] === s[m[1]]) continue
        for (const o of open.slice(1)) for (const oe of [0, 1] as const) { const q = kick(main(w), main(wings(c, o, oe))); if (q && (!k || q.length < k.setup.length)) k = { setup: q, w: main(w) } }
      }
      c.step(L('Turn a piece around', 'Einen Stein umdrehen'), L('Here an outer piece is in the right edge but the wrong way round. It cannot be flipped on the spot, so swap it into another unfinished edge first and fetch it back afterwards.', 'Hier ist ein äußerer Stein in der richtigen Kante, aber verkehrt herum. An Ort und Stelle lässt er sich nicht kippen. Tausch ihn darum zuerst in eine andere unfertige Kante und hol ihn danach zurück.'), p.pieces[p.stickers[k!.w].piece].stickers)
        .part(L('Bring both to the front', 'Beide nach vorne holen'), k!.setup).part(L('Swap move', 'Tausch-Zug'), SWAP)
      continue
    }
    const setup = ['', 'U', 'U2', "U'"].flatMap(u => ['', ...SETUP].map(m => [m, u].filter(Boolean))).sort((a, b) => a.length - b.length).find(ms => !edgePaired(c.clone().run(ms), 'UF'))!
    c.step(L('Parity: the last edge is inside out', 'Parität: Die letzte Kante ist vertauscht'), L('Eleven edges are done and the last one has its two outer pieces swapped. No normal swap can fix a single edge, so bring it to the <b>top front</b> and use this special recipe. It looks long, but it is only wide right/left turns with U2 in between.', 'Elf Kanten sind fertig, und bei der letzten sind die zwei äußeren Steine vertauscht. Ein normaler Tausch kann eine einzelne Kante nicht reparieren. Bring sie darum nach <b>oben vorne</b> und nimm diese besondere Zugfolge. Sie sieht lang aus, besteht aber nur aus breiten Drehungen rechts und links mit U2 dazwischen.'), EDGE_SLOTS.includes(e) ? [e] : [], true)
      .part(L('Bring it to the top front', 'Nach oben vorne holen'), setup)
    const a = parseAlg(FLIP_PARITY_5)
    c.part(L('Repair (1)', 'Reparieren (1)'), a.slice(0, 7)).part(L('Repair (2)', 'Reparieren (2)'), a.slice(7))
  }
  throw new Error('edges stuck')
}
/** Number of correctly joined neighbours. */
function progress(c: Ctx, s: string[]) {
  let n = 0
  for (const e of EDGE_SLOTS) {
    const a = wings(c, e, 0), b = wings(c, e, 1)
    if (c.p.n === 4) { if (s[a[0]] === s[b[0]] && s[a[1]] === s[b[1]]) n++ }
    else { const m = slot(c.p, e); for (const w of [a, b]) if (s[w[0]] === s[m[0]] && s[w[1]] === s[m[1]]) n++ }
  }
  return n
}

export function reduce(c: Ctx) {
  centres(c); pairEdges(c)
}
export function reduceThen(c: Ctx, solve3: (c: Ctx) => void) {
  reduce(c); c.stage = 'edges'
  hold(c, 'Y', L('Look at it now: every side has one centre, every edge is one block. <b>You are holding a big 3×3×3.</b> From here on, turn only the outer layers. Hold it with yellow on top.', 'Schau ihn dir jetzt an: Jede Seite hat ein Zentrum, jede Kante ist ein Block. <b>Du hältst einen großen 3×3×3 in der Hand.</b> Dreh ab hier nur noch die äußeren Ebenen. Halte ihn mit Gelb oben.'))
  if (c.steps.length && c.steps[c.steps.length - 1].title === L('Pick up the cube', 'Nimm den Würfel in die Hand')) c.steps[c.steps.length - 1].title = L('It’s a 3×3×3 now', 'Jetzt ist es ein 3×3×3')
  solve3(c)
}
