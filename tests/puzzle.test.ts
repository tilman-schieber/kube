import { expect, test } from 'bun:test'
import { applyAlg, getPuzzle, isSolved, PUZZLES, scramble, invertAlg } from '../src/core/puzzle'
import { slot, yawName, YAWS, CORNERS } from '../src/core/slots'

test('geometry', () => {
  expect(getPuzzle('3').pieces.length).toBe(26)
  expect(getPuzzle('5').pieces.length).toBe(98)
  const p = getPuzzle('pyra'); expect(p.pieces.length).toBe(14); expect(p.stickers.length).toBe(36)
})
test('inverse scramble solves', () => {
  for (const id of PUZZLES) {
    const p = getPuzzle(id), s = scramble(p), t = applyAlg(p, p.solved, s)
    expect(isSolved(p, t)).toBe(false)
    expect(applyAlg(p, t, invertAlg(s))).toEqual(p.solved)
  }
})
test('known orders', () => {
  const p = getPuzzle('3'); let s: string[] = p.solved, n = 0
  do { s = applyAlg(p, s, "R U R' U'"); n++ } while (!isSolved(p, s))
  expect(n).toBe(6)
  n = 0; do { s = applyAlg(p, s, 'R U'); n++ } while (!isSolved(p, s))
  expect(n).toBe(105)
  // superflip has order 2 and moves nothing; M = x' R L' in effect
  expect(applyAlg(p, p.stickers.map((_, i) => i), 'M x')).toEqual(applyAlg(p, p.stickers.map((_, i) => i), "R L'"))
})
test('yawName follows y', () => {
  for (const id of ['2', '3', '5'] as const) {
    const p = getPuzzle(id), ids = p.stickers.map((_, i) => i)
    for (const c of CORNERS) for (let k = 0; k < 4; k++) {
      const t = applyAlg(p, ids, YAWS[k])
      expect(slot(p, yawName(c, k)).map(i => t[i])).toEqual(slot(p, c))
    }
  }
})
