import { L } from '../core/i18n'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { ConvexGeometry } from 'three/examples/jsm/geometries/ConvexGeometry.js'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { TIPS, NORMALS, add, cross, dot, getPuzzle, mul, parseTurn, type Puzzle, type PuzzleId, type V3 } from '../core/puzzle'
import { HEX, reducedMotion } from './dom'

const v = (a: V3) => new THREE.Vector3(...a)
const EMPTY = new THREE.Color('#39504c')
/** Turn markers: a colour that no sticker has. */
const MARK = '#e5189b'

export class View3D {
  el: HTMLElement
  onTurn: ((m: string) => void) | null = null
  /** On big cubes, dragging an inner layer takes the outer one along. */
  wide = false
  private p!: Puzzle
  private r: THREE.WebGLRenderer | null = null
  private scene = new THREE.Scene()
  private cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100)
  private orbit!: OrbitControls
  private root = new THREE.Group()
  private groups: THREE.Group[] = []
  private stickers: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>[] = []
  private arrow = new THREE.Group()
  private anim: { finish: () => void; tick: (t: number) => boolean } | null = null
  private raf = 0
  private off = new AbortController()
  private ro: ResizeObserver
  private home = new THREE.Vector3()
  private glide: { from: THREE.Vector3; to: THREE.Vector3; t0: number } | null = null

  constructor(el: HTMLElement, id: PuzzleId) {
    this.el = el
    try { this.r = new THREE.WebGLRenderer({ antialias: true, alpha: true }) } catch { el.append(L('This browser cannot show 3D graphics.', 'Dieser Browser kann keine 3D-Grafik anzeigen.')) }
    if (this.r) {
      this.r.setPixelRatio(Math.min(devicePixelRatio, 2)); el.append(this.r.domElement)
      this.r.domElement.setAttribute('aria-label', L('3D view of your puzzle. Drag to look around.', '3D-Ansicht deines Puzzles. Ziehen, um es von allen Seiten zu sehen.')); this.r.domElement.setAttribute('role', 'img')
      this.orbit = new OrbitControls(this.cam, this.r.domElement)
      this.orbit.enablePan = false; this.orbit.enableZoom = false; this.orbit.rotateSpeed = 0.9
      this.orbit.addEventListener('change', () => this.draw()); this.orbit.addEventListener('start', () => { this.glide = null })
      this.bindDrag(this.r.domElement)
    }
    this.scene.add(new THREE.HemisphereLight('#ffffff', '#9fb8b2', 2.1))
    const sun = new THREE.DirectionalLight('#ffffff', 1.7); sun.position.set(4, 9, 7); this.scene.add(sun, this.root, this.arrow)
    this.setPuzzle(id)
    this.ro = new ResizeObserver(() => this.resize()); this.ro.observe(el); this.resize()
  }
  dispose() { this.off.abort(); this.clearArrow(); cancelAnimationFrame(this.raf); this.ro.disconnect(); this.orbit?.dispose(); this.scene.traverse(o => { if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() } }); this.r?.dispose(); this.r?.domElement.remove() }

  setPuzzle(id: PuzzleId) {
    const p = this.p = getPuzzle(id); this.root.clear(); this.groups = []; this.stickers = []
    const plastic = () => new THREE.MeshStandardMaterial({ color: '#161d1c', roughness: 0.55 })
    for (const pc of p.pieces) {
      const g = new THREE.Group()
      if (p.isCube) { const b = new THREE.Mesh(new RoundedBoxGeometry(0.985, 0.985, 0.985, 3, 0.09), plastic()); b.position.set(...pc.center); g.add(b) }
      else {
        const c = pc.center, pts = pc.stickers.flatMap(i => p.stickers[i].poly).map(q => v(add(c, mul(add(q, mul(c, -1)), 0.985))))
        g.add(new THREE.Mesh(new ConvexGeometry(pts), plastic()))
      }
      for (const i of pc.stickers) {
        const s = p.stickers[i], n = p.faces[s.face].normal, m = new THREE.Mesh(tile(s.poly, s.pos, n, p.isCube ? 0.86 : 0.76, p.isCube ? 0.16 : 0.09), new THREE.MeshStandardMaterial({ roughness: 0.38 }))
        m.userData.i = i; this.stickers[i] = m; g.add(m)
      }
      this.groups.push(g); this.root.add(g)
    }
    const core = new THREE.Mesh(new THREE.SphereGeometry(p.isCube ? Math.max(0.3, p.n / 2 - 0.55) : 0.93, 24, 16), plastic()); this.root.add(core)
    this.root.position.y = p.isCube ? 0 : -0.75
    const dir = p.isCube ? new THREE.Vector3(0.62, 0.62, 0.9) : new THREE.Vector3(0.72, 0.34, 0.72)
    this.home = dir.normalize().multiplyScalar((p.isCube ? p.n * 0.93 : 2.9) * 4.35)
    this.cam.position.copy(this.home); this.orbit?.target.set(0, 0, 0); this.orbit?.update()
  }
  private resize() {
    const w = this.el.clientWidth, hh = this.el.clientHeight; if (!this.r || !w || !hh) return
    this.cam.aspect = w / hh; this.cam.fov = w < hh ? 2 * Math.atan(Math.tan(Math.PI / 12) * hh / w) * 180 / Math.PI : 30
    this.cam.updateProjectionMatrix(); this.r.setSize(w, hh, false); this.draw()
  }
  /** Colours by position; `focus` (positions) dims everything else. */
  paint(colors: (string | null)[], focus?: Set<number> | null) {
    this.stickers.forEach((m, i) => {
      const c = colors[i], mat = m.material
      if (c) mat.color.set(HEX[c]); else mat.color.copy(EMPTY)
      if (c === 'W') mat.color.set('#ffffff')
      const dim = !!focus?.size && !focus.has(i)
      if (dim) mat.color.lerp(new THREE.Color('#1b2927'), 0.68)
      mat.emissive.copy(mat.color).multiplyScalar(dim ? 0 : 0.13)
    })
    this.draw()
  }
  finish() { this.anim?.finish() }
  /** Animates one move; colours must be repainted by the caller in `done`. */
  turn(m: string, ms: number, done: () => void) {
    this.finish(); this.showArrow(null)
    const t = parseTurn(this.p, m), axis = v(t.axis), moving = this.groups.filter((_, k) => this.p.pieces[k].stickers.some(i => t.has(this.p.stickers[i].pos)))
    const reset = () => { moving.forEach(g => g.quaternion.identity()); this.anim = null; done() }
    if (ms <= 0 || !this.r) return reset()
    const t0 = performance.now(), dur = (Math.abs(t.angle) > 3 ? 1.5 : 1) * (reducedMotion() ? Math.min(ms, 160) : ms)
    this.anim = {
      finish: reset,
      tick: now => {
        const k = Math.min(1, (now - t0) / dur), e = k < 0.5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2
        moving.forEach(g => g.quaternion.setFromAxisAngle(axis, t.angle * e))
        if (k >= 1) { reset(); return false }
        return true
      },
    }
    this.draw()
  }
  /**
   * Shows the next turn: a frame around the block that moves, one curved arrow per moving layer,
   * and for half turns a longer sweep, a double head and a "2×" badge.
   */
  showArrow(m: string | null) {
    this.clearArrow()
    if (m) {
      const p = this.p, t = parseTurn(p, m), whole = /^[xyz]/.test(m), n = p.n, half = Math.abs(t.angle) > 3
      const a = v(t.axis), cam = this.home.clone().normalize(), u = cam.sub(a.clone().multiplyScalar(cam.dot(a))).normalize(), w = a.clone().cross(u)
      const rad = p.isCube ? n * 0.735 + (whole ? 0.25 : 0) : whole ? 3 : t.mid > 2 ? 1.25 : 2.35
      // Cube layers that move, as offsets along the axis.
      const layers = p.isCube ? Array.from({ length: n }, (_, k) => k + 0.5 - n / 2).filter(d => t.has(mul(t.axis, d))) : []
      const mids = !p.isCube ? [whole ? -0.4 : t.mid - 0.25] : whole ? [t.mid] : layers
      const span = half ? 1.85 : 1.15, s = Math.sign(t.angle), size = p.isCube ? 0.016 * n + 0.012 : 0.045
      const at = (q: number, mid: number, r = rad) => u.clone().multiplyScalar(Math.cos(q) * r).add(w.clone().multiplyScalar(Math.sin(q) * r)).add(a.clone().multiplyScalar(mid))
      for (const mid of mids) {
        const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => at(s * (-span / 2 + span * i / 23), mid)))
        this.outlined(new THREE.TubeGeometry(curve, 40, size, 10), new THREE.TubeGeometry(curve, 40, size * 1.6, 10))
        const head = (q: number) => {
          const dir = at(s * (q + 0.025), mid).sub(at(s * (q - 0.025), mid)).normalize()
          const [core, rim] = this.outlined(new THREE.ConeGeometry(size * 3, size * 6, 20), new THREE.ConeGeometry(size * 3.6, size * 7.2, 20))
          for (const c of [core, rim]) { c.position.copy(at(s * q, mid)); c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir) }
        }
        head(span / 2 + size * 2 / rad)
        if (half) head(span / 2 - size * 6.5 / rad)
      }
      if (!whole) this.frameBlock(t.axis, layers, t.mid)
      if (half) {
        const badge = label('2×'), mid = mids.reduce((x, y) => x + y, 0) / mids.length
        badge.position.copy(at(0, mid, rad * 1.12)); badge.scale.setScalar(p.isCube ? 0.2 * n + 0.35 : 0.9); this.arrow.add(badge)
      }
      this.arrow.position.copy(this.root.position)
    }
    this.draw()
  }
  /** A marker mesh with a white rim, so it stands out against stickers of any colour. */
  private outlined(core: THREE.BufferGeometry, rim: THREE.BufferGeometry) {
    const meshes = [new THREE.Mesh(core, new THREE.MeshBasicMaterial({ color: MARK })), new THREE.Mesh(rim, new THREE.MeshBasicMaterial({ color: '#ffffff', side: THREE.BackSide }))] as const
    this.arrow.add(...meshes)
    return meshes
  }
  /** Lines along the cuts that border the turning block. */
  private frameBlock(axis: V3, layers: number[], mid: number) {
    const p = this.p, loops: THREE.Vector3[][] = []
    if (p.isCube) {
      const h = p.n / 2 + 0.012, A = v(axis), B = new THREE.Vector3(A.y, A.z, A.x), C = A.clone().cross(B)
      for (const d of [Math.min(...layers) - 0.5, Math.max(...layers) + 0.5]) {
        const e = Math.abs(d) > p.n / 2 - 0.1 ? Math.sign(d) * h : d
        loops.push([[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([x, y]) => A.clone().multiplyScalar(e).addScaledVector(B, x * h).addScaledVector(C, y * h)))
      }
    } else {
      // Cross-section of the tetrahedron where the corner (or tip) comes off.
      const depth = mid > 2 ? 1.8 : 0.6, apex = v(axis).multiplyScalar(3)
      loops.push(Object.values(TIPS).filter(c => dot(c, axis) < 0.9).map(c => apex.clone().lerp(v(c).multiplyScalar(3), (3 - depth) / 4).multiplyScalar(1.012)))
    }
    for (const q of loops) {
      const path = new THREE.CurvePath<THREE.Vector3>()
      q.forEach((c, i) => path.add(new THREE.LineCurve3(c, q[(i + 1) % q.length])))
      this.arrow.add(new THREE.Mesh(new THREE.TubeGeometry(path, q.length * 48, p.isCube ? 0.012 * p.n + 0.008 : 0.035, 8), new THREE.MeshBasicMaterial({ color: MARK })))
    }
  }
  private clearArrow() {
    this.arrow.traverse(o => {
      if (o instanceof THREE.Mesh) { o.geometry.dispose(); (o.material as THREE.Material).dispose() }
      else if (o instanceof THREE.Sprite) { o.material.map?.dispose(); o.material.dispose() }
    })
    this.arrow.clear()
  }
  /** Look from the opposite corner while held. */
  peek(on: boolean) { this.glide = { from: this.cam.position.clone(), to: on ? new THREE.Vector3(-this.home.x, this.p.isCube ? -this.home.y : this.home.y, -this.home.z) : this.home.clone(), t0: performance.now() }; this.draw() }
  resetView() { this.peek(false) }

  private draw() { if (!this.raf) this.raf = requestAnimationFrame(t => this.frame(t)) }
  private frame(now: number) {
    this.raf = 0; if (!this.r) return
    let again = this.anim?.tick(now) ?? false
    if (this.glide) {
      const k = Math.min(1, (now - this.glide.t0) / (reducedMotion() ? 1 : 420)), e = 1 - (1 - k) ** 3
      const a = new THREE.Spherical().setFromVector3(this.glide.from), b = new THREE.Spherical().setFromVector3(this.glide.to)
      let dth = b.theta - a.theta; dth -= Math.round(dth / (2 * Math.PI)) * 2 * Math.PI
      this.cam.position.setFromSpherical(new THREE.Spherical(b.radius, a.phi + (b.phi - a.phi) * e, a.theta + dth * e)); this.cam.lookAt(0, 0, 0)
      if (k >= 1) { this.glide = null; this.orbit.update() } else again = true
    }
    this.r.render(this.scene, this.cam)
    if (again || this.anim) this.draw()
  }

  /** Dragging a sticker turns its layer when `onTurn` is set. */
  private bindDrag(el: HTMLElement) {
    let start: { x: number; y: number; i: number } | null = null
    const ray = new THREE.Raycaster(), signal = this.off.signal
    el.addEventListener('pointerdown', e => {
      if (!this.onTurn) return
      const b = el.getBoundingClientRect(); ray.setFromCamera(new THREE.Vector2((e.clientX - b.left) / b.width * 2 - 1, 1 - (e.clientY - b.top) / b.height * 2), this.cam)
      const hit = ray.intersectObjects(this.stickers)[0]
      if (hit) { start = { x: e.clientX, y: e.clientY, i: hit.object.userData.i }; this.orbit.enabled = false }
    }, true)
    window.addEventListener('pointermove', (e: PointerEvent) => {
      if (!start || !this.onTurn) return
      const dx = e.clientX - start.x, dy = e.clientY - start.y; if (Math.hypot(dx, dy) < 16) return
      const m = this.moveFor(start.i, dx, dy); start = null; if (m) this.onTurn(m)
    }, { signal })
    const end = () => { start = null; if (this.orbit) this.orbit.enabled = true }
    window.addEventListener('pointerup', end, { signal }); window.addEventListener('pointercancel', end, { signal })
  }
  private moveFor(i: number, dx: number, dy: number): string | null {
    const p = this.p, s = p.stickers[i], n = p.faces[s.face].normal; let best: string | null = null, score = 0.4
    const drag = new THREE.Vector2(dx, -dy).normalize(), scr = (q: V3) => v(q).add(this.root.position).project(this.cam)
    const cands: [V3, string][] = []
    if (p.isCube) for (const f of 'URF') {
      const a = NORMALS[f]; if (Math.abs(dot(a, n)) > 0.9) continue
      const d = Math.round(p.n / 2 - 0.5 - dot(s.pos, a)), opp = ({ U: 'D', R: 'L', F: 'B' } as Record<string, string>)[f], near = d < p.n / 2, k = near ? d : p.n - 1 - d
      if (p.n % 2 && d === (p.n - 1) / 2) cands.push([mul(a, f === 'F' ? 1 : -1), ({ U: 'E', R: 'M', F: 'S' } as Record<string, string>)[f]])
      else cands.push([near ? a : mul(a, -1), k ? (this.wide && k === 1 ? `${near ? f : opp}w` : `${k + 1}${near ? f : opp}`) : near ? f : opp])
    } else for (const [t, a] of Object.entries(TIPS)) { const d = dot(s.pos, a) / 3; if (d > 0.2) cands.push([a, d > 0.6 ? t.toLowerCase() : t]) }
    for (const [a, name] of cands) {
      const tan = cross(a, s.pos), A = scr(s.pos), B = scr(add(s.pos, mul(tan, 0.1 / Math.hypot(...tan)))), d = new THREE.Vector2((B.x - A.x) * this.cam.aspect, B.y - A.y).normalize().dot(drag)
      if (Math.abs(d) > score) { score = Math.abs(d); best = d > 0 ? name + "'" : name } // right-handed about the axis = counter-clockwise
    }
    return best
  }
}

