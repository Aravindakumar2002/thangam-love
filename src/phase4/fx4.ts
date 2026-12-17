import * as THREE from 'three'
import { distanceToFit } from '../phase3/fx'

/**
 * Mutable cinematic values for Phase 4. GSAP timelines (flow4.ts) tween these plain objects and
 * the 3D components (and the 2D fallback, through CSS variables) read them every frame.
 *
 * Phase 4 happens in the same world as Phase 3: the castle stays where it is, and the final
 * chapter takes place out toward the sunrise, on a small sanctuary island beyond it.
 */
export const PLACES4 = {
  /** The sanctuary island where the wish tree grows. */
  island: new THREE.Vector3(0, 24, -265),
  islandRadius: 11,
  /** Foot of the wish tree (on the island's meadow). */
  tree: new THREE.Vector3(0, 27, -265),
  treeHeight: 15,
  /** The glass heart, floating above and behind the tree. */
  heart: new THREE.Vector3(0, 58, -282),
  /** The heart-shaped constellation her wish draws (centre of the heart curve). */
  constellation: new THREE.Vector3(0, 66, -286),
  /** Where her name forms out of butterflies and light. */
  name: new THREE.Vector3(0, 68, -256),
}

/** Width of the glass heart. */
export const HEART_W = 13
/** Width of the constellation heart (it encloses the tree, the glass heart and the name). */
export const CONST_W = 150
/** Width of the name "HARSU ♥". */
export const NAME_W = 112

/** Direction of the rising sun (low on the horizon, ahead and to the right of the island). Phase 3's sky uses the same. */
export const SUN_DIR = new THREE.Vector3(0.62, 0.06, -1).normalize()

export const fx4 = {
  // ---- the glass heart ----
  /** Glass heart appears (0 → 1) and later dissolves (→ 0). */
  heart: 0,
  /** The heart's inner light. */
  heartGlow: 0,
  /** Light particles gathering inside the heart: 0 scattered → 1 formed. */
  dust: 0,
  dustAlpha: 0,
  /** The heart's light becomes her name (0 heart → 1 name). */
  dustMorph: 0,
  /** Photographs floating in the heart (0 hidden → 1 shown). */
  photos: 0,
  // ---- the wish ----
  /** Wish tree and its stars light up. */
  tree: 0,
  /** Flight of the chosen star: 0 on its branch · 1 lifted · 2 near her · 3 at the sky · 4 heart traced. */
  flight: 0,
  /** Constellation glow once traced (pulses). */
  constGlow: 0,
  // ---- the reveal ----
  /** Butterflies fly in and form her name (0 → 1). */
  nameForm: 0,
  /** Soft darkening of the world behind the message (CSS). */
  dim: 0,
  /** While true every Phase 4 object renders (so its shaders get compiled before use). */
  warm: false,
}

/** The chosen star's journey (positions are filled in by the 3D world when she taps). */
export const wish = {
  /** Index of the chosen star (-1 none). */
  index: -1,
  from: new THREE.Vector3(),
  /** A point just in front of the camera, captured at the moment she taps. */
  near: new THREE.Vector3(),
}

export function resetFx4() {
  Object.assign(fx4, { heart: 0, heartGlow: 0, dust: 0, dustAlpha: 0, dustMorph: 0, photos: 0, tree: 0, flight: 0, constGlow: 0, nameForm: 0, dim: 0 })
  wish.index = -1
}

/**
 * Hooks into the 3D world (null without WebGL). `pick` finds the wish star nearest a tap (in
 * screen pixels) and records the flight's start; `pickDefault` chooses one without a position.
 */
export const hooks4 = {
  pick: null as null | ((clientX: number, clientY: number) => number),
}

// ------------------------------------------------------------------ camera shots, fitted per screen
const portrait = (aspect: number) => aspect < 0.75

/** Close on the glass heart, a little low in frame so the words above have room. */
export function heartShot(aspect: number, pos: THREE.Vector3, look: THREE.Vector3, side = 0) {
  const h = PLACES4.heart
  const dist = Math.max(22, distanceToFit(HEART_W * 1.3, portrait(aspect) ? 0.92 : 0.5, aspect))
  pos.set(h.x + side * dist * 0.22, h.y + 1.2, h.z + dist)
  look.set(h.x, h.y + (portrait(aspect) ? 2.2 : 3), h.z)
}

/** The wish tree, with the glass heart glowing above it. */
export function treeShot(aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const t = PLACES4.tree
  // the tree in the lower part of the frame, the glass heart glowing above it
  const dist = Math.max(46, distanceToFit(19, portrait(aspect) ? 0.9 : 0.36, aspect))
  pos.set(t.x, t.y + 12, t.z + dist)
  look.set(t.x, t.y + 15.5, t.z)
}

/** Wide enough for the whole constellation heart as her wish draws it. */
export function skyShot4(aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  const c = PLACES4.constellation
  const dist = Math.max(185, distanceToFit(CONST_W * 1.12, portrait(aspect) ? 0.96 : 0.62, aspect))
  pos.set(c.x, c.y - 14, c.z + dist)
  look.set(c.x, c.y - 6, c.z)
}

/** The eternal reveal: the castle below, the island, the constellation and her name above. */
export function finalShot(aspect: number, pos: THREE.Vector3, look: THREE.Vector3) {
  // far back and a little above: the castle sits at the tip of the heart, the island inside it
  const c = PLACES4.constellation
  const dist = Math.max(436, distanceToFit(CONST_W * 1.18, portrait(aspect) ? 1 : 0.6, aspect))
  pos.set(c.x, c.y + 4, c.z + dist)
  look.set(c.x, c.y - 12, c.z)
}
