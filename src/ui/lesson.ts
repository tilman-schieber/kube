import { L } from '../core/i18n'
import { applyAlg, applyMove, getPuzzle, invertMove, isRotation, isSolved, sameUpToRotation, type Puzzle } from '../core/puzzle'
import { stepMoves, type Plan } from '../solve/ctx'
import { STAGES, getMethod, rank } from '../solve/methods'
import { daisySvg, drawPuzzle } from './pictures'
import { h, svg } from './dom'
import { View3D } from './view3d'
import { describe, lowerFirst, pretty } from './words'

export interface LessonHost { replan: (state: string[]) => Promise<Plan>; saveStep: (plan: Plan, step: number) => void; again: () => void; methods: () => void; notation: () => void; step?: number }
const SPEEDS = [[L('Slow', 'Langsam'), 900], [L('Normal', 'Normal'), 480], [L('Quick', 'Schnell'), 220]] as const

export function lessonScreen(plan: Plan, host: LessonHost): { el: HTMLElement; stop: () => void } {
  const p: Puzzle = getPuzzle(plan.puzzle), method = getMethod(plan.puzzle, plan.method), off = new AbortController()
  let si = 0, mi = 0, ids: number[] = [], starts: number[][] = [], playing = false, speed = 1, spot = true, trying = false, seen = ''
  let mine: string[] = [], hint = '', won: '' | 'same' | 'other' = '', busy = false
  const stage = h('div', { class: 'mat' }), panel = h('section', { class: 'panel', 'aria-live': 'off' }), caption = h('p', { class: 'caption', 'aria-live': 'polite' })
  const bar = h('div', { class: 'transport' })
  const tempo = () => L(`Speed: ${SPEEDS[speed][0].toLowerCase()}`, `Tempo: ${SPEEDS[speed][0].toLowerCase()}`)
  const peekB = h('button', { class: 'btn mini', title: L('Hold to look at the back', 'Gedrückt halten, um die Rückseite zu sehen') }, L('Look behind', 'Rückseite'))
  const spotB = h('button', { class: 'btn mini', 'aria-pressed': 'true', title: L('Dim the pieces that don’t matter right now', 'Steine abdunkeln, die gerade nicht wichtig sind'), onclick: () => { spot = !spot; spotB.setAttribute('aria-pressed', String(spot)); paint() } }, L('Spotlight', 'Hervorheben'))
  const speedB = h('button', { class: 'btn mini', onclick: () => { speed = (speed + 1) % 3; speedB.textContent = tempo() } }, tempo()); speedB.title = L('Animation speed', 'Tempo der Animation')
  const canvas = h('div', { class: 'canvas' })
  stage.append(canvas, h('div', { class: 'matbar' }, peekB, spotB, speedB), caption, bar)
  const el = h('main', { class: 'lesson' }, stage, panel)
  const view = new View3D(canvas, plan.puzzle)
  peekB.addEventListener('pointerdown', () => view.peek(true)); for (const e of ['pointerup', 'pointerleave', 'pointercancel']) peekB.addEventListener(e, () => view.peek(false))
  peekB.addEventListener('keydown', e => { if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (!e.repeat) view.peek(true) } }); peekB.addEventListener('keyup', () => view.peek(false))

  const load = (q: Plan, at: number) => {
    plan = q; starts = [p.stickers.map((_, i) => i)]
    q.steps.forEach((s, i) => starts.push(applyAlg(p, starts[i], stepMoves(s))))
    open(Math.min(at, q.steps.length))
  }
  const colorsOf = (x: number[]) => x.map(i => plan.start[i])
  const step = () => plan.steps[si]
  const moves = () => stepMoves(step())
  const focus = () => { if (!spot || !step()?.focus.length) return null; const on = new Set(step().focus.map(i => starts[si][i])); return new Set(ids.flatMap((x, i) => on.has(x) ? [i] : [])) }
  const paint = () => view.paint(colorsOf(ids), si < plan.steps.length ? focus() : null)

  function open(n: number) {
    playing = false; trying = false; view.finish(); view.onTurn = null; si = n; mi = 0; ids = starts[n].slice(); mine = []; hint = ''; won = ''
    host.saveStep(plan, si); paint(); render(); panel.scrollTop = 0
    if (matchMedia('(max-width: 860px)').matches) scrollTo({ top: 0 })
  }
  function forward(then?: () => void) {
    view.finish(); if (si >= plan.steps.length) return
    if (mi >= moves().length) { open(si + 1); return }
    const m = moves()[mi]; caption.textContent = describe(m, p.isCube)
    view.turn(m, SPEEDS[speed][1], () => { ids = applyMove(p, ids, m); mi++; paint(); sync(); then?.() })
  }
  function back() {
    playing = false; view.finish()
    if (!mi) { if (si) { open(si - 1); jump(moves().length) } return }
    const m = invertMove(moves()[mi - 1]); view.turn(m, SPEEDS[speed][1], () => { ids = applyMove(p, ids, m); mi--; paint(); sync() })
  }
  function jump(k: number) { playing = false; view.finish(); mi = k; ids = applyAlg(p, starts[si], moves().slice(0, k)); paint(); sync() }
  function play() {
    if (playing) { playing = false; sync(); return }
    if (mi >= moves().length) jump(0)
    playing = true; sync()
    const next = () => { if (!playing) return; if (mi >= moves().length) { playing = false; sync(); return } forward(() => { setTimeout(next, 90) }) }
    next()
  }

  /** Light update after each move: chips, caption, arrow, buttons. */
  function sync() {
    if (si >= plan.steps.length) return
    panel.querySelectorAll<HTMLElement>('.chips .mv').forEach((c, i) => { c.classList.toggle('done', i < mi); c.classList.toggle('now', i === mi) })
    const all = moves(), end = mi >= all.length
    caption.textContent = trying ? tryCaption() : end ? L('Step finished. Does yours look the same?', 'Schritt fertig. Sieht deiner auch so aus?') : L(`Next: ${describe(all[mi], p.isCube)}`, `Als Nächstes: ${describe(all[mi], p.isCube)}`)
    view.showArrow(!trying && !end && !playing ? all[mi] : null)
    const last = si + 1 >= plan.steps.length
    if (trying) return
    bar.replaceChildren(
      h('button', { class: 'btn icon', 'aria-label': L('One turn back', 'Einen Zug zurück'), disabled: !si && !mi, onclick: back }, '‹'),
      h('button', { class: 'btn', onclick: play }, playing ? L('Pause', 'Pause') : end ? L('Watch again', 'Nochmal') : L('Play step', 'Abspielen')),
      end ? h('button', { class: 'btn primary', onclick: () => open(si + 1) }, last ? L('Finish', 'Fertig') : L('Next step', 'Weiter')) : h('button', { class: 'btn primary', onclick: () => { playing = false; forward() } }, L('Next turn', 'Nächster Zug')))
  }

  function header() {
    const st = method.stages, now = si < plan.steps.length ? st.indexOf(step().stage) : st.length
    const flower = svg(daisySvg(st.length, now, now), 'flower')
    flower.addEventListener('click', e => { const g = (e.target as Element).closest<SVGElement>('[data-stage]'); if (g) toStage(+g.dataset.stage!) })
    const sel = h('select', { 'aria-label': L('Go to stage', 'Zu Etappe springen'), onchange: () => toStage(+sel.value) }, st.map((s, i) => h('option', { value: i, selected: i === now, disabled: !plan.steps.some(x => x.stage === s) }, `${i + 1}. ${STAGES[s].title}`)))
    return h('header', { class: 'stagehead' }, flower, h('div', {}, h('p', { class: 'fine' }, now < st.length ? L(`Stage ${now + 1} of ${st.length}`, `Etappe ${now + 1} von ${st.length}`) : method.name), now < st.length ? sel : h('h2', {}, L('In full bloom', 'In voller Blüte'))))
  }
  const toStage = (i: number) => { const k = plan.steps.findIndex(s => s.stage === method.stages[i]); if (k >= 0) open(k) }

  function render() {
    if (si >= plan.steps.length) return finished()
    const s = step(), st = STAGES[s.stage], fresh = seen !== s.stage; seen = s.stage
    const inStage = plan.steps.filter(x => x.stage === s.stage), pic = st.pic?.(plan.puzzle)
    const goal = h('details', { class: 'goal', open: fresh }, h('summary', {}, L('Goal of this stage', 'Ziel dieser Etappe')),
      h('div', { class: 'goalbody' }, pic && h('figure', {}, svg(drawPuzzle(pic.id, pic.colors)), pic.note && h('figcaption', {}, pic.note)), h('p', { html: st.goal }), st.spot && h('p', { class: 'spot', html: st.spot })))
    let k = 0
    const parts = h('ol', { class: 'chips' }, s.parts.map(q => h('li', {}, h('span', { class: 'lbl' }, q.label), h('span', { class: 'mvs' }, q.moves.map(m => { const at = k++; return h('button', { class: 'mv', title: describe(m, p.isCube), 'aria-label': describe(m, p.isCube), onclick: () => jump(at) }, pretty(m)) })))))
    panel.replaceChildren(header(), goal, h('article', { class: 'step' }, h('p', { class: 'fine' }, L(`Step ${inStage.indexOf(s) + 1} of ${inStage.length} in this stage`, `Schritt ${inStage.indexOf(s) + 1} von ${inStage.length} in dieser Etappe`)), h('h2', { html: s.title }), h('p', { class: 'text', html: s.text }),
      trying ? tryBox() : h('div', {}, parts, h('div', { class: 'row' }, moves().some(m => !isRotation(m)) && h('button', { class: 'btn', onclick: startTry }, L('Let me try this step', 'Ich will es selbst versuchen')), h('button', { class: 'btn quiet', onclick: host.notation }, L('What do the letters mean?', 'Was bedeuten die Buchstaben?'))))))
    sync()
  }

  /* ---- trying a step yourself ---- */
  function startTry() {
    playing = false; view.finish(); trying = true; mine = []; hint = ''; won = ''; mi = 0; ids = starts[si].slice(); view.onTurn = userTurn; view.wide = p.isCube && p.n > 3
    bar.replaceChildren(); paint(); render()
  }
  function check() {
    const now = colorsOf(ids), goal = colorsOf(starts[si + 1]), before = colorsOf(starts[si])
    if (sameUpToRotation(p, now, goal)) return 'same'
    if (step().exact) return ''
    const r = rank(plan.puzzle, plan.method, now)
    return r > rank(plan.puzzle, plan.method, before) && r >= rank(plan.puzzle, plan.method, goal) ? 'other' : ''
  }
  function userTurn(m: string) {
    if (won || busy) return
    view.turn(m, 200, () => { ids = applyMove(p, ids, m); mine.push(m); hint = ''; paint(); won = check(); render() })
    if (won) view.onTurn = null
  }
  const tryCaption = () => won ? L('You did it!', 'Geschafft!') : mine.length ? L(`Your turns: ${mine.slice(-10).map(pretty).join(' ')}`, `Deine Züge: ${mine.slice(-10).map(pretty).join(' ')}`) : L('Drag a sticker to turn its layer', 'Zieh an einem Sticker, um zu drehen')
  function giveHint() {
    // Only useful while the learner is still on the shown path.
    const path = moves(); let k = -1
    for (let i = path.length; i >= 0; i--) if (colorsOf(applyAlg(p, starts[si], path.slice(0, i))).join() === colorsOf(ids).join()) { k = i; break }
    if (k < 0) hint = L(`That is a different path from mine. Undo ${mine.length === 1 ? 'your turn' : 'a few turns'} to get back, or keep exploring.`, `Das ist ein anderer Weg als meiner. Nimm ${mine.length === 1 ? 'deinen Zug' : 'ein paar Züge'} zurück, oder probier weiter.`)
    else { let n = 0; const part = step().parts.find(q => (n += q.moves.length) > k); hint = `${part?.label && !isRotation(path[k]) ? part.label + ': ' : ''}${lowerFirst(describe(path[k], p.isCube))} (${pretty(path[k])}).`; view.showArrow(path[k]); caption.textContent = '' }
    render(); if (k >= 0) view.showArrow(path[k])
  }
  function tryBox() {
    if (won) return h('div', { class: 'won' }, h('p', {}, h('b', {}, L('You did it! ', 'Geschafft! ')), won === 'same' ? L(`It took you ${mine.length} turn${mine.length === 1 ? '' : 's'}.`, `Du hast ${mine.length} ${mine.length === 1 ? 'Zug' : 'Züge'} gebraucht.`) : L('You found your own way there. I’ll continue from your position.', 'Du hast deinen eigenen Weg gefunden. Ich mache von deiner Stellung aus weiter.')),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', disabled: busy, onclick: async () => {
        if (won === 'same') return open(si + 1)
        busy = true; try { load(await host.replan(colorsOf(ids)), 0) } finally { busy = false }
      } }, L('Continue', 'Weiter'))))
    const used = [...new Set(moves().map(m => m.replace(/(2|')$/, '')))], base = p.isCube ? (p.n === 2 ? 'URF' : 'URFDLB').split('') : ['U', 'L', 'R', 'B', ...(step().stage === 'tips' ? 'ulrb' : '')]
    const keys = [...base, ...used.filter(m => !base.includes(m)), ...['y'].filter(m => !used.includes(m))]
    return h('div', { class: 'try' }, h('p', {}, L('Your turn. ', 'Du bist dran. '), p.isCube ? L('Turn the layers on the cube, or use the keys.', 'Dreh die Ebenen am Würfel oder nimm die Tasten.') : L('Turn the corners on the puzzle, or use the keys.', 'Dreh die Ecken am Puzzle oder nimm die Tasten.')),
      h('div', { class: 'keys' }, keys.flatMap(k => ['', "'"].map(q => h('button', { class: 'mv', title: describe(k + q, p.isCube), 'aria-label': describe(k + q, p.isCube), onclick: () => userTurn(k + q) }, pretty(k + q))))),
      hint && h('p', { class: 'hint' }, hint),
      h('div', { class: 'row' }, h('button', { class: 'btn', onclick: giveHint }, L('Give me a hint', 'Gib mir einen Tipp')), h('button', { class: 'btn', disabled: !mine.length, onclick: () => { const m = invertMove(mine.pop()!); hint = ''; view.turn(m, 200, () => { ids = applyMove(p, ids, m); paint(); render() }) } }, L('Undo', 'Rückgängig')),
        h('button', { class: 'btn quiet', onclick: () => open(si) }, L('Show me instead', 'Zeig es mir doch'))))
  }

  function finished() {
    const total = plan.steps.flatMap(stepMoves).filter(m => !/^[xyz]/.test(m)).length
    view.showArrow(null); bar.replaceChildren(); caption.textContent = isSolved(p, colorsOf(ids)) ? L('Solved!', 'Gelöst!') : ''
    const learned = method.stages.filter(s => s !== 'fast')
    panel.replaceChildren(header(), h('article', { class: 'step' }, h('p', { class: 'text' }, plan.steps.length ? L(`That took ${total} turns. ${plan.method === 'fast' ? 'Now try a teaching method to learn how to do it yourself.' : 'Speed comes later. What counts is that you can do it again.'}`, `Das waren ${total} Züge. ${plan.method === 'fast' ? 'Probier jetzt eine Lernmethode, um es selbst zu können.' : 'Tempo kommt später. Wichtig ist, dass du es noch einmal schaffst.'}`) : L('This puzzle was solved already.', 'Dieses Puzzle war schon gelöst.')),
      h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: host.again }, L('Practise with a new one', 'Mit einem neuen üben')), h('button', { class: 'btn', onclick: host.methods }, L('Same puzzle, other method', 'Gleiches Puzzle, andere Methode')), plan.steps.length > 0 && h('button', { class: 'btn quiet', onclick: () => open(0) }, L('Start over', 'Von vorne'))),
      learned.length > 1 && h('div', {}, h('h3', {}, L('Can you still say what each stage does?', 'Weißt du noch, was in jeder Etappe passiert?')), h('ol', { class: 'recap' }, learned.map(s => h('li', {}, h('details', {}, h('summary', {}, STAGES[s].title), h('p', { html: STAGES[s].goal }))))))))
  }

  window.addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || trying || document.querySelector('dialog[open]') || (e.target as Element).closest?.('select, input')) return
    if (e.key === 'ArrowRight') { e.preventDefault(); playing = false; forward() } else if (e.key === 'ArrowLeft') { e.preventDefault(); back() }
    else if (e.key === ' ' && !(e.target as Element).closest?.('button, summary')) { e.preventDefault(); if (si < plan.steps.length) play() }
  }, { signal: off.signal })
  load(plan, host.step ?? 0)
  return { el, stop: () => { playing = false; off.abort(); view.dispose() } }
}
