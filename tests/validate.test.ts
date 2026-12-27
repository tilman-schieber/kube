import { expect, test } from 'bun:test'
import { applyAlg, getPuzzle, orientations, PUZZLES, scramble } from '../src/core/puzzle'
import { slot } from '../src/core/slots'
import { fixRotations, validate } from '../src/core/validate'
for (const id of PUZZLES) test('valid states ' + id, () => {
  const p = getPuzzle(id)
  for (let i = 0; i < 60; i++) {
    const o = orientations(p); const s = applyAlg(p, applyAlg(p, p.solved, scramble(p)), o[i % o.length])
    expect(validate(id, s)).toEqual([])
  }
})
const swap = (s: string[], a: number, b: number) => { const t = s.slice(); [t[a], t[b]] = [t[b], t[a]]; return t }
test('impossible states', () => {
  const p = getPuzzle('3'), s = p.solved as string[]
  const [a, b] = slot(p, 'UF'); expect(validate('3', swap(s, a, b))[0].text).toContain('flipped')
  const c = slot(p, 'URF'), t = s.slice(); c.forEach((x, i) => { t[x] = s[c[(i + 1) % 3]] }); expect(validate('3', t)[0].text).toContain('twisted')
  const [, e] = slot(p, 'UR'); expect(validate('3', swap(s, b, e))[0].text).toContain('swapped')
  expect(validate('3', swap(s, c[0], c[1]))[0].text).toContain('mirror')
  expect(validate('3', s.map((x, i) => i === 0 ? 'Y' : x)).length).toBeGreaterThan(1)
  const q = getPuzzle('pyra'), [m, n] = slot(q, 'FL'); expect(validate('pyra', swap(q.solved, m, n))[0].text).toContain('flipped')
  // swapping any two differently coloured stickers of a scrambled cube must never pass (2x2: same)
  for (const id of ['3', 'pyra'] as const) { const z = getPuzzle(id), r = applyAlg(z, z.solved, scramble(z)); for (let i = 0; i < z.stickers.length; i++) for (let j = 0; j < i; j++) if (r[i] !== r[j]) expect(validate(id, swap(r, i, j)).length).toBeGreaterThan(0) }
})
test('repairs rotated sides', () => {
  const p = getPuzzle('3'), s = applyAlg(p, p.solved, scramble(p)), t = s.slice()
  for (let i = 0; i < 9; i++) { const r = Math.floor(i / 3), c = i % 3; t[9 + i] = s[9 + (2 - c) * 3 + r] }
  expect(fixRotations('3', t)!.state).toEqual(s)
}, 20000)
