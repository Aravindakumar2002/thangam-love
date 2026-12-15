import gsap from 'gsap'
import * as THREE from 'three'
import { rig } from '../lib/cinematics'
import { pose } from '../components/three/encounter/CinematicButterfly'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'
import { LIGHTS, setLighting, tweenLighting } from '../lib/lighting'
import { ORB } from '../scenes/worldLayout'
import { orbState } from '../components/three/LightOrb'
import { portalState } from '../components/three/MagicPortal'
import { focus } from '../lib/focus'

/**
 * THE MAGICAL BUTTERFLY ENCOUNTER — layout + choreography (the "ButterflyFlight").
 * The butterfly lands on a crystal that rises on Harsu's island exactly where the light was,
 * just in front of the viewer, its back toward us. Everything here is in world space.
 */
const UP = new THREE.Vector3(0, 1, 0)
const LAND_LOCAL = new THREE.Vector3(0, -0.28, -2.9)
/** Offset from the original (local) layout into the world: the landing spot sits on the light. */
export const ENC_ORIGIN = ORB.clone().sub(LAND_LOCAL)
export const ENC = (() => {
  const O = ENC_ORIGIN
  const camera = new THREE.Vector3(0, 0.3, 0.75).add(O)
  const land = LAND_LOCAL.clone().add(O)
  // Facet normal = the butterfly's back when perched (faces the viewer, tilted up).
  const n = new THREE.Vector3(0, 0.55, 1).normalize()
  // Head points up the slope; x across the wings.
  const h = UP.clone().addScaledVector(n, -UP.dot(n)).normalize()
  const x = new THREE.Vector3().crossVectors(n, h).normalize()
  const rest = land.clone().addScaledVector(n, 0.075)
  const hover = land.clone().addScaledVector(n, 0.5).addScaledVector(h, -0.12).add(new THREE.Vector3(0.12, 0, 0))
  // Aim a little below the butterfly so it sits above centre, leaving room for the name beneath.
  const focus = rest.clone().add(new THREE.Vector3(0, -0.24, 0))
  const landedQuat = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, h))
  // A long, gently S-curved approach from deep in the dark toward the viewer.
  const path = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-10, 4.8, -50).add(O),
    new THREE.Vector3(-4.5, 2.6, -33).add(O),
    new THREE.Vector3(4, 1.5, -19).add(O),
    new THREE.Vector3(2.6, 0.5, -9.5).add(O),
    new THREE.Vector3(-1.3, 0.75, -5.2).add(O),
    new THREE.Vector3(-0.35, 0.3, -3.7).add(O),
    hover,
  ], false, 'centripetal')
  return { camera, land, n, h, x, rest, hover, focus, landedQuat, path }
})()

/** Night falls over the Dream Dimension: dark violet air, a dimmer sky, stars coming out. */
export const ENCOUNTER_ATMOSPHERE = { fog: '#07040f', fogDensity: 0.034, starBrightness: 0.85, starReveal: 1, nebula: 0.5, nebulaTint: 0.25, dust: 0.3, glow: 0.38 }

/** Drives the crystal perch rising out of the island (0 = not there yet). */
export const perchState = { grow: 0 }

export interface EncounterHooks {
  flutter: (volume: number) => void
  touchdown: () => void
  burst: () => void
  stage: (n: number) => void
  music: () => void
}

