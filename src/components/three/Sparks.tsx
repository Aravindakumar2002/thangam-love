import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { sparkFragment, sparkVertex } from '../../shaders/points'
import { additive } from './materialUtils'

/**
 * One pooled particle system for every butterfly trail and burst.
 * Emitting writes into a ring buffer; all motion happens on the GPU. Nothing is allocated per frame.
 */
interface Pool {
  pos: Float32Array
  vel: Float32Array
  time: Float32Array
  color: Float32Array
  cursor: number
  size: number
  dirty: boolean
  now: number
  geometry: THREE.BufferGeometry | null
}

const pool: Pool = { pos: new Float32Array(0), vel: new Float32Array(0), time: new Float32Array(0), color: new Float32Array(0), cursor: 0, size: 0, dirty: false, now: 0, geometry: null }

const tmpColor = new THREE.Color()

export const sparks = {
  emit(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, color: THREE.ColorRepresentation) {
    if (!pool.size) return
    const i = pool.cursor
    pool.cursor = (pool.cursor + 1) % pool.size
    pool.pos[i * 3] = x; pool.pos[i * 3 + 1] = y; pool.pos[i * 3 + 2] = z
    pool.vel[i * 3] = vx; pool.vel[i * 3 + 1] = vy; pool.vel[i * 3 + 2] = vz
    pool.time[i * 2] = pool.now; pool.time[i * 2 + 1] = life
    tmpColor.set(color)
    pool.color[i * 3] = tmpColor.r; pool.color[i * 3 + 1] = tmpColor.g; pool.color[i * 3 + 2] = tmpColor.b
    pool.dirty = true
  },
  burst(p: THREE.Vector3, n: number, speed: number, colors: readonly THREE.ColorRepresentation[]) {
    for (let k = 0; k < n; k++) {
      const u = Math.random() * 2 - 1
      const th = Math.random() * Math.PI * 2
      const s = Math.sqrt(1 - u * u) * speed * (0.4 + Math.random() * 0.6)
      sparks.emit(p.x, p.y, p.z, Math.cos(th) * s, u * speed * 0.8, Math.sin(th) * s, 1.2 + Math.random() * 1.4, colors[k % colors.length])
    }
  },
  clear() {
    pool.time.fill(-1000)
    pool.dirty = true
  },
}

export function Sparks({ count }: { count: number }) {
  const gl = useThree((s) => s.gl)
  const { geometry, material } = useMemo(() => {
    pool.size = count
    pool.cursor = 0
    pool.pos = new Float32Array(count * 3)
    pool.vel = new Float32Array(count * 3)
    pool.time = new Float32Array(count * 2).fill(-1000)
    pool.color = new Float32Array(count * 3)
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pool.pos, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aVel', new THREE.BufferAttribute(pool.vel, 3).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aTime', new THREE.BufferAttribute(pool.time, 2).setUsage(THREE.DynamicDrawUsage))
    g.setAttribute('aColor', new THREE.BufferAttribute(pool.color, 3).setUsage(THREE.DynamicDrawUsage))
    pool.geometry = g
    const m = new THREE.ShaderMaterial({
      vertexShader: sparkVertex,
      fragmentShader: sparkFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      ...additive,
      fog: false,
    })
    return { geometry: g, material: m }
  }, [count])

  useEffect(
    () => () => {
      geometry.dispose()
      material.dispose()
      pool.size = 0
      pool.geometry = null
    },
    [geometry, material],
  )

  useFrame((state) => {
    pool.now = state.clock.elapsedTime
    material.uniforms.uTime.value = pool.now
    material.uniforms.uPixelRatio.value = gl.getPixelRatio()
    if (pool.dirty) {
      for (const name of ['position', 'aVel', 'aTime', 'aColor']) geometry.getAttribute(name).needsUpdate = true
      pool.dirty = false
    }
  })

  return <points geometry={geometry} material={material} frustumCulled={false} />
}
