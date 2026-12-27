import { L } from '../core/i18n'
import { TIPS, applyAlg, dot, getPuzzle, isRotation, orientations, parseAlg, sameUpToRotation, type Puzzle, type PuzzleId } from '../core/puzzle'
import { CORNERS, CORNER_SLOTS, EDGE_SLOTS, EDGES, PYRA_EDGES, UTURNS, YAWS, edgeGroup, slot } from '../core/slots'

export interface Part { label: string; moves: string[] }
export interface Step {
  stage: string; title: string; text: string; parts: Part[]
  /** Sticker positions worth looking at when the step starts. */
  focus: number[]
  /** Exact-only steps leave the puzzle looking worse before it gets better. */
  exact?: boolean
}
export interface Plan { puzzle: PuzzleId; method: string; start: string[]; steps: Step[] }
export const stepMoves = (s: Step) => s.parts.flatMap(p => p.moves)

export const COLOR_NAMES: Record<string, string> = L({ W: 'white', Y: 'yellow', G: 'green', B: 'blue', R: 'red', O: 'orange' }, { W: 'weiß', Y: 'gelb', G: 'grün', B: 'blau', R: 'rot', O: 'orange' })
export const cname = (cs: string) => [...cs].map(c => COLOR_NAMES[c]).join('-')
/** Inline colour word with a swatch; the UI styles <i class="c-W">. */
export const tag = (cs: string) => `<b class="pc">${[...cs].map(c => `<i class="c-${c}"></i>`).join('')}${cname(cs)}</b>`

export class Ctx {
  p: Puzzle; s: string[]; steps: Step[] = []; stage = ''
  /** Colour each face is meant to become, for puzzles without fixed centres. Index = face. */
  scheme: string[] = []
  useScheme: boolean
  /** Random nudge (0..1) for route hunting; constant for teaching plans. */
  jitter: () => number = () => 0
  constructor(id: PuzzleId, s: readonly string[]) {
    this.p = getPuzzle(id); this.s = s.slice()
    this.useScheme = id === '2' || id === '4' || id === 'pyra'
    if (id === '2') this.pickScheme2()
    if (id === '4') {
      this.pickScheme4()
      if (this.p.faces.every(f => new Set(faceCentre(this.p, f.name).map(i => s[i])).size === 1)) this.useScheme = false
    }
    if (id === 'pyra') {
      // A corner block shows three colours; the fourth belongs to the face it never touches.
      const all = 'GBRY'
      this.scheme = ['B', 'L', 'R', 'U'].map(v => { const seen = this.axial(v); return [...all].find(c => !seen.includes(c))! })
    }
  }
  clone() { const c = Object.create(Ctx.prototype) as Ctx; Object.assign(c, this, { s: this.s.slice(), scheme: this.scheme.slice(), steps: [] }); return c }
  face(name: string) { return this.p.faces.findIndex(f => f.name === name) }
  at(name: string) { return slot(this.p, name).map(i => this.s[i]).join('') }
  cen(f: string) { return this.useScheme ? this.scheme[this.face(f)] : this.at(f) }
  faceOf(color: string) { return this.p.faces.find(f => this.cen(f.name) === color)!.name }
  findEdge(cs: string) { return (this.p.isCube ? EDGES : PYRA_EDGES).find(e => this.at(e) === cs)! }
  findCorner(cs: string) {
    for (const c of CORNERS) {
      const v = this.at(c)
      const idx = [...cs].map(x => v.indexOf(x))
      if (!idx.includes(-1)) return idx.map(i => c[i]).join('')
    }
    throw new Error(`No corner ${cs}`)
  }
  home(cs: string) { return [...cs].map(c => this.faceOf(c)).join('') }
  edgeOk(cs: string) { return this.findEdge(cs) === this.home(cs) }
  cornerOk(cs: string) { return this.findCorner(cs) === this.home(cs) }
  /** The 3x3 hiding inside a big cube (only meaningful once centres and edges are done). */
  as3(): Ctx {
    if (this.p.n === 3) return this.clone()
    const p3 = getPuzzle('3'), s: string[] = []
    for (const name of [...'URFDLB', ...EDGE_SLOTS, ...CORNER_SLOTS]) { const from = slot(this.p, name); slot(p3, name).forEach((i, k) => { s[i] = this.s[from[k]] }) }
    return new Ctx('3', s)
  }
  /** Pyraminx: colours on the block below corner v, one per face touching it. */
  axial(v: string) { return axialSlots(this.p, v).map(i => this.s[i]) }

  run(moves: string | string[]) {
    const ms = typeof moves === 'string' ? parseAlg(moves) : moves
    this.s = applyAlg(this.p, this.s, ms)
    if (this.useScheme) for (const m of ms) if (isRotation(m)) this.scheme = turnScheme(this.p, this.scheme, m)
    return this
  }
  /** Starts a step; `focus` lists slot names as they are right now. */
  step(title: string, text: string, focus: string[] | number[] = [], exact = false) {
    const f = (focus as (string | number)[]).flatMap(x => typeof x === 'number' ? [x] : x.length === 2 ? edgeGroup(this.p, x) : this.p.isCube && x.length === 1 && this.p.n > 3 ? faceCentre(this.p, x) : x.length === 1 && this.p.n === 2 ? [] : slot(this.p, x))
    this.steps.push({ stage: this.stage, title, text, focus: f, parts: [], ...(exact ? { exact } : {}) })
    return this
  }
  part(label: string, moves: string | string[]) {
    const ms = typeof moves === 'string' ? parseAlg(moves) : moves
    if (ms.length) { this.steps[this.steps.length - 1].parts.push({ label, moves: ms }); this.run(ms) }
    return this
  }
  note(text: string) { this.steps[this.steps.length - 1].text += ' ' + text }

