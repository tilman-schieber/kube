/** Geometry-driven model of twisty puzzles: stickers live in 3D, moves are rotations of layers. */
export type V3 = [number, number, number]
export type V2 = [number, number]
export type Color = 'W' | 'Y' | 'G' | 'B' | 'R' | 'O'
export type PuzzleId = '2' | '3' | '4' | '5' | 'pyra'

export interface Sticker { face: number; pos: V3; poly: V3[]; net: V2[]; piece: number }
export interface Piece { center: V3; stickers: number[] }
/** `angle` is signed, right-handed about `axis`; `has` tells whether a point belongs to the layer. */
export interface Turn { axis: V3; angle: number; has: (p: V3) => boolean; mid: number }
export interface Puzzle {
  id: PuzzleId; name: string; n: number; isCube: boolean
  faces: { name: string; normal: V3 }[]
  stickers: Sticker[]; pieces: Piece[]
  solved: Color[]; colors: Color[]
  netSize: V2; radius: number
}

export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
export const add = (...vs: V3[]): V3 => vs.reduce((s, v) => [s[0] + v[0], s[1] + v[1], s[2] + v[2]], [0, 0, 0])
export const mul = (v: V3, k: number): V3 => [v[0] * k, v[1] * k, v[2] * k]
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
export function rotate(p: V3, k: V3, a: number): V3 {
  const c = Math.cos(a), s = Math.sin(a)
  return add(mul(p, c), mul(cross(k, p), s), mul(k, dot(k, p) * (1 - c)))
}

export const NORMALS: Record<string, V3> = { U: [0, 1, 0], R: [1, 0, 0], F: [0, 0, 1], D: [0, -1, 0], L: [-1, 0, 0], B: [0, 0, -1] }
const CUBE_FACES: [string, V3, V3, V2][] = [ // name, right, down, position in the unfolded net
  ['U', [1, 0, 0], [0, 0, 1], [1, 0]], ['R', [0, 0, -1], [0, -1, 0], [2, 1]], ['F', [1, 0, 0], [0, -1, 0], [1, 1]],
  ['D', [1, 0, 0], [0, 0, -1], [1, 2]], ['L', [0, 0, 1], [0, -1, 0], [0, 1]], ['B', [-1, 0, 0], [0, -1, 0], [3, 1]],
]
const CUBE_COLORS: Color[] = ['W', 'R', 'G', 'Y', 'O', 'B']

function makeCube(n: number): Puzzle {
  const h = n / 2, stickers: Sticker[] = [], pieces: Piece[] = [], byKey = new Map<string, number>()
  CUBE_FACES.forEach(([name, right, down, net], face) => {
    const nrm = NORMALS[name], g = 0.35
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) {
      const at = (x: number, y: number) => add(mul(nrm, h), mul(right, x - h), mul(down, y - h))
      const cubie = add(mul(nrm, h - 0.5), mul(right, c + 0.5 - h), mul(down, r + 0.5 - h))
      const key = cubie.map(v => Math.round(v * 2)).join()
      if (!byKey.has(key)) { byKey.set(key, pieces.length); pieces.push({ center: cubie, stickers: [] }) }
      const piece = byKey.get(key)!
      const x = net[0] * (n + g) + c, y = net[1] * (n + g) + r
      pieces[piece].stickers.push(stickers.length)
      stickers.push({
        face, piece, pos: at(c + 0.5, r + 0.5),
        poly: [at(c, r), at(c + 1, r), at(c + 1, r + 1), at(c, r + 1)],
        net: [[x, y], [x + 1, y], [x + 1, y + 1], [x, y + 1]],
      })
    }
  })
  return {
    id: String(n) as PuzzleId, name: `${n}×${n}×${n}`, n, isCube: true, stickers, pieces,
    faces: CUBE_FACES.map(([name]) => ({ name, normal: NORMALS[name] })),
    solved: stickers.map(s => CUBE_COLORS[s.face]), colors: ['W', 'Y', 'G', 'B', 'R', 'O'],
    netSize: [4 * n + 1.05, 3 * n + 0.7], radius: h * Math.sqrt(3),
  }
}

/** Tetrahedron corners as unit vectors; the F face (U, L, R corners) looks at the viewer. */
export const TIPS: Record<string, V3> = (() => {
  const y = -1 / 3, r = Math.sqrt(8) / 3, at = (deg: number): V3 => [r * Math.sin(deg * Math.PI / 180), y, r * Math.cos(deg * Math.PI / 180)]
  return { U: [0, 1, 0] as V3, L: at(-60), R: at(60), B: at(180) }
})()

