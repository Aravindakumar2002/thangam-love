import { useEffect, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { getGlowTexture } from '../../lib/textures'
import { mulberry32 } from './materialUtils'

export interface CrystalCluster {
  pos: [number, number, number]
  size: number
}

const PER_CLUSTER = 7

/** Free-floating crystal formations: one InstancedMesh for every shard, slowly turning and bobbing. */
export function CrystalFormations({ clusters }: { clusters: CrystalCluster[] }) {
  const { mesh, shards, glow, centers } = useMemo(() => {
    const geo = new THREE.OctahedronGeometry(0.5, 0)
    geo.scale(0.45, 1.6, 0.45)
    const mat = new THREE.MeshStandardMaterial({ color: '#f4d2ff', emissive: '#b45cff', emissiveIntensity: 1.3, roughness: 0.15, metalness: 0.1, flatShading: true, transparent: true, opacity: 0.92 })
    const m = new THREE.InstancedMesh(geo, mat, clusters.length * PER_CLUSTER)
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage)
    m.frustumCulled = false
    const rnd = mulberry32(77)
    const s = clusters.flatMap((c, ci) =>
      Array.from({ length: PER_CLUSTER }, (_, k) => ({
        ci,
        off: new THREE.Vector3((rnd() - 0.5) * 1.2, (rnd() - 0.5) * 0.8, (rnd() - 0.5) * 1.2).multiplyScalar(c.size),
        tilt: new THREE.Euler((rnd() - 0.5) * 1.1, rnd() * 6.28, (rnd() - 0.5) * 1.1),
        scale: c.size * (k === 0 ? 1.6 : 0.6 + rnd() * 0.7),
      })),
    )
    const g = new THREE.SpriteMaterial({ map: getGlowTexture(), color: new THREE.Color(1.4, 0.7, 1.8), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.7 })
    return { mesh: m, shards: s, glow: g, centers: clusters.map((c) => new THREE.Vector3(...c.pos)) }
  }, [clusters])

  useEffect(() => () => { mesh.geometry.dispose(); (mesh.material as THREE.Material).dispose(); mesh.dispose(); glow.dispose() }, [mesh, glow])

  const tmp = useMemo(() => ({ o: new THREE.Object3D(), q: new THREE.Quaternion(), e: new THREE.Euler(), v: new THREE.Vector3() }), [])
  useFrame((state) => {
    const t = state.clock.elapsedTime
    shards.forEach((s, i) => {
      const c = centers[s.ci]
      tmp.e.set(0, t * 0.12 + s.ci, 0)
      tmp.q.setFromEuler(tmp.e)
      tmp.v.copy(s.off).applyQuaternion(tmp.q)
      tmp.o.position.set(c.x + tmp.v.x, c.y + tmp.v.y + Math.sin(t * 0.5 + s.ci * 1.3) * 0.4, c.z + tmp.v.z)
      tmp.o.quaternion.setFromEuler(s.tilt).premultiply(tmp.q)
      tmp.o.scale.setScalar(s.scale)
      tmp.o.updateMatrix()
      mesh.setMatrixAt(i, tmp.o.matrix)
    })
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <group>
      <primitive object={mesh} />
      {clusters.map((c, i) => (
        <sprite key={i} material={glow} position={c.pos} scale={c.size * 4} />
      ))}
    </group>
  )
}
