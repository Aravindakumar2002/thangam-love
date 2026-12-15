import gsap from 'gsap'
import { rig } from '../lib/cinematics'
import { LIGHTS, setLighting, tweenLighting } from '../lib/lighting'
import { ui } from '../state/uiStore'
import { STAGE, STAGE_CAMERA, STAGE_TARGET } from '../scenes/worldLayout'
import { setAtmosphere, setRig, tweenAtmosphere } from './helpers'

const STAGE_ATMOSPHERE = { fog: '#2a1747', fogDensity: 0.02, starBrightness: 0.6, starReveal: 1, nebula: 0.9, nebulaTint: 0.55, dust: 0.85 }

/** Above the sea of clouds: the camera eases out of the fall and the guides gather. */
export function createButterflyTimeline(reduced: boolean) {
  if (rig.framedBy !== 'falling') {
    setRig(STAGE_CAMERA, STAGE_TARGET, 58, { look: 0, maxYaw: 0.4, maxPitch: 0.16 })
    setAtmosphere(STAGE_ATMOSPHERE)
    setLighting(LIGHTS.stage)
  }
  rig.framedBy = 'butterflies'

  const tl = gsap.timeline()
  tl.to(rig, { maxYaw: 0.4, maxPitch: 0.16, roll: 0, shake: 0, duration: 2 }, 0)
  tl.to(rig.position, { x: STAGE.x, y: STAGE.y + 0.5, z: STAGE.z + 8, duration: reduced ? 4 : 6, ease: 'power2.out' }, 0)
  tl.to(rig.target, { x: STAGE.x, y: STAGE.y + 0.3, z: STAGE.z, duration: 5, ease: 'sine.inOut' }, 0)
  tl.to(rig, { look: 1, fov: 56, duration: 3 }, 1)
  tweenLighting(tl, LIGHTS.stage, 3, 0)
  tweenAtmosphere(tl, { nebulaTint: 0.68, fogDensity: 0.022 }, 8, 0)
  tl.call(() => ui.set({ prompt: 'touchButterfly' }), [], 3)
  // Slow cinematic drift while the viewer plays.
  tl.to(rig.position, { x: STAGE.x + 1.2, duration: 9, ease: 'sine.inOut', yoyo: true, repeat: -1 }, 6)
  return tl
}

/** The guides turn and dive; the camera leans after them for a breath before following. */
export function createFollowTimeline() {
  const tl = gsap.timeline()
  tl.to(rig.target, { y: STAGE.y - 3, z: STAGE.z - 12, duration: 1.4, ease: 'sine.in' }, 0)
  return tl
}
