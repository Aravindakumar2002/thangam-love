import { lazy, useEffect, useRef, useState } from 'react'
import { machine, usePhase, type Phase } from '../../state/sceneMachine'
import { ui } from '../../state/uiStore'
import { useQuality } from './QualityContext'
import { Nebula } from '../three/Nebula'
import { StarField } from '../three/StarField'
import { FloatingParticles } from '../three/FloatingParticles'
import { Sparks, sparks } from '../three/Sparks'
import { WorldLights } from './WorldLights'
import { AwakeningScene } from '../../scenes/AwakeningScene'
import { FallingScene } from '../../scenes/FallingScene'
import { ButterflyScene } from '../../scenes/ButterflyScene'

// Heavier parts are code-split, but all of them load (and compile) behind the loading screen:
// SceneCanvas wraps this in one Suspense boundary, so the journey never stops to load.
const DreamWorldScene = lazy(() => import('../../scenes/DreamWorldScene'))
const FinalRevealScene = lazy(() => import('../../scenes/FinalRevealScene'))
const EncounterScene = lazy(() => import('../../scenes/EncounterScene'))

type Mode = 'active' | 'leaving' | 'idle'

/** How long a part keeps its flying things alive after the story has moved on (seconds). */
const LEAVING: Partial<Record<Phase, number>> = { awakening: 4, falling: 6, butterflies: 7, finalReveal: 6 }

/** The part the story just moved on from, for as long as it is still visibly leaving. */
function useLeaving(phase: Phase) {
  const prev = useRef<Phase>(phase)
  const [leaving, setLeaving] = useState<Phase | null>(null)
  useEffect(() => {
    const from = prev.current
    prev.current = phase
    if (from === phase) return
    // A skip jumps under a fade: nothing from before should trail into the new place.
    const linger = machine.get().cover === 'fade' ? 0 : LEAVING[from]
    if (!linger) { setLeaving(null); return }
    setLeaving(from)
    const id = window.setTimeout(() => setLeaving((l) => (l === from ? null : l)), linger * 1000)
    return () => window.clearTimeout(id)
  }, [phase])
  return leaving
}

/**
 * ONE WORLD. Every part of the journey is mounted for the whole experience and lives in the
 * same space; the state machine only decides which part is directing the camera ("active"),
 * which is still visibly leaving, and which is waiting. Nothing is ever swapped out mid-shot.
 */
export function SceneManager() {
  const phase = usePhase()
  const q = useQuality()
  const leaving = useLeaving(phase)
  const mode = (p: Phase): Mode => (phase === p ? 'active' : leaving === p ? 'leaving' : 'idle')

  // Each part owns its prompts; clear stale ones on every phase change. Sparks are never
  // cleared mid-journey (that would pop); only when the story starts again.
  useEffect(() => {
    ui.set({ prompt: null, cta: null })
    if (phase === 'awakening') sparks.clear()
  }, [phase])

  return (
    <>
      <WorldLights />
      <Nebula octaves={q.nebulaOctaves} />
      <StarField count={q.stars} />
      <FloatingParticles count={q.dust} />
      <Sparks count={q.sparks} />

      <AwakeningScene mode={mode('awakening')} />
      <FallingScene mode={mode('falling')} />
      <ButterflyScene mode={mode('butterflies')} />
      <DreamWorldScene phase={phase} />
      <FinalRevealScene mode={mode('finalReveal')} />
      <EncounterScene active={phase === 'encounter'} />
    </>
  )
}
