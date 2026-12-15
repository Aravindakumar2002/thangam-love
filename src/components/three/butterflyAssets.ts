import * as THREE from 'three'
import { butterflyFragment, butterflyVertex } from '../../shaders/butterfly'

/**
 * The single geometry and single material shared by every butterfly in the experience.
 * Wings lie in the XZ plane; +Z is "forward" (matches Object3D.lookAt).
 */
let geometry: THREE.BufferGeometry | null = null
let material: THREE.ShaderMaterial | null = null

export function getButterflyGeometry() {
  if (geometry) return geometry
  // 8 segments across the span (split at the body so each wing hinges cleanly), 6 along the body.
  const g = new THREE.PlaneGeometry(2, 1.8, 8, 6)
  g.rotateX(-Math.PI / 2) // XY -> XZ; plane's +Y becomes -Z
  g.rotateY(Math.PI) // forewings toward +Z
  geometry = g
  return g
}

export function getButterflyMaterial() {
  if (material) return material
  material = new THREE.ShaderMaterial({
    vertexShader: butterflyVertex,
    fragmentShader: butterflyFragment,
    uniforms: { uTime: { value: 0 } },
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    fog: false,
  })
  return material
}

export function disposeButterflyAssets() {
  geometry?.dispose(); geometry = null
  material?.dispose(); material = null
}
