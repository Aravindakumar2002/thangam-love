import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { bakeSky } from '../../phase2/three/BakedSky'
import { bakedSkyFragment, bakedSkyVertex } from '../../phase2/three/shaders'
import { StarField } from '../../components/three/StarField'
import { atmosphere } from '../../lib/cinematics'
import { mulberry32 } from '../../components/three/materialUtils'
import { fx } from '../fx'

/**
 * Sky, stars, fog, lights and reflections for the celebration.
 *  - The Phase 1 nebula, baked once into cube maps (same technique as Phase 2), graded toward a
 *    midnight purple with lavender and pink.
 *  - A small PMREM environment (generated once) so gold and glaze have something to reflect.
 *  - One hemisphere light and one moonlight; no shadows.
 */
export function CelebSky({ size, stars }: { size: number; stars: number }) {
  const gl = useThree((s) => s.gl)
  const scene = useThree((s) => s.scene)
  const material = useMemo(() => new THREE.ShaderMaterial({
    vertexShader: bakedSkyVertex,
    fragmentShader: bakedSkyFragment,
    uniforms: {
      uDeep: { value: null as THREE.CubeTexture | null },
      uTwilight: { value: null as THREE.CubeTexture | null },
      uTint: { value: 0.45 },
      uIntensity: { value: 0 },
      uMul: { value: new THREE.Color(1, 0.92, 1.08) },
      uSunDir: { value: new THREE.Vector3(-0.45, 0.55, -0.7).normalize() },
      uSunColor: { value: new THREE.Color(1, 0.95, 1.05) },
      uSunSize: { value: 0.55 },
      uSun: { value: 0 },
    },
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  }), [])
  const geometry = useMemo(() => new THREE.SphereGeometry(500, 32, 16), [])
  useEffect(() => () => { material.dispose(); geometry.dispose() }, [material, geometry])
  // Bake inside the effect (not during render): a disposed render target can't be recovered, so
  // baking and disposing must be paired — this also survives React's development double-mount.
  const [baked, setBaked] = useState(false)
  useEffect(() => {
    const deep = bakeSky(gl, size, 0)
    const twilight = bakeSky(gl, size, 1)
    material.uniforms.uDeep.value = deep.texture
    material.uniforms.uTwilight.value = twilight.texture
    setBaked(true)
    return () => { deep.dispose(); twilight.dispose(); material.uniforms.uDeep.value = null; material.uniforms.uTwilight.value = null }
  }, [gl, size, material])

  // reflections for gold, glaze and the gift
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl)
    const room = new RoomEnvironment()
    const env = pmrem.fromScene(room, 0.04).texture
    scene.environment = env
    scene.environmentIntensity = 0.16
    room.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); (m.material as THREE.Material).dispose() } })
    pmrem.dispose()
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])

  // fog
  useEffect(() => {
    scene.fog = new THREE.FogExp2('#150828', 0.0065)
    return () => { scene.fog = null }
  }, [scene])

  const mesh = useRef<THREE.Mesh>(null)
  const hemi = useRef<THREE.HemisphereLight>(null)
  const moon = useRef<THREE.DirectionalLight>(null)
  // night → sunrise targets (Phase 4)
  const dawnK = useMemo(() => ({
    moonDir: new THREE.Vector3(-0.45, 0.55, -0.7).normalize(),
    sunDir: new THREE.Vector3(0.62, 0.06, -1).normalize(), // = Phase 4's SUN_DIR
    moonCol: new THREE.Color(1, 0.95, 1.05),
    sunCol: new THREE.Color(1.4, 0.92, 0.6),
    fogNight: new THREE.Color('#150828'),
    fogDawn: new THREE.Color('#5a3466'),
    skyNight: new THREE.Color('#b49cff'),
    skyDawn: new THREE.Color('#ffc3cf'),
    groundNight: new THREE.Color('#2b1342'),
    groundDawn: new THREE.Color('#6a3a6e'),
    keyNight: new THREE.Color('#d9c9ff'),
    keyDawn: new THREE.Color('#ffc890'),
    keyNightPos: new THREE.Vector3(-40, 70, 50),
    keyDawnPos: new THREE.Vector3(18, 26, -140),
  }), [])
  useFrame((state) => {
    mesh.current?.position.copy(state.camera.position)
    const u = material.uniforms
    u.uIntensity.value = 0.3 + 0.7 * fx.reveal
    // warmer and brighter as the celebration goes on; pinker in the finale
    const warm = fx.light * 0.25 + fx.warm * 0.3
    ;(u.uMul.value as THREE.Color).setRGB(1 + warm * 0.25 + fx.rise * 0.1, 0.92 + warm * 0.1, 1.08 + fx.rise * 0.12)
    u.uTint.value = 0.45 + fx.rise * 0.25
    u.uSun.value = 0.55 * fx.reveal // a soft moon
    // Phase 4: the night gives way to a golden, rose and lavender sunrise
    const k = fx.dawn
    if (k > 0) {
      const mul = u.uMul.value as THREE.Color
      mul.setRGB(mul.r + k * 0.2, mul.g + k * 0.04, mul.b - k * 0.04)
      u.uTint.value = THREE.MathUtils.lerp(u.uTint.value, 0.85, k)
      ;(u.uSunDir.value as THREE.Vector3).copy(dawnK.moonDir).lerp(dawnK.sunDir, Math.min(1, k * 1.6)).normalize()
      ;(u.uSunColor.value as THREE.Color).copy(dawnK.moonCol).lerp(dawnK.sunCol, k)
      u.uSunSize.value = 0.55 + k * 0.45
      u.uSun.value = THREE.MathUtils.lerp(0.55 * fx.reveal, 0.42, k)
    } else {
      ;(u.uSunDir.value as THREE.Vector3).copy(dawnK.moonDir)
      ;(u.uSunColor.value as THREE.Color).copy(dawnK.moonCol)
      u.uSunSize.value = 0.55
    }
    atmosphere.starReveal = fx.reveal * (1 - k * 0.75)
    atmosphere.starBrightness = 0.9 + fx.constellation * 0.4
    atmosphere.glow = 1
    atmosphere.fogDensity = 0.006
    if (hemi.current) {
      hemi.current.intensity = 0.32 + fx.light * 0.12 + fx.bright * 0.18 + fx.warm * 0.1 + fx.lit * 0.04 + k * 0.3
      hemi.current.color.copy(dawnK.skyNight).lerp(dawnK.skyDawn, k)
      hemi.current.groundColor.copy(dawnK.groundNight).lerp(dawnK.groundDawn, k)
    }
    if (moon.current) {
      moon.current.intensity = 0.55 + fx.light * 0.1 + k * 0.55
      moon.current.color.copy(dawnK.keyNight).lerp(dawnK.keyDawn, k)
      moon.current.position.copy(dawnK.keyNightPos).lerp(dawnK.keyDawnPos, k)
    }
    const fog = state.scene.fog as THREE.FogExp2 | null
    if (fog) {
      // the air clears at dawn, so the far horizon (and Phase 4's island) can be seen
      fog.density = 0.0065 * (1 - fx.rise * 0.45) * (1 - k * 0.72)
      fog.color.copy(dawnK.fogNight).lerp(dawnK.fogDawn, k)
    }
  })

  return (
    <>
      <mesh ref={mesh} geometry={geometry} material={material} renderOrder={-10} frustumCulled={false} visible={baked} />
      <StarField count={stars} />
      <hemisphereLight ref={hemi} args={['#b49cff', '#2b1342', 0.32]} />
      <directionalLight ref={moon} position={[-40, 70, 50]} color="#d9c9ff" intensity={0.9} />
    </>
  )
}

