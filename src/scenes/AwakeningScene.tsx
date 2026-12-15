import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { createAwakeningTimeline, LIGHT_POS, lightSeed } from '../timelines/awakeningTimeline'
import { killCinematicTweens } from '../timelines/helpers'
import { Butterfly } from '../components/three/Butterfly'
import { depart, volumeFlight } from '../components/three/butterflyBehaviors'
import { getGlowTexture } from '../lib/textures'
import { onTap } from '../lib/input'
import { audio } from '../lib/audio'
import { toScreen } from '../lib/cinematics'
import { machine, transition } from '../state/sceneMachine'
import { firePulse, sceneActions, ui } from '../state/uiStore'
import { settings } from '../state/settingsStore'
import { sparks } from '../components/three/Sparks'
import { warmup } from '../lib/warmup'

const EXPLOSION = ['#ffffff', '#ffc8ef', '#d8c9ff', '#ffe2b0', '#ff9ad8'] as const

/**
 * SCENE 1 — THE AWAKENING.
 * The light stays in the world after it is touched: the fall's timeline swells it and
 * the camera tips away from it, so there is no cut. `mode` = active | leaving | idle.
 */
export function AwakeningScene({ mode }: { mode: 'active' | 'leaving' | 'idle' }) {
  const camera = useThree((s) => s.camera)
  const size = useThree((s) => s.size)
  const lightPos = useMemo(() => new THREE.Vector3(LIGHT_POS.x, LIGHT_POS.y, LIGHT_POS.z), [])
  const touched = useRef(false)
  const active = mode === 'active'
  const clock = useMemo(() => ({ t: 0 }), [])

  useEffect(() => {
    if (!active) return
    touched.current = false
    killCinematicTweens()
    const reduced = settings.get().reducedMotion
    const tl = createAwakeningTimeline(reduced)

    const touchLight = () => {
      if (touched.current || machine.get().phase !== 'awakening' || lightSeed.intensity < 0.15) return
      // No cover: the fall begins right now, from exactly where the camera is.
      if (!transition('awakening', { cover: 'none', hold: 0 })) return
      touched.current = true
      const s = settings.get()
      audio.start(!s.soundOn)
      settings.set({ audioStarted: true })
      audio.chime('pulse')
      audio.swell(2.2)
      audio.whoosh(1.6)
      // Particle explosion: a fast bright shell and a slower drifting cloud.
      sparks.burst(lightPos, 110, 6, EXPLOSION)
      sparks.burst(lightPos, 70, 2.2, EXPLOSION)
      const p = toScreen(lightPos, camera, size.width, size.height)
      firePulse(p.x, p.y)
      ui.set({ prompt: null })
      tl.kill()
    }
    sceneActions.touchLight = touchLight

    const offTap = onTap((tap) => {
      const p = toScreen(lightPos, camera, size.width, size.height)
      // Generous target: the light itself or anywhere near it.
      if (Math.hypot(p.x - tap.x, p.y - tap.y) < Math.max(110, Math.min(size.width, size.height) * 0.22)) {
        touchLight()
        return true
      }
      return false
    })
    const onKey = (e: KeyboardEvent) => {
      if ((e.key === 'Enter' || e.key === ' ') && ui.get().prompt === 'touchLight' && document.activeElement === document.body) {
        e.preventDefault()
        touchLight()
      }
    }
    window.addEventListener('keydown', onKey)

    return () => {
      tl.kill()
      offTap()
      window.removeEventListener('keydown', onKey)
      if (sceneActions.touchLight === touchLight) delete sceneActions.touchLight
    }
  }, [active, camera, size, lightPos])

  // A distant butterfly silhouette drifting near the light; when the light is touched it darts away.
  const silhouette = useMemo(
    () => volumeFlight(new THREE.Vector3(LIGHT_POS.x + 1.5, LIGHT_POS.y + 0.6, LIGHT_POS.z + 6), new THREE.Vector3(5, 1.6, 2.5), { speed: 0.14, scale: 0.6, glow: 0.12 }),
    [],
  )
  const leaving = useMemo(() => (mode === 'leaving' ? depart(silhouette, new THREE.Vector3(0.4, 0.5, -1).normalize(), clock.t) : null), [mode, silhouette, clock])

  return (
    <group>
      <LightSeed position={lightPos} />
      {mode !== 'idle' && <Butterfly behavior={leaving ?? silhouette} spawnDelay={5} trailRate={2} scale={1.2} clock={clock} />}
    </group>
  )
}

/** The tiny glowing star that grows into a light you can touch. */
function LightSeed({ position }: { position: THREE.Vector3 }) {
  const group = useRef<THREE.Group>(null)
  const core = useRef<THREE.Sprite>(null)
  const halo = useRef<THREE.Sprite>(null)
  const rays = useRef<THREE.Sprite>(null)
  const mats = useMemo(() => ({
    core: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(3, 2.6, 3), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    halo: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(1.3, 0.55, 1.4), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    rays: new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(0.5, 0.45, 1.2), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
  }), [])
  useEffect(() => () => Object.values(mats).forEach((m) => m.dispose()), [mats])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const k = lightSeed.intensity
    if (group.current) group.current.visible = k > 0.001 || warmup.on
    const breathe = 1 + Math.sin(t * 1.7) * 0.12 + Math.sin(t * 4.1) * 0.04
    const s = lightSeed.scale
    core.current?.scale.setScalar(1.6 * k * breathe * s)
    halo.current?.scale.setScalar(7 * k * (1 + Math.sin(t * 0.9) * 0.1) * s)
    rays.current?.scale.set(18 * k * s, 0.45 * k * s, 1)
    mats.core.opacity = Math.min(1, k * 2)
    mats.halo.opacity = Math.min(1, k * 1.2)
    mats.rays.opacity = Math.min(0.7, k)
  })

  return (
    <group ref={group} position={position}>
      <sprite ref={halo} material={mats.halo} />
      <sprite ref={rays} material={mats.rays} />
      <sprite ref={core} material={mats.core} />
    </group>
  )
}
