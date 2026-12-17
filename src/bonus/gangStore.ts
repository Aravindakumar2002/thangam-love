import { createStore, useStore } from '../lib/store'

export interface GangState {
  /** The scrapbook is open over the final birthday screen. */
  open: boolean
  /** It fully covers the screen, so the 3D universe underneath can stop drawing. */
  covered: boolean
  /** It has opened once already this visit (it only opens by itself the first time). */
  seen: boolean
}

export const gang = createStore<GangState>({ open: false, covered: false, seen: false })
export const useGang = <S,>(sel: (s: GangState) => S) => useStore(gang, sel)

export const openGang = () => gang.set({ open: true, seen: true })
