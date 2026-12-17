import { useCeleb } from '../celebStore'
import { replayFinale, startCelebration } from '../flow'

const LINES = [
  'Today, the universe celebrates YOU.',
  'You deserve all the happiness this world can hold.',
  'And if I could make one wish…',
  'I would wish to see your beautiful smile, every single day.',
]

/**
 * The final messages under her name (the name itself is in 3D, or drawn by the 2D fallback):
 * four lines one after another, then "HAPPY BIRTHDAY, MY LOVE ❤️", then Continue (to Phase 4, the final
 * chapter) and gentle replay options.
 */
export function FinalWords({ onReplayAll, onContinue }: { onReplayAll?: () => void; onContinue?: () => void }) {
  const scene = useCeleb((s) => s.scene)
  const step = useCeleb((s) => s.finalStep)
  if (scene !== 'sky') return null
  return (
    <section className="final-words" aria-live="polite">
      {LINES.map((l, i) => (
        <p key={i} className={`final-words__line ${step === i ? 'is-on' : step > i ? 'is-past' : ''}`}>{l}</p>
      ))}
      <p className={`final-words__wish ${step >= 4 ? 'is-on' : ''}`}>HAPPY BIRTHDAY, MY LOVE <span role="img" aria-label="love">❤️</span></p>
      <div className={`final-words__actions ${step >= 5 ? 'is-on' : ''}`} aria-hidden={step < 5}>
        {onContinue && <button className="ghost-btn final-words__continue" onClick={onContinue} tabIndex={step >= 5 ? 0 : -1}>Continue ✨</button>}
        <button className="ghost-btn ghost-btn--quiet" onClick={replayFinale} tabIndex={step >= 5 ? 0 : -1}>Replay the finale</button>
        <button className="ghost-btn ghost-btn--quiet" onClick={startCelebration} tabIndex={step >= 5 ? 0 : -1}>Celebrate again</button>
        {onReplayAll && <button className="text-btn" onClick={onReplayAll} tabIndex={step >= 5 ? 0 : -1}>Start from the very beginning</button>}
      </div>
    </section>
  )
}
