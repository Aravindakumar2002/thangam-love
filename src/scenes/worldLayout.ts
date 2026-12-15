import * as THREE from 'three'

/** Fixed layout of the Dream Dimension, shared by DreamWorldScene and FinalRevealScene. */
export interface IslandSpec {
  pos: [number, number, number]
  radius: number
  seed: number
  flowers?: number
  waterfall?: boolean
  hero?: boolean
}

export const ISLANDS: IslandSpec[] = [
  { pos: [0, -3, -34], radius: 5, seed: 11, flowers: 4, hero: true },
  { pos: [-14, 2, -50], radius: 4.2, seed: 2, flowers: 2, waterfall: true },
  { pos: [17, -1, -56], radius: 5.2, seed: 3, flowers: 2, waterfall: true },
  { pos: [-9.5, -6.5, -20], radius: 2.6, seed: 4, flowers: 1 },
  { pos: [11, 4, -27], radius: 2.3, seed: 5 },
  { pos: [-27, 7, -82], radius: 7, seed: 6, waterfall: true, flowers: 2 },
  { pos: [30, 10, -98], radius: 8, seed: 7, flowers: 1 },
  { pos: [5, 16, -125], radius: 9, seed: 8, waterfall: true },
  { pos: [7.5, -2.5, -7], radius: 1.5, seed: 9 },
  { pos: [-42, -5, -62], radius: 5, seed: 10, waterfall: true },
  { pos: [-5, 9, -40], radius: 1.8, seed: 12 },
]

export const HERO_ISLAND = new THREE.Vector3(...ISLANDS[0].pos)
/** The magical light hovering over the hero island. */
export const ORB = HERO_ISLAND.clone().add(new THREE.Vector3(0, 2.6, 0))

/** Camera framing for the wide reveal. */
export const OVERVIEW = {
  position: new THREE.Vector3(0, 3.2, 15),
  target: new THREE.Vector3(0, 0.5, -40),
}

/** The butterfly pathway leading the eye to the hero island. */
export const BUTTERFLY_PATH = new THREE.CatmullRomCurve3([
  new THREE.Vector3(1.5, 2.5, 9),
  new THREE.Vector3(-2.5, 1.2, -2),
  new THREE.Vector3(3, 0.5, -14),
  new THREE.Vector3(-1.5, 0.8, -24),
  ORB.clone().add(new THREE.Vector3(0, 0.6, 2)),
])

/** Free-floating crystal formations drifting between the islands. */
export const CRYSTALS: { pos: [number, number, number]; size: number }[] = [
  { pos: [-5.5, 2.2, -14], size: 0.8 },
  { pos: [8, 1.5, -40], size: 1.1 },
  { pos: [-18, 9, -60], size: 1.6 },
  { pos: [21, 6, -74], size: 1.8 },
  { pos: [4.5, 5.5, -22], size: 0.6 },
  { pos: [-11, -2, -36], size: 1.0 },
]

/**
 * ONE WORLD, ONE SHOT. Every part of the journey lives in the same space:
 *  - deep space and the light you touch, high above,
 *  - the butterflies' sea of clouds below it (you fall straight down onto it),
 *  - the Dream Dimension below the clouds (you dive through them into it),
 *  - the butterfly encounter on Harsu's island, where the light was.
 */
export const SPACE = new THREE.Vector3(0, 220, 72)
export const STAGE = new THREE.Vector3(0, 60, 30)
/** Where the fall comes to rest: just above the butterflies' cloud sea. */
export const STAGE_CAMERA = STAGE.clone().add(new THREE.Vector3(0, 1.4, 9.5))
export const STAGE_TARGET = STAGE.clone().add(new THREE.Vector3(0, -0.4, 0))
