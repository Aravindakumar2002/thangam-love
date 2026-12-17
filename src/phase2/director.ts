import * as THREE from 'three'

/**
 * Mutable per-frame state for the journey (never React state). GSAP tweens these plain objects;
 * useFrame reads them.
 */
export const cam = {
  /** Position along the journey path (curve.getPoint parameter). */
  u: 0,
  /** 0 = look along the path, 1 = look at focusPt (the memory frame). */
  focus: 0,
  focusPt: new THREE.Vector3(),
  /** How strongly the camera floats / follows the pointer (0 while travelling fast). */
  drift: 1,
}

export const scene2 = {
  /** 0..1 overall world fade-in at the start. */
  reveal: 0,
  /** Per memory: 0 = frame intact, 1 = dissolved into particles. */
  dissolve: [] as number[],
  /** 0 = frames at their stations, 1 = frames belong to the finale heart. */
  finaleMode: 0,
  /** Finale: 0..1 frames re-materialise around the camera. */
  show: 0,
  /** Finale: 0..1 frames move into the heart; heart particles converge. */
  heart: 0,
  /** Finale: 0..1 butterflies gather. */
  gather: 0,
  /** True until shaders are compiled: keeps everything visible so nothing compiles mid-journey. */
  warm: true,
}

export function resetScene2(count: number) {
  cam.u = 0
  cam.focus = 0
  cam.focusPt.set(0, 0, -30)
  cam.drift = 1
  scene2.reveal = 0
  scene2.dissolve = Array.from({ length: count }, () => 0)
  scene2.finaleMode = 0
  scene2.show = 0
  scene2.heart = 0
  scene2.gather = 0
  scene2.warm = true
}

/** Callbacks the 3D Director registers so UI actions can steer it. */
export const directorHooks = {
  skipIntro: null as null | (() => void),
}
