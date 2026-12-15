import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { getButterflyGeometry, getButterflyMaterial } from './butterflyAssets'
import type { ButterflyBehavior, FlightSample } from './butterflyBehaviors'
import { sparks } from './Sparks'
import { onTap } from '../../lib/input'
import { audio } from '../../lib/audio'
import { clamp, smooth } from './materialUtils'

export interface ButterflySwarmProps {
  count: number
  behavior: ButterflyBehavior
  /** Seconds before the first butterfly appears. */
  spawnDelay?: number
  /** Seconds between successive butterflies appearing. */
  spawnInterval?: number
  /** Allow tap-to-interact (approach, circle the camera, return). */
  interactive?: boolean
  /** Trail sparks per second per butterfly (0 disables). */
  trailRate?: number
  /** Global scale multiplier (hero butterfly uses > 1). */
  scale?: number
  /** Seconds to cross-fade when `behavior` changes. */
  blendDuration?: number
  hueOffset?: number
  onTouched?: (index: number) => void
  /** Receives the swarm-local time every frame (so behaviours like depart() can start "now"). */
  clock?: { t: number }
}

const TRAIL_COLORS = ['#ffb3e6', '#c9b6ff', '#ffd9a0', '#ff8fd0'] as const
const BURST_COLORS = ['#ffffff', '#ffc2ec', '#d6c8ff', '#ffe0a8'] as const

// Interaction timings (seconds).
const APPROACH = 1.1
const CIRCLE = 2.8
const RETURN = 1.6
const TOTAL = APPROACH + CIRCLE + RETURN
const STARTLE = 2.2

/** Shared across every swarm so touching one butterfly ripples through all nearby ones. */
const startle = { at: -100, pos: new THREE.Vector3(), now: 0 }

/**
 * Instanced butterfly engine. One InstancedMesh, the shared geometry/material, and
 * preallocated typed arrays. Positions/orientations are computed on the CPU (tens of
 * instances), wing flapping happens in the vertex shader.
 */
