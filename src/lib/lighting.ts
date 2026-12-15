import * as THREE from 'three'
import gsap from 'gsap'

/**
 * One persistent lighting rig for the whole journey. Lights are never added or removed
 * (that would recompile every lit material mid-shot); each part of the story tweens them.
 */
export const lighting = {
  ambient: { color: new THREE.Color('#b8a4ff'), intensity: 0.5 },
  hemi: { sky: new THREE.Color('#c9b6ff'), ground: new THREE.Color('#2a1450'), intensity: 0 },
  keyA: { color: new THREE.Color('#ff9fd8'), intensity: 1.4, dir: new THREE.Vector3(3, -6, 2) },
  keyB: { color: new THREE.Color('#ffb3e0'), intensity: 0, dir: new THREE.Vector3(25, 14, 30) },
  /** Multiplier for the dream world's glowing orb light. */
  orb: 0,
  /** The encounter's small pink light beside the butterfly. */
  accent: 0,
}

export interface LightPreset {
  ambient: [string, number]
  hemi: [string, string, number]
  keyA: [string, number, [number, number, number]]
  keyB: [string, number, [number, number, number]]
  orb: number
}

export const LIGHTS: Record<'space' | 'stage' | 'dream' | 'night', LightPreset> = {
  space: { ambient: ['#b8a4ff', 0.5], hemi: ['#c9b6ff', '#2a1450', 0], keyA: ['#ff9fd8', 1.4, [3, -6, 2]], keyB: ['#ffb3e0', 0, [25, 14, 30]], orb: 0 },
  stage: { ambient: ['#b8a4ff', 0.12], hemi: ['#c9b6ff', '#2a1450', 0.7], keyA: ['#ff9fd8', 0.35, [3, 6, 2]], keyB: ['#ffb3e0', 0, [25, 14, 30]], orb: 0 },
  dream: { ambient: ['#8a7bff', 0.15], hemi: ['#d9ccff', '#3a1a66', 1.25], keyA: ['#ffd7b0', 1.6, [-20, 30, -60]], keyB: ['#ffb3e0', 0.9, [25, 14, 30]], orb: 1 },
  // Night: a soft moonlit key from the side and a violet rim from behind, so the island stays dim
  // and the butterfly (which carries its own light) stands out.
  night: { ambient: ['#9d8ae6', 0.22], hemi: ['#5a4aa8', '#0c0620', 0.14], keyA: ['#ffe9f6', 0.75, [-3.5, 1.6, 1.2]], keyB: ['#8f6bff', 1.6, [1.5, 2, -5]], orb: 0 },
}

const c = new THREE.Color()
function colorTo(tl: gsap.core.Timeline, col: THREE.Color, hex: string, d: number, at: gsap.Position) {
  c.set(hex)
  tl.to(col, { r: c.r, g: c.g, b: c.b, duration: d, ease: 'sine.inOut' }, at)
}

export function setLighting(p: LightPreset) {
  lighting.ambient.color.set(p.ambient[0]); lighting.ambient.intensity = p.ambient[1]
  lighting.hemi.sky.set(p.hemi[0]); lighting.hemi.ground.set(p.hemi[1]); lighting.hemi.intensity = p.hemi[2]
  lighting.keyA.color.set(p.keyA[0]); lighting.keyA.intensity = p.keyA[1]; lighting.keyA.dir.set(...p.keyA[2])
  lighting.keyB.color.set(p.keyB[0]); lighting.keyB.intensity = p.keyB[1]; lighting.keyB.dir.set(...p.keyB[2])
  lighting.orb = p.orb
}

/** Blend the whole rig toward a preset inside a timeline. */
export function tweenLighting(tl: gsap.core.Timeline, p: LightPreset, d: number, at: gsap.Position = 0) {
  colorTo(tl, lighting.ambient.color, p.ambient[0], d, at)
  colorTo(tl, lighting.hemi.sky, p.hemi[0], d, at)
  colorTo(tl, lighting.hemi.ground, p.hemi[1], d, at)
  colorTo(tl, lighting.keyA.color, p.keyA[0], d, at)
  colorTo(tl, lighting.keyB.color, p.keyB[0], d, at)
  const [ax, ay, az] = p.keyA[2]
  const [bx, by, bz] = p.keyB[2]
  tl.to(lighting.keyA.dir, { x: ax, y: ay, z: az, duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting.keyB.dir, { x: bx, y: by, z: bz, duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting.ambient, { intensity: p.ambient[1], duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting.hemi, { intensity: p.hemi[2], duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting.keyA, { intensity: p.keyA[1], duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting.keyB, { intensity: p.keyB[1], duration: d, ease: 'sine.inOut' }, at)
  tl.to(lighting, { orb: p.orb, duration: d, ease: 'sine.inOut' }, at)
}

export function killLightingTweens() {
  gsap.killTweensOf([lighting, lighting.ambient, lighting.hemi, lighting.keyA, lighting.keyB, lighting.keyA.dir, lighting.keyB.dir,
    lighting.ambient.color, lighting.hemi.sky, lighting.hemi.ground, lighting.keyA.color, lighting.keyB.color])
}

export function resetLighting() {
  setLighting(LIGHTS.space)
  lighting.accent = 0
}
