import * as THREE from 'three'

/** What a behaviour asks of one butterfly at time t. */
export interface FlightSample {
  pos: THREE.Vector3
  /** Wing beats per second. */
  flap: number
  /** Emission strength (0 = dark silhouette). */
  glow: number
  scale: number
}

export interface ButterflyBehavior {
  /** Write where butterfly `i` wants to be at time `t` (seconds since the swarm mounted). */
  sample(i: number, t: number, out: FlightSample, camera: THREE.Camera): void
}

const tmp = new THREE.Vector3()

/** Free, graceful flight inside an ellipsoid volume (lissajous + layered sines). */
export function volumeFlight(center: THREE.Vector3, radius: THREE.Vector3, opts: { speed?: number; scale?: number; glow?: number } = {}): ButterflyBehavior {
  const speed = opts.speed ?? 0.22
  const scale = opts.scale ?? 0.32
  return {
    sample(i, t, out) {
      const a = i * 1.618 + 0.3
      const s = speed * (0.75 + ((i * 0.37) % 0.5))
      const tt = t * s
      out.pos.set(
        center.x + radius.x * (Math.sin(tt * 1.0 + a) * 0.75 + Math.sin(tt * 2.3 + a * 2.1) * 0.25),
        center.y + radius.y * (Math.sin(tt * 1.7 + a * 1.3) * 0.7 + Math.cos(tt * 0.6 + a) * 0.3),
        center.z + radius.z * (Math.cos(tt * 0.8 + a * 0.7) * 0.8 + Math.sin(tt * 1.9 + a) * 0.2),
      )
      out.flap = 7 + (i % 5)
      out.glow = opts.glow ?? 0.9
      out.scale = scale * (0.8 + ((i * 0.53) % 0.45))
    },
  }
}

/** Companions that fall alongside the camera, scattered around the view direction. */
export function fallCompanions(): ButterflyBehavior {
  return {
    sample(i, t, out, camera) {
      const a = i * 2.399
      const ring = 1.6 + (i % 4) * 0.9
      camera.getWorldDirection(tmp)
      // Positions in a disc below/around the camera, drifting and fluttering.
      out.pos.set(
        camera.position.x + Math.cos(a + t * 0.15) * ring + Math.sin(t * 1.3 + a) * 0.25,
        camera.position.y - 3.2 - (i % 3) * 1.4 + Math.sin(t * 2.1 + a) * 0.35,
        camera.position.z + Math.sin(a + t * 0.15) * ring * 0.7 + Math.cos(t * 1.1 + a) * 0.25,
      )
      out.flap = 11 + (i % 4)
      out.glow = 1.1
      out.scale = 0.28 + (i % 3) * 0.06
    },
  }
}

/** Butterflies streaming along a curve, forming a luminous pathway. */
export function pathFlow(curve: THREE.Curve<THREE.Vector3>, opts: { speed?: number; spread?: number } = {}): ButterflyBehavior {
  const speed = opts.speed ?? 0.018
  const spread = opts.spread ?? 0.9
  return {
    sample(i, t, out, _camera) {
      const n = 0.6180339 * i
      const u = (n + t * speed * (0.8 + (i % 3) * 0.15)) % 1
      curve.getPointAt(u, out.pos)
      out.pos.x += Math.sin(t * 0.9 + i * 1.7) * spread
      out.pos.y += Math.sin(t * 1.3 + i * 2.3) * spread * 0.5 + 0.3
      out.pos.z += Math.cos(t * 0.7 + i * 1.1) * spread * 0.6
      out.flap = 8 + (i % 4)
      out.glow = 1
      out.scale = 0.42 + (i % 4) * 0.08
    },
  }
}

/** Gathering in luminous orbits around a point (the final reveal light). */
export function gatherAround(center: THREE.Vector3, opts: { radius?: number } = {}): ButterflyBehavior {
  const R = opts.radius ?? 1.6
  return {
    sample(i, t, out) {
      const ring = i % 3
      const r = R + ring * 0.55
      const dir = ring === 1 ? -1 : 1
      const a = i * 2.399 + t * (0.45 - ring * 0.08) * dir
      const tilt = 0.35 * (ring - 1)
      out.pos.set(
        center.x + Math.cos(a) * r,
        center.y + Math.sin(a) * r * tilt + Math.sin(t * 1.4 + i) * 0.18 + (ring - 1) * 0.35,
        center.z + Math.sin(a) * r,
      )
      out.flap = 6 + (i % 3)
      out.glow = 1.25
      out.scale = 0.26 + (i % 4) * 0.05
    },
  }
}

/** Fly away from the camera into the distance (used to "lead" into the next scene). */
export function depart(from: ButterflyBehavior, direction: THREE.Vector3, startTime: number): ButterflyBehavior {
  return {
    sample(i, t, out, camera) {
      from.sample(i, t, out, camera)
      const k = Math.max(0, t - startTime - i * 0.04)
      const d = k * k * 2.2 + k * 1.5
      out.pos.addScaledVector(direction, d)
      out.pos.y += Math.sin(i * 1.3) * d * 0.15
      out.flap = 12
      out.glow = 1.3
    },
  }
}
