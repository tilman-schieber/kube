import '@fontsource-variable/rubik'
import './ui/style.css'
import { PUZZLES, applyAlg, getPuzzle, isRotation, parseAlg, scramble, type PuzzleId } from './core/puzzle'
import { L, LANG_KEY, lang } from './core/i18n'
import { validate } from './core/validate'
import { stepMoves, type Plan } from './solve/ctx'
import { METHODS, STAGES, getMethod } from './solve/methods'
import { h, svg } from './ui/dom'
import { lessonScreen } from './ui/lesson'
import { daisySvg, drawPuzzle } from './ui/pictures'
import { setupScreen, type Tab } from './ui/setup'
import { describe, pretty } from './ui/words'

const app = document.getElementById('app')!
interface Saved { colors: Partial<Record<PuzzleId, (string | null)[]>>; lesson?: { id: PuzzleId; method: string; start: string[]; step: number; steps: number } }
const KEY = 'kube-v1'
let saved: Saved = { colors: {} }
try { const s = JSON.parse(localStorage.getItem(KEY) ?? 'null'); if (s?.colors) saved = s } catch { /* storage unavailable: start fresh */ }
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(saved)) } catch { /* private mode */ } }

/* ---- planner ---- */
const worker = new Worker(new URL('./solve/worker.ts', import.meta.url), { type: 'module', name: lang })
let ticket = 0
const waiting = new Map<number, { ok: (p: Plan) => void; no: (e: Error) => void }>()
worker.onmessage = e => { const w = waiting.get(e.data.key); waiting.delete(e.data.key); if (e.data.plan) w?.ok(e.data.plan); else w?.no(new Error(e.data.error)) }
worker.onerror = e => { waiting.forEach(w => w.no(new Error(e.message))); waiting.clear() }
const planFor = (id: PuzzleId, method: string, start: string[]) => new Promise<Plan>((ok, no) => { waiting.set(++ticket, { ok, no }); worker.postMessage({ key: ticket, id, method, start }) })

/* ---- screens ---- */
/** The open screen, so that switching language can bring you back to it. */
type Place = { at: 'home' } | { at: 'setup'; id: PuzzleId } | { at: 'methods'; id: PuzzleId; start: string[] } | { at: 'lesson' }
const PLACE_KEY = 'kube-place'
let place: Place = { at: 'home' }
function switchLang() {
  const to = lang === 'de' ? 'en' : 'de'
  try { localStorage.setItem(LANG_KEY, to); sessionStorage.setItem(PLACE_KEY, JSON.stringify(place)) } catch { return }
  location.reload()
}
let stop = () => {}
function show(el: HTMLElement, crumbs: [string, () => void][] = [], end: () => void = () => {}) {
  stop(); stop = end
  app.replaceChildren(h('header', { class: 'top' }, h('button', { class: 'logo', onclick: home, 'aria-label': L('Kube, start page', 'Kube, Startseite') }, svg(daisySvg(8, 8, -1)), 'kube'),
    h('nav', {}, crumbs.map(([t, f]) => h('button', { class: 'btn quiet mini', onclick: f }, t)), h('button', { class: 'btn quiet mini', onclick: notation }, L('Reading turns', 'Züge lesen')),
    h('button', { class: 'btn mini', lang: lang === 'de' ? 'en' : 'de', 'aria-label': lang === 'de' ? 'Switch to English' : 'Auf Deutsch umschalten', onclick: switchLang }, lang === 'de' ? 'EN' : 'DE'))), el)
  scrollTo(0, 0)
}
const mixed: Record<PuzzleId, string> = { '2': "R U' F R2 U F'", '3': "R U2 F' L D B' R2 U", '4': "Rw U F' Rw2 Uw L D", '5': "Rw U F' Rw2 Uw L D 3Rw F", pyra: "R U' L B U R'" }

