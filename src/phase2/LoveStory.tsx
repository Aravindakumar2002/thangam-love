import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { hasWebGL } from '../lib/webgl'
import { detectTier } from '../lib/quality'
import { audio } from '../lib/audio'
import { settings, useSettings } from '../state/settingsStore'
import { love, resetLove, useLove } from './loveStore'
import { arrive, back, finaleArrived, next, skipIntro } from './actions'
import { score } from './audio/loveScore'
import { cam, directorHooks, scene2 } from './director'
import { MEMORIES } from './memories'
import { MemoryViewer } from './ui/MemoryViewer'
import { JourneyOverlay } from './ui/JourneyOverlay'
import { FlatStage } from './ui/FlatStage'
import { journeyQuality } from './three/journeyQuality'
import { FinaleOverlay } from './ui/FinaleOverlay'
import './love.css'

// three.js scene for this chapter loads in its own chunk (prefetched by App while Phase 1 plays).
export const loadJourneyCanvas = () => import('./three/JourneyCanvas')
const JourneyCanvas = lazy(loadJourneyCanvas)
// Phase 3 (the birthday celebration) continues inside this same host, so the music never restarts.
export const loadCelebration = () => import('../phase3/Celebration')
const Celebration = lazy(() => loadCelebration().then((m) => ({ default: m.Celebration })))

/** `?chapter=celebration` opens Phase 3 directly, `?chapter=eternal` Phase 4 (handy for testing). */
const startInCelebration = () => ['celebration', 'eternal', 'gang'].includes(new URLSearchParams(location.search).get('chapter') ?? '')

export interface LoveStoryProps {
  /** Start the whole site again from the Phase 1 entrance. */
  onReplay?: () => void
}

/** Starts / follows the score. The AudioContext is only created after the visitor has interacted. */
function useScore(lite: boolean) {
  const soundOn = useSettings((s) => s.soundOn)
  const musicOn = useSettings((s) => s.musicOn)

  useEffect(() => {
    // Phase 1's soundscape fades out as this chapter's music fades in.
    audio.release(2.5)
    const s = settings.get()
    // The visitor has already tapped through Phase 1, so the browser allows audio now.
    if (s.audioStarted && s.soundOn) score.start({ muted: false, musicOn: s.musicOn, lite })
    // Some browsers still need a fresh gesture: resume (or start) on the first tap.
    const onGesture = () => {
      const st = settings.get()
      if (!st.soundOn) return
      if (!score.started) { score.start({ muted: false, musicOn: st.musicOn, lite }); settings.set({ audioStarted: true }) }
      else score.resume()
    }
    window.addEventListener('pointerdown', onGesture)
    window.addEventListener('keydown', onGesture)
    const onVis = () => (document.visibilityState === 'hidden' ? score.suspend() : score.resume())
    document.addEventListener('visibilitychange', onVis)
    return () => {
      window.removeEventListener('pointerdown', onGesture)
      window.removeEventListener('keydown', onGesture)
      document.removeEventListener('visibilitychange', onVis)
      score.dispose(1.2)
    }
  }, [lite])

  useEffect(() => { score.setMuted(!soundOn) }, [soundOn])
  useEffect(() => { score.setMusic(musicOn) }, [musicOn])
}

