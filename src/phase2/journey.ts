import * as THREE from 'three'
import { MEMORIES, type Memory } from './memories'

/**
 * The shape of the whole Phase 2 journey: ONE camera path through one universe.
 *
 *   cosmos (entry) -> [scenic zone] -> memory station -> ... -> heart (finale)
 *
 * Every control point of the path belongs to a zone (environment). The world never reloads:
 * the sky, fog and light are blended between neighbouring zones as the camera travels, and the
 * scenery of each zone simply sits along the path.
 */
export type ZoneKind = 'cosmos' | 'flowerGarden' | 'moonGarden' | 'sunset' | 'floatingIsland' | 'butterflyGarden' | 'heart'

export interface ZoneEnv {
  /** 0 = deep-space nebula, 1 = twilight dream sky (two baked skies are blended). */
  tint: number
  /** Colour grade multiplied into the sky. */
  skyMul: string
  /** Sun / moon in the sky: direction, colour, angular size, strength. */
  sunDir: [number, number, number]
  sunColor: string
  sunSize: number
  sun: number
  fog: string
  fogDensity: number
  hemiSky: string
  hemiGround: string
  hemi: number
  key: string
  stars: number
}

export const ZONES: Record<ZoneKind, ZoneEnv> = {
  cosmos: { tint: 0.05, skyMul: '#ffffff', sunDir: [0, 1, 0], sunColor: '#ffffff', sunSize: 1, sun: 0, fog: '#0b0420', fogDensity: 0.010, hemiSky: '#9f8cff', hemiGround: '#120626', hemi: 0.35, key: '#d8c8ff', stars: 1.15 },
  flowerGarden: { tint: 0.5, skyMul: '#ffd2ef', sunDir: [0.3, 0.25, -1], sunColor: '#ffc9e8', sunSize: 1.6, sun: 0.35, fog: '#2a0f3d', fogDensity: 0.020, hemiSky: '#ffb8e6', hemiGround: '#2a0b3a', hemi: 0.5, key: '#ffd0ea', stars: 0.8 },
  moonGarden: { tint: 0.18, skyMul: '#c9d2ff', sunDir: [-0.45, 0.5, -1], sunColor: '#f1edff', sunSize: 1, sun: 1, fog: '#10122e', fogDensity: 0.022, hemiSky: '#a9b4ff', hemiGround: '#0d0a26', hemi: 0.45, key: '#dfe4ff', stars: 1.1 },
  sunset: { tint: 0.95, skyMul: '#ffd9b8', sunDir: [0.2, 0.05, -1], sunColor: '#ffc27a', sunSize: 2.6, sun: 1, fog: '#3d1730', fogDensity: 0.018, hemiSky: '#ffc59a', hemiGround: '#3a1236', hemi: 0.6, key: '#ffcf96', stars: 0.35 },
  floatingIsland: { tint: 0.6, skyMul: '#e4d8ff', sunDir: [-0.2, 0.35, -1], sunColor: '#ffe6c4', sunSize: 1.8, sun: 0.45, fog: '#1c0c3a', fogDensity: 0.015, hemiSky: '#c8b4ff', hemiGround: '#1d0c35', hemi: 0.55, key: '#ffe2c4', stars: 0.75 },
  butterflyGarden: { tint: 0.55, skyMul: '#ffd0f2', sunDir: [0.35, 0.3, -1], sunColor: '#ffd6f0', sunSize: 1.8, sun: 0.5, fog: '#2a0c36', fogDensity: 0.020, hemiSky: '#ffb9ea', hemiGround: '#280a36', hemi: 0.55, key: '#ffd6f2', stars: 0.8 },
  heart: { tint: 0.25, skyMul: '#f3dcff', sunDir: [0, 0.6, -1], sunColor: '#ffd9a0', sunSize: 3, sun: 0, fog: '#0c0420', fogDensity: 0.010, hemiSky: '#e0b8ff', hemiGround: '#14061f', hemi: 0.45, key: '#ffe0c0', stars: 1.2 },
}

/** Gentle lines shown while the camera travels through a zone (no invented events). */
export const ZONE_LINES: Partial<Record<ZoneKind, string>> = {
  flowerGarden: 'Through a garden of glowing flowers…',
  moonGarden: 'Where the moonlight is soft…',
  sunset: 'Into a sky of gold…',
  floatingIsland: 'Past islands floating in the sky…',
  butterflyGarden: 'To a garden full of butterflies…',
}

