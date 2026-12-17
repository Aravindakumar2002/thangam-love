import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { formationFragment, formationVertex } from './shaders3'

export interface FormationData {
  start: Float32Array
  ctrl: Float32Array
  end: Float32Array
  end2: Float32Array
  color: Float32Array
  delay: Float32Array
  size: Float32Array
  seed: Float32Array
}

/** Allocate the arrays for `n` particles. */
export function formationArrays(n: number): FormationData {
  return {
    start: new Float32Array(n * 3), ctrl: new Float32Array(n * 3), end: new Float32Array(n * 3), end2: new Float32Array(n * 3),
    color: new Float32Array(n * 3), delay: new Float32Array(n), size: new Float32Array(n), seed: new Float32Array(n),
  }
}

/**
 * Thousands of particles in one draw call. Each flies start → ctrl → end (its own delay), and
 * can then re-form into a second shape (end2). `read` returns progress / morph / alpha (and,
 * optionally, a point-size multiplier) each frame.
 */
export function Formation({ data, read, scale = 1, sizeMul = 1, end2Version = 0 }: {
  data: FormationData
  read: () => { progress: number; morph: number; alpha: number; sizeMul?: number }
  scale?: number
  sizeMul?: number
  /** Bump when `data.end2` has been filled in later (e.g. once the font has loaded). */
  end2Version?: number
}) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(data.start, 3))
    g.setAttribute('aCtrl', new THREE.BufferAttribute(data.ctrl, 3))
    g.setAttribute('aEnd', new THREE.BufferAttribute(data.end, 3))
    g.setAttribute('aEnd2', new THREE.BufferAttribute(data.end2, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(data.color, 3))
    g.setAttribute('aDelay', new THREE.BufferAttribute(data.delay, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(data.size, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(data.seed, 1))
    return g
  }, [data])
  useEffect(() => {
    const a = geometry.getAttribute('aEnd2') as THREE.BufferAttribute
    a.needsUpdate = true
  }, [geometry, end2Version])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: formationVertex,
    fragmentShader: formationFragment,
    uniforms: {
      uProgress: { value: 0 }, uMorph: { value: 0 }, uAlpha: { value: 0 }, uTime: { value: 0 },
      uPixelRatio: { value: 1 }, uSizeMul: { value: sizeMul }, uScale: { value: scale },
    },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), [scale, sizeMul])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame((state) => {
    const r = read()
    const u = material.uniforms
    u.uProgress.value = r.progress
    u.uMorph.value = r.morph
    u.uAlpha.value = r.alpha
    if (r.sizeMul !== undefined) u.uSizeMul.value = r.sizeMul
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
  })
  return <points geometry={geometry} material={material} frustumCulled={false} visible={true} renderOrder={8} />
}
