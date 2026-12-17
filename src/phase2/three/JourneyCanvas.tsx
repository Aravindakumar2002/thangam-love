import { Suspense, memo, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import gsap from 'gsap'
import { disposeTextures } from '../../lib/textures'
import { disposeButterflyAssets } from '../../components/three/butterflyAssets'
import type { JourneyQuality } from './journeyQuality'
import { useSettings } from '../../state/settingsStore'
import { BakedSky } from './BakedSky'
import { Scenery } from './Scenery'
import { JourneyFrames, DISSOLVED } from './JourneyFrames'
import { JourneyButterflies } from './JourneyButterflies'
import { Motes, HeartConstellation } from './Motes'
import { FOV, buildJourney, sampleEnv, type Journey } from '../journey'
import { cam, directorHooks, resetScene2, scene2 } from '../director'
import { love, useLove } from '../loveStore'
import { arrive, finaleArrived } from '../actions'
import { MEMORIES } from '../memories'
// Imported eagerly: a lazy chunk here would suspend the whole world mid-journey and compile late.
import Post from './GalaxyPost'


export interface JourneyCanvasProps {
  quality: JourneyQuality
  onFail: (reason: string) => void
}

/**
 * Follows the path every frame: position from cam.u, gaze blended between "along the path" and
 * the memory frame (cam.focus). Also blends the zone environment for this spot on the path.
 * Allocation-free.
 */
function CameraDriver({ journey, calm }: { journey: Journey; calm: boolean }) {
  const tmp = useMemo(() => ({ p: new THREE.Vector3(), ahead: new THREE.Vector3(), par: new THREE.Vector2() }), [])
  useFrame((state, dt) => {
    sampleEnv(journey, cam.u)
    const { p, ahead, par } = tmp
    const k = Math.min(1, dt * 2.5)
    const parked = love.get().stage === 'journey' && !love.get().moving
    par.x += ((parked && !calm ? state.pointer.x : 0) - par.x) * k
    par.y += ((parked && !calm ? state.pointer.y : 0) - par.y) * k
    const t = state.clock.elapsedTime
    const drift = calm ? 0 : cam.drift
    journey.curve.getPoint(cam.u, p)
    state.camera.position.set(
      p.x + par.x * 0.5 + Math.sin(t * 0.11) * 0.22 * drift,
      p.y + par.y * 0.3 + Math.sin(t * 0.17) * 0.14 * drift,
      p.z,
    )
    journey.curve.getPoint(Math.min(1, cam.u + 0.035), ahead)
    ahead.lerp(cam.focusPt, cam.focus)
    state.camera.lookAt(ahead)
  })
  return null
}

/** Turns story state changes into camera journeys (GSAP timelines on plain objects). */
function Director({ journey, calm }: { journey: Journey; calm: boolean }) {
  const jRef = useRef(journey)
  jRef.current = journey

  useEffect(() => {
    let tl: gsap.core.Timeline | null = null
    let started = false
    let last = love.get()
    const pathLen = jRef.current.curve.getLength()

    const kill = () => { tl?.kill(); tl = null }
    /** Look a little below the frame's centre so it sits above the caption card. */
    const gazeFor = (i: number) => {
      const st = jRef.current.stations[i]
      const h = st.width / (st.memory.width / st.memory.height)
      return st.pos.clone().add(new THREE.Vector3(0, -h * (jRef.current.portrait ? 0.32 : 0.2), 0))
    }

    /** Travel from wherever we are to path parameter `toU`, melting `leave` and restoring `restore`. */
    const travel = (toU: number, opts: { leave?: number; restore?: number; look: THREE.Vector3; min: number; max: number; onDone: () => void }) => {
      kill()
      const du = Math.abs(toU - cam.u)
      const D = calm ? 1.6 : THREE.MathUtils.clamp((du * pathLen) / 4.6, opts.min, opts.max)
      const t = gsap.timeline({ onComplete: opts.onDone })
      tl = t
      if (opts.leave !== undefined && opts.leave >= 0) {
        const i = opts.leave
        t.to(scene2.dissolve, { [i]: DISSOLVED, duration: calm ? 1 : 3.4, ease: 'sine.in' }, 0)
      }
      t.to(cam, { focus: 0, duration: calm ? 0.4 : Math.min(2, D * 0.35), ease: 'sine.inOut' }, calm ? 0 : 0.5)
      t.to(cam, { drift: 0.25, duration: 1.5, ease: 'sine.inOut' }, 0)
      t.to(cam, { u: toU, duration: D, ease: 'power2.inOut' }, calm ? 0.2 : 0.9)
      const lookAt = (calm ? 0.2 : 0.9) + D - (calm ? 1 : Math.min(3, D * 0.45))
      t.call(() => { cam.focusPt.copy(opts.look) }, undefined, lookAt - 0.001)
      t.to(cam, { focus: 1, duration: calm ? 1 : Math.min(3, D * 0.45), ease: 'sine.inOut' }, lookAt)
      if (opts.restore !== undefined && opts.restore >= 0) {
        t.to(scene2.dissolve, { [opts.restore]: 0, duration: calm ? 0.8 : 2.6, ease: 'sine.out' }, Math.max(0, lookAt - 0.4))
      }
      t.to(cam, { drift: 1, duration: 2, ease: 'sine.inOut' }, '>-1.5')
      return t
    }

    const goToStation = (i: number, leave?: number) => {
      const j = jRef.current
      travel(j.stationT[i], { leave, restore: (scene2.dissolve[i] ?? 0) > 0 ? i : undefined, look: gazeFor(i), min: 4.5, max: 9, onDone: () => arrive(i) })
    }

    const playIntro = (first: boolean) => {
      kill()
      const j = jRef.current
      cam.u = 0
      cam.focus = 0
      cam.focusPt.copy(j.stations[0] ? gazeFor(0) : j.heart.center)
      if (first) {
        scene2.reveal = 0
        gsap.to(scene2, { reveal: 1, duration: calm ? 0.8 : 3.4, ease: 'sine.inOut' })
      }
      const st = j.stations[0]
      if (!st) return
      // the opening flight: slow, through the first garden, butterflies leading
      const t = travel(j.stationT[0], { look: gazeFor(0), min: calm ? 1.6 : first ? 13 : 9, max: calm ? 1.6 : first ? 13 : 9, onDone: () => arrive(0) })
      t.timeScale(1)
    }

    const playFinale = (from: number) => {
      const j = jRef.current
      travel(j.finaleT, {
        leave: from,
        look: j.heart.center,
        min: 5,
        max: 8,
        onDone: () => {
          const t = gsap.timeline()
          tl = t
          scene2.finaleMode = 1
          scene2.show = 0
          scene2.heart = 0
          t.to(scene2, { gather: 1, duration: calm ? 1.5 : 5, ease: 'sine.inOut' }, 0)
          t.to(scene2, { show: 1, duration: calm ? 1 : 2.6, ease: 'sine.out' }, 0.2)
          t.to(scene2, { heart: 1, duration: calm ? 1.5 : 5, ease: 'power2.inOut' }, calm ? 0.8 : 2.2)
          t.call(finaleArrived, undefined, calm ? 1 : 3.2)
        },
      })
    }

    const resetForRelive = () => {
      kill()
      gsap.killTweensOf(scene2)
      scene2.finaleMode = 0
      scene2.show = 0
      scene2.heart = 0
      scene2.gather = 0
      scene2.dissolve = scene2.dissolve.map(() => 0)
    }

    directorHooks.skipIntro = () => { if (tl && love.get().stage === 'intro') tl.timeScale(calm ? 1 : 5) }

    const onChange = () => {
      const s = love.get()
      const prev = last
      last = s
      if (s.ready && !started) { started = true; playIntro(true); return }
      if (!started) return
      if (s.run !== prev.run) { resetForRelive(); playIntro(false); return }
      if (s.stage === 'finale' && prev.stage !== 'finale') { playFinale(prev.station); return }
      if (s.stage === 'journey' && s.target !== prev.target && s.target !== s.station) goToStation(s.target, s.station)
    }
    onChange()
    const unsub = love.subscribe(onChange)
    return () => {
      unsub()
      kill()
      directorHooks.skipIntro = null
      gsap.killTweensOf([cam, scene2, scene2.dissolve])
    }
  }, [calm])
  return null
}

/**
 * Compiles every shader before the journey starts (in parallel where the browser supports it),
 * so no transition stalls later. Objects hidden later are kept visible until then (scene2.warm).
 */
function ReadySignal() {
  const { gl, scene, camera } = useThree()
  const frames = useRef(0)
  useFrame(() => {
    frames.current++
    if (frames.current !== 2) return
    const done = () => {
      scene2.warm = false
      love.set({ ready: true })
    }
    const r = gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }
    if (r.compileAsync) {
      const timeout = window.setTimeout(done, 4000)
      r.compileAsync(scene, camera).then(() => { window.clearTimeout(timeout); done() }, () => { window.clearTimeout(timeout); done() })
    } else {
      gl.compile(scene, camera)
      done()
    }
  })
  return null
}

