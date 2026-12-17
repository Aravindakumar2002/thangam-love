import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mulberry32 } from '../../components/three/materialUtils'
import { celeb } from '../celebStore'
import { openGift } from '../flow'
import { PLACES, fx } from '../fx'
import { Formation, formationArrays } from './Formation'
import { heartPoint } from './shapes'
import { beamFragment, beamVertex } from './shaders3'

/**
 * The mysterious gift: lavender box with glowing gold filigree, a satin ribbon and bow. Tapping it
 * (or anywhere, see Celebration) brings it closer, unwraps the ribbon, opens the lid, and pours out
 * golden light and thousands of particles that fly around the camera and form a heart.
 */

const W = 2
const H = 1.7
const APPROACH = new THREE.Vector3(0, -0.25, 2.6)

function filigree() {
  const c = document.createElement('canvas')
  c.width = c.height = 512
  const g = c.getContext('2d')!
  g.fillStyle = '#000'
  g.fillRect(0, 0, 512, 512)
  g.strokeStyle = '#fff'
  g.fillStyle = '#fff'
  g.lineWidth = 3
  // swirling vines and small hearts
  for (let k = 0; k < 4; k++) {
    g.save()
    g.translate(256, 256)
    g.rotate((k * Math.PI) / 2)
    g.beginPath()
    for (let i = 0; i <= 120; i++) {
      const t = i / 120
      const r = 40 + t * 170
      const a = t * 5.5
      const x = Math.cos(a) * r * 0.5 + 60
      const y = Math.sin(a) * r * 0.5
      if (i === 0) g.moveTo(x, y)
      else g.lineTo(x, y)
    }
    g.stroke()
    for (let i = 0; i < 6; i++) {
      const t = 0.15 + i * 0.14
      const r = 40 + t * 170
      const a = t * 5.5
      g.beginPath()
      g.arc(Math.cos(a) * r * 0.5 + 60, Math.sin(a) * r * 0.5, 4, 0, Math.PI * 2)
      g.fill()
    }
    g.restore()
  }
  g.lineWidth = 6
  g.strokeRect(18, 18, 476, 476)
  g.lineWidth = 2
  g.strokeRect(34, 34, 444, 444)
  const t = new THREE.CanvasTexture(c)
  t.colorSpace = THREE.SRGBColorSpace
  return t
}

