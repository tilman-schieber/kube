import { lang } from '../core/i18n'
import { parseAlg } from '../core/puzzle'
/** A move in everyday words, from the viewer's side. */
export function describe(m: string, cube: boolean): string {
  if (lang === 'de') return describeDe(m, cube)
  const prime = m.endsWith("'"), two = m.endsWith('2') && m.length > 1, k = m.replace(/(2|')$/, '')
  if (!cube) {
    if (k === 'y') return `Turn the whole puzzle ${prime ? 'to the right' : 'to the left'}`
    const tip = k === k.toLowerCase(), where = ({ U: 'top', L: 'left', R: 'right', B: 'back' } as Record<string, string>)[k.toUpperCase()]
    const dir = ({ U: ['to the left', 'to the right'], L: ['down at the front', 'up at the front'], R: ['up at the front', 'down at the front'], B: ['clockwise, seen from behind', 'counter-clockwise, seen from behind'] } as Record<string, string[]>)[k.toUpperCase()][prime ? 1 : 0]
    return `${tip ? `Only the ${where} tip` : `${where[0].toUpperCase() + where.slice(1)} corner`} ${dir}`
  }
  const r = (a: string, b: string) => prime ? b : a, tw = two ? ', twice' : ''
  const whole: Record<string, string> = { y: r('to the left', 'to the right'), x: r('back, front side goes up', 'towards you, front side goes down'), z: r('over to the right', 'over to the left') }
  if (whole[k]) return `Turn the whole cube ${two ? { y: 'around to its back side', x: 'upside down, tipping it backwards', z: 'upside down, tipping it sideways' }[k] : whole[k]}`
  const f = k.replace(/[^URFDLBMES]/g, ''), num = /^\d/.exec(k)?.[0], wide = k.endsWith('w')
  const dir: Record<string, string> = {
    U: r('to the left', 'to the right'), D: r('to the right', 'to the left'), R: r('up', 'down'), L: r('down', 'up'), F: r('clockwise', 'counter-clockwise'),
    B: r('counter-clockwise', 'clockwise') + ' as you see it from the front', M: r('down', 'up'), E: r('to the right', 'to the left'), S: r('clockwise', 'counter-clockwise'),
  }
  const name: Record<string, string> = { U: 'top', D: 'bottom', R: 'right', L: 'left', F: 'front', B: 'back', M: 'middle column', E: 'middle row', S: 'middle slice' }
  const what = wide ? `${num === '3' ? 'Three' : 'Two'} ${name[f]} layers` : num ? `Only the ${num === '2' ? 'second' : 'third'} layer from the ${name[f]}` : 'MES'.includes(f) ? `The ${name[f]}` : `${name[f][0].toUpperCase() + name[f].slice(1)} side`
  return `${what} ${two && f !== 'F' && f !== 'B' && f !== 'S' ? 'half a turn' : two ? 'half a turn' : dir[f]}${two ? '' : tw}`
}
export const pretty = (m: string) => m.replace("'", '′')
export const prettyAlg = (a: string) => parseAlg(a).map(pretty).join(' ')
/** For use inside a sentence; German nouns keep their capital. */
export const lowerFirst = (s: string) => lang === 'de' ? s : s[0].toLowerCase() + s.slice(1)

function describeDe(m: string, cube: boolean): string {
  const prime = m.endsWith("'"), two = m.endsWith('2') && m.length > 1, k = m.replace(/(2|')$/, ''), r = (a: string, b: string) => prime ? b : a
  const cw = r('im Uhrzeigersinn', 'gegen den Uhrzeigersinn')
  if (!cube) {
    if (k === 'y') return `Den ganzen Pyraminx ${r('nach links', 'nach rechts')} drehen`
    const v = k.toUpperCase(), where = ({ U: 'obere', L: 'linke', R: 'rechte', B: 'hintere' } as Record<string, string>)[v]
    const dir = ({ U: r('nach links', 'nach rechts'), L: r('vorne nach unten', 'vorne nach oben'), R: r('vorne nach oben', 'vorne nach unten'), B: `${cw}, von hinten gesehen` } as Record<string, string>)[v]
    return `${k === v ? `${where[0].toUpperCase() + where.slice(1)} Ecke` : `Nur die ${where} Spitze`} ${dir}`
  }
  const half: Record<string, string> = { y: 'umdrehen, sodass die Rückseite vorne ist', x: 'nach hinten auf den Kopf stellen', z: 'seitlich auf den Kopf stellen' }
  const whole: Record<string, string> = { y: r('nach links drehen', 'nach rechts drehen'), x: r('nach hinten kippen, die Vorderseite geht hoch', 'zu dir kippen, die Vorderseite geht runter'), z: r('nach rechts kippen', 'nach links kippen') }
  if (whole[k]) return `Den ganzen Würfel ${two ? half[k] : whole[k]}`
  const f = k.replace(/[^URFDLBMES]/g, ''), num = /^\d/.exec(k)?.[0], wide = k.endsWith('w')
  const dir: Record<string, string> = {
    U: r('nach links', 'nach rechts'), D: r('nach rechts', 'nach links'), R: r('nach oben', 'nach unten'), L: r('nach unten', 'nach oben'), F: cw,
    B: r('gegen den Uhrzeigersinn', 'im Uhrzeigersinn') + ', von vorne gesehen', M: r('nach unten', 'nach oben'), E: r('nach rechts', 'nach links'), S: cw,
  }
  const adj: Record<string, string> = { U: 'obere', D: 'untere', R: 'rechte', L: 'linke', F: 'vordere', B: 'hintere' }
  const side: Record<string, string> = { U: 'Oberseite', D: 'Unterseite', R: 'Rechte Seite', L: 'Linke Seite', F: 'Vorderseite', B: 'Rückseite', M: 'Mittlere Spalte', E: 'Mittlere Reihe', S: 'Mittlere Scheibe' }
  const from: Record<string, string> = { U: 'oben', D: 'unten', R: 'rechts', L: 'links', F: 'vorne', B: 'hinten' }
  const what = wide ? `${num === '3' ? 'Drei' : 'Zwei'} ${adj[f]} Ebenen` : num ? `Nur die ${num === '2' ? 'zweite' : 'dritte'} Ebene von ${from[f]}` : side[f]
  return `${what} ${two ? 'um eine halbe Drehung' : dir[f]}`
}
