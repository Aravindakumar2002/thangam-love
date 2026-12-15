import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { dustFragment, dustVertex } from '../../shaders/points'
import { additive, mulberry32 } from './materialUtils'
import { atmosphere } from '../../lib/cinematics'
import { fall } from '../../lib/fall'
import { input } from '../../lib/input'

const BOX = 26

/** Magical motes at many depths. They wrap around the camera so there are always some nearby. */
export function FloatingParticles({ count }: { count: number }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const rnd = mulberry32(7)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      pos.set([(rnd() - 0.5) * BOX, (rnd() - 0.5) * BOX, (rnd() - 0.5) * BOX], i * 3)
      seed[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: dustVertex,
        fragmentShader: dustFragment,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uBox: { value: BOX },
          uTravel: { value: 0 },
          uCam: { value: new THREE.Vector3() },
          uIntensity: { value: 0 },
          uPointer: { value: new THREE.Vector3(0, 0, -1000) },
          uPointerActive: { value: 0 },
        },
        ...additive,
        fog: false,
      }),
    [],
  )
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  const ray = useMemo(() => new THREE.Vector3(), [])
  useFrame((state) => {
    const u = material.uniforms
    // Project the pointer to a point ~5 units into the scene; fade the effect after it stops moving.
    const idle = (performance.now() - input.pointerAt) / 1000
    const target = input.dragging ? 1 : Math.max(0, 1 - idle / 1.5)
    u.uPointerActive.value += (target - u.uPointerActive.value) * 0.1
    if (u.uPointerActive.value > 0.01) {
      ray.set(input.pointerX, input.pointerY, 0.5).unproject(state.camera).sub(state.camera.position).normalize()
      u.uPointer.value.copy(state.camera.position).addScaledVector(ray, 5)
    }
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
    u.uCam.value.copy(state.camera.position)
    u.uTravel.value = fall.travel
    u.uIntensity.value = atmosphere.dust
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
