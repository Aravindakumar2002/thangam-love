import * as THREE from 'three'

/** Procedurally generated textures, created once and shared by every material. */
let dot: THREE.CanvasTexture | null = null
let cloud: THREE.CanvasTexture | null = null

function canvas(size: number) {
  const c = document.createElement('canvas')
  c.width = c.height = size
  return c
}

/** Soft radial glow used by sprites and halos. */
export function getGlowTexture(): THREE.CanvasTexture {
  if (dot) return dot
  const c = canvas(128)
  const g = c.getContext('2d')!
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.18, 'rgba(255,255,255,0.75)')
  grad.addColorStop(0.45, 'rgba(255,255,255,0.18)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 128, 128)
  dot = new THREE.CanvasTexture(c)
  dot.colorSpace = THREE.SRGBColorSpace
  return dot
}

/** Billowy cloud puff built from many soft blobs. */
export function getCloudTexture(): THREE.CanvasTexture {
  if (cloud) return cloud
  const size = 256
  const c = canvas(size)
  const g = c.getContext('2d')!
  let seed = 7
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647)
  for (let i = 0; i < 70; i++) {
    const a = rnd() * Math.PI * 2
    const r = Math.pow(rnd(), 0.7) * size * 0.26
    const x = size / 2 + Math.cos(a) * r * 1.25
    const y = size / 2 + Math.sin(a) * r * 0.75
    const rad = size * (0.08 + rnd() * 0.14)
    const grad = g.createRadialGradient(x, y, 0, x, y, rad)
    const alpha = 0.10 + rnd() * 0.12
    grad.addColorStop(0, `rgba(255,255,255,${alpha})`)
    grad.addColorStop(1, 'rgba(255,255,255,0)')
    g.fillStyle = grad
    g.beginPath()
    g.arc(x, y, rad, 0, Math.PI * 2)
    g.fill()
  }
  // Fade edges so billboards never show a hard border.
  const mask = g.createRadialGradient(size / 2, size / 2, size * 0.2, size / 2, size / 2, size / 2)
  mask.addColorStop(0, 'rgba(0,0,0,1)')
  mask.addColorStop(1, 'rgba(0,0,0,0)')
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = mask
  g.fillRect(0, 0, size, size)
  cloud = new THREE.CanvasTexture(c)
  cloud.colorSpace = THREE.SRGBColorSpace
  return cloud
}

export function prewarmTextures() {
  getGlowTexture()
  getCloudTexture()
}

export function disposeTextures() {
  dot?.dispose(); dot = null
  cloud?.dispose(); cloud = null
}
