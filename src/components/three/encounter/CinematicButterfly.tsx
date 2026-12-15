import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { wingFragment, wingVertex } from './encounterShaders'
import { disposeWingTextures, getWingTextures } from './wingTextures'
import { warmup } from '../../../lib/warmup'

/**
 * Mutable pose of the encounter butterfly. The flight/landing/reveal timeline tweens these values;
 * the frame loop below turns them into an articulated, flapping, breathing insect.
 */
export const pose = {
  /** Shown only during the encounter (it is mounted, and compiled, from the start). */
  visible: false,
  position: new THREE.Vector3(0, 0, -60),
  /** 0 = body follows its flight direction, 1 = locked into the landed orientation. */
  settle: 0,
  landedQuat: new THREE.Quaternion(),
  /** Flapping amount (1 = full flight strokes, 0 = still wings at `rest`). */
  flapAmp: 1,
  /** Wing angle when not flapping: ~1.45 closed above the back, ~0.1 spread open. */
  rest: 0.3,
  /** Slow breathing of resting wings (0..1). */
  breath: 0,
  /** Legs: 0 tucked for flight, 1 reaching down to grip the perch. */
  legs: 0,
  /** Overall reveal brightness of the wing patterns. */
  bright: 0.15,
  /** Light band position across the wings (-0.2 hidden .. 1.3 past the tip). */
  sweep: -0.3,
  irid: 0.85,
  /** Smoothed speed (world units / s), read by audio and DoF. */
  speed: 0,
}

export function resetPose() {
  pose.visible = false
  pose.position.set(0, 0, -60)
  pose.settle = 0
  pose.flapAmp = 1
  pose.rest = 0.3
  pose.breath = 0
  pose.legs = 0
  pose.bright = 0.15
  pose.sweep = -0.3
  pose.irid = 0.85
  pose.speed = 0
}

// Wing plane sizes (local units; the whole insect spans ~1.3 units).
const FORE = { w: 0.66, h: 0.52, lead: 0.15, sweep: -0.14 }
const HIND = { w: 0.54, h: 0.5, lead: 0.03, sweep: 0.28 }

function wingGeometry(w: number, h: number, lead: number) {
  const g = new THREE.PlaneGeometry(w, h, 28, 18)
  g.rotateX(Math.PI / 2) // v = 1 (leading edge) toward +z (the head)
  g.translate(w / 2, 0, lead - h / 2)
  return g
}

/** Wing meshes, exposed so particles can be emitted from points on the real wing surfaces. */
export const wingMeshes: THREE.Mesh[] = []
const wingSamples: { mesh: THREE.Mesh; samples: Float32Array; w: number; h: number; lead: number }[] = []

/** Write a random point on one of the four wings (world space) into `out`. */
export function sampleWing(out: THREE.Vector3, r1: number, r2: number) {
  if (!wingSamples.length) return out.copy(pose.position)
  const ws = wingSamples[Math.floor(r1 * wingSamples.length) % wingSamples.length]
  const n = ws.samples.length / 2
  const i = Math.floor(r2 * n) % n
  const u = ws.samples[i * 2]
  const v = ws.samples[i * 2 + 1]
  out.set(u * ws.w, 0, ws.lead - (1 - v) * ws.h)
  return out.applyMatrix4(ws.mesh.matrixWorld)
}

interface LegRig { hip: THREE.Group; knee: THREE.Group; side: number; pair: number }

const UP = new THREE.Vector3(0, 1, 0)
const ZERO = new THREE.Vector3()
const tmpV = new THREE.Vector3()
const tmpDir = new THREE.Vector3()
const prevPos = new THREE.Vector3()
const lastDir = new THREE.Vector3(0, 0, 1)
const tmpM = new THREE.Matrix4()
const tmpQ = new THREE.Quaternion()
const bankQ = new THREE.Quaternion()
const flightQ = new THREE.Quaternion()
const Z = new THREE.Vector3(0, 0, 1)