export function ButterflySwarm({
  count,
  behavior,
  spawnDelay = 0,
  spawnInterval = 0,
  interactive = false,
  trailRate = 6,
  scale = 1,
  blendDuration = 2.2,
  hueOffset = 0,
  onTouched,
  clock,
}: ButterflySwarmProps) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  const mesh = useMemo(() => {
    const m = new THREE.InstancedMesh(getButterflyGeometry(), getButterflyMaterial(), count)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage)
    m.frustumCulled = false
    m.renderOrder = 2
    return m
  }, [count])

  const state = useMemo(
    () => ({
      pos: new Float32Array(count * 3),
      prev: new Float32Array(count * 3),
      dir: new Float32Array(count * 3).fill(0),
      phase: new Float32Array(count).map((_, i) => i * 1.7),
      bank: new Float32Array(count),
      interactStart: new Float32Array(count).fill(-1),
      interactAngle: new Float32Array(count),
      trailAcc: new Float32Array(count),
      initialised: new Uint8Array(count),
      time: 0,
      prevBehavior: null as ButterflyBehavior | null,
      blendStart: -100,
    }),
    [count],
  )

  // Cross-fade between behaviours when the prop changes.
  const behaviorRef = useRef(behavior)
  if (behaviorRef.current !== behavior) {
    state.prevBehavior = behaviorRef.current
    state.blendStart = state.time
    behaviorRef.current = behavior
  }
  const touchedRef = useRef(onTouched)
  touchedRef.current = onTouched

  useEffect(() => () => mesh.dispose(), [mesh])

  // Temps — allocated once.
  const tmp = useMemo(
    () => ({
      a: { pos: new THREE.Vector3(), flap: 8, glow: 1, scale: 0.3 } as FlightSample,
      b: { pos: new THREE.Vector3(), flap: 8, glow: 1, scale: 0.3 } as FlightSample,
      v: new THREE.Vector3(),
      d: new THREE.Vector3(),
      fwd: new THREE.Vector3(),
      right: new THREE.Vector3(),
      target: new THREE.Vector3(),
      look: new THREE.Vector3(),
      proj: new THREE.Vector3(),
      dummy: new THREE.Object3D(),
    }),
    [],
  )

  const spawnTime = (i: number) => spawnDelay + i * spawnInterval

  // Tap picking in screen space with generous touch radii.
  useEffect(() => {
    if (!interactive) return
    return onTap((tap) => {
      const cam = camera as THREE.PerspectiveCamera
      let best = -1
      let bestD = Infinity
      for (let i = 0; i < count; i++) {
        if (state.time < spawnTime(i) + 0.6 || state.interactStart[i] >= 0) continue
        tmp.proj.set(state.pos[i * 3], state.pos[i * 3 + 1], state.pos[i * 3 + 2])
        const dist = tmp.proj.distanceTo(cam.position)
        tmp.proj.project(cam)
        if (tmp.proj.z > 1) continue
        const sx = (tmp.proj.x * 0.5 + 0.5) * size.width
        const sy = (-tmp.proj.y * 0.5 + 0.5) * size.height
        const pxPerUnit = size.height / (2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * dist)
        const radius = Math.max(46, 1.1 * scale * 0.4 * pxPerUnit)
        const d = Math.hypot(sx - tap.x, sy - tap.y)
        if (d < radius && d < bestD) { best = i; bestD = d }
      }
      if (best < 0) return false
      state.interactStart[best] = state.time
      cam.getWorldDirection(tmp.fwd)
      state.interactAngle[best] = 0
      tmp.v.set(state.pos[best * 3], state.pos[best * 3 + 1], state.pos[best * 3 + 2])
      sparks.burst(tmp.v, 26, 1.4, BURST_COLORS)
      startle.at = startle.now
      startle.pos.copy(tmp.v)
      audio.chime('butterfly')
      audio.flutter()
      touchedRef.current?.(best)
      return true
    })
  }, [interactive, count, camera, size, scale, state, tmp, spawnDelay, spawnInterval])

  useFrame((frame, rawDt) => {
    const dt = Math.min(rawDt, 1 / 20)
    state.time += dt
    if (clock) clock.t = state.time
    startle.now = frame.clock.elapsedTime
    const t = state.time
    const mat = mesh.material as THREE.ShaderMaterial
    mat.uniforms.uTime.value = frame.clock.elapsedTime
    const colors = mesh.instanceColor!.array as Float32Array
    const blend = state.prevBehavior ? smooth((t - state.blendStart) / blendDuration) : 1
    if (blend >= 1) state.prevBehavior = null
    const cam = camera as THREE.PerspectiveCamera
    cam.getWorldDirection(tmp.fwd)
    tmp.right.crossVectors(tmp.fwd, cam.up).normalize()
    const kDir = 1 - Math.exp(-dt * 5)

    for (let i = 0; i < count; i++) {
      const i3 = i * 3
      const age = t - spawnTime(i)
      if (age < 0) {
        tmp.dummy.scale.setScalar(0)
        tmp.dummy.updateMatrix()
        mesh.setMatrixAt(i, tmp.dummy.matrix)
        continue
      }

      // Desired flight position (with behaviour cross-fade).
      behaviorRef.current.sample(i, t, tmp.a, cam)
      if (state.prevBehavior && blend < 1) {
        state.prevBehavior.sample(i, t, tmp.b, cam)
        tmp.a.pos.lerpVectors(tmp.b.pos, tmp.a.pos, blend)
        tmp.a.scale = THREE.MathUtils.lerp(tmp.b.scale, tmp.a.scale, blend)
        tmp.a.glow = THREE.MathUtils.lerp(tmp.b.glow, tmp.a.glow, blend)
      }
      let flapHz = tmp.a.flap
      let glow = tmp.a.glow
      const sc = tmp.a.scale * scale * smooth(age / 1.2)

      // Touch interaction: approach -> circle the camera -> return.
      const is = state.interactStart[i]
      // Neighbours react: they scatter away from a touched butterfly, flutter harder, then settle.
      const sk = startle.now - startle.at
      if (is < 0 && sk >= 0 && sk < STARTLE) {
        tmp.d.copy(tmp.a.pos).sub(startle.pos)
        const dist = tmp.d.length()
        if (dist > 1e-3 && dist < 5) {
          const w = Math.sin((sk / STARTLE) * Math.PI) * (1 - dist / 5)
          tmp.a.pos.addScaledVector(tmp.d.multiplyScalar(1 / dist), w * 1.4)
          flapHz += 8 * w
          glow += 0.5 * w
        }
      }
      if (is >= 0) {
        const k = t - is
        if (k > TOTAL) {
          state.interactStart[i] = -1
        } else {
          const center = tmp.target.copy(cam.position).addScaledVector(tmp.fwd, 0.7)
          const R = 1.7
          let w: number
          if (k < APPROACH) {
            w = smooth(k / APPROACH)
            tmp.d.copy(center).addScaledVector(tmp.fwd, R)
          } else if (k < APPROACH + CIRCLE) {
            w = 1
            const ang = ((k - APPROACH) / CIRCLE) * Math.PI * 2
            tmp.d.copy(center)
              .addScaledVector(tmp.fwd, Math.cos(ang) * R)
              .addScaledVector(tmp.right, Math.sin(ang) * R)
            tmp.d.y += Math.sin(ang * 2) * 0.25
            if (Math.random() < dt * 30) sparks.emit(tmp.d.x, tmp.d.y, tmp.d.z, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, (Math.random() - 0.5) * 0.3, 1.6, TRAIL_COLORS[i % 4])
          } else {
            w = 1 - smooth((k - APPROACH - CIRCLE) / RETURN)
            tmp.d.copy(center).addScaledVector(tmp.fwd, R)
            if (k - APPROACH - CIRCLE < dt * 1.5) sparks.burst(tmp.d, 18, 0.9, BURST_COLORS)
          }
          tmp.a.pos.lerp(tmp.d, w)
          flapHz += 6 * w
          glow += 0.8 * w
        }
      }

      // Orientation from velocity.
      const px = tmp.a.pos.x, py = tmp.a.pos.y, pz = tmp.a.pos.z
      if (!state.initialised[i]) {
        state.prev[i3] = px; state.prev[i3 + 1] = py; state.prev[i3 + 2] = pz
        state.dir[i3 + 2] = 1
        state.initialised[i] = 1
      }
      tmp.v.set(px - state.prev[i3], py - state.prev[i3 + 1], pz - state.prev[i3 + 2])
      const speed = tmp.v.length() / Math.max(dt, 1e-4)
      tmp.d.set(state.dir[i3], state.dir[i3 + 1], state.dir[i3 + 2])
      if (speed > 0.02) {
        tmp.v.normalize()
        const turn = tmp.d.x * tmp.v.z - tmp.d.z * tmp.v.x // signed yaw rate
        state.bank[i] = THREE.MathUtils.lerp(state.bank[i], clamp(turn * 25, -0.7, 0.7), kDir)
        tmp.d.lerp(tmp.v, kDir).normalize()
      }
      state.dir[i3] = tmp.d.x; state.dir[i3 + 1] = tmp.d.y; state.dir[i3 + 2] = tmp.d.z
      state.prev[i3] = px; state.prev[i3 + 1] = py; state.prev[i3 + 2] = pz
      state.pos[i3] = px; state.pos[i3 + 1] = py; state.pos[i3 + 2] = pz

      tmp.dummy.position.set(px, py, pz)
      tmp.look.set(px + tmp.d.x, py + tmp.d.y * 0.6, pz + tmp.d.z)
      tmp.dummy.lookAt(tmp.look)
      tmp.dummy.rotateZ(-state.bank[i])
      tmp.dummy.rotateX(-0.35) // body pitched up, as butterflies fly
      tmp.dummy.scale.setScalar(sc)
      tmp.dummy.updateMatrix()
      mesh.setMatrixAt(i, tmp.dummy.matrix)

      // Wings: beat with periodic glides.
      const glideWave = Math.sin(t * 0.55 + i * 2.1)
      const glide = is >= 0 ? 0 : smooth((glideWave - 0.55) / 0.35)
      state.phase[i] += dt * flapHz * Math.PI * 2 * (1 - glide * 0.85)
      const flap = 0.3 + (1 - glide * 0.8) * 0.95 * Math.sin(state.phase[i])
      colors[i3] = (i * 0.6180339 + hueOffset) % 1
      colors[i3 + 1] = flap
      colors[i3 + 2] = glow

      // Trails.
      if (trailRate > 0) {
        state.trailAcc[i] += dt * trailRate * (is >= 0 ? 3 : 1) * smooth(age / 1.5)
        while (state.trailAcc[i] >= 1) {
          state.trailAcc[i] -= 1
          sparks.emit(
            px - tmp.d.x * 0.1 * sc, py - tmp.d.y * 0.1 * sc, pz - tmp.d.z * 0.1 * sc,
            (Math.random() - 0.5) * 0.12, -0.05 - Math.random() * 0.1, (Math.random() - 0.5) * 0.12,
            1.2 + Math.random() * 1.2,
            TRAIL_COLORS[(i + (Math.random() * 4) | 0) % 4],
          )
        }
      }
    }
    mesh.instanceMatrix.needsUpdate = true
    mesh.instanceColor!.needsUpdate = true
  })

  return <primitive object={mesh} />
}
