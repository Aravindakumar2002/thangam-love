import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import '@fontsource/cormorant-garamond/latin-600.css'
import '@fontsource/dancing-script/latin-400.css'
import '@fontsource/dancing-script/latin-600.css'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { hasWebGL } from '../lib/webgl'
import { detectTier } from '../lib/quality'
import { useSettings } from '../state/settingsStore'
import { score } from '../phase2/audio/loveScore'
import { celeb, useCeleb } from './celebStore'
import { blowCandles, openGift, setCalm, skipCinematic, startCelebration, stopFlow } from './flow'
import * as flow from './flow'
import { CANDLES, fx, view } from './fx'
import { celebQuality } from './three/quality3'
import { Captions } from './ui/Captions'
import { Letter } from './ui/Letter'
import { FinalWords } from './ui/FinalWords'
import { FlatCelebration } from './ui/FlatCelebration'
import './celebration.css'

export const loadCelebrationCanvas = () => import('./three/CelebrationCanvas')
const CelebrationCanvas = lazy(loadCelebrationCanvas)
// Phase 4 (the eternal moment) continues in this same world; its code is fetched during the finale.
const loadEternal = () => import('../phase4/Eternal')
const Eternal = lazy(() => loadEternal().then((m) => ({ default: m.Eternal })))

/** `?chapter=eternal` opens Phase 4 directly (handy for testing). */
const chapterParam = () => new URLSearchParams(location.search).get('chapter')
const startInEternal = () => chapterParam() === 'eternal' || chapterParam() === 'gang'

export interface CelebrationProps {
  /** Called once the celebration is ready to be seen (the host fades Phase 2 away). */
  onShown?: () => void
  /** Start the whole site again from Phase 1. */
  onReplayAll?: () => void
}

/**
 * Writes the per-frame values the page itself shows (the doorway flash, and the 2D fallback's
 * animation) as CSS variables: one small rAF loop, no React renders.
 */
function useCssBridge(root: React.RefObject<HTMLDivElement | null>, flat: boolean) {
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = root.current
      if (!el) return
      el.style.setProperty('--flash', fx.flash.toFixed(3))
      if (!flat) return
      el.style.setProperty('--doors', fx.doors.toFixed(3))
      el.style.setProperty('--light', fx.light.toFixed(3))
      for (let i = 0; i < CANDLES; i++) el.style.setProperty(`--f${i}`, (fx.flames[i] ?? 1).toFixed(3))
      el.style.setProperty('--ribbon', fx.ribbon.toFixed(3))
      el.style.setProperty('--lid', fx.lid.toFixed(3))
      el.style.setProperty('--glow', fx.giftGlow.toFixed(3))
      el.style.setProperty('--rise', fx.rise.toFixed(3))
      el.style.setProperty('--name', fx.name.toFixed(3))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [root, flat])
}

/**
 * PHASE 3 — THE ULTIMATE BIRTHDAY CELEBRATION.
 * Continues from the end of Phase 2 inside the same host, so the music never restarts:
 * the castle → the cake (tap to blow) → the gift (tap to open) → the letter → the sky finale.
 */
