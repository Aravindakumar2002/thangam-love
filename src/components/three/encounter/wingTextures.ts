import * as THREE from 'three'
import { mulberry32 } from '../materialUtils'

/**
 * Procedurally painted butterfly wings (original artwork, generated at runtime).
 * Each wing gets:
 *  - a colour texture (RGBA, alpha = wing outline)
 *  - a data texture: R = iridescent scale zone, G = veins, B = luminous spots
 *  - a list of surface sample points (uv) used to emit particles from the wings.
 * UV layout: u = 0 at the wing root -> 1 at the tip; v = 1 at the leading (front) edge.
 */
export interface WingTextureSet {
  color: THREE.CanvasTexture
  data: THREE.CanvasTexture
  samples: Float32Array // (u, v) pairs inside the wing
}

type Pt = [number, number]
type Outline = (ctx: CanvasRenderingContext2D, W: number, H: number) => void

// Canvas helpers in normalised wing coordinates (v up).
const P = (W: number, H: number, [u, v]: Pt): Pt => [u * W, (1 - v) * H]

const FORE: Outline = (c, W, H) => {
  const p = (x: number, y: number) => P(W, H, [x, y])
  c.beginPath()
  c.moveTo(...p(0.03, 0.6))
  c.bezierCurveTo(...p(0.25, 0.86), ...p(0.62, 0.97), ...p(0.97, 0.9)) // costal (leading) edge to apex
  c.bezierCurveTo(...p(1.0, 0.72), ...p(0.93, 0.42), ...p(0.8, 0.2)) // outer margin
  // gently scalloped tornus
  c.quadraticCurveTo(...p(0.74, 0.16), ...p(0.7, 0.19))
  c.quadraticCurveTo(...p(0.64, 0.13), ...p(0.58, 0.16))
  c.bezierCurveTo(...p(0.4, 0.2), ...p(0.16, 0.32), ...p(0.04, 0.44)) // inner margin
  c.closePath()
}

const HIND: Outline = (c, W, H) => {
  const p = (x: number, y: number) => P(W, H, [x, y])
  c.beginPath()
  c.moveTo(...p(0.03, 0.86))
  c.bezierCurveTo(...p(0.3, 0.98), ...p(0.66, 0.98), ...p(0.86, 0.8)) // costal margin
  // scalloped outer margin
  const scallops: Pt[] = [[0.93, 0.62], [0.92, 0.46], [0.86, 0.32], [0.76, 0.2], [0.64, 0.12]]
  let prev: Pt = [0.86, 0.8]
  for (const s of scallops) {
    const mid: Pt = [(prev[0] + s[0]) / 2 + 0.035, (prev[1] + s[1]) / 2 - 0.01]
    c.quadraticCurveTo(...p(mid[0], mid[1]), ...p(s[0], s[1]))
    prev = s
  }
  // slender tail
  c.bezierCurveTo(...p(0.6, 0.06), ...p(0.58, -0.02), ...p(0.52, 0.0))
  c.bezierCurveTo(...p(0.5, 0.06), ...p(0.5, 0.1), ...p(0.46, 0.14))
  c.bezierCurveTo(...p(0.3, 0.24), ...p(0.12, 0.42), ...p(0.04, 0.56)) // inner margin
  c.closePath()
}

function veins(c: CanvasRenderingContext2D, W: number, H: number, root: Pt, ends: Pt[], width: number) {
  const r = P(W, H, root)
  for (const e of ends) {
    const t = P(W, H, e)
    const mid = P(W, H, [root[0] + (e[0] - root[0]) * 0.45, root[1] + (e[1] - root[1]) * 0.55 + 0.03])
    c.lineWidth = width
    c.beginPath()
    c.moveTo(...r)
    c.quadraticCurveTo(...mid, ...t)
    c.stroke()
  }
}

