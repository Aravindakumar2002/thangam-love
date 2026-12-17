import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { burstFragment, burstVertex, frameFragment, frameVertex } from './shaders'
import { additive, mulberry32 } from '../../components/three/materialUtils'
import { getGlowTexture } from '../../lib/textures'
import { scene2 } from '../director'
import { love, useLove } from '../loveStore'
import { openViewer } from '../actions'
import type { Journey, StationFrame } from '../journey'

/** Fully dissolved (frame gone AND its particles faded out). */
export const DISSOLVED = 1.5

/**
 * Frame textures load only when they are about to be needed (the current memory and the next
 * one; all of them for the finale). ImageBitmapLoader decodes off the main thread, and
 * initTexture uploads right away, so nothing decodes or uploads in the middle of a camera move.
 */
function useFrameTextures(stations: StationFrame[]) {
  const gl = useThree((s) => s.gl)
  const want = useLove((s) => (s.stage === 'finale' ? stations.length : Math.min(stations.length, Math.max(s.target, s.station) + 2)))
  const [textures, setTextures] = useState<(THREE.Texture | null)[]>(() => stations.map(() => null))
  const requested = useRef(new Set<number>())
  const loaded = useRef<THREE.Texture[]>([])

  useEffect(() => {
    const bitmap = typeof createImageBitmap === 'function'
    for (let i = 0; i < want; i++) {
      if (requested.current.has(i)) continue
      requested.current.add(i)
      const url = stations[i].memory.frame
      const done = (tex: THREE.Texture) => {
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy())
        tex.minFilter = THREE.LinearMipmapLinearFilter
        tex.needsUpdate = true
        gl.initTexture(tex)
        loaded.current.push(tex)
        setTextures((prev) => prev.map((t, k) => (k === i ? tex : t)))
      }
      if (bitmap) {
        const loader = new THREE.ImageBitmapLoader()
        loader.setOptions({ imageOrientation: 'flipY', premultiplyAlpha: 'none' })
        loader.load(url, (img) => { const t = new THREE.Texture(img); t.flipY = false; done(t) }, undefined, () => {
          new THREE.TextureLoader().load(url, done)
        })
      } else {
        new THREE.TextureLoader().load(url, done)
      }
    }
  }, [want, stations, gl])

  useEffect(() => () => {
    loaded.current.forEach((t) => { (t.image as ImageBitmap | undefined)?.close?.(); t.dispose() })
    loaded.current = []
  }, [])
  return textures
}

