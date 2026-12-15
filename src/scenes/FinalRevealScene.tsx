import { useEffect, useMemo } from 'react'
import { useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createEnterTimeline, createFinalRevealTimeline } from '../timelines/finalRevealTimeline'
import { killCinematicTweens } from '../timelines/helpers'
import { ParticleText } from '../components/three/ParticleText'
import { MagicPortal } from '../components/three/MagicPortal'
import { Butterfly } from '../components/three/Butterfly'
import { depart, gatherAround } from '../components/three/butterflyBehaviors'
import { sparks } from '../components/three/Sparks'
import { useQuality } from '../components/canvas/QualityContext'
import { transition } from '../state/sceneMachine'
import { firePulse, sceneActions, ui } from '../state/uiStore'
import { settings } from '../state/settingsStore'
import { audio } from '../lib/audio'
import { toScreen } from '../lib/cinematics'
import { ORB } from './worldLayout'

const TEXT_POS = ORB.clone().add(new THREE.Vector3(0, 2.5, 0))

/**
 * SCENE 5 — HARSU'S ARRIVAL. Mounted from the start (so its text and portal are compiled);
 * mode active | leaving | idle.
 */
export default function FinalRevealScene({ mode }: { mode: 'active' | 'leaving' | 'idle' }) {
  const active = mode === 'active'
  const q = useQuality()
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)

  useEffect(() => {
    if (!active) return
    killCinematicTweens()
    const reduced = settings.get().reducedMotion
    const tl = createFinalRevealTimeline(reduced)
    audio.setBrightness(1)
    const chime = window.setTimeout(() => audio.chime('reveal'), reduced ? 2600 : 4200)
    let enterTl: gsap.core.Timeline | null = null

    const enter = () => {
      // No cover: the encounter takes over once the camera has glided in to the light.
      if (!transition('finalReveal', { to: 'encounter', cover: 'none', hold: 2.3 })) return
      ui.set({ prompt: null, cta: null })
      // Starting audio here is safe: we are inside the button's click handler.
      const s = settings.get()
      if (!audio.started) { audio.start(!s.soundOn); settings.set({ audioStarted: true }) }
      audio.chime('reveal')
      audio.swell(2.6)
      audio.whoosh(2.4)
      sparks.burst(ORB, 60, 2.2, ['#ffffff', '#ffd6f0', '#e0d4ff', '#ffe2b0'])
      const p = toScreen(ORB, camera, size.width, size.height)
      firePulse(p.x, p.y)
      tl.kill()
      enterTl = createEnterTimeline()
    }
    sceneActions.enter = enter

    return () => {
      tl.kill()
      enterTl?.kill()
      window.clearTimeout(chime)
      if (sceneActions.enter === enter) delete sceneActions.enter
    }
  }, [active, camera, size])

  const heroOrbit = useMemo(() => gatherAround(ORB.clone().add(new THREE.Vector3(0, 0.3, 0)), { radius: 1.05 }), [])
  const heroClock = useMemo(() => ({ t: 0 }), [])
  // As the light pours out, the hero guide flies off over the island.
  const heroAway = useMemo(() => (mode === 'leaving' ? depart(heroOrbit, new THREE.Vector3(-0.4, 0.8, -1).normalize(), heroClock.t) : null), [mode, heroOrbit, heroClock])
  const maxPoints = q.tier === 'low' ? 2600 : q.tier === 'medium' ? 4200 : 6500

  return (
    <group>
      {mode !== 'idle' && <Butterfly behavior={heroAway ?? heroOrbit} scale={1.7} trailRate={12} hueOffset={0.1} clock={heroClock} blendDuration={0.01} />}
      <MagicPortal position={ORB} />
      <ParticleText text="HARSU" position={TEXT_POS} from={ORB} maxPoints={maxPoints} worldWidth={5.4} cssVar="--title-bottom" />
    </group>
  )
}
