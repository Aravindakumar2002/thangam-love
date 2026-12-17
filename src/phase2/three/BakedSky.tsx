import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { skyFragment, skyVertex } from '../../shaders/sky'
import { bakedSkyFragment, bakedSkyVertex } from './shaders'
import { envNow } from '../journey'
import { scene2 } from '../director'

/**
 * Renders the Phase 1 procedural nebula ONCE per sky variant into a cube map, then shows it
 * with a two-texture-lookup shader. Zone colour grading and the sun / moon are applied live.
 * The nebula's own animation was imperceptibly slow (0.004 / s), so nothing visible is lost.
 */
export function bakeSky(gl: THREE.WebGLRenderer, size: number, tint: number) {
  const rt = new THREE.WebGLCubeRenderTarget(size, {
    type: THREE.UnsignedByteType,
    colorSpace: THREE.SRGBColorSpace, // 8-bit sRGB storage keeps dark gradients free of banding
    generateMipmaps: false,
    minFilter: THREE.LinearFilter,
    magFilter: THREE.LinearFilter,
    depthBuffer: false,
  })
  const scene = new THREE.Scene()
  const mat = new THREE.ShaderMaterial({
    vertexShader: skyVertex,
    fragmentShader: skyFragment(5),
    uniforms: { uTime: { value: 0 }, uIntensity: { value: 1 }, uTint: { value: tint } },
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: false,
  })
  const geo = new THREE.SphereGeometry(500, 32, 16)
  scene.add(new THREE.Mesh(geo, mat))
  const cubeCam = new THREE.CubeCamera(1, 1000, rt)
  cubeCam.update(gl, scene)
  geo.dispose()
  mat.dispose()
  return rt
}

export function BakedSky({ size }: { size: number }) {
  const gl = useThree((s) => s.gl)
  const targets = useMemo(() => ({ deep: bakeSky(gl, size, 0), twilight: bakeSky(gl, size, 1) }), [gl, size])
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: bakedSkyVertex,
    fragmentShader: bakedSkyFragment,
    uniforms: {
      uDeep: { value: targets.deep.texture },
      uTwilight: { value: targets.twilight.texture },
      uTint: { value: 0 },
      uIntensity: { value: 0 },
      uMul: { value: new THREE.Color(1, 1, 1) },
      uSunDir: { value: new THREE.Vector3(0, 1, 0) },
      uSunColor: { value: new THREE.Color(1, 1, 1) },
      uSunSize: { value: 1 },
      uSun: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  }), [targets])
  const geometry = useMemo(() => new THREE.SphereGeometry(500, 32, 16), [])
  useEffect(() => () => {
    material.dispose(); geometry.dispose()
    targets.deep.dispose(); targets.twilight.dispose()
  }, [material, geometry, targets])

  const mesh = useRef<THREE.Mesh>(null)
  useFrame((state) => {
    mesh.current?.position.copy(state.camera.position)
    const u = material.uniforms
    u.uTint.value = envNow.tint
    u.uIntensity.value = 0.25 + 0.75 * scene2.reveal
    ;(u.uMul.value as THREE.Color).copy(envNow.skyMul)
    ;(u.uSunDir.value as THREE.Vector3).copy(envNow.sunDir)
    ;(u.uSunColor.value as THREE.Color).copy(envNow.sunColor)
    u.uSunSize.value = envNow.sunSize
    u.uSun.value = envNow.sun * scene2.reveal
  })
  return <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} />
}
