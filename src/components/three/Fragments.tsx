import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { mulberry32 } from './materialUtils'
import { fall } from '../../lib/fall'
import { warmup } from '../../lib/warmup'

const RANGE = 90

/** Floating rock and crystal fragments drifting past during the fall. */
export function Fragments({ count, center }: { count: number; center: THREE.Vector3 }) {
  const { rocks, crystals, data } = useMemo(() => {
    const rnd = mulberry32(3)
    const rockGeo = new THREE.IcosahedronGeometry(0.5, 0)
    const crystalGeo = new THREE.OctahedronGeometry(0.4, 0)
    crystalGeo.scale(0.6, 1.6, 0.6)
    const rockMat = new THREE.MeshStandardMaterial({ color: '#3a2a5e', roughness: 0.8, flatShading: true, emissive: '#160a2a' })
    const crystalMat = new THREE.MeshStandardMaterial({ color: '#f3c6ff', emissive: '#c060ff', emissiveIntensity: 1.6, roughness: 0.2, flatShading: true })
    const nRock = Math.ceil(count * 0.65)
    const nCrystal = count - nRock
    const r = new THREE.InstancedMesh(rockGeo, rockMat, nRock)
    const c = new THREE.InstancedMesh(crystalGeo, crystalMat, nCrystal)
    r.frustumCulled = c.frustumCulled = false
    r.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    c.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    const d = Array.from({ length: count }, () => {
      const a = rnd() * Math.PI * 2
      const rad = 2.2 + rnd() * 16
      return {
        x: center.x + Math.cos(a) * rad,
        y: (rnd() - 0.5) * RANGE,
        z: center.z + Math.sin(a) * rad,
        s: 0.3 + Math.pow(rnd(), 2) * 1.6,
        rx: rnd() * 6, ry: rnd() * 6,
        vx: (rnd() - 0.5) * 1.2, vy: (rnd() - 0.5) * 1.2,
        k: 0.7 + rnd() * 0.6,
      }
    })
    return { rocks: r, crystals: c, data: d }
  }, [count, center])

  useEffect(() => () => {
    for (const m of [rocks, crystals]) { m.geometry.dispose(); (m.material as THREE.Material).dispose(); m.dispose() }
  }, [rocks, crystals])

  const dummy = useMemo(() => new THREE.Object3D(), [])
  useFrame((state) => {
    const p = fall.presence
    rocks.visible = crystals.visible = p > 0.001 || warmup.on
    if (!rocks.visible) return
    const t = state.clock.elapsedTime
    const nRock = rocks.count
    for (let i = 0; i < data.length; i++) {
      const f = data[i]
      const y = ((f.y + fall.travel * f.k + RANGE * 0.5) % RANGE + RANGE) % RANGE - RANGE * 0.5
      dummy.position.set(f.x, y, f.z)
      dummy.rotation.set(f.rx + t * f.vx, f.ry + t * f.vy, 0)
      // Shrink near the recycle boundary so nothing pops.
      dummy.scale.setScalar(p * f.s * (1 - Math.pow(Math.abs(y) / (RANGE * 0.5), 6)))
      dummy.updateMatrix()
      if (i < nRock) rocks.setMatrixAt(i, dummy.matrix)
      else crystals.setMatrixAt(i - nRock, dummy.matrix)
    }
    rocks.instanceMatrix.needsUpdate = true
    crystals.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <primitive object={rocks} />
      <primitive object={crystals} />
    </>
  )
}
