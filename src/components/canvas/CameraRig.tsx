import { useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { rig } from '../../lib/cinematics'
import { input, relaxDrag } from '../../lib/input'
import { settings } from '../../state/settingsStore'

const Y = new THREE.Vector3(0, 1, 0)

/** Widen the vertical FOV on portrait screens so compositions keep their horizontal breadth. */
export function responsiveFov(baseFov: number, aspect: number) {
  if (aspect >= 1) return baseFov
  const baseH = 2 * Math.atan(Math.tan(THREE.MathUtils.degToRad(baseFov) / 2) * 1.0)
  // Keep ~75% of the landscape horizontal coverage, capped to avoid fish-eye.
  const targetH = baseH * 0.75
  const v = 2 * Math.atan(Math.tan(targetH / 2) / aspect)
  return Math.min(THREE.MathUtils.radToDeg(v), 88)
}

/**
 * Applies the GSAP-driven cinematic rig to the camera every frame, layering in
 * restrained drag / device-orientation look and gentle procedural breathing.
 */
export function CameraRig() {
  const tmp = useMemo(() => ({ offset: new THREE.Vector3(), right: new THREE.Vector3() }), [])

  useFrame((state, rawDt) => {
    const dt = Math.min(rawDt, 0.1)
    const cam = state.camera as THREE.PerspectiveCamera
    const reduced = settings.get().reducedMotion
    relaxDrag(dt)

    const tx = THREE.MathUtils.clamp(input.dragX + input.orientX, -1, 1)
    const ty = THREE.MathUtils.clamp(input.dragY + input.orientY, -1, 1)
    const k = 1 - Math.exp(-dt * (reduced ? 2.5 : 4))
    input.lookX += (tx - input.lookX) * k
    input.lookY += (ty - input.lookY) * k

    // Orbit the camera around the rig target within restrained bounds.
    const yaw = -input.lookX * rig.maxYaw * rig.look
    const pitch = input.lookY * rig.maxPitch * rig.look
    tmp.offset.copy(rig.position).sub(rig.target)
    tmp.offset.applyAxisAngle(Y, yaw)
    tmp.right.crossVectors(tmp.offset, Y)
    if (tmp.right.lengthSq() > 1e-6) tmp.offset.applyAxisAngle(tmp.right.normalize(), pitch)
    cam.position.copy(rig.target).add(tmp.offset)

    if (rig.shake > 0 && !reduced) {
      const t = state.clock.elapsedTime
      const s = rig.shake * 0.04
      cam.position.x += (Math.sin(t * 13.1) + Math.sin(t * 7.3) * 0.5) * s
      cam.position.y += (Math.sin(t * 11.7 + 1.3) + Math.sin(t * 5.1) * 0.5) * s
    }
    // Slow breathing so the frame never feels static.
    const tb = state.clock.elapsedTime
    cam.position.y += Math.sin(tb * 0.4) * 0.04 * (reduced ? 0.3 : 1)

    cam.lookAt(rig.target)
    if (rig.roll) cam.rotateZ(rig.roll)

    const fov = responsiveFov(rig.fov, cam.aspect)
    if (Math.abs(cam.fov - fov) > 0.01) {
      cam.fov = fov
      cam.updateProjectionMatrix()
    }
  })
  return null
}
