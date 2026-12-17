import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import nameFont from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-600-normal.woff?url'
import { mulberry32 } from '../../components/three/materialUtils'
import { score } from '../../phase2/audio/loveScore'
import { PLACES, SKY_HEART_WIDTH, fx } from '../fx'
import { Formation, formationArrays } from './Formation'
import { heartOutline, heartPoint, heartShape, textPoints } from './shapes'
import { FW_MAX, fireworkFragment, fireworkVertex, moteFragment, moteVertex } from './shaders3'
import type { CelebQuality } from './quality3'

const S = PLACES.sky
const HALF = SKY_HEART_WIDTH / 2
/** Width of the name "HARSU ♥" once formed. */
const NAME_W = SKY_HEART_WIDTH * 0.98

/** Particles rise from the island and the castle into a heart, then become her name. */
function RisingHeart({ count }: { count: number }) {
  const [version, setVersion] = useState(0)
  const data = useMemo(() => {
    const rnd = mulberry32(2026)
    const d = formationArrays(count)
    const v = new THREE.Vector2()
    const palette = [new THREE.Color('#ffd27a'), new THREE.Color('#ff9fc8'), new THREE.Color('#cdb0ff'), new THREE.Color('#fff0d2')]
    for (let i = 0; i < count; i++) {
      // from all over the world: the island, the courtyard, the towers
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(rnd()) * 34
      const sx = Math.cos(a) * r
      const sz = -14 + Math.sin(a) * r
      const sy = rnd() < 0.25 ? 8 + rnd() * 24 : 0.3 + rnd() * 6
      d.start.set([sx, sy, sz], i * 3)
      // a rising spiral toward the sky
      d.ctrl.set([sx * 0.45 + Math.cos(a + 1.4) * 10, 26 + rnd() * 14, sz * 0.5 - 30 + Math.sin(a + 1.4) * 10], i * 3)
      heartPoint(rnd, 0.62, v)
      d.end.set([S.x + v.x * HALF, S.y + v.y * HALF, S.z + (rnd() - 0.5) * 1.6], i * 3)
      d.end2.set([S.x + v.x * HALF, S.y + v.y * HALF, S.z], i * 3) // filled in with the name below
      const c = palette[i % palette.length]
      d.color.set([c.r * 1.35, c.g * 1.35, c.b * 1.35], i * 3)
      d.delay[i] = rnd()
      d.size[i] = 0.7 + rnd() * 1.1
      d.seed[i] = rnd()
    }
    return d
  }, [count])

  // once the font is ready, the second shape (her name) is sampled from it
  useEffect(() => {
    let alive = true
    const family = '"Cormorant Garamond", Georgia, serif'
    const build = () => {
      if (!alive) return
      const rnd = mulberry32(77)
      const { points } = textPoints('HARSU', NAME_W, family, rnd, count)
      for (let i = 0; i < count; i++) {
        const p = points[i % points.length]
        // spare particles beyond the text's own points sparkle gently around the letters
        const extra = i >= points.length
        data.end2.set([S.x + p.x + (extra ? (rnd() - 0.5) * 1.2 : 0), S.y + p.y + (extra ? (rnd() - 0.5) * 1.2 : 0), S.z + p.z + 0.4], i * 3)
      }
      setVersion((v) => v + 1)
    }
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts?.load) fonts.load(`600 120px ${family}`).then(build, build)
    else build()
    return () => { alive = false }
  }, [count, data])

  return (
    <Formation
      data={data}
      end2Version={version}
      scale={6}
      sizeMul={2.4}
      read={() => ({ progress: fx.rise, morph: fx.morph, alpha: fx.riseAlpha * (1 - fx.name * 0.55) })}
    />
  )
}

/** Bright stars on the heart's outline joined by faint lines: a constellation. */
function Constellation() {
  const gl = useThree((s) => s.gl)
  const built = useMemo(() => {
    const n = 26
    const v = new THREE.Vector2()
    const pts: number[] = []
    for (let i = 0; i < n; i++) {
      heartOutline((i / n) * Math.PI * 2, v)
      pts.push(S.x + v.x * HALF * 1.06, S.y + v.y * HALF * 1.06, S.z + 0.8)
    }
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.2, 0.95, 1.3), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    starGeo.setAttribute('aColor', new THREE.Float32BufferAttribute(pts.map((_, i) => (i % 3 === 2 ? 1.6 : 1.8)), 3))
    starGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(new Array(n).fill(0).map((_, i) => (i % 3 === 0 ? 9 : 6)), 1))
    starGeo.setAttribute('aSeed', new THREE.Float32BufferAttribute(new Array(n).fill(0).map((_, i) => i / n), 1))
    const starMat = new THREE.ShaderMaterial({
      vertexShader: moteVertex, fragmentShader: moteFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDrift: { value: 0 }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    return { lineGeo, lineMat, starGeo, starMat }
  }, [])
  useEffect(() => () => { built.lineGeo.dispose(); built.lineMat.dispose(); built.starGeo.dispose(); built.starMat.dispose() }, [built])
  const line = useMemo(() => new THREE.LineLoop(built.lineGeo, built.lineMat), [built])
  useFrame((state) => {
    built.lineMat.opacity = fx.constellation * 0.35
    const u = built.starMat.uniforms
    u.uAlpha.value = fx.constellation
    u.uTime.value = state.clock.elapsedTime
    u.uPixelRatio.value = gl.getPixelRatio()
  })
  return (
    <>
      <primitive object={line} />
      <points geometry={built.starGeo} material={built.starMat} frustumCulled={false} />
    </>
  )
}

