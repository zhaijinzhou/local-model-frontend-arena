import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import ProductScene from './components/ProductScene'
import ControlPanel from './components/ControlPanel'
import { COLORWAYS, PRODUCT } from './data/product'

export default function App() {
  const [colorway, setColorway] = useState(COLORWAYS[0])
  const [autoRotate, setAutoRotate] = useState(true)

  return (
    <div className="app">
      {/* 1. Canvas：3D 场景容器 */}
      <Canvas
        shadows
        dpr={[1, 2]}
        camera={{ position: [3.2, 1.4, 4.6], fov: 42 }}
        gl={{ antialias: true }}
      >
        <ProductScene colorway={colorway} autoRotate={autoRotate} />
      </Canvas>

      <header className="brand">
        <h1>{PRODUCT.name}</h1>
        <p>{PRODUCT.subtitle}</p>
      </header>

      {/* 8. 切换材质颜色的控制面板 */}
      <ControlPanel
        colorways={COLORWAYS}
        active={colorway}
        onSelect={setColorway}
        autoRotate={autoRotate}
        onToggleRotate={() => setAutoRotate((v) => !v)}
      />

      <footer className="hint">拖拽旋转 · 滚轮缩放</footer>
    </div>
  )
}
