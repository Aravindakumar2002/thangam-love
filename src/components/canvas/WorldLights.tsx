import { useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { lighting } from '../../lib/lighting'
import { orbState } from '../three/LightOrb'
import { ORB } from '../../scenes/worldLayout'
import { ENC } from '../../timelines/encounterTimeline'

const ACCENT = ENC.rest.clone().addScaledVector(ENC.n, 0.7).addScaledVector(ENC.h, 0.25)

/** The single, persistent light rig (see lib/lighting). */
export function WorldLights() {
  const amb = useRef<THREE.AmbientLight>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const a = useRef<THREE.DirectionalLight>(null)
  const b = useRef<THREE.DirectionalLight>(null)
  const orb = useRef<THREE.PointLight>(null)
  const accent = useRef<THREE.PointLight>(null)

  useFrame((state) => {
    if (!amb.current || !hemi.current || !a.current || !b.current || !orb.current || !accent.current) return
    amb.current.color.copy(lighting.ambient.color)
    amb.current.intensity = lighting.ambient.intensity
    hemi.current.color.copy(lighting.hemi.sky)
    hemi.current.groundColor.copy(lighting.hemi.ground)
    hemi.current.intensity = lighting.hemi.intensity
    a.current.color.copy(lighting.keyA.color)
    a.current.intensity = lighting.keyA.intensity
    a.current.position.copy(lighting.keyA.dir)
    b.current.color.copy(lighting.keyB.color)
    b.current.intensity = lighting.keyB.intensity
    b.current.position.copy(lighting.keyB.dir)
    const t = state.clock.elapsedTime
    const pulse = 1 + Math.sin(t * 1.6) * 0.08 + Math.sin(t * 3.7) * 0.03
    orb.current.intensity = lighting.orb * 18 * orbState.intensity * pulse * (1 + orbState.flare * 4)
    accent.current.intensity = lighting.accent
  })

  return (
    <>
      <ambientLight ref={amb} />
      <hemisphereLight ref={hemi} />
      <directionalLight ref={a} />
      <directionalLight ref={b} />
      <pointLight ref={orb} position={ORB} color="#ffb3e0" distance={16} decay={1.6} />
      <pointLight ref={accent} position={ACCENT} color="#ff9ad8" distance={4} decay={2} />
    </>
  )
}