export function Celebration({ onShown, onReplayAll }: CelebrationProps) {
  const [webglOk] = useState(hasWebGL)
  const [failed, setFailed] = useState<string | null>(null)
  const qualityPref = useSettings((s) => s.qualityPref)
  const calm = useSettings((s) => s.reducedMotion)
  const quality = useMemo(() => celebQuality(qualityPref === 'auto' ? detectTier() : qualityPref), [qualityPref])
  const webgl = webglOk && !failed
  const ready = useCeleb((s) => s.ready)
  const scene = useCeleb((s) => s.scene)
  const prompt = useCeleb((s) => s.prompt)
  const letter = useCeleb((s) => s.letter)
  const finalStep = useCeleb((s) => s.finalStep)
  const root = useRef<HTMLDivElement>(null)
  const started = useRef(false)

  useEffect(() => setCalm(calm), [calm])
  useCssBridge(root, !webgl)

  const begin = useCallback(() => {
    if (started.current) return
    started.current = true
    onShown?.()
    if (startInEternal()) {
      // a remount (StrictMode, or the flat page mounting twice) must not start the chapter again
      if (celeb.get().eternalWanted) return
      celeb.set({ ready: true, eternalWanted: true })
      // ?chapter=gang opens the bonus scrapbook over Phase 4's final screen
      if (chapterParam() === 'gang') void loadEternal().then((m) => { m.startEternalAtEnd(); m.openGang() })
      else void loadEternal().then((m) => m.startEternal({ direct: true }))
      return
    }
    startCelebration()
  }, [onShown])

  // without WebGL there is nothing to compile: start straight away
  useEffect(() => { if (!webgl) begin() }, [webgl, begin])
  useEffect(() => {
    const onResize = () => { view.aspect = window.innerWidth / Math.max(1, window.innerHeight) }
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])
  useEffect(() => () => { stopFlow(); score.setMood('journey'); score.setLevel(1); started.current = false }, [])
  // as the finale's last words appear, fetch Phase 4 and let its world mount and compile behind them
  useEffect(() => {
    if (scene === 'sky' && finalStep >= 4) {
      celeb.set({ eternalWanted: true })
      void loadEternal()
    }
  }, [scene, finalStep])
  const continueToEternal = useCallback(() => {
    celeb.set({ eternalWanted: true })
    void loadEternal().then((m) => m.startEternal())
  }, [])
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __celeb?: unknown }).__celeb = { celeb, fx, flow }
  }, [])

  // Enter / Space answer the prompts too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Enter' && e.key !== ' ') return
      const p = celeb.get().prompt
      if (p === 'blow') { e.preventDefault(); blowCandles() }
      else if (p === 'gift') { e.preventDefault(); openGift() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const onFail = useCallback((r: string) => { console.warn('[Celebration] 3D unavailable, using 2D:', r); setFailed(r) }, [])
  const tap = () => { if (prompt === 'blow') blowCandles(); else if (prompt === 'gift') openGift() }
  const cinematic = ready && !prompt && !letter && !(scene === 'sky' && finalStep >= 0) && scene !== 'eternal'
  const eternalWanted = useCeleb((s) => s.eternalWanted)

  return (
    <div ref={root} className={`celeb celeb--${scene} ${webgl ? '' : 'celeb--flat'} ${calm ? 'celeb--calm' : ''}`}>
      {webgl ? (
        <ErrorBoundary onError={onFail}>
          <Suspense fallback={null}>
            <CelebrationCanvas quality={quality} onReady={begin} onFail={onFail} />
          </Suspense>
        </ErrorBoundary>
      ) : (
        <FlatCelebration calm={calm} lite={quality.tier === 'low'} />
      )}
      <div className="celeb-flash" aria-hidden="true" />
      <Captions />
      {prompt && (
        <button className={`celeb-tap celeb-tap--${prompt}`} onClick={tap} aria-label={prompt === 'blow' ? 'Blow out the candles' : 'Open the gift'}>
          <span className="celeb-tap__hint">
            <span className="celeb-tap__ring" aria-hidden="true" />
            {prompt === 'blow' ? 'Tap to blow out the candles' : 'Tap the gift to open it'}
          </span>
        </button>
      )}
      <Letter calm={calm} />
      <FinalWords onReplayAll={onReplayAll} onContinue={continueToEternal} />
      {eternalWanted && (
        <ErrorBoundary onError={(r) => console.warn('[Celebration] Phase 4 failed to load:', r)}>
          <Suspense fallback={null}>
            <Eternal webgl={webgl} calm={calm} onReplayAll={onReplayAll} />
          </Suspense>
        </ErrorBoundary>
      )}
      {cinematic && <button className="text-btn celeb-skip" onClick={skipCinematic}>Skip ›</button>}
    </div>
  )
}
