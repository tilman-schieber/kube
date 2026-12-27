import { expect, test } from 'bun:test'
import { applyAlg, getPuzzle, isSolved, scramble, type PuzzleId } from '../src/core/puzzle'
import { Ctx, stepMoves, tidy } from '../src/solve/ctx'
let seed = 7; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647
export function many(name: string, id: PuzzleId, f: (c: Ctx) => void, n: number) {
  test(`${name} ${id}`, () => {
    const p = getPuzzle(id); let tot = 0, max = 0, t0 = performance.now(), bad = 0; const errs: Record<string, number> = {}
    for (let i = 0; i < n; i++) {
      const s = applyAlg(p, p.solved, scramble(p, undefined, rnd)), c = new Ctx(id, s)
      try {
        f(c); const ms = tidy(c.steps).flatMap(stepMoves)
        if (!isSolved(p, applyAlg(p, s, ms))) throw new Error('unsolved')
        tot += ms.length; max = Math.max(max, ms.length)
      } catch (e) { bad++; const m = String(e) + '@' + c.stage; errs[m] = (errs[m] ?? 0) + 1 }
    }
    console.log(id, name, 'avg', (tot / (n - bad)).toFixed(0), 'max', max, 'ms', ((performance.now() - t0) / n).toFixed(0), errs)
    expect(bad).toBe(0)
  }, 120000)
}
