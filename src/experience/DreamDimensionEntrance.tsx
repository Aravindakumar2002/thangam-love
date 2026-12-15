import { Suspense, lazy, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ErrorBoundary } from '../components/ui/ErrorBoundary'
import { LoadingScreen } from '../components/ui/LoadingScreen'
import { ExperienceOverlay } from '../components/ui/ExperienceOverlay'
import { WebGLFallback } from '../components/ui/WebGLFallback'
import { hasWebGL } from '../lib/webgl'
import { detectTier, getProfile } from '../lib/quality'
import { useSettings } from '../state/settingsStore'
import { machine } from '../state/sceneMachine'

// three.js + R3F live in their own chunk so the loading screen paints instantly.
const loadCanvas = () => import('../components/canvas/SceneCanvas')
const SceneCanvas = lazy(() => loadCanvas().then((m) => ({ default: m.SceneCanvas })))

export interface DreamDimensionEntranceProps {
  /** Fired once, after "ENTER YOUR WORLD" finishes its transition. Mount the next chapter here. */
  onComplete: () => void
}

/**
 * HARSU — Dream Dimension entrance.
 * Owns loading, the WebGL canvas, the HTML overlay and the WebGL-less fallback.
 */
export function DreamDimensionEntrance({ onComplete }: DreamDimensionEntranceProps) {
  const webgl = useMemo(hasWebGL, [])
  const qualityPref = useSettings((s) => s.qualityPref)
  const profile = useMemo(() => getProfile(qualityPref === 'auto' ? detectTier() : qualityPref), [qualityPref])
  const [failed, setFailed] = useState<string | null>(null)
  const [progress, setProgress] = useState(0.06)
  const [ready, setReady] = useState(false)
  const completedRef = useRef(false)

  const complete = useCallback(() => {
    if (completedRef.current) return
    completedRef.current = true
    onComplete()
  }, [onComplete])

  // Real loading steps: code chunk, display font.
  useEffect(() => {
    if (!webgl) return
    let alive = true
    const fonts = document.fonts
      ? Promise.all([
          document.fonts.load('400 200px "Cormorant Garamond"'),
          document.fonts.load('italic 300 40px "Cormorant Garamond"'),
        ]).catch(() => undefined)
      : Promise.resolve()
    void loadCanvas().then(() => alive && setProgress((p) => Math.max(p, 0.62)))
    void fonts.then(() => alive && setProgress((p) => Math.min(0.9, p + 0.16)))
    return () => { alive = false }
  }, [webgl])

  // Watch the machine for the terminal state.
  useEffect(() => machine.subscribe(() => { if (machine.get().phase === 'complete') complete() }), [complete])

  const onReady = useCallback(() => { setProgress(1); setReady(true) }, [])

  if (!webgl || failed) return <WebGLFallback onEnter={complete} reason={failed ?? undefined} />

  return (
    <div className="entrance">
      <ErrorBoundary onError={setFailed}>
        <Suspense fallback={null}>
          <SceneCanvas key={profile.tier} profile={profile} onReady={onReady} onFail={setFailed} />
        </Suspense>
      </ErrorBoundary>
      <ExperienceOverlay visible={ready} />
      <LoadingScreen progress={progress} done={ready} />
    </div>
  )
}
