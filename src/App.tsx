import { Suspense, lazy, useEffect, useState } from 'react'
import { DreamDimensionEntrance } from './experience/DreamDimensionEntrance'
import { resetExperience } from './experience/bootstrap'

resetExperience()

// Phase 2 lives in its own chunk, fetched while the entrance plays (see prefetch below).
const loadLoveStory = () => import('./phase2/LoveStory')
const LoveStory = lazy(() => loadLoveStory().then((m) => ({ default: m.LoveStory })))

// The keepsake page (?keepsake) is a small chunk of its own: no 3D, no audio.
const KeepsakePage = lazy(() => import('./keepsake/Keepsake'))

type Chapter = 'entrance' | 'love' | 'keepsake'

/**
 * `?keepsake` opens the keepsake page. `?chapter=love` opens Phase 2 directly,
 * `?chapter=celebration` Phase 3, `?chapter=eternal` Phase 4 and `?chapter=gang` the bonus
 * scrapbook over Phase 4's final screen (handy for testing).
 */
const initialChapter = (): Chapter => {
  const q = new URLSearchParams(location.search)
  if (q.has('keepsake')) return 'keepsake'
  return ['love', 'celebration', 'eternal', 'gang'].includes(q.get('chapter') ?? '') ? 'love' : 'entrance'
}
if (initialChapter() === 'love') void loadLoveStory().then((m) => m.resetLoveStory())

/**
 * Host for the birthday site.
 *  Chapter I  — the Dream Dimension entrance (Phase 1). Hands over via `onComplete`.
 *  Chapter II — Our Love Story (Phase 2): the memory galaxy and the final reveal; Phase 3 (the
 *               birthday celebration) and Phase 4 (the eternal moment) continue inside it.
 *  Keepsake   — ?keepsake: the message, the letter and the photos on a page of their own.
 */
export default function App() {
  const [chapter, setChapter] = useState<Chapter>(initialChapter)
  const [run, setRun] = useState(0)

  // Prefetch Phase 2's code while the entrance plays, so the hand-over never waits on the network.
  useEffect(() => {
    if (chapter === 'keepsake') return
    // ...and its 3D world chunk too, so the hand-over never stalls on a second download.
    const id = window.setTimeout(() => { void loadLoveStory().then((m) => m.loadJourneyCanvas()) }, 12_000)
    return () => window.clearTimeout(id)
  }, [chapter])

  if (chapter === 'keepsake') {
    return (
      <Suspense fallback={<div className="love-boot" aria-hidden="true" />}>
        <KeepsakePage />
      </Suspense>
    )
  }

  if (chapter === 'love') {
    return (
      <Suspense fallback={<div className="love-boot" aria-hidden="true" />}>
        <LoveStory
          onReplay={() => {
            // from the very beginning: drop a ?chapter= shortcut so the story doesn't skip ahead again
            const url = new URL(location.href)
            if (url.searchParams.has('chapter')) { url.searchParams.delete('chapter'); history.replaceState(null, '', url) }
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
