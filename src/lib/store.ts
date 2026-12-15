import { useSyncExternalStore } from 'react'

/** Minimal external store. Used for low-frequency state (phase, UI prompts, settings).
 *  Per-frame values never go through here — they live in mutable refs/objects. */
export interface Store<T> {
  get: () => T
  set: (patch: Partial<T> | ((s: T) => Partial<T>)) => void
  subscribe: (listener: () => void) => () => void
}

export function createStore<T extends object>(initial: T): Store<T> {
  let state = initial
  const listeners = new Set<() => void>()
  return {
    get: () => state,
    set: (patch) => {
      const p = typeof patch === 'function' ? patch(state) : patch
      let changed = false
      for (const k in p) {
        if (!Object.is(p[k], state[k])) { changed = true; break }
      }
      if (!changed) return
      state = { ...state, ...p }
      listeners.forEach((l) => l())
    },
    subscribe: (listener) => {
      listeners.add(listener)
      return () => { listeners.delete(listener) }
    },
  }
}

/** Subscribe to a selected slice. Selectors must return primitives or stable references. */
export function useStore<T, S>(store: Store<T>, selector: (s: T) => S): S {
  return useSyncExternalStore(store.subscribe, () => selector(store.get()), () => selector(store.get()))
}
