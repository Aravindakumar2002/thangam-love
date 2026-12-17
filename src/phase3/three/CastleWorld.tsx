import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { FloatingIslands } from '../../components/three/FloatingIslands'
import { Waterfall } from '../../components/three/Waterfall'
import { GlowFlowers, type FlowerSpec } from '../../components/three/GlowFlowers'
import { mulberry32 } from '../../components/three/materialUtils'
import type { IslandSpec } from '../../scenes/worldLayout'
import { fx, PLACES } from '../fx'
import { moteFragment, moteVertex } from './shaders3'

/**
 * The birthday castle on its floating island. Static stone, roofs and gold are merged into one
 * geometry per material (three draw calls for the whole castle); windows, crenellations and
 * lavender are instanced. Only the doors, lights and glows animate.
 */

const GATE_HALF = 3.6
const GATE_H = 8.2
const WALL_Z = PLACES.gate.z
const SIDE_X = 17
const BACK_Z = -42

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, srgb = true) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  draw(c.getContext('2d')!)
  const t = new THREE.CanvasTexture(c)
  if (srgb) t.colorSpace = THREE.SRGBColorSpace
  t.anisotropy = 4
  return t
}

function heartPath(g: CanvasRenderingContext2D, cx: number, cy: number, s: number) {
  g.beginPath()
  for (let i = 0; i <= 60; i++) {
    const t = (i / 60) * Math.PI * 2
    const x = 16 * Math.pow(Math.sin(t), 3)
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
    const px = cx + (x / 16) * s
    const py = cy - ((y + 2.5) / 16) * s
    if (i === 0) g.moveTo(px, py)
    else g.lineTo(px, py)
  }
  g.closePath()
}

/** Build the static castle geometry: stone, roofs and gold, merged per material. */
function buildCastle() {
  const stone: THREE.BufferGeometry[] = []
  const roof: THREE.BufferGeometry[] = []
  const gold: THREE.BufferGeometry[] = []
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, into = stone) => {
    const g = new THREE.BoxGeometry(w, h, d)
    g.translate(x, y, z)
    into.push(g)
  }
  const tower = (x: number, z: number, r: number, h: number, roofH: number) => {
    const body = new THREE.CylinderGeometry(r, r * 1.06, h, 24, 1)
    body.translate(x, h / 2, z)
    stone.push(body)
    const cap = new THREE.CylinderGeometry(r * 1.14, r * 1.14, 0.9, 24)
    cap.translate(x, h + 0.45, z)
    stone.push(cap)
    const ring = new THREE.TorusGeometry(r * 1.15, 0.12, 6, 32)
    ring.rotateX(Math.PI / 2)
    ring.translate(x, h + 0.95, z)
    gold.push(ring)
    const ring2 = ring.clone()
    ring2.translate(0, -1.05, 0)
    gold.push(ring2)
    const cone = new THREE.ConeGeometry(r * 1.3, roofH, 24, 1)
    cone.translate(x, h + 0.9 + roofH / 2, z)
    roof.push(cone)
    const spire = new THREE.ConeGeometry(0.16, 2.2, 8)
    spire.translate(x, h + 0.9 + roofH + 1.0, z)
    gold.push(spire)
    const ball = new THREE.SphereGeometry(0.32, 12, 8)
    ball.translate(x, h + 0.9 + roofH + 0.05, z)
    gold.push(ball)
  }
  // front wall with the gate
  const wallH = 10
  const segW = SIDE_X - GATE_HALF
  box(segW, wallH, 2, -(GATE_HALF + segW / 2), wallH / 2, WALL_Z)
  box(segW, wallH, 2, GATE_HALF + segW / 2, wallH / 2, WALL_Z)
  box(GATE_HALF * 2, wallH - GATE_H, 2, 0, GATE_H + (wallH - GATE_H) / 2, WALL_Z)
  // gate frame in gold
  box(0.35, GATE_H, 2.3, -GATE_HALF - 0.1, GATE_H / 2, WALL_Z, gold)
  box(0.35, GATE_H, 2.3, GATE_HALF + 0.1, GATE_H / 2, WALL_Z, gold)
  box(GATE_HALF * 2 + 0.55, 0.35, 2.3, 0, GATE_H + 0.1, WALL_Z, gold)
  const arch = new THREE.TorusGeometry(GATE_HALF + 0.1, 0.16, 6, 32, Math.PI)
  arch.scale(1, 0.32, 1)
  arch.translate(0, GATE_H + 0.3, WALL_Z + 1.12)
  gold.push(arch)
  // side and back walls
  box(2, 9, WALL_Z - BACK_Z, -SIDE_X, 4.5, (WALL_Z + BACK_Z) / 2)
  box(2, 9, WALL_Z - BACK_Z, SIDE_X, 4.5, (WALL_Z + BACK_Z) / 2)
  box(SIDE_X * 2, 9, 2, 0, 4.5, BACK_Z)
  // gold trim along the top of the front wall
  box(SIDE_X * 2, 0.22, 2.2, 0, wallH + 0.05, WALL_Z, gold)
  // towers: corners, gate, keep
  tower(-SIDE_X, WALL_Z, 3, 17, 8)
  tower(SIDE_X, WALL_Z, 3, 17, 8)
  tower(-SIDE_X, BACK_Z, 3, 19, 8.5)
  tower(SIDE_X, BACK_Z, 3, 19, 8.5)
  tower(-6.2, WALL_Z + 1.2, 2.2, 14, 6)
  tower(6.2, WALL_Z + 1.2, 2.2, 14, 6)
  // the keep behind the courtyard
  box(20, 20, 10, 0, 10, BACK_Z - 7)
  box(21, 0.3, 10.6, 0, 20.1, BACK_Z - 7, gold)
  tower(0, BACK_Z - 7, 4, 32, 13)
  tower(-9.5, BACK_Z - 6, 2.5, 25, 9)
  tower(9.5, BACK_Z - 6, 2.5, 25, 9)
  tower(-23, BACK_Z - 4, 2.2, 21, 7)
  tower(23, BACK_Z - 4, 2.2, 21, 7)
  const merge = (list: THREE.BufferGeometry[]) => {
    const flat = list.map((g) => (g.index ? g.toNonIndexed() : g))
    list.forEach((g) => g.dispose())
    const m = mergeGeometries(flat, false)!
    flat.forEach((g) => g.dispose())
    return m
  }
  return { stone: merge(stone), roof: merge(roof), gold: merge(gold) }
}