/** Round badge that always faces the viewer and is never hidden by the puzzle. */
function label(text: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.beginPath(); g.arc(64, 64, 58, 0, 2 * Math.PI); g.fillStyle = MARK; g.fill(); g.lineWidth = 8; g.strokeStyle = '#ffffff'; g.stroke()
  g.fillStyle = '#ffffff'; g.font = "700 64px 'Rubik Variable', system-ui, sans-serif"; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 64, 68)
  const map = new THREE.CanvasTexture(c); map.colorSpace = THREE.SRGBColorSpace
  return new THREE.Sprite(new THREE.SpriteMaterial({ map, depthTest: false }))
}

/** Rounded sticker lying just above the face. */
function tile(poly: V3[], c: V3, n: V3, scale: number, radius: number) {
  const N = v(n), X = v(poly[1]).sub(v(poly[0])).normalize(), Y = N.clone().cross(X), C = v(c)
  const q = poly.map(a => v(a).sub(C).multiplyScalar(scale)).map(a => new THREE.Vector2(a.dot(X), a.dot(Y))), sh = new THREE.Shape(), k = q.length
  q.forEach((b, i) => {
    const a = q[(i + k - 1) % k], d = q[(i + 1) % k], cut = k === 3 ? radius * 1.7 : radius
    const p1 = b.clone().add(a.clone().sub(b).setLength(cut)), p2 = b.clone().add(d.clone().sub(b).setLength(cut))
    if (i) sh.lineTo(p1.x, p1.y); else sh.moveTo(p1.x, p1.y)
    sh.quadraticCurveTo(b.x, b.y, p2.x, p2.y)
  })
  sh.closePath()
  const g = new THREE.ShapeGeometry(sh, 6)
  g.applyMatrix4(new THREE.Matrix4().makeBasis(X, Y, N).setPosition(C.clone().add(N.clone().multiplyScalar(0.006))))
  g.computeVertexNormals()
  const nr = g.attributes.normal as THREE.BufferAttribute; for (let i = 0; i < nr.count; i++) nr.setXYZ(i, ...n)
  return g
}
