import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { buildIslandGeometry } from './islandGeometry'
import { GlowFlowers, type FlowerSpec } from './GlowFlowers'
import { Waterfall } from './Waterfall'
import { mulberry32 } from './materialUtils'
import type { IslandSpec } from '../../scenes/worldLayout'

// Three geometry variants are reused by every island (scaled/rotated per island).
const VARIANTS = 3

/** Floating islands at many depths, each gently bobbing, with crystals, flowers and waterfalls. */
export function FloatingIslands({ islands }: { islands: IslandSpec[] }) {
  const shared = useMemo(() => {
    const geos = Array.from({ length: VARIANTS }, (_, i) => buildIslandGeometry(i + 1))
    const mat = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85, metalness: 0.05, emissive: '#1a0b33', emissiveIntensity: 0.6 })
    const crystalGeo = new THREE.OctahedronGeometry(0.35, 0)
    crystalGeo.scale(0.5, 1.8, 0.5)
    const crystalMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.2, 1.1, 2.6), toneMapped: true })
    return { geos, mat, crystalGeo, crystalMat }
  }, [])
  useEffect(() => () => {
    shared.geos.forEach((g) => g.dispose())
    shared.mat.dispose(); shared.crystalGeo.dispose(); shared.crystalMat.dispose()
  }, [shared])

  return (
    <group>
      {islands.map((spec, i) => (
        <Island key={i} spec={spec} geometry={shared.geos[spec.seed % VARIANTS]} material={shared.mat} crystalGeo={shared.crystalGeo} crystalMat={shared.crystalMat} />
      ))}
    </group>
  )
}

function Island({ spec, geometry, material, crystalGeo, crystalMat }: { spec: IslandSpec; geometry: THREE.BufferGeometry; material: THREE.Material; crystalGeo: THREE.BufferGeometry; crystalMat: THREE.Material }) {
  const group = useRef<THREE.Group>(null)
  const rnd = useMemo(() => mulberry32(spec.seed * 31), [spec.seed])
  const base = useMemo(() => new THREE.Vector3(...spec.pos), [spec.pos])

  const crystals = useMemo(() => {
    const n = 5 + Math.floor(spec.radius)
    const m = new THREE.InstancedMesh(crystalGeo, crystalMat, n)
    const d = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const a = rnd() * Math.PI * 2
      const r = (0.2 + rnd() * 0.55) * spec.radius
      d.position.set(Math.cos(a) * r, -(0.3 + rnd() * 0.9) * spec.radius * 0.5, Math.sin(a) * r)
      d.rotation.set(Math.PI + (rnd() - 0.5) * 0.6, rnd() * 3, (rnd() - 0.5) * 0.6)
      d.scale.setScalar((0.6 + rnd() * 1.1) * Math.sqrt(spec.radius) * 0.7)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    return m
  }, [crystalGeo, crystalMat, rnd, spec.radius])
  useEffect(() => () => crystals.dispose(), [crystals])

  const flowers = useMemo<FlowerSpec[]>(() => {
    const out: FlowerSpec[] = []
    const n = spec.flowers ?? 0
    for (let i = 0; i < n; i++) {
      // Hero island: keep flowers in a crescent behind the light so the reveal stays uncluttered.
      const a = spec.hero ? Math.PI * (1.12 + (i / Math.max(n - 1, 1)) * 0.76) : (i / Math.max(n, 1)) * Math.PI * 2 + rnd() * 0.8
      const r = spec.hero ? 3.4 + rnd() * 1.0 : (0.3 + rnd() * 0.4) * spec.radius
      out.push({
        pos: new THREE.Vector3(Math.cos(a) * r, 0.25, Math.sin(a) * r),
        height: (spec.hero ? 1.3 : 1.2) + rnd() * (spec.hero ? 1.2 : 1.8),
        size: spec.hero ? 0.8 + rnd() * 0.3 : 0.8 + rnd() * 0.6,
        seed: spec.seed * 100 + i,
      })
    }
    return out
  }, [rnd, spec])

  const waterfall = useMemo(() => {
    if (!spec.waterfall) return null
    const a = rnd() * Math.PI * 2
    return { pos: new THREE.Vector3(Math.cos(a) * spec.radius * 0.85, 0.1, Math.sin(a) * spec.radius * 0.85), rot: -a + Math.PI / 2 }
  }, [rnd, spec])

  const phase = spec.seed * 1.7
  useFrame((state) => {
    if (!group.current) return
    const t = state.clock.elapsedTime
    group.current.position.set(base.x, base.y + Math.sin(t * 0.35 + phase) * 0.35, base.z)
    group.current.rotation.y = (spec.hero ? 0 : phase) + Math.sin(t * 0.05 + phase) * (spec.hero ? 0.03 : 0.08)
  })

  return (
    <group ref={group} position={base}>
      <mesh geometry={geometry} material={material} scale={[spec.radius, spec.radius * 0.9, spec.radius]} />
      <primitive object={crystals} />
      {flowers.length > 0 && <GlowFlowers flowers={flowers} />}
      {waterfall && <Waterfall position={waterfall.pos} rotationY={waterfall.rot} seed={spec.seed} width={0.5 + spec.radius * 0.18} />}
    </group>
  )
}
