import { add, cross, dot, getPuzzle, mul, type PuzzleId, type V3 } from '../core/puzzle'
import { HEX } from './dom'

/** Small three-dimensional drawing of a puzzle as SVG. */
export function drawPuzzle(id: PuzzleId, colors: string[]): string {
  const p = getPuzzle(id), view: V3 = p.isCube ? [0.62, 0.6, 0.86] : [0.74, 0.3, 0.7], len = Math.hypot(...view), d = mul(view, 1 / len)
  const right = (() => { const r = cross([0, 1, 0], d); return mul(r, 1 / Math.hypot(...r)) })(), up = cross(d, right)
  const at = (v: V3) => [dot(v, right), -dot(v, up)]
  const vis = p.stickers.map((s, i) => ({ s, i })).filter(({ s }) => dot(p.faces[s.face].normal, d) > 0.02)
  const pts = vis.flatMap(({ s }) => s.poly.map(at)), xs = pts.map(q => q[0]), ys = pts.map(q => q[1])
  const x0 = Math.min(...xs), y0 = Math.min(...ys), w = Math.max(...xs) - x0, hh = Math.max(...ys) - y0, m = w * 0.04
  const path = (poly: V3[], c: V3, k: number) => poly.map(v => at(add(c, mul(add(v, mul(c, -1)), k)))).map(q => q.map(n => n.toFixed(2)).join()).join(' ')
  const body = vis.map(({ s }) => `<polygon points="${path(s.poly, s.pos, 1.04)}" fill="#17201f"/>`).join('')
  const st = vis.map(({ s, i }) => `<polygon points="${path(s.poly, s.pos, 0.78)}" fill="${HEX[colors[i]]}" stroke="${HEX[colors[i]]}" stroke-width="${0.08}" stroke-linejoin="round"${colors[i] === '.' ? ' opacity=".55"' : ''}/>`).join('')
  return `<svg viewBox="${x0 - m} ${y0 - m} ${w + 2 * m} ${hh + 2 * m}" role="img">${body}${st}</svg>`
}

/** A daisy with one petal per stage; finished petals are white, the current one is outlined. */
export function daisySvg(total: number, done: number, current: number): string {
  const n = Math.max(total, 3), petals = Array.from({ length: n }, (_, i) => {
    const a = 360 / n * i, state = i >= total ? 'off' : i < done ? 'done' : i === current ? 'now' : 'todo'
    const w = Math.min(15, 78 / n + 3)
    return `<g transform="rotate(${a})" class="petal ${state}"${i < total ? ` data-stage="${i}"` : ''}><rect x="${-w / 2}" y="-46" width="${w}" height="31" rx="${w * 0.42}"/></g>`
  }).join('')
  return `<svg viewBox="-50 -50 100 100">${petals}<rect class="heart" x="-12.5" y="-12.5" width="25" height="25" rx="7"/></svg>`
}