function home() {
  place = { at: 'home' }
  const P = saved.lesson
  show(h('main', { class: 'page home' },
    h('h1', {}, L('Which puzzle is in your hands?', 'Welches Puzzle hast du in der Hand?')),
    h('p', { class: 'lead' }, L('Show it to me, and I’ll teach you how to solve it: one small goal at a time, on your own puzzle, with the reason behind every recipe.', 'Zeig es mir, und ich bringe dir bei, es zu lösen: ein kleines Ziel nach dem anderen, an deinem eigenen Puzzle, mit dem Grund hinter jeder Zugfolge.')),
    P && h('button', { class: 'resume', onclick: () => void lesson(P.id, P.method, P.start, P.step) }, svg(drawPuzzle(P.id, P.start)), h('span', {}, h('b', {}, L(`Continue your ${getPuzzle(P.id).name}`, `Weiter mit deinem ${getPuzzle(P.id).name}`)), L(`${getMethod(P.id, P.method).name}, step ${Math.min(P.step + 1, P.steps)} of ${P.steps}`, `${getMethod(P.id, P.method).name}, Schritt ${Math.min(P.step + 1, P.steps)} von ${P.steps}`))),
    h('div', { class: 'puzzles' }, PUZZLES.map(id => { const p = getPuzzle(id); return h('button', { class: 'puzzle', onclick: () => setup(id) }, svg(drawPuzzle(id, applyAlg(p, p.solved as string[], mixed[id]))), h('span', {}, p.name)) }))))
}
function setup(id: PuzzleId, tab: Tab = 'paint') {
  place = { at: 'setup', id }
  const s = setupScreen(id, saved.colors[id] ?? null, tab, c => { saved.colors[id] = c; store() }, c => methods(id, c))
  show(s.el, [], s.stop)
}
function methods(id: PuzzleId, start: string[]) {
  place = { at: 'methods', id, start }
  const card = (m: (typeof METHODS)[PuzzleId][number]) => {
    const count = h('p', { class: 'count' }, L('Working out the turns…', 'Züge werden berechnet…'))
    planFor(id, m.id, start).then(pl => { const n = pl.steps.flatMap(stepMoves).filter(x => !isRotation(x)).length; count.textContent = L(`${n} turns in ${pl.steps.length} step${pl.steps.length === 1 ? '' : 's'}`, `${n} ${n === 1 ? 'Zug' : 'Züge'} in ${pl.steps.length} ${pl.steps.length === 1 ? 'Schritt' : 'Schritten'}`) }, () => { count.textContent = '' })
    return h('button', { class: 'method', onclick: () => void lesson(id, m.id, start, 0) }, h('span', { class: 'level' }, m.level), h('h2', {}, m.name), h('p', {}, m.blurb),
      m.stages.length > 1 && h('p', { class: 'fine' }, m.stages.map(s => STAGES[s].title).join(' → ')), count)
  }
  show(h('main', { class: 'page' }, h('h1', {}, L('How do you want to solve it?', 'Wie willst du ihn lösen?')), h('div', { class: 'methods' }, METHODS[id].map(card))), [[L('Edit colours', 'Farben ändern'), () => setup(id)]])
}
async function lesson(id: PuzzleId, method: string, start: string[], step: number) {
  if (validate(id, start).length) return setup(id)
  show(h('main', { class: 'page' }, h('p', { class: 'lead' }, L('Preparing your lesson…', 'Deine Lektion wird vorbereitet…'))))
  const mark = ticket + 1, here = place = { at: 'lesson' }
  let plan: Plan
  try { plan = await planFor(id, method, start) } catch (e) {
    console.error(e)
    return show(h('main', { class: 'page' }, h('h1', {}, L('I couldn’t work this one out', 'Den konnte ich nicht lösen')), h('p', { class: 'lead' }, L('Check the colours once more, or try a different method.', 'Prüf die Farben noch einmal oder versuch eine andere Methode.')), h('div', { class: 'row' }, h('button', { class: 'btn primary', onclick: () => setup(id) }, L('Check the colours', 'Farben prüfen')), h('button', { class: 'btn', onclick: () => methods(id, start) }, L('Other methods', 'Andere Methoden')))))
  }
  if (ticket !== mark || place !== here) return // moved on meanwhile
  const s = lessonScreen(plan, {
    step, notation, replan: st => planFor(id, method, st),
    saveStep: (pl, n) => { saved.lesson = n < pl.steps.length ? { id, method, start: pl.start, step: n, steps: pl.steps.length } : undefined; store() },
    again: () => { const p = getPuzzle(id), c = applyAlg(p, p.solved as string[], scramble(p)); saved.colors[id] = c; store(); void lesson(id, method, c, 0) },
    methods: () => methods(id, start),
  })
  show(s.el, [[L('Methods', 'Methoden'), () => methods(id, start)]], s.stop)
}

