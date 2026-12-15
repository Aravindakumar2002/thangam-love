import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { cloudFragment, cloudVertex } from '../../shaders/environment'
import { getCloudTexture } from '../../lib/textures'
import { atmosphere } from '../../lib/cinematics'
import { fall } from '../../lib/fall'
import { mulberry32 } from './materialUtils'
import { warmup } from '../../lib/warmup'

export interface CloudsProps {
  count: number
  seed?: number
  /** Axis-aligned volume the clouds are scattered in. */
  min: [number, number, number]
  max: [number, number, number]
  scale?: [number, number]
  tints?: string[]
  opacity?: number
  /** Recycle vertically with the fall travel (falling scene). */
  stream?: boolean
  /** Horizontal drift speed (units/sec). */
  drift?: number
}

const tmpObj = new THREE.Object3D()

/** Ethereal billboard clouds: one InstancedMesh, one shared procedural texture. */
export function Clouds({ count, seed = 1, min, max, scale = [6, 14], tints = ['#e9dcff', '#ffd6ec', '#c7b8ff'], opacity = 0.6, stream = false, drift = 0 }: CloudsProps) {
  const { mesh, material } = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1)
    const mat = new THREE.ShaderMaterial({
      vertexShader: cloudVertex,
      fragmentShader: cloudFragment,
      uniforms: {
        uMap: { value: getCloudTexture() },
        uOpacity: { value: opacity },
        uFogColor: { value: new THREE.Color() },
        uFogDensity: { value: 0.01 },
        uTravel: { value: 0 },
        uRange: { value: stream ? max[1] - min[1] : 0 },
      },
      transparent: true,
      depthWrite: false,
      fog: false,
    })
    const m = new THREE.InstancedMesh(geo, mat, count)
    m.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(count * 3), 3)
    const rnd = mulberry32(seed)
    const c = new THREE.Color()
    for (let i = 0; i < count; i++) {
      tmpObj.position.set(
        THREE.MathUtils.lerp(min[0], max[0], rnd()),
        THREE.MathUtils.lerp(min[1], max[1], rnd()),
        THREE.MathUtils.lerp(min[2], max[2], rnd()),
      )
      tmpObj.scale.setScalar(THREE.MathUtils.lerp(scale[0], scale[1], rnd()))
      tmpObj.updateMatrix()
      m.setMatrixAt(i, tmpObj.matrix)
      c.set(tints[(rnd() * tints.length) | 0])
      m.setColorAt(i, c)
    }
    m.frustumCulled = false
    m.renderOrder = 1
    return { mesh: m, material: mat }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [count, seed])

  useEffect(() => () => { mesh.geometry.dispose(); material.dispose(); mesh.dispose() }, [mesh, material])

  useFrame((state) => {
    const u = material.uniforms
    u.uFogColor.value.copy(atmosphere.fogColor)
    u.uFogDensity.value = atmosphere.fogDensity
    // Streaming (fall) clouds come and go with the fall itself.
    const presence = stream ? fall.presence : 1
    u.uOpacity.value = opacity * presence
    mesh.visible = presence > 0.001 || warmup.on
    if (stream) u.uTravel.value = fall.travel * 1.3
    if (drift) mesh.position.x = Math.sin(state.clock.elapsedTime * drift * 0.05) * 6
  })

  return <primitive object={mesh} />
}