/** Returns the master timeline. Every step is time-based and killed on unmount. */
export function createEncounterTimeline(reduced: boolean, hooks: EncounterHooks) {
  const camStart = ENC.camera.clone().add(new THREE.Vector3(0.5, 0.25, 1.6))
  const continuous = rig.framedBy === 'finalReveal'
  if (!continuous) {
    // Dev jump straight here: frame the island at night with no portal.
    setRig(camStart, ORB, 50, { look: 0.12, maxYaw: 0.07, maxPitch: 0.04 })
    setAtmosphere(ENCOUNTER_ATMOSPHERE)
    setLighting(LIGHTS.night)
    orbState.intensity = 0
    orbState.flare = 0
    portalState.open = 0
  }
  rig.framedBy = 'encounter'
  perchState.grow = 0
  focus.amount = 0

  ENC.path.getPointAt(0, pose.position)
  pose.landedQuat.copy(ENC.landedQuat)

  const F = reduced ? 5 : 8.2 // flight
  const tl = gsap.timeline()
  const flight = { t: 0 }
  // The portal's light settles first; the butterfly sets off as the night comes in.
  const T0 = continuous ? 1.6 : 0.4

  // The light pours out into the world and night falls; a crystal rises where the light was.
  tl.to(rig, { look: 0.12, maxYaw: 0.07, maxPitch: 0.04, roll: 0, duration: 2.2, ease: 'sine.inOut' }, 0)
  tl.to(rig, { fov: 40, duration: F * 0.6, ease: 'sine.inOut' }, 0.2)
  tl.to(orbState, { flare: 0, duration: 1.8, ease: 'power2.out' }, 0)
  tl.to(orbState, { intensity: 0, duration: 2.6, ease: 'sine.inOut' }, 0.3)
  tl.to(portalState, { open: 0, duration: 2.2, ease: 'power2.inOut' }, 0.2)
  tl.to(perchState, { grow: 1, duration: 2.8, ease: 'power2.out' }, 0.7)
  tweenAtmosphere(tl, ENCOUNTER_ATMOSPHERE, 3.4, 0.2)
  tweenLighting(tl, LIGHTS.night, 3.4, 0.2)
  tl.to(focus, { amount: 1, duration: 3, ease: 'sine.inOut' }, T0 + 1)
  // Where the camera was looking when the encounter began (the light): ease from it onto the butterfly.
  const lookFrom = rig.target.clone()
  const blendIn = continuous ? 2.4 : 0.01

  // A. far away -> B/C. toward the camera, growing through real perspective -> D/E. curved, slowing.
  tl.to(flight, {
    t: 1,
    duration: F,
    ease: 'power2.out',
    onUpdate: () => {
      ENC.path.getPointAt(flight.t, pose.position)
      // Rack focus / framing: lead with the butterfly, settle on the perch.
      const w = 0.25 + 0.75 * flight.t * flight.t
      rig.target.lerpVectors(pose.position, ENC.focus, w)
      const b = Math.min(1, (tl.time() - T0) / blendIn)
      if (b < 1) rig.target.lerpVectors(lookFrom, rig.target, b * b * (3 - 2 * b))
    },
  }, T0)
  tl.to(rig.position, { x: ENC.camera.x, y: ENC.camera.y, z: ENC.camera.z, duration: F + 1.2 + (continuous ? 1 : 0), ease: 'power2.inOut' }, T0 - (continuous ? 1 : 0))
  tl.to(pose, { flapAmp: 0.6, duration: 1.6, ease: 'sine.inOut' }, T0 + F * 0.72)
  ;[0.3, 0.55, 0.78].forEach((k, i) => tl.call(() => hooks.flutter(0.5 + i * 0.25), [], T0 + F * k))

  // F. landing: the body pitches up onto the facet, wings slow and half-close, legs reach out.
  const T1 = T0 + F
  const L = reduced ? 1.2 : 1.7
  tl.to(pose, { settle: 1, duration: L + 0.6, ease: 'sine.inOut' }, T1 - 0.6)
  tl.to(pose.position, { x: ENC.rest.x, y: ENC.rest.y, z: ENC.rest.z, duration: L, ease: 'power2.inOut' }, T1)
  tl.to(pose, { flapAmp: 0, rest: 0.85, duration: L, ease: 'power2.in' }, T1)
  tl.to(pose, { legs: 1, duration: L * 0.8, ease: 'sine.out' }, T1 - 0.2)
  tl.to(rig.target, { x: ENC.focus.x, y: ENC.focus.y, z: ENC.focus.z, duration: L, ease: 'sine.inOut' }, T1)
  tl.call(() => hooks.flutter(0.35), [], T1 + 0.2)
  const T2 = T1 + L
  tl.call(() => hooks.touchdown(), [], T2)

  // Wings slowly close above the back; it breathes.
  tl.to(pose, { rest: 1.42, duration: reduced ? 1.4 : 2.3, ease: 'sine.inOut' }, T2 + 0.1)
  tl.to(pose, { breath: 1, duration: 2, ease: 'sine.inOut' }, T2 + 0.4)

  // A pause... then the reveal: wings spread, patterns ignite, a light sweep crosses them.
  const T3 = T2 + (reduced ? 2.2 : 3.4)
  const S = reduced ? 2.4 : 3.6
  tl.call(() => hooks.music(), [], T3 - 0.4)
  tl.to(pose, { rest: 0.14, duration: S, ease: 'power2.inOut' }, T3)
  tl.to(pose, { bright: 1, irid: 1.25, duration: S + 0.8, ease: 'sine.inOut' }, T3 + 0.2)
  tl.fromTo(pose, { sweep: -0.3 }, { sweep: 1.35, duration: reduced ? 1.6 : 2.4, ease: 'power1.inOut', immediateRender: false }, T3 + S * 0.45)
  if (!reduced) {
    const push = ENC.camera.clone().lerp(ENC.focus, 0.06)
    tl.to(rig.position, { x: push.x, y: push.y, z: push.z, duration: 9, ease: 'sine.inOut' }, T3)
  }

  // The explosion, then the words once it peaks.
  const T4 = T3 + S * 0.8
  tl.call(() => hooks.burst(), [], T4)
  const gap = reduced ? 2.8 : 3.4
  const T5 = T4 + 1.8
  ;[1, 2, 3, 4, 5].forEach((n, i) => tl.call(() => hooks.stage(n), [], T5 + i * gap + (n === 5 ? 0.4 : 0)))
  return tl
}

/** On "Continue": the butterfly lifts off and flutters up past the viewer. */
export function createTakeoffTimeline() {
  const tl = gsap.timeline()
  const up = ENC.rest.clone().add(new THREE.Vector3(1.4, 2.4, 1.6))
  tl.to(pose, { legs: 0, duration: 0.4 }, 0)
  tl.to(pose, { flapAmp: 1, duration: 0.5, ease: 'power2.out' }, 0)
  tl.to(pose, { settle: 0, duration: 1.0, ease: 'sine.inOut' }, 0.2)
  tl.to(pose.position, { x: up.x, y: up.y, z: up.z, duration: 1.8, ease: 'power2.in' }, 0.15)
  return tl
}
