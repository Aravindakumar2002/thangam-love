import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getButterflyGeometry, getButterflyMaterial } from '../../components/three/butterflyAssets'
import { mulberry32 } from '../../components/three/materialUtils'
import { cam, scene2 } from '../director'
import { love } from '../loveStore'
import { score } from '../audio/loveScore'
import type { Journey } from '../journey'

interface Flier {
  pos: THREE.Vector3
  vel: THREE.Vector3
  target: THREE.Vector3
  /** Guides fly ahead of the camera; residents live in one zone. */
  guide: boolean
  home: THREE.Vector3
  lead: number
  ox: number
  oy: number
  speed: number
  flapRate: number
  hue: number
  scale: number
  orbit: number
  orbitR: number
  phase: number
}

/**
 * Butterflies of the journey, all in ONE InstancedMesh (shared Phase 1 geometry + wing shader):
 *  - guides fly a little ahead of the camera and lead the way between memories,
 *  - residents flutter around the gardens and perch near the memory frames,
 *  - in the finale everyone gathers and circles the heart.
 * Every per-frame value reuses pre-allocated vectors (no garbage while animating).
 */
export function JourneyButterflies({ journey, count, calm }: { journey: Journey; count: number; calm: boolean }) {
  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(getButterflyGeometry(), getButterflyMaterial(), count)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.frustumCulled = false
    const c = new THREE.Color(0, 0, 0)
    for (let i = 0; i < count; i++) m.setColorAt(i, c)
    return m
  }, [count])
  useEffect(() => () => mesh.dispose(), [mesh]) // geometry/material are shared; disposed with the canvas

  const pathLen = useMemo(() => journey.curve.getLength(), [journey])
  const fliers = useMemo<Flier[]>(() => {
    const rnd = mulberry32(2024)
    // residents prefer the gardens and the memory stations
    const homes = journey.points.filter((p) => p.zone === 'butterflyGarden' || p.zone === 'flowerGarden' || p.station !== null)
    const weighted = homes.flatMap((p) => (p.zone === 'butterflyGarden' ? [p, p, p] : [p]))
    const start = journey.curve.getPoint(0)
    return Array.from({ length: count }, (_, i) => {
      const guide = i < Math.ceil(count * 0.4)
      const home = guide ? start.clone() : weighted[(rnd() * weighted.length) | 0].pos.clone().add(new THREE.Vector3((rnd() - 0.5) * 8, (rnd() - 0.2) * 4, -4 - rnd() * 8))
      const pos = home.clone().add(new THREE.Vector3((rnd() - 0.5) * 4, (rnd() - 0.5) * 2, (rnd() - 0.5) * 4))
      return {
        pos,
        vel: new THREE.Vector3(),
        target: pos.clone(),
        guide,
        home,
        lead: (5 + rnd() * 8) / pathLen,
        ox: (rnd() - 0.5) * 5,
        oy: (rnd() - 0.3) * 2.6,
        speed: 1.1 + rnd() * 0.9,
        flapRate: 9 + rnd() * 6,
        hue: rnd(),
        scale: 0.3 + rnd() * 0.16,
        orbit: rnd() * Math.PI * 2,
        orbitR: 0.45 + rnd() * 0.25,
        phase: rnd() * 100,
      }
    })
  }, [count, journey, pathLen])

  const rnd = useMemo(() => mulberry32(99), [])
  const inv = useMemo(() => new THREE.Quaternion(), [])
  const local = useMemo(() => new THREE.Vector3(), [])
  /** While she looks at a memory, nothing flies between her and the faces: push out sideways. */
  const keepOffPhoto = (pos: THREE.Vector3, steer: THREE.Vector3, st: Journey['stations'][number]) => {
    const w = st.width
    const h = w / (st.memory.width / st.memory.height)
    inv.copy(st.quat).invert()
    local.copy(pos).sub(st.pos).applyQuaternion(inv)
    // in front of the glass (toward the camera) and inside the photo's outline
    if (local.z > -0.1 && local.z < 12 && Math.abs(local.x) < w * 0.56 && Math.abs(local.y) < h * 0.56) {
      const sx = local.x >= 0 ? 1 : -1
      local.set(sx * w * 1.5, 0, -0.5).applyQuaternion(st.quat)
      steer.add(local)
    }
  }
  const tmp = useMemo(() => ({ dummy: new THREE.Object3D(), color: new THREE.Color(), steer: new THREE.Vector3(), ahead: new THREE.Vector3(), orbit: new THREE.Vector3(), p: new THREE.Vector3(), center: new THREE.Vector3() }), [])
  useMemo(() => {
    // finale ring centre: between the camera and the heart, so they swirl around her view
    const camF = journey.curve.getPoint(journey.finaleT)
    tmp.center.copy(journey.heart.center).lerp(camF, 0.35)
  }, [journey, tmp])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    const s = love.get()
    const travelling = s.stage === 'intro' || s.moving
    const parked = s.stage === 'journey' && !s.moving ? journey.stations[s.station] : undefined
    const gather = scene2.gather
    getButterflyMaterial().uniforms.uTime.value = t
    const ringR = journey.heart.width * 0.62
    const { dummy, color, steer, ahead, orbit, p } = tmp

    for (let i = 0; i < fliers.length; i++) {
      const f = fliers[i]
      // where this butterfly wants to be
      if (f.guide && (travelling || !parked)) {
        journey.curve.getPoint(Math.min(1, cam.u + f.lead), p)
        f.target.set(p.x + f.ox, p.y + f.oy + Math.sin(t * 0.7 + f.phase) * 0.4, p.z)
      } else if (f.pos.distanceToSquared(f.target) < 0.6) {
        if (parked && (f.guide || rnd() < 0.3)) {
          // perch around the edges of the memory she is looking at
          // a spot on the rim (never over the photo itself), slightly behind the glass
          const w = parked.width
          const h = w / (parked.memory.width / parked.memory.height)
          const side = rnd() < 0.5
          p.set(side ? (rnd() < 0.5 ? -1 : 1) * w * (0.56 + rnd() * 0.15) : (rnd() - 0.5) * w * 1.1, side ? (rnd() - 0.5) * h : (rnd() < 0.5 ? -1 : 1) * h * (0.58 + rnd() * 0.12), -0.3).applyQuaternion(parked.quat)
          f.target.copy(parked.pos).add(p)
          if (i === 0 && rnd() < 0.4) score.flutter(0.5)
        } else {
          f.target.set(f.home.x + (rnd() - 0.5) * 9, f.home.y + (rnd() - 0.3) * 4, f.home.z + (rnd() - 0.5) * 9)
        }
      }
      // finale: a slowly turning ring
      f.orbit += dt * (0.32 + (i % 3) * 0.07) * (calm ? 0.5 : 1)
      const r = ringR * f.orbitR * 1.6
      orbit.set(tmp.center.x + Math.cos(f.orbit) * r, tmp.center.y + Math.sin(f.orbit) * r * 0.62 + Math.sin(f.orbit * 2 + f.phase) * 0.4, tmp.center.z + Math.sin(f.orbit) * 1.2)
      steer.copy(f.target).lerp(orbit, gather).sub(f.pos)
      if (parked) keepOffPhoto(f.pos, steer, parked)
      const dist = steer.length()
      // guides speed up to keep pace with the camera
      const sp = (f.guide && travelling ? Math.min(14, 1.4 + dist * 1.3) : f.speed * Math.min(1, dist / 1.5 + 0.35) + gather * dist * 0.6) * (calm ? 0.7 : 1)
      steer.multiplyScalar(sp / Math.max(dist, 1e-4))
      f.vel.lerp(steer, Math.min(1, dt * 1.8))
      f.pos.addScaledVector(f.vel, dt)
      const bob = Math.sin(t * f.flapRate * 0.25 + f.phase) * 0.05
      dummy.position.set(f.pos.x, f.pos.y + bob, f.pos.z)
      ahead.copy(dummy.position).add(f.vel)
      if (f.vel.lengthSq() > 1e-6) dummy.lookAt(ahead)
      dummy.scale.setScalar(f.scale * scene2.reveal)
      dummy.updateMatrix()
      mesh.setMatrixAt(i, dummy.matrix)
      const flap = 0.25 + Math.sin(t * f.flapRate + f.phase) * 0.85
      color.setRGB(f.hue, flap, 0.75 + gather * 0.6)
      mesh.setColorAt(i, color)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return <primitive object={mesh} />
}
