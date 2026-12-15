import gsap from 'gsap'
import { rig } from '../lib/cinematics'
import { LIGHTS, setLighting } from '../lib/lighting'
import { ui } from '../state/uiStore'
import { SPACE } from '../scenes/worldLayout'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'

export const lightSeed = { intensity: 0, scale: 1 }
/** The tiny star, high in deep space above the whole Dream Dimension. */
export const LIGHT_POS = { x: SPACE.x, y: SPACE.y + 0.2, z: SPACE.z - 42 }

/** Near-black -> a tiny star -> a slowly revealed deep cosmos, travelling forward. */
export function createAwakeningTimeline(reduced: boolean) {
  setRig({ x: SPACE.x, y: SPACE.y, z: SPACE.z + 16 }, LIGHT_POS, 50, { look: 0, maxYaw: 0.22, maxPitch: 0.12 })
  setAtmosphere({ fog: '#030108', fogDensity: 0.004, starBrightness: 0, starReveal: 0, nebula: 0, nebulaTint: 0, dust: 0 })
  setLighting(LIGHTS.space)
  rig.framedBy = 'awakening'
  lightSeed.intensity = 0
  lightSeed.scale = 1

  const tl = gsap.timeline()
  tl.to(lightSeed, { intensity: 0.55, duration: 2.2, ease: 'sine.inOut' }, 0.8)
  tweenAtmosphere(tl, { starReveal: 1, starBrightness: 1 }, reduced ? 4 : 6.5, 2.2)
  tweenAtmosphere(tl, { nebula: 0.9 }, 7, 3.2)
  tweenAtmosphere(tl, { dust: 0.75 }, 4, 4)
  tl.to(rig.position, { z: SPACE.z + (reduced ? 9 : 2), y: SPACE.y + 0.4, duration: 34, ease: 'sine.inOut' }, 0)
  tl.to(rig, { fov: 56, duration: 20, ease: 'sine.inOut' }, 2)
  tl.call(() => ui.set({ prompt: 'touchLight' }), [], reduced ? 4.5 : 6.8)
  tl.to(rig, { look: 0.6, duration: 3 }, 6.8)
  return tl
}
