import { useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { atmosphere } from '../../lib/cinematics'

/** Pushes the tweened atmosphere into the scene fog every frame. */
export function AtmosphereSync() {
  const scene = useThree((s) => s.scene)
  useEffect(() => {
    const fog = new THREE.FogExp2(atmosphere.fogColor.getHex(), atmosphere.fogDensity)
    scene.fog = fog
    return () => { scene.fog = null }
  }, [scene])
  useFrame(() => {
    const fog = scene.fog as THREE.FogExp2 | null
    if (!fog) return
    fog.color.copy(atmosphere.fogColor)
    fog.density = atmosphere.fogDensity
  })
  return null
}
