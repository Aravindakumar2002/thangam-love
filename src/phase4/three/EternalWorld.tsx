import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FloatingIslands } from '../../components/three/FloatingIslands'
import { GlowFlowers, type FlowerSpec } from '../../components/three/GlowFlowers'
import { additive, mulberry32 } from '../../components/three/materialUtils'
import { butterflyFragment, butterflyVertex } from '../../shaders/butterfly'
import { Formation, formationArrays } from '../../phase3/three/Formation'
import { heartOutline, heartPoint, heartShape, textPoints } from '../../phase3/three/shapes'
import { fx } from '../../phase3/fx'
import type { CelebQuality } from '../../phase3/three/quality3'
import type { IslandSpec } from '../../scenes/worldLayout'
import { score } from '../../phase2/audio/loveScore'
import { eternal } from '../eternalStore'
import { heartMemories } from '../content'
import { CONST_W, HEART_W, NAME_W, PLACES4, SUN_DIR, fx4, hooks4, wish } from '../fx4'
import {
  constFragment, constVertex, flyerFragment, flyerVertex, glassFragment, glassVertex, glowFragment, glowVertex,
  photoFragment, photoVertex, sunriseFragment, sunriseVertex, trailFragment, trailVertex, treeStarFragment, treeStarVertex,
} from './shaders4'

/** Phase 4's budget per device tier. Effects scale in count, never disappear. */
export function eternalQuality(q: CelebQuality) {
  const t = q.tier
  return {
    dust: t === 'low' ? 900 : t === 'medium' ? 1600 : 2600,
    nameButterflies: t === 'low' ? 110 : t === 'medium' ? 160 : 220,
    treeStars: t === 'low' ? 80 : t === 'medium' ? 140 : 210,
    trail: t === 'low' ? 420 : t === 'medium' ? 700 : 1000,
  }
}

const NAME_FAMILY = '"Cormorant Garamond", Georgia, serif'
/** Phase 4's own objects only show from the moment the sun starts to rise (or while compiling). */
const shown = () => fx4.warm || eternal.get().active

// ------------------------------------------------------------------ the sunrise glow
function SunriseGlow() {
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: sunriseVertex, fragmentShader: sunriseFragment,
    uniforms: { uSun: { value: SUN_DIR.clone() }, uDawn: { value: 0 }, uTime: { value: 0 } },
    side: THREE.BackSide, depthTest: false, fog: false, ...additive,
  }), [])
  const geometry = useMemo(() => new THREE.SphereGeometry(480, 32, 16), [])
  useEffect(() => () => { material.dispose(); geometry.dispose() }, [material, geometry])
  const ref = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    const m = ref.current
    if (!m) return
    m.visible = fx4.warm || fx.dawn > 0.001
    if (!m.visible) return
    m.position.copy(state.camera.position)
    material.uniforms.uDawn.value = fx.dawn
    material.uniforms.uTime.value = state.clock.elapsedTime
  })
  return <mesh ref={ref} geometry={geometry} material={material} renderOrder={-9} frustumCulled={false} />
}

// ------------------------------------------------------------------ the glass heart
/** A gentle double heartbeat, 0..1. */
const beat = (t: number) => {
  const p = (t * 1.05) % 1
  return Math.exp(-Math.pow((p - 0.08) * 14, 2)) + 0.6 * Math.exp(-Math.pow((p - 0.28) * 14, 2))
}

function GlassHeart() {
  const built = useMemo(() => {
    const geo = new THREE.ExtrudeGeometry(heartShape(), { depth: 0.2, bevelEnabled: true, bevelThickness: 0.14, bevelSize: 0.09, bevelSegments: 8, curveSegments: 56 })
    geo.center()
    geo.computeVertexNormals()
    const make = (back: boolean) => new THREE.ShaderMaterial({
      vertexShader: glassVertex, fragmentShader: glassFragment,
      uniforms: { uAlpha: { value: 0 }, uTime: { value: 0 }, uBeat: { value: 0 }, uBack: { value: back ? 1 : 0 }, uLight: { value: new THREE.Vector3(0.4, 0.8, 0.6) } },
      side: back ? THREE.BackSide : THREE.FrontSide, fog: false,
      transparent: true, depthWrite: false,
      blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    })
    const glowGeo = new THREE.PlaneGeometry(1, 1)
    const glowMat = new THREE.ShaderMaterial({ vertexShader: glowVertex, fragmentShader: glowFragment, uniforms: { uColor: { value: new THREE.Color(1.0, 0.62, 0.78) }, uAlpha: { value: 0 } }, fog: false, ...additive })
    return { geo, back: make(true), front: make(false), glowGeo, glowMat }
  }, [])
  useEffect(() => () => { built.geo.dispose(); built.back.dispose(); built.front.dispose(); built.glowGeo.dispose(); built.glowMat.dispose() }, [built])
  const group = useRef<THREE.Group>(null)
  const glow = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    const g = group.current
    if (!g) return
    const a = fx4.heart
    g.visible = fx4.warm || a > 0.001
    if (!g.visible) return
    const t = state.clock.elapsedTime
    const b = beat(t)
    for (const m of [built.back, built.front]) {
      m.uniforms.uAlpha.value = Math.max(a, fx4.warm ? 0.01 : 0)
      m.uniforms.uTime.value = t
      m.uniforms.uBeat.value = fx4.heartGlow * (0.55 + 0.45 * b)
    }
    const s = HEART_W * (0.72 + 0.28 * a) * (1 + b * 0.028 * fx4.heartGlow)
    g.scale.set(s, s, s)
    g.rotation.y = Math.sin(t * 0.28) * 0.32
    g.rotation.z = Math.sin(t * 0.21) * 0.03
    g.position.set(PLACES4.heart.x, PLACES4.heart.y + Math.sin(t * 0.5) * 0.35, PLACES4.heart.z)
    if (glow.current) {
      glow.current.quaternion.copy(state.camera.quaternion)
      built.glowMat.uniforms.uAlpha.value = fx4.heartGlow * a * (0.6 + 0.4 * b) * 0.45
    }
  })
  return (
    <group ref={group}>
      <mesh geometry={built.geo} material={built.back} renderOrder={3} />
      <mesh geometry={built.geo} material={built.front} renderOrder={7} />
      <mesh ref={glow} geometry={built.glowGeo} material={built.glowMat} scale={1.9} renderOrder={2} />
    </group>
  )
}

