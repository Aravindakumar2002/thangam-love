import { createStore, useStore } from '../lib/store'

/**
 * Phase 2 flow (one continuous journey):
 *   intro   — the camera enters the universe, butterflies lead the way to the first memory
 *   journey — parked at a memory station, or travelling to the next one
 *   finale  — memories gather into a heart, then the birthday reveal
 */
export type LoveStage = 'intro' | 'journey' | 'finale'

export interface LoveState {
  stage: LoveStage
  /** Station the camera is parked at (-1 before the first one). */
  station: number
  /** Station the camera is heading to (equals `station` while parked). */
  target: number
  /** True while the camera travels. */
  moving: boolean
  /** Full-screen view of the current memory is open. */
  viewer: boolean
  /** Which memories have been reached. */
  seen: readonly boolean[]
  /** True once the 3D world (or 2D fallback) is ready to show. */
  ready: boolean
  /** Finale: the camera has arrived and the heart is forming; messages can start. */
  finaleReady: boolean
  /** Index of the finale message currently on screen (-1 = none yet). */
  finaleStep: number
  /** Increments when the journey restarts from the first memory ("Relive our memories"). */
  run: number
}

export const initialLoveState = (count: number): LoveState => ({
  stage: 'intro',
  station: -1,
  target: 0,
  moving: false,
  viewer: false,
  seen: Array.from({ length: count }, () => false),
  ready: false,
  finaleReady: false,
  finaleStep: -1,
  run: 0,
})

export const love = createStore<LoveState>(initialLoveState(0))

export const useLove = <S,>(sel: (s: LoveState) => S) => useStore(love, sel)

/** Fresh story state. Called by the host before the chapter mounts (never during a render). */
export function resetLove(count: number) { love.set(initialLoveState(count)) }