export function Gift({ particles }: { particles: number }) {
  const built = useMemo(() => {
    const pattern = filigree()
    const box = new THREE.MeshPhysicalMaterial({
      color: '#c8a6f0', roughness: 0.42, sheen: 1, sheenColor: new THREE.Color('#ffd6f2'), sheenRoughness: 0.35,
      emissive: new THREE.Color('#ffc46b'), emissiveMap: pattern, emissiveIntensity: 0.35, clearcoat: 0.25,
    })
    const ribbon = new THREE.MeshPhysicalMaterial({ color: '#f3c76f', metalness: 0.65, roughness: 0.26, sheen: 0.6, sheenColor: new THREE.Color('#fff1c4'), transparent: true })
    const boxGeo = new RoundedBoxGeometry(W, H, W, 4, 0.08)
    const lidGeo = new RoundedBoxGeometry(W + 0.16, 0.42, W + 0.16, 4, 0.08)
    lidGeo.translate(0, 0.21, (W + 0.16) / 2) // hinge along the back edge
    const bandA = new THREE.BoxGeometry(0.3, H + 0.02, W + 0.03)
    bandA.translate(0, H / 2, 0) // grows up from the box's base
    const bandB = new THREE.BoxGeometry(W + 0.03, H + 0.02, 0.3)
    bandB.translate(0, H / 2, 0)
    const lidBandA = new THREE.BoxGeometry(0.3, 0.44, W + 0.2)
    lidBandA.translate(0, 0.21, (W + 0.16) / 2)
    const lidBandB = new THREE.BoxGeometry(W + 0.2, 0.44, 0.3)
    lidBandB.translate(0, 0.21, (W + 0.16) / 2)
    const loop = new THREE.TorusGeometry(0.36, 0.09, 10, 32)
    loop.scale(1, 0.7, 0.45)
    const knot = new THREE.SphereGeometry(0.16, 16, 12)
    const tail = new THREE.BoxGeometry(0.22, 0.04, 0.7)
    // golden light: a glowing surface inside the box and a beam rising out of it
    const lightDisc = new THREE.PlaneGeometry(W - 0.1, W - 0.1)
    lightDisc.rotateX(-Math.PI / 2)
    const discMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(1.6, 1.15, 0.6), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })
    const beam = new THREE.CylinderGeometry(2.8, 0.9, 9, 40, 1, true)
    beam.translate(0, 4.5, 0)
    const beamMat = new THREE.ShaderMaterial({
      vertexShader: beamVertex, fragmentShader: beamFragment,
      uniforms: { uColor: { value: new THREE.Color(1.3, 0.95, 0.5) }, uAlpha: { value: 0 }, uTime: { value: 0 } },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    })
    const hit = new THREE.SphereGeometry(2.4, 12, 8)
    const hitMat = new THREE.MeshBasicMaterial({ visible: false })
    return { pattern, box, ribbon, boxGeo, lidGeo, bandA, bandB, lidBandA, lidBandB, loop, knot, tail, lightDisc, discMat, beam, beamMat, hit, hitMat }
  }, [])
  useEffect(() => () => {
    built.pattern.dispose()
    ;[built.box, built.ribbon, built.discMat, built.beamMat, built.hitMat].forEach((m) => m.dispose())
    ;[built.boxGeo, built.lidGeo, built.bandA, built.bandB, built.lidBandA, built.lidBandB, built.loop, built.knot, built.tail, built.lightDisc, built.beam, built.hit].forEach((g) => g.dispose())
  }, [built])

  // particles: from inside the (approached) box, around the camera, into a heart
  const data = useMemo(() => {
    const rnd = mulberry32(606)
    const n = particles
    const d = formationArrays(n)
    const box = PLACES.gift.clone().add(APPROACH)
    const cam = new THREE.Vector3(0, PLACES.giftHeart.y - 0.6, PLACES.giftHeart.z + 11.5)
    const h = PLACES.giftHeart
    const v = new THREE.Vector2()
    const palette = [new THREE.Color('#ffd27a'), new THREE.Color('#ffb0d4'), new THREE.Color('#d9bcff'), new THREE.Color('#fff2d6')]
    for (let i = 0; i < n; i++) {
      d.start.set([box.x + (rnd() - 0.5) * 1.4, box.y + 0.6 + rnd() * 0.4, box.z + (rnd() - 0.5) * 1.4], i * 3)
      // swirl around the viewer: some pass beside and above the camera
      const a = rnd() * Math.PI * 2
      const r = 2.5 + rnd() * 4
      d.ctrl.set([cam.x + Math.cos(a) * r, cam.y + Math.sin(a) * r * 0.7 + 1.5, cam.z - 2 + rnd() * 4], i * 3)
      heartPoint(rnd, 0.55, v)
      d.end.set([h.x + v.x * 2.7, h.y + v.y * 2.7, h.z + (rnd() - 0.5) * 0.4], i * 3)
      d.end2.set([h.x + v.x * 2.7, h.y + v.y * 2.7, h.z], i * 3)
      const c = palette[i % palette.length]
      d.color.set([c.r * 1.4, c.g * 1.4, c.b * 1.4], i * 3)
      d.delay[i] = rnd()
      d.size[i] = 0.5 + rnd() * 0.7
      d.seed[i] = rnd()
    }
    return d
  }, [particles])

  const group = useRef<THREE.Group>(null)
  const lid = useRef<THREE.Group>(null)
  const bands = useRef<THREE.Group>(null)
  const bow = useRef<THREE.Group>(null)
  const lidBands = useRef<THREE.Group>(null)
  const light = useRef<THREE.PointLight>(null)
  useFrame((state) => {
    const t = state.clock.elapsedTime
    const g = group.current
    if (g) {
      const a = fx.giftApproach
      g.position.set(PLACES.gift.x + APPROACH.x * a, PLACES.gift.y + APPROACH.y * a + Math.sin(t * 1.1) * 0.18 * fx.giftFloat, PLACES.gift.z + APPROACH.z * a)
      g.rotation.y = Math.sin(t * 0.4) * 0.25 * (1 - a) + 0.35 * (1 - a)
      g.rotation.z = Math.sin(t * 0.7) * 0.03
      const gone = fx.giftGone
      g.scale.setScalar(Math.max(0.001, 1 - gone))
      g.position.y -= gone * 1.2
      g.visible = gone < 0.995
    }
    // ribbon: the bow lifts away and fades first, then the bands slide off
    const rb = fx.ribbon
    if (bow.current) {
      const k = Math.min(1, rb * 2)
      bow.current.position.set(0, H + 0.48 + k * 1.6, 0)
      bow.current.rotation.set(0, k * 2.5, k * 0.6)
      bow.current.scale.setScalar(Math.max(0.0001, 1 - k))
    }
    if (bands.current) {
      const k = THREE.MathUtils.clamp((rb - 0.3) / 0.7, 0, 1)
      bands.current.scale.set(1, Math.max(0.0001, 1 - k), 1)
      bands.current.visible = k < 1
    }
    if (lidBands.current) lidBands.current.visible = rb < 0.95
    built.ribbon.opacity = 1 - THREE.MathUtils.clamp((rb - 0.75) / 0.25, 0, 1) * 0.6
    if (lid.current) {
      const k = fx.lid
      lid.current.rotation.x = -k * 1.95
      lid.current.position.y = H + k * 0.25
    }
    built.box.emissiveIntensity = 0.3 + 0.25 * Math.sin(t * 1.6) * 0.5 + fx.giftGlow * 0.6
    built.discMat.opacity = fx.giftGlow
    built.beamMat.uniforms.uAlpha.value = fx.giftGlow * 0.32
    built.beamMat.uniforms.uTime.value = t
    if (light.current) light.current.intensity = fx.giftGlow * 8 + 0.6
  })

  const onTap = (e: { stopPropagation: () => void }) => {
    if (celeb.get().prompt !== 'gift') return
    e.stopPropagation()
    openGift()
  }

  return (
    <>
      <group ref={group} position={PLACES.gift}>
        <mesh geometry={built.boxGeo} material={built.box} position={[0, H / 2, 0]} />
        <group ref={bands}>
          <mesh geometry={built.bandA} material={built.ribbon} />
          <mesh geometry={built.bandB} material={built.ribbon} />
        </group>
        <group ref={lid} position={[0, H, -(W + 0.16) / 2]}>
          <mesh geometry={built.lidGeo} material={built.box} />
          {/* the lid's ribbon goes when the bands do */}
          <group ref={lidBands}>
            <mesh geometry={built.lidBandA} material={built.ribbon} />
            <mesh geometry={built.lidBandB} material={built.ribbon} />
          </group>
        </group>
        <group ref={bow} position={[0, H + 0.48, 0]}>
          <mesh geometry={built.loop} material={built.ribbon} position={[-0.34, 0.12, 0]} rotation={[0, 0, 0.5]} />
          <mesh geometry={built.loop} material={built.ribbon} position={[0.34, 0.12, 0]} rotation={[0, 0, -0.5]} />
          <mesh geometry={built.knot} material={built.ribbon} />
          <mesh geometry={built.tail} material={built.ribbon} position={[-0.2, -0.1, 0.42]} rotation={[0.2, 0.35, -0.2]} />
          <mesh geometry={built.tail} material={built.ribbon} position={[0.2, -0.1, 0.42]} rotation={[0.2, -0.35, 0.2]} />
        </group>
        <mesh geometry={built.lightDisc} material={built.discMat} position={[0, H + 0.01, 0]} />
        <mesh geometry={built.beam} material={built.beamMat} position={[0, H, 0]} />
        <pointLight ref={light} position={[0, H + 1.2, 0.6]} color="#ffcf80" intensity={0.6} distance={16} decay={1.5} />
        <mesh geometry={built.hit} material={built.hitMat} position={[0, H / 2, 0]} onClick={onTap} />
      </group>
      <Formation data={data} read={() => ({ progress: fx.giftParticles, morph: 0, alpha: fx.giftParticlesAlpha })} scale={1} sizeMul={1} />
    </>
  )
}