function makePyra(): Puzzle {
  const S = 3, stickers: Sticker[] = [], pieces: Piece[] = [], byKey = new Map<string, number>()
  const H = Math.sqrt(3) / 2
  // Each face lists its corners as (apex, bottom-left, bottom-right) seen from outside.
  const defs: [string, string, Color, V2[]][] = [
    ['F', 'ULR', 'G', [[3, 0], [1.5, 3 * H], [4.5, 3 * H]]],
    ['R', 'URB', 'B', [[3.3, 0], [4.8, 3 * H], [6.3, 0]]],
    ['L', 'UBL', 'R', [[2.7, 0], [-0.3, 0], [1.2, 3 * H]]],
    ['D', 'BRL', 'Y', [[3, 6 * H + 0.3], [4.5, 3 * H + 0.3], [1.5, 3 * H + 0.3]]],
  ]
  defs.forEach(([, corners, , net], face) => {
    const [P, Q, T] = [...corners].map(c => mul(TIPS[c], S))
    const lerp = <T extends number[]>(p: T, q: T, t: T, r: number, c: number) => p.map((_, i) => p[i] + (q[i] - p[i]) * (r - c) / 3 + (t[i] - p[i]) * c / 3) as T
    for (let r = 0; r < 3; r++) for (let k = 0; k < 2 * r + 1; k++) {
      const c = k >> 1
      const v = k % 2 === 0 ? [[r, c], [r + 1, c], [r + 1, c + 1]] : [[r, c], [r + 1, c + 1], [r, c + 1]]
      const poly = v.map(([a, b]) => lerp(P, Q, T, a, b))
      const pos = mul(add(...poly), 1 / 3)
      // Pieces are identified by which corners' layers contain the sticker.
      const key = 'ULRB'.split('').map(t => { const d = dot(pos, TIPS[t]) / S; return d > 0.6 ? 2 : d > 0.2 ? 1 : 0 }).join('')
      if (!byKey.has(key)) { byKey.set(key, pieces.length); pieces.push({ center: [0, 0, 0], stickers: [] }) }
      const piece = byKey.get(key)!
      pieces[piece].stickers.push(stickers.length)
      stickers.push({ face, piece, pos, poly, net: v.map(([a, b]) => lerp(net[0], net[1], net[2], a, b)) })
    }
  })
  pieces.forEach(p => { p.center = mul(add(...p.stickers.map(i => stickers[i].pos)), 1 / p.stickers.length) })
  const opp: Record<string, string> = { F: 'B', R: 'L', L: 'R', D: 'U' }
  // Shift the net so it starts at x = 0.
  stickers.forEach(s => s.net.forEach(p => { p[0] += 0.3 }))
  return {
    id: 'pyra', name: 'Pyraminx', n: 3, isCube: false, stickers, pieces,
    faces: defs.map(([name]) => ({ name, normal: mul(TIPS[opp[name]], -1) })),
    solved: stickers.map(s => defs[s.face][2]), colors: ['G', 'B', 'R', 'Y'],
    netSize: [6.6, 6 * H + 0.3], radius: S,
  }
}

const cache = new Map<PuzzleId, Puzzle>()
export function getPuzzle(id: PuzzleId): Puzzle {
  if (!cache.has(id)) cache.set(id, id === 'pyra' ? makePyra() : makeCube(+id))
  return cache.get(id)!
}
export const PUZZLES: PuzzleId[] = ['2', '3', '4', '5', 'pyra']

