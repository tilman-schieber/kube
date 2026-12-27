import { applyMove, invertAlg, movePerm, type Puzzle } from '../core/puzzle'

/** Shortest move sequence from `start` to any of `goals`, searching from both ends. */
export function bidirectional(p: Puzzle, start: string[], goals: string[][], moves: string[], maxDepth: number): string[] | null {
  type Node = { s: string[]; prev: string; m: string }
  const mk = (ss: string[][]) => new Map<string, Node>(ss.map(s => [s.join(''), { s, prev: '', m: '' }]))
  const A = mk([start]), B = mk(goals)
  let fa = [...A.keys()], fb = [...B.keys()]
  const path = (M: Map<string, Node>, k: string) => { const out: string[] = []; for (let n = M.get(k)!; n.m; n = M.get(n.prev)!) out.push(n.m); return out.reverse() }
  const meet = (ks: string[], other: Map<string, Node>) => ks.find(k => other.has(k))
  let hit = meet(fa, B)
  for (let d = 0; hit === undefined && d < maxDepth; d++) {
    const fwd = fa.length <= fb.length, M = fwd ? A : B, front = fwd ? fa : fb, next: string[] = []
    for (const k of front) {
      const n = M.get(k)!
      for (const m of moves) {
        if (n.m && n.m[0] === m[0]) continue
        const s = applyMove(p, n.s, m), key = s.join('')
        if (!M.has(key)) { M.set(key, { s, prev: k, m }); next.push(key) }
      }
    }
    if (!next.length) return null
    if (fwd) fa = next; else fb = next
    hit = meet(next, fwd ? B : A)
  }
  return hit === undefined ? null : [...path(A, hit), ...invertAlg(path(B, hit))]
}

/** Breadth-first search until `goal`; states are deduplicated by `key`. */
export function bfs(p: Puzzle, start: string[], goal: (s: string[]) => boolean, macros: string[][], key: (s: string[]) => string, limit = 200000): string[] | null {
  let front = [{ s: start, path: [] as string[], last: -1 }]
  if (goal(start)) return []
  const seen = new Set([key(start)])
  // Bucket by length so macros of different sizes still give the shortest result.
  const buckets: typeof front[] = [front]
  for (let len = 0; len < buckets.length; len++) for (const n of buckets[len] ?? []) {
    if (len && goal(n.s)) return n.path
    if (len) { const k = key(n.s); if (seen.has(k)) continue; seen.add(k) }
    if (seen.size > limit) return null
    macros.forEach((ms, i) => {
      if (macros[n.last]?.length === 1 && ms.length === 1 && macros[n.last][0][0] === ms[0][0]) return
      const s = ms.reduce((x, m) => applyMove(p, x, m), n.s);
      (buckets[len + ms.length] ??= []).push({ s, path: [...n.path, ...ms], last: i })
    })
  }
  return null
}
/** Distance table for two tracked stickers under a move set. */
export function pairTable(p: Puzzle, goal: [number, number], moves: string[], depth: number) {
  const N = p.stickers.length, tab = new Map<number, string[]>([[goal[0] * N + goal[1], []]])
  let front = [goal]
  for (let d = 0; d < depth; d++) {
    const next: [number, number][] = []
    for (const [a, b] of front) for (const m of moves) {
      const q = movePerm(p, m) // sticker at i came from q[i]
      const k = q[a] * N + q[b]
      if (!tab.has(k)) { tab.set(k, [m, ...tab.get(a * N + b)!]); next.push([q[a], q[b]]) }
    }
    front = next
  }
  return (a: number, b: number) => tab.get(a * N + b)
}
