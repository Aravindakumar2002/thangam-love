import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { waterfallFragment, waterfallVertex } from '../../shaders/environment'
import { additive } from './materialUtils'
import { atmosphere } from '../../lib/cinematics'
import { getGlowTexture } from '../../lib/textures'

let sharedGeo: THREE.PlaneGeometry | null = null

/** A waterfall that flows upward from an island's edge into the sky. */
export function Waterfall({ position, width = 1.6, height = 34, seed = 0, rotationY = 0 }: { position: THREE.Vector3; width?: number; height?: number; seed?: number; rotationY?: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: waterfallVertex,
        fragmentShader: waterfallFragment,
        uniforms: { uTime: { value: 0 }, uSeed: { value: seed * 13.7 }, uFogDensity: { value: 0.01 } },
        ...additive,
        side: THREE.DoubleSide,
        fog: false,
      }),
    [seed],
  )
  const geometry = useMemo(() => {
    if (!sharedGeo) {
      sharedGeo = new THREE.PlaneGeometry(1, 1, 1, 1)
      sharedGeo.translate(0, 0.5, 0)
    }
    return sharedGeo
  }, [])
  const mist = useMemo(() => new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(1.2, 1.3, 1.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.6 }), [])
  useEffect(() => () => { material.dispose(); mist.dispose() }, [material, mist])

  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uFogDensity.value = atmosphere.fogDensity
  })

  return (
    <group position={position} rotation-y={rotationY}>
      <mesh geometry={geometry} material={material} scale={[width, height, 1]} frustumCulled={false} />
      <mesh geometry={geometry} material={material} scale={[width * 0.6, height * 0.8, 1]} rotation-y={Math.PI / 2} frustumCulled={false} />
      <sprite material={mist} scale={[width * 3, width * 2, 1]} position={[0, 0.3, 0]} />
    </group>
  )
}