/** Light gathering inside the heart; at the end it flies out and becomes her name. */
function HeartDust({ count }: { count: number }) {
  const [version, setVersion] = useState(0)
  const data = useMemo(() => {
    const rnd = mulberry32(1812)
    const d = formationArrays(count)
    const v = new THREE.Vector2()
    const h = PLACES4.heart
    const half = HEART_W * 0.5
    const palette = [new THREE.Color('#ffd27a'), new THREE.Color('#ff9fc8'), new THREE.Color('#cdb0ff'), new THREE.Color('#fff0d2'), new THREE.Color('#ffb48a')]
    for (let i = 0; i < count; i++) {
      // from all around: the sky, the sea of mist below, the island
      const a = rnd() * Math.PI * 2
      const r = 26 + rnd() * 50
      const sy = rnd() < 0.4 ? h.y - 25 - rnd() * 15 : h.y + (rnd() - 0.4) * 40
      d.start.set([h.x + Math.cos(a) * r, sy, h.z + Math.sin(a) * r * 0.7], i * 3)
      d.ctrl.set([h.x + Math.cos(a + 1.6) * r * 0.45, h.y + 8 + rnd() * 10, h.z + Math.sin(a + 1.6) * r * 0.35], i * 3)
      heartPoint(rnd, 0.3, v)
      // a heart with volume: thicker in the middle, thin at the edges
      const depth = Math.sqrt(Math.max(0, 1 - (v.x * v.x + v.y * v.y) * 0.75)) * HEART_W * 0.2
      d.end.set([h.x + v.x * half * 0.86, h.y + v.y * half * 0.86, h.z + (rnd() - 0.5) * 2 * depth], i * 3)
      d.end2.set([h.x, h.y, h.z], i * 3)
      const c = palette[i % palette.length]
      d.color.set([c.r * 1.3, c.g * 1.3, c.b * 1.3], i * 3)
      d.delay[i] = rnd()
      d.size[i] = 0.6 + rnd() * 0.9
      d.seed[i] = rnd()
    }
    return d
  }, [count])

  // her name, sampled from the font once it is ready
  useEffect(() => {
    let alive = true
    const build = () => {
      if (!alive) return
      const rnd = mulberry32(1218)
      const { points } = textPoints('HARSU', NAME_W, NAME_FAMILY, rnd, count)
      const n = PLACES4.name
      for (let i = 0; i < count; i++) {
        const p = points[i % points.length]
        const extra = i >= points.length
        data.end2.set([n.x + p.x + (extra ? (rnd() - 0.5) * 2.4 : 0), n.y + p.y + (extra ? (rnd() - 0.5) * 2.4 : 0), n.z + p.z * 0.6 - 1], i * 3)
      }
      setVersion((x) => x + 1)
    }
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts?.load) fonts.load(`600 120px ${NAME_FAMILY}`).then(build, build)
    else build()
    return () => { alive = false }
  }, [count, data])

  return (
    <Formation
      data={data}
      end2Version={version}
      scale={2}
      sizeMul={1.5}
      read={() => ({ progress: fx4.dust, morph: fx4.dustMorph, alpha: Math.max(fx4.dustAlpha, fx4.warm ? 0.01 : 0), sizeMul: 1.5 + fx4.dustMorph * 15 })}
    />
  )
}

