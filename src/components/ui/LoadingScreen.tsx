import { useEffect, useState } from 'react'

/** Minimal, honest loading indicator: progress reflects real steps (code, fonts, GPU warm-up). */
export function LoadingScreen({ progress, done }: { progress: number; done: boolean }) {
  const [gone, setGone] = useState(false)
  useEffect(() => {
    if (!done) return
    const id = window.setTimeout(() => setGone(true), 1400)
    return () => window.clearTimeout(id)
  }, [done])
  if (gone) return null
  const pct = Math.round(Math.min(1, progress) * 100)
  return (
    <div className={`loading ${done ? 'loading--done' : ''}`} role="progressbar" aria-label="Loading the Dream Dimension" aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <div className="loading__seed" aria-hidden="true" />
      <p className="loading__title">Dream Dimension</p>
      <div className="loading__bar" aria-hidden="true">
        <span style={{ transform: `scaleX(${Math.max(0.02, progress)})` }} />
      </div>
      <p className="loading__pct">{pct}%</p>
    </div>
  )
}
