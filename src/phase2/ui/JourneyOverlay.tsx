import { useEffect, useState } from 'react'
import { useLove } from '../loveStore'
import { back, next, openViewer, skipIntro, startFinale } from '../actions'
import { MEMORIES } from '../memories'
import { ZONE_LINES, zoneBefore } from '../journey'

/**
 * Words and controls over the journey. Everything is a real button (touch-friendly, keyboard
 * reachable); nothing depends on hover.
 *  - intro: "Welcome to our little universe..." and a Skip control
 *  - travelling: a soft line naming the place she is passing through
 *  - parked at a memory: its caption with Back / View / Continue
 */
export function JourneyOverlay({ calm, webgl }: { calm: boolean; webgl: boolean }) {
  const stage = useLove((s) => s.stage)
  const ready = useLove((s) => s.ready)
  const station = useLove((s) => s.station)
  const target = useLove((s) => s.target)
  const moving = useLove((s) => s.moving)
  const viewer = useLove((s) => s.viewer)
  const run = useLove((s) => s.run)

  // Welcome words: fade in shortly after the reveal begins, leave before the first memory.
  const [welcome, setWelcome] = useState(false)
  useEffect(() => {
    if (!ready || stage !== 'intro') { setWelcome(false); return }
    const on = window.setTimeout(() => setWelcome(true), calm ? 150 : 1400)
    const off = window.setTimeout(() => setWelcome(false), calm ? 2600 : 8600)
    return () => { window.clearTimeout(on); window.clearTimeout(off) }
  }, [ready, stage, calm, run])

  // The place line appears for a few seconds of each journey.
  const [place, setPlace] = useState<string | null>(null)
  useEffect(() => {
    if (stage !== 'journey' || !moving || target < 0) return
    const line = ZONE_LINES[zoneBefore(target)]
    if (!line) return
    const on = window.setTimeout(() => setPlace(line), 900)
    const off = window.setTimeout(() => setPlace(null), calm ? 2400 : 5200)
    return () => { window.clearTimeout(on); window.clearTimeout(off); setPlace(null) }
  }, [stage, moving, target, calm])

  const parked = stage === 'journey' && !moving && station >= 0
  const showCaption = parked && !viewer
  const m = station >= 0 ? MEMORIES[station] : null
  const isLast = station === MEMORIES.length - 1

  return (
    <div className="love-ui">
      <div className={`jw ${welcome ? 'is-on' : ''}`} aria-live="polite">
        <p className="jw__main">Welcome to our little universe…</p>
        <p className="jw__sub">Every beautiful story has a place in the universe.</p>
      </div>

      <p className={`jplace ${place ? 'is-on' : ''}`} aria-hidden="true">{place}</p>

      {stage === 'intro' && ready && (
        <button className="ghost-btn jskip" onClick={skipIntro}>Skip intro</button>
      )}
      {stage === 'journey' && !viewer && (
        <button className="text-btn jend" onClick={startFinale}>Skip to the end</button>
      )}

      <section className={`jcap ${showCaption ? 'is-on' : ''}`} aria-hidden={!showCaption} aria-live="polite">
        {m && (
          <>
            <p className="jcap__count">
              {station + 1} / {MEMORIES.length}
              {m.kind !== 'photo' && <span className="jcap__tag">{m.kind === 'cartoon' ? 'cartoon' : 'imagined scene'}</span>}
            </p>
            <h2 className="jcap__title">{m.title}</h2>
            <p className="jcap__line">{m.caption}</p>
          </>
        )}
        <div className="jcap__actions">
          <button className="icon-btn" onClick={back} disabled={station <= 0} aria-label="Previous memory" tabIndex={showCaption ? 0 : -1}>
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button className="ghost-btn" onClick={openViewer} tabIndex={showCaption ? 0 : -1}>{webgl && m?.kind === 'photo' ? 'View photo' : 'View full'}</button>
          <button className="primary-btn" onClick={next} tabIndex={showCaption ? 0 : -1}>{isLast ? 'Continue our story' : 'Continue'}</button>
        </div>
      </section>
    </div>
  )
}
