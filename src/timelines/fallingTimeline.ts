import gsap from 'gsap'
import * as THREE from 'three'
import { rig } from '../lib/cinematics'
import { fall } from '../lib/fall'
import { LIGHTS, setLighting } from '../lib/lighting'
import { STAGE_CAMERA, STAGE_TARGET, SPACE } from '../scenes/worldLayout'
import { LIGHT_POS, lightSeed } from './awakeningTimeline'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'

/**
 * The fall, as one continuous move from the moment the light is touched:
 * the light swells and draws the camera in, the view tips down into the opening universe,
 * and the camera really drops ~160 units through the rushing dimension onto the
 * butterflies' sea of clouds. `onEnd` fires once, as the camera comes to rest there.
 */
export function createFallingTimeline(reduced: boolean, onEnd: () => void) {
  if (rig.framedBy !== 'awakening') {
    // Not arriving from the light (dev jump): start where the touch would have left us.
    setRig({ x: SPACE.x, y: SPACE.y + 0.4, z: SPACE.z + 4 }, LIGHT_POS, 56, { look: 0.6, maxYaw: 0.22, maxPitch: 0.12 })
    setAtmosphere({ fog: '#030108', fogDensity: 0.004, starBrightness: 1, starReveal: 1, nebula: 0.9, nebulaTint: 0, dust: 0.75 })
    setLighting(LIGHTS.space)
    lightSeed.intensity = 0.55
  }
  rig.framedBy = 'falling'
  fall.speed = 0
  fall.travel = 0
  fall.presence = 0

  // The look direction travels with the camera (we look *relative* to where we are falling).
  const look = new THREE.Vector3().subVectors(rig.target, rig.position)
  const sync = () => { rig.target.copy(rig.position).add(look) }

  const cruise = reduced ? 2.2 : 4.2
  const peak = reduced ? 0.4 : 1
  const surge = 2.4
  const accelAt = 1.7
  const cruiseAt = accelAt + 2.6
  const decelAt = cruiseAt + cruise
  const restAt = decelAt + 3.2
  const end = restAt + 0.4

  const tl = gsap.timeline({ onUpdate: sync })
  // 1. The light answers the touch: it swells and pulls the camera in.
  tl.to(lightSeed, { intensity: 2.4, scale: 2.2, duration: 1.1, ease: 'power2.out' }, 0)
  tl.to(lightSeed, { intensity: 0, scale: 3.2, duration: 2.4, ease: 'sine.in' }, 1.5)
  tl.to(rig.position, { z: LIGHT_POS.z + 10, duration: surge, ease: 'power2.inOut' }, 0)
  tl.to(rig, { fov: reduced ? 60 : 66, duration: surge, ease: 'sine.inOut' }, 0)
  // 2. The universe opens beneath: tip the view down (never exactly vertical).
  tl.to(look, { x: 0, y: -10, z: -2.6, duration: 2.2, ease: 'power2.inOut' }, 1.0)
  if (!reduced) tl.to(rig, { roll: 0.12, duration: 3, ease: 'sine.inOut', yoyo: true, repeat: 1 }, 2.6)
  tl.to(rig, { look: 0.7, duration: 2 }, 1.5)
  // 3. The drop itself: a real descent onto the cloud sea, eased so it starts and lands softly.
  tl.to(rig.position, { y: STAGE_CAMERA.y, duration: restAt - 1.2, ease: 'power2.inOut' }, 1.2)
  tl.to(rig.position, { x: STAGE_CAMERA.x, z: STAGE_CAMERA.z, duration: restAt - surge, ease: 'sine.inOut' }, surge)
  // Streaks, fragments and rushing clouds swell in as we drop, and thin out as we slow.
  tl.to(fall, { presence: 1, duration: 1.6, ease: 'sine.out' }, 0.8)
  tl.to(fall, { speed: reduced ? 0.12 : 0.2, duration: 0.9, ease: 'sine.in' }, 0.8)
  tl.to(fall, { speed: peak, duration: 2.6, ease: 'power2.in' }, accelAt)
  tl.to(rig, { shake: reduced ? 0 : 1, fov: reduced ? 64 : 76, duration: 2.6, ease: 'power2.in' }, accelAt)
  tl.to(fall, { speed: 0.04, duration: 3.2, ease: 'power2.out' }, decelAt)
  tl.to(rig, { shake: 0, fov: 58, duration: 3.6, ease: 'power2.out' }, decelAt)
  tl.to(fall, { presence: 0, duration: 2.6, ease: 'sine.inOut' }, decelAt + 1.4)
  // Drifting from deep space into the luminous dream twilight; the clouds' light takes over.
  tweenAtmosphere(tl, { fog: '#0b0420', fogDensity: 0.01, dust: 0.8 }, 2, 1)
  tweenAtmosphere(tl, { fog: '#2a1747', fogDensity: 0.02, nebulaTint: 0.55, starBrightness: 0.6, dust: 0.85 }, 4, decelAt - 1)
  // 4. Level out, looking across the clouds as we come to rest.
  const settle = new THREE.Vector3().subVectors(STAGE_TARGET, STAGE_CAMERA)
  tl.to(look, { x: settle.x, y: settle.y, z: settle.z, duration: 3, ease: 'sine.inOut' }, decelAt + 0.6)
  tl.call(onEnd, [], end)
  return tl
}
