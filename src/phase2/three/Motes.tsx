import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { heartFragment, heartVertex, moteFragment, moteVertex } from './shaders'
import { additive, mulberry32 } from '../../components/three/materialUtils'
import { scene2 } from '../director'
import { heartPoint, type Journey } from '../journey'

const COLORS = ['#ffb3e0', '#ffd9a0', '#c9b8ff', '#ffffff', '#ff9ccf']

/**
 * Glowing motes, fireflies and drifting petals spread along the whole journey: one BufferGeometry,
 * one draw call, animated entirely in the vertex shader.
 */
export function Motes({ journey, count, calm }: { journey: Journey; count: number; calm: boolean }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const rnd = mulberry32(7)
    const pos = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const size = new Float32Array(count)
    const col = new Float32Array(count * 3)
    const kind = new Float32Array(count)
    const c = new THREE.Color()
    const p = new THREE.Vector3()
    for (let i = 0; i < count; i++) {
      const t = rnd()
      journey.curve.getPoint(t, p)
      const zone = journey.points[Math.round(t * (journey.points.length - 1))].zone
      const petalChance = zone === 'flowerGarden' || zone === 'butterflyGarden' ? 0.3 : zone === 'moonGarden' ? 0.08 : 0.14
      pos.set([p.x + (rnd() - 0.5) * 26, p.y + (rnd() - 0.5) * 14, p.z + (rnd() - 0.5) * 18], i * 3)
      seed[i] = rnd()
      const petal = rnd() < petalChance
      kind[i] = petal ? 1 : 0
      size[i] = petal ? 1.2 + rnd() * 0.8 : 0.45 + Math.pow(rnd(), 3) * 1.6
      const firefly = zone === 'moonGarden' && !petal && rnd() < 0.6
      c.set(petal ? (rnd() < 0.6 ? '#ffb3e0' : '#e9d6ff') : firefly ? '#fff0a8' : zone === 'sunset' ? (rnd() < 0.7 ? '#ffd9a0' : '#ffb3e0') : COLORS[(rnd() * COLORS.length) | 0])
      col.set([c.r, c.g, c.b], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aKind', new THREE.BufferAttribute(kind, 1))
    return g
  }, [count, journey])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: moteVertex,
    fragmentShader: moteFragment,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uReveal: { value: 0 } },
    ...additive,
    fog: false,
  }), [])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  useFrame((state) => {
    material.uniforms.uTime.value = state.clock.elapsedTime * (calm ? 0.4 : 1)
    material.uniforms.uPixelRatio.value = gl.getPixelRatio()
    material.uniforms.uReveal.value = scene2.reveal * (1 - scene2.heart * 0.5)
  })
  return <points geometry={geometry} material={material} frustumCulled={false} />
}

/**
 * Finale: particles stream in from all around and trace a glowing heart (outline plus a soft
 * inner sparkle). Only drawn during the finale.
 */
export function HeartConstellation({ journey, count }: { journey: Journey; count: number }) {
  const gl = useThree((s) => s.gl)
  const geometry = useMemo(() => {
    const rnd = mulberry32(314)
    const start = new Float32Array(count * 3)
    const target = new Float32Array(count * 3)
    const seed = new Float32Array(count)
    const { center, width } = journey.heart
    const camF = journey.curve.getPoint(journey.finaleT)
    const h = new THREE.Vector2()
    for (let i = 0; i < count; i++) {
      // start: scattered all around the camera
      start.set([camF.x + (rnd() - 0.5) * 34, camF.y + (rnd() - 0.5) * 22, camF.z - 2 - rnd() * 22], i * 3)
      const outline = rnd() < 0.78
      heartPoint(rnd() * Math.PI * 2, h)
      const k = outline ? 1 + (rnd() - 0.5) * 0.05 : 0.25 + Math.sqrt(rnd()) * 0.7
      target.set([center.x + h.x * width * 0.5 * k, center.y + h.y * width * 0.5 * k, center.z + (rnd() - 0.5) * (outline ? 0.4 : 1.2)], i * 3)
      seed[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(start.slice(), 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
    g.setAttribute('aTarget', new THREE.BufferAttribute(target, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count, journey])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: heartVertex,
    fragmentShader: heartFragment,
    uniforms: { uTime: { value: 0 }, uGather: { value: 0 }, uPixelRatio: { value: 1 } },
    ...additive,
    fog: false,
  }), [])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])
  const ref = useRef<THREE.Points>(null)
  useFrame((state) => {
    const u = material.uniforms
    u.uTime.value = state.clock.elapsedTime
    u.uGather.value = scene2.heart
    u.uPixelRatio.value = gl.getPixelRatio()
    if (ref.current) ref.current.visible = scene2.warm || scene2.heart > 0.001
  })
  return <points ref={ref} geometry={geometry} material={material} frustumCulled={false} />
}
