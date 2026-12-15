import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { createFallingTimeline } from '../timelines/fallingTimeline'
import { killCinematicTweens } from '../timelines/helpers'
import { LightStreaks } from '../components/three/LightStreaks'
import { Fragments } from '../components/three/Fragments'
import { Clouds } from '../components/three/Clouds'
import { ButterflySwarm } from '../components/three/ButterflySwarm'
import { depart, fallCompanions } from '../components/three/butterflyBehaviors'
import { useQuality } from '../components/canvas/QualityContext'
import { fall } from '../lib/fall'
import { rig } from '../lib/cinematics'
import { audio } from '../lib/audio'
import { getGlowTexture } from '../lib/textures'
import { warmup } from '../lib/warmup'
import { transition } from '../state/sceneMachine'
import { settings } from '../state/settingsStore'

const AXIS = new THREE.Vector3(0, 0, -2.6)

/**
 * SCENE 2 — THE FALL.
 * Its rushing effects ride along with the camera (they are relative to the viewer) and
 * swell in and out with `fall.presence`, so they never pop on or off.
 */
export function FallingScene({ mode }: { mode: 'active' | 'leaving' | 'idle' }) {
  const q = useQuality()
  const active = mode === 'active'
  const follow = useRef<THREE.Group>(null)
  const clock = useMemo(() => ({ t: 0 }), [])

  useEffect(() => {
    if (!active) return
    killCinematicTweens()
    const reduced = settings.get().reducedMotion
    const tl = createFallingTimeline(reduced, () => {
      // We have come to rest above the clouds: the butterflies take over, no cut.
      transition('falling', { cover: 'none', hold: 0 })
    })
    // The plunge: a long rush of air as the fall begins.
    const rush = window.setTimeout(() => audio.whoosh(3), 1500)
    return () => {
      tl.kill()
      window.clearTimeout(rush)
    }
  }, [active])

  // Integrate the fall in the frame loop; the effects follow the camera's rig position.
  useFrame((_, dt) => {
    fall.travel += fall.speed * Math.min(dt, 0.1) * 42
    if (active || mode === 'leaving') audio.setWind(fall.speed)
    follow.current?.position.copy(rig.position)
  })
  useEffect(() => { if (mode === 'idle') audio.setWind(0) }, [mode])

  const companions = useMemo(() => fallCompanions(), [])
  // As the fall settles the companions dive ahead, down into the clouds.
  const leaving = useMemo(() => (mode === 'leaving' ? depart(companions, new THREE.Vector3(0, -0.55, -1).normalize(), clock.t) : null), [mode, companions, clock])

  return (
    <group>
      <group ref={follow}>
        <Rift />
        <LightStreaks count={q.streaks} center={AXIS} />
        <Fragments count={q.fragments} center={AXIS} />
        <Clouds count={q.clouds} seed={21} min={[-26, -60, -28]} max={[26, 60, 22]} scale={[7, 16]} opacity={0.42} stream tints={['#cdb8ff', '#ffc7e8', '#9e8cff', '#ffe1f3']} />
      </group>
      {mode !== 'idle' && (
        <ButterflySwarm count={Math.min(9, q.swarm)} behavior={leaving ?? companions} spawnDelay={3.4} spawnInterval={0.5} trailRate={10} clock={clock} blendDuration={0.01} />
      )}
    </group>
  )
}

/** The universe opening beneath the camera: a luminous rift we fall through. */
function Rift() {
  const group = useRef<THREE.Group>(null)
  const res = useMemo(() => ({
    ring: new THREE.TorusGeometry(9, 0.07, 6, 140),
    ringMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(1.8, 0.7, 1.9), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }),
    glow: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(1.6, 0.7, 1.9), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  }), [])
  useEffect(() => () => { res.ring.dispose(); res.ringMat.dispose(); res.glow.dispose() }, [res])

  useFrame((state) => {
    if (!group.current) return
    const y = -48 + fall.travel * 0.9
    group.current.visible = (y < 1 && fall.presence > 0.001) || warmup.on
    // Fade the rift as we pass through it so it never slams into the lens.
    const near = THREE.MathUtils.smoothstep(y, -14, -2)
    res.ringMat.opacity = 0.85 * (1 - near) * fall.presence
    res.glow.opacity = (1 - near * 0.6) * fall.presence
    group.current.position.set(AXIS.x, y, AXIS.z)
    group.current.rotation.z = state.clock.elapsedTime * 0.2
  })

  return (
    <group ref={group}>
      <mesh geometry={res.ring} material={res.ringMat} rotation-x={Math.PI / 2} />
      <mesh geometry={res.ring} material={res.ringMat} rotation-x={Math.PI / 2} scale={0.62} />
      <sprite material={res.glow} scale={[30, 30, 1]} />
    </group>
  )
}