/** HARSU in gold, given depth by stacked layers (front: polished gold; behind: rose-gold to plum). */
function NameIn3D({ layers }: { layers: number }) {
  const fontSize = NAME_W * 0.205
  const mats = useMemo(() => {
    const front = new THREE.MeshStandardMaterial({ color: '#ffd98f', metalness: 0.85, roughness: 0.22, emissive: '#ffb45e', emissiveIntensity: 0.55, transparent: true, opacity: 0, toneMapped: true })
    const sides = Array.from({ length: layers }, (_, i) => {
      const t = i / Math.max(1, layers - 1)
      const c = new THREE.Color('#f3a6c8').lerp(new THREE.Color('#5a2a78'), t)
      return new THREE.MeshStandardMaterial({ color: c, metalness: 0.5, roughness: 0.4, emissive: c, emissiveIntensity: 0.25 * (1 - t), transparent: true, opacity: 0 })
    })
    const heartGeo = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.35, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.1, bevelSegments: 4, curveSegments: 24 })
    heartGeo.center()
    const heartMat = new THREE.MeshPhysicalMaterial({ color: '#ff4f86', roughness: 0.2, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.1, emissive: '#ff2d6f', emissiveIntensity: 0.6, transparent: true, opacity: 0 })
    return { front, sides, heartGeo, heartMat }
  }, [layers])
  useEffect(() => () => { mats.front.dispose(); mats.sides.forEach((m) => m.dispose()); mats.heartGeo.dispose(); mats.heartMat.dispose() }, [mats])
  const group = useRef<THREE.Group>(null)
  const heart = useRef<THREE.Mesh>(null)
  const [textW, setTextW] = useState(NAME_W * 0.78)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const o = fx.name
    mats.front.opacity = o
    mats.front.emissiveIntensity = 0.45 + 0.15 * Math.sin(t * 1.4)
    mats.sides.forEach((m) => { m.opacity = o })
    mats.heartMat.opacity = o
    if (group.current) {
      group.current.visible = o > 0.001
      group.current.rotation.y = Math.sin(t * 0.25) * 0.06
      group.current.position.y = S.y + Math.sin(t * 0.6) * 0.25
    }
    if (heart.current) {
      const beat = 1 + Math.max(0, Math.sin(t * 2.4)) * 0.06
      heart.current.scale.setScalar(fontSize * 0.62 * beat)
      heart.current.rotation.y = Math.sin(t * 0.8) * 0.35
    }
  })
  const depth = 0.07
  return (
    <group ref={group} position={[S.x, S.y, S.z + 1.2]}>
      <group position={[-fontSize * 0.42, 0, 0]}>
        {mats.sides.map((m, i) => (
          <Text key={i} font={nameFont} fontSize={fontSize} letterSpacing={0.06} anchorX="center" anchorY="middle" material={m} position={[0, -i * 0.012, -(i + 1) * depth * (fontSize / 6)]}>
            HARSU
          </Text>
        ))}
        <Text font={nameFont} fontSize={fontSize} letterSpacing={0.06} anchorX="center" anchorY="middle" material={mats.front}
          onSync={(m: THREE.Mesh & { textRenderInfo?: { blockBounds: number[] } }) => { const b = m.textRenderInfo?.blockBounds; if (b) setTextW(b[2] - b[0]) }}>
          HARSU
        </Text>
      </group>
      <mesh ref={heart} geometry={mats.heartGeo} material={mats.heartMat} position={[-fontSize * 0.42 + textW / 2 + fontSize * 0.55, fontSize * 0.02, 0]} />
    </group>
  )
}

