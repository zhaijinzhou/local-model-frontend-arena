import { useEffect, useMemo } from 'react'
import * as THREE from 'three'
import { useGLTF } from '@react-three/drei'
import { MODEL_URL } from '../data/product'

useGLTF.preload(MODEL_URL)

export default function ProductModel({ colorway, targetSize = 2.3 }) {
  const { scene } = useGLTF(MODEL_URL)

  // 共享机身材质：只创建一次，切换配色时仅改颜色/金属度/粗糙度
  const material = useMemo(
    () =>
      new THREE.MeshPhysicalMaterial({
        color: colorway.color,
        metalness: colorway.metalness,
        roughness: colorway.roughness,
        clearcoat: 0.6,
        clearcoatRoughness: 0.25,
      }),
    [],
  )

  useEffect(() => {
    material.color.set(colorway.color)
    material.metalness = colorway.metalness
    material.roughness = colorway.roughness
  }, [colorway, material])

  useEffect(() => () => material.dispose(), [material])

  const model = useMemo(() => {
    const obj = scene.clone(true)

    // 自动归一化：缩放到目标尺寸并居中到原点，任意 GLB 都能直接替换
    const box = new THREE.Box3().setFromObject(obj)
    const size = box.getSize(new THREE.Vector3())
    const center = box.getCenter(new THREE.Vector3())
    const scale = targetSize / Math.max(size.x, size.y, size.z)
    obj.scale.setScalar(scale)
    obj.position.copy(center).multiplyScalar(-scale)

    obj.traverse((child) => {
      if (child.isMesh) {
        child.castShadow = true
        child.material = material
      }
    })

    return obj
  }, [scene, material, targetSize])

  return <primitive object={model} />
}