  private pickScheme2() {
    // Keep the holding orientation that already has the most corners in place.
    const p3 = getPuzzle('2'); let best = -1
    for (const o of orientations(p3)) {
      const sch = applyAlg(p3, p3.solved, o), cand = p3.faces.map((_, f) => sch[f * 4])
      const own = p3.pieces.map(pc => pc.stickers.every(i => this.s[i] === cand[p3.stickers[i].face]))
      const white = p3.pieces.filter((pc, k) => own[k] && pc.stickers.some(i => this.s[i] === 'W')).length
      const score = white * 100 + own.filter(Boolean).length * 4 + (cand[0] === 'Y' ? 2 : 0) + (cand[2] === 'G' ? 1 : 0)
      if (score > best) { best = score; this.scheme = cand }
    }
  }
  private pickScheme4() {
    const p = this.p; let best = -1
    const cs = p.faces.map(f => faceCentre(p, f.name).map(i => this.s[i]))
    for (const o of orientations(p)) {
      const sch = applyAlg(p, p.solved, o), cand = p.faces.map((_, f) => sch[f * 16])
      const cnt = cand.map((c, f) => cs[f].filter(x => x === c).length)
      const w = cnt[cand.indexOf('W')], y = cnt[cand.indexOf('Y')]
      const score = cnt.filter(x => x === 4).length * 1000 + (w === 4 ? 500 : 0) + w * 20 + y * 5 + cnt.reduce((a, b) => a + b) + (cand[0] === 'W' ? .5 : 0)
      if (score > best) { best = score; this.scheme = cand }
    }
  }
}
const schemePerm = new Map<string, number[]>()
function turnScheme(p: Puzzle, sch: string[], m: string) {
  const k = p.id + m
  if (!schemePerm.has(k)) {
    const per = p.stickers.length / p.faces.length, ids = applyAlg(p, p.stickers.map(s => s.face), m)
    schemePerm.set(k, p.faces.map((_, f) => ids[f * per]))
  }
  return schemePerm.get(k)!.map(f => sch[f])
}
export function axialSlots(p: Puzzle, v: string) {
  const [apex] = ['U', 'L', 'R', 'B'].filter(x => x === v)
  const piece = p.pieces.find(q => q.stickers.length === 3 && q.stickers.every(i => layerOf(p, i, apex) === 1))!
  return piece.stickers
}
export function tipSlots(p: Puzzle, v: string) {
  return p.pieces.find(q => q.stickers.length === 3 && q.stickers.every(i => layerOf(p, i, v) === 2))!.stickers
}
function layerOf(p: Puzzle, i: number, v: string) { const s = p.stickers[i], d = dot(s.pos, TIPS[v]) / 3; return d > 0.6 ? 2 : d > 0.3 ? 1 : 0 }

/** Movable centre stickers of a big-cube face (includes the fixed middle one on odd cubes). */
const fc = new Map<string, number[]>()
export function faceCentre(p: Puzzle, f: string) {
  const k = p.id + f
  if (!fc.has(k)) {
    const face = p.faces.findIndex(x => x.name === f), n = p.n, out: number[] = []
    for (let r = 1; r < n - 1; r++) for (let c = 1; c < n - 1; c++) out.push(face * n * n + r * n + c)
    fc.set(k, out)
  }
  return fc.get(k)!
}

/** Drops empty steps, merges neighbouring turns of the same layer inside a part. */
export function tidy(steps: Step[]): Step[] {
  for (const s of steps) {
    for (const p of s.parts) p.moves = simplify(p.moves)
    s.parts = s.parts.filter(p => p.moves.length)
  }
  return steps.filter(s => s.parts.length)
}
export function simplify(ms: string[]): string[] {
  const out: string[] = []
  const amt = (m: string) => m.endsWith("'") ? 3 : m.endsWith('2') ? 2 : 1
  const base = (m: string) => m.replace(/(2|')$/, '')
  for (const m of ms) {
    const last = out[out.length - 1]
    if (last && base(last) === base(m)) {
      out.pop()
      const pyra = /^[ulrb]$/.test(base(m)), k = (amt(last) + amt(m)) % 4
      if (pyra) { out.push(last, m); continue }
      if (k) out.push(base(m) + ['', '', '2', "'"][k])
    } else out.push(m)
  }
  return out
}

/** Tries every pre-rotation/top-turn with each algorithm until `goal` holds. */
export function tryAlgs(c: Ctx, algs: { name: string; alg: string }[], goal: (c: Ctx) => boolean, pre: string[], post: string[] = UTURNS) {
  let best: { name: string; alg: string; pre: string; post: string; cost: number } | null = null
  for (const a of algs) for (const q of pre) for (const z of post) {
    const t = c.clone().run(q).run(a.alg).run(z)
    const cost = parseAlg(q).length + parseAlg(a.alg).length + parseAlg(z).length
    if (goal(t) && (!best || cost < best.cost)) best = { ...a, pre: q, post: z, cost }
  }
  return best
}
export { YAWS, UTURNS, sameUpToRotation }
