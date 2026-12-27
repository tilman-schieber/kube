/** Piece-level view of a 3x3 (or just the corners of any cube). */
import { applyMove, getPuzzle, type Puzzle } from './puzzle'
import { slot } from './slots'

export const C_SLOTS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB']
export const E_SLOTS = ['UR', 'UF', 'UL', 'UB', 'DR', 'DF', 'DL', 'DB', 'FR', 'FL', 'BL', 'BR']
export interface Cubies { cp: number[]; co: number[]; ep: number[]; eo: number[] }

/** Reads cubies from face letters. Unknown pieces give -1. */
export function readCorners(p: Puzzle, letters: string[]) {
  const cp: number[] = [], co: number[] = []
  for (const s of C_SLOTS) {
    const v = slot(p, s).map(i => letters[i]).join('')
    let piece = -1, ori = 0
    for (let o = 0; o < 3; o++) { const k = C_SLOTS.indexOf(v[o] + v[(o + 1) % 3] + v[(o + 2) % 3]); if (k >= 0) { piece = k; ori = o } }
    cp.push(piece); co.push(ori)
  }
  return { cp, co }
}
export function readEdges(p: Puzzle, letters: string[]) {
  const ep: number[] = [], eo: number[] = []
  for (const s of E_SLOTS) {
    const v = slot(p, s).map(i => letters[i]).join(''), a = E_SLOTS.indexOf(v), b = E_SLOTS.indexOf(v[1] + v[0])
    ep.push(Math.max(a, b)); eo.push(a >= 0 ? 0 : 1)
  }
  return { ep, eo }
}
export const readCubies = (letters: string[]): Cubies => { const p = getPuzzle('3'); return { ...readCorners(p, letters), ...readEdges(p, letters) } }
export const oddPerm = (a: number[]) => { let n = 0; a.forEach((x, i) => { for (let j = i + 1; j < a.length; j++) if (x > a[j]) n++ }); return n % 2 === 1 }
export function moveCubies(m: string): Cubies {
  const p = getPuzzle('3')
  return readCubies(applyMove(p, p.stickers.map(s => p.faces[s.face].name), m))
}
/** a followed by b (b given as "slot i receives piece b[i]"). */
export const compose = (a: Cubies, b: Cubies): Cubies => ({
  cp: b.cp.map(x => a.cp[x]), co: b.cp.map((x, i) => (a.co[x] + b.co[i]) % 3),
  ep: b.ep.map(x => a.ep[x]), eo: b.ep.map((x, i) => (a.eo[x] + b.eo[i]) % 2),
})
