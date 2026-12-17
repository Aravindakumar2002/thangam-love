import { love } from './loveStore'
import { score } from './audio/loveScore'
import { MEMORIES } from './memories'
import { directorHooks } from './director'

const last = () => MEMORIES.length - 1

/** Continue: the current frame turns into light and the camera travels on. */
export function next() {
  const s = love.get()
  if (s.stage !== 'journey' || s.moving || s.viewer) return
  if (s.station >= last()) { startFinale(); return }
  love.set({ target: s.station + 1, moving: true })
  score.sparkle(1.8)
  score.setEnergy((s.station + 1) / MEMORIES.length)
}

/** Go back to the previous memory. */
export function back() {
  const s = love.get()
  if (s.stage !== 'journey' || s.moving || s.viewer || s.station <= 0) return
  love.set({ target: s.station - 1, moving: true })
  score.chime('soft')
}

/** Called by the Director (or the 2D fallback) when the camera parks at a station. */
export function arrive(i: number) {
  love.set((s) => ({ station: i, target: i, moving: false, stage: s.stage === 'intro' ? 'journey' : s.stage, seen: s.seen.map((v, k) => v || k === i) }))
  score.chime('open')
}

export function openViewer() {
  const s = love.get()
  if (s.stage !== 'journey' || s.moving || s.station < 0) return
  love.set({ viewer: true })
  score.chime('soft')
}

export function closeViewer() {
  if (!love.get().viewer) return
  love.set({ viewer: false })
  score.chime('close')
}

/** Skip the opening flight (the camera hurries to the first memory). */
export function skipIntro() {
  if (love.get().stage !== 'intro') return
  directorHooks.skipIntro?.()
}

/** The final reveal, reachable from anywhere (also the "skip to the end" control). */
export function startFinale() {
  const s = love.get()
  if (s.stage === 'finale') return
  love.set({ stage: 'finale', viewer: false, moving: true, finaleReady: false, finaleStep: -1 })
  score.crescendo()
  score.sparkle(2.4)
}

/** Called when the finale camera has arrived and the heart is forming. */
export function finaleArrived() {
  if (love.get().stage === 'finale') love.set({ finaleReady: true, moving: false })
}

/** "Relive our memories": start the journey again from the entry. */
export function relive() {
  if (love.get().stage !== 'finale') return
  love.set((s) => ({ stage: 'intro', station: -1, target: 0, moving: false, viewer: false, finaleReady: false, finaleStep: -1, run: s.run + 1 }))
  score.calm()
  score.setEnergy(0)
}
