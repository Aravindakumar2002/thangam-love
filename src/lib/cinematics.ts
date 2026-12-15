import * as THREE from 'three'

/**
 * Mutable cinematic state. GSAP timelines tween these plain objects;
 * the frame loop reads them. No React state is touched per frame.
 */
export const rig = {
  position: new THREE.Vector3(0, 0, 12),
  target: new THREE.Vector3(0, 0, 0),
  /** Base vertical FOV for landscape; portrait is widened automatically. */
  fov: 55,
  roll: 0,
  /** Small procedural camera breathing (0 = none). Disabled in reduced motion. */
  shake: 0,
  /** How much drag / device orientation can move the camera (0..1). */
  look: 0,
  /** Max look angles in radians at look = 1. */
  maxYaw: 0.35,
  maxPitch: 0.18,
  /** Which scene last framed the camera (cleared when the canvas is rebuilt). */
  framedBy: null as string | null,
}

/** Global atmosphere, tweened per scene. */
export const atmosphere = {
  fogColor: new THREE.Color('#05020c'),
  fogDensity: 0.012,
  starBrightness: 0,
  starReveal: 0,
  nebula: 0,
  nebulaTint: 0, // 0 = deep space, 1 = dreamy twilight
  dust: 0.6,
  /** How brightly the world's own glowing things (flowers) shine; dims at night. */
  glow: 1,
}

export function resetCinematics() {
  rig.position.set(0, 0, 12)
  rig.target.set(0, 0, 0)
  rig.fov = 55
  rig.roll = 0
  rig.shake = 0
  rig.look = 0
  rig.framedBy = null
  atmosphere.fogColor.set('#05020c')
  atmosphere.fogDensity = 0.012
  atmosphere.starBrightness = 0
  atmosphere.starReveal = 0
  atmosphere.nebula = 0
  atmosphere.nebulaTint = 0
  atmosphere.dust = 0.6
  atmosphere.glow = 1
}


/** Project a world point to CSS pixels relative to the canvas. */
const tmp = new THREE.Vector3()
export function toScreen(p: THREE.Vector3, camera: THREE.Camera, width: number, height: number) {
  tmp.copy(p).project(camera)
  return { x: (tmp.x * 0.5 + 0.5) * width, y: (-tmp.y * 0.5 + 0.5) * height, behind: tmp.z > 1 }
}
