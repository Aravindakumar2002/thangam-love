import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { additive } from './materialUtils'
import { warmup } from '../../lib/warmup'
import { noiseGLSL, outputGLSL, toLinearGLSL } from '../../shaders/common'

/** Driven by the ENTER timeline: 0 = closed, 1 = fully open. */
export const portalState = { open: 0 }

const portalVertex = /* glsl */ `
varying vec2 vUv;
void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`
const portalFragment = /* glsl */ `
uniform float uTime;
uniform float uOpen;
varying vec2 vUv;
${noiseGLSL}
${toLinearGLSL}
void main(){
  vec2 p = vUv * 2.0 - 1.0;
  float r = length(p);
  float a = atan(p.y, p.x);
  // Spiral arms rotating inward, sampled through noise for a living, liquid look.
  float spiral = sin(a * 5.0 + log(r + 0.02) * 9.0 - uTime * 3.0);
  float n = vnoise(vec3(cos(a) * r * 4.0, sin(a) * r * 4.0, uTime * 0.6 - r * 2.0));
  float arms = smoothstep(0.2, 1.0, spiral * 0.5 + 0.5 + n * 0.4);
  float rim = smoothstep(0.82, 0.95, r) * (1.0 - smoothstep(0.95, 1.0, r));
  float body = (1.0 - smoothstep(0.75, 0.98, r));
  float core = exp(-r * r * 9.0);
  vec3 violet = vec3(0.55, 0.3, 1.0);
  vec3 pink = vec3(1.0, 0.5, 0.85);
  vec3 gold = vec3(1.0, 0.85, 0.6);
  vec3 col = mix(violet, pink, arms) * body * (0.35 + arms * 0.9) + gold * rim * 2.0 + vec3(1.0, 0.95, 1.0) * core * 2.5;
  float alpha = (body * (0.25 + arms * 0.6) + rim + core) * uOpen;
  if (alpha < 0.004) discard;
  gl_FragColor = vec4(toLinear(col) * alpha, alpha);
  ${outputGLSL}
}
`

/** The final portal that opens around the light and swallows the camera on ENTER YOUR WORLD. */
export function MagicPortal({ position }: { position: THREE.Vector3 }) {
  const group = useRef<THREE.Group>(null)
  const ringA = useRef<THREE.Mesh>(null)
  const ringB = useRef<THREE.Mesh>(null)
  const res = useMemo(() => ({
    disc: new THREE.PlaneGeometry(2, 2),
    discMat: new THREE.ShaderMaterial({ vertexShader: portalVertex, fragmentShader: portalFragment, uniforms: { uTime: { value: 0 }, uOpen: { value: 0 } }, ...additive, side: THREE.DoubleSide, fog: false }),
    ring: new THREE.TorusGeometry(1.08, 0.018, 6, 128),
    ringMat: new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 1.9, 1.2), transparent: true, depthWrite: false }),
  }), [])
  useEffect(() => {
    portalState.open = 0
    return () => { res.disc.dispose(); res.discMat.dispose(); res.ring.dispose(); res.ringMat.dispose() }
  }, [res])

  useFrame((state) => {
    const g = group.current
    if (!g) return
    const o = portalState.open
    g.visible = o > 0.001 || warmup.on
    if (!g.visible) return
    const t = state.clock.elapsedTime
    res.discMat.uniforms.uTime.value = t
    res.discMat.uniforms.uOpen.value = Math.min(1, o * 1.6)
    res.ringMat.opacity = Math.min(1, o * 2)
    g.quaternion.copy(state.camera.quaternion)
    g.scale.setScalar(o > 0.001 ? 0.2 + o * 3.4 : 1e-4)
    if (ringA.current) ringA.current.rotation.set(Math.sin(t * 0.7) * 0.25, Math.cos(t * 0.5) * 0.25, t * 0.6)
    if (ringB.current) ringB.current.rotation.set(Math.cos(t * 0.6) * 0.3, Math.sin(t * 0.8) * 0.3, -t * 0.45)
  })

  return (
    <group ref={group} position={position} visible={false}>
      <mesh geometry={res.disc} material={res.discMat} renderOrder={6} />
      <mesh ref={ringA} geometry={res.ring} material={res.ringMat} renderOrder={7} />
      <mesh ref={ringB} geometry={res.ring} material={res.ringMat} scale={1.12} renderOrder={7} />
    </group>
  )
}
