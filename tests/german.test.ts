import { expect, test } from 'bun:test'
;(globalThis as { name?: string }).name = 'de' // must happen before the app modules load
const { PUZZLES, applyAlg, getPuzzle, scramble } = await import('../src/core/puzzle')
const { METHODS, STAGES, makePlan } = await import('../src/solve/methods')
const { stepMoves } = await import('../src/solve/ctx')
const { validate } = await import('../src/core/validate')
const { describe: say } = await import('../src/ui/words')
const { sides } = await import('../src/ui/face')
const english = /\b(the|and|your|with|turn|turns|side|edge|edges|corner|corners|piece|pieces|white|yellow|green|blue|red|top|bottom|front|back|right|left|layer|one|two|three|this|that|is|are|to|of|whole|cube|centre|line|undefined)\b/i
const clean = (s: string) => expect(s.replace(/<[^>]+>/g, ' '), s).not.toMatch(english)
let seed = 5; const rnd = () => (seed = (seed * 48271) % 2147483647) / 2147483647

for (const id of PUZZLES) test(`${id}: lessons are entirely German`, () => {
  const p = getPuzzle(id); sides(id).forEach(s => { clean(s.name); clean(s.how) })
  for (const m of METHODS[id]) {
    [m.name, m.level, m.blurb].forEach(clean)
    for (const k of m.stages) { const s = STAGES[k]; [s.title, s.goal, s.spot ?? '', s.pic?.(id).note ?? ''].forEach(clean) }
    for (let i = 0; i < (m.id === 'fast' ? 1 : 40); i++) for (const s of makePlan(id, m.id, applyAlg(p, p.solved as string[], scramble(p, undefined, rnd))).steps) {
      clean(s.title); clean(s.text); s.parts.forEach(q => clean(q.label)); stepMoves(s).forEach(x => clean(say(x, p.isCube)))
    }
  }
}, 60000)
test('error messages are German', () => {
  for (const id of PUZZLES) { const p = getPuzzle(id); for (let i = 0; i < 300; i++) {
    const s: (string | null)[] = applyAlg(p, p.solved as string[], scramble(p, undefined, rnd)), at = () => Math.floor(rnd() * s.length)
    const a = at(), b = at(); if (i % 3) [s[a], s[b]] = [s[b], s[a]]; else s[a] = i % 2 ? null : s[b]
    validate(id, s).forEach(q => clean(q.text))
  } }
})
