import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { mulberry32 } from '../../components/three/materialUtils'
import { CANDLES, PLACES, fx } from '../fx'
import { burstFragment, burstVertex, flameFragment, flameVertex, moteFragment, moteVertex, smokeFragment, smokeVertex } from './shaders3'

/**
 * The birthday cake: three tiers of soft frosting (lathe profiles with rounded edges and a
 * physically-based sheen), glossy glaze drips, piped cream borders, gold pearls and leaf bands,
 * sugar roses, striped candles with GPU flames, then smoke and a burst of sparkles.
 */

const TABLE_H = 1.4
const TIERS = [
  { r: 1.5, h: 0.85, color: '#f7c4d8' },
  { r: 1.12, h: 0.75, color: '#ddc6f4' },
  { r: 0.78, h: 0.66, color: '#fbe3ec' },
]

/** Lathe profile of one tier: straight sides, a soft rounded top edge, flat top. */
function tierGeometry(r: number, h: number) {
  const pts: THREE.Vector2[] = [new THREE.Vector2(0, 0), new THREE.Vector2(r, 0)]
  const bevel = Math.min(0.12, r * 0.1)
  pts.push(new THREE.Vector2(r, h - bevel))
  for (let i = 1; i <= 6; i++) {
    const a = (i / 6) * (Math.PI / 2)
    pts.push(new THREE.Vector2(r - bevel + Math.cos(a) * bevel, h - bevel + Math.sin(a) * bevel))
  }
  pts.push(new THREE.Vector2(0, h))
  return new THREE.LatheGeometry(pts, 72)
}

/** One sugar rose: spiralling cupped petals merged into one geometry (about 1 unit across). */
function roseGeometry() {
  const parts: THREE.BufferGeometry[] = []
  const n = 13
  for (let i = 0; i < n; i++) {
    const t = i / n
    const g = new THREE.SphereGeometry(0.5, 10, 6, 0, Math.PI * (0.9 + t * 0.4), 0, Math.PI * 0.55)
    const s = 0.28 + t * 0.62
    g.scale(s, s * (1.05 - t * 0.35), s)
    g.rotateY(i * 2.4)
    g.rotateX(t * 0.5)
    g.translate(0, 0.08 - t * 0.12, 0)
    parts.push(g.toNonIndexed())
    g.dispose()
  }
  const m = mergeGeometries(parts, false)!
  parts.forEach((p) => p.dispose())
  m.computeVertexNormals()
  return m
}

