import { Suspense, lazy, memo, useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { PerformanceMonitor } from '@react-three/drei'
import * as THREE from 'three'
import { useSettings } from '../../state/settingsStore'
import { ErrorBoundary } from '../../components/ui/ErrorBoundary'
import { useCeleb } from '../celebStore'
import { useGang } from '../../bonus/gangStore'
import { fovFor, rig3, skyShot, view, worldHooks } from '../fx'
import { CastleWorld } from './CastleWorld'
import { Cake } from './Cake'
import { Gift } from './Gift'
import { SkyFinale } from './SkyFinale'
import { Swarm } from './Swarm'
import { CelebSky, Petals } from './Atmosphere'
import type { CelebQuality } from './quality3'
// eager, like Phase 2: a lazy post chunk would suspend the world mid-scene
import Post from '../../phase2/three/GalaxyPost'

// Phase 4's additions to this world, in their own chunk: fetched, mounted and compiled while the
// sky finale plays, so the final chapter starts without a single load or shader compile.
export const loadEternalWorld = () => import('../../phase4/three/EternalWorld')
const EternalWorld = lazy(loadEternalWorld)

export interface CelebrationCanvasProps {
  quality: CelebQuality
  onReady: () => void
  onFail: (reason: string) => void
}

/** Camera follows the tweened rig, with gentle breathing; portrait screens get a wider lens. */
function CameraDriver({ calm }: { calm: boolean }) {
  const size = useThree((s) => s.size)
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera
  useEffect(() => {
    const aspect = size.width / Math.max(1, size.height)
    view.aspect = aspect
    camera.fov = fovFor(aspect)
    camera.updateProjectionMatrix()
  }, [size, camera])
  const shot = useMemo(() => ({ pos: new THREE.Vector3(), look: new THREE.Vector3(), p: new THREE.Vector3(), l: new THREE.Vector3() }), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const b = calm ? 0 : rig3.breathe
    let p = rig3.pos
    let l = rig3.look
    const k = rig3.skyApproach
    if (k > 0) {
      skyShot(size.width / Math.max(1, size.height), shot.pos, shot.look)
      p = shot.p.lerpVectors(rig3.pos, shot.pos, k)
      l = shot.l.lerpVectors(rig3.look, shot.look, k)
    }
    camera.position.set(p.x + Math.sin(t * 0.31) * 0.12 * b, p.y + Math.sin(t * 0.43) * 0.08 * b, p.z)
    camera.lookAt(l)
  })
  return null
}

/** Exposes the canvas clock to the flow (so "blown at" times match the shaders' uTime). */
function ClockBridge() {
  const clock = useThree((s) => s.clock)
  const get = useThree((s) => s.get)
  useEffect(() => { if (import.meta.env.DEV) (window as unknown as { __celebGL?: unknown }).__celebGL = get }, [get])
  useEffect(() => {
    worldHooks.clock = () => clock.elapsedTime
    return () => { worldHooks.clock = null }
  }, [clock])
  return null
}

/** Compile every shader before the celebration is shown, so no scene ever stutters on first use. */
function ReadySignal({ onReady }: { onReady: () => void }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const frames = useRef(0)
  const done = useRef(false)
  useFrame(() => {
    frames.current++
    if (frames.current !== 2 || done.current) return
    done.current = true
    const finish = () => onReady()
    const timeout = window.setTimeout(finish, 5000)
    const compile = (gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }).compileAsync
    if (compile) compile.call(gl, scene, camera).then(() => { window.clearTimeout(timeout); finish() }, () => { window.clearTimeout(timeout); finish() })
    else { gl.compile(scene, camera); window.clearTimeout(timeout); finish() }
  })
  return null
}

const World = memo(function World({ quality, calm }: { quality: CelebQuality; calm: boolean }) {
  return (
    <>
      <ClockBridge />
      <CameraDriver calm={calm} />
      <CelebSky size={quality.skyRes} stars={quality.stars} />
      <CastleWorld motes={calm ? Math.round(quality.motes / 2) : quality.motes} />
      <Cake quality={quality} />
      <Gift particles={quality.gift} />
      <SkyFinale quality={quality} />
      <Swarm count={calm ? Math.ceil(quality.butterflies / 2) : quality.butterflies} calm={calm} />
      <Petals count={quality.petals} />
    </>
  )
})

/** Phase 4's world, mounted once it is wanted (its own Suspense: Phase 3 never waits for it). */
function EternalLayer({ quality, calm }: { quality: CelebQuality; calm: boolean }) {
  const wanted = useCeleb((s) => s.eternalWanted)
  if (!wanted) return null
  return (
    <ErrorBoundary onError={(r) => console.warn('[Celebration] Phase 4 world failed:', r)}>
      <Suspense fallback={null}>
        <EternalWorld quality={quality} calm={calm} />
      </Suspense>
    </ErrorBoundary>
  )
}

export default function CelebrationCanvas({ quality, onReady, onFail }: CelebrationCanvasProps) {
  const calm = useSettings((s) => s.reducedMotion)
  // the bonus scrapbook covers the whole screen: the universe rests underneath it
  const covered = useGang((s) => s.covered)
  const [lo, hi] = quality.dpr
  const [dpr, setDpr] = useState(() => Math.min(window.devicePixelRatio || 1, hi))
  const [bloom, setBloom] = useState(quality.bloom)
  const [visible, setVisible] = useState(() => document.visibilityState !== 'hidden')
  const disposing = useRef(false)
  useEffect(() => {
    disposing.current = false
    const onVis = () => setVisible(document.visibilityState !== 'hidden')
    document.addEventListener('visibilitychange', onVis)
    return () => { disposing.current = true; document.removeEventListener('visibilitychange', onVis) }
  }, [])
  const camera = useMemo(() => ({ fov: 50, near: 0.1, far: 1400, position: [0, 30, 170] as [number, number, number] }), [])

  return (
    <div className="celeb-canvas" role="application" aria-label="Your birthday celebration: a castle, a cake, a gift, a letter and the sky.">
      <Canvas
        dpr={dpr}
        frameloop={visible && !covered ? 'always' : 'never'}
        gl={{ antialias: quality.antialias, powerPreference: 'high-performance', alpha: false, stencil: false }}
        camera={camera}
        onCreated={({ gl }) => {
          gl.setClearColor('#0a0418')
          gl.toneMapping = THREE.ACESFilmicToneMapping
          gl.toneMappingExposure = 1.08
          gl.domElement.addEventListener('webglcontextlost', (e) => {
            if (disposing.current) return
            e.preventDefault()
            onFail('context-lost')
          }, { once: true })
        }}
      >
        <PerformanceMonitor
          flipflops={3}
          onIncline={() => setDpr((d) => Math.min(hi, +(d + 0.15).toFixed(2)))}
          onDecline={() => setDpr((d) => Math.max(lo, +(d - 0.2).toFixed(2)))}
          onFallback={() => { setDpr(lo); setBloom(false) }}
        />
        <Suspense fallback={null}>
          <World quality={quality} calm={calm} />
          {bloom && <Post />}
          <ReadySignal onReady={onReady} />
        </Suspense>
        <EternalLayer quality={quality} calm={calm} />
      </Canvas>
    </div>
  )
}
