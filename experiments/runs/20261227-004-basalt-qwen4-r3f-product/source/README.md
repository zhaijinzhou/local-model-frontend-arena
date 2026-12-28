# R3F 产品展示页

React Three Fiber 产品展示页：场景中间加载 GLB 产品模型，studio 环境光照 + 接触阴影 + Float 悬浮动画，模型旁用 Html 渲染参数卡，底部控制面板一键切换机身配色。

## 快速开始

```bash
npm install
npm run dev      # 开发服务器，打开终端显示的地址（默认 http://localhost:5173/）
npm run build    # 生产构建 → dist/
npm run preview  # 本地预览构建产物
```

## 需求对照

| # | 需求 | 实现位置 |
| --- | --- | --- |
| 1 | Canvas 作为 3D 场景容器 | `src/App.jsx` |
| 2 | `Environment preset="studio"` | `src/components/ProductScene.jsx` |
| 3 | `OrbitControls` 轨道控制 | `src/components/ProductScene.jsx` |
| 4 | `ContactShadows` 接触阴影 | `src/components/ProductScene.jsx` |
| 5 | `useGLTF` 加载 GLB 产品模型 | `src/components/ProductModel.jsx` |
| 6 | `Float` 轻微悬浮 | `src/components/ProductScene.jsx` |
| 7 | `Html` 产品参数卡 | `src/components/ProductScene.jsx`（SpecCard） |
| 8 | 切换材质颜色的控制面板 | `src/components/ControlPanel.jsx` + `src/data/product.js` |

## 换成自己的模型

1. 把 GLB 放到 `public/models/product.glb`（或沿用 `BoomBox.glb` 文件名）；
2. 或修改 `src/data/product.js` 里的 `MODEL_URL` 为任意可访问路径 / URL；
3. 不需要手动调尺寸和位置：`ProductModel.jsx` 会自动计算包围盒、缩放到目标大小（`targetSize`，默认 2.3）并居中到原点。

当前默认模型是 Khronos glTF-Sample-Models 的 BoomBox（音箱样例，仅作学习演示，商用请自行确认授权）。重新下载：

```bash
curl.exe -L -o public/models/BoomBox.glb https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/master/2.0/BoomBox/glTF-Binary/BoomBox.glb
```

## 说明

- `Environment preset="studio"` 首次加载需联网从 CDN 拉取 HDR 环境数据；完全离线可改用 drei 的 `files` 属性指向本地 HDR。
- 配色切换的实现：遍历模型所有 mesh，替换为共享 `MeshPhysicalMaterial`（颜色 / 金属度 / 粗糙度由 `COLORWAYS` 决定，带 clearcoat 漆面质感）。想保留模型原贴图的话，把 `ProductModel.jsx` 中 `child.material = material` 一行改成只对原材质做 `color` 染色即可。
- 产品文案与参数在 `src/data/product.js` 的 `PRODUCT.specs`；配色选项在 `COLORWAYS`，加一项数组即多一个色板。
- GLB 加载失败时由 `ModelErrorBoundary` 兜底显示一个同色圆角方块，不会白屏。