/** The world never re-renders on its own; memo keeps DPR changes from re-rendering it. */
const World = memo(function World({ quality, calm }: { quality: JourneyQuality; calm: boolean }) {
  const size = useThree((s) => s.size)
  const portrait = size.width < size.height * 0.95
  const aspectKey = portrait ? 'p' : 'l'
  // rebuild the path only when orientation flips (not on every small resize)
  const journey = useMemo(() => buildJourney(size.width / Math.max(1, size.height), MEMORIES), [aspectKey]) // eslint-disable-line react-hooks/exhaustive-deps
  const motes = calm ? Math.round(quality.motes * 0.5) : quality.motes
  return (
    <>
      <CameraDriver journey={journey} calm={calm} />
      <BakedSky size={quality.sky} />
      <Scenery journey={journey} stars={quality.stars} />
      <Motes journey={journey} count={motes} calm={calm} />
      <JourneyFrames journey={journey} burstCount={quality.burst} />
      <JourneyButterflies journey={journey} count={calm ? Math.ceil(quality.butterflies / 2) : quality.butterflies} calm={calm} />
      <HeartConstellation journey={journey} count={quality.heart} />
      <Director journey={journey} calm={calm} />
    </>
  )
})

export default function JourneyCanvas({ quality, onFail }: JourneyCanvasProps) {
  const calm = useSettings((s) => s.reducedMotion)
  const [lo, hi] = quality.dpr
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, hi))
  const [bloom, setBloom] = useState(quality.bloom)
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  const viewer = useLove((s) => s.viewer)
  // While the full-screen memory covers the world, stop rendering it (after the fade-in).
  const [covered, setCovered] = useState(false)
  useEffect(() => {
    if (!viewer) { setCovered(false); return }
    const id = window.setTimeout(() => setCovered(true), 950)
    return () => window.clearTimeout(id)
  }, [viewer])
  const disposing = useRef(false)

  useState(() => { resetScene2(MEMORIES.length); return true })
  useEffect(() => {
    disposing.current = false
    const onVis = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVis)
    return () => {
      disposing.current = true
      document.removeEventListener('visibilitychange', onVis)
      document.body.style.cursor = ''
      disposeTextures()
      disposeButterflyAssets()
    }
  }, [])

  return (
    <div className="love-canvas" aria-label="Our little universe: a journey through floating memories." role="application">
      <Canvas
        dpr={dpr}
        frameloop={visible && !covered ? 'always' : 'never'}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={{ fov: FOV, near: 0.1, far: 1200, position: [0, 9, 30] }}
        onCreated={({ gl, scene, camera }) => {
          if (import.meta.env.DEV) (window as unknown as { __loveGL?: unknown }).__loveGL = { gl, scene, camera }
          gl.setClearColor('#07031a')
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.05
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            if (disposing.current) return
            e.preventDefault()
            onFail('context-lost')
          }, { once: true })
        }}
      >
        {/* DPR adapts both ways; bloom is only ever switched off once, as a last resort (no recompiles back and forth) */}
        <PerformanceMonitor
          flipflops={3}
          onIncline={() => setDpr((d) => Math.min(hi, +(d + 0.15).toFixed(2)))}
          onDecline={() => setDpr((d) => Math.max(lo, +(d - 0.2).toFixed(2)))}
          onFallback={() => { setDpr(lo); setBloom(false) }}
        />
        <Suspense fallback={null}>
          <World quality={quality} calm={calm} />
          {bloom && <Post />}
          <ReadySignal />
        </Suspense>
      </Canvas>
    </div>
  )
}
