import { useEffect } from 'react'
import { love, useLove } from '../loveStore'
import { relive } from '../actions'
import { score } from '../audio/loveScore'

/**
 * The final reveal, once the memories have formed the heart:
 *   step 0  "Every moment with you becomes a beautiful memory..."
 *   step 1  HARSU ❤️   (final chord)
 *   step 2  Happy Birthday, My Love.
 *   step 3  buttons
 */
export function FinaleOverlay({ calm, onReplay, onCelebrate, cssHalo }: { calm: boolean; onReplay?: () => void; onCelebrate?: () => void; cssHalo: boolean }) {
  const stage = useLove((s) => s.stage)
  const ready = useLove((s) => s.finaleReady)
  const step = useLove((s) => s.finaleStep)
  const active = stage === 'finale'

  useEffect(() => {
    if (!active || !ready) return
    const times = calm ? [0.3, 3.6, 5.6, 8] : [0.6, 6.4, 9.4, 13]
    const ids = times.map((s, k) => window.setTimeout(() => {
      love.set({ finaleStep: k })
      if (k === 1) { score.finalChord(); score.sparkle(2.2) }
      if (k === 2) score.sparkle(1.6)
    }, s * 1000))
    return () => ids.forEach((id) => window.clearTimeout(id))
  }, [active, ready, calm])

  return (
    <section className={`finale ${active ? 'finale--on' : ''} ${step >= 0 ? 'finale--words' : ''} ${calm ? 'finale--calm' : ''}`} aria-hidden={!active} aria-live="polite">
      {cssHalo && active && step >= 1 && <div className="finale__css-halo" aria-hidden="true" />}
      <p className={`finale__line ${step === 0 ? 'is-on' : step > 0 ? 'is-past' : ''}`}>Every moment with you becomes a beautiful memory…</p>
      <div className={`finale__reveal ${step >= 1 ? 'is-on' : ''}`}>
        <h2 className="finale__name">HARSU <span className="finale__heart" role="img" aria-label="love">❤️</span></h2>
        <p className={`finale__wish ${step >= 2 ? 'is-on' : ''}`}>Happy Birthday, My Love.</p>
      </div>
      <div className={`finale__actions ${step >= 3 ? 'is-on' : ''}`}>
        {onCelebrate && <button className="ghost-btn finale__celebrate" onClick={onCelebrate} tabIndex={step >= 3 ? 0 : -1}>Continue to your celebration ✨</button>}
        <button className="ghost-btn" onClick={relive} tabIndex={step >= 3 ? 0 : -1}>Relive our memories</button>
        {onReplay && <button className="ghost-btn ghost-btn--quiet" onClick={onReplay} tabIndex={step >= 3 ? 0 : -1}>Start again from the beginning</button>}
      </div>
    </section>
  )
}
