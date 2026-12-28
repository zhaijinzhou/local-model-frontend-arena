import { Suspense } from 'react'
import {
  ContactShadows,
  Environment,
  Float,
  Html,
  OrbitControls,
  RoundedBox,
} from '@react-three/drei'
import ProductModel from './ProductModel'
import ModelErrorBoundary from './ModelErrorBoundary'
import { PRODUCT } from '../data/product'

function ModelLoader() {
  return (
    <Html center>
      <div className="loader">模型加载中…</div>
    </Html>
  )
}

function FallbackBody({ colorway }) {
  return (
    <RoundedBox args={[1.7, 1.7, 1.7]} radius={0.14} smoothness={4} castShadow>
      <meshStandardMaterial
        color={colorway.color}
        metalness={colorway.metalness}
        roughness={colorway.roughness}
      />
    </RoundedBox>
  )
}

// 7. Html：模型旁的产品参数卡（pointerEvents: none 保证不挡轨道控制）
function SpecCard({ colorway }) {
  return (
    <Html position={[2.05, 0.75, 0]} zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className="spec-card">
        <div className="spec-head">
          <i className="spec-dot" style={{ background: colorway.color }} />
          <h3>{PRODUCT.name}</h3>
        </div>
        <p className="spec-sub">{PRODUCT.subtitle}</p>
        <ul>
          {PRODUCT.specs.map(([label, value]) => (
            <li key={label}>
              <span>{label}</span>
              <b>{value}</b>
            </li>
          ))}
        </ul>
      </div>
    </Html>
  )
}

export default function ProductScene({ colorway, autoRotate }) {
  return (
    <>
      {/* 2. Environment：studio 环境光照（IBL） */}
      <Environment preset="studio" />
      <directionalLight position={[4, 6, 3]} intensity={0.5} />
      <ambientLight intensity={0.12} />

      {/* 6. Float：让模型轻微悬浮 */}
      <Float speed={1.4} rotationIntensity={0.3} floatIntensity={0.6}>
        <Suspense fallback={<ModelLoader />}>
          <ModelErrorBoundary fallback={<FallbackBody colorway={colorway} />}>
            {/* 5. useGLTF：中间加载 GLB 产品模型 */}
            <ProductModel colorway={colorway} />
          </ModelErrorBoundary>
        </Suspense>
      </Float>

      {/* 7. Html 参数卡 */}
      <SpecCard colorway={colorway} />

      {/* 4. ContactShadows：接触阴影 */}
      <ContactShadows
        position={[0, -1.45, 0]}
        opacity={0.55}
        scale={11}
        blur={2.6}
        far={4.2}
        resolution={512}
      />

      {/* 3. OrbitControls：轨道控制器 */}
      <OrbitControls
        makeDefault
        enablePan={false}
        minDistance={2.6}
        maxDistance={9}
        autoRotate={autoRotate}
        autoRotateSpeed={0.9}
        enableDamping
        dampingFactor={0.08}
      />
    </>
  )
}
