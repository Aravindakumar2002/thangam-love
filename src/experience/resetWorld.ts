import { resetCinematics } from '../lib/cinematics'
import { fall, resetFall } from '../lib/fall'
import { resetLighting } from '../lib/lighting'
import { focus } from '../lib/focus'
import { warmup } from '../lib/warmup'
import { lightSeed } from '../timelines/awakeningTimeline'
import { perchState } from '../timelines/encounterTimeline'
import { orbState } from '../components/three/LightOrb'
import { portalState } from '../components/three/MagicPortal'
import { textState } from '../components/three/ParticleText'
import { resetPose } from '../components/three/encounter/CinematicButterfly'

/**
 * Put every piece of the one shared world back to its opening state. The world's mutable state
 * lives in modules (so it survives a canvas rebuild or a replay); this is the single reset.
 */
export function resetWorld() {
  resetCinematics()
  resetFall()
  resetLighting()
  focus.amount = 0
  warmup.on = true
  lightSeed.intensity = 0
  lightSeed.scale = 1
  perchState.grow = 0
  orbState.intensity = 1
  orbState.flare = 0
  portalState.open = 0
  textState.progress = 0
  resetPose()
}

/** After a skip: the opening's effects must not keep running around the arrival. */
export function settleOpening() {
  fall.speed = 0
  fall.presence = 0
  lightSeed.intensity = 0
}