export function CinematicButterfly({ textureSize = 768 }: { textureSize?: number }) {
  const root = useRef<THREE.Group>(null)
  const bob = useRef<THREE.Group>(null)

  const parts = useMemo(() => {
    const tex = getWingTextures(textureSize)
    const keyDir = new THREE.Vector3(-0.45, 0.8, 0.55).normalize()
    const backDir = new THREE.Vector3(0.25, 0.55, -1).normalize()
    const mkWingMat = (set: typeof tex.fore, size: typeof FORE) =>
      new THREE.ShaderMaterial({
        vertexShader: wingVertex,
        fragmentShader: wingFragment,
        side: THREE.DoubleSide,
        uniforms: {
          uColor: { value: set.color },
          uData: { value: set.data },
          uTime: { value: 0 },
          uBright: { value: 0 },
          uSweep: { value: -0.3 },
          uIrid: { value: 0.85 },
          uFlex: { value: 0 },
          uCamber: { value: 0.035 },
          uSize: { value: new THREE.Vector2(size.w, size.h) },
          uKeyDir: { value: keyDir },
          uBackDir: { value: backDir },
        },
      })
    const foreMat = mkWingMat(tex.fore, FORE)
    const hindMat = mkWingMat(tex.hind, HIND)
    const foreGeo = wingGeometry(FORE.w, FORE.h, FORE.lead)
    const hindGeo = wingGeometry(HIND.w, HIND.h, HIND.lead)

    // Velvety body with a soft sheen; glossy compound eyes; thin dark legs.
    const bodyMat = new THREE.MeshPhysicalMaterial({ color: '#2a1840', roughness: 0.62, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color('#c7b0ff'), emissive: new THREE.Color('#140822') })
    const eyeMat = new THREE.MeshPhysicalMaterial({ color: '#1b1030', roughness: 0.12, metalness: 0.2, clearcoat: 1, clearcoatRoughness: 0.1, emissive: new THREE.Color('#2a0d3a') })
    const legMat = new THREE.MeshStandardMaterial({ color: '#1c1028', roughness: 0.5 })

    const thoraxGeo = new THREE.SphereGeometry(1, 20, 14)
    // Abdomen: tapered, gently segmented lathe profile along -z.
    const prof: THREE.Vector2[] = []
    for (let i = 0; i <= 18; i++) {
      const t = i / 18
      const r = 0.042 * Math.sin(Math.PI * Math.min(1, t * 1.1 + 0.08)) * (1 - t * 0.35) * (1 + 0.06 * Math.sin(t * Math.PI * 14))
      prof.push(new THREE.Vector2(Math.max(r, 0.004), -t * 0.34))
    }
    const abdomenGeo = new THREE.LatheGeometry(prof, 18)
    abdomenGeo.rotateX(-Math.PI / 2) // lathe axis y -> z (tail toward -z)
    const headGeo = new THREE.SphereGeometry(0.042, 16, 12)
    const eyeGeo = new THREE.SphereGeometry(0.024, 14, 10)

    const antennae = [-1, 1].map((s) => {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s * 0.014, 0.03, 0.15),
        new THREE.Vector3(s * 0.05, 0.09, 0.26),
        new THREE.Vector3(s * 0.1, 0.12, 0.37),
        new THREE.Vector3(s * 0.135, 0.12, 0.44),
      ])
      const tube = new THREE.TubeGeometry(curve, 24, 0.0042, 6)
      const club = new THREE.SphereGeometry(0.013, 10, 8)
      club.scale(1, 1, 1.8)
      club.translate(s * 0.135, 0.12, 0.445)
      return { tube, club }
    })

    const femurGeo = new THREE.CylinderGeometry(0.0055, 0.0045, 0.1, 6)
    femurGeo.translate(0, -0.05, 0)
    const tibiaGeo = new THREE.CylinderGeometry(0.0042, 0.003, 0.13, 6)
    tibiaGeo.translate(0, -0.065, 0)

    return { tex, foreMat, hindMat, foreGeo, hindGeo, bodyMat, eyeMat, legMat, thoraxGeo, abdomenGeo, headGeo, eyeGeo, antennae, femurGeo, tibiaGeo }
  }, [textureSize])

  useEffect(() => () => {
    const p = parts
    ;[p.foreMat, p.hindMat, p.bodyMat, p.eyeMat, p.legMat].forEach((m) => m.dispose())
    ;[p.foreGeo, p.hindGeo, p.thoraxGeo, p.abdomenGeo, p.headGeo, p.eyeGeo, p.femurGeo, p.tibiaGeo].forEach((g) => g.dispose())
    p.antennae.forEach((a) => { a.tube.dispose(); a.club.dispose() })
    disposeWingTextures()
  }, [parts])

  // Articulation handles.
  const pivots = useRef<{ fore: THREE.Group[]; hind: THREE.Group[] }>({ fore: [], hind: [] })
  const legs = useRef<LegRig[]>([])
  const antennaGroups = useRef<THREE.Group[]>([])
  const phase = useRef(0)
  const first = useRef(true)

  useEffect(() => {
    // Register wing surfaces for particle emission.
    wingSamples.length = 0
    wingMeshes.forEach((m) => {
      const fore = m.userData.kind === 'fore'
      const spec = fore ? FORE : HIND
      wingSamples.push({ mesh: m, samples: fore ? parts.tex.fore.samples : parts.tex.hind.samples, w: spec.w, h: spec.h, lead: spec.lead })
    })
    return () => { wingSamples.length = 0 }
  }, [parts])

  useFrame((state, rawDt) => {
    const g = root.current
    if (!g) return
    g.visible = pose.visible || warmup.on
    if (!g.visible) return
    const dt = Math.min(rawDt, 0.1)
    const t = state.clock.elapsedTime

    // Velocity -> speed and heading.
    if (first.current) { prevPos.copy(pose.position); first.current = false }
    tmpV.subVectors(pose.position, prevPos)
    const inst = dt > 0 ? tmpV.length() / dt : 0
    pose.speed += (inst - pose.speed) * (1 - Math.exp(-dt * 5))
    if (tmpV.lengthSq() > 1e-8) tmpDir.copy(tmpV).normalize()
    else tmpDir.copy(lastDir)
    // Bank into turns: signed horizontal turn rate.
    const turn = dt > 0 ? (lastDir.x * tmpDir.z - lastDir.z * tmpDir.x) / dt : 0
    lastDir.lerp(tmpDir, 1 - Math.exp(-dt * 6)).normalize()
    prevPos.copy(pose.position)

    g.position.copy(pose.position)
    tmpM.lookAt(lastDir, ZERO, UP)
    tmpQ.setFromRotationMatrix(tmpM)
    bankQ.setFromAxisAngle(Z, THREE.MathUtils.clamp(-turn * 0.6, -0.6, 0.6))
    tmpQ.multiply(bankQ)
    flightQ.slerp(tmpQ, 1 - Math.exp(-dt * 4))
    g.quaternion.copy(flightQ).slerp(pose.landedQuat, THREE.MathUtils.smoothstep(pose.settle, 0, 1))

    // Wing stroke: faster when flying fast; downstroke quicker than upstroke.
    const freq = THREE.MathUtils.lerp(2.6, 8.5, THREE.MathUtils.clamp(pose.speed / 3, 0, 1)) * (0.45 + 0.55 * pose.flapAmp)
    phase.current += dt * Math.PI * 2 * freq
    const p = phase.current
    const wave = Math.sin(p + 0.35 * Math.sin(p))
    const waveHind = Math.sin(p - 0.32 + 0.35 * Math.sin(p - 0.32))
    const breathe = pose.breath * Math.sin(t * 1.5) * 0.07
    const restA = pose.rest + breathe
    const amp = pose.flapAmp
    const foreA = THREE.MathUtils.lerp(restA, 0.32 + 1.0 * wave, amp)
    const hindA = THREE.MathUtils.lerp(restA - 0.03, 0.28 + 0.95 * waveHind, amp)
    for (const f of pivots.current.fore) f.rotation.z = foreA
    for (const h of pivots.current.hind) h.rotation.z = hindA
    const flex = -Math.cos(p) * 0.07 * amp
    parts.foreMat.uniforms.uFlex.value = flex
    parts.hindMat.uniforms.uFlex.value = -Math.cos(p - 0.32) * 0.08 * amp
    for (const m of [parts.foreMat, parts.hindMat]) {
      m.uniforms.uTime.value = t
      m.uniforms.uBright.value = pose.bright
      m.uniforms.uSweep.value = pose.sweep
      m.uniforms.uIrid.value = pose.irid
    }

    // The body rides opposite to the wings; a faint breath when perched.
    if (bob.current) bob.current.position.y = -0.03 * wave * amp + Math.sin(t * 1.5) * 0.004 * pose.breath

    // Legs fold up in flight and reach out to grip when landing.
    for (const l of legs.current) {
      const k = pose.legs
      const sweep = (l.pair - 1) * THREE.MathUtils.lerp(0.35, 0.75, k) // front legs forward, hind legs back
      l.hip.rotation.set(sweep, 0, l.side * THREE.MathUtils.lerp(0.25, 1.05, k))
      l.knee.rotation.set(0, 0, -l.side * THREE.MathUtils.lerp(2.3, 1.1, k))
    }
    // Antennae sway slightly.
    antennaGroups.current.forEach((a, i) => { a.rotation.x = Math.sin(t * 1.3 + i) * 0.04 - pose.speed * 0.01 })
  })

  const { foreMat, hindMat, foreGeo, hindGeo, bodyMat, eyeMat, legMat, thoraxGeo, abdomenGeo, headGeo, eyeGeo, antennae, femurGeo, tibiaGeo } = parts

  const registerWing = (kind: 'fore' | 'hind') => (m: THREE.Mesh | null) => {
    if (!m) return
    m.userData.kind = kind
    if (!wingMeshes.includes(m)) wingMeshes.push(m)
  }
  useEffect(() => () => { wingMeshes.length = 0 }, [])

  const side = (s: 1 | -1) => (
    <group key={s} scale={[s, 1, 1]} position={[0, 0.028, 0.03]}>
      <group position={[0.03, 0, 0]} ref={(gr) => { if (gr && !pivots.current.fore.includes(gr)) pivots.current.fore.push(gr) }}>
        <mesh geometry={foreGeo} material={foreMat} rotation={[0, FORE.sweep, 0]} ref={registerWing('fore')} />
      </group>
      <group position={[0.026, -0.004, -0.03]} ref={(gr) => { if (gr && !pivots.current.hind.includes(gr)) pivots.current.hind.push(gr) }}>
        <mesh geometry={hindGeo} material={hindMat} rotation={[0, HIND.sweep, 0]} ref={registerWing('hind')} />
      </group>
    </group>
  )

  return (
    <group ref={root}>
      <group ref={bob}>
        {/* body */}
        <mesh geometry={thoraxGeo} material={bodyMat} scale={[0.05, 0.048, 0.095]} position={[0, 0, 0.03]} />
        <mesh geometry={abdomenGeo} material={bodyMat} position={[0, -0.006, -0.05]} rotation={[0.08, 0, 0]} />
        <mesh geometry={headGeo} material={bodyMat} position={[0, 0.006, 0.14]} />
        <mesh geometry={eyeGeo} material={eyeMat} position={[0.03, 0.012, 0.15]} />
        <mesh geometry={eyeGeo} material={eyeMat} position={[-0.03, 0.012, 0.15]} />
        {antennae.map((a, i) => (
          <group key={i} position={[0, 0, 0]} ref={(gr) => { if (gr && !antennaGroups.current.includes(gr)) antennaGroups.current.push(gr) }}>
            <mesh geometry={a.tube} material={legMat} />
            <mesh geometry={a.club} material={eyeMat} />
          </group>
        ))}
        {/* six legs, three pairs */}
        {[0, 1, 2].flatMap((pair) => ([-1, 1] as const).map((s) => (
          <group
            key={`${pair}${s}`}
            position={[s * 0.026, -0.035, 0.085 - pair * 0.05]}
            ref={(hip) => {
              if (!hip) return
              const knee = hip.children.find((c) => c.userData.knee) as THREE.Group | undefined
              if (knee && !legs.current.some((l) => l.hip === hip)) legs.current.push({ hip, knee, side: s, pair })
            }}
          >
            <mesh geometry={femurGeo} material={legMat} />
            <group position={[0, -0.1, 0]} userData={{ knee: true }}>
              <mesh geometry={tibiaGeo} material={legMat} />
            </group>
          </group>
        )))}
        {side(1)}
        {side(-1)}
      </group>
    </group>
  )
}
