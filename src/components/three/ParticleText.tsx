import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { textFragment, textVertex } from '../../shaders/points'
import { additive, mulberry32 } from './materialUtils'

export const TEXT_FONT = '"Cormorant Garamond", "Cormorant", Georgia, "Times New Roman", serif'

/** Sample glyph pixels from a 2D canvas and turn them into luminous 3D particles. */
function sampleText(text: string, maxPoints: number) {
  const fontSize = 200
  const spacing = fontSize * 0.16
  const c = document.createElement('canvas')
  const g = c.getContext('2d', { willReadFrequently: true })!
  g.font = `400 ${fontSize}px ${TEXT_FONT}`
  const widths = [...text].map((ch) => g.measureText(ch).width)
  const total = widths.reduce((a, b) => a + b, 0) + spacing * (text.length - 1)
  c.width = Math.ceil(total + 40)
  c.height = Math.ceil(fontSize * 1.3)
  g.font = `400 ${fontSize}px ${TEXT_FONT}`
  g.fillStyle = '#fff'
  g.textBaseline = 'middle'
  let x = 20
  ;[...text].forEach((ch, i) => { g.fillText(ch, x, c.height / 2); x += widths[i] + spacing })

  const data = g.getImageData(0, 0, c.width, c.height).data
  const candidates: number[] = []
  const step = 2
  for (let y = 0; y < c.height; y += step) {
    for (let xx = 0; xx < c.width; xx += step) {
      if (data[(y * c.width + xx) * 4 + 3] > 140) candidates.push(xx, y)
    }
  }
  const n = Math.min(maxPoints, candidates.length / 2)
  const rnd = mulberry32(5)
  const picked = new Float32Array(n * 2)
  const stride = candidates.length / 2 / n
  for (let i = 0; i < n; i++) {
    const k = Math.min(candidates.length / 2 - 1, Math.floor(i * stride + rnd() * stride))
    picked[i * 2] = candidates[k * 2]
    picked[i * 2 + 1] = candidates[k * 2 + 1]
  }
  return { points: picked, width: c.width, height: c.height, count: n }
}

/** Mutable progress so a GSAP timeline can drive the formation. */
export const textState = { progress: 0 }

/**
 * "HARSU" formed by thousands of glowing particles that swirl in from the light and settle
 * into elegant serif letterforms. Auto-scales to fit portrait screens.
 */
export function ParticleText({ text, position, from, maxPoints, worldWidth = 6.4, cssVar }: { text: string; position: THREE.Vector3; from: THREE.Vector3; maxPoints: number; worldWidth?: number; /** CSS custom property receiving the glyphs' bottom edge in px, so HTML can sit beneath them. */ cssVar?: string }) {
  const gl = useThree((s) => s.gl)
  const group = useRef<THREE.Group>(null)
  const layout = useMemo(() => ({ v: new THREE.Vector3(), last: -1 }), [])

  const { geometry, material, glyphHalf } = useMemo(() => {
    const s = sampleText(text, maxPoints)
    const scale = worldWidth / s.width
    const pos = new Float32Array(s.count * 3)
    const start = new Float32Array(s.count * 3)
    const rand = new Float32Array(s.count * 3)
    const rnd = mulberry32(17)
    const local = from.clone().sub(position)
    for (let i = 0; i < s.count; i++) {
      const px = (s.points[i * 2] - s.width / 2) * scale
      const py = -(s.points[i * 2 + 1] - s.height / 2) * scale
      pos.set([px, py, (rnd() - 0.5) * 0.08], i * 3)
      // Start inside a swirling cloud around the light below.
      const a = rnd() * Math.PI * 2
      const r = 0.3 + rnd() * 1.6
      start.set([local.x + Math.cos(a) * r, local.y + (rnd() - 0.5) * 1.2, local.z + Math.sin(a) * r], i * 3)
      rand.set([(px / worldWidth + 0.5) * 0.7 + rnd() * 0.3, rnd(), rnd()], i * 3)
    }
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3))
    g.setAttribute('aStart', new THREE.BufferAttribute(start, 3))
    g.setAttribute('aRand', new THREE.BufferAttribute(rand, 3))
    const m = new THREE.ShaderMaterial({
      vertexShader: textVertex,
      fragmentShader: textFragment,
      uniforms: { uTime: { value: 0 }, uProgress: { value: 0 }, uPixelRatio: { value: 1 }, uScale: { value: 1 } },
      ...additive,
      fog: false,
    })
    return { geometry: g, material: m, glyphHalf: s.height * scale * 0.3 }
  }, [text, maxPoints, worldWidth, position, from])
  useEffect(() => () => { geometry.dispose(); material.dispose() }, [geometry, material])

  useFrame((state) => {
    const cam = state.camera as THREE.PerspectiveCamera
    material.uniforms.uTime.value = state.clock.elapsedTime
    material.uniforms.uProgress.value = textState.progress
    material.uniforms.uPixelRatio.value = gl.getPixelRatio()
    if (group.current) {
      // Fit the word to ~82% of the visible width at its distance.
      const dist = cam.position.distanceTo(position)
      const visH = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov) / 2) * dist
      const visW = visH * cam.aspect
      const s = Math.min(1, (visW * 0.82) / worldWidth)
      group.current.scale.setScalar(s)
      material.uniforms.uScale.value = Math.max(s, 0.55)
      group.current.quaternion.copy(cam.quaternion) // always face the viewer
      if (cssVar) {
        layout.v.set(0, -glyphHalf * s, 0).applyQuaternion(cam.quaternion).add(position).project(cam)
        const px = Math.round((-layout.v.y * 0.5 + 0.5) * state.size.height)
        if (Math.abs(px - layout.last) > 1) {
          layout.last = px
          document.documentElement.style.setProperty(cssVar, px + 'px')
        }
      }
    }
  })

  return (
    <group ref={group} position={position}>
      <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
    </group>
  )
}
