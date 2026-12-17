import { Suspense, lazy, useCallback, useEffect, useRef, useState } from 'react'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { score } from '../phase2/audio/loveScore'
import { fx } from '../phase3/fx'
import { useEternal, eternal } from './eternalStore'
import { devTimeline, finishMessage, makeWish, setCalm4, skipCinematic4, startEternal, stopEternal } from './flow4'
import { gang, openGang, useGang } from '../bonus/gangStore'
import { fx4 } from './fx4'
import { BIRTHDAY_LINE, MESSAGE, REVEAL_LINES, THANK_YOU, WISH_HINT } from './content'
import { FlatEternal } from './ui/FlatEternal'
import './eternal.css'

export { startEternal, startEternalAtEnd, stopEternal } from './flow4'
export { openGang } from '../bonus/gangStore'
export { eternal } from './eternalStore'

// the keepsake page is its own small chunk, fetched once the final reveal begins
export const loadKeepsake = () => import('../keepsake/Keepsake')
const Keepsake = lazy(() => loadKeepsake().then((m) => ({ default: m.Keepsake })))
// the bonus scrapbook ("Harsu & her crazy gang"), its own small chunk too
const loadGang = () => import('../bonus/Gang')
const Gang = lazy(loadGang)
/** How long the final birthday screen rests before the bonus surprise opens by itself (once). */
const GANG_AFTER_MS = 9000

const KEEPSAKE_PARAM = 'keepsake'
/** Unmount stops the chapter, deferred so React's development double-mount doesn't stop it. */
let pendingStop = 0
const hasKeepsakeParam = () => new URLSearchParams(location.search).has(KEEPSAKE_PARAM)

/** Writes Phase 4's per-frame values as CSS variables (the dimming, and the 2D fallback). */
function useCssBridge(root: React.RefObject<HTMLDivElement | null>, flat: boolean) {
  useEffect(() => {
    let raf = 0
    const tick = () => {
      raf = requestAnimationFrame(tick)
      const el = root.current
      if (!el) return
      el.style.setProperty('--dim', fx4.dim.toFixed(3))
      if (!flat) return
      el.style.setProperty('--dawn', fx.dawn.toFixed(3))
      el.style.setProperty('--heart', fx4.heart.toFixed(3))
      el.style.setProperty('--photos', fx4.photos.toFixed(3))
      el.style.setProperty('--tree', fx4.tree.toFixed(3))
      el.style.setProperty('--trace', Math.min(1, Math.max(0, fx4.flight - 3)).toFixed(3))
      el.style.setProperty('--const', fx4.constGlow.toFixed(3))
      el.style.setProperty('--name', fx4.nameForm.toFixed(3))
    }
    raf = requestAnimationFrame(tick)
    return () => cancelAnimationFrame(raf)
  }, [root, flat])
}

/** The message, line by line, with natural pauses; then Continue. */
function Message({ calm }: { calm: boolean }) {
  const on = useEternal((s) => s.message)
  const [shown, setShown] = useState(0)
  const [closing, setClosing] = useState(false)
  const scroll = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!on) { setShown(0); setClosing(false); return }
    let i = 0
    let timer = 0
    const next = () => {
      i++
      setShown(i)
      if (i >= MESSAGE.length) return
      // a pause that follows the length of the line just written, like someone speaking
      const len = MESSAGE[i - 1].length
      timer = window.setTimeout(next, (calm ? 0.55 : 1) * (1700 + len * 52))
    }
    timer = window.setTimeout(next, calm ? 400 : 900)
    return () => window.clearTimeout(timer)
  }, [on, calm])
  useEffect(() => {
    const el = scroll.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: calm ? 'auto' : 'smooth' })
  }, [shown, calm])
  if (!on && !closing) return null
  const done = shown >= MESSAGE.length
  const close = () => { setClosing(true); window.setTimeout(() => { setClosing(false); finishMessage() }, 900) }
  return (
    <section className={`e-message ${closing ? 'is-closing' : ''} ${calm ? 'e-message--calm' : ''}`} aria-live="polite" aria-label="A message only for you">
      <div className="e-message__scroll" ref={scroll}>
        {MESSAGE.map((line, i) => (
          <p key={i} className={`e-message__line ${i < shown ? 'is-in' : ''} ${i === MESSAGE.length - 1 ? 'e-message__line--last' : ''}`}>{line}</p>
        ))}
      </div>
      <div className="e-message__actions">
        {done ? (
          <button className="ghost-btn e-message__continue" onClick={close} disabled={closing}>Continue</button>
        ) : (
          <button className="text-btn" onClick={() => setShown(MESSAGE.length)}>Show the whole message</button>
        )}
      </div>
    </section>
  )
}

/** The wish: a tap anywhere chooses the star nearest to it. */
function WishPrompt() {
  const on = useEternal((s) => s.wishPrompt)
  if (!on) return null
  return (
    <button
      className="e-wish-tap"
      onClick={(e) => makeWish(e.detail === 0 ? undefined : e.clientX, e.detail === 0 ? undefined : e.clientY)}
      aria-label="Choose a star and make a wish"
    >
      <span className="celeb-tap__hint e-wish-tap__hint">
        <span className="celeb-tap__ring" aria-hidden="true" />
        {WISH_HINT}
      </span>
    </button>
  )
}

