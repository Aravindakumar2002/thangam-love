import gsap from 'gsap'
import * as THREE from 'three'
import { score } from '../phase2/audio/loveScore'
import { celeb, hush, say } from '../phase3/celebStore'
import { stopFlow } from '../phase3/flow'
import { CANDLES, PLACES, fx, rig3, skyShot, swarm, view } from '../phase3/fx'
import { HEART_LINES, SILENCE_LINES, WISH_LINES } from './content'
import { eternal, initialEternalState } from './eternalStore'
import { HEART_W, NAME_W, PLACES4, finalShot, fx4, heartShot, hooks4, resetFx4, skyShot4, treeShot, wish } from './fx4'

/**
 * PHASE 4 — THE ETERNAL MOMENT: the direction. One GSAP timeline per scene, tweening Phase 3's
 * camera rig and world values (the same world, the same camera) plus Phase 4's own values in
 * fx4.ts, and setting the captions. The 3D world and the 2D fallback only read those values.
 *
 *   silence → heart → message (her Continue) → wish (her tap) → the eternal reveal
 */

let current: gsap.core.Timeline | null = null
let calm = false
const tl = () => {
  current?.kill()
  current = gsap.timeline()
  if (calm) current.timeScale(1.3)
  return current
}
const shotPos = new THREE.Vector3()
const shotLook = new THREE.Vector3()

function camTo(t: gsap.core.Timeline, at: number | string, dur: number, pos: THREE.Vector3 | [number, number, number], look: THREE.Vector3 | [number, number, number], ease = 'power2.inOut') {
  const p = Array.isArray(pos) ? { x: pos[0], y: pos[1], z: pos[2] } : { x: pos.x, y: pos.y, z: pos.z }
  const l = Array.isArray(look) ? { x: look[0], y: look[1], z: look[2] } : { x: look.x, y: look.y, z: look.z }
  t.to(rig3.pos, { ...p, duration: dur, ease }, at)
  t.to(rig3.look, { ...l, duration: dur, ease }, at)
}

export function setCalm4(c: boolean) { calm = c }

/** Development only: the timeline playing now, GSAP itself, and a jump to any scene (for testing). */
export const devTimeline = () => ({ current, gsap, jump: devJump })

function devJump(scene: 'heart' | 'message' | 'wish' | 'reveal') {
  Object.assign(fx, { fireworks: 0, halo: 0, name: 0, morph: 0, rise: 0, riseAlpha: 0, dawn: 1, lit: 1.2 })
  Object.assign(fx4, { heart: 1, heartGlow: 1, dust: 1, dustAlpha: 1, photos: 1 })
  if (scene === 'reveal') {
    hooks4.pick?.(window.innerWidth / 2, window.innerHeight / 2)
    eternal.set({ wished: 0 })
    Object.assign(fx4, { flight: 4, constGlow: 1, heartGlow: 0.75 })
  }
  ;({ heart: playHeart, message: playMessage, wish: playWish, reveal: playReveal })[scene]()
}

/** The world exactly as Phase 3's finale leaves it (used when Phase 4 is opened or replayed directly). */
function phase3Ending() {
  Object.assign(fx, {
    reveal: 1, path: 1, doors: 1, light: 1, lit: 2.1, bright: 1, flash: 0,
    giftApproach: 1, ribbon: 1, lid: 1, giftGlow: 0, giftParticles: 1, giftParticlesAlpha: 0, giftGone: 1,
    petals: 0, warm: 0, rise: 1, riseAlpha: 1, constellation: 0, morph: 1, name: 1, fireworks: 0.3, halo: 1, dawn: 0,
  })
  fx.flames = Array.from({ length: CANDLES }, () => 0)
  rig3.skyApproach = 1
  swarm.mode = 'orbit'
  swarm.center.copy(PLACES.sky)
  swarm.radius = 20
  swarm.visible = 1
}

/**
 * Begin the final chapter. Continues from wherever Phase 3's finale is; `direct` first restores
 * that ending (for `?chapter=eternal` and "Relive this chapter").
 */
export function startEternal(opts: { direct?: boolean } = {}) {
  current?.kill()
  stopFlow()
  resetFx4()
  if (opts.direct) phase3Ending()
  // Phase 3's close-up on her name is a live blend; freeze it where it is so the camera can move on
  if (rig3.skyApproach > 0) {
    skyShot(view.aspect, shotPos, shotLook)
    rig3.pos.lerp(shotPos, rig3.skyApproach)
    rig3.look.lerp(shotLook, rig3.skyApproach)
    rig3.skyApproach = 0
  }
  celeb.set({ scene: 'eternal', caption: null, prompt: null, letter: false, finalStep: -1 })
  const prev = eternal.get()
  eternal.set({ ...initialEternalState(), active: true, worldReady: prev.worldReady, run: prev.run + 1 })
  score.calm()
  score.setMood('dawn')
  score.setEnergy(0.2)
  // the universe falls quiet: the music breathes out, without stopping
  score.setLevel(0.45, 2.5)
  playSilence()
}

