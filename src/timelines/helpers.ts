import gsap from 'gsap'
import * as THREE from 'three'
import { atmosphere, rig } from '../lib/cinematics'
import { killLightingTweens } from '../lib/lighting'

gsap.defaults({ overwrite: 'auto' })
// Treat frame gaps up to 2s as real time (slow devices keep progressing), but clamp longer
// gaps (a hidden tab) so the story never skips ahead while nobody is watching.
gsap.ticker.lagSmoothing(2000, 100)

const c = new THREE.Color()
/** Tween a THREE.Color toward a hex colour (in linear working space). */
export function tweenColor(tl: gsap.core.Timeline, color: THREE.Color, hex: string, duration: number, position?: gsap.Position) {
  c.set(hex)
  tl.to(color, { r: c.r, g: c.g, b: c.b, duration, ease: 'sine.inOut' }, position)
}

/** Stop any tweens currently driving the shared cinematic objects. */
export function killCinematicTweens() {
  gsap.killTweensOf([rig, rig.position, rig.target, atmosphere, atmosphere.fogColor])
  killLightingTweens()
}

export interface AtmosphereTarget {
  fog?: string
  fogDensity?: number
  starBrightness?: number
  starReveal?: number
  nebula?: number
  nebulaTint?: number
  dust?: number
  glow?: number
}

/** Set atmosphere instantly (used under a transition cover). */
export function setAtmosphere(a: AtmosphereTarget) {
  if (a.fog) atmosphere.fogColor.set(a.fog)
  const { fog: _fog, ...rest } = a
  Object.assign(atmosphere, rest)
}

export function tweenAtmosphere(tl: gsap.core.Timeline, a: AtmosphereTarget, duration: number, position?: gsap.Position) {
  const { fog, ...rest } = a
  if (fog) tweenColor(tl, atmosphere.fogColor, fog, duration, position)
  if (Object.keys(rest).length) tl.to(atmosphere, { ...rest, duration, ease: 'sine.inOut' }, position)
}

export function setRig(pos: THREE.Vector3Like, target: THREE.Vector3Like, fov: number, extra: Partial<Pick<typeof rig, 'look' | 'roll' | 'shake' | 'maxYaw' | 'maxPitch'>> = {}) {
  rig.position.set(pos.x, pos.y, pos.z)
  rig.target.set(target.x, target.y, target.z)
  rig.fov = fov
  rig.roll = 0
  rig.shake = 0
  Object.assign(rig, extra)
}
