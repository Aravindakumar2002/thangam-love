import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { atmosphere } from '../../lib/cinematics'
import * as THREE from 'three'
import { petalFragment, petalVertex } from '../../shaders/environment'
import { getGlowTexture } from '../../lib/textures'
import { mulberry32 } from './materialUtils'

export interface FlowerSpec {
  pos: THREE.Vector3
  height: number
  size: number
  seed: number
}

const PETALS = 8

// Shared across all flowers.
let petalGeo: THREE.BufferGeometry | null = null
function getPetalGeometry() {
  if (petalGeo) return petalGeo
  const g = new THREE.PlaneGeometry(0.7, 1.5, 4, 10)
  g.translate(0, 0.75, 0)
  const p = g.getAttribute('position') as THREE.BufferAttribute
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i) / 1.5
    const x = p.getX(i)
    p.setZ(i, y * y * 0.55 - Math.abs(x) * 0.25) // cupped, curling outward at the tip
  }
  g.computeVertexNormals()
  petalGeo = g
  return g
}

/**
 * Giant glowing flowers. All petals of all flowers are one InstancedMesh (one draw call);
 * stems share one material.
 */
export function GlowFlowers({ flowers }: { flowers: FlowerSpec[] }) {
  const { petals, petalMat, stems, stemMat, cores, coreMat } = useMemo(() => {
    const pm = new THREE.ShaderMaterial({
      vertexShader: petalVertex,
      fragmentShader: petalFragment,
      uniforms: { uTime: { value: 0 }, uGlow: { value: 1.2 } },
      side: THREE.DoubleSide,
      transparent: true,
      depthWrite: false,
    })
    const mesh = new THREE.InstancedMesh(getPetalGeometry(), pm, Math.max(1, flowers.length * PETALS))
    const sm = new THREE.MeshStandardMaterial({ color: '#4b3a8c', emissive: '#2a1660', roughness: 0.6 })
    const cm = new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(3, 2.2, 1.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })
    const dummy = new THREE.Object3D()
    const stemMeshes: THREE.Mesh[] = []
    const coreSprites: THREE.Sprite[] = []
    flowers.forEach((f, fi) => {
      const rnd = mulberry32(f.seed)
      const lean = new THREE.Vector3((rnd() - 0.5) * 0.8, 0, (rnd() - 0.5) * 0.8)
      const top = f.pos.clone().add(new THREE.Vector3(lean.x * f.height * 0.4, f.height, lean.z * f.height * 0.4))
      const curve = new THREE.QuadraticBezierCurve3(f.pos, f.pos.clone().add(new THREE.Vector3(lean.x * f.height * 0.6, f.height * 0.55, lean.z * f.height * 0.6)), top)
      const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 10, 0.06 * f.size, 5), sm)
      stemMeshes.push(stem)
      const core = new THREE.Sprite(cm)
      core.position.copy(top).add(new THREE.Vector3(0, 0.15 * f.size, 0))
      core.scale.setScalar(1.6 * f.size)
      coreSprites.push(core)
      for (let p = 0; p < PETALS; p++) {
        dummy.position.copy(top)
        dummy.rotation.set(0, (p / PETALS) * Math.PI * 2 + rnd() * 0.2, 0)
        dummy.rotateX(-0.95 + rnd() * 0.2)
        dummy.scale.setScalar(f.size * (0.9 + rnd() * 0.2))
        dummy.updateMatrix()
        mesh.setMatrixAt(fi * PETALS + p, dummy.matrix)
      }
    })
    mesh.count = flowers.length * PETALS
    mesh.frustumCulled = false
    return { petals: mesh, petalMat: pm, stems: stemMeshes, stemMat: sm, cores: coreSprites, coreMat: cm }
  }, [flowers])

  useEffect(() => () => {
    petalMat.dispose(); petals.dispose(); stemMat.dispose(); coreMat.dispose()
    stems.forEach((s) => s.geometry.dispose())
  }, [petals, petalMat, stems, stemMat, coreMat])

  useFrame((state) => {
    petalMat.uniforms.uTime.value = state.clock.elapsedTime
    // The flowers soften as night falls for the encounter (atmosphere.glow).
    petalMat.uniforms.uGlow.value = 1.2 * atmosphere.glow
    const pulse = 1 + Math.sin(state.clock.elapsedTime * 1.4) * 0.08
    cores.forEach((c, i) => c.scale.setScalar(flowers[i].size * 1.6 * pulse * (0.4 + 0.6 * atmosphere.glow)))
  })

  if (!flowers.length) return null
  return (
    <group>
      <primitive object={petals} />
      {stems.map((s, i) => <primitive key={`s${i}`} object={s} />)}
      {cores.map((c, i) => <primitive key={`c${i}`} object={c} />)}
    </group>
  )
}
