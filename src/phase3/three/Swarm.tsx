import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { butterflyFragment, butterflyVertex } from '../../shaders/butterfly'
import { mulberry32 } from '../../components/three/materialUtils'
import { fx, swarm } from '../fx'

interface Flier {
  pos: THREE.Vector3
  vel: THREE.Vector3
  target: THREE.Vector3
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
 * The celebration's butterflies: one InstancedMesh with its own copy of the Phase 1 wing shader
 * (its own geometry and material, so nothing is shared with — or disposed by — Phase 2).
 * Modes come from `swarm`: guide the camera, circle something, or roam around a spot; and they can
 * all burst out of a point (the cake, the gift).
 */
export function Swarm({ count, calm }: { count: number; calm: boolean }) {
  const { mesh, geometry, material } = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 1.8, 8, 6)
    g.rotateX(-Math.PI / 2)
    g.rotateY(Math.PI)
    const m = new THREE.ShaderMaterial({ vertexShader: butterflyVertex, fragmentShader: butterflyFragment, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
    const im = new THREE.InstancedMesh(g, m, count)
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
    const c = new THREE.Color(0, 0, 0)
    for (let i = 0; i < count; i++) im.setColorAt(i, c)
    return { mesh: im, geometry: g, material: m }
  }, [count])
  useEffect(() => () => { mesh.dispose(); geometry.dispose(); material.dispose() }, [mesh, geometry, material])

  const fliers = useMemo<Flier[]>(() => {
    const rnd = mulberry32(314)
    return Array.from({ length: count }, () => {
      const pos = new THREE.Vector3((rnd() - 0.5) * 10, 20 + rnd() * 10, 150 - rnd() * 20)
      return {
        pos, vel: new THREE.Vector3(), target: pos.clone(),
        lead: 7 + rnd() * 12, ox: (rnd() - 0.5) * 7, oy: (rnd() - 0.4) * 3.5,
        speed: 1.3 + rnd() * 1.1, flapRate: 9 + rnd() * 6, hue: rnd(), scale: 0.22 + rnd() * 0.14,
        orbit: rnd() * Math.PI * 2, orbitR: 0.55 + rnd() * 0.5, phase: rnd() * 100,
      }
    })
  }, [count])

  const rnd = useMemo(() => mulberry32(8), [])
  const tmp = useMemo(() => ({ d: new THREE.Object3D(), c: new THREE.Color(), steer: new THREE.Vector3(), fwd: new THREE.Vector3(), right: new THREE.Vector3(), up: new THREE.Vector3(0, 1, 0), ahead: new THREE.Vector3() }), [])
  const lastEmerge = useRef(-1)

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.05)
    const t = state.clock.elapsedTime
    material.uniforms.uTime.value = t
    const cam = state.camera
    const { d, c, steer, fwd, right, up, ahead } = tmp
    cam.getWorldDirection(fwd)
    right.crossVectors(fwd, up).normalize()

    // burst out of a point (cake, gift)
    if (swarm.emergeAt > 0 && swarm.emergeAt !== lastEmerge.current && t >= swarm.emergeAt) {
      lastEmerge.current = swarm.emergeAt
      for (const f of fliers) {
        f.pos.copy(swarm.from).add(steer.set((rnd() - 0.5) * 0.6, rnd() * 0.4, (rnd() - 0.5) * 0.6))
        f.vel.set((rnd() - 0.5) * 5, 2 + rnd() * 3, (rnd() - 0.5) * 5)
        f.target.copy(f.pos)
      }
    }

    const calmK = calm ? 0.7 : 1
    for (let i = 0; i < fliers.length; i++) {
      const f = fliers[i]
      if (swarm.mode === 'guide') {
        // ahead of the camera, spread across the view: they lead the way
        f.target.copy(cam.position).addScaledVector(fwd, f.lead).addScaledVector(right, f.ox).addScaledVector(up, f.oy + Math.sin(t * 0.7 + f.phase) * 0.5)
      } else if (swarm.mode === 'orbit') {
        f.orbit += dt * (0.35 + (i % 3) * 0.08) * calmK
        const r = swarm.radius * f.orbitR * 1.3
        f.target.set(swarm.center.x + Math.cos(f.orbit) * r, swarm.center.y + Math.sin(f.orbit) * r * 0.62 + Math.sin(f.orbit * 2 + f.phase) * 0.5, swarm.center.z + Math.sin(f.orbit) * r * 0.25)
      } else if (f.pos.distanceToSquared(f.target) < 0.8) {
        f.target.set(swarm.center.x + (rnd() - 0.5) * swarm.radius * 2, swarm.center.y + (rnd() - 0.35) * swarm.radius, swarm.center.z + (rnd() - 0.5) * swarm.radius * 2)
      }
      steer.copy(f.target).sub(f.pos)
      const dist = steer.length()
      const sp = (swarm.mode === 'guide' ? Math.min(26, 2 + dist * 1.6) : f.speed * Math.min(1, dist / 1.5 + 0.35) + dist * 0.25) * calmK
      steer.multiplyScalar(sp / Math.max(dist, 1e-4))
      f.vel.lerp(steer, Math.min(1, dt * 1.8))
      f.pos.addScaledVector(f.vel, dt)
      d.position.set(f.pos.x, f.pos.y + Math.sin(t * f.flapRate * 0.25 + f.phase) * 0.05, f.pos.z)
      ahead.copy(d.position).add(f.vel)
      if (f.vel.lengthSq() > 1e-6) d.lookAt(ahead)
      d.scale.setScalar(f.scale * swarm.visible * Math.min(1, fx.reveal * 1.5))
      d.updateMatrix()
      mesh.setMatrixAt(i, d.matrix)
      c.setRGB(f.hue, 0.25 + Math.sin(t * f.flapRate + f.phase) * 0.85, 0.85 + fx.lit * 0.15)
      mesh.setColorAt(i, c)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })

  return <primitive object={mesh} />
}
