import { useEffect, useState } from 'react'
import { ButterflyReveal } from './ButterflyReveal'

/**
 * Lightweight doorway when WebGL is unavailable or the GPU context is lost.
 * "Enter your world" plays the encounter's words over a quiet glow, then completes.
 */
export function WebGLFallback({ onEnter, reason }: { onEnter: () => void; reason?: string }) {
  const [stage, setStage] = useState(0)
  const entered = stage > 0

  useEffect(() => {
    if (!entered) return
    const ids = [2, 3, 4, 5].map((n, i) => window.setTimeout(() => setStage(n), 3200 * (i + 1)))
    return () => ids.forEach((id) => window.clearTimeout(id))
  }, [entered])

  if (entered) {
    return (
      <main className="fallback fallback--reveal">
        <div className="fallback__glow" aria-hidden="true" />
        <ButterflyReveal stage={Math.min(stage, 4)} />
        {stage >= 5 && (
          <div className="cta cta--finish">
            <button className="ghost-btn" onClick={onEnter} autoFocus>Continue</button>
          </div>
        )}
      </main>
    )
  }

  return (
    <main className="fallback">
      <div className="fallback__glow" aria-hidden="true" />
      <h1 className="fallback__title">HARSU</h1>
      <p className="fallback__welcome">Welcome to your Dream Dimension.</p>
      <p className="fallback__note">
        {reason === 'context-lost'
          ? 'The dimension flickered for a moment, so here is a quieter doorway.'
          : 'This browser could not open the 3D dimension, so here is a quieter doorway.'}
      </p>
      <button className="primary-btn" onClick={() => setStage(1)}>Enter your world</button>
    </main>
  )
}
