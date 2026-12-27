/** Two-phase algorithm (after Herbert Kociemba): near-optimal 3x3 solutions, usually 18-21 turns. */
import { compose, moveCubies, readCubies, type Cubies } from '../core/cubie'

const MOVES = [...'URFDLB'].flatMap(f => [f, f + '2', f + "'"])
const P2 = [0, 1, 2, 9, 10, 11, 4, 7, 13, 16] // U* D* R2 F2 L2 B2
const FACT = [1, 1, 2, 6, 24, 120, 720, 5040]
const rank = (a: ArrayLike<number>, n: number) => { let r = 0; for (let i = 0; i < n; i++) { let c = 0; for (let j = i + 1; j < n; j++) if (a[j] < a[i]) c++; r += c * FACT[n - 1 - i] } return r }
const unrank = (r: number, n: number) => { const pool = Array.from({ length: n }, (_, i) => i), out: number[] = []; for (let i = 0; i < n; i++) { const f = FACT[n - 1 - i]; out.push(pool.splice(Math.floor(r / f), 1)[0]); r %= f } return out }
const base = (a: number[], b: number) => a.slice(0, -1).reduce((r, x) => r * b + x, 0)
const unbase = (r: number, b: number, n: number) => { const a = new Array<number>(n).fill(0); let s = 0; for (let i = n - 2; i >= 0; i--) { a[i] = r % b; s += a[i]; r = Math.floor(r / b) } a[n - 1] = (b - s % b) % b; return a }

const combos: number[] = [], comboIdx = new Int16Array(4096).fill(-1)
for (let m = 0; m < 4096; m++) { let c = 0; for (let x = m; x; x &= x - 1) c++; if (c === 4) { comboIdx[m] = combos.length; combos.push(m) } }
const sliceOf = (ep: number[]) => comboIdx[ep.reduce((m, x, i) => x >= 8 ? m | 1 << i : m, 0)]

interface Tables { co: Uint16Array; eo: Uint16Array; sl: Uint16Array; cp: Uint16Array; ep: Uint16Array; sp: Uint8Array; pCo: Int8Array; pEo: Int8Array; pCp: Int8Array; pEp: Int8Array }
let T: Tables | null = null
function build(): Tables {
  const mv = MOVES.map(moveCubies)
  const table = (n: number, make: (i: number) => number[], apply: (a: number[], m: Cubies) => number, ms: number[]) => {
    const t = new Uint16Array(n * ms.length)
    for (let i = 0; i < n; i++) { const a = make(i); ms.forEach((m, k) => { t[i * ms.length + k] = apply(a, mv[m]) }) }
    return t
  }
  const all = MOVES.map((_, i) => i)
  const co = table(2187, i => unbase(i, 3, 8), (a, m) => base(m.cp.map((x, i) => (a[x] + m.co[i]) % 3), 3), all)
  const eo = table(2048, i => unbase(i, 2, 12), (a, m) => base(m.ep.map((x, i) => (a[x] + m.eo[i]) % 2), 2), all)
  const sl = table(495, i => Array.from({ length: 12 }, (_, k) => combos[i] >> k & 1 ? 8 : 0), (a, m) => sliceOf(m.ep.map(x => a[x])), all)
  const cp = table(40320, i => unrank(i, 8), (a, m) => rank(m.cp.map(x => a[x]), 8), P2)
  const ep = table(40320, i => unrank(i, 8), (a, m) => rank(m.ep.slice(0, 8).map(x => a[x]), 8), P2)
  const sp = Uint8Array.from(table(24, i => unrank(i, 4), (a, m) => rank(m.ep.slice(8).map(x => a[x - 8]), 4), P2))
  const prune = (na: number, nb: number, a0: number, b0: number, ta: ArrayLike<number>, tb: ArrayLike<number>, k: number) => {
    const d = new Int8Array(na * nb).fill(-1); let front = [a0 * nb + b0]; d[front[0]] = 0
    for (let dist = 1; front.length; dist++) {
      const next: number[] = []
      for (const x of front) { const a = Math.floor(x / nb), b = x % nb; for (let m = 0; m < k; m++) { const y = ta[a * k + m] * nb + tb[b * k + m]; if (d[y] < 0) { d[y] = dist; next.push(y) } } }
      front = next
    }
    return d
  }
  const s0 = sliceOf([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11])
  return { co, eo, sl, cp, ep, sp, pCo: prune(2187, 495, 0, s0, co, sl, 18), pEo: prune(2048, 495, 0, s0, eo, sl, 18), pCp: prune(40320, 24, 0, 0, cp, sp, 10), pEp: prune(40320, 24, 0, 0, ep, sp, 10) }
}

/** `letters`: face letter per sticker in standard order. Returns the two phases of the best solution found. */
export function kociemba(letters: string[], budgetMs = 1200): [string[], string[]] {
  const t = T ??= build(), start = readCubies(letters), mv = MOVES.map(moveCubies)
  const face = (m: number) => Math.floor(m / 3), bad = (m: number, prev: number) => prev >= 0 && (face(m) === face(prev) || (face(m) % 3 === face(prev) % 3 && face(m) < face(prev)))
  let best: [number[], number[]] | null = null, bestLen = 26
  const until = Date.now() + budgetMs, out1: number[] = [], out2: number[] = []
  const phase2 = (cp: number, ep: number, sp: number, left: number, prev: number): boolean => {
    if (!left) return cp === 0 && ep === 0 && sp === 0
    if (Math.max(t.pCp[cp * 24 + sp], t.pEp[ep * 24 + sp]) > left) return false
    for (let k = 0; k < 10; k++) {
      const m = P2[k]; if (bad(m, prev)) continue
      out2.push(m)
      if (phase2(t.cp[cp * 10 + k], t.ep[ep * 10 + k], t.sp[sp * 10 + k], left - 1, m)) return true
      out2.pop()
    }
    return false
  }
  const phase1 = (co: number, eo: number, sl: number, left: number, prev: number): boolean => { // true = stop
    if (!left) {
      if (Date.now() > until && best) return true
      let c = start; for (const m of out1) c = compose(c, mv[m])
      const cp = rank(c.cp, 8), ep = rank(c.ep, 8), sp = rank(c.ep.slice(8), 4)
      const min = Math.max(t.pCp[cp * 24 + sp], t.pEp[ep * 24 + sp])
      for (let d = min; d <= Math.min(12, bestLen - 1 - out1.length); d++) {
        out2.length = 0
        if (phase2(cp, ep, sp, d, prev)) { best = [out1.slice(), out2.slice()]; bestLen = out1.length + d; break }
      }
      return false
    }
    for (let m = 0; m < 18; m++) {
      if (bad(m, prev)) continue
      const a = t.co[co * 18 + m], b = t.eo[eo * 18 + m], s = t.sl[sl * 18 + m]
      if (Math.max(t.pCo[a * 495 + s], t.pEo[b * 495 + s]) > left - 1) continue
      out1.push(m); const stop = phase1(a, b, s, left - 1, m); out1.pop()
      if (stop) return true
    }
    return best !== null && Date.now() > until
  }
  const co = base(start.co, 3), eo = base(start.eo, 2), sl = sliceOf(start.ep)
  for (let d = Math.max(t.pCo[co * 495 + sl], t.pEo[eo * 495 + sl]); d < bestLen && d <= 14; d++) if (phase1(co, eo, sl, d, -1) || (best && Date.now() > until)) break
  return best!.map(a => a.map(m => MOVES[m])) as [string[], string[]]
}