export function Cake({ quality }: { quality: { tier: string } }) {
  const gl = useThree((s) => s.gl)
  const lite = quality.tier === 'low'
  const base = PLACES.cake

  const built = useMemo(() => {
    const rnd = mulberry32(101)
    const frosting = TIERS.map((t) => new THREE.MeshPhysicalMaterial({
      color: t.color, roughness: 0.62, sheen: 1, sheenRoughness: 0.5, sheenColor: new THREE.Color('#ffffff'), clearcoat: 0.08, clearcoatRoughness: 0.6,
    }))
    const cream = new THREE.MeshPhysicalMaterial({ color: '#fff7f2', roughness: 0.5, sheen: 0.8, sheenColor: new THREE.Color('#fff0f5') })
    const glaze = new THREE.MeshPhysicalMaterial({ color: '#f58fb4', roughness: 0.22, clearcoat: 1, clearcoatRoughness: 0.12 })
    const gold = new THREE.MeshStandardMaterial({ color: '#f3c76f', metalness: 1, roughness: 0.25, emissive: '#ffb347', emissiveIntensity: 0.15 })
    const cloth = new THREE.MeshPhysicalMaterial({ color: '#6e3f9e', roughness: 0.8, sheen: 1, sheenColor: new THREE.Color('#f0d0ff'), sheenRoughness: 0.4 })
    const roseMats = [
      new THREE.MeshPhysicalMaterial({ color: '#ff9cc0', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#ffe0ee') }),
      new THREE.MeshPhysicalMaterial({ color: '#c8a2f2', roughness: 0.55, sheen: 0.6, sheenColor: new THREE.Color('#f0e0ff') }),
      new THREE.MeshPhysicalMaterial({ color: '#fff3f6', roughness: 0.55, sheen: 0.6 }),
    ]
    const leaf = new THREE.MeshStandardMaterial({ color: '#8fb98a', roughness: 0.6 })
    const stripes = (() => {
      const c = document.createElement('canvas')
      c.width = 64
      c.height = 256
      const g = c.getContext('2d')!
      g.fillStyle = '#fff6fa'
      g.fillRect(0, 0, 64, 256)
      g.fillStyle = '#ff8fb8'
      for (let i = -4; i < 20; i++) { g.save(); g.translate(0, i * 22); g.rotate(-0.45); g.fillRect(-20, 0, 120, 7); g.restore() }
      g.fillStyle = '#f3c76f'
      for (let i = -4; i < 20; i++) { g.save(); g.translate(0, i * 22 + 10); g.rotate(-0.45); g.fillRect(-20, 0, 120, 2.5); g.restore() }
      const t = new THREE.CanvasTexture(c)
      t.colorSpace = THREE.SRGBColorSpace
      return t
    })()
    const candle = new THREE.MeshStandardMaterial({ map: stripes, roughness: 0.45 })
    const wick = new THREE.MeshBasicMaterial({ color: '#2a1a16' })

    // geometry
    const geos: THREE.BufferGeometry[] = []
    const track = <T extends THREE.BufferGeometry>(g: T) => { geos.push(g); return g }
    const tiers = TIERS.map((t) => track(tierGeometry(t.r, t.h)))
    let y = TABLE_H + 0.05
    const tierY: number[] = []
    for (const t of TIERS) { tierY.push(y); y += t.h }
    const top = y // top of the top tier

    // table with a falling tablecloth, and a gold cake board
    const table = track(new THREE.CylinderGeometry(2.15, 2.5, TABLE_H, 48, 1, true))
    table.translate(0, TABLE_H / 2, 0)
    const tableTop = track(new THREE.CylinderGeometry(2.15, 2.15, 0.04, 48))
    tableTop.translate(0, TABLE_H, 0)
    const board = track(new THREE.CylinderGeometry(1.75, 1.75, 0.05, 64))
    board.translate(0, TABLE_H + 0.025, 0)

    // piped cream border at the base and top edge of each tier
    const borders = mergeGeometries(TIERS.flatMap((t, i) => {
      const a = new THREE.TorusGeometry(t.r + 0.02, 0.06, 8, 96)
      a.rotateX(Math.PI / 2)
      a.translate(0, tierY[i] + 0.04, 0)
      const b = new THREE.TorusGeometry(t.r - 0.06, 0.05, 8, 96)
      b.rotateX(Math.PI / 2)
      b.translate(0, tierY[i] + t.h - 0.02, 0)
      return [a.toNonIndexed(), b.toNonIndexed()]
    }), false)!
    track(borders)

    // glossy glaze drips hanging from each tier's top edge
    const dripGeo = track(new THREE.CapsuleGeometry(0.045, 1, 3, 8))
    const dripCount = TIERS.reduce((n, t) => n + Math.round(t.r * 26), 0)
    const drips = new THREE.InstancedMesh(dripGeo, glaze, dripCount)
    const d = new THREE.Object3D()
    let k = 0
    TIERS.forEach((t, i) => {
      const n = Math.round(t.r * 26)
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2 + rnd() * 0.05
        const len = 0.08 + Math.pow(rnd(), 1.6) * t.h * 0.55
        d.position.set(Math.cos(a) * (t.r + 0.005), tierY[i] + t.h - 0.04 - len / 2, Math.sin(a) * (t.r + 0.005))
        d.rotation.set(0, 0, 0)
        d.scale.set(1, len, 1)
        d.updateMatrix()
        drips.setMatrixAt(k++, d.matrix)
      }
    })
    // the glaze pooled on the top of each tier
    const glazeTops = mergeGeometries(TIERS.map((t, i) => {
      const g = new THREE.CylinderGeometry(t.r - 0.03, t.r - 0.03, 0.03, 72)
      g.translate(0, tierY[i] + t.h + 0.005, 0)
      return g.toNonIndexed()
    }), false)!
    track(glazeTops)

    // gold pearls around each tier's base, and a fine gold leaf band
    const pearlGeo = track(new THREE.SphereGeometry(0.05, 10, 8))
    const pearlCount = TIERS.reduce((n, t) => n + Math.round(t.r * 38), 0)
    const pearls = new THREE.InstancedMesh(pearlGeo, gold, pearlCount)
    k = 0
    TIERS.forEach((t, i) => {
      const n = Math.round(t.r * 38)
      for (let j = 0; j < n; j++) {
        const a = (j / n) * Math.PI * 2
        d.position.set(Math.cos(a) * (t.r + 0.07), tierY[i] + 0.12, Math.sin(a) * (t.r + 0.07))
        d.scale.setScalar(0.8 + (j % 2) * 0.35)
        d.updateMatrix()
        pearls.setMatrixAt(k++, d.matrix)
      }
    })
    const bands = mergeGeometries(TIERS.map((t, i) => {
      const g = new THREE.CylinderGeometry(t.r + 0.006, t.r + 0.006, 0.05, 72, 1, true)
      g.translate(0, tierY[i] + t.h * 0.42, 0)
      return g.toNonIndexed()
    }), false)!
    track(bands)

    // sugar roses cascading down the front, with leaves
    const rose = track(roseGeometry())
    const roseSpots: [number, number, number, number][] = [] // angle, y, scale, colour
    roseSpots.push([Math.PI / 2 - 0.25, top + 0.08, 0.5, 0], [Math.PI / 2 + 0.3, top + 0.06, 0.38, 1])
    roseSpots.push([Math.PI / 2 + 0.1, tierY[2] + 0.06, 0.42, 2], [Math.PI / 2 - 0.45, tierY[2] + 0.02, 0.34, 0])
    roseSpots.push([Math.PI / 2 + 0.55, tierY[1] + 0.05, 0.44, 0], [Math.PI / 2 + 0.2, tierY[1] + 0.02, 0.36, 1], [Math.PI / 2 - 0.25, tierY[1] + 0.03, 0.3, 2])
    roseSpots.push([Math.PI / 2 - 0.6, tierY[0] + 0.25, 0.4, 1], [Math.PI / 2 - 0.2, tierY[0] + 0.1, 0.48, 0], [-Math.PI / 2 + 0.3, tierY[0] + 0.12, 0.42, 2], [Math.PI + 0.4, tierY[1] + 0.04, 0.34, 0])
    const roses = [0, 1, 2].map((c) => {
      const list = roseSpots.filter((s) => s[3] === c)
      const m = new THREE.InstancedMesh(rose, roseMats[c], list.length)
      list.forEach(([a, yy, s], i) => {
        const rr = yy >= top ? TIERS[2].r * 0.6 : yy >= tierY[2] ? TIERS[1].r + 0.02 : yy >= tierY[1] ? TIERS[0].r + 0.02 : TIERS[0].r + 0.1
        d.position.set(Math.cos(a) * rr, yy + 0.05, Math.sin(a) * rr)
        d.rotation.set(-0.4, -a + Math.PI / 2, 0)
        d.scale.setScalar(s)
        d.updateMatrix()
        m.setMatrixAt(i, d.matrix)
      })
      return m
    })
    const leafGeo = track(new THREE.SphereGeometry(0.5, 8, 6))
    leafGeo.scale(0.32, 0.06, 0.14)
    const leaves = new THREE.InstancedMesh(leafGeo, leaf, roseSpots.length * 2)
    k = 0
    roseSpots.forEach(([a, yy, s]) => {
      const rr = yy >= top ? TIERS[2].r * 0.6 : yy >= tierY[2] ? TIERS[1].r + 0.02 : yy >= tierY[1] ? TIERS[0].r + 0.02 : TIERS[0].r + 0.1
      for (const side of [-1, 1]) {
        d.position.set(Math.cos(a + side * 0.16) * (rr + 0.02), yy + 0.02, Math.sin(a + side * 0.16) * (rr + 0.02))
        d.rotation.set(0, -a + side * 0.9, side * 0.3)
        d.scale.setScalar(s * 1.3)
        d.updateMatrix()
        leaves.setMatrixAt(k++, d.matrix)
      }
    })

    // candles: one in the middle, the rest in a ring
    const candleH = 0.44
    const candleGeo = track(new THREE.CylinderGeometry(0.035, 0.035, candleH, 12))
    candleGeo.translate(0, candleH / 2, 0)
    const wickGeo = track(new THREE.CylinderGeometry(0.006, 0.006, 0.06, 4))
    wickGeo.translate(0, candleH + 0.03, 0)
    const candlePos: THREE.Vector3[] = []
    for (let i = 0; i < CANDLES; i++) {
      if (i === 0) candlePos.push(new THREE.Vector3(0, top, 0))
      else {
        const a = ((i - 1) / (CANDLES - 1)) * Math.PI * 2 + 0.3
        candlePos.push(new THREE.Vector3(Math.cos(a) * 0.46, top, Math.sin(a) * 0.46))
      }
    }
    // keep the flame order left → right as seen from the front, so "middle outward" reads right
    candlePos.sort((a, b) => a.x - b.x)
    const candles = new THREE.InstancedMesh(candleGeo, candle, CANDLES)
    const wicks = new THREE.InstancedMesh(wickGeo, wick, CANDLES)
    candlePos.forEach((p, i) => {
      d.position.copy(p); d.rotation.set(0, i, 0); d.scale.setScalar(1); d.updateMatrix()
      candles.setMatrixAt(i, d.matrix); wicks.setMatrixAt(i, d.matrix)
    })

    // flames (teardrop sprites + soft glows), smoke, sparkles, floating motes
    const flamePos = new Float32Array(CANDLES * 2 * 3)
    const flameIdx = new Float32Array(CANDLES * 2)
    const flameGlow = new Float32Array(CANDLES * 2)
    candlePos.forEach((p, i) => {
      for (let g = 0; g < 2; g++) {
        const j = i * 2 + g
        flamePos.set([p.x, p.y + candleH + 0.1 + g * 0.02, p.z], j * 3)
        flameIdx[j] = i
        flameGlow[j] = g
      }
    })
    const flameGeo = track(new THREE.BufferGeometry())
    flameGeo.setAttribute('position', new THREE.BufferAttribute(flamePos, 3))
    flameGeo.setAttribute('aIndex', new THREE.BufferAttribute(flameIdx, 1))
    flameGeo.setAttribute('aGlow', new THREE.BufferAttribute(flameGlow, 1))

    const perCandle = lite ? 14 : 26
    const smokePos = new Float32Array(CANDLES * perCandle * 3)
    const smokeOff = new Float32Array(CANDLES * perCandle)
    const smokeSeed = new Float32Array(CANDLES * perCandle)
    candlePos.forEach((p, i) => {
      for (let s = 0; s < perCandle; s++) {
        const j = i * perCandle + s
        smokePos.set([p.x, p.y + candleH + 0.08, p.z], j * 3)
        smokeOff[j] = s / perCandle + i * 0.02
        smokeSeed[j] = rnd()
      }
    })
    const smokeGeo = track(new THREE.BufferGeometry())
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(smokePos, 3))
    smokeGeo.setAttribute('aOffset', new THREE.BufferAttribute(smokeOff, 1))
    smokeGeo.setAttribute('aSeed', new THREE.BufferAttribute(smokeSeed, 1))

    const nb = lite ? 260 : 600
    const bDir = new Float32Array(nb * 3)
    const bSpeed = new Float32Array(nb)
    const bCol = new Float32Array(nb * 3)
    const bSeed = new Float32Array(nb)
    const palette = [new THREE.Color('#ffd98a'), new THREE.Color('#ffb3d6'), new THREE.Color('#d6b8ff'), new THREE.Color('#fff4dc')]
    const v = new THREE.Vector3()
    for (let i = 0; i < nb; i++) {
      v.set(rnd() * 2 - 1, rnd() * 1.4 - 0.2, rnd() * 2 - 1).normalize()
      bDir.set([v.x, v.y, v.z], i * 3)
      bSpeed[i] = 0.4 + rnd() * 0.9
      const c = palette[i % palette.length]
      bCol.set([c.r * 1.5, c.g * 1.5, c.b * 1.5], i * 3)
      bSeed[i] = rnd()
    }
    const burstGeo = track(new THREE.BufferGeometry())
    burstGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nb * 3), 3))
    burstGeo.setAttribute('aDir', new THREE.BufferAttribute(bDir, 3))
    burstGeo.setAttribute('aSpeed', new THREE.BufferAttribute(bSpeed, 1))
    burstGeo.setAttribute('aColor', new THREE.BufferAttribute(bCol, 3))
    burstGeo.setAttribute('aSeed', new THREE.BufferAttribute(bSeed, 1))

    const nm = lite ? 50 : 110
    const mPos = new Float32Array(nm * 3)
    const mCol = new Float32Array(nm * 3)
    const mSize = new Float32Array(nm)
    const mSeed = new Float32Array(nm)
    for (let i = 0; i < nm; i++) {
      const a = rnd() * Math.PI * 2
      const r = 1.7 + rnd() * 1.6
      mPos.set([Math.cos(a) * r, TABLE_H + rnd() * 3.4, Math.sin(a) * r], i * 3)
      const c = palette[i % 3]
      mCol.set([c.r, c.g, c.b], i * 3)
      mSize[i] = 0.35 + rnd() * 0.5
      mSeed[i] = rnd()
    }
    const moteGeo = track(new THREE.BufferGeometry())
    moteGeo.setAttribute('position', new THREE.BufferAttribute(mPos, 3))
    moteGeo.setAttribute('aColor', new THREE.BufferAttribute(mCol, 3))
    moteGeo.setAttribute('aSize', new THREE.BufferAttribute(mSize, 1))
    moteGeo.setAttribute('aSeed', new THREE.BufferAttribute(mSeed, 1))

    const flameMat = new THREE.ShaderMaterial({
      vertexShader: flameVertex, fragmentShader: flameFragment,
      uniforms: { uFlame: { value: new Array(CANDLES).fill(1) }, uTime: { value: 0 }, uPixelRatio: { value: 1 }, uLean: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const smokeMat = new THREE.ShaderMaterial({
      vertexShader: smokeVertex, fragmentShader: smokeFragment,
      uniforms: { uStart: { value: -1 }, uTime: { value: 0 }, uPixelRatio: { value: 1 } },
      transparent: true, depthWrite: false,
    })
    const burstMat = new THREE.ShaderMaterial({
      vertexShader: burstVertex, fragmentShader: burstFragment,
      uniforms: { uOrigin: { value: new THREE.Vector3(0, top + 0.6, 0) }, uStart: { value: -1 }, uTime: { value: 0 }, uPixelRatio: { value: 1 }, uRadius: { value: 2.4 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const moteMat = new THREE.ShaderMaterial({
      vertexShader: moteVertex, fragmentShader: moteFragment,
      uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDrift: { value: 0.25 }, uAlpha: { value: 0.7 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
    const materials: THREE.Material[] = [...frosting, cream, glaze, gold, cloth, ...roseMats, leaf, candle, wick, flameMat, smokeMat, burstMat, moteMat]
    return {
      frosting, cream, glaze, gold, cloth, candle, wick, tiers, tierY, top, table, tableTop, board, borders, drips, glazeTops, pearls, bands, roses, leaves, candles, wicks,
      flameGeo, flameMat, smokeGeo, smokeMat, burstGeo, burstMat, moteGeo, moteMat, geos, materials, stripes,
      candleTop: top + candleH,
    }
  }, [lite])

  useEffect(() => () => {
    built.geos.forEach((g) => g.dispose())
    built.materials.forEach((m) => m.dispose())
    built.stripes.dispose()
    built.drips.dispose(); built.pearls.dispose(); built.leaves.dispose(); built.candles.dispose(); built.wicks.dispose()
    built.roses.forEach((r) => r.dispose())
  }, [built])

  const light = useRef<THREE.PointLight>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const pr = gl.getPixelRatio()
    const fu = built.flameMat.uniforms
    const flames = fu.uFlame.value as number[]
    let sum = 0
    for (let i = 0; i < CANDLES; i++) { flames[i] = fx.flames[i] ?? 1; sum += flames[i] }
    fu.uTime.value = t
    fu.uPixelRatio.value = pr
    fu.uLean.value = fx.lean
    const su = built.smokeMat.uniforms
    su.uStart.value = fx.blownAt
    su.uTime.value = t
    su.uPixelRatio.value = pr
    const bu = built.burstMat.uniforms
    bu.uStart.value = fx.blownAt < 0 ? -1 : fx.blownAt + 0.25
    bu.uTime.value = t
    bu.uPixelRatio.value = pr
    const mu = built.moteMat.uniforms
    mu.uTime.value = t
    mu.uPixelRatio.value = pr
    mu.uAlpha.value = 0.45 + fx.bright * 0.5
    if (light.current) {
      const flick = 0.92 + Math.sin(t * 13) * 0.05 + Math.sin(t * 23.7) * 0.03
      light.current.intensity = (sum / CANDLES) * 6 * flick + fx.bright * 2.5
    }
  })

  return (
    <group position={[base.x, base.y, base.z]}>
      <mesh geometry={built.table} material={built.cloth} />
      <mesh geometry={built.tableTop} material={built.cloth} />
      <mesh geometry={built.board} material={built.gold} />
      {built.tiers.map((g, i) => <mesh key={i} geometry={g} material={built.frosting[i]} position={[0, built.tierY[i], 0]} />)}
      <mesh geometry={built.borders} material={built.cream} />
      <mesh geometry={built.glazeTops} material={built.glaze} />
      <mesh geometry={built.bands} material={built.gold} />
      <primitive object={built.drips} />
      <primitive object={built.pearls} />
      {built.roses.map((r, i) => <primitive key={i} object={r} />)}
      <primitive object={built.leaves} />
      <primitive object={built.candles} />
      <primitive object={built.wicks} />
      <points geometry={built.flameGeo} material={built.flameMat} frustumCulled={false} renderOrder={5} />
      <points geometry={built.smokeGeo} material={built.smokeMat} frustumCulled={false} renderOrder={6} />
      <points geometry={built.burstGeo} material={built.burstMat} frustumCulled={false} renderOrder={7} />
      <points geometry={built.moteGeo} material={built.moteMat} frustumCulled={false} />
      <pointLight ref={light} position={[0, built.candleTop + 0.6, 0.6]} color="#ffb870" intensity={6} distance={14} decay={1.6} />
    </group>
  )
}