/** Scenic zones the path passes through between memories. */
const SCENIC: ZoneKind[] = ['flowerGarden', 'floatingIsland', 'flowerGarden', 'floatingIsland']

export interface StationFrame {
  memory: Memory
  index: number
  /** Frame centre and orientation (facing the parked camera). */
  pos: THREE.Vector3
  quat: THREE.Quaternion
  width: number
}

export interface JourneyPoint {
  pos: THREE.Vector3
  zone: ZoneKind
  /** Path parameter (curve.getPoint) of this control point. */
  t: number
  /** Index into stations if the camera stops here. */
  station: number | null
}

export interface Journey {
  curve: THREE.CatmullRomCurve3
  points: JourneyPoint[]
  stations: StationFrame[]
  /** Path parameter where each station is (camera parked). */
  stationT: number[]
  /** Path parameter where the camera parks for the finale. */
  finaleT: number
  heart: { center: THREE.Vector3; width: number; slots: { pos: THREE.Vector3; width: number }[] }
  portrait: boolean
}

export const FOV = 50
export const FRAME_ASPECT = 2096 / 1180

/** Camera distance at which a frame fills `fill` of the screen (by width or height, whichever binds). */
export function frameFillDistance(frameWidth: number, aspect: number, fill: number, frameAspect = FRAME_ASPECT, fovDeg = FOV) {
  const h = frameWidth / frameAspect
  const halfV = THREE.MathUtils.degToRad(fovDeg) / 2
  const byHeight = (h / 2) / Math.tan(halfV)
  const byWidth = (frameWidth / 2) / (Math.tan(halfV) * aspect)
  return Math.max(byHeight, byWidth) / fill
}

/** Classic heart curve, normalised to roughly [-1, 1] wide, centred. */
export function heartPoint(t: number, out = new THREE.Vector2()) {
  const x = 16 * Math.pow(Math.sin(t), 3)
  const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t)
  return out.set(x / 16, (y + 2.5) / 16)
}

/** The ordered zones of the path (same on every screen shape). */
export function journeyZones(memories: Memory[] = MEMORIES): { zone: ZoneKind; station: number | null }[] {
  const zones: { zone: ZoneKind; station: number | null }[] = [{ zone: 'cosmos', station: null }]
  memories.forEach((m, i) => {
    if (i % 2 === 0) zones.push({ zone: SCENIC[(i / 2) % SCENIC.length], station: null })
    zones.push({ zone: m.zone, station: i })
  })
  zones.push({ zone: 'heart', station: null }) // finale park
  zones.push({ zone: 'heart', station: null }) // look-ahead point beyond the heart
  return zones
}

/** The scenic zone passed on the way to station i (or the station's own zone). */
export function zoneBefore(i: number, memories: Memory[] = MEMORIES): ZoneKind {
  const zones = journeyZones(memories)
  const k = zones.findIndex((z) => z.station === i)
  return k > 0 && zones[k - 1].station === null ? zones[k - 1].zone : zones[Math.max(0, k)].zone
}

