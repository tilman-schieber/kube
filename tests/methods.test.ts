import { expect, test } from 'bun:test'
import { applyAlg, getPuzzle, isSolved, PUZZLES, scramble } from '../src/core/puzzle'
import { classify, type RGB } from '../src/core/classify'
import { stepMoves } from '../src/solve/ctx'
import { METHODS, STAGES, makePlan, rank } from '../src/solve/methods'
let seed = 99; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647

for (const id of PUZZLES) for (const m of METHODS[id]) test(`${id} ${m.id}: stages in order, progress recognised`, () => {
  const p = getPuzzle(id), flat: Record<string, number> = {}
  for (let i = 0; i < (m.id === 'fast' ? 1 : 12); i++) {
    const plan = makePlan(id, m.id, applyAlg(p, p.solved, scramble(p, undefined, rnd)))
    let s = plan.start, last = 0
    plan.steps.forEach((st, j) => {
      const k = m.stages.indexOf(st.stage); expect(k).toBeGreaterThanOrEqual(0)
      expect(k).toBeGreaterThanOrEqual(last - (id === '4' ? 1 : 0)); last = k
      expect(st.focus.every(f => f >= 0 && f < s.length)).toBe(true)
      const before = rank(id, m.id, s); s = applyAlg(p, s, stepMoves(st)); const after = rank(id, m.id, s)
      const next = plan.steps[j + 1]
      // Moving on to the next stage must mean the stage counts as done.
      if (!next || next.stage !== st.stage) if (!(id === '4' && k >= 4)) expect(after, `${st.stage} "${st.title}" -> ${next?.stage}`).toBeGreaterThanOrEqual((k + 1) * 100)
      if (after <= before && !st.exact) flat[st.stage + ': ' + st.title.replace(/<[^>]+>/g, '')] = 1
    })
    expect(isSolved(p, s)).toBe(true); expect(rank(id, m.id, s)).toBe(m.stages.length * 100)
  }
  if (Object.keys(flat).length) console.log(id, m.id, 'steps without visible progress:', Object.keys(flat).slice(0, 8))
}, 60000)
test('goal pictures', () => { for (const id of PUZZLES) for (const m of METHODS[id]) for (const s of m.stages) { const pic = STAGES[s].pic?.(id); if (pic) expect(pic.colors.length).toBe(getPuzzle(pic.id).stickers.length) } })

test('camera colours under coloured light and noise', () => {
  const base: Record<string, RGB> = { W: [215, 220, 222], Y: [215, 210, 60], G: [30, 160, 90], B: [25, 80, 180], R: [180, 35, 45], O: [235, 110, 50] }
  let wrong = 0, total = 0
  for (const id of PUZZLES) for (let r = 0; r < 12; r++) {
    const p = getPuzzle(id), s = applyAlg(p, p.solved, scramble(p, undefined, rnd)), light = [1, 0.88 + rnd() * 0.12, 0.7 + rnd() * 0.3]
    const dim = p.faces.map(() => 0.65 + rnd() * 0.35)
    const px = s.map((c, i) => base[c].map((v, k) => Math.min(255, v * light[k] * dim[p.stickers[i].face] + (rnd() - .5) * 16)) as RGB)
    classify(p, px).colors.forEach((c, i) => { total++; if (c !== s[i]) wrong++ })
  }
  console.log('misread stickers', wrong, 'of', total); expect(wrong / total).toBeLessThan(0.005)
})