/** The words of the eternal reveal (her name itself is formed by butterflies in the world). */
function FinalLines({ onKeepsake, onReplayAll }: { onKeepsake: () => void; onReplayAll?: () => void }) {
  const scene = useEternal((s) => s.scene)
  const step = useEternal((s) => s.finalStep)
  if (scene !== 'reveal') return null
  const act = step >= 4
  return (
    <section className="e-final" aria-live="polite">
      <div className={`e-final__pair ${step >= 0 && step < 2 ? 'is-on' : ''} ${step >= 2 ? 'is-past' : ''}`}>
        <p className={`e-final__line ${step >= 0 ? 'is-on' : ''}`}>{REVEAL_LINES[0]}</p>
        <p className={`e-final__line ${step >= 1 ? 'is-on' : ''}`}>{REVEAL_LINES[1]}</p>
      </div>
      <div className="e-final__pair e-final__pair--end">
        <p className={`e-final__thanks ${step >= 2 ? 'is-on' : ''}`}>{THANK_YOU}</p>
        <p className={`e-final__wish ${step >= 3 ? 'is-on' : ''}`}>{BIRTHDAY_LINE}</p>
        <div className={`e-final__actions ${act ? 'is-on' : ''}`} aria-hidden={!act}>
          <button className="ghost-btn e-keep-btn" onClick={onKeepsake} tabIndex={act ? 0 : -1}>KEEP THIS LITTLE UNIVERSE FOREVER ❤️</button>
          <button className="text-btn e-gang-btn" onClick={openGang} tabIndex={act ? 0 : -1}>Psst... one more surprise 😂</button>
          <div className="e-final__more">
            <button className="text-btn" onClick={() => startEternal({ direct: true })} tabIndex={act ? 0 : -1}>Relive this chapter</button>
            {onReplayAll && <button className="text-btn" onClick={onReplayAll} tabIndex={act ? 0 : -1}>Start from the very beginning</button>}
          </div>
        </div>
      </div>
    </section>
  )
}

export interface EternalProps {
  webgl: boolean
  calm: boolean
  /** Start the whole site again from Phase 1. */
  onReplayAll?: () => void
}

/**
 * PHASE 4 — THE ETERNAL MOMENT (overlay). The 3D part lives in EternalWorld, inside Phase 3's
 * canvas; this draws the words, the message, the wish prompt, the final reveal's buttons and the
 * keepsake, and the whole chapter in 2D when WebGL is unavailable.
 */
export function Eternal({ webgl, calm, onReplayAll }: EternalProps) {
  const root = useRef<HTMLDivElement>(null)
  const active = useEternal((s) => s.active)
  const scene = useEternal((s) => s.scene)
  const message = useEternal((s) => s.message)
  const wishPrompt = useEternal((s) => s.wishPrompt)
  const finalStep = useEternal((s) => s.finalStep)
  const keepsake = useEternal((s) => s.keepsake)
  useCssBridge(root, !webgl)
  useEffect(() => setCalm4(calm), [calm])
  useEffect(() => {
    window.clearTimeout(pendingStop)
    return () => { pendingStop = window.setTimeout(() => { stopEternal(); gang.set({ open: false, covered: false }) }, 0) }
  }, [])
  useEffect(() => { if (scene === 'reveal') { void loadKeepsake(); void loadGang() } }, [scene])
  const gangOpen = useGang((s) => s.open)
  // after the final birthday screen has rested a while: "WAITTT... before you leave" (only once)
  useEffect(() => {
    if (finalStep < 4 || keepsake || gang.get().seen) return
    const t = window.setTimeout(openGang, GANG_AFTER_MS)
    return () => window.clearTimeout(t)
  }, [finalStep, keepsake])
  useEffect(() => {
    if (import.meta.env.DEV) (window as unknown as { __eternal?: unknown }).__eternal = { eternal, fx4, startEternal, makeWish, finishMessage, skipCinematic4, devTimeline, score, gang }
  }, [])

  // the keepsake has its own address (?keepsake), so the browser's Back closes it and the link can be shared
  const openKeepsake = useCallback(() => {
    if (!hasKeepsakeParam()) history.pushState({ keepsake: true }, '', `${import.meta.env.BASE_URL}?${KEEPSAKE_PARAM}`)
    eternal.set({ keepsake: true })
  }, [])
  const closeKeepsake = useCallback(() => {
    if (history.state?.keepsake) history.back()
    else eternal.set({ keepsake: false })
  }, [])
  useEffect(() => {
    const onPop = () => eternal.set({ keepsake: hasKeepsakeParam() && eternal.get().finalStep >= 4 })
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  // Enter / Space answer the wish prompt too
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && eternal.get().wishPrompt && !(e.target as HTMLElement).closest?.('button')) { e.preventDefault(); makeWish() }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  if (!active) return null
  const cinematic = !message && !wishPrompt && finalStep < 4 && !keepsake
  return (
    <div ref={root} className={`eternal eternal--${scene} ${webgl ? '' : 'eternal--flat'} ${calm ? 'eternal--calm' : ''}`}>
      {!webgl && <FlatEternal calm={calm} />}
      <div className="e-dim" aria-hidden="true" />
      <Message calm={calm} />
      <WishPrompt />
      <FinalLines onKeepsake={openKeepsake} onReplayAll={onReplayAll} />
      {cinematic && <button className="text-btn celeb-skip" onClick={skipCinematic4}>Skip ›</button>}
      {gangOpen && (
        <ErrorBoundary onError={(r) => { console.warn('[Eternal] bonus chapter failed to load:', r); gang.set({ open: false, covered: false }) }}>
          <Suspense fallback={null}>
            <Gang />
          </Suspense>
        </ErrorBoundary>
      )}
      {keepsake && (
        <ErrorBoundary onError={(r) => { console.warn('[Eternal] keepsake failed to load:', r); eternal.set({ keepsake: false }) }}>
          <Suspense fallback={<div className="keepsake-boot" aria-hidden="true" />}>
            <Keepsake mode="overlay" onClose={closeKeepsake} onReplay={onReplayAll} />
          </Suspense>
        </ErrorBoundary>
      )}
    </div>
  )
}