/** The couple's photographs as tiny glowing memories drifting inside and around the heart. */
function HeartPhotos() {
  const gl = useThree((s) => s.gl)
  const memories = useMemo(() => heartMemories(7), [])
  const built = useMemo(() => {
    const geo = new THREE.PlaneGeometry(1, 1)
    const mats = memories.map((m) => new THREE.ShaderMaterial({
      vertexShader: photoVertex, fragmentShader: photoFragment,
      uniforms: { uMap: { value: null as THREE.Texture | null }, uHasMap: { value: 0 }, uAlpha: { value: 0 }, uAspect: { value: m.width / m.height }, uTime: { value: 0 } },
      transparent: true, depthWrite: false, fog: false,
    }))
    return { geo, mats }
  }, [memories])
  // only these few small frame textures are loaded, and only once Phase 4 is near
  useEffect(() => {
    const loader = new THREE.TextureLoader()
    const textures: THREE.Texture[] = []
    let alive = true
    memories.forEach((m, i) => {
      loader.load(m.frame, (tex) => {
        if (!alive) { tex.dispose(); return }
        tex.colorSpace = THREE.SRGBColorSpace
        tex.anisotropy = Math.min(4, gl.capabilities.getMaxAnisotropy())
        tex.generateMipmaps = true
        textures.push(tex)
        built.mats[i].uniforms.uMap.value = tex
        built.mats[i].uniforms.uHasMap.value = 1
      }, undefined, () => { /* keep the soft placeholder */ })
    })
    return () => { alive = false; textures.forEach((t) => t.dispose()) }
  }, [memories, built, gl])
  useEffect(() => () => { built.geo.dispose(); built.mats.forEach((m) => m.dispose()) }, [built])

  const meshes = useRef<(THREE.Mesh | null)[]>([])
  const tmp = useMemo(() => ({ q: new THREE.Quaternion(), e: new THREE.Euler() }), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const h = PLACES4.heart
    const n = memories.length
    const vis = fx4.warm || fx4.photos > 0.001
    for (let i = 0; i < n; i++) {
      const m = meshes.current[i]
      if (!m) continue
      m.visible = vis
      if (!vis) continue
      const mat = built.mats[i]
      // each memory appears in turn
      const k = THREE.MathUtils.clamp(fx4.photos * (n + 1.5) - i * 1.1, 0, 1)
      const fade = k * k * (3 - 2 * k) * (1 - fx4.dustMorph) * (1 - fx4.dim * 0.55)
      mat.uniforms.uAlpha.value = Math.max(fade, fx4.warm ? 0.01 : 0)
      mat.uniforms.uTime.value = t + i * 3.1
      // a slow, shared orbit with depth, some memories in front of the glass, some within it
      const a = (i / n) * Math.PI * 2 + t * 0.09 + 0.4
      const rx = HEART_W * 0.43
      const ry = HEART_W * 0.27
      m.position.set(h.x + Math.cos(a) * rx, h.y - 0.6 + Math.sin(a) * ry + Math.sin(t * 0.6 + i) * 0.25, h.z + 1.8 + Math.sin(a + 1.2) * 3.2)
      m.quaternion.copy(state.camera.quaternion)
      tmp.e.set(Math.sin(t * 0.37 + i * 1.7) * 0.12, Math.sin(t * 0.29 + i) * 0.22, Math.sin(t * 0.23 + i * 2.3) * 0.08)
      m.quaternion.multiply(tmp.q.setFromEuler(tmp.e))
      const w = 3.8 * (0.75 + 0.25 * fade)
      m.scale.set(w, w / (mat.uniforms.uAspect.value as number), 1)
    }
  })
  return (
    <group>
      {memories.map((m, i) => (
        <mesh key={m.id} ref={(el) => { meshes.current[i] = el }} geometry={built.geo} material={built.mats[i]} renderOrder={5} />
      ))}
    </group>
  )
}

// ------------------------------------------------------------------ the sanctuary island and its wish tree
interface Branch { a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; r: number; depth: number }

/** A fantasy tree: a gently curving trunk that divides into slender branches (one merged mesh). */
function buildTree(seed: number, height: number) {
  const rnd = mulberry32(seed)
  const branches: Branch[] = []
  const tips: THREE.Vector3[] = []
  const grow = (from: THREE.Vector3, dir: THREE.Vector3, len: number, r: number, depth: number) => {
    const bend = new THREE.Vector3((rnd() - 0.5) * 0.5, 0.15, (rnd() - 0.5) * 0.5).multiplyScalar(len)
    const mid = from.clone().addScaledVector(dir, len * 0.5).add(bend.clone().multiplyScalar(0.35))
    const end = from.clone().addScaledVector(dir, len).add(bend.clone().multiplyScalar(0.2))
    branches.push({ a: from, b: mid, c: end, r, depth })
    if (depth >= 4) { tips.push(end); return }
    const kids = depth === 0 ? 3 : 2 + (rnd() < 0.45 ? 1 : 0)
    for (let k = 0; k < kids; k++) {
      const yaw = (k / kids) * Math.PI * 2 + rnd() * 1.2 + depth
      // a wide, rounded crown: branches lean further out as they divide, the last ones droop a little
      const spread = 0.72 + depth * 0.2 + rnd() * 0.3
      const nd = new THREE.Vector3(Math.cos(yaw) * Math.sin(spread), Math.cos(spread) - (depth >= 3 ? 0.25 : 0), Math.sin(yaw) * Math.sin(spread) * 0.7)
      nd.lerp(dir, 0.15).normalize()
      grow(end, nd, len * (0.74 + rnd() * 0.12), r * 0.62, depth + 1)
    }
  }
  grow(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 1, 0), height * 0.3, height * 0.06, 0)
  const geos = branches.map((br) => {
    const curve = new THREE.QuadraticBezierCurve3(br.a, br.b, br.c)
    const g = new THREE.TubeGeometry(curve, br.depth < 2 ? 8 : 4, br.r, br.depth < 2 ? 8 : 5, false)
    const n = g.getAttribute('position').count
    const col = new Float32Array(n * 3)
    const dark = new THREE.Color('#3b1f52')
    const light = new THREE.Color('#b98ad8')
    const c = dark.clone().lerp(light, br.depth / 5)
    for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3)
    g.setAttribute('color', new THREE.BufferAttribute(col, 3))
    g.deleteAttribute('uv')
    return g
  })
  const merged = mergeGeometries(geos) ?? new THREE.BufferGeometry()
  geos.forEach((g) => g.dispose())
  return { geometry: merged, tips, branches }
}

