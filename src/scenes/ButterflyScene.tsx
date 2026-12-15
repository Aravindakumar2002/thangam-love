import { useEffect, useMemo, useRef, useState } from 'react'
import * as THREE from 'three'
import gsap from 'gsap'
import { createButterflyTimeline, createFollowTimeline } from '../timelines/butterflyTimeline'
import { killCinematicTweens } from '../timelines/helpers'
import { Butterfly } from '../components/three/Butterfly'
import { ButterflySwarm } from '../components/three/ButterflySwarm'
import { depart, volumeFlight, type ButterflyBehavior } from '../components/three/butterflyBehaviors'
import { Clouds } from '../components/three/Clouds'
import { useQuality } from '../components/canvas/QualityContext'
import { audio } from '../lib/audio'
import { transition } from '../state/sceneMachine'
import { sceneActions, ui } from '../state/uiStore'
import { settings } from '../state/settingsStore'
import { STAGE } from './worldLayout'

/** How long the guides play above the clouds before they lead the way down (seconds). */
const LEAD_AFTER = 15
const LEAD_AFTER_REDUCED = 11
/** Down and ahead, through the clouds, toward the Dream Dimension. */
const DIVE = new THREE.Vector3(0, -0.62, -1).normalize()

const at = (x: number, y: number, z: number) => new THREE.Vector3(STAGE.x + x, STAGE.y + y, STAGE.z + z)

/** The hero guide: rises from the clouds, then flies graceful figure-eights before you. */
function heroFlight(): ButterflyBehavior {
  const loop = volumeFlight(at(0, 0.6, 1.5), new THREE.Vector3(2.4, 0.9, 1.4), { speed: 0.32, scale: 0.42, glow: 1.2 })
  const tmp = new THREE.Vector3()
  return {
    sample(i, t, out, camera) {
      loop.sample(i, t, out, camera)
      // Entrance: rise from below-left in a soft arc.
      const k = Math.min(1, t / 3.2)
      const e = 1 - Math.pow(1 - k, 3)
      tmp.set(STAGE.x - 5 + 5 * e, STAGE.y - 4 + 4.6 * e + Math.sin(e * Math.PI) * 1.2, STAGE.z + 3 - 1.5 * e)
      const w = THREE.MathUtils.smoothstep(t, 2.2, 4.5)
      out.pos.lerpVectors(tmp, out.pos, w)
      out.flap = 7 + (1 - w) * 4
    },
  }
}

/**
 * SCENE 3 — THE BUTTERFLY GUIDES, above the sea of clouds.
 * After a while the guides turn and dive through the clouds; the camera follows them
 * straight down into the Dream Dimension (no button, no cut).
 */
export function ButterflyScene({ mode }: { mode: 'active' | 'leaving' | 'idle' }) {
  const q = useQuality()
  const active = mode === 'active'
  const hero = useMemo(() => heroFlight(), [])
  const swarm = useMemo(() => volumeFlight(at(0, 0.6, -1), new THREE.Vector3(6, 2.3, 4.5), { speed: 0.2, scale: 0.3 }), [])
  const [departing, setDeparting] = useState<null | { hero: ButterflyBehavior; swarm: ButterflyBehavior }>(null)
  const heroClock = useMemo(() => ({ t: 0 }), [])
  const swarmClock = useMemo(() => ({ t: 0 }), [])
  const led = useRef(false)

  useEffect(() => {
    if (!active) return
    led.current = false
    setDeparting(null)
    killCinematicTweens()
    const reduced = settings.get().reducedMotion
    const tl = createButterflyTimeline(reduced)
    let follow: gsap.core.Timeline | null = null

    const lead = () => {
      if (led.current) return
      led.current = true
      ui.set({ prompt: null, cta: null })
      audio.chime('reveal')
      audio.whoosh(2.6)
      tl.kill()
      // The guides turn and dive first; a breath later the camera follows them down.
      setDeparting({ hero: depart(hero, DIVE, heroClock.t), swarm: depart(swarm, DIVE, swarmClock.t) })
      follow = createFollowTimeline()
      transition('butterflies', { cover: 'none', hold: 0.9 })
    }
    sceneActions.follow = lead
    const auto = gsap.delayedCall(reduced ? LEAD_AFTER_REDUCED : LEAD_AFTER, lead)

    return () => {
      tl.kill()
      follow?.kill()
      auto.kill()
      if (sceneActions.follow === lead) delete sceneActions.follow
    }
  }, [active, hero, swarm, heroClock, swarmClock])

  const onTouched = () => {
    if (ui.get().prompt === 'touchButterfly') ui.set({ prompt: null })
  }
  const flying = mode !== 'idle'

  return (
    <group>
      {flying && (
        <>
          <Butterfly behavior={departing?.hero ?? hero} interactive={active} onTouched={onTouched} blendDuration={0.01} clock={heroClock} />
          <ButterflySwarm
            count={q.swarm}
            behavior={departing?.swarm ?? swarm}
            spawnDelay={3.6}
            spawnInterval={0.42}
            interactive={active}
            trailRate={q.tier === 'low' ? 3 : 6}
            onTouched={onTouched}
            hueOffset={0.2}
            blendDuration={0.01}
            clock={swarmClock}
          />
        </>
      )}
      {/* Sea of clouds below (the camera dives through it into the Dream Dimension), wisps above */}
      <group position={STAGE}>
        <Clouds count={q.clouds} seed={5} min={[-50, -11, -70]} max={[50, -5, 12]} scale={[10, 22]} opacity={0.55} tints={['#b9a2ff', '#ffc2e6', '#8f7bff', '#f2d9ff']} drift={0.4} />
        <Clouds count={Math.ceil(q.clouds / 3)} seed={6} min={[-40, 4, -60]} max={[40, 10, -10]} scale={[8, 14]} opacity={0.25} tints={['#e7d8ff', '#ffd9ef']} />
      </group>
    </group>
  )
}
