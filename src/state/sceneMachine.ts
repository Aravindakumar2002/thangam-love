import { createStore, useStore } from '../lib/store'

/** The explicit, typed scene state machine.
 *  awakening -> falling -> butterflies -> dreamWorld -> finalReveal -> encounter -> complete */
export const PHASES = ['awakening', 'falling', 'butterflies', 'dreamWorld', 'finalReveal', 'encounter', 'complete'] as const
export type Phase = (typeof PHASES)[number]

/** Every legal edge. Anything not listed here is rejected. "Skip intro" edges jump to finalReveal. */
const ALLOWED: Record<Phase, readonly Phase[]> = {
  awakening: ['falling', 'finalReveal'],
  falling: ['butterflies', 'finalReveal'],
  butterflies: ['dreamWorld', 'finalReveal'],
  dreamWorld: ['finalReveal'],
  finalReveal: ['encounter'],
  encounter: ['complete'],
  complete: [],
}

const NEXT: Record<Phase, Phase | null> = {
  awakening: 'falling',
  falling: 'butterflies',
  butterflies: 'dreamWorld',
  dreamWorld: 'finalReveal',
  finalReveal: 'encounter',
  encounter: 'complete',
  complete: null,
}

/**
 * Screen cover while a transition is in flight. The journey itself uses none: every part hands
 * over inside one continuous shot. Only jumps (skip) and the final hand-off to the next chapter fade.
 */
export type TransitionCover = 'none' | 'fade'

export interface MachineState {
  phase: Phase
  previous: Phase | null
  /** True from the moment a transition is requested until the new phase commits. */
  transitioning: boolean
  cover: TransitionCover
  /** Incremented on every committed phase — handy as a React key. */
  epoch: number
}

export const machine = createStore<MachineState>({
  phase: 'awakening',
  previous: null,
  transitioning: false,
  cover: 'none',
  epoch: 0,
})

let pending: number | null = null

export interface TransitionOptions {
  to?: Phase
  /** Seconds before the phase commits (the outgoing part keeps playing meanwhile). */
  hold?: number
  cover?: TransitionCover
}

/**
 * Request a transition away from `from`. Deterministic and idempotent:
 * it is ignored unless `from` is the current phase and no other transition is in flight.
 * Returns true only for the single call that wins.
 */
export function transition(from: Phase, opts: TransitionOptions = {}): boolean {
  const s = machine.get()
  const to = opts.to ?? NEXT[from]
  if (!to || s.phase !== from || s.transitioning) return false
  if (!ALLOWED[from].includes(to)) {
    if (import.meta.env.DEV) console.warn(`[sceneMachine] illegal transition ${from} -> ${to}`)
    return false
  }
  const cover = opts.cover ?? 'none'
  const hold = opts.hold ?? 0
  machine.set({ transitioning: true, cover })
  const commit = () => {
    pending = null
    machine.set((st) => ({ phase: to, previous: from, transitioning: false, cover, epoch: st.epoch + 1 }))
    // After a jump, let the new framing render under the cover first, then lift it. The CSS fade runs on the compositor, so it stays smooth even during a hitch.
    const lift = () => { if (!machine.get().transitioning) machine.set({ cover: 'none' }) }
    window.setTimeout(() => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(lift))), 60)
  }
  // Wall-clock timer: the commit must never stall even if the animation clock is starved
  // (GSAP lag-smoothing nearly freezes time at very low frame rates).
  if (hold > 0) pending = window.setTimeout(commit, hold * 1000)
  else commit()
  return true
}

export const SKIPPABLE: readonly Phase[] = ['awakening', 'falling', 'butterflies', 'dreamWorld', 'encounter']

export function skipIntro(): boolean {
  const { phase } = machine.get()
  if (!SKIPPABLE.includes(phase)) return false
  // Inside the butterfly encounter, skip finishes the entrance. From the dream world the arrival
  // is right ahead, so it simply flies there; from the opening it fades to the arrival.
  if (phase === 'encounter') return transition(phase, { to: 'complete', cover: 'fade', hold: 1.2 })
  if (phase === 'dreamWorld') return transition(phase, { to: 'finalReveal', cover: 'none', hold: 0 })
  return transition(phase, { to: 'finalReveal', cover: 'fade', hold: 0.9 })
}

/** Restart from the beginning (used by "replay"). */
export function resetMachine() {
  if (pending !== null) window.clearTimeout(pending)
  pending = null
  machine.set((s) => ({ phase: 'awakening', previous: null, transitioning: false, cover: 'none', epoch: s.epoch + 1 }))
}

export const usePhase = () => useStore(machine, (s) => s.phase)
export const useTransitioning = () => useStore(machine, (s) => s.transitioning)
export const useCover = () => useStore(machine, (s) => s.cover)
export const useEpoch = () => useStore(machine, (s) => s.epoch)
