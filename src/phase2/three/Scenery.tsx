import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { FloatingIslands } from '../../components/three/FloatingIslands'
import { CrystalFormations, type CrystalCluster } from '../../components/three/CrystalFormations'
import { StarField } from '../../components/three/StarField'
import { atmosphere } from '../../lib/cinematics'
import type { IslandSpec } from '../../scenes/worldLayout'
import { envNow, type Journey } from '../journey'
import { scene2 } from '../director'

/**
 * Everything that makes the zones look different, placed once along the path:
 * flower islands for the gardens, a hero island with waterfalls, crystals in the cosmos.
 * Sky, fog and light are blended live from envNow, so zones melt into one another.
 */
export function Scenery({ journey, stars }: { journey: Journey; stars: number }) {
  const { islands, crystals } = useMemo(() => {
    const isl: IslandSpec[] = []
    const cry: CrystalCluster[] = []
    const side = (k: number) => (k % 2 === 0 ? 1 : -1)
    const wide = journey.portrait ? 0.7 : 1
    journey.points.forEach((p, k) => {
      const { x, y, z } = p.pos
      const s = side(k)
      const seed = 10 + k
      switch (p.zone) {
        case 'cosmos':
          cry.push({ pos: [x - 9 * wide, y - 3, z - 14], size: 0.7 }, { pos: [x + 10 * wide, y + 4, z - 22], size: 0.55 })
          break
        case 'flowerGarden':
          isl.push({ pos: [x + s * 6 * wide, y - 6.5, z - 8], radius: 4.6, seed, flowers: 7, hero: true })
          isl.push({ pos: [x - s * 9 * wide, y - 2.5, z - 16], radius: 2.4, seed: seed + 1, flowers: 2 })
          break
        case 'moonGarden':
          isl.push({ pos: [x - s * 1.5, y - 8, z - 14], radius: 5, seed, flowers: 5, hero: true })
          isl.push({ pos: [x + s * 10 * wide, y + 1, z - 20], radius: 2.2, seed: seed + 1, flowers: 1 })
          break
        case 'sunset':
          isl.push({ pos: [x + s * 2, y - 8.5, z - 14], radius: 4.2, seed, flowers: 3, hero: true })
          isl.push({ pos: [x - s * 11 * wide, y - 1, z - 24], radius: 2.8, seed: seed + 1, flowers: 1 })
          break
        case 'floatingIsland':
          isl.push({ pos: [x - s * 12 * wide, y - 5, z - 10], radius: 6, seed, flowers: 4, waterfall: true, hero: true })
          isl.push({ pos: [x + s * 9 * wide, y + 3, z - 18], radius: 2.6, seed: seed + 1, flowers: 1 })
          isl.push({ pos: [x + s * 3, y + 9, z - 26], radius: 1.8, seed: seed + 2 })
          cry.push({ pos: [x + s * 5 * wide, y - 3.5, z - 6], size: 0.45 })
          break
        case 'butterflyGarden':
          isl.push({ pos: [x + s * 1, y - 7.5, z - 14], radius: 5.2, seed, flowers: 7, hero: true })
          isl.push({ pos: [x - s * 9 * wide, y - 1.5, z - 18], radius: 2.4, seed: seed + 1, flowers: 2 })
          break
        case 'heart':
          break
      }
    })
    return { islands: isl, crystals: cry }
  }, [journey])

  return (
    <>
      <EnvironmentLights />
      <StarField count={stars} />
      <FloatingIslands islands={islands} />
      <CrystalFormations clusters={crystals} />
    </>
  )
}

/** Hemisphere + one key light (no shadows), fog, star brightness — all blended per frame. */
function EnvironmentLights() {
  const scene = useThree((s) => s.scene)
  const fog = useMemo(() => new THREE.FogExp2('#0b0420', 0.012), [])
  useEffect(() => { scene.fog = fog; return () => { scene.fog = null } }, [scene, fog])
  const hemi = useMemo(() => new THREE.HemisphereLight('#9f8cff', '#120626', 0.35), [])
  const key = useMemo(() => { const l = new THREE.DirectionalLight('#ffffff', 0.55); l.position.set(6, 10, 6); return l }, [])
  useEffect(() => () => { hemi.dispose(); key.dispose() }, [hemi, key])

  useEffect(() => {
    // shared Phase 1 sky / flower state, owned by this chapter while it is mounted
    atmosphere.starReveal = 1
    atmosphere.glow = 1
    atmosphere.nebula = 1
  }, [])

  useFrame(() => {
    fog.color.copy(envNow.fog)
    fog.density = envNow.fogDensity
    hemi.color.copy(envNow.hemiSky)
    hemi.groundColor.copy(envNow.hemiGround)
    hemi.intensity = envNow.hemi * (0.3 + 0.7 * scene2.reveal)
    key.color.copy(envNow.key)
    key.intensity = 0.55 * scene2.reveal
    atmosphere.starBrightness = envNow.stars * scene2.reveal
    atmosphere.fogDensity = envNow.fogDensity
  })
  return (
    <>
      <primitive object={hemi} />
      <primitive object={key} />
    </>
  )
}
