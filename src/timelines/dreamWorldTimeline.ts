import gsap from 'gsap'
import * as THREE from 'three'
import { rig } from '../lib/cinematics'
import { LIGHTS, setLighting, tweenLighting } from '../lib/lighting'
import { ui } from '../state/uiStore'
import { OVERVIEW, STAGE } from '../scenes/worldLayout'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'

export const WORLD_ATMOSPHERE = { fog: '#3b2a6b', fogDensity: 0.0105, starBrightness: 0.4, starReveal: 1, nebula: 1, nebulaTint: 1, dust: 0.7, glow: 1 }

/** Move the camera (and where it looks) along smooth curves, as one tween. */
export function tweenRigAlong(tl: gsap.core.Timeline, positions: THREE.Vector3[], targets: THREE.Vector3[], duration: number, ease: string, at: gsap.Position) {
  const pc = new THREE.CatmullRomCurve3(positions, false, 'centripetal')
  const tc = new THREE.CatmullRomCurve3(targets, false, 'centripetal')
  const k = { t: 0 }
  tl.fromTo(k, { t: 0 }, {
    t: 1, duration, ease, immediateRender: false,
    onUpdate: () => { pc.getPointAt(k.t, rig.position); tc.getPointAt(k.t, rig.target) },
  }, at)
}

/**
 * The dive: from above the sea of clouds, follow the butterflies down through the clouds,
 * out into the open sky of the Dream Dimension, and settle into the wide reveal.
 * Then a slow tour through the world, ending by the hero island (`onDwellEnd`).
 */
export function createDreamWorldTimeline(reduced: boolean, onDwellEnd: () => void) {
  const fromClouds = rig.framedBy === 'butterflies'
  const d = reduced ? 6 : 9.5
  const tl = gsap.timeline()

  if (fromClouds) {
    const P = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    tweenRigAlong(tl,
      [rig.position.clone(), P(0.6, STAGE.y - 3, STAGE.z + 3), P(0.4, 38, 30), P(-0.5, 18, 26), P(0, 8, 20), OVERVIEW.position.clone()],
      [rig.target.clone(), P(0, STAGE.y - 14, STAGE.z - 16), P(0, 14, -14), P(0, 4, -30), OVERVIEW.target.clone()],
      d, 'power2.inOut', 0)
    // Into the cloud: the air turns luminous lavender, then opens onto the world below.
    tweenAtmosphere(tl, { fog: '#cdb7ff', fogDensity: 0.03, nebulaTint: 0.85 }, d * 0.3, d * 0.08)
    tweenAtmosphere(tl, { fog: WORLD_ATMOSPHERE.fog, fogDensity: WORLD_ATMOSPHERE.fogDensity, starBrightness: WORLD_ATMOSPHERE.starBrightness, nebula: 1, nebulaTint: 1, dust: 0.7 }, d * 0.55, d * 0.42)
    tweenLighting(tl, LIGHTS.dream, d * 0.6, d * 0.25)
  } else {
    // Arrived without the dive (dev jump): crane down out of the mist as before.
    setRig({ x: 0, y: 16, z: 34 }, { x: 0, y: -4, z: -6 }, 64, { look: 0, maxYaw: 0.45, maxPitch: 0.16 })
    setAtmosphere({ ...WORLD_ATMOSPHERE, fogDensity: 0.03, fog: '#cdb7ff' })
    setLighting(LIGHTS.dream)
    tweenAtmosphere(tl, { fog: WORLD_ATMOSPHERE.fog, fogDensity: WORLD_ATMOSPHERE.fogDensity }, d * 0.8, 0)
    tl.to(rig.position, { x: OVERVIEW.position.x, y: OVERVIEW.position.y, z: OVERVIEW.position.z, duration: d, ease: 'power2.inOut' }, 0)
    tl.to(rig.target, { x: OVERVIEW.target.x, y: OVERVIEW.target.y, z: OVERVIEW.target.z, duration: d, ease: 'power2.inOut' }, 0)
  }
  rig.framedBy = 'dreamWorld'
  tl.to(rig, { maxYaw: 0.45, maxPitch: 0.16, roll: 0, shake: 0, duration: 2 }, 0)
  tl.to(rig, { fov: 52, duration: d, ease: 'power2.inOut' }, 0)
  tl.to(rig, { look: 1, duration: 2 }, d - 1)
  tl.call(() => ui.set({ prompt: 'explore' }), [], d - 0.5)
  // Slow travel through the world: glide left past the waterfalls, then sweep right toward the hero island.
  const leg = reduced ? 9 : 7.5
  tl.to(rig.position, { x: -6.5, y: 4.6, z: 4, duration: leg, ease: 'sine.inOut' }, d + 0.5)
  tl.to(rig.target, { x: -5, y: 1.2, z: -46, duration: leg, ease: 'sine.inOut' }, d + 0.5)
  tl.to(rig.position, { x: 4.5, y: 2.6, z: -2, duration: leg, ease: 'sine.inOut' }, d + 0.5 + leg)
  tl.to(rig.target, { x: 0.5, y: 0.2, z: -36, duration: leg, ease: 'sine.inOut' }, d + 0.5 + leg)
  tl.call(onDwellEnd, [], d + 0.5 + leg * 2)
  return tl
}