/** Index of the stars on the tree that can be chosen (spread across the canopy). */
const WISH_STARS = 9

function WishTree({ stars }: { stars: number }) {
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const tree = useMemo(() => buildTree(4242, PLACES4.treeHeight), [])
  const barkMat = useMemo(() => new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.1, emissive: '#7a3a8c', emissiveIntensity: 0.22 }), [])
  // stars hanging from the branches: the tips first (the wish stars among them), then along the branches
  const starData = useMemo(() => {
    const rnd = mulberry32(99)
    const pts: number[] = []
    const col: number[] = []
    const size: number[] = []
    const seed: number[] = []
    const index: number[] = []
    const palette = [new THREE.Color('#ffe2a0'), new THREE.Color('#ffc0dc'), new THREE.Color('#e0ccff'), new THREE.Color('#fff4dc')]
    // wish stars: the tips spread most evenly around the canopy (by angle), hanging a little below
    const tips = [...tree.tips].sort((a, b) => Math.atan2(a.z, a.x) - Math.atan2(b.z, b.x))
    const front = tips.filter((p) => p.z > -1.5)
    const pool = front.length >= WISH_STARS ? front : tips
    const step = pool.length / WISH_STARS
    const chosen = new Set<THREE.Vector3>()
    for (let k = 0; k < WISH_STARS && k < pool.length; k++) chosen.add(pool[Math.floor(k * step + step / 2)])
    let wi = 0
    for (const p of tree.tips) {
      const isWish = chosen.has(p)
      pts.push(p.x, p.y - (isWish ? 1.1 : 0.25), p.z)
      const c = isWish ? new THREE.Color('#ffc964') : palette[(rnd() * palette.length) | 0]
      col.push(c.r * 1.6, c.g * 1.5, c.b * 1.3)
      size.push(isWish ? 16 : 3.5 + rnd() * 2.5)
      seed.push(rnd())
      index.push(isWish ? wi++ : -1)
    }
    // smaller twinkles along the outer branches
    const outer = tree.branches.filter((b) => b.depth >= 2)
    for (let i = 0; i < stars; i++) {
      const b = outer[(rnd() * outer.length) | 0]
      const u = rnd()
      const p = new THREE.Vector3().copy(b.a).lerp(b.c, u).add(new THREE.Vector3((rnd() - 0.5) * 1.6, (rnd() - 0.6) * 1.2, (rnd() - 0.5) * 1.6))
      pts.push(p.x, p.y, p.z)
      const c = palette[(rnd() * palette.length) | 0]
      col.push(c.r * 1.3, c.g * 1.3, c.b * 1.3)
      size.push(1.8 + rnd() * 2.2)
      seed.push(rnd())
      index.push(-1)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(col, 3))
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seed, 1))
    g.setAttribute('aIndex', new THREE.Float32BufferAttribute(index, 1))
    const wishPositions: THREE.Vector3[] = []
    for (let i = 0; i < index.length; i++) if (index[i] >= 0) wishPositions[index[i]] = new THREE.Vector3(pts[i * 3], pts[i * 3 + 1], pts[i * 3 + 2])
    return { g, wishPositions }
  }, [tree, stars])
  const starMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: treeStarVertex, fragmentShader: treeStarFragment,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uPicked: { value: -1 }, uAlpha: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
  }), [])
  useEffect(() => () => { tree.geometry.dispose(); barkMat.dispose(); starData.g.dispose(); starMat.dispose() }, [tree, barkMat, starData, starMat])

  const flowers = useMemo<FlowerSpec[]>(() => {
    const rnd = mulberry32(77)
    const R = PLACES4.islandRadius
    return Array.from({ length: 7 }, (_, i) => {
      const a = (i / 7) * Math.PI * 2 + rnd() * 0.5
      const r = (0.32 + rnd() * 0.3) * R
      // meadow height at this radius (the island's dome profile)
      const y = (0.29 - 0.13 * Math.pow(r / R / 0.7, 2) * 0.7) * 0.9 * R - 0.2
      return { pos: new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r), height: 1.6 + rnd() * 1.6, size: 1.0 + rnd() * 0.5, seed: 900 + i }
    })
  }, [])
  const islands = useMemo<IslandSpec[]>(() => [{ pos: [PLACES4.island.x, PLACES4.island.y, PLACES4.island.z], radius: PLACES4.islandRadius, seed: 41, waterfall: true, hero: true }], [])

  const root = useRef<THREE.Group>(null)
  const treeGroup = useRef<THREE.Group>(null)
  const tmp = useMemo(() => ({ v: new THREE.Vector3(), fwd: new THREE.Vector3(), down: new THREE.Vector3() }), [])

  // let the overlay pick the star nearest her tap
  useEffect(() => {
    hooks4.pick = (clientX, clientY) => {
      const g = treeGroup.current
      if (!g) return -1
      g.updateWorldMatrix(true, false)
      const rect = gl.domElement.getBoundingClientRect()
      let best = 0
      let bestD = Infinity
      starData.wishPositions.forEach((p, i) => {
        tmp.v.copy(p).applyMatrix4(g.matrixWorld).project(camera)
        const x = rect.left + (tmp.v.x * 0.5 + 0.5) * rect.width
        const y = rect.top + (-tmp.v.y * 0.5 + 0.5) * rect.height
        const d = (x - clientX) ** 2 + (y - clientY) ** 2
        if (d < bestD) { bestD = d; best = i }
      })
      wish.index = best
      wish.from.copy(starData.wishPositions[best]).applyMatrix4(g.matrixWorld)
      camera.getWorldDirection(tmp.fwd)
      wish.near.copy(camera.position).addScaledVector(tmp.fwd, 7).add(tmp.down.set(0, -0.6, 0))
      starMat.uniforms.uPicked.value = best
      return best
    }
    return () => { hooks4.pick = null }
  }, [gl, camera, starData, starMat, tmp])

  // a fresh run puts the star back on its branch
  useEffect(() => eternal.subscribe(() => { if (eternal.get().wished < 0) starMat.uniforms.uPicked.value = -1 }), [starMat])

  const phase = 41 * 1.7
  useFrame((state) => {
    const r = root.current
    if (!r) return
    r.visible = shown() || fx.dawn > 0.001
    if (!r.visible) return
    const t = state.clock.elapsedTime
    // ride with the island's gentle bobbing
    treeGroup.current?.position.set(PLACES4.tree.x, PLACES4.tree.y + Math.sin(t * 0.35 + phase) * 0.35, PLACES4.tree.z)
    const u = starMat.uniforms
    u.uTime.value = t
    u.uPixelRatio.value = gl.getPixelRatio()
    u.uAlpha.value = Math.max(0.35 + fx4.tree * 0.65, fx4.warm ? 1 : 0)
    barkMat.emissiveIntensity = 0.18 + fx4.tree * 0.22
  })

  return (
    <group ref={root}>
      <FloatingIslands islands={islands} />
      <group ref={treeGroup} position={PLACES4.tree}>
        <mesh geometry={tree.geometry} material={barkMat} />
        <points geometry={starData.g} material={starMat} frustumCulled={false} renderOrder={6} />
        <group position={[0, -PLACES4.tree.y + PLACES4.island.y, 0]}>
          <GlowFlowers flowers={flowers} />
        </group>
      </group>
    </group>
  )
}

