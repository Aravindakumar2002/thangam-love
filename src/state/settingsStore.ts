import { createStore, useStore } from '../lib/store'
import type { QualityTier } from '../lib/quality'

export interface SettingsState {
  /** User intent for sound. Audio itself only starts after a user gesture. */
  soundOn: boolean
  /** Background music (separate from effects). */
  musicOn: boolean
  /** Quality chosen by the visitor; 'auto' uses device detection. */
  qualityPref: 'auto' | QualityTier
  audioStarted: boolean
  reducedMotion: boolean
  orientation: 'off' | 'on' | 'denied' | 'unsupported'
  tier: QualityTier
  /** Current DPR chosen by adaptive performance. */
  dpr: number
  bloom: boolean
}

const read = (k: string) => { try { return localStorage.getItem(k) } catch { return null } }
const storedSound = read('dd.sound')
const storedMusic = read('dd.music')
const storedQuality = read('dd.quality')

export const settings = createStore<SettingsState>({
  soundOn: storedSound !== 'off',
  musicOn: storedMusic !== 'off',
  qualityPref: storedQuality === 'low' || storedQuality === 'medium' || storedQuality === 'high' ? storedQuality : 'auto',
  audioStarted: false,
  reducedMotion: typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches,
  orientation: 'off',
  tier: 'medium',
  dpr: 1,
  bloom: true,
})

settings.subscribe(() => {
  try {
    localStorage.setItem('dd.sound', settings.get().soundOn ? 'on' : 'off')
    localStorage.setItem('dd.music', settings.get().musicOn ? 'on' : 'off')
    localStorage.setItem('dd.quality', settings.get().qualityPref)
  } catch { /* private mode */ }
})

if (typeof matchMedia !== 'undefined') {
  matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', (e) => settings.set({ reducedMotion: e.matches }))
}

export const useSettings = <S,>(sel: (s: SettingsState) => S) => useStore(settings, sel)
