/** Names for places on a puzzle: 'UFR' is a corner, 'UF' an edge, 'U' a centre. Letter order = sticker order. */
import { NORMALS, add, dot, mul, type Puzzle, type V3 } from './puzzle'

const cache = new Map<string, number[]>()
export function slot(p: Puzzle, name: string): number[] {
  const key = p.id + name
  let r = cache.get(key)
  if (!r) {
    const faces = [...name].map(c => p.faces.findIndex(f => f.name === c))
    if (p.isCube) {
      const mid = p.n % 2 ? 0 : 0.5
      const c: V3 = [0, 1, 2].map(ax => {
        for (const f of name) if (NORMALS[f][ax]) return NORMALS[f][ax] * (p.n - 1) / 2
        return mid
      }) as V3
      r = faces.map(f => p.stickers.findIndex(s => {
        const q = add(s.pos, mul(p.faces[f].normal, -0.5))
        return s.face === f && Math.hypot(q[0] - c[0], q[1] - c[1], q[2] - c[2]) < 0.1
      }))
    } else {
      // Pyraminx: an edge is the only two-sticker piece lying on both faces.
      const piece = p.pieces.find(q => q.stickers.length === name.length && faces.every(f => q.stickers.some(i => p.stickers[i].face === f)))!
      r = faces.map(f => piece.stickers.find(i => p.stickers[i].face === f)!)
    }
    if (r.includes(-1)) throw new Error(`No slot ${name}`)
    cache.set(key, r)
  }
  return r
}
/** All stickers of a cube edge group (wings and midge), or just the slot for small puzzles. */
export function edgeGroup(p: Puzzle, name: string): number[] {
  if (!p.isCube || p.n < 4) return slot(p, name)
  const h = p.n / 2 - 0.6
  return p.stickers.flatMap((s, i) => {
    const on = [...name].every(f => dot(s.pos, NORMALS[f]) > h)
    const max = 'URFDLB'.split('').filter(f => dot(s.pos, NORMALS[f]) > h).length
    return on && max === 2 ? [i] : []
  })
}
const perm3 = (s: string) => [s[0] + s[1] + s[2], s[1] + s[2] + s[0], s[2] + s[0] + s[1]]
/** Corner names listed clockwise seen from outside, every rotation. */
export const CORNER_SLOTS = ['URF', 'UFL', 'ULB', 'UBR', 'DFR', 'DLF', 'DBL', 'DRB']
export const CORNERS = CORNER_SLOTS.flatMap(perm3)
export const EDGE_SLOTS = ['UF', 'UR', 'UB', 'UL', 'DF', 'DR', 'DB', 'DL', 'FR', 'FL', 'BR', 'BL']
export const EDGES = EDGE_SLOTS.flatMap(e => [e, e[1] + e[0]])
export const PYRA_EDGE_SLOTS = ['FL', 'FR', 'RL', 'FD', 'RD', 'LD']
export const PYRA_EDGES = PYRA_EDGE_SLOTS.flatMap(e => [e, e[1] + e[0]])

const YAW = 'FRBL'
/** Name of a cube slot after k quarter y-turns (right side comes to the front). */
export const yawName = (name: string, k: number) => [...name].map(c => { const i = YAW.indexOf(c); return i < 0 ? c : YAW[(i - k + 4) % 4] }).join('')
export const YAWS = ['', 'y', 'y2', "y'"]
export const UTURNS = ['', 'U', 'U2', "U'"]