/** Window positions: on towers (facing out) and on the keep. */
function windowMatrices() {
  const out: THREE.Matrix4[] = []
  const d = new THREE.Object3D()
  const add = (x: number, y: number, z: number, ry: number, s = 1) => {
    d.position.set(x, y, z)
    d.rotation.set(0, ry, 0)
    d.scale.set(s, s, s)
    d.updateMatrix()
    out.push(d.matrix.clone())
  }
  const ringOf = (cx: number, cz: number, r: number, ys: number[], n: number, a0 = 0) => {
    for (const y of ys) for (let i = 0; i < n; i++) {
      const a = a0 + (i / n) * Math.PI * 2
      add(cx + Math.sin(a) * (r + 0.02), y, cz + Math.cos(a) * (r + 0.02), a)
    }
  }
  ringOf(-SIDE_X, WALL_Z, 3, [7, 12], 5)
  ringOf(SIDE_X, WALL_Z, 3, [7, 12], 5)
  ringOf(-SIDE_X, BACK_Z, 3, [8, 13.5], 5)
  ringOf(SIDE_X, BACK_Z, 3, [8, 13.5], 5)
  ringOf(-6.2, WALL_Z + 1.2, 2.2, [10.5], 4)
  ringOf(6.2, WALL_Z + 1.2, 2.2, [10.5], 4)
  ringOf(0, BACK_Z - 7, 4, [23, 27], 7)
  ringOf(-9.5, BACK_Z - 6, 2.5, [21], 4)
  ringOf(9.5, BACK_Z - 6, 2.5, [21], 4)
  // keep front (faces the courtyard, +z)
  for (const y of [8, 13, 17]) for (let i = -3; i <= 3; i++) add(i * 2.6, y, BACK_Z - 1.98, 0, 1.15)
  return out
}

