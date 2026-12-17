import gsap from 'gsap'
import { score } from '../phase2/audio/loveScore'
import { celeb, hush, initialCelebState, say } from './celebStore'
import { CANDLES, PLACES, SKY_HEART_WIDTH, distanceToFit, fx, now3, resetFx, rig3, swarm, view } from './fx'

/**
 * The celebration's direction: one GSAP timeline per scene, tweening the camera rig and the
 * effect values in fx.ts, and setting the captions. The 3D world (and the 2D fallback) only read
 * those values, so the same flow plays with or without WebGL.
 *
 *   castle → (tap) cake → gift → (tap) … → letter → sky finale
 */

let current: gsap.core.Timeline | null = null
let calm = false
const tl = () => {
  current?.kill()
  current = gsap.timeline()
  if (calm) current.timeScale(1.3)
  return current
}
/** Tween the camera to a position + look point together. */
function camTo(t: gsap.core.Timeline, at: number | string, dur: number, pos: [number, number, number], look: [number, number, number], ease = 'power2.inOut') {
  t.to(rig3.pos, { x: pos[0], y: pos[1], z: pos[2], duration: dur, ease }, at)
  t.to(rig3.look, { x: look[0], y: look[1], z: look[2], duration: dur, ease }, at)
}

export function setCalm(c: boolean) { calm = c }

/** Skip the cinematic part currently playing (never skips an interaction). */
export function skipCinematic() {
  if (!current || celeb.get().prompt || celeb.get().letter) return
  current.timeScale(7)
}

/** Fresh start of the whole celebration (castle first). */
export function startCelebration() {
  current?.kill()
  resetFx(CANDLES)
  rig3.skyApproach = 0
  celeb.set({ ...initialCelebState(), ready: true, run: celeb.get().run + 1 })
  score.calm()
  score.setMood('celebrate')
  score.setLevel(1)
  score.setEnergy(0.35)
  playCastle()
}

// ------------------------------------------------------------------ 1. the castle
function playCastle() {
  celeb.set({ scene: 'castle' })
  swarm.mode = 'guide'
  const t = tl()
  t.to(fx, { reveal: 1, duration: 3, ease: 'power1.out' }, 0)
  camTo(t, 0, 8, [0, 17, 96], [0, 12, 0], 'power1.inOut')
  camTo(t, 8, 7, [0, 7.5, 40], [0, 5.6, PLACES.gate.z], 'power2.inOut')
  t.to(fx, { path: 1, duration: 10, ease: 'none' }, 1.5)
  t.call(() => say('Tonight, this entire universe belongs to you…', 'title'), [], 2.5)
  t.call(hush, [], 8.5)
  // the doors open, light pours out and spreads through the world
  t.call(() => score.chime('open'), [], 14.6)
  t.to(fx, { doors: 1, duration: 4.2, ease: 'power2.inOut' }, 14.6)
  t.to(fx, { light: 1, duration: 4.5, ease: 'power1.inOut' }, 15)
  t.to(fx, { lit: 1, duration: 5, ease: 'power1.inOut' }, 15)
  t.call(() => { score.sparkle(2); score.setEnergy(0.5) }, [], 16.4)
  t.call(() => say('Welcome to your birthday celebration, Harsu ❤️', 'title'), [], 16.6)
  t.call(hush, [], 23)
  // through the doorway, into the courtyard
  t.call(() => { swarm.mode = 'roam'; swarm.center.set(PLACES.cake.x, 5, PLACES.cake.z); swarm.radius = 5 }, [], 23)
  camTo(t, 23.2, 2.2, [0, 5.2, PLACES.gate.z + 2.5], [0, 4.6, PLACES.gate.z - 6], 'power1.in')
  t.to(fx, { flash: 1, duration: 1.4, ease: 'power2.in' }, 23.6)
  camTo(t, 25.4, 2.6, [0, 6.5, 5], [0, 2.6, PLACES.cake.z], 'power2.out')
  t.to(fx, { flash: 0, duration: 2.2, ease: 'power2.out' }, 25.1)
  t.call(playCake, [], 27.6)
}

// ------------------------------------------------------------------ 2. the cake
function playCake() {
  celeb.set({ scene: 'cake' })
  const t = tl()
  const c = PLACES.cake
  // keep the cake fully on screen on narrow phones: step back a little more
  const back = view.aspect < 0.75 ? 1.6 : 0
  t.call(() => say('Today is all about YOU…', 'title'), [], 0.4)
  camTo(t, 0, 6.5, [0, 5.3, c.z + 7.2 + back], [0, 3.1, c.z], 'power1.inOut')
  t.call(hush, [], 5.6)
  camTo(t, 6.5, 4.5, [0, 4.75, c.z + 3.6 + back * 0.6], [0, PLACES.cakeTop + 0.1, c.z], 'power2.inOut')
  t.call(() => say('Make a wish, my girl…', 'title'), [], 7)
  t.call(() => celeb.set({ prompt: 'blow' }), [], 10.4)
}

