import * as THREE from 'three'

/** Classic heart curve, normalised to x ∈ [-1, 1], centred vertically. */
export function heartOutline(t: number, out = new THREE.Vector2()) {
  const x = 16 * Math.pow(Math.sin(t), 3)
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
  return out.set(x / 16, (y + 2.5) / 16)
}

/** A point inside (or on) the heart: `outline` of them sit on the edge, the rest fill it. */
export function heartPoint(rnd: () => number, outlineShare: number, out = new THREE.Vector2()) {
  if (rnd() < outlineShare) {
    heartOutline(rnd() * Math.PI * 2, out)
    const j = (rnd() - 0.5) * 0.04
    return out.set(out.x * (1 + j), out.y * (1 + j))
  }
  // rejection-sample the interior of the implicit heart (x²+y²−1)³ − x²y³ ≤ 0
  for (let k = 0; k < 40; k++) {
    const x = (rnd() * 2 - 1) * 1.15
    const y = rnd() * 2.4 - 1.25
    const a = x * x + y * y - 1
    if (a * a * a - x * x * y * y * y <= 0) return out.set(x / 1.14, (y + 0.06) / 1.14)
  }
  return heartOutline(rnd() * Math.PI * 2, out)
}

/** 2D shape of a heart (for an extruded 3D heart), roughly 1 unit wide. */
export function heartShape() {
  const s = new THREE.Shape()
  const n = 64
  const v = new THREE.Vector2()
  for (let i = 0; i <= n; i++) {
    heartOutline((i / n) * Math.PI * 2, v)
    if (i === 0) s.moveTo(v.x * 0.5, v.y * 0.5)
    else s.lineTo(v.x * 0.5, v.y * 0.5)
  }
  return s
}

/**
 * Points that spell `text` (sampled from a 2D canvas), centred, `width` units wide, in the XY
 * plane. A small heart is drawn after the name. Returns at least one point.
 */
export function textPoints(text: string, width: number, font: string, rnd: () => number, max: number, withHeart = true) {
  const W = 1024
  const H = 300
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const g = c.getContext('2d')!
  g.fillStyle = '#fff'
  g.textBaseline = 'middle'
  g.font = `600 190px ${font}`
  const spaced = text.split('').join(String.fromCharCode(8202)) // hair spaces: a little letter spacing
  const tw = g.measureText(spaced).width
  const heartW = withHeart ? 150 : 0
  const total = tw + (withHeart ? 40 + heartW : 0)
  const x0 = (W - total) / 2
  g.fillText(spaced, x0, H / 2 + 8)
  if (withHeart) {
    const cx = x0 + tw + 40 + heartW / 2
    const v = new THREE.Vector2()
    g.beginPath()
    for (let i = 0; i <= 80; i++) {
      heartOutline((i / 80) * Math.PI * 2, v)
      const px = cx + v.x * heartW * 0.5
      const py = H / 2 - v.y * heartW * 0.5
      if (i === 0) g.moveTo(px, py)
      else g.lineTo(px, py)
    }
    g.fill()
  }
  const data = g.getImageData(0, 0, W, H).data
  const pts: THREE.Vector3[] = []
  const step = 3
  for (let y = 0; y < H; y += step) {
    for (let x = 0; x < W; x += step) {
      if (data[(y * W + x) * 4 + 3] > 128) pts.push(new THREE.Vector3(x, y, 0))
    }
  }
  // shuffle, keep at most `max`, then map to world units
  for (let i = pts.length - 1; i > 0; i--) {
    const j = (rnd() * (i + 1)) | 0
    const t = pts[i]; pts[i] = pts[j]; pts[j] = t
  }
  const keep = pts.slice(0, Math.max(1, max))
  const scale = width / total
  for (const p of keep) p.set((p.x - W / 2) * scale + (rnd() - 0.5) * scale * step, (H / 2 - p.y) * scale + (rnd() - 0.5) * scale * step, (rnd() - 0.5) * scale * 6)
  if (!keep.length) keep.push(new THREE.Vector3())
  return { points: keep, height: H * scale }
}
