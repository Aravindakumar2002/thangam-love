import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { starFragment, starVertex } from '../../shaders/points'
import { additive, mulberry32 } from './materialUtils'
import { atmosphere } from '../../lib/cinematics'

const PALETTE = ['#ffffff', '#cfd6ff', '#b9a8ff', '#ffc4e6', '#ffe2b0', '#9fb4ff']

/** Deep 3D starfield: a thick shell of stars at real depth, following the camera. */
export function StarField({ count }: { count: number }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const rnd = mulberry32(42)
    const pos = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const seed = new Float32Array(count)
    const color = new Float32Array(count * 3)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      const u = rnd() * 2 - 1
      const th = rnd() * Math.PI * 2
      const r = 40 + Math.pow(rnd(), 0.6) * 260
      const s = Math.sqrt(1 - u * u)
      pos.set([Math.cos(th) * s * r, u * r, Math.sin(th) * s * r], i * 3)
      const big = rnd() > 0.985
      size[i] = big ? 3 + rnd() * 3 : 0.6 + Math.pow(rnd(), 3) * 2.2
      seed[i] = rnd()
      c.set(PALETTE[(rnd() * PALETTE.length) | 0])
      color.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(color, 3))
    return g
  }, [count])

  const material = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: starVertex,
        fragmentShader: starFragment,
        uniforms: {
          uTime: { value: 0 },
          uPixelRatio: { value: 1 },
          uReveal: { value: 0 },
          uBrightness: { value: 0 },
          uStretch: { value: 0 },
        },
        ...additive,
        fog: false,
      }),
    [],
  )
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame((state) => {
    const u = material.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
    u.uReveal.value = atmosphere.starReveal
    u.uBrightness.value = atmosphere.starBrightness
  })

  // Stars live at "infinity": they translate with the camera so travel never exits the field,
  // while their huge depth range still gives real parallax when the camera rotates.
  return (
    <CameraAnchored>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={-5} />
    </CameraAnchored>
  )
}

function CameraAnchored({ children }: { children: React.ReactNode }) {
  const ref = useMemo(() => new THREE.Group(), [])
  useFrame((state) => { ref.position.copy(state.camera.position).multiplyScalar(0.85) })
  return <primitive object={ref}>{children}</primitive>
}