const box = new THREE.Vector3(14, 10, 14)

/** Rose petals falling softly around the camera (during the letter), in one InstancedMesh. */
export function Petals({ count }: { count: number }) {
  const { mesh, geometry, material } = useMemo(() => {
    const g = new THREE.PlaneGeometry(0.22, 0.28, 3, 3)
    const p = g.getAttribute('position') as THREE.BufferAttribute
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i)
      const y = p.getY(i)
      p.setZ(i, (x * x) * 2.2 - (y * y) * 0.6) // cupped petal
      p.setX(i, x * (1 - Math.max(0, -y) * 1.6))
    }
    g.computeVertexNormals()
    const m = new THREE.MeshStandardMaterial({ color: '#ff8fb6', roughness: 0.55, emissive: '#ff5f9a', emissiveIntensity: 0.35, side: THREE.DoubleSide, transparent: true })
    const im = new THREE.InstancedMesh(g, m, count)
    im.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    im.frustumCulled = false
    const c = new THREE.Color()
    const rnd = mulberry32(55)
    for (let i = 0; i < count; i++) im.setColorAt(i, c.setHSL(0.93 + rnd() * 0.06, 0.75, 0.7 + rnd() * 0.15))
    return { mesh: im, geometry: g, material: m }
  }, [count])
  useEffect(() => () => { mesh.dispose(); geometry.dispose(); material.dispose() }, [mesh, geometry, material])
  const seeds = useMemo(() => {
    const rnd = mulberry32(66)
    return Array.from({ length: count }, () => ({ x: rnd(), y: rnd(), z: rnd(), s: 0.5 + rnd(), r: rnd() * 10, k: 0.6 + rnd() * 0.8 }))
  }, [count])
  const d = useMemo(() => new THREE.Object3D(), [])

  useFrame((state) => {
    const t = state.clock.elapsedTime
    const vis = fx.petals
    mesh.visible = vis > 0.01
    if (!mesh.visible) return
    material.opacity = Math.min(1, vis * 1.2)
    const cp = state.camera.position
    for (let i = 0; i < count; i++) {
      const s = seeds[i]
      // wrap each petal in a box that travels with the camera, so they always fall around her
      const fall = (s.y * box.y - t * 0.55 * s.k) % box.y
      const y = cp.y + box.y * 0.5 - ((fall + box.y) % box.y)
      const x = cp.x + (s.x - 0.5) * box.x + Math.sin(t * 0.6 * s.k + s.r) * 0.8
      const z = cp.z - 2 - s.z * box.z + Math.cos(t * 0.5 * s.k + s.r) * 0.6
      d.position.set(x, y, z)
      d.rotation.set(t * 0.8 * s.k + s.r, t * 0.6 + s.r * 2, t * 0.4 * s.k)
      d.scale.setScalar(s.s * vis)
      d.updateMatrix()
      mesh.setMatrixAt(i, d.matrix)
    }
    mesh.instanceMatrix.needsUpdate = true
  })
  return <primitive object={mesh} />
}