function paintWing(kind: 'fore' | 'hind', W: number, H: number, seed: number): WingTextureSet {
  const outline = kind === 'fore' ? FORE : HIND
  const rnd = mulberry32(seed)
  const root: Pt = kind === 'fore' ? [0.03, 0.52] : [0.03, 0.72]

  const mk = () => {
    const cv = document.createElement('canvas')
    cv.width = W
    cv.height = H
    return [cv, cv.getContext('2d', { willReadFrequently: true })!] as const
  }

  // ---------- colour ----------
  const [colorCv, c] = mk()
  outline(c, W, H)
  c.save()
  c.clip()
  const [rx, ry] = P(W, H, root)
  const R = Math.hypot(W, H)
  // Deep indigo root -> electric blue-violet -> orchid -> magenta-pink toward the margin.
  const g = c.createRadialGradient(rx, ry, 0, rx, ry, R * 0.95)
  g.addColorStop(0, '#120526')
  g.addColorStop(0.12, '#2a1166')
  g.addColorStop(0.32, '#4f46e8')
  g.addColorStop(0.5, '#8a4dff')
  g.addColorStop(0.66, '#d35cf0')
  g.addColorStop(0.8, '#ff7cc8')
  g.addColorStop(1, '#ffb0dc')
  c.fillStyle = g
  c.fillRect(0, 0, W, H)
  // Fine scale texture: thousands of tiny strokes give a velvety, scaled surface.
  for (let i = 0; i < W * H * 0.012; i++) {
    const x = rnd() * W
    const y = rnd() * H
    const l = 0.6 + rnd() * 1.4
    c.fillStyle = rnd() > 0.5 ? `rgba(255,255,255,${0.04 + rnd() * 0.06})` : `rgba(10,0,30,${0.05 + rnd() * 0.08})`
    c.fillRect(x, y, l * (W / 512), (W / 512) * 0.8)
  }
  // Dark velvet margin band.
  c.lineJoin = 'round'
  c.strokeStyle = 'rgba(14,4,30,0.92)'
  c.lineWidth = W * 0.07
  outline(c, W, H)
  c.stroke()
  c.strokeStyle = 'rgba(40,10,70,0.6)'
  c.lineWidth = W * 0.12
  outline(c, W, H)
  c.stroke()
  // Veins.
  const veinEnds: Pt[] = kind === 'fore'
    ? [[0.95, 0.9], [0.98, 0.76], [0.96, 0.6], [0.9, 0.44], [0.82, 0.28], [0.7, 0.19], [0.55, 0.17], [0.4, 0.22]]
    : [[0.8, 0.86], [0.9, 0.68], [0.9, 0.5], [0.84, 0.34], [0.72, 0.2], [0.56, 0.06], [0.42, 0.18], [0.25, 0.34]]
  c.strokeStyle = 'rgba(16,4,34,0.85)'
  c.lineCap = 'round'
  veins(c, W, H, root, veinEnds, W * 0.006)
  // Discal cell outline.
  c.lineWidth = W * 0.005
  c.beginPath()
  const dc = kind === 'fore' ? [[0.08, 0.55], [0.45, 0.72], [0.5, 0.48], [0.1, 0.48]] : [[0.08, 0.72], [0.4, 0.74], [0.42, 0.52], [0.1, 0.6]]
  dc.forEach(([u, v], i) => (i ? c.lineTo(...P(W, H, [u, v])) : c.moveTo(...P(W, H, [u, v]))))
  c.closePath()
  c.stroke()
  // Submarginal spots (cream / gold) following the outer margin.
  const spots: Pt[] = kind === 'fore'
    ? [[0.9, 0.82], [0.9, 0.68], [0.86, 0.55], [0.8, 0.42], [0.72, 0.3], [0.62, 0.24]]
    : [[0.8, 0.72], [0.83, 0.56], [0.78, 0.42], [0.69, 0.3]]
  spots.forEach(([u, v], i) => {
    const [x, y] = P(W, H, [u, v])
    const s = W * (0.016 + (i % 2) * 0.006)
    const sg = c.createRadialGradient(x, y, 0, x, y, s)
    sg.addColorStop(0, 'rgba(255,248,236,0.98)')
    sg.addColorStop(0.6, 'rgba(255,214,160,0.85)')
    sg.addColorStop(1, 'rgba(255,200,150,0)')
    c.fillStyle = sg
    c.beginPath()
    c.arc(x, y, s, 0, Math.PI * 2)
    c.fill()
  })
  // Eye-spot on the hindwing; apical flash on the forewing.
  if (kind === 'hind') {
    const [x, y] = P(W, H, [0.6, 0.3])
    const s = W * 0.075
    const rings: [number, string][] = [[1, '#1a0630'], [0.82, '#ffcf7a'], [0.62, '#e2457f'], [0.42, '#16052a'], [0.16, '#f6f0ff']]
    rings.forEach(([k, col]) => { c.fillStyle = col; c.beginPath(); c.arc(x, y, s * k, 0, Math.PI * 2); c.fill() })
  } else {
    const [x, y] = P(W, H, [0.8, 0.78])
    const fg = c.createRadialGradient(x, y, 0, x, y, W * 0.09)
    fg.addColorStop(0, 'rgba(255,240,255,0.55)')
    fg.addColorStop(1, 'rgba(255,200,255,0)')
    c.fillStyle = fg
    c.fillRect(0, 0, W, H)
  }
  // Velvet root hairs.
  const hg = c.createRadialGradient(rx, ry, 0, rx, ry, W * 0.22)
  hg.addColorStop(0, 'rgba(30,14,50,0.95)')
  hg.addColorStop(1, 'rgba(30,14,50,0)')
  c.fillStyle = hg
  c.fillRect(0, 0, W, H)
  c.restore()

  // ---------- data (R iridescence, G veins, B luminous spots) ----------
  const [irCv, ir] = mk()
  outline(ir, W, H)
  ir.save()
  ir.clip()
  const ig = ir.createRadialGradient(rx, ry, R * 0.08, rx, ry, R * 0.8)
  ig.addColorStop(0, 'rgba(255,255,255,0.15)')
  ig.addColorStop(0.3, 'rgba(255,255,255,1)')
  ig.addColorStop(0.62, 'rgba(255,255,255,0.75)')
  ig.addColorStop(0.85, 'rgba(255,255,255,0.15)')
  ig.addColorStop(1, 'rgba(255,255,255,0)')
  ir.fillStyle = ig
  ir.fillRect(0, 0, W, H)
  ir.restore()

  const [vnCv, vn] = mk()
  vn.strokeStyle = '#fff'
  vn.lineCap = 'round'
  veins(vn, W, H, root, veinEnds, W * 0.007)
  vn.lineWidth = W * 0.06
  outline(vn, W, H)
  vn.stroke()

  const [spCv, sp] = mk()
  spots.forEach(([u, v]) => {
    const [x, y] = P(W, H, [u, v])
    sp.fillStyle = '#fff'
    sp.beginPath()
    sp.arc(x, y, W * 0.016, 0, Math.PI * 2)
    sp.fill()
  })
  if (kind === 'hind') {
    const [x, y] = P(W, H, [0.6, 0.3])
    sp.fillStyle = '#fff'
    sp.beginPath(); sp.arc(x, y, W * 0.06, 0, Math.PI * 2); sp.fill()
  }

  const n = W * H
  const col = c.getImageData(0, 0, W, H).data
  const a = ir.getImageData(0, 0, W, H).data
  const b = vn.getImageData(0, 0, W, H).data
  const d = sp.getImageData(0, 0, W, H).data
  const [dataCv, dctx] = mk()
  const out = dctx.createImageData(W, H)
  const samples: number[] = []
  for (let i = 0; i < n; i++) {
    const k = i * 4
    out.data[k] = a[k + 3]
    out.data[k + 1] = b[k + 3]
    out.data[k + 2] = d[k + 3]
    out.data[k + 3] = col[k + 3]
    if (col[k + 3] > 200 && (i % 7 === 0)) samples.push((i % W) / W, 1 - Math.floor(i / W) / H)
  }
  dctx.putImageData(out, 0, 0)

  const color = new THREE.CanvasTexture(colorCv)
  color.colorSpace = THREE.SRGBColorSpace
  color.anisotropy = 4
  const data = new THREE.CanvasTexture(dataCv)
  data.colorSpace = THREE.NoColorSpace
  // Unused helper canvases are dropped for GC.
  void irCv; void vnCv; void spCv
  return { color, data, samples: new Float32Array(samples) }
}

let cache: { size: number; fore: WingTextureSet; hind: WingTextureSet } | null = null

export function getWingTextures(size: number) {
  if (cache && cache.size === size) return cache
  disposeWingTextures()
  cache = { size, fore: paintWing('fore', size, Math.round(size * 0.78), 3), hind: paintWing('hind', Math.round(size * 0.85), Math.round(size * 0.78), 9) }
  return cache
}

/** Paint the wings ahead of time (while the arrival plays) so the encounter starts without a hitch. */
export function prewarmWingTextures(size: number) {
  const run = () => { getWingTextures(size) }
  const ric = (window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number }).requestIdleCallback
  if (ric) ric(run, { timeout: 4000 })
  else window.setTimeout(run, 0)
}

export function disposeWingTextures() {
  if (!cache) return
  for (const w of [cache.fore, cache.hind]) { w.color.dispose(); w.data.dispose() }
  cache = null
}