// ------------------------------------------------------------------ 1. the universe becomes silent
function playSilence() {
  eternal.set({ scene: 'silence' })
  const t = tl()
  // fireworks fade, her golden name dissolves back into the heart of light, which settles into the world
  t.to(fx, { fireworks: 0, duration: 6, ease: 'power1.out' }, 0)
  t.to(fx, { halo: 0, duration: 4 }, 0)
  t.to(fx, { name: 0, duration: 5, ease: 'power1.inOut' }, 0.4)
  t.to(fx, { morph: 0, duration: 5.5, ease: 'power2.inOut' }, 0.4)
  t.to(fx, { rise: 0, duration: 10, ease: 'power1.inOut' }, 5)
  t.to(fx, { riseAlpha: 0, duration: 5 }, 10)
  t.to(fx, { lit: 1.2, duration: 8 }, 2)
  // away from the castle, out toward the horizon, where the sun begins to rise
  camTo(t, 0, 8, [0, 51, -70], [0, 46, -260], 'power2.inOut')
  camTo(t, 8, 12.5, [0, 50, -165], [0, 44, -460], 'sine.inOut')
  t.to(fx, { dawn: 1, duration: 17, ease: 'sine.inOut' }, 2.5)
  t.call(() => { swarm.mode = 'guide' }, [], 5.5)
  t.call(() => { score.setLevel(0.85, 5); score.setEnergy(0.35) }, [], 9)
  t.call(() => say(SILENCE_LINES[0], 'title'), [], 7.2)
  t.call(hush, [], 12.4)
  t.call(() => say(SILENCE_LINES[1], 'title'), [], 13.3)
  t.call(hush, [], 19)
  t.call(playHeart, [], 19.6)
}

// ------------------------------------------------------------------ 2. the heart of my universe
function playHeart() {
  eternal.set({ scene: 'heart' })
  const t = tl()
  heartShot(view.aspect, shotPos, shotLook)
  camTo(t, 0, 7, shotPos, shotLook, 'power2.inOut')
  t.call(() => { swarm.mode = 'orbit'; swarm.center.copy(PLACES4.heart); swarm.radius = HEART_W * 0.95 }, [], 1)
  t.to(fx4, { dustAlpha: 1, duration: 1.2 }, 0.6)
  t.to(fx4, { dust: 1, duration: 7.5, ease: 'power1.inOut' }, 0.6)
  t.to(fx4, { heart: 1, duration: 5, ease: 'power2.out' }, 1.4)
  t.to(fx4, { heartGlow: 1, duration: 3.5, ease: 'power1.inOut' }, 4.6)
  t.call(() => { score.chime('open'); score.sparkle(2) }, [], 4.8)
  t.to(fx4, { photos: 1, duration: 6, ease: 'none' }, 5.6)
  t.call(() => say(HEART_LINES[0], 'title'), [], 7.6)
  t.call(hush, [], 13.2)
  t.call(() => { say(HEART_LINES[1], 'title'); score.chime('soft'); score.setEnergy(0.55) }, [], 14)
  // a slow drift round the heart while the words sink in
  heartShot(view.aspect, shotPos, shotLook, -1)
  camTo(t, 7, 14, shotPos, shotLook, 'sine.inOut')
  t.call(hush, [], 20.2)
  t.call(playMessage, [], 20.8)
}

// ------------------------------------------------------------------ 3. a message only for her
function playMessage() {
  eternal.set({ scene: 'message' })
  const t = tl()
  t.to(fx4, { dim: 1, duration: 2.2, ease: 'power1.inOut' }, 0)
  heartShot(view.aspect, shotPos, shotLook, 0)
  shotPos.lerp(PLACES4.heart, 0.14)
  camTo(t, 0, 45, shotPos, shotLook, 'sine.inOut')
  t.call(() => eternal.set({ message: true }), [], 1.2)
}

/** Her "Continue" at the end of the message. */
export function finishMessage() {
  if (!eternal.get().message) return
  eternal.set({ message: false })
  const t = tl()
  t.to(fx4, { dim: 0, duration: 2.2, ease: 'power1.inOut' }, 0)
  t.call(playWish, [], 1.2)
}

// ------------------------------------------------------------------ 4. one wish for our tomorrow
function playWish() {
  eternal.set({ scene: 'wish' })
  const t = tl()
  treeShot(view.aspect, shotPos, shotLook)
  camTo(t, 0, 7, shotPos, shotLook, 'power2.inOut')
  t.call(() => { swarm.mode = 'roam'; swarm.center.set(PLACES4.tree.x, PLACES4.tree.y + 9, PLACES4.tree.z + 3); swarm.radius = 9 }, [], 0.5)
  t.to(fx4, { tree: 1, duration: 3.5, ease: 'power1.inOut' }, 2)
  t.to(fx4, { heartGlow: 0.75, duration: 3 }, 1)
  t.call(() => score.sparkle(1.6), [], 3)
  t.call(() => eternal.set({ wishPrompt: true }), [], 6.6)
}