// ------------------------------------------------------------------ the wish: flight, trail and constellation
const C = PLACES4.constellation
const CH = CONST_W / 2
/** Point on the constellation heart, u ∈ [0, 1] (starts at the top notch, goes round once). */
function constPoint(u: number, out: THREE.Vector3) {
  const v = heartOutline(u * Math.PI * 2, new THREE.Vector2())
  return out.set(C.x + v.x * CH, C.y + v.y * CH, C.z)
}

function WishFlight({ trailCount }: { trailCount: number }) {
  const gl = useThree((s) => s.gl)
  const built = useMemo(() => {
    // the star itself
    const starGeo = new THREE.BufferGeometry()
    starGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3))
    const starMat = new THREE.ShaderMaterial({
      vertexShader: flyerVertex, fragmentShader: flyerFragment,
      uniforms: { uPixelRatio: { value: 1 }, uSize: { value: 20 }, uTime: { value: 0 }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })
    // its golden trail: a ring buffer of particles, written where the star passes
    const n = trailCount
    const trailGeo = new THREE.BufferGeometry()
    trailGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage))
    trailGeo.setAttribute('aBorn', new THREE.BufferAttribute(new Float32Array(n).fill(-100), 1).setUsage(THREE.DynamicDrawUsage))
    trailGeo.setAttribute('aSize', new THREE.BufferAttribute(new Float32Array(n).fill(1), 1).setUsage(THREE.DynamicDrawUsage))
    const seeds = new Float32Array(n)
    const rnd = mulberry32(7)
    for (let i = 0; i < n; i++) seeds[i] = rnd()
    trailGeo.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    const trailMat = new THREE.ShaderMaterial({
      vertexShader: trailVertex, fragmentShader: trailFragment,
      uniforms: { uTime: { value: 0 }, uLife: { value: 2.8 }, uPixelRatio: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })
    // the constellation: fine dots all the way round, brighter nodes at intervals
    const dots = 360
    const nodes = 26
    const pos: number[] = []
    const order: number[] = []
    const size: number[] = []
    const node: number[] = []
    const p = new THREE.Vector3()
    for (let i = 0; i < dots; i++) { const u = i / dots; constPoint(u, p); pos.push(p.x, p.y, p.z); order.push(u); size.push(9); node.push(0) }
    for (let i = 0; i < nodes; i++) { const u = i / nodes; constPoint(u, p); pos.push(p.x, p.y, p.z + 0.5); order.push(u + 0.002); size.push(i % 2 ? 30 : 42); node.push(1) }
    const constGeo = new THREE.BufferGeometry()
    constGeo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
    constGeo.setAttribute('aOrder', new THREE.Float32BufferAttribute(order, 1))
    constGeo.setAttribute('aSize', new THREE.Float32BufferAttribute(size, 1))
    constGeo.setAttribute('aNode', new THREE.Float32BufferAttribute(node, 1))
    const constMat = new THREE.ShaderMaterial({
      vertexShader: constVertex, fragmentShader: constFragment,
      uniforms: { uTrace: { value: 0 }, uGlow: { value: 0 }, uTime: { value: 0 }, uPixelRatio: { value: 1 }, uAlpha: { value: 1 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false,
    })
    // faint lines joining the stars, drawn as the star passes
    const linePts: number[] = []
    const LINE_SEG = 200
    for (let i = 0; i <= LINE_SEG; i++) { constPoint(i / LINE_SEG, p); linePts.push(p.x, p.y, p.z + 0.2) }
    const lineGeo = new THREE.BufferGeometry()
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(linePts, 3))
    lineGeo.setDrawRange(0, 0)
    const lineMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.25, 0.95, 1.1), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })
    return { starGeo, starMat, trailGeo, trailMat, constGeo, constMat, lineGeo, lineMat, LINE_SEG }
  }, [trailCount])
  const line = useMemo(() => new THREE.Line(built.lineGeo, built.lineMat), [built])
  useEffect(() => () => {
    built.starGeo.dispose(); built.starMat.dispose(); built.trailGeo.dispose(); built.trailMat.dispose()
    built.constGeo.dispose(); built.constMat.dispose(); built.lineGeo.dispose(); built.lineMat.dispose()
  }, [built])

  const st = useRef({ head: 0, last: new THREE.Vector3(), has: false, pos: new THREE.Vector3(), a: new THREE.Vector3(), b: new THREE.Vector3(), c: new THREE.Vector3(), lastFlight: 0, chimed: 0 })
  const star = useRef<THREE.Points>(null)
  const trail = useRef<THREE.Points>(null)
  const cons = useRef<THREE.Points>(null)

  /** Where the star is at flight value f (see fx4.flight). */
  const place = (f: number, out: THREE.Vector3) => {
    const s = st.current
    const ease = (x: number) => x * x * (3 - 2 * x)
    const lift = s.a.copy(wish.from).add(s.b.set(0, 1.3, 1.1))
    if (f <= 1) return out.copy(wish.from).lerp(lift, ease(f))
    if (f <= 2) {
      const k = ease(f - 1)
      const ctrl = s.c.copy(lift).lerp(wish.near, 0.5).add(s.b.set(0, 2.4, 0))
      return out.copy(lift).lerp(ctrl, k).lerp(s.b.copy(ctrl).lerp(wish.near, k), k)
    }
    if (f <= 3) {
      const k = f - 2
      const top = constPoint(0, s.c)
      const ctrl = s.b.copy(wish.near).add(s.a.set(-18, 46, -70))
      // quadratic Bézier near → ctrl → top
      const p0 = s.a.copy(wish.near).lerp(ctrl, k)
      const p1 = ctrl.lerp(top, k)
      return out.copy(p0).lerp(p1, k)
    }
    return constPoint(Math.min(1, f - 3), out)
  }

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const f = fx4.flight
    const s = st.current
    const active = wish.index >= 0 && f > 0
    const pr = gl.getPixelRatio()
    // the star
    if (star.current) {
      star.current.visible = fx4.warm || active
      if (active) {
        place(f, s.pos)
        const a = built.starGeo.getAttribute('position') as THREE.BufferAttribute
        a.setXYZ(0, s.pos.x, s.pos.y, s.pos.z)
        a.needsUpdate = true
        const u = built.starMat.uniforms
        u.uTime.value = t
        u.uPixelRatio.value = pr
        // larger in the sky, so it stays a bright point however far away it flies
        u.uSize.value = 20 + Math.max(0, f - 2) * 70
        u.uAlpha.value = Math.min(1, f * 3)
      }
    }
    // the trail: emit along the path travelled since last frame
    const tu = built.trailMat.uniforms
    tu.uTime.value = t
    tu.uPixelRatio.value = pr
    tu.uLife.value = f > 3 ? 6 : 3.4
    if (trail.current) trail.current.visible = fx4.warm || wish.index >= 0
    if (active && f !== s.lastFlight) {
      if (!s.has) { s.last.copy(s.pos); s.has = true }
      const dist = s.pos.distanceTo(s.last)
      const camD = state.camera.position.distanceTo(s.pos)
      const emit = Math.min(14, 2 + Math.ceil(dist * 2.2))
      const posA = built.trailGeo.getAttribute('position') as THREE.BufferAttribute
      const born = built.trailGeo.getAttribute('aBorn') as THREE.BufferAttribute
      const size = built.trailGeo.getAttribute('aSize') as THREE.BufferAttribute
      const jitter = 0.04 + camD * 0.006
      for (let k = 0; k < emit; k++) {
        const i = s.head
        s.head = (s.head + 1) % trailCount
        const u = (k + Math.random()) / emit
        posA.setXYZ(i, s.last.x + (s.pos.x - s.last.x) * u + (Math.random() - 0.5) * jitter, s.last.y + (s.pos.y - s.last.y) * u + (Math.random() - 0.5) * jitter, s.last.z + (s.pos.z - s.last.z) * u + (Math.random() - 0.5) * jitter)
        born.setX(i, t - (1 - u) * 0.016)
        size.setX(i, (0.9 + Math.random() * 1.4) * (0.2 + camD * 0.028))
      }
      posA.needsUpdate = true
      born.needsUpdate = true
      size.needsUpdate = true
      s.last.copy(s.pos)
      // a soft chime each time the star lights another node of the heart
      if (f > 3) {
        const node = Math.floor((f - 3) * 13)
        if (node > s.chimed) { s.chimed = node; score.chime('soft') }
      }
    }
    if (!active) { s.has = false; s.chimed = 0 }
    s.lastFlight = f
    // the constellation
    const cu = built.constMat.uniforms
    cu.uTrace.value = fx4.warm ? 1 : THREE.MathUtils.clamp(f - 3, 0, 1) * (wish.index >= 0 ? 1 : 0)
    cu.uGlow.value = fx4.constGlow
    cu.uTime.value = t
    cu.uPixelRatio.value = pr
    if (cons.current) cons.current.visible = fx4.warm || (wish.index >= 0 && f > 3)
    const trace = fx4.warm ? 1 : cu.uTrace.value as number
    built.lineGeo.setDrawRange(0, Math.floor(trace * built.LINE_SEG) + 1)
    built.lineMat.opacity = trace > 0 ? 0.22 + fx4.constGlow * 0.2 : 0
    line.visible = fx4.warm || trace > 0
  })

  return (
    <>
      <primitive object={line} frustumCulled={false} renderOrder={4} />
      <points ref={cons} geometry={built.constGeo} material={built.constMat} frustumCulled={false} renderOrder={4} />
      <points ref={trail} geometry={built.trailGeo} material={built.trailMat} frustumCulled={false} renderOrder={9} />
      <points ref={star} geometry={built.starGeo} material={built.starMat} frustumCulled={false} renderOrder={10} />
    </>
  )
}

