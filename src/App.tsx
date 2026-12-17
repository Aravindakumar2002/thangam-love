import { Suspense, lazy, useEffect, useState } from 'react'
import { DreamDimensionEntrance } from './experience/DreamDimensionEntrance'
import { resetExperience } from './experience/bootstrap'

resetExperience()

// Phase 2 lives in its own chunk, fetched while the entrance plays (see prefetch below).
const loadLoveStory = () => import('./phase2/LoveStory')
const LoveStory = lazy(() => loadLoveStory().then((m) => ({ default: m.LoveStory })))

type Chapter = 'entrance' | 'love'

/** `?chapter=love` opens Phase 2 directly, `?chapter=celebration` Phase 3 (handy for testing). */
const initialChapter = (): Chapter => (['love', 'celebration'].includes(new URLSearchParams(location.search).get('chapter') ?? '') ? 'love' : 'entrance')
if (initialChapter() === 'love') void loadLoveStory().then((m) => m.resetLoveStory())

/**
 * Host for the birthday site.
 *  Chapter I  — the Dream Dimension entrance (Phase 1). Hands over via `onComplete`.
 *  Chapter II — Our Love Story (Phase 2): the memory galaxy and the final reveal.
 */
export default function App() {
  const [chapter, setChapter] = useState<Chapter>(initialChapter)
  const [run, setRun] = useState(0)

  // Prefetch Phase 2's code while the entrance plays, so the hand-over never waits on the network.
  useEffect(() => {
    // ...and its 3D world chunk too, so the hand-over never stalls on a second download.
    const id = window.setTimeout(() => { void loadLoveStory().then((m) => m.loadJourneyCanvas()) }, 12_000)
    return () => window.clearTimeout(id)
  }, [])

  if (chapter === 'love') {
    return (
      <Suspense fallback={<div className="love-boot" aria-hidden="true" />}>
        <LoveStory
          onReplay={() => {
            resetExperience()
            setRun((r) => r + 1)
            setChapter('entrance')
          }}
        />
      </Suspense>
    )
  }

  return (
    <DreamDimensionEntrance
      key={run}
      onComplete={() => {
        console.info('[DreamDimension] onComplete — hand over to Our Love Story')
        // fresh story state before the chapter mounts (the module is already prefetched by now)
        void loadLoveStory().then((m) => { m.resetLoveStory(); setChapter('love') })
      }}
    />
  )
}