const Q = Math.PI / 2
export function parseTurn(p: Puzzle, m: string): Turn {
  if (!p.isCube) {
    const x = /^([ULRBulrby])('?)$/.exec(m)
    if (!x) throw new Error(`Bad move ${m}`)
    const whole = x[1] === 'y', tip = !whole && x[1] === x[1].toLowerCase()
    const axis = TIPS[whole ? 'U' : x[1].toUpperCase()], min = whole ? -9 : tip ? 0.6 : 0.2
    return { axis, angle: (x[2] ? 1 : -1) * 2 * Math.PI / 3, has: q => dot(q, axis) / 3 > min, mid: whole ? 0 : tip ? 2.2 : 1.4 }
  }
  const x = /^(\d?)([URFDLBMESxyz])(w?)(2?)('?)$/.exec(m)
  if (!x) throw new Error(`Bad move ${m}`)
  const [, num, f, wide, two, prime] = x, n = p.n
  const base = ({ M: 'L', E: 'D', S: 'F', x: 'R', y: 'U', z: 'F' } as Record<string, string>)[f] ?? f
  const axis = NORMALS[base]
  let from = 0, to = 0 // layer range counted inwards from the named face
  if ('xyz'.includes(f)) to = n - 1
  else if ('MES'.includes(f)) from = to = (n - 1) / 2
  else if (wide) to = (num ? +num : 2) - 1
  else if (num) from = to = +num - 1
  const hi = n / 2 - from + 0.01, lo = n / 2 - to - 1 - 0.01
  return {
    axis, angle: -Q * (two ? 2 : 1) * (prime ? -1 : 1), mid: (hi + lo) / 2,
    has: q => { const d = dot(q, axis); return d < hi && d > lo && !(from > 0 && d > n / 2 - 0.1) && !(to < n - 1 && d < -n / 2 + 0.1) },
  }
}

const perms = new Map<string, Int16Array>()
/** perm[i] = where the sticker now at position i came from. */
export function movePerm(p: Puzzle, m: string): Int16Array {
  const key = p.id + m
  let r = perms.get(key)
  if (!r) {
    const t = parseTurn(p, m), out = new Int16Array(p.stickers.length).map((_, i) => i)
    p.stickers.forEach((s, i) => {
      if (!t.has(s.pos)) return
      const q = rotate(s.pos, t.axis, t.angle)
      const j = p.stickers.findIndex(o => Math.abs(o.pos[0] - q[0]) + Math.abs(o.pos[1] - q[1]) + Math.abs(o.pos[2] - q[2]) < 0.05)
      if (j < 0) throw new Error(`Move ${m} does not map stickers`)
      out[j] = i
    })
    perms.set(key, r = out)
  }
  return r
}
export function applyMove<T>(p: Puzzle, s: readonly T[], m: string): T[] {
  const q = movePerm(p, m), out = new Array<T>(s.length)
  for (let i = 0; i < out.length; i++) out[i] = s[q[i]]
  return out
}
export const parseAlg = (a: string) => a.trim() ? a.trim().split(/\s+/) : []
export const applyAlg = <T>(p: Puzzle, s: readonly T[], a: string | string[]) =>
  (typeof a === 'string' ? parseAlg(a) : a).reduce((x, m) => applyMove(p, x, m), s.slice())
export const invertMove = (m: string) => m.endsWith("'") ? m.slice(0, -1) : m.endsWith('2') ? m : m + "'"
export const invertAlg = (a: string[]) => a.map(invertMove).reverse()
export const isRotation = (m: string) => /^[xyz]/.test(m)

/** Every way to hold the puzzle, as move lists. */
export function orientations(p: Puzzle): string[][] {
  if (!p.isCube) return [[], ['y'], ["y'"]]
  const tilts = [[], ['x'], ['x2'], ["x'"], ['z'], ["z'"]], spins = [[], ['y'], ['y2'], ["y'"]]
  return tilts.flatMap(t => spins.map(s => [...t, ...s]))
}
export const sameUpToRotation = (p: Puzzle, a: string[], b: string[]) => {
  const k = b.join('')
  return orientations(p).some(o => applyAlg(p, a, o).join('') === k)
}
export function isSolved(p: Puzzle, s: string[]) {
  const f: string[] = []
  return p.stickers.every((t, i) => (f[t.face] ??= s[i]) === s[i])
}

export function scramble(p: Puzzle, len = p.isCube ? [0, 0, 12, 25, 45, 60][p.n] : 12, rnd = Math.random): string[] {
  const out: string[] = []
  const faces = p.isCube ? (p.n === 2 ? 'URF' : 'URFDLB').split('') : ['U', 'L', 'R', 'B']
  const pick = <T>(a: T[]) => a[Math.floor(rnd() * a.length)]
  let last = '', prev = ''
  while (out.length < len) {
    const f = pick(faces)
    if (f === last || (f === prev && 'UDRLFB'.indexOf(f) >> 1 === 'UDRLFB'.indexOf(last) >> 1)) continue
    prev = last; last = f
    out.push(f + (p.n > 3 && rnd() < 0.5 ? 'w' : '') + pick(p.isCube ? ['', "'", '2'] : ['', "'"]))
  }
  if (!p.isCube) for (const t of 'ulrb') { const e = pick(['', t, t + "'"]); if (e) out.push(e) }
  return out
}