/** One visible control for the chapter's music: mute / unmute. */
function MusicButton({ lite }: { lite: boolean }) {
  const on = useSettings((s) => s.soundOn && s.musicOn)
  const toggle = () => {
    if (on) { settings.set({ soundOn: false }); return }
    settings.set({ soundOn: true, musicOn: true, audioStarted: true })
    if (!score.started) score.start({ muted: false, musicOn: true, lite })
    else score.resume()
  }
  return (
    <button className="icon-btn love-sound" onClick={toggle} aria-pressed={on} aria-label={on ? 'Mute music' : 'Play music'} title={on ? 'Mute music' : 'Play music'}>
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true">
        <path d="M4 9.5h3.2L12 5.5v13l-4.8-4H4z" fill="currentColor" />
        {on ? (
          <>
            <path d="M15.5 8.8a4.5 4.5 0 0 1 0 6.4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M18 6.3a8 8 0 0 1 0 11.4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" opacity="0.7" />
          </>
        ) : (
          <path d="M16 9.5l5 5m0-5l-5 5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  )
}

/** Swipe left = continue, swipe right = back. Taps stay taps (they open the memory). */
function useSwipe(disabled: boolean) {
  const start = useRef<{ x: number; y: number; id: number } | null>(null)
  const onPointerDown = (e: React.PointerEvent) => {
    if ((e.target as HTMLElement).closest('button')) return
    start.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
  }
  const onPointerUp = (e: React.PointerEvent) => {
    const s0 = start.current
    start.current = null
    if (!s0 || s0.id !== e.pointerId || disabled) return
    const dx = e.clientX - s0.x, dy = e.clientY - s0.y
    if (Math.abs(dx) < 60 || Math.abs(dx) < Math.abs(dy) * 1.4) return
    const st = love.get()
    if (st.viewer) return
    if (st.stage === 'intro') { if (dx < 0) skipIntro(); return }
    if (dx < 0) next(); else back()
  }
  return { onPointerDown, onPointerUp, onPointerCancel: () => { start.current = null } }
}

/** Without WebGL there is no camera to travel: the same journey plays as 2D scenes. */
function useFlatDirector(active: boolean, calm: boolean) {
  useEffect(() => {
    if (!active) return
    love.set({ ready: true })
    let timer = 0
    const schedule = (fn: () => void, ms: number) => { window.clearTimeout(timer); timer = window.setTimeout(fn, ms) }
    let prev = love.get()
    const onChange = () => {
      const s = love.get()
      const p = prev
      prev = s
      if (s.stage === 'intro' && (p.run !== s.run || !p.ready || p.stage !== 'intro')) schedule(() => arrive(0), calm ? 900 : 4200)
      else if (s.stage === 'journey' && s.moving && s.target !== s.station && p.target !== s.target) schedule(() => arrive(s.target), calm ? 300 : 1100)
      else if (s.stage === 'finale' && p.stage !== 'finale') schedule(finaleArrived, calm ? 300 : 1600)
    }
    prev = { ...love.get(), ready: false }
    onChange()
    const unsub = love.subscribe(onChange)
    // the skip button in 2D simply arrives at the first memory now
    directorHooks.skipIntro = () => { if (love.get().stage === 'intro') schedule(() => arrive(0), 0) }
    return () => { unsub(); window.clearTimeout(timer); directorHooks.skipIntro = null }
  }, [active, calm])
}

/**
 * PHASE 2 — HARSU: OUR LOVE STORY.
 * One continuous journey (three.js): the camera enters the universe, travels from memory to
 * memory through gardens, moonlight, sunset and floating islands, and ends at a heart of
 * memories with the birthday reveal. Plays in 2D when WebGL is unavailable.
 */
/** Call before mounting the chapter (outside React rendering). */
export function resetLoveStory() { resetLove(MEMORIES.length) }

export function LoveStory({ onReplay }: LoveStoryProps) {
  const [webglOk] = useState(hasWebGL)
  const [failed, setFailed] = useState<string | null>(null)
  const qualityPref = useSettings((s) => s.qualityPref)
  const calm = useSettings((s) => s.reducedMotion)
  const quality = useMemo(() => journeyQuality(qualityPref === 'auto' ? detectTier() : qualityPref), [qualityPref])
  const lite = quality.tier === 'low'
  const webgl = webglOk && !failed
  const ready = useLove((s) => s.ready)
  const stage = useLove((s) => s.stage)
  // Phase 3: 'off' → 'preparing' (mounted behind the finale) → 'shown' (cross-faded in) → 'only' (Phase 2 unmounted)
  const [celebration, setCelebration] = useState<'off' | 'preparing' | 'shown' | 'only'>(() => (startInCelebration() ? 'only' : 'off'))
  const phase2Alive = celebration !== 'only'
  useEffect(() => {
    if (celebration !== 'shown') return
    const id = window.setTimeout(() => setCelebration('only'), 2800)
    return () => window.clearTimeout(id)
  }, [celebration])
  // fetch Phase 3's code (and its 3D world) while the finale plays, so "Continue" never waits
  useEffect(() => { if (stage === 'finale') void loadCelebration().then((m) => m.loadCelebrationCanvas()) }, [stage])
  const onCelebrationShown = useCallback(() => setCelebration((c) => (c === 'preparing' ? 'shown' : c)), [])

  // The host resets the story before mounting (resetLoveStory); this only covers a missed reset.
  useState(() => { if (love.get().seen.length !== MEMORIES.length) resetLoveStory(); return true })
  // Dev-only handle for testing the journey from the console.
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __love?: unknown }).__love = { love, cam, scene2, score, audio } }, [])

  useFlatDirector(!webgl && phase2Alive, calm)
  useScore(lite)
  const swipe = useSwipe(celebration !== 'off')
  const onFail = useCallback((r: string) => { console.warn('[LoveStory] 3D unavailable, using 2D presentation:', r); setFailed(r) }, [])

  return (
    <div className={`love ${webgl ? '' : 'love--flat'} stage-${stage} ${celebration === 'shown' ? 'love--celebrating' : ''}`} {...swipe}>
      {!phase2Alive ? null : webgl ? (
        <ErrorBoundary onError={onFail}>
          <Suspense fallback={null}>
            <JourneyCanvas quality={quality} onFail={onFail} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <FlatStage calm={calm} lite={lite} />
      )}
      {phase2Alive && (
        <>
          <JourneyOverlay calm={calm} webgl={webgl} />
          <MemoryViewer />
          <FinaleOverlay calm={calm} onReplay={onReplay} onCelebrate={celebration === 'off' ? () => setCelebration('preparing') : undefined} cssHalo={!webgl} />
        </>
      )}
      {celebration !== 'off' && (
        <div className={`celeb-layer ${celebration !== 'preparing' ? 'is-shown' : ''}`}>
          <ErrorBoundary onError={(r) => console.warn('[LoveStory] celebration failed to load:', r)}>
            <Suspense fallback={null}>
              <Celebration onShown={onCelebrationShown} onReplayAll={onReplay} />
            </Suspense>
          </ErrorBoundary>
        </div>
      )}
      <div className="love-top-controls"><MusicButton lite={lite} /></div>
      {phase2Alive && (
        <div className={`love-veil ${ready ? 'is-off' : ''}`} aria-hidden="true">
          <p className="love-veil__text">Chapter II · Our Love Story</p>
        </div>
      )}
    </div>
  )
}