// ------------------------------------------------------------------ butterflies that form her name
interface NameFlier { start: THREE.Vector3; ctrl: THREE.Vector3; end: THREE.Vector3; delay: number; hue: number; phase: number; rate: number; scale: number }

function NameButterflies({ count, calm }: { count: number; calm: boolean }) {
  const { mesh, geometry, material } = useMemo(() => {
    const g = new THREE.PlaneGeometry(2, 1.8, 8, 6)
    g.rotateX(-Math.PI / 2)
    g.rotateY(Math.PI)
    const m = new THREE.ShaderMaterial({ vertexShader: butterflyVertex, fragmentShader: butterflyFragment, uniforms: { uTime: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, fog: false })
    const im = new THREE.InstancedMesh(g, m, count)
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
    const c = new THREE.Color(0, 0, 0)
    for (let i = 0; i < count; i++) im.setColorAt(i, c)
    return { mesh: im, geometry: g, material: m }
  }, [count])
  useEffect(() => () => { mesh.dispose(); geometry.dispose(); material.dispose() }, [mesh, geometry, material])

  const fliers = useMemo<NameFlier[]>(() => {
    const rnd = mulberry32(2412)
    const n = PLACES4.name
    const spread = NAME_W * 0.55
    return Array.from({ length: count }, () => {
      // they come from all over the Dream Dimension: the castle, the islands, the sky
      const start = new THREE.Vector3((rnd() - 0.5) * 220, 6 + rnd() * 60, -150 + rnd() * 210)
      const end = new THREE.Vector3(n.x + (rnd() - 0.5) * spread, n.y + (rnd() - 0.5) * 10, n.z)
      const ctrl = start.clone().lerp(end, 0.5).add(new THREE.Vector3((rnd() - 0.5) * 40, 10 + rnd() * 25, (rnd() - 0.5) * 30))
      return { start, ctrl, end, delay: rnd(), hue: rnd(), phase: rnd() * 100, rate: 7 + rnd() * 5, scale: 0.85 + rnd() * 0.35 }
    })
  }, [count])

  // their places in the letters, once the font is ready
  useEffect(() => {
    let alive = true
    const build = () => {
      if (!alive) return
      const rnd = mulberry32(55)
      const { points } = textPoints('HARSU', NAME_W, NAME_FAMILY, rnd, count)
      const n = PLACES4.name
      fliers.forEach((f, i) => { const p = points[i % points.length]; f.end.set(n.x + p.x, n.y + p.y, n.z + 0.8 + (rnd() - 0.5) * 1.2) })
    }
    const fonts = (document as Document & { fonts?: FontFaceSet }).fonts
    if (fonts?.load) fonts.load(`600 120px ${NAME_FAMILY}`).then(build, build)
    else build()
    return () => { alive = false }
  }, [count, fliers])

  const tmp = useMemo(() => ({
    d: new THREE.Object3D(), c: new THREE.Color(), p: new THREE.Vector3(), q: new THREE.Vector3(), prev: new THREE.Vector3(),
    x: new THREE.Vector3(), y: new THREE.Vector3(), z: new THREE.Vector3(), m: new THREE.Matrix4(), up: new THREE.Vector3(0, 1, 0), qb: new THREE.Quaternion(),
  }), [])
  const sizeK = Math.sqrt(220 / count) * 1.05 * (NAME_W / 84)

  useFrame((state) => {
    const prog = fx4.nameForm
    mesh.visible = fx4.warm || prog > 0.001
    if (!mesh.visible) return
    const t = state.clock.elapsedTime
    material.uniforms.uTime.value = t
    const { d, c, p, q, prev, x, y, z, m, up, qb } = tmp
    const cam = state.camera.position
    const calmK = calm ? 0.6 : 1
    for (let i = 0; i < fliers.length; i++) {
      const f = fliers[i]
      const k = THREE.MathUtils.clamp((prog - f.delay * 0.45) / 0.55, 0, 1)
      const e = 1 - Math.pow(1 - k, 3)
      // quadratic Bézier start → ctrl → end, with a little flutter while flying
      const bez = (s: number, out: THREE.Vector3) => out.copy(f.start).lerp(f.ctrl, s).lerp(q.copy(f.ctrl).lerp(f.end, s), s)
      bez(e, p)
      const flying = 1 - e
      p.x += Math.sin(t * 1.3 + f.phase) * 1.4 * flying
      p.y += Math.sin(t * 2.1 + f.phase) * 0.8 * flying + Math.sin(t * 0.9 + f.phase) * 0.12 * e
      d.position.copy(p)
      if (e < 0.98) {
        bez(Math.min(1, e + 0.02), prev)
        d.lookAt(prev)
        d.updateMatrix()
        if (e > 0.75) {
          // settle: turn to face her, wings open, body upright
          const s = (e - 0.75) / 0.23
          y.copy(cam).sub(p).normalize()
          z.copy(up).addScaledVector(y, 0.35).normalize()
          x.crossVectors(y, z).normalize()
          z.crossVectors(x, y).normalize()
          m.makeBasis(x, y, z)
          d.quaternion.slerp(qb.setFromRotationMatrix(m), s)
        }
      } else {
        y.copy(cam).sub(p).normalize()
        z.copy(up).addScaledVector(y, 0.35).normalize()
        x.crossVectors(y, z).normalize()
        z.crossVectors(x, y).normalize()
        m.makeBasis(x, y, z)
        d.quaternion.setFromRotationMatrix(m)
      }
      d.scale.setScalar(f.scale * sizeK * Math.min(1, k * 6))
      d.updateMatrix()
      mesh.setMatrixAt(i, d.matrix)
      // flying: full strokes; formed: slow, small strokes so the letters stay readable
      const amp = THREE.MathUtils.lerp(0.95, 0.32, e)
      const rate = THREE.MathUtils.lerp(f.rate, 2.2, e) * calmK
      c.setRGB(f.hue, 0.2 + Math.sin(t * rate + f.phase) * amp, 1.05 + e * 0.35)
      mesh.setColorAt(i, c)
    }
    mesh.instanceMatrix.needsUpdate = true
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true
  })
  return <primitive object={mesh} renderOrder={11} />
}

// ------------------------------------------------------------------ readiness
/** Renders every Phase 4 object once so its shaders compile before the chapter starts. */
function WarmUp() {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const camera = useThree((s) => s.camera)
  const frames = useRef(0)
  const done = useRef(false)
  useEffect(() => { fx4.warm = true; return () => { fx4.warm = false } }, [])
  useFrame(() => {
    frames.current++
    if (frames.current !== 3 || done.current) return
    done.current = true
    const finish = () => { fx4.warm = false; eternal.set({ worldReady: true }) }
    const timeout = window.setTimeout(finish, 5000)
    const compile = (gl as THREE.WebGLRenderer & { compileAsync?: (s: THREE.Object3D, c: THREE.Camera) => Promise<unknown> }).compileAsync
    if (compile) compile.call(gl, scene, camera).then(() => { window.clearTimeout(timeout); finish() }, () => { window.clearTimeout(timeout); finish() })
    else { gl.compile(scene, camera); window.clearTimeout(timeout); finish() }
  })
  return null
}

/**
 * PHASE 4's additions to the celebration's world: the sunrise, the sanctuary island and its wish
 * tree, the glass heart with the photographs, the wish star's flight and constellation, and the
 * butterflies that form her name. Mounted inside Phase 3's canvas (same camera, castle, swarm),
 * while Phase 3's finale is still playing, so nothing loads or compiles once the chapter begins.
 */
export default function EternalWorld({ quality, calm }: { quality: CelebQuality; calm: boolean }) {
  const q = useMemo(() => eternalQuality(quality), [quality])
  useEffect(() => () => { eternal.set({ worldReady: false }) }, [])
  return (
    <>
      <SunriseGlow />
      <WishTree stars={calm ? Math.round(q.treeStars * 0.7) : q.treeStars} />
      <GlassHeart />
      <HeartDust count={calm ? Math.round(q.dust * 0.7) : q.dust} />
      <HeartPhotos />
      <WishFlight trailCount={q.trail} />
      <NameButterflies count={q.nameButterflies} calm={calm} />
      <WarmUp />
    </>
  )
}
