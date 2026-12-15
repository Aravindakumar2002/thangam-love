import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getGlowTexture } from '../../lib/textures'

/** Mutable so timelines can flare the orb without React renders. */
export const orbState = { intensity: 1, flare: 0 }

/** The magical glowing light the butterflies gather around. Its point light lives in WorldLights. */
export function LightOrb({ position }: { position: THREE.Vector3 }) {
  const core = useRef<THREE.Mesh>(null)
  const halo = useRef<THREE.Sprite>(null)
  const halo2 = useRef<THREE.Sprite>(null)
  const res = useMemo(() => ({
    geo: new THREE.SphereGeometry(0.28, 24, 16),
    coreMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(4, 3.3, 3.6) }),
    haloMat: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(2.2, 1.2, 2.0), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    halo2Mat: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(0.9, 0.7, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }),
  }), [])
  useEffect(() => () => { res.geo.dispose(); res.coreMat.dispose(); res.haloMat.dispose(); res.halo2Mat.dispose() }, [res])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const k = orbState.intensity
    const pulse = 1 + Math.sin(t * 1.6) * 0.08 + Math.sin(t * 3.7) * 0.03
    const f = orbState.flare
    // Fully fades out (the encounter takes its place), without popping.
    const fade = Math.min(1, k * 2.5)
    core.current?.scale.setScalar((0.6 + 0.4 * k) * pulse * (1 + f * 1.5) * fade)
    halo.current?.scale.setScalar(2.6 * k * pulse * (1 + f * 6))
    halo2.current?.scale.setScalar(7 * k * (1 + Math.sin(t * 0.7) * 0.06) * (1 + f * 3))
  })

  return (
    <group position={position}>
      <mesh ref={core} geometry={res.geo} material={res.coreMat} />
      <sprite ref={halo} material={res.haloMat} />
      <sprite ref={halo2} material={res.halo2Mat} />
    </group>
  )
}
