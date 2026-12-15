import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { CinematicButterfly, pose, resetPose, sampleWing } from '../components/three/encounter/CinematicButterfly'
import { ButterflyParticles, resetWingBurst, startWingBurst } from '../components/three/encounter/ButterflyParticles'
import { sparks } from '../components/three/Sparks'
import { useQuality } from '../components/canvas/QualityContext'
import { getGlowTexture } from '../lib/textures'
import { createEncounterTimeline, createTakeoffTimeline, ENC, ENC_ORIGIN, perchState } from '../timelines/encounterTimeline'
import { lighting } from '../lib/lighting'
import { warmup } from '../lib/warmup'
import { killCinematicTweens } from '../timelines/helpers'
import { transition } from '../state/sceneMachine'
import { sceneActions, ui } from '../state/uiStore'
import { settings } from '../state/settingsStore'
import { audio } from '../lib/audio'

const LANDING_GLOW = ['#ffe2b0', '#ffd6f0', '#ffffff', '#e0d4ff'] as const
const SHIMMER = ['#ffb3e1', '#d8c8ff', '#ffe2b0', '#ffffff']

/**
 * THE MAGICAL BUTTERFLY ENCOUNTER — follows the portal of "Enter your world", on Harsu's island.
 * Mounted (and compiled) from the start but hidden; the active prop starts its choreography.
 */
export default function EncounterScene({ active }: { active: boolean }) {
  const q = useQuality()
  const burstAt = useRef(-1)

  useEffect(() => {
    if (!active) return
    killCinematicTweens()
    resetPose()
    resetWingBurst()
    pose.visible = true
    ui.set({ prompt: null, cta: null, encounterStage: 0 })
    const reduced = settings.get().reducedMotion
    let takeoff: gsap.core.Timeline | null = null

    const tl = createEncounterTimeline(reduced, {
      flutter: (v) => audio.flutter(v),
      touchdown: () => {
        audio.chime('touch')
        sparks.burst(ENC.land, 36, 0.55, LANDING_GLOW)
      },
      burst: () => {
        startWingBurst({ center: ENC.rest.clone().addScaledVector(ENC.h, 0.05), axisX: ENC.x, axisY: ENC.h, axisN: ENC.n })
        burstAt.current = performance.now()
        audio.sparkle(3.2)
        audio.swell(2.2)
      },
      music: () => audio.theme(),
      stage: (n) => ui.set(n >= 5 ? { encounterStage: n, cta: 'finish' } : { encounterStage: n }),
    })

    const finish = () => {
      if (!transition('encounter', { to: 'complete', cover: 'fade', hold: 1.9 })) return
      audio.flutter(0.8)
      audio.chime('reveal')
      tl.kill()
      takeoff = createTakeoffTimeline()
    }
    sceneActions.finish = finish

    return () => {
      tl.kill()
      takeoff?.kill()
      if (sceneActions.finish === finish) delete sceneActions.finish
      ui.set({ encounterStage: 0 })
      pose.visible = false
      lighting.accent = 0
    }
  }, [active])

  // After the burst the wings keep shedding a fine glitter (pooled sparks; no allocations).
  const acc = useRef(0)
  const tmp = useMemo(() => new THREE.Vector3(), [])
  useFrame((_, dt) => {
    if (active) lighting.accent = 0.4 + pose.bright * 3.2
    if (burstAt.current < 0) return
    acc.current += Math.min(dt, 0.1) * (q.tier === 'low' ? 14 : 28)
    while (acc.current >= 1) {
      acc.current -= 1
      sampleWing(tmp, Math.random(), Math.random())
      sparks.emit(tmp.x, tmp.y, tmp.z, (Math.random() - 0.5) * 0.25, 0.08 + Math.random() * 0.22, (Math.random() - 0.5) * 0.25, 1.6 + Math.random() * 1.6, SHIMMER[(Math.random() * SHIMMER.length) | 0])
    }
  })

  const particleCount = q.tier === 'low' ? 1800 : q.tier === 'medium' ? 3600 : 6500
  const textureSize = q.tier === 'low' ? 512 : q.tier === 'medium' ? 768 : 1024

  // Its lights are part of the persistent rig (WorldLights), so nothing recompiles when it begins.
  return (
    <group>
      <CrystalPerch />
      <CinematicButterfly textureSize={textureSize} />
      <ButterflyParticles count={particleCount} />
    </group>
  )
}

/**
 * A leaning crystal whose flat front facet is the landing surface, with a few out-of-focus shards.
 * It rises out of the island where the light was (perchState.grow).
 */
function CrystalPerch() {
  const { group, dispose } = useMemo(() => {
    const r = 0.42
    const height = 2.6
    const prism = new THREE.CylinderGeometry(r, r * 1.08, height, 6, 1, false, -Math.PI / 6)
    const tip = new THREE.ConeGeometry(r, 0.62, 6, 1, false, -Math.PI / 6)
    tip.translate(0, height / 2 + 0.31, 0)
    const mat = new THREE.MeshPhysicalMaterial({
      color: '#2a1d60', emissive: '#170a40', emissiveIntensity: 0.7, roughness: 0.1, metalness: 0.1,
      clearcoat: 1, clearcoatRoughness: 0.15, flatShading: true, transparent: true, opacity: 0.92,
    })
    const g = new THREE.Group()
    // Orient: local y -> up the slope (h), local z -> facet normal (n).
    const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(ENC.h, ENC.n), ENC.h, ENC.n)
    const apothem = r * Math.cos(Math.PI / 6)
    const main = new THREE.Group()
    main.quaternion.setFromRotationMatrix(basis)
    main.position.copy(ENC.land).addScaledVector(ENC.n, -apothem).addScaledVector(ENC.h, -0.75)
    main.add(new THREE.Mesh(prism, mat), new THREE.Mesh(tip, mat))
    g.add(main)
    // Companion shards, softly out of focus around the base.
    const shards: [number, number, number, number, number, number][] = [
      [-1.3, -1.5, -4.4, 0.6, 0.35, -0.4], [1.25, -1.45, -4.1, 0.7, -0.3, 0.45], [-2.6, -1.9, -6.2, 1.0, 0.2, -0.6], [2.7, -2.0, -6.8, 1.2, -0.15, 0.5],
    ]
    for (const [x, y, z, s, rx, rz] of shards) {
      const m = new THREE.Group()
      m.position.set(x, y, z).add(ENC_ORIGIN)
      m.rotation.set(rx, 0.3, rz)
      m.scale.setScalar(s * 0.55)
      m.add(new THREE.Mesh(prism, mat), new THREE.Mesh(tip, mat))
      g.add(m)
    }
    // A soft glow behind the crystal for silhouette and contrast.
    const sm = new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(0.55, 0.32, 1.1), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.55 })
    const glow = new THREE.Sprite(sm)
    glow.position.copy(ENC.land).add(new THREE.Vector3(0, -0.4, -1.2))
    glow.scale.setScalar(4.2)
    g.add(glow)
    // Pivot on the landing spot so growing reads as rising out of the island.
    for (const child of g.children) child.position.sub(ENC.land)
    g.position.copy(ENC.land)
    return { group: g, dispose: () => { prism.dispose(); tip.dispose(); mat.dispose(); sm.dispose() } }
  }, [])
  useEffect(() => dispose, [dispose])
  useFrame(() => {
    const k = perchState.grow
    group.visible = k > 0.001 || warmup.on
    const e = Math.max(k, 1e-3)
    group.scale.set(e, e * e, e)
  })
  return <primitive object={group} />
}