/** One shared grid of particle positions (uv on the frame) for every frame's burst. */
function useBurstGeometry(count: number) {
  const geometry = useMemo(() => {
    const rnd = mulberry32(5)
    const uv = new Float32Array(count * 2)
    const seed = new Float32Array(count)
    for (let i = 0; i < count; i++) {
      uv[i * 2] = rnd()
      uv[i * 2 + 1] = rnd()
      seed[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aUv', new THREE.BufferAttribute(uv, 2))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    return g
  }, [count])
  useEffect(() => () => geometry.dispose(), [geometry])
  return geometry
}

export function JourneyFrames({ journey, burstCount }: { journey: Journey; burstCount: number }) {
  const textures = useFrameTextures(journey.stations)
  const burst = useBurstGeometry(burstCount)
  return (
    <group>
      {journey.stations.map((st, i) => (
        <Frame key={st.memory.id} station={st} journey={journey} texture={textures[i]} burst={burst} />
      ))}
    </group>
  )
}

const tmp = { v: new THREE.Vector3(), q: new THREE.Quaternion(), m: new THREE.Matrix4(), s: new THREE.Vector3(), e: new THREE.Euler() }

function Frame({ station, journey, texture, burst }: { station: StationFrame; journey: Journey; texture: THREE.Texture | null; burst: THREE.BufferGeometry }) {
  const gl = useThree((s) => s.gl)
  const { index, width } = station
  const fa = station.memory.width / station.memory.height
  const height = width / fa
  const border = width * 0.03
  const size = useMemo(() => new THREE.Vector2(width + border * 2, height + border * 2), [width, height, border])
  const geometry = useMemo(() => new THREE.PlaneGeometry(size.x, size.y), [size])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: frameVertex,
    fragmentShader: frameFragment,
    uniforms: {
      uMap: { value: null }, uHasMap: { value: 0 }, uSize: { value: size }, uBorder: { value: border }, uRadius: { value: border * 2.2 },
      uTime: { value: 0 }, uOpacity: { value: 0 }, uFocus: { value: 0 }, uSeed: { value: index * 0.37 + 0.1 }, uDissolve: { value: 0 },
    },
    transparent: true,
    toneMapped: false, // photographs keep their true colours
  }), [size, border, index])
  const burstMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: burstVertex,
    fragmentShader: burstFragment,
    uniforms: {
      uMap: { value: null }, uHasMap: { value: 0 }, uSize: { value: size }, uDissolve: { value: 0 }, uSeed: { value: index * 0.37 + 0.1 },
      uTime: { value: 0 }, uPixelRatio: { value: 1 }, uFlow: { value: new THREE.Vector3(0, 0, -1) },
    },
    ...additive,
    fog: false,
  }), [size, index])
  const glowMat = useMemo(() => new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(1.1, 0.6, 0.95), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0 }), [])
  useEffect(() => () => { geometry.dispose(); material.dispose(); burstMat.dispose(); glowMat.dispose() }, [geometry, material, burstMat, glowMat])

  useEffect(() => {
    for (const m of [material, burstMat]) {
      m.uniforms.uMap.value = texture
      m.uniforms.uHasMap.value = texture ? 1 : 0
    }
  }, [texture, material, burstMat])

  // Where the particles stream: on along the path (the way the camera is about to travel).
  const flow = useMemo(() => {
    const t = journey.stationT[index]
    return journey.curve.getTangent(Math.min(1, t + 0.01)).normalize()
  }, [journey, index])
  // Finale: first a loose cloud in front of the camera, then a place on the heart.
  const finale = useMemo(() => {
    const rnd = mulberry32(100 + index)
    const camF = journey.curve.getPoint(journey.finaleT)
    const c = journey.heart.center
    const scatter = camF.clone().lerp(c, 0.55).add(new THREE.Vector3((rnd() - 0.5) * journey.heart.width * 0.7, (rnd() - 0.5) * journey.heart.width * 0.5, (rnd() - 0.5) * 2))
    const slot = journey.heart.slots[index]
    return { scatter, slot: slot.pos, slotScale: slot.width / width, camF }
  }, [journey, index, width])

  const group = useRef<THREE.Group>(null)
  const points = useRef<THREE.Points>(null)
  const glow = useRef<THREE.Sprite>(null)
  const focus = useRef(0)
  const phase = index * 1.9

  useFrame((state, dt) => {
    const g = group.current
    if (!g) return
    const t = state.clock.elapsedTime
    const s = love.get()
    const parkedHere = s.stage === 'journey' && !s.moving && s.station === index
    focus.current += ((parkedHere ? 1 : 0) - focus.current) * Math.min(1, dt * 3)
    const fm = scene2.finaleMode
    let dissolve: number
    let opacity: number
    if (fm > 0.5) {
      // finale: re-materialise, then glide into the heart and face the camera
      dissolve = (1 - scene2.show) * DISSOLVED
      opacity = 1
      const h = scene2.heart
      g.position.copy(finale.scatter).lerp(finale.slot, h * h * (3 - 2 * h))
      g.position.y += Math.sin(t * 0.6 + phase) * 0.08
      g.scale.setScalar(THREE.MathUtils.lerp(finale.slotScale * 1.35, finale.slotScale, h))
      tmp.m.lookAt(g.position, state.camera.position, THREE.Object3D.DEFAULT_UP)
      g.quaternion.setFromRotationMatrix(tmp.m)
      g.rotateY(Math.PI)
      g.rotateZ(Math.sin(t * 0.4 + phase) * 0.04 * (1 - h))
    } else {
      dissolve = scene2.dissolve[index] ?? 0
      const dist = station.pos.distanceTo(state.camera.position)
      opacity = THREE.MathUtils.smoothstep(52 - dist, 0, 26) * scene2.reveal
      const calm = 1 - focus.current * 0.7
      g.position.copy(station.pos)
      g.position.y += Math.sin(t * 0.45 + phase) * 0.12 * calm
      g.quaternion.copy(station.quat)
      tmp.e.set(Math.sin(t * 0.25 + phase * 1.3) * 0.025 * calm, Math.sin(t * 0.3 + phase) * 0.05 * calm, 0)
      tmp.q.setFromEuler(tmp.e)
      g.quaternion.multiply(tmp.q)
      g.scale.setScalar(1)
    }
    const u = material.uniforms
    u.uTime.value = t
    u.uFocus.value = focus.current
    u.uDissolve.value = dissolve
    u.uOpacity.value = opacity
    // nothing to draw once dissolved or faded far away (unless shaders are still warming up)
    const show = scene2.warm || (dissolve < 1 && opacity > 0.003)
    g.visible = scene2.warm || show || (dissolve > 0 && dissolve < DISSOLVED)
    const mesh = g.children[1] as THREE.Mesh
    if (mesh) mesh.visible = show
    if (glow.current) {
      glow.current.visible = show
      glowMat.opacity = (0.25 + focus.current * 0.2) * opacity * Math.max(0, 1 - dissolve * 1.4)
    }
    const p = points.current
    if (p) {
      p.visible = scene2.warm || (dissolve > 0.001 && dissolve < DISSOLVED - 0.001)
      const b = burstMat.uniforms
      b.uDissolve.value = dissolve
      b.uTime.value = t
      b.uPixelRatio.value = gl.getPixelRatio()
      ;(b.uFlow.value as THREE.Vector3).copy(fm > 0.5 ? tmp.v.set(0, 0.15, 0) : flow)
    }
  })

  return (
    <group ref={group}>
      <sprite ref={glow} material={glowMat} scale={[size.x * 1.6, size.y * 1.9, 1]} position={[0, 0, -0.2]} />
      <mesh
        geometry={geometry}
        material={material}
        onClick={(e) => {
          e.stopPropagation()
          const s = love.get()
          if (s.stage === 'journey' && !s.moving && s.station === index) openViewer()
        }}
      />
      <points ref={points} geometry={burst} material={burstMat} frustumCulled={false} />
    </group>
  )
}