/* ---- how to read turns ---- */
function notation() {
  const row = (m: string, cube = true) => h('tr', {}, h('th', {}, h('span', { class: 'mv' }, pretty(m))), h('td', {}, describe(m, cube)))
  const table = (ms: string, cube = true) => h('table', {}, parseAlg(ms).map(m => row(m, cube)))
  const d = h('dialog', { class: 'notation', onclick: (e: Event) => { if (e.target === d) d.close() }, onclose: () => d.remove() },
    h('div', {}, h('header', {}, h('h2', {}, L('Reading turns', 'Züge lesen')), h('button', { class: 'btn', onclick: () => d.close() }, L('Close', 'Schließen'))),
      h('p', { html: L('A letter names a side: <b>R</b>ight, <b>L</b>eft, <b>U</b>p, <b>D</b>own, <b>F</b>ront, <b>B</b>ack. Turn it a quarter <b>clockwise, as if you were looking straight at that side</b>. A dash (′) means the other way round, a 2 means half a turn.', 'Ein Buchstabe steht für eine Seite (aus dem Englischen): <b>R</b>echts (right), <b>L</b>inks (left), <b>U</b> oben (up), <b>D</b> unten (down), <b>F</b> vorne (front), <b>B</b> hinten (back). Dreh sie um ein Viertel <b>im Uhrzeigersinn, als würdest du direkt auf diese Seite schauen</b>. Ein Strich (′) heißt andersherum, eine 2 heißt halbe Drehung.') }),
      table("R R' L L' U U' F F' D D' U2"),
      h('h3', {}, L('The whole cube', 'Der ganze Würfel')), h('p', {}, L('Small letters turn the entire cube in your hands; nothing gets mixed.', 'Kleine Buchstaben drehen den ganzen Würfel in deiner Hand; dabei wird nichts verdreht.')), table("y y' x z2"),
      h('h3', {}, L('Big cubes', 'Große Würfel')), h('p', { html: L('A <b>w</b> means wide: take two layers together. A number picks a single inner layer.', 'Ein <b>w</b> heißt breit (wide): Nimm zwei Ebenen zusammen. Eine Zahl wählt eine einzelne innere Ebene.') }), table("Rw Uw' 3Rw' 2R2"),
      h('h3', {}, 'Pyraminx'), h('p', {}, L('Capital letters turn a corner with two layers, small letters only its tip.', 'Große Buchstaben drehen eine Ecke mit zwei Ebenen, kleine nur ihre Spitze.')), table("U R' L u", false)))
  document.body.append(d); d.showModal()
}
document.documentElement.lang = lang
document.title = L('Kube: learn to solve your cube', 'Kube: Lern, deinen Würfel zu lösen')
let back: Place = { at: 'home' }
try { back = JSON.parse(sessionStorage.getItem(PLACE_KEY) ?? 'null') ?? back; sessionStorage.removeItem(PLACE_KEY) } catch { /* start page */ }
if (back.at === 'setup') setup(back.id)
else if (back.at === 'methods') methods(back.id, back.start)
else if (back.at === 'lesson' && saved.lesson) void lesson(saved.lesson.id, saved.lesson.method, saved.lesson.start, saved.lesson.step)
else home()
