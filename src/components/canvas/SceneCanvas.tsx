import { Suspense, lazy, useEffect, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { CameraRig } from './CameraRig'
import { AtmosphereSync } from './AtmosphereSync'
import { SceneManager } from './SceneManager'
import { QualityContext } from './QualityContext'
import type { QualityProfile } from '../../lib/quality'
import { settings, useSettings } from '../../state/settingsStore'
import { attachInput } from '../../lib/input'
import { audio } from '../../lib/audio'
import { disposeTextures, prewarmTextures } from '../../lib/textures'
import { disposeButterflyAssets } from '../three/butterflyAssets'
import { resetWorld } from '../../experience/resetWorld'
import { warmup } from '../../lib/warmup'

const PostFX = lazy(() => import('./PostFX'))

export interface SceneCanvasProps {
  profile: QualityProfile
  onReady: () => void
  onFail: (reason: string) => void
}

/** Pause rendering when the tab is hidden (saves battery, stops GPU work). */
function useDocumentVisible() {
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  useEffect(() => {
    const onChange = () => {
      const v = document.visibilityState !== 'hidden'
      setVisible(v)
      if (v) audio.resume()
      else audio.suspend()
    }
    document.addEventListener('visibilitychange', onChange)
    return () => document.removeEventListener('visibilitychange', onChange)
  }, [])
  return visible
}

/**
 * Warm-up behind the loading screen. Every part of the journey is already mounted; for the first
 * frame everything that normally hides itself is shown (warmup.on), and every material in the
 * whole world is compiled at once. After that nothing compiles mid-journey, so nothing stalls.
 */
function ReadySignal({ onReady, bloom }: { onReady: () => void; bloom: boolean }) {
  const frames = useRef(0)
  const done = useRef(false)
  // Post-processing renders the scene into a render target, which needs its own shader variants.
  // When bloom is switched on or off (adaptive quality) warm the visible world up again.
  const first = useRef(true)
  useEffect(() => {
    if (first.current) { first.current = false; return }
    frames.current = 0
    done.current = false
  }, [bloom])
  const { gl, scene, camera } = useThree()
  const culled = useRef<THREE.Object3D[]>([])
  useFrame(() => {
    if (done.current) return
    frames.current++
    if (frames.current === 1) {
      // Runs last in the frame: on first load every component has already made itself visible.
      gl.compile(scene, camera)
      // Draw this one frame with culling off, so every buffer and texture in the world is uploaded
      // to the GPU now (behind the loading screen) instead of the first time it comes into view.
      scene.traverse((o) => { if (o.frustumCulled) { o.frustumCulled = false; culled.current.push(o) } })
    } else if (frames.current === 2) {
      for (const o of culled.current) o.frustumCulled = true
      culled.current = []
      warmup.on = false
    }
    if (frames.current >= 4) { done.current = true; onReady() } // onReady is idempotent upstream
  })
  return null
}

export function SceneCanvas({ profile, onReady, onFail }: SceneCanvasProps) {
  const host = useRef<HTMLDivElement>(null)
  // Reset shared cinematic state during first render, before any scene effect starts a timeline.
  useState(() => { resetWorld(); return true })
  // The world mounts only once this quality profile is applied, so post-processing is part of the warm-up.
  const [applied, setApplied] = useState(false)
  const visible = useDocumentVisible()
  const dpr = useSettings((s) => s.dpr)
  const bloom = useSettings((s) => s.bloom)

  useEffect(() => {
    prewarmTextures()
    settings.set({ dpr: Math.min(window.devicePixelRatio || 1, profile.dprRange[1]), bloom: profile.bloom, tier: profile.tier })
    setApplied(true)
    return () => { disposeTextures(); disposeButterflyAssets() }
  }, [profile])

  useEffect(() => (host.current ? attachInput(host.current) : undefined), [])

  // Unmounting (e.g. a quality change) deliberately releases the WebGL context; that is not a failure.
  const disposing = useRef(false)
  useEffect(() => {
    disposing.current = false // StrictMode re-runs effects; reset on every (re)mount
    return () => { disposing.current = true }
  }, [])

  const [lo, hi] = profile.dprRange
  return (
    <div ref={host} className="scene-host" aria-label="Interactive 3D scene. Drag to look around." role="application">
      <QualityContext.Provider value={profile}>
        <Canvas
          dpr={dpr}
          frameloop={visible ? 'always' : 'never'}
          gl={{ antialias: profile.antialias, powerPreference: 'high-performance', alpha: false, stencil: false }}
          camera={{ fov: 55, near: 0.1, far: 1200, position: [0, 0, 12] }}
          onCreated={({ gl }) => {
            if (import.meta.env.DEV) Object.assign((window as unknown as { __dream: object }).__dream ?? {}, { gl })
            gl.setClearColor('#030108')
            gl.toneMapping = THREE.ACESFilmicToneMapping
            gl.toneMappingExposure = 1.05
            gl.domElement.addEventListener('webglcontextlost', (e) => {
              if (disposing.current) return
              e.preventDefault()
              onFail('context-lost')
            }, { once: true })
          }}
        >
          <PerformanceMonitor
            flipflops={4}
            onIncline={() => settings.set((s) => {
              const next = Math.min(hi, +(s.dpr + 0.25).toFixed(2))
              // Performance recovered: bring bloom back if this quality level uses it.
              return { dpr: next, bloom: profile.bloom && (s.bloom || next > lo) }
            })}
            onDecline={() => settings.set((s) => {
              const next = Math.max(lo, +(s.dpr - 0.25).toFixed(2))
              // Drop bloom once we are already at the lowest resolution.
              return { dpr: next, bloom: next <= lo ? false : s.bloom }
            })}
            onFallback={() => settings.set({ dpr: lo, bloom: false })}
          />
          <CameraRig />
          <AtmosphereSync />
          {applied && <Suspense fallback={null}>
            <SceneManager />
            {/* Post-processing joins the same boundary: the warm-up only runs once it is in place. */}
            {bloom && <PostFX />}
            <ReadySignal onReady={onReady} bloom={bloom} />
          </Suspense>}
        </Canvas>
      </QualityContext.Provider>
    </div>
  )
}
