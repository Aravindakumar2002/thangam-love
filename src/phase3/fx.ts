import * as THREE from 'three'

/**
 * Mutable cinematic values for Phase 3. GSAP timelines (flow.ts) tween these plain objects and
 * the 3D components read them every frame. React state is never touched per frame.
 */

/** World layout: one continuous world, every scene has its own spot in it. */
export const PLACES = {
  /** The castle's gate (centre of the doorway, at the front wall). */
  gate: new THREE.Vector3(0, 4.2, 12),
  cake: new THREE.Vector3(0, 0, -10),
  /** Height of the top of the cake (where the candles stand). */
  cakeTop: 3.75,
  gift: new THREE.Vector3(0, 5.2, -26),
  /** Where the gift's particles form their heart. */
  giftHeart: new THREE.Vector3(0, 7.4, -31),
  /** The open sky above the castle: the heart constellation and the name. */
  sky: new THREE.Vector3(0, 52, -70),
}

/** Camera rig: position + point looked at, both tweened. */
export const rig3 = {
  pos: new THREE.Vector3(0, 30, 170),
  look: new THREE.Vector3(0, 14, 0),
  /** Gentle procedural breathing (0 off). */
  breathe: 1,
  /** 0..1: closing in on her name, framed live for the current screen shape (see skyShot). */
  skyApproach: 0,
}

/** Butterfly behaviour, read by the swarm every frame. */
export const swarm = {
  /** guide: fly ahead of the camera · orbit: circle `center` · roam: wander around `center`. */
  mode: 'guide' as 'guide' | 'orbit' | 'roam',
  center: new THREE.Vector3(0, 8, 0),
  radius: 4,
  /** Set to a time (clock seconds) to make every butterfly burst out of `from`. */
  emergeAt: -1,
  from: new THREE.Vector3(),
  visible: 1,
}

export const fx = {
  /** Overall world fade-in (0..1). */
  reveal: 0,
  /** Glowing path of light on the bridge toward the gate. */
  path: 0,
  /** Castle doors 0 closed → 1 open. */
  doors: 0,
  /** Golden light pouring out of the doorway and spreading through the world. */
  light: 0,
  /** Castle windows and gold details (0 dim, 1 lit, >1 celebration). */
  lit: 0.35,
  /** Courtyard warmth after the candles (background lights brighten). */
  bright: 0,
  /** White-gold flash used to pass through the doorway. */
  flash: 0,
  // ---- cake ----
  /** Each candle's flame 1 → 0 (out). */
  flames: [] as number[],
  /** Candles lean / flicker as she blows. */
  lean: 0,
  /** Clock time the candles went out (smoke + sparkles start from it), -1 never. */
  blownAt: -1,
  // ---- gift ----
  giftFloat: 1,
  giftApproach: 0,
  ribbon: 0,
  lid: 0,
  giftGlow: 0,
  /** Gift particles: 0 inside the box → 1 formed into the heart (they fly around the camera). */
  giftParticles: 0,
  giftParticlesAlpha: 0,
  /** the emptied box melts away once its light has become the heart */
  giftGone: 0,
  // ---- letter ----
  petals: 0,
  warm: 0,
  // ---- sky finale ----
  /** Particles rising from the world into the sky heart. */
  rise: 0,
  riseAlpha: 0,
  constellation: 0,
  /** Heart → HARSU. */
  morph: 0,
  name: 0,
  /** Fireworks density 0..1 (0 = none). */
  fireworks: 0,
  /** Glowing ring of particles around the final message. */
  halo: 0,
  // ---- Phase 4 ----
  /** Sunrise over the Dream Dimension (0 night → 1 dawn): sky, sun, fog and light warm up. */
  dawn: 0,
}

export function resetFx(candles: number) {
  Object.assign(fx, {
    reveal: 0, path: 0, doors: 0, light: 0, lit: 0.35, bright: 0, flash: 0,
    lean: 0, blownAt: -1,
    giftFloat: 1, giftApproach: 0, ribbon: 0, lid: 0, giftGlow: 0, giftParticles: 0, giftParticlesAlpha: 0, giftGone: 0,
    petals: 0, warm: 0,
    rise: 0, riseAlpha: 0, constellation: 0, morph: 0, name: 0, fireworks: 0, halo: 0, dawn: 0,
  })
  fx.flames = Array.from({ length: candles }, () => 1)
  rig3.pos.set(0, 30, 170)
  rig3.look.set(0, 14, 0)
  swarm.mode = 'guide'
  swarm.emergeAt = -1
  swarm.visible = 1
}

/** Number of candles on the cake. */
export const CANDLES = 7

/**
 * Hooks the flow calls into the 3D world (set by the canvas, null without WebGL).
 * Lets the flow ask "what time is it in the 3D clock" for time-based effects.
 */
export const worldHooks = {
  clock: null as null | (() => number),
}
export const now3 = () => (worldHooks.clock ? worldHooks.clock() : performance.now() / 1000)

/** Viewport shape, kept current by the host (portrait phones get wider framing). */
export const view = { aspect: 16 / 9 }

/** Vertical FOV for this screen: portrait screens widen it so the subject keeps fitting. */
export function fovFor(aspect: number, base = 50) {
  if (aspect >= 0.75) return base
  const half = THREE.MathUtils.degToRad(base / 2)
  return THREE.MathUtils.radToDeg(2 * Math.atan((Math.tan(half) * 0.75) / aspect))
}

/** Distance at which something `width` wide fills `fill` of the screen width. */
export function distanceToFit(width: number, fill: number, aspect: number) {
  const vfov = THREE.MathUtils.degToRad(fovFor(aspect))
  return width / fill / (2 * Math.tan(vfov / 2) * aspect)
}

/** Size of the sky heart (and the name that replaces it). */
export const SKY_HEART_WIDTH = 34

/** The close-up on the sky heart / her name, fitted to the screen as it is right now. */
export function skyShot(aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const portrait = aspect < 0.75
  const s = PLACES.sky
  const dist = Math.max(44, distanceToFit(SKY_HEART_WIDTH * 1.04, portrait ? 0.9 : 0.62, aspect))
  pos.set(0, s.y - 3, s.z + dist)
  look.set(0, s.y - (portrait ? 3 : 1.5), s.z)
}
