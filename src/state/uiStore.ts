import { createStore, useStore } from '../lib/store'

/** Prompts and calls-to-action that scenes ask the HTML overlay to show. */
export type Prompt =
  | null
  | 'touchLight'
  | 'touchButterfly'
  | 'followButterflies'
  | 'explore'
  | 'welcome'

export interface UIState {
  prompt: Prompt
  /** Secondary call-to-action button (scenes decide when it is ready). */
  cta: null | 'follow' | 'continue' | 'enter' | 'finish'
  /** Screen-space light pulse (awakening touch / final transition). */
  pulse: null | { x: number; y: number; id: number }
  /** Butterfly encounter text progress: 0 hidden, 1..4 lines revealed, 5 continue button. */
  encounterStage: number
}

export const ui = createStore<UIState>({ prompt: null, cta: null, pulse: null, encounterStage: 0 })
export const useUI = <S,>(sel: (s: UIState) => S) => useStore(ui, sel)

let pulseId = 0
export function firePulse(x: number, y: number) {
  ui.set({ pulse: { x, y, id: ++pulseId } })
}

/** Imperative actions the active scene registers so the HTML overlay (and keyboard) can call them. */
export const sceneActions: {
  touchLight?: () => void
  follow?: () => void
  continue?: () => void
  enter?: () => void
  finish?: () => void
} = {}