/** Her tap: the candles lean, go out one after another, smoke rises, sparkles, butterflies. */
export function blowCandles() {
  if (celeb.get().prompt !== 'blow') return
  celeb.set({ prompt: null, candlesOut: true })
  hush()
  score.whoosh()
  const t = tl()
  const c = PLACES.cake
  t.to(fx, { lean: 1, duration: 0.22, ease: 'power2.out' }, 0)
  t.to(fx, { lean: 0, duration: 1.4, ease: 'power2.out' }, 0.35)
  // from the middle candle outward, like a real breath
  const order = Array.from({ length: CANDLES }, (_, i) => i).sort((a, b) => Math.abs(a - (CANDLES - 1) / 2) - Math.abs(b - (CANDLES - 1) / 2))
  order.forEach((i, k) => t.to(fx.flames, { [i]: 0, duration: 0.35, ease: 'power2.in' }, 0.12 + k * 0.11))
  t.call(() => { fx.blownAt = now3() }, [], 0.5)
  t.call(() => { score.sparkle(2.2); score.chime('open') }, [], 0.7)
  t.call(() => {
    swarm.from.set(c.x, PLACES.cakeTop + 0.4, c.z)
    swarm.emergeAt = now3()
    swarm.mode = 'roam'
    swarm.center.set(c.x, PLACES.cakeTop + 1.5, c.z)
    swarm.radius = 3.6
    score.flutter(0.8)
  }, [], 1)
  t.to(fx, { bright: 1, duration: 3.2, ease: 'power1.inOut' }, 0.9)
  t.to(fx, { lit: 1.25, duration: 3, ease: 'power1.inOut' }, 0.9)
  camTo(t, 1.2, 4.5, [0, 5.6, c.z + 7.6 + (view.aspect < 0.75 ? 1.6 : 0)], [0, 3.4, c.z], 'power2.inOut')
  t.call(() => say('May every little wish in your heart come true…', 'title'), [], 2.6)
  t.call(hush, [], 8.4)
  t.call(playGift, [], 9)
}

// ------------------------------------------------------------------ 3. the gift
function playGift() {
  celeb.set({ scene: 'gift' })
  const g = PLACES.gift
  swarm.mode = 'orbit'
  swarm.center.copy(g)
  swarm.radius = 3.4
  const t = tl()
  // landscape: a calm medium shot; portrait: closer, so the box fills about half the width
  const dist = view.aspect < 0.75 ? Math.min(9.4, distanceToFit(2.6, 0.5, view.aspect)) : 9.4
  camTo(t, 0, 6.5, [0, g.y + 2.2 * (dist / 9.4), g.z + dist], [0, g.y + 1.1 * (dist / 9.4), g.z], 'power2.inOut')
  t.call(() => say('I have one more surprise for you…', 'title'), [], 1.8)
  t.call(hush, [], 6.6)
  t.call(() => say('Can you open it, my love?', 'title'), [], 7.1)
  t.call(() => celeb.set({ prompt: 'gift' }), [], 8.6)
}

/** Her tap on the gift: it comes closer, unwraps, opens, light and particles pour out. */
export function openGift() {
  if (celeb.get().prompt !== 'gift') return
  celeb.set({ prompt: null, giftOpen: true })
  const t = tl()
  t.call(hush, [], 0.3)
  t.call(() => score.chime('soft'), [], 0)
  t.to(fx, { giftApproach: 1, duration: 1.7, ease: 'power2.inOut' }, 0)
  t.to(fx, { ribbon: 1, duration: 2.1, ease: 'power1.inOut' }, 1.2)
  t.call(() => score.flutter(0.6), [], 1.4)
  t.to(fx, { lid: 1, duration: 1.5, ease: 'power2.inOut' }, 3.1)
  t.call(() => score.chime('open'), [], 3.2)
  t.to(fx, { giftGlow: 1, duration: 1.2, ease: 'power2.out' }, 3.4)
  t.to(fx, { giftParticlesAlpha: 1, duration: 0.5 }, 3.7)
  t.to(fx, { giftParticles: 1, duration: 7, ease: 'power1.inOut' }, 3.7)
  t.to(fx, { giftGone: 1, duration: 3, ease: 'power2.in' }, 8)
  t.to(fx, { giftGlow: 0.35, duration: 3 }, 8.5)
  t.call(() => score.sparkle(2.6), [], 3.8)
  t.call(() => {
    swarm.from.copy(PLACES.gift).y += 0.6
    swarm.emergeAt = now3()
    swarm.mode = 'orbit'
    swarm.center.copy(PLACES.giftHeart)
    swarm.radius = 4.6
    score.flutter(1)
  }, [], 4)
  const h = PLACES.giftHeart
  const back = view.aspect < 0.75 ? 3.2 : 0
  camTo(t, 5, 6, [0, h.y - 0.6, h.z + 11.5 + back], [0, h.y, h.z], 'power2.inOut')
  t.to(fx, { giftGlow: 0.35, duration: 3 }, 9.5)
  t.call(() => say('If I could, I would wrap the whole universe and give it to you…', 'title'), [], 11.2)
  t.call(hush, [], 17.6)
  t.call(playLetter, [], 18.2)
}

