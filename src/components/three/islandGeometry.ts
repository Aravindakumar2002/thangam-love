import * as THREE from 'three'
import { mulberry32 } from './materialUtils'

/** Low-poly floating island: domed meadow on top, jagged inverted rock spire below. */
export function buildIslandGeometry(seed: number): THREE.BufferGeometry {
  const rnd = mulberry32(seed * 977)
  const pts: THREE.Vector2[] = []
  const depth = 1.6 + rnd() * 0.8
  const profile: [number, number][] = [
    [0.0001, -depth], [0.18, -depth * 0.82], [0.4, -depth * 0.55], [0.62, -depth * 0.32],
    [0.85, -depth * 0.12], [1.0, -0.02], [0.96, 0.08], [0.7, 0.2], [0.35, 0.27], [0.0001, 0.29],
  ]
  for (const [r, y] of profile) pts.push(new THREE.Vector2(r, y))
  let g: THREE.BufferGeometry = new THREE.LatheGeometry(pts, 13)
  g = g.toNonIndexed()
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const colors = new Float32Array(pos.count * 3)

  // Jitter per unique vertex position so faces stay watertight.
  const cache = new Map<string, [number, number, number]>()
  const grassA = new THREE.Color('#9d8cff')
  const grassB = new THREE.Color('#d48cff')
  const grassC = new THREE.Color('#8fe6dc')
  const rockTop = new THREE.Color('#6a4c8f')
  const rockBottom = new THREE.Color('#150b2e')
  const glow = new THREE.Color('#ff9ad5')
  const c = new THREE.Color()

  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i)
    const key = `${x.toFixed(3)},${y.toFixed(3)},${z.toFixed(3)}`
    let j = cache.get(key)
    if (!j) {
      const under = y < -0.05
      const amt = under ? 0.22 : 0.06
      j = [(rnd() - 0.5) * amt, (rnd() - 0.5) * amt * (under ? 1.6 : 0.6), (rnd() - 0.5) * amt]
      cache.set(key, j)
    }
    pos.setXYZ(i, x + j[0], y + j[1], z + j[2])
  }
  // Colour per face for crisp facets.
  for (let f = 0; f < pos.count; f += 3) {
    const y = (pos.getY(f) + pos.getY(f + 1) + pos.getY(f + 2)) / 3
    const x = (pos.getX(f) + pos.getX(f + 1) + pos.getX(f + 2)) / 3
    const z = (pos.getZ(f) + pos.getZ(f + 1) + pos.getZ(f + 2)) / 3
    if (y > 0.04) {
      const t = rnd()
      c.copy(grassA).lerp(t > 0.7 ? grassB : grassC, t * 0.6)
      c.multiplyScalar(1.05 + 0.2 * Math.hypot(x, z))
    } else {
      const k = THREE.MathUtils.clamp(-y / depth, 0, 1)
      c.copy(rockTop).lerp(rockBottom, Math.pow(k, 0.7))
      c.multiplyScalar(0.8 + rnd() * 0.4)
      if (rnd() > 0.93 && k > 0.2) c.copy(glow).multiplyScalar(1.4) // glowing mineral veins
    }
    for (let v = 0; v < 3; v++) colors.set([c.r, c.g, c.b], (f + v) * 3)
  }
  g.setAttribute('color', new THREE.BufferAttribute(colors, 3))
  g.computeVertexNormals()
  return g
}
