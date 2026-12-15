import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getGlowTexture } from '../../lib/textures'

/** Distant fantasy architecture: slender spires, an arch and slowly turning golden rings. */
export function Structures() {
  const ringA = useRef<THREE.Mesh>(null)
  const ringB = useRef<THREE.Mesh>(null)
  const res = useMemo(() => {
    const profile = [
      [0.0001, 0], [2.2, 0], [1.6, 4], [1.2, 14], [1.6, 16], [0.9, 18], [0.7, 30], [1.1, 32], [0.4, 34], [0.05, 46],
    ].map(([x, y]) => new THREE.Vector2(x, y))
    const spire = new THREE.LatheGeometry(profile, 10)
    const mat = new THREE.MeshStandardMaterial({ color: '#2b2050', emissive: '#170c35', roughness: 0.7, metalness: 0.2, flatShading: true })
    const gold = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.4, 1.7, 0.9) })
    const ring = new THREE.TorusGeometry(9, 0.12, 6, 96)
    const arch = new THREE.TorusGeometry(14, 1.1, 8, 40, Math.PI)
    const glow = new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(2.4, 1.8, 1.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
    return { spire, mat, gold, ring, arch, glow }
  }, [])
  useEffect(() => () => { Object.values(res).forEach((r) => r.dispose()) }, [res])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    if (ringA.current) ringA.current.rotation.set(1.2 + Math.sin(t * 0.1) * 0.1, t * 0.08, 0)
    if (ringB.current) ringB.current.rotation.set(0.4, -t * 0.06, 0.6 + Math.sin(t * 0.13) * 0.1)
  })

  const spires: [number, number, number, number][] = [
    [-30, -20, -190, 1.2], [6, -14, -230, 1.6], [38, -18, -175, 1.0], [-62, -24, -150, 0.8], [70, -26, -210, 1.3],
  ]
  return (
    <group>
      {spires.map(([x, y, z, s], i) => (
        <group key={i} position={[x, y, z]} scale={s}>
          <mesh geometry={res.spire} material={res.mat} />
          {[14, 31, 45].map((h) => <sprite key={h} material={res.glow} position={[0, h, 0]} scale={h > 40 ? 6 : 3.5} />)}
        </group>
      ))}
      <mesh ref={ringA} geometry={res.ring} material={res.gold} position={[6, 30, -230]} scale={1.6} />
      <mesh ref={ringB} geometry={res.ring} material={res.gold} position={[6, 30, -230]} scale={1.2} />
      <mesh geometry={res.arch} material={res.mat} position={[-34, -6, -140]} rotation-y={0.5} />
    </group>
  )
}
