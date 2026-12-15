import gsap from 'gsap'
import * as THREE from 'three'
import { rig } from '../lib/cinematics'
import { ui } from '../state/uiStore'
import { OVERVIEW, ORB } from '../scenes/worldLayout'
import { orbState } from '../components/three/LightOrb'
import { textState } from '../components/three/ParticleText'
import { portalState } from '../components/three/MagicPortal'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'
import { LIGHTS, setLighting } from '../lib/lighting'
import { ENC } from './encounterTimeline'
import { settleOpening } from '../experience/resetWorld'
import { WORLD_ATMOSPHERE } from './dreamWorldTimeline'

export const FINAL_CAMERA = {
  position: ORB.clone().add(new THREE.Vector3(0, 0.9, 9.2)),
  target: ORB.clone().add(new THREE.Vector3(0, 1.0, 0)),
}

/** Approach the hero island; the butterflies gather; the name forms out of light. */
export function createFinalRevealTimeline(reduced: boolean) {
  if (rig.framedBy !== 'dreamWorld') {
    // Arrived via "skip" from the opening: start from the overview under the fade cover.
    setRig(OVERVIEW.position, OVERVIEW.target, 52, { look: 0, maxYaw: 0.3, maxPitch: 0.12 })
    setAtmosphere(WORLD_ATMOSPHERE)
    setLighting(LIGHTS.dream)
    settleOpening()
  }
  rig.framedBy = 'finalReveal'
  textState.progress = 0
  orbState.flare = 0
  orbState.intensity = 0.6

  const d = reduced ? 4 : 6.5
  const tl = gsap.timeline()
  tl.to(rig, { look: 0.3, maxYaw: 0.18, maxPitch: 0.08, duration: 2 }, 0)
  tl.to(rig.position, { x: FINAL_CAMERA.position.x, y: FINAL_CAMERA.position.y, z: FINAL_CAMERA.position.z, duration: d, ease: 'power2.inOut' }, 0)
  tl.to(rig.target, { x: FINAL_CAMERA.target.x, y: FINAL_CAMERA.target.y, z: FINAL_CAMERA.target.z, duration: d, ease: 'power2.inOut' }, 0)
  tl.to(rig, { fov: 46, duration: d, ease: 'power2.inOut' }, 0)
  tweenAtmosphere(tl, { fogDensity: 0.016, starBrightness: 0.55 }, d, 0)
  tl.to(orbState, { intensity: 1.25, duration: 3, ease: 'sine.inOut' }, d * 0.4)
  tl.to(textState, { progress: 1, duration: reduced ? 3 : 4.8, ease: 'sine.inOut' }, d * 0.55)
  tl.call(() => ui.set({ prompt: 'welcome' }), [], d * 0.55 + 3.2)
  tl.call(() => ui.set({ cta: 'enter' }), [], d * 0.55 + 4.8)
  return tl
}

/** ENTER YOUR WORLD: the portal unfolds, the light blooms, and the camera glides in close to it. */
export function createEnterTimeline() {
  const tl = gsap.timeline()
  // The light swells, a portal unfolds around it, and the camera glides through.
  tl.to(textState, { progress: 0, duration: 1.4, ease: 'power2.in' }, 0)
  tl.to(portalState, { open: 1, duration: 1.6, ease: 'power2.out' }, 0.1)
  // A warm bloom, not a white-out: the portal stays readable through it.
  tl.to(orbState, { flare: 0.2, intensity: 1, duration: 1.5, ease: 'sine.inOut' }, 0.3)
  // Glide in toward the light, to where the butterfly encounter will be framed.
  const close = ENC.camera.clone().add(new THREE.Vector3(0.5, 0.25, 1.6))
  tl.to(rig.position, { x: close.x, y: close.y, z: close.z, duration: 2.2, ease: 'sine.inOut' }, 0.1)
  tl.to(rig.target, { x: ORB.x, y: ORB.y, z: ORB.z, duration: 1.4, ease: 'power2.inOut' }, 0)
  tl.to(rig, { fov: 50, roll: 0.06, duration: 2.2, ease: 'sine.inOut' }, 0.1)
  return tl
}