/** Her tap on a star (screen position, if she tapped somewhere specific). */
export function makeWish(clientX?: number, clientY?: number) {
  if (!eternal.get().wishPrompt) return
  const x = clientX ?? window.innerWidth / 2
  const y = clientY ?? window.innerHeight * 0.42
  const index = hooks4.pick ? hooks4.pick(x, y) : 0
  eternal.set({ wishPrompt: false, wished: Math.max(0, index) })
  score.chime('open')
  score.sparkle(1.4)
  const t = tl()
  // 1. it lets go of its branch · 2. drifts close to her · 3. rises into the sky · 4. draws a heart
  t.to(fx4, { flight: 1, duration: 1.5, ease: 'power1.inOut' }, 0)
  t.to(fx4, { flight: 2, duration: 2.6, ease: 'sine.inOut' }, 1.5)
  t.call(() => { score.sparkle(1.2); score.flutter(0.4) }, [], 3.4)
  t.to(fx4, { flight: 3, duration: 3.8, ease: 'sine.inOut' }, 4.4)
  skyShot4(view.aspect, shotPos, shotLook)
  camTo(t, 4.6, 6, shotPos, shotLook, 'power2.inOut')
  t.call(() => score.setEnergy(0.8), [], 5)
  t.to(fx4, { flight: 4, duration: 7, ease: 'sine.inOut' }, 8.2)
  t.call(() => { score.sparkle(2.6); score.chime('open') }, [], 15)
  t.to(fx4, { constGlow: 1, duration: 2.5, ease: 'power2.out' }, 15)
  t.call(() => say(WISH_LINES[0], 'title'), [], 15.8)
  t.call(hush, [], 21)
  t.call(() => say(WISH_LINES[1], 'title'), [], 21.8)
  t.call(hush, [], 28)
  t.call(playReveal, [], 28.6)
}

// ------------------------------------------------------------------ 5. the eternal reveal
function playReveal() {
  eternal.set({ scene: 'reveal', finalStep: -1 })
  score.setMood('celebrate')
  score.setLevel(1, 3)
  score.setEnergy(1)
  const t = tl()
  // the camera pulls back until the whole Dream Dimension is in view
  finalShot(view.aspect, shotPos, shotLook)
  camTo(t, 0, 13, shotPos, shotLook, 'power2.inOut')
  t.to(fx, { lit: 2.1, duration: 6, ease: 'power1.inOut' }, 1)
  t.call(() => { swarm.mode = 'orbit'; swarm.center.copy(PLACES4.name); swarm.radius = NAME_W * 0.5 }, [], 6)
  // butterflies from everywhere gather into her name; the heart's light flies to join them
  t.to(fx4, { nameForm: 1, duration: 11, ease: 'power1.inOut' }, 4)
  t.to(fx4, { dustMorph: 1, duration: 7, ease: 'power2.inOut' }, 7)
  t.to(fx4, { heart: 0, heartGlow: 0, duration: 5, ease: 'power2.in' }, 7.5)
  t.call(() => { score.crescendo(); score.flutter(1); score.sparkle(2.4) }, [], 6)
  t.call(() => { score.finalChord(); score.sparkle(2.4) }, [], 14.5)
  t.call(() => eternal.set({ finalStep: 0 }), [], 15.5)
  t.call(() => eternal.set({ finalStep: 1 }), [], 20)
  t.call(() => { eternal.set({ finalStep: 2 }); score.chime('open') }, [], 27)
  t.call(() => { eternal.set({ finalStep: 3 }); score.finalChord(); score.sparkle(3) }, [], 31.5)
  t.call(() => eternal.set({ finalStep: 4 }), [], 37)
  // the music settles back into its gentle loop; the moment stays on screen
  t.call(() => { score.calm(); score.setMood('dawn'); score.setLevel(0.9, 6) }, [], 46)
}

/**
 * Open Phase 4 already at its end (the final birthday screen), for the ?chapter=gang link.
 * The reveal's timeline is fast-forwarded without its sounds; its state changes are applied here.
 */
export function startEternalAtEnd() {
  startEternal({ direct: true })
  current?.kill()
  hush()
  Object.assign(fx, { fireworks: 0, halo: 0, name: 0, morph: 0, rise: 0, riseAlpha: 0, dawn: 1, lit: 1.2 })
  Object.assign(fx4, { tree: 1, flight: 4, constGlow: 1, photos: 0, dim: 0 })
  wish.index = 0
  eternal.set({ wished: 0 })
  playReveal()
  current?.progress(1, true)
  swarm.mode = 'orbit'; swarm.center.copy(PLACES4.name); swarm.radius = NAME_W * 0.5
  eternal.set({ finalStep: 4 })
  score.calm(); score.setMood('dawn'); score.setEnergy(1); score.setLevel(0.9, 2)
}

/** Skip the cinematic part currently playing (never skips the message or the wish). */
export function skipCinematic4() {
  const s = eternal.get()
  if (!current || s.message || s.wishPrompt || s.finalStep >= 4) return
  current.timeScale(7)
}

export function stopEternal() {
  current?.kill()
  current = null
  hush()
  eternal.set({ active: false, message: false, wishPrompt: false, keepsake: false })
}
