import { createStore, useStore } from '../lib/store'

/** The five scenes of the final chapter, in order. */
export type EternalScene = 'silence' | 'heart' | 'message' | 'wish' | 'reveal'

export interface EternalState {
  /** Phase 4 is playing (Phase 3's own overlays step aside). */
  active: boolean
  scene: EternalScene
  /** Phase 4's 3D additions are mounted and their shaders compiled (always true without WebGL). */
  worldReady: boolean
  /** The message is on screen. */
  message: boolean
  /** Waiting for her to tap a star on the wish tree. */
  wishPrompt: boolean
  /** Index of the star she chose (-1 none yet). */
  wished: number
  /**
   * Final reveal: -1 not yet, 0 and 1 the two lines, 2 "Thank you for being YOU",
   * 3 "Happy Birthday, My Love", 4 the keepsake and replay buttons.
   */
  finalStep: number
  /** The keepsake page is open over the final scene. */
  keepsake: boolean
  /** Bumped on every replay so scenes restart cleanly. */
  run: number
}

export const initialEternalState = (): EternalState => ({
  active: false,
  scene: 'silence',
  worldReady: false,
  message: false,
  wishPrompt: false,
  wished: -1,
  finalStep: -1,
  keepsake: false,
  run: 0,
})

/** Low-frequency state only. Per-frame values live in `fx4` (see fx4.ts). */
export const eternal = createStore<EternalState>(initialEternalState())
export const useEternal = <S,>(sel: (s: EternalState) => S) => useStore(eternal, sel)
