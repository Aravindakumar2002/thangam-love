import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { skyFragment, skyVertex } from '../../shaders/sky'
import { atmosphere } from '../../lib/cinematics'

/** Procedural cosmic nebula sky dome. Always rendered at the far plane. */
export function Nebula({ octaves }: { octaves: number }) {
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: skyVertex,
        fragmentShader: skyFragment(octaves),
        uniforms: { uTime: { value: 0 }, uIntensity: { value: 0 }, uTint: { value: 0 } },
        side: THREE.BackSide,
        depthWrite: false,
        fog: false,
      }),
    [octaves],
  )
  const geometry = useMemo(() => new THREE.SphereGeometry(500, 48, 24), [])
  useEffect(() => () => { material.dispose(); geometry.dispose() }, [material, geometry])

  const mesh = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    mesh.current?.position.copy(state.camera.position)
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uIntensity.value = atmosphere.nebula
    material.uniforms.uTint.value = atmosphere.nebulaTint
  })

  // The dome travels with the camera, so the sky reads the same from space down to the islands.
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />
}
