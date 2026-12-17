import { createStore, useStore } from '../lib/store'

/** The five scenes of the celebration, in order; then 'eternal' while Phase 4 plays in this world. */
export type CelebScene = 'castle' | 'cake' | 'gift' | 'letter' | 'sky' | 'eternal'

/** What the visitor can do right now (drives the tap hint and what a tap means). */
export type CelebPrompt = 'blow' | 'gift' | null

export interface Caption {
  /** Changes for every new caption so the overlay can cross-fade. */
  id: number
  text: string
  /** 'title' is the big cinematic line, 'line' the gentle lower-third. */
  kind: 'title' | 'line'
}

export interface CelebState {
  scene: CelebScene
  /** The 3D world has compiled and is ready to be shown. */
  ready: boolean
  caption: Caption | null
  prompt: CelebPrompt
  candlesOut: boolean
  giftOpen: boolean
  /** The letter is on screen. */
  letter: boolean
  /** Final reveal step: -1 not yet, 0..3 the four lines, 4 "Happy birthday", 5 end buttons. */
  finalStep: number
  /** Bumped on every replay so scenes restart cleanly. */
  run: number
  /** Phase 4's code and 3D additions are wanted (fetched and compiled while the finale plays). */
  eternalWanted: boolean
}

export const initialCelebState = (): CelebState => ({
  scene: 'castle',
  ready: false,
  caption: null,
  prompt: null,
  candlesOut: false,
  giftOpen: false,
  letter: false,
  finalStep: -1,
  run: 0,
  eternalWanted: false,
})

/** Low-frequency state only. Per-frame values live in `fx` / `rig3` (see fx.ts). */
export const celeb = createStore<CelebState>(initialCelebState())
export const useCeleb = <S,>(sel: (s: CelebState) => S) => useStore(celeb, sel)

let captionId = 0
export function say(text: string, kind: Caption['kind'] = 'line') { celeb.set({ caption: { id: ++captionId, text, kind } }) }
export function hush() { celeb.set({ caption: null }) }
