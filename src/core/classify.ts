/** Turns sampled camera colours into sticker colours, using the fact that every colour appears equally often. */
import type { Puzzle } from './puzzle'
export type RGB = [number, number, number]
const REF: Record<string, RGB> = { W: [225, 225, 220], Y: [225, 205, 40], G: [20, 150, 75], B: [20, 75, 170], R: [185, 25, 40], O: [240, 105, 30] }

export function lab([r, g, b]: RGB): RGB {
  const f = (v: number) => { v /= 255; return v > 0.04045 ? ((v + 0.055) / 1.055) ** 2.4 : v / 12.92 }
  const [R, G, B] = [f(r), f(g), f(b)], h = (t: number) => t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116
  const x = h((0.4124 * R + 0.3576 * G + 0.1805 * B) / 0.95047), y = h(0.2126 * R + 0.7152 * G + 0.0722 * B), z = h((0.0193 * R + 0.1192 * G + 0.9505 * B) / 1.08883)
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)]
}
// Brightness varies with the light, hue much less.
const dist = (a: RGB, b: RGB) => Math.hypot((a[0] - b[0]) * 0.45, a[1] - b[1], a[2] - b[2])

function assign(pts: RGB[], seeds: RGB[], cap: number): number[] {
  const pairs = pts.flatMap((p, i) => seeds.map((s, k) => ({ i, k, d: dist(p, s) }))).sort((a, b) => a.d - b.d)
  const out = new Array<number>(pts.length).fill(-1), left = seeds.map(() => cap)
  for (const { i, k } of pairs) if (out[i] < 0 && left[k]) { out[i] = k; left[k]-- }
  for (let pass = 0, moved = true; moved && pass < 20; pass++) {
    moved = false
    for (let i = 0; i < pts.length; i++) for (let j = 0; j < i; j++) {
      const a = out[i], b = out[j]
      if (a !== b && dist(pts[i], seeds[b]) + dist(pts[j], seeds[a]) < dist(pts[i], seeds[a]) + dist(pts[j], seeds[b]) - 1e-6) { out[i] = b; out[j] = a; moved = true }
    }
  }
  return out
}
function* permute(a: number[]): Generator<number[]> { if (!a.length) yield []; for (let i = 0; i < a.length; i++) for (const r of permute([...a.slice(0, i), ...a.slice(i + 1)])) yield [a[i], ...r] }

export function classify(p: Puzzle, rgb: RGB[]): { colors: string[]; unsure: number[] } {
  const pts = rgb.map(lab), refs = p.colors.map(c => lab(REF[c])), per = pts.length / refs.length, n = p.n
  let seeds = refs
  if (p.isCube && n % 2) { // fixed middles: one real sample of every colour
    const mids = p.faces.map((_, f) => pts[f * n * n + (n * n - 1) / 2]); let best = Infinity
    for (const o of permute(mids.map((_, i) => i))) { const d = o.reduce((s, m, k) => s + dist(mids[m], refs[k]), 0); if (d < best) { best = d; seeds = o.map(m => mids[m]) } }
  }
  let out: number[] = []
  for (let it = 0; it < 12; it++) {
    const next = assign(pts, seeds, per)
    if (next.join() === out.join()) break
    out = next
    seeds = seeds.map((_, k) => { const g = pts.filter((_, i) => out[i] === k); return [0, 1, 2].map(a => g.map(x => x[a]).sort((x, y) => x - y)[g.length >> 1]) as RGB })
  }
  // The clusters are reliable; name them by the best overall match with the reference colours.
  let names = seeds.map((_, k) => k), best = Infinity
  for (const o of permute(names)) { const d = o.reduce((s, r, k) => s + dist(seeds[k], refs[r]), 0); if (d < best) { best = d; names = o } }
  const unsure = pts.flatMap((x, i) => { const own = dist(x, seeds[out[i]]), alt = Math.min(...seeds.filter((_, k) => k !== out[i]).map(s => dist(x, s))); return own > alt * 0.75 ? [i] : [] })
  return { colors: out.map(k => p.colors[names[k]]), unsure }
}
