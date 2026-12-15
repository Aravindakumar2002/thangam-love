import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { streakFragment, streakVertex } from '../../shaders/environment'
import { additive, mulberry32 } from './materialUtils'
import { fall } from '../../lib/fall'
import { warmup } from '../../lib/warmup'

const RANGE = 120

/** Stars stretching into luminous trails as the fall accelerates. Single instanced draw call. */
export function LightStreaks({ count, center }: { count: number; center: THREE.Vector3 }) {
  const { geometry, material } = useMemo(() => {
    const plane = new THREE.PlaneGeometry(1, 1)
    plane.translate(0.5, 0.5, 0) // uv == position, x across, y along
    const g = new THREE.InstancedBufferGeometry()
    g.index = plane.index
    g.setAttribute('position', plane.getAttribute('position'))
    g.setAttribute('uv', plane.getAttribute('uv'))
    const rnd = mulberry32(99)
    const off = new Float32Array(count * 3)
    const seed = new Float32Array(count * 2)
    for (let i = 0; i < count; i++) {
      // A hollow tube around the fall axis, so streaks rush past rather than hit the lens.
      const a = rnd() * Math.PI * 2
      const r = 1.5 + Math.pow(rnd(), 0.7) * 22
      off.set([center.x + Math.cos(a) * r, (rnd() - 0.5) * RANGE, center.z + Math.sin(a) * r], i * 3)
      seed.set([rnd(), rnd()], i * 2)
    }
    g.setAttribute('aOffset', new THREE.InstancedBufferAttribute(off, 3))
    g.setAttribute('aSeed', new THREE.InstancedBufferAttribute(seed, 2))
    g.instanceCount = count
    const m = new THREE.ShaderMaterial({
      vertexShader: streakVertex,
      fragmentShader: streakFragment,
      uniforms: { uTravel: { value: 0 }, uSpeed: { value: 0 }, uRange: { value: RANGE }, uIntensity: { value: 1 } },
      ...additive,
      side: THREE.DoubleSide,
      fog: false,
    })
    return { geometry: g, material: m }
  }, [count, center])

  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  const mesh = useMemo(() => new THREE.Mesh(geometry, material), [geometry, material])
  useFrame(() => {
    mesh.visible = fall.presence > 0.001 || warmup.on
    material.uniforms.uIntensity.value = fall.presence
    material.uniforms.uTravel.value = fall.travel
    material.uniforms.uSpeed.value = fall.speed
  })

  return <primitive object={mesh} frustumCulled={false} />
}