export function buildJourney(aspect: number, memories: Memory[] = MEMORIES): Journey {
  const portrait = aspect < 0.95
  const SEG = 26
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z)

  // ---- control points ----
  const zones = journeyZones(memories)

  const raw: THREE.Vector3[] = zones.map((_, k) => {
    if (k === 0) return v(0, 9, 30)
    const sway = Math.sin(k * 1.3) * (portrait ? 3.5 : 6)
    const lift = Math.sin(k * 0.9 + 1) * 1.6
    return v(sway, lift, -(k - 1) * SEG)
  })
  // finale park point sits on a straight run so the heart is framed head-on
  const fk = zones.length - 2
  raw[fk].set(0, 0.6, raw[fk - 1].z - SEG)
  raw[fk + 1].set(0, 0.6, raw[fk].z - 30)

  const curve = new THREE.CatmullRomCurve3(raw, false, 'centripetal', 0.5)
  const n = raw.length
  const points: JourneyPoint[] = zones.map((z, k) => ({ pos: raw[k], zone: z.zone, t: k / (n - 1), station: z.station }))

  // ---- memory stations: the frame floats ahead of the parked camera, at varied angles/sizes ----
  const baseW = portrait ? 3.2 : 4.4
  const fill = portrait ? 0.86 : 0.56
  const sizes = [1, 0.86, 1.08, 0.94, 1.04]
  const stations: StationFrame[] = []
  const stationT: number[] = []
  points.forEach((p) => {
    if (p.station === null) return
    const i = p.station
    const mem = memories[i]
    const fa = mem.width / mem.height
    // portrait images get a narrower frame so they still fit the screen
    const width = baseW * sizes[i % sizes.length] * Math.min(1, fa / FRAME_ASPECT + 0.15)
    const dist = frameFillDistance(width, aspect, fill, fa)
    // look direction: along the path, turned a little left/right and up/down for variety
    const fwd = curve.getTangent(p.t).normalize()
    fwd.y *= 0.3
    fwd.normalize()
    const yaw = (i % 2 === 0 ? 1 : -1) * (portrait ? 0.14 : 0.26)
    const pitch = [0.06, -0.05, 0.1, -0.02][i % 4]
    const dir = fwd.clone().applyAxisAngle(new THREE.Vector3(0, 1, 0), yaw)
    dir.y += pitch
    dir.normalize()
    const pos = p.pos.clone().addScaledVector(dir, dist)
    const m = new THREE.Matrix4().lookAt(pos, p.pos, new THREE.Vector3(0, 1, 0))
    // plane faces +Z; lookAt(eye=pos, target=camera) points -Z at the camera, so turn around
    const quat = new THREE.Quaternion().setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI))
    stations.push({ memory: mem, index: i, pos, quat, width })
    stationT.push(p.t)
  })

  // ---- finale heart ----
  const finaleT = points[fk].t
  const camF = raw[fk]
  const heartDist = portrait ? 13 : 12
  const halfV = THREE.MathUtils.degToRad(FOV) / 2
  const viewH = 2 * Math.tan(halfV) * heartDist
  const viewW = viewH * aspect
  const width = portrait ? viewW * 0.8 : Math.min(viewW * 0.72, viewH * 0.8)
  const center = v(camF.x, camF.y + (portrait ? 0.3 : 0.15), camF.z - heartDist)
  const N = memories.length
  let slots: { pos: THREE.Vector3; width: number }[]
  if (portrait) {
    // tall screens: memories float in a row above the heart and a row below it
    const top = Math.ceil(N / 2)
    const bottom = N - top
    const row = (count: number, y: number) => Array.from({ length: count }, (_, k) => {
      const w = Math.min(width * 0.46, (width * (N > 6 ? 0.98 : 1.1)) / count)
      const x = count === 1 ? 0 : (k / (count - 1) - 0.5) * Math.min(width * 1.05 - w, width * 0.62 * (count - 1))
      return { pos: v(center.x + x, center.y + y * width * 0.5, center.z + 0.4), width: w }
    })
    if (N <= 6) {
      slots = [...row(top, 1.42), ...row(bottom, -1.5)]
    } else {
      // many memories: rows of (about) three — two rows above the heart, one below it
      const below = Math.min(3, Math.floor(N / 3))
      const above = N - below
      const upper = Math.ceil(above / 2)
      const lower = above - upper
      const w = Math.min(width * 0.46, (width * 0.98) / Math.max(upper, 3))
      const gap = (w * 0.5625 * 1.3) / (width * 0.5) // frame height plus breathing room, in heart units
      slots = [...row(upper, 1.42 + gap), ...row(lower, 1.42), ...row(below, -1.38)]
    }
  } else if (N > 5) {
    // wide screens with many memories: a halo arching over the heart, from one side of the
    // screen to the other, so the frames frame the words instead of crossing them
    const ry = viewH * 0.37
    const rx0 = viewW * 0.4
    const span = Math.PI + 0.3 // from slightly below horizontal on the left to the same on the right
    const arcLen = span * Math.sqrt((rx0 * rx0 + ry * ry) / 2)
    const slotW = Math.min(2.6, width * 0.27, (arcLen / N) * 0.92)
    const rx = Math.min(rx0, viewW / 2 - slotW * 0.6)
    const cy = center.y - viewH * 0.04
    slots = memories.map((_, i) => {
      const a = Math.PI + 0.15 - (i / (N - 1)) * span
      return { pos: v(center.x + Math.cos(a) * rx, cy + Math.sin(a) * ry, center.z + 0.4), width: slotW }
    })
  } else {
    // wide screens: memories sit along the upper arc of the heart (lobes and cusp)
    const arc = Math.min(0.92, 0.45 + Math.max(0, N - 3) * 0.08) * Math.PI
    const slotW = Math.min(width * 0.27, 3.2, (width * 2.6) / Math.max(N, 1))
    slots = memories.map((_, i) => {
      const t = N === 1 ? 0 : -arc + (i / (N - 1)) * arc * 2
      const h = heartPoint(t)
      return { pos: v(center.x + h.x * width * 0.5, center.y + h.y * width * 0.5, center.z + 0.4), width: slotW }
    })
  }

  return { curve, points, stations, stationT, finaleT, heart: { center, width, slots }, portrait }
}