const ISLANDS: IslandSpec[] = [
  { pos: [-52, 6, -30], radius: 7, seed: 21, flowers: 2, waterfall: true },
  { pos: [55, 12, -48], radius: 8, seed: 22, flowers: 2, waterfall: true },
  { pos: [-40, 22, -95], radius: 9, seed: 23, waterfall: true },
  { pos: [44, 30, -110], radius: 10, seed: 24, flowers: 1 },
  { pos: [-28, -8, 40], radius: 5, seed: 25, flowers: 1 },
  { pos: [32, -4, 52], radius: 4.5, seed: 26, waterfall: true },
  { pos: [-70, 14, 10], radius: 6, seed: 27 },
  { pos: [68, 2, 8], radius: 5.5, seed: 28, flowers: 1 },
]

export function CastleWorld({ motes }: { motes: number }) {
  const gl = useThree((s) => s.gl)
  const castle = useMemo(buildCastle, [])
  const mats = useMemo(() => {
    const stoneTex = canvasTexture(256, 256, (g) => {
      // soft lavender stone blocks
      g.fillStyle = '#efe6f7'
      g.fillRect(0, 0, 256, 256)
      g.strokeStyle = 'rgba(120,90,150,0.28)'
      g.lineWidth = 3
      for (let row = 0; row < 8; row++) {
        const y = row * 32
        g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke()
        for (let k = 0; k < 4; k++) {
          const x = ((k + (row % 2) * 0.5) * 64) % 256
          g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + 32); g.stroke()
        }
      }
      for (let i = 0; i < 900; i++) {
        g.fillStyle = `rgba(${150 + Math.random() * 60},${120 + Math.random() * 60},${170 + Math.random() * 60},0.08)`
        g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2)
      }
    })
    stoneTex.wrapS = stoneTex.wrapT = THREE.RepeatWrapping
    stoneTex.repeat.set(0.18, 0.18)
    const stone = new THREE.MeshStandardMaterial({ map: stoneTex, color: '#cdbde0', roughness: 0.85, metalness: 0, emissive: '#2a1046', emissiveIntensity: 0.3 })
    // box UVs are 0..1 per face; tile them by world size via a tiny shader tweak (triplanar-ish on xz/y)
    stone.onBeforeCompile = (sh) => {
      sh.vertexShader = sh.vertexShader.replace('#include <uv_vertex>', '#include <uv_vertex>\n  vec4 wp_ = modelMatrix * vec4(position, 1.0);\n  vec3 n_ = abs(normal);\n  vMapUv = (n_.y > 0.5 ? wp_.xz : (n_.x > 0.5 ? wp_.zy : wp_.xy)) * 0.16;')
    }
    const roof = new THREE.MeshStandardMaterial({ color: '#9a4fb0', roughness: 0.45, metalness: 0.15, emissive: '#3b0f4a', emissiveIntensity: 0.5 })
    const gold = new THREE.MeshStandardMaterial({ color: '#f0c46a', roughness: 0.28, metalness: 1, emissive: '#ffb347', emissiveIntensity: 0.12 })
    const windowMat = new THREE.MeshBasicMaterial({ color: new THREE.Color('#ffd28a'), toneMapped: false, transparent: true })
    const windowTex = canvasTexture(64, 96, (g) => {
      const grd = g.createRadialGradient(32, 56, 4, 32, 56, 46)
      grd.addColorStop(0, '#fff3d6')
      grd.addColorStop(1, '#ff9e4a')
      g.fillStyle = grd
      g.beginPath()
      g.moveTo(8, 96); g.lineTo(8, 32); g.arc(32, 32, 24, Math.PI, 0); g.lineTo(56, 96); g.closePath()
      g.fill()
      g.strokeStyle = 'rgba(90,40,30,0.6)'; g.lineWidth = 3
      g.beginPath(); g.moveTo(32, 10); g.lineTo(32, 96); g.moveTo(8, 60); g.lineTo(56, 60); g.stroke()
    })
    windowMat.map = windowTex
    windowMat.alphaTest = 0.1
    const doorTex = canvasTexture(256, 512, (g) => {
      g.fillStyle = '#5b2a6e'
      g.fillRect(0, 0, 256, 512)
      for (let i = 0; i < 6; i++) {
        g.fillStyle = i % 2 ? '#64307a' : '#552766'
        g.fillRect(i * 43, 0, 43, 512)
      }
      g.strokeStyle = '#f2c66d'
      g.lineWidth = 8
      g.strokeRect(14, 14, 228, 484)
      g.lineWidth = 5
      g.strokeRect(34, 40, 188, 190)
      g.strokeRect(34, 270, 188, 210)
      heartPath(g, 128, 150, 70)
      g.fillStyle = '#f2c66d'
      g.fill()
      for (let i = 0; i < 10; i++) { g.beginPath(); g.arc(128 + Math.cos(i / 10 * Math.PI * 2) * 76, 140 + Math.sin(i / 10 * Math.PI * 2) * 76, 5, 0, Math.PI * 2); g.fill() }
    })
    const door = new THREE.MeshStandardMaterial({ map: doorTex, emissiveMap: doorTex, emissive: '#ffffff', emissiveIntensity: 0.12, roughness: 0.6, metalness: 0.2 })
    const groundTex = canvasTexture(256, 256, (g) => {
      g.fillStyle = '#cbb6e3'
      g.fillRect(0, 0, 256, 256)
      g.strokeStyle = 'rgba(255,255,255,0.35)'
      g.lineWidth = 2
      for (let i = 0; i <= 8; i++) { g.beginPath(); g.moveTo(i * 32, 0); g.lineTo(i * 32, 256); g.stroke(); g.beginPath(); g.moveTo(0, i * 32); g.lineTo(256, i * 32); g.stroke() }
      g.fillStyle = 'rgba(240,200,110,0.55)'
      for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i + j) % 2 === 0) { g.beginPath(); g.arc(i * 32, j * 32, 3, 0, Math.PI * 2); g.fill() }
    })
    groundTex.wrapS = groundTex.wrapT = THREE.RepeatWrapping
    groundTex.repeat.set(9, 13)
    const courtyard = new THREE.MeshStandardMaterial({ map: groundTex, color: '#9c86b8', roughness: 0.6, metalness: 0.05, emissive: '#2a1240', emissiveIntensity: 0.25 })
    const grass = new THREE.MeshStandardMaterial({ color: '#5f4a88', roughness: 0.95, emissive: '#1d0a33', emissiveIntensity: 0.5, flatShading: true })
    const rock = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, flatShading: true, emissive: '#160826', emissiveIntensity: 0.6 })
    const bridge = new THREE.MeshStandardMaterial({ color: '#b9a6d2', roughness: 0.75, emissive: '#2a1046', emissiveIntensity: 0.3 })
    const lavender = new THREE.MeshStandardMaterial({ color: '#a77bdc', emissive: '#7a3fd0', emissiveIntensity: 0.55, roughness: 0.7 })
    const glow = new THREE.SpriteMaterial({ map: canvasTexture(128, 128, (g) => {
      const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64)
      grd.addColorStop(0, 'rgba(255,240,200,1)'); grd.addColorStop(0.35, 'rgba(255,200,120,0.45)'); grd.addColorStop(1, 'rgba(255,170,90,0)')
      g.fillStyle = grd; g.fillRect(0, 0, 128, 128)
    }), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0, toneMapped: false })
    const doorLight = new THREE.MeshBasicMaterial({ map: canvasTexture(64, 128, (g) => {
      const grd = g.createLinearGradient(0, 128, 0, 0)
      grd.addColorStop(0, 'rgba(255,236,190,1)'); grd.addColorStop(1, 'rgba(255,190,120,0.75)')
      g.fillStyle = grd; g.fillRect(0, 0, 64, 128)
    }), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0, toneMapped: false, side: THREE.DoubleSide })
    const glowWide = glow.clone()
    return { stone, roof, gold, windowMat, door, courtyard, grass, rock, bridge, lavender, glow, glowWide, doorLight, textures: [stoneTex, windowTex, doorTex, groundTex, glow.map!, doorLight.map!] }
  }, [])

  const geos = useMemo(() => {
    const ground = new THREE.CylinderGeometry(36, 33, 3, 64, 1)
    ground.translate(0, -1.5, -14)
    const under = new THREE.ConeGeometry(33, 30, 28, 6)
    under.rotateX(Math.PI)
    under.translate(0, -18, -14)
    // rocky underside: jitter and colour by depth
    const pos = under.getAttribute('position') as THREE.BufferAttribute
    const rnd = mulberry32(5)
    const col = new Float32Array(pos.count * 3)
    const top = new THREE.Color('#5a3a86')
    const bottom = new THREE.Color('#1a0c2e')
    const c = new THREE.Color()
    for (let i = 0; i < pos.count; i++) {
      const y = pos.getY(i)
      if (y < -3.2) { pos.setX(i, pos.getX(i) * (0.85 + rnd() * 0.3)); pos.setZ(i, pos.getZ(i) * (0.85 + rnd() * 0.3)) }
      c.copy(top).lerp(bottom, THREE.MathUtils.clamp((-y - 3) / 30, 0, 1))
      col.set([c.r, c.g, c.b], i * 3)
    }
    under.setAttribute('color', new THREE.BufferAttribute(col, 3))
    under.computeVertexNormals()
    const courtyard = new THREE.PlaneGeometry(SIDE_X * 2 - 2, WALL_Z - BACK_Z - 2)
    courtyard.rotateX(-Math.PI / 2)
    courtyard.translate(0, 0.03, (WALL_Z + BACK_Z) / 2)
    const bridge = new THREE.BoxGeometry(6, 0.6, 52)
    bridge.translate(0, -0.3, WALL_Z + 27)
    const door = new THREE.BoxGeometry(GATE_HALF, GATE_H, 0.35)
    door.translate(GATE_HALF / 2, GATE_H / 2, 0)
    const windowGeo = new THREE.PlaneGeometry(0.9, 1.4)
    const crenel = new THREE.BoxGeometry(0.9, 0.9, 2)
    const stalk = new THREE.ConeGeometry(0.09, 0.9, 5)
    stalk.translate(0, 0.45, 0)
    const lightPlane = new THREE.PlaneGeometry(GATE_HALF * 2, GATE_H)
    lightPlane.translate(0, GATE_H / 2, 0)
    return { ground, under, courtyard, bridge, door, windowGeo, crenel, stalk, lightPlane }
  }, [])

  const windows = useMemo(() => {
    const list = windowMatrices()
    const m = new THREE.InstancedMesh(geos.windowGeo, mats.windowMat, list.length)
    list.forEach((mx, i) => m.setMatrixAt(i, mx))
    return m
  }, [geos, mats])
  const crenels = useMemo(() => {
    const d = new THREE.Object3D()
    const spots: [number, number, number, number][] = []
    for (let x = -SIDE_X + 1.5; x <= SIDE_X - 1.5; x += 2.1) if (Math.abs(x) > GATE_HALF + 0.5) spots.push([x, 10.6, WALL_Z, 0])
    for (let z = BACK_Z + 2; z <= WALL_Z - 2; z += 2.1) { spots.push([-SIDE_X, 9.5, z, Math.PI / 2]); spots.push([SIDE_X, 9.5, z, Math.PI / 2]) }
    const m = new THREE.InstancedMesh(geos.crenel, mats.stone, spots.length)
    spots.forEach(([x, y, z, ry], i) => { d.position.set(x, y, z); d.rotation.set(0, ry, 0); d.updateMatrix(); m.setMatrixAt(i, d.matrix) })
    return m
  }, [geos, mats])
  const lavender = useMemo(() => {
    const rnd = mulberry32(77)
    const n = 360
    const m = new THREE.InstancedMesh(geos.stalk, mats.lavender, n)
    const d = new THREE.Object3D()
    for (let i = 0; i < n; i++) {
      const side = i % 2 ? 1 : -1
      d.position.set(side * (SIDE_X - 1.4 - rnd() * 2.2), 0, BACK_Z + 3 + rnd() * (WALL_Z - BACK_Z - 6))
      d.rotation.set((rnd() - 0.5) * 0.3, rnd() * 3, (rnd() - 0.5) * 0.3)
      d.scale.setScalar(0.8 + rnd() * 0.7)
      d.updateMatrix()
      m.setMatrixAt(i, d.matrix)
    }
    return m
  }, [geos, mats])

  // fairy lights strung along the walls, fireflies over the island, and the glowing path to the gate
  const lights = useMemo(() => {
    const rnd = mulberry32(9)
    const pts: number[] = []
    const cols: number[] = []
    const sizes: number[] = []
    const seeds: number[] = []
    const warm = [new THREE.Color('#ffd49a'), new THREE.Color('#ffb3d9'), new THREE.Color('#d8b8ff')]
    const string = (a: THREE.Vector3, b: THREE.Vector3, n: number, sag: number) => {
      for (let i = 0; i <= n; i++) {
        const t = i / n
        pts.push(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t - Math.sin(t * Math.PI) * sag, a.z + (b.z - a.z) * t)
        const c = warm[i % 3]
        cols.push(c.r * 1.4, c.g * 1.4, c.b * 1.4)
        sizes.push(1.2)
        seeds.push(rnd())
      }
    }
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)
    string(v(-SIDE_X, 9.6, WALL_Z - 1), v(SIDE_X, 9.6, WALL_Z - 1), 70, 1.8)
    string(v(-SIDE_X + 1, 9, WALL_Z - 1), v(-SIDE_X + 1, 9, BACK_Z + 1), 70, 1.2)
    string(v(SIDE_X - 1, 9, WALL_Z - 1), v(SIDE_X - 1, 9, BACK_Z + 1), 70, 1.2)
    // crossing strings over the courtyard
    for (let k = 0; k < 4; k++) {
      const z = WALL_Z - 8 - k * 11
      string(v(-SIDE_X + 1, 9.2, z), v(SIDE_X - 1, 9.2, z - 5), 50, 2.6)
    }
    const fixed = pts.length / 3
    // fireflies drifting over the island and courtyard
    const ff = [new THREE.Color('#ffe3a3'), new THREE.Color('#ffc2e8'), new THREE.Color('#c9b3ff')]
    for (let i = 0; i < motes; i++) {
      const a = rnd() * Math.PI * 2
      const r = Math.sqrt(rnd()) * 40
      pts.push(Math.cos(a) * r, 0.5 + rnd() * 14, -14 + Math.sin(a) * r)
      const c = ff[i % 3]
      cols.push(c.r, c.g, c.b)
      sizes.push(0.7 + rnd() * 1.1)
      seeds.push(rnd())
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3))
    g.setAttribute('aColor', new THREE.Float32BufferAttribute(cols, 3))
    g.setAttribute('aSize', new THREE.Float32BufferAttribute(sizes, 1))
    g.setAttribute('aSeed', new THREE.Float32BufferAttribute(seeds, 1))
    return { g, fixed }
  }, [motes])
  const lightsMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: moteVertex, fragmentShader: moteFragment,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDrift: { value: 0.35 }, uAlpha: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), [])

  const path = useMemo(() => {
    const n = 140
    const pts = new Float32Array(n * 3)
    const seeds = new Float32Array(n)
    const cols = new Float32Array(n * 3)
    const sizes = new Float32Array(n)
    const rnd = mulberry32(31)
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1)
      pts.set([(rnd() - 0.5) * 4.6, 0.15 + rnd() * 0.5, WALL_Z + 1.5 + t * 50], i * 3)
      seeds[i] = t // used as "distance from the gate"
      cols.set([1.3, 0.95, 0.55], i * 3)
      sizes[i] = 1.1 + rnd() * 0.9
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pts, 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1))
    g.setAttribute('aColor', new THREE.BufferAttribute(cols, 3))
    g.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1))
    return g
  }, [])
  // the path lights up from far away toward the gate as fx.path grows (aSeed: 0 at the gate, 1 far)
  const pathMat = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: moteVertex.replace('uniform float uDrift;', 'uniform float uDrift;\n  uniform float uPath;')
      .replace('vTw = ', 'vTw = smoothstep(1.0 - uPath - 0.04, 1.0 - uPath + 0.02, 1.0 - aSeed) * '),
    fragmentShader: moteFragment,
    uniforms: { uTime: { value: 0 }, uPixelRatio: { value: 1 }, uDrift: { value: 0.12 }, uAlpha: { value: 1 }, uPath: { value: 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }), [])

  const flowers = useMemo<FlowerSpec[]>(() => {
    const rnd = mulberry32(12)
    const spots: [number, number][] = [[-12, 6], [12, 6], [-12, -30], [12, -30], [-9, -18], [9, -18], [-24, 22], [24, 22], [-14, 26], [14, 26]]
    return spots.map(([x, z], i) => ({ pos: new THREE.Vector3(x, 0, z), height: 1.6 + rnd() * 1.4, size: 0.9 + rnd() * 0.4, seed: 400 + i }))
  }, [])

  useEffect(() => () => {
    castle.stone.dispose(); castle.roof.dispose(); castle.gold.dispose()
    Object.values(geos).forEach((g) => g.dispose())
    const { textures, ...rest } = mats
    Object.values(rest).forEach((m) => m.dispose())
    textures.forEach((t) => t.dispose())
    windows.dispose(); crenels.dispose(); lavender.dispose()
    lights.g.dispose(); lightsMat.dispose(); path.dispose(); pathMat.dispose()
  }, [castle, geos, mats, windows, crenels, lavender, lights, lightsMat, path, pathMat])

  const leftDoor = useRef<THREE.Group>(null)
  const rightDoor = useRef<THREE.Group>(null)
  const gateGlow = useRef<THREE.Sprite>(null)
  const worldGlow = useRef<THREE.Sprite>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const open = fx.doors * 1.72
    if (leftDoor.current) leftDoor.current.rotation.y = open
    if (rightDoor.current) rightDoor.current.rotation.y = -open
    mats.doorLight.opacity = Math.min(1, fx.light * 1.2) * Math.min(1, fx.doors * 3)
    mats.glow.opacity = fx.light * 0.85
    if (gateGlow.current) gateGlow.current.scale.setScalar(10 + fx.light * 16 + Math.sin(t * 1.3) * 0.6)
    if (worldGlow.current) {
      worldGlow.current.scale.setScalar(30 + fx.light * 70)
      worldGlow.current.material.opacity = fx.light * 0.22 * (1 - fx.flash * 0.5)
    }
    const lit = fx.lit
    mats.windowMat.color.setRGB(1.0 * lit * 1.25, 0.82 * lit * 1.25, 0.54 * lit * 1.25)
    mats.gold.emissiveIntensity = 0.08 + lit * 0.18
    mats.stone.emissiveIntensity = 0.25 + lit * 0.08 + fx.bright * 0.08
    mats.door.emissiveIntensity = 0.1 + fx.light * 0.25
    const u = lightsMat.uniforms
    u.uTime.value = t
    u.uPixelRatio.value = gl.getPixelRatio()
    u.uAlpha.value = 0.55 + fx.light * 0.3 + fx.bright * 0.35
    const p = pathMat.uniforms
    p.uTime.value = t
    p.uPixelRatio.value = gl.getPixelRatio()
    p.uPath.value = fx.path
  })
  return (
    <group>
      <mesh geometry={geos.ground} material={mats.grass} />
      <mesh geometry={geos.under} material={mats.rock} />
      <mesh geometry={geos.courtyard} material={mats.courtyard} />
      <mesh geometry={geos.bridge} material={mats.bridge} />
      <mesh geometry={castle.stone} material={mats.stone} />
      <mesh geometry={castle.roof} material={mats.roof} />
      <mesh geometry={castle.gold} material={mats.gold} />
      <primitive object={windows} />
      <primitive object={crenels} />
      <primitive object={lavender} />
      {/* doors, hinged at the edges of the gate, opening inward */}
      <group ref={leftDoor} position={[-GATE_HALF, 0, WALL_Z - 0.6]}>
        <mesh geometry={geos.door} material={mats.door} />
      </group>
      <group ref={rightDoor} position={[GATE_HALF, 0, WALL_Z - 0.6]} scale={[-1, 1, 1]}>
        <mesh geometry={geos.door} material={mats.door} />
      </group>
      {/* light behind the doors, and the glow that spreads out when they open */}
      <mesh geometry={geos.lightPlane} material={mats.doorLight} position={[0, 0, WALL_Z - 1.2]} />
      <sprite ref={gateGlow} material={mats.glow} position={[0, GATE_H * 0.45, WALL_Z + 1.5]} />
      <sprite ref={worldGlow} material={mats.glowWide} position={[0, 6, WALL_Z - 4]} />
      <points geometry={lights.g} material={lightsMat} frustumCulled={false} />
      <points geometry={path} material={pathMat} frustumCulled={false} />
      <GlowFlowers flowers={flowers} />
      <FloatingIslands islands={ISLANDS} />
      <Waterfall position={new THREE.Vector3(-33, -1, -6)} width={2.2} height={40} seed={3} rotationY={Math.PI / 2} />
      <Waterfall position={new THREE.Vector3(33, -1, -18)} width={2.2} height={46} seed={5} rotationY={-Math.PI / 2} />
      <Waterfall position={new THREE.Vector3(-22, -1, -40)} width={1.8} height={36} seed={7} rotationY={Math.PI / 4} />
    </group>
  )
}
