import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { rig } from '../lib/cinematics'
import { warmup } from '../lib/warmup'
import * as THREE from 'three'
import type { Phase } from '../state/sceneMachine'
import { transition } from '../state/sceneMachine'
import { settings } from '../state/settingsStore'
import { createDreamWorldTimeline } from '../timelines/dreamWorldTimeline'
import { killCinematicTweens } from '../timelines/helpers'
import { FloatingIslands } from '../components/three/FloatingIslands'
import { Clouds } from '../components/three/Clouds'
import { Structures } from '../components/three/Structures'
import { ButterflySwarm } from '../components/three/ButterflySwarm'
import { LightOrb } from '../components/three/LightOrb'
import { depart, gatherAround, pathFlow } from '../components/three/butterflyBehaviors'
import { useQuality } from '../components/canvas/QualityContext'
import { audio } from '../lib/audio'
import { BUTTERFLY_PATH, CRYSTALS, ISLANDS, ORB, STAGE } from './worldLayout'
import { CrystalFormations } from '../components/three/CrystalFormations'

/**
 * SCENE 4 — THE DREAM DIMENSION.
 * The world itself is mounted from the very start, far below the clouds, and never leaves:
 * the dive arrives in it, the arrival and the butterfly encounter happen inside it.
 * Its lights are part of the persistent rig (WorldLights).
 */
export default function DreamWorldScene({ phase }: { phase: Phase }) {
  const q = useQuality()
  const exploring = phase === 'dreamWorld'
  const inWorld = phase === 'dreamWorld' || phase === 'finalReveal' || phase === 'encounter'
  const clock = useMemo(() => ({ t: 0 }), [])
  // Once the scattered swarm is far off in the night, retire it (frees its trail sparks for the encounter).
  const [retired, setRetired] = useState(false)
  useEffect(() => {
    if (phase !== 'encounter') { setRetired(false); return }
    const id = window.setTimeout(() => setRetired(true), 7000)
    return () => window.clearTimeout(id)
  }, [phase])

  useEffect(() => {
    if (!exploring) return
    killCinematicTweens()
    audio.setBrightness(1)
    const advance = () => transition('dreamWorld', { to: 'finalReveal', cover: 'none', hold: 0 })
    const tl = createDreamWorldTimeline(settings.get().reducedMotion, advance)
    return () => { tl.kill() }
  }, [exploring])

  const path = useMemo(() => pathFlow(BUTTERFLY_PATH, { speed: 0.02, spread: 0.8 }), [])
  const gather = useMemo(() => gatherAround(ORB, { radius: 1.5 }), [])
  // When the light pours out, the gathered butterflies scatter up and away into the night.
  const scatter = useMemo(
    () => (phase === 'encounter' ? depart(gather, new THREE.Vector3(0.3, 0.75, -1).normalize(), clock.t) : null),
    [phase, gather, clock],
  )
  // The world only shows once the camera is below the sea of clouds (inside the bright cloud fog,
  // so it emerges from the mist rather than appearing); from above it would read as silhouettes.
  const world = useRef<THREE.Group>(null)
  useFrame(() => {
    if (world.current) world.current.visible = warmup.on || rig.position.y < STAGE.y - 9
  })

  const behavior = phase === 'dreamWorld' ? path : phase === 'finalReveal' ? gather : scatter ?? gather

  return (
    <group ref={world}>
      <FloatingIslands islands={ISLANDS} />
      <LightOrb position={ORB} />
      <Structures />
      <CrystalFormations clusters={CRYSTALS} />

      {/* Cloud sea far below and luminous wisps drifting between the islands */}
      <Clouds count={q.clouds} seed={31} min={[-110, -26, -200]} max={[110, -14, 20]} scale={[18, 40]} opacity={0.6} tints={['#c3a8ff', '#ffc4e4', '#9d86ff', '#ffe3c4']} drift={0.3} />
      <Clouds count={Math.ceil(q.clouds / 2)} seed={32} min={[-50, -4, -130]} max={[50, 12, -10]} scale={[6, 14]} opacity={0.28} tints={['#efe2ff', '#ffd9ee']} drift={0.5} />

      {inWorld && !retired && (
        <ButterflySwarm
          count={q.swarm}
          behavior={behavior}
          spawnDelay={0.5}
          spawnInterval={0.18}
          interactive={exploring}
          trailRate={q.tier === 'low' ? 3 : 5}
          blendDuration={phase === 'encounter' ? 0.01 : 3.5}
          hueOffset={0.35}
          clock={clock}
        />
      )}
    </group>
  )
}