/** Mutable blended environment, written every frame by the Director (never React state). */
export const envNow = {
  tint: 0,
  skyMul: new THREE.Color(1, 1, 1),
  sunDir: new THREE.Vector3(0, 1, 0),
  sunColor: new THREE.Color(1, 1, 1),
  sunSize: 1,
  sun: 0,
  fog: new THREE.Color('#0b0420'),
  fogDensity: 0.01,
  hemiSky: new THREE.Color('#9f8cff'),
  hemiGround: new THREE.Color('#120626'),
  hemi: 0.35,
  key: new THREE.Color('#ffffff'),
  stars: 1,
}

// Pre-parsed zone colours so the per-frame blend allocates nothing.
type ParsedEnv = { tint: number; skyMul: THREE.Color; sunDir: THREE.Vector3; sunColor: THREE.Color; sunSize: number; sun: number; fog: THREE.Color; fogDensity: number; hemiSky: THREE.Color; hemiGround: THREE.Color; hemi: number; key: THREE.Color; stars: number }
const parsed = new Map<ZoneKind, ParsedEnv>()
function getParsed(z: ZoneKind): ParsedEnv {
  let p = parsed.get(z)
  if (!p) {
    const e = ZONES[z]
    p = {
      tint: e.tint, skyMul: new THREE.Color(e.skyMul), sunDir: new THREE.Vector3(...e.sunDir).normalize(), sunColor: new THREE.Color(e.sunColor),
      sunSize: e.sunSize, sun: e.sun, fog: new THREE.Color(e.fog), fogDensity: e.fogDensity, hemiSky: new THREE.Color(e.hemiSky),
      hemiGround: new THREE.Color(e.hemiGround), hemi: e.hemi, key: new THREE.Color(e.key), stars: e.stars,
    }
    parsed.set(z, p)
  }
  return p
}

const lerp = (a: number, b: number, t: number) => a + (b - a) * t

/** Blend the environment for path parameter t into envNow. */
export function sampleEnv(j: Journey, t: number) {
  const n = j.points.length
  const x = THREE.MathUtils.clamp(t, 0, 1) * (n - 1)
  const k = Math.min(n - 2, Math.floor(x))
  let f = x - k
  f = f * f * (3 - 2 * f)
  const a = getParsed(j.points[k].zone)
  const b = getParsed(j.points[k + 1].zone)
  envNow.tint = lerp(a.tint, b.tint, f)
  envNow.skyMul.copy(a.skyMul).lerp(b.skyMul, f)
  envNow.sunDir.copy(a.sunDir).lerp(b.sunDir, f).normalize()
  envNow.sunColor.copy(a.sunColor).lerp(b.sunColor, f)
  envNow.sunSize = lerp(a.sunSize, b.sunSize, f)
  envNow.sun = lerp(a.sun, b.sun, f)
  envNow.fog.copy(a.fog).lerp(b.fog, f)
  envNow.fogDensity = lerp(a.fogDensity, b.fogDensity, f)
  envNow.hemiSky.copy(a.hemiSky).lerp(b.hemiSky, f)
  envNow.hemiGround.copy(a.hemiGround).lerp(b.hemiGround, f)
  envNow.hemi = lerp(a.hemi, b.hemi, f)
  envNow.key.copy(a.key).lerp(b.key, f)
  envNow.stars = lerp(a.stars, b.stars, f)
}

/** Which zone the camera is closest to at path parameter t. */
export function zoneAt(j: Journey, t: number): ZoneKind {
  const n = j.points.length
  const k = Math.round(THREE.MathUtils.clamp(t, 0, 1) * (n - 1))
  return j.points[k].zone
}