// ------------------------------------------------------------------ 4. the letter
function playLetter() {
  celeb.set({ scene: 'letter' })
  score.setMood('letter')
  swarm.mode = 'roam'
  swarm.center.copy(PLACES.giftHeart)
  swarm.radius = 7
  const t = tl()
  const h = PLACES.giftHeart
  t.to(fx, { petals: 1, warm: 1, duration: 3.5, ease: 'power1.inOut' }, 0)
  t.to(fx, { giftParticlesAlpha: 0.55, duration: 3 }, 0)
  camTo(t, 0, 30, [0, h.y - 0.3, h.z + 9.5 + (view.aspect < 0.75 ? 3.2 : 0)], [0, h.y + 0.3, h.z], 'sine.inOut')
  t.call(() => celeb.set({ letter: true }), [], 1.6)
}

/** Her "Continue" at the end of the letter. */
export function finishLetter() {
  if (!celeb.get().letter) return
  celeb.set({ letter: false })
  score.setMood('celebrate')
  const t = tl()
  t.to(fx, { petals: 0.25, warm: 0, giftParticlesAlpha: 0, duration: 3 }, 0)
  t.call(() => say('One last surprise awaits you…', 'title'), [], 1.2)
  t.call(hush, [], 6)
  t.call(() => playSky(), [], 6.4)
}

// ------------------------------------------------------------------ 5. the sky finale
export function playSky() {
  celeb.set({ scene: 'sky', finalStep: -1 })
  rig3.skyApproach = 0
  hush()
  Object.assign(fx, { rise: 0, riseAlpha: 0, constellation: 0, morph: 0, name: 0, halo: 0 })
  score.setMood('celebrate')
  score.setEnergy(0.6)
  const s = PLACES.sky
  swarm.mode = 'roam'
  swarm.center.set(0, 16, -12)
  swarm.radius = 12
  const t = tl()
  // pull back and up: the whole magical world comes into view
  camTo(t, 0, 4, [0, 15, -2], [0, 10, -22], 'power2.inOut')
  camTo(t, 4, 8, [0, 30, 66], [0, 26, -30], 'power2.inOut')
  t.to(fx, { petals: 0, duration: 4 }, 0)
  t.to(fx, { riseAlpha: 1, duration: 1.5 }, 2)
  t.to(fx, { rise: 1, duration: 10, ease: 'power1.inOut' }, 2)
  t.call(() => score.sparkle(2.4), [], 2.4)
  t.call(() => { swarm.mode = 'orbit'; swarm.center.copy(s); swarm.radius = SKY_HEART_WIDTH * 0.62 }, [], 4)
  t.to(fx, { fireworks: 0.45, duration: 2 }, 6)
  t.to(fx, { lit: 2.1, duration: 3.5, ease: 'power1.inOut' }, 7)
  t.to(fx, { constellation: 1, duration: 3, ease: 'power1.inOut' }, 9.5)
  t.call(() => { score.crescendo(); score.setEnergy(1) }, [], 9.5)
  // close in on the heart, framed so the name will fit the screen
  t.to(rig3, { skyApproach: 1, duration: 6.5, ease: 'power2.inOut' }, 12)
  // the heart becomes her name
  t.to(fx, { morph: 1, duration: 3.6, ease: 'power2.inOut' }, 17.5)
  t.to(fx, { constellation: 0, duration: 2 }, 17.5)
  t.to(fx, { name: 1, duration: 2.8, ease: 'power1.inOut' }, 19)
  t.to(fx, { halo: 1, duration: 3, ease: 'power1.out' }, 19.5)
  t.call(() => { score.finalChord(); score.sparkle(2.4) }, [], 19.6)
  const lines = [22, 26.5, 31, 35.5]
  lines.forEach((at, k) => t.call(() => celeb.set({ finalStep: k }), [], at))
  t.call(() => { celeb.set({ finalStep: 4 }); score.finalChord(); score.sparkle(3) }, [], 40.5)
  t.to(fx, { fireworks: 0.85, duration: 1.5 }, 40.5)
  t.to(fx, { fireworks: 0.3, duration: 6, ease: 'power1.inOut' }, 47)
  t.call(() => celeb.set({ finalStep: 5 }), [], 46)
}

/** Replay only the sky finale, without reloading anything. */
export function replayFinale() {
  if (celeb.get().scene !== 'sky') return
  celeb.set({ finalStep: -1 })
  score.calm()
  playSky()
}

export function stopFlow() {
  current?.kill()
  current = null
}