/** A glowing ring of particles slowly circling the final message. */
function Halo({ count }: { count: number }) {
  const gl = useThree((s) => s.gl)
  const built = useMemo(() => {
    const rnd = mulberry32(5)
    const pos = new Float32Array(count * 3)
    const col = new Float32Array(count * 3)
    const size = new Float32Array(count)
    const seed = new Float32Array(count)
    const palette = [new THREE.Color('#ffd98f'), new THREE.Color('#ffb0d4'), new THREE.Color('#d2b6ff')]
    for (let i = 0; i < count; i++) {
      const a = (i / count) * Math.PI * 2 + rnd() * 0.05
      const r = 1 + (rnd() - 0.5) * 0.12
      pos.set([Math.cos(a) * r * NAME_W * 0.62, Math.sin(a) * r * NAME_W * 0.3, (rnd() - 0.5) * 2], i * 3)
      const c = palette[i % 3]
      col.set([c.r * 1.3, c.g * 1.3, c.b * 1.3], i * 3)
      size[i] = 1.5 + rnd() * 2.5
      seed[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aColor', new THREE.BufferAttribute(col, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(size, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      vertexShader: moteVertex, fragmentShader: moteFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDrift: { value: 0.5 }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    return { g, m }
  }, [count])
  useEffect(() => () => { built.g.dispose(); built.m.dispose() }, [built])
  const ref = useRef<THREE.Points>(null)
  useFrame((state, dt) => {
    built.m.uniforms.uAlpha.value = fx.halo
    built.m.uniforms.uTime.value = state.clock.elapsedTime
    built.m.uniforms.uPixelRatio.value = gl.getPixelRatio()
    if (ref.current) {
      ref.current.rotation.z += dt * 0.05
      ref.current.visible = fx.halo > 0.001
    }
  })
  return <points ref={ref} geometry={built.g} material={built.m} position={[S.x, S.y, S.z + 1]} frustumCulled={false} />
}

/** Gentle fireworks far behind the castle: a pool of bursts recycled round-robin. */
function Fireworks({ bursts, per }: { bursts: number; per: number }) {
  const gl = useThree((s) => s.gl)
  const n = Math.min(bursts, FW_MAX)
  const built = useMemo(() => {
    const rnd = mulberry32(31)
    const total = n * per
    const dir = new Float32Array(total * 3)
    const speed = new Float32Array(total)
    const burst = new Float32Array(total)
    const seed = new Float32Array(total)
    const v = new THREE.Vector3()
    for (let i = 0; i < total; i++) {
      v.set(rnd() * 2 - 1, rnd() * 2 - 1, rnd() * 2 - 1).normalize()
      dir.set([v.x, v.y, v.z], i * 3)
      speed[i] = 0.75 + rnd() * 0.25
      burst[i] = Math.floor(i / per)
      seed[i] = rnd()
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3))
    g.setAttribute('aDir', new THREE.BufferAttribute(dir, 3))
    g.setAttribute('aSpeed', new THREE.BufferAttribute(speed, 1))
    g.setAttribute('aBurst', new THREE.BufferAttribute(burst, 1))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1))
    const m = new THREE.ShaderMaterial({
      vertexShader: fireworkVertex, fragmentShader: fireworkFragment,
      uniforms: {
        uOrigin: { value: Array.from({ length: FW_MAX }, () => new THREE.Vector3()) },
        uStart: { value: new Array(FW_MAX).fill(-100) },
        uColor: { value: Array.from({ length: FW_MAX }, () => new THREE.Color()) },
        uRadius: { value: new Array(FW_MAX).fill(10) },
        uTime: { value: 0 }, uPixelRatio: { value: 1 }, uAlpha: { value: 0.9 },
      },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    return { g, m, rnd }
  }, [n, per])
  useEffect(() => () => { built.g.dispose(); built.m.dispose() }, [built])
  const state = useRef({ next: 0, slot: 0 })
  const colors = useMemo(() => ['#ffcf7a', '#ff9cc6', '#c9a8ff', '#fff0c8', '#ffb38a'].map((c) => new THREE.Color(c).multiplyScalar(1.5)), [])
  useFrame(({ clock }) => {
    const t = clock.elapsedTime
    const u = built.m.uniforms
    u.uTime.value = t
    u.uPixelRatio.value = gl.getPixelRatio()
    const s = state.current
    if (fx.fireworks <= 0.01) { s.next = Math.max(s.next, t); return }
    if (t < s.next) return
    const r = built.rnd
    const i = s.slot
    s.slot = (s.slot + 1) % n
    ;(u.uOrigin.value as THREE.Vector3[])[i].set((r() - 0.5) * 150, 34 + r() * 44, -125 - r() * 40)
    ;(u.uStart.value as number[])[i] = t
    ;(u.uColor.value as THREE.Color[])[i].copy(colors[(r() * colors.length) | 0])
    ;(u.uRadius.value as number[])[i] = 9 + r() * 7
    score.firework(0.35 + r() * 0.3, 0.6 + fx.fireworks * 0.5)
    // calmer = fewer: one every ~3.5 s at the gentlest, ~0.8 s at the peak
    s.next = t + THREE.MathUtils.lerp(3.6, 0.8, fx.fireworks) * (0.65 + r() * 0.7)
  })
  return <points geometry={built.g} material={built.m} frustumCulled={false} renderOrder={-2} />
}

export function SkyFinale({ quality }: { quality: CelebQuality }) {
  return (
    <>
      <RisingHeart count={quality.sky} />
      <Constellation />
      <NameIn3D layers={quality.nameLayers} />
      <Halo count={quality.tier === 'low' ? 140 : 260} />
      <Fireworks bursts={quality.fireworkBursts} per={quality.fireworkParticles} />
    </>
  )
}
