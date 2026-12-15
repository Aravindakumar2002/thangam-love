import { useEffect, useMemo } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { additive, mulberry32 } from '../materialUtils'
import { burstFragment, burstVertex } from './encounterShaders'
import { sampleWing } from './CinematicButterfly'

/**
 * The wing explosion: thousands of points in a single draw call.
 * Seeds are written once when the burst fires (from points on the actual wing surfaces);
 * afterwards everything moves on the GPU from one time uniform. Nothing is allocated per frame.
 */
const PALETTE = ['#ff8fd0', '#ffb3e1', '#b38bff', '#d8c8ff', '#ffd59a', '#ffffff', '#c58cff']
const WEIGHTS = [0.22, 0.14, 0.2, 0.18, 0.1, 0.1, 0.06]

interface BurstFrame { center: THREE.Vector3; axisX: THREE.Vector3; axisY: THREE.Vector3; axisN: THREE.Vector3 }

const ctl = { start: -1, pending: null as BurstFrame | null }

/** Fire the burst. The frame describes the butterfly's landed plane (halo orientation). */
export function startWingBurst(frame: BurstFrame) {
  ctl.pending = frame
}
export function resetWingBurst() {
  ctl.start = -1
  ctl.pending = null
}

export function ButterflyParticles({ count }: { count: number }) {
  const size = useThree((s) => s.size)
  const gl = useThree((s) => s.gl)

  const { geometry, material } = useMemo(() => {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aVel', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(count * 4), 4))
    g.setAttribute('aColor', new THREE.BufferAttribute(new Float32Array(count * 3), 3))
    g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e4)
    const m = new THREE.ShaderMaterial({
      vertexShader: burstVertex,
      fragmentShader: burstFragment,
      uniforms: {
        uT: { value: -1 },
        uPixelRatio: { value: 1 },
        uScale: { value: 10 },
        uCenter: { value: new THREE.Vector3() },
        uAxisX: { value: new THREE.Vector3(1, 0, 0) },
        uAxisY: { value: new THREE.Vector3(0, 1, 0) },
        uAxisN: { value: new THREE.Vector3(0, 0, 1) },
      },
      ...additive,
      fog: false,
    })
    return { geometry: g, material: m }
  }, [count])

  useEffect(() => () => { geometry.dispose(); material.dispose(); resetWingBurst() }, [geometry, material])

  useFrame((state) => {
    const u = material.uniforms
    u.uPixelRatio.value = gl.getPixelRatio()
    u.uScale.value = size.height * 0.012
    if (ctl.pending) {
      seed(geometry, count, ctl.pending)
      u.uCenter.value.copy(ctl.pending.center)
      u.uAxisX.value.copy(ctl.pending.axisX)
      u.uAxisY.value.copy(ctl.pending.axisY)
      u.uAxisN.value.copy(ctl.pending.axisN)
      ctl.start = state.clock.elapsedTime
      ctl.pending = null
    }
    u.uT.value = ctl.start < 0 ? -1 : state.clock.elapsedTime - ctl.start
  })

  return <points geometry={geometry} material={material} frustumCulled={false} renderOrder={5} />
}

const tmp = new THREE.Vector3()
const out = new THREE.Vector3()
const col = new THREE.Color()

function pickColor(r: number) {
  let acc = 0
  for (let i = 0; i < WEIGHTS.length; i++) { acc += WEIGHTS[i]; if (r <= acc) return PALETTE[i] }
  return PALETTE[0]
}

/** Runs once per burst (not per frame). */
function seed(g: THREE.BufferGeometry, count: number, f: BurstFrame) {
  const rnd = mulberry32(20261215)
  const pos = g.getAttribute('position') as THREE.BufferAttribute
  const vel = g.getAttribute('aVel') as THREE.BufferAttribute
  const sd = g.getAttribute('aSeed') as THREE.BufferAttribute
  const cl = g.getAttribute('aColor') as THREE.BufferAttribute
  for (let i = 0; i < count; i++) {
    sampleWing(tmp, rnd(), rnd())
    pos.setXYZ(i, tmp.x, tmp.y, tmp.z)
    const halo = rnd() < 0.3
    if (halo) {
      // Orbit in the butterfly's own plane, so the halo frames it for the viewer.
      out.subVectors(tmp, f.center)
      const ang = Math.atan2(out.dot(f.axisY), out.dot(f.axisX))
      vel.setXYZ(i, ang, (rnd() < 0.5 ? -1 : 1) * (0.12 + rnd() * 0.3), 0.72 + rnd() * 0.5)
      sd.setXYZ(i, 0.5 + rnd() * 1.3, 40 + rnd() * 30, 0.2 + rnd() * 2.2)
      sd.setW(i, 1)
    } else {
      // Outward along the wing, lifted toward the viewer; the fastest stream past the camera.
      out.subVectors(tmp, f.center).normalize().multiplyScalar(0.9)
      out.addScaledVector(f.axisN, 0.15 + rnd() * 1.4)
      out.addScaledVector(f.axisY, (rnd() - 0.3) * 0.6)
      out.x += (rnd() - 0.5) * 0.6
      out.y += (rnd() - 0.5) * 0.6
      out.z += (rnd() - 0.5) * 0.6
      out.normalize().multiplyScalar(0.35 + Math.pow(rnd(), 1.6) * 2.1)
      vel.setXYZ(i, out.x, out.y, out.z)
      sd.setXYZ(i, 0.5 + Math.pow(rnd(), 2) * 2.6, 2.6 + rnd() * 4.2, Math.pow(rnd(), 1.7) * 1.5)
      sd.setW(i, 0)
    }
    col.set(pickColor(rnd()))
    cl.setXYZ(i, col.r, col.g, col.b)
  }
  pos.needsUpdate = vel.needsUpdate = sd.needsUpdate = cl.needsUpdate = true
}
