# ⚒ 铁匠街 · Blacksmith Street

**一座完全由代码长出来的中世纪奇幻铁匠街区——打开浏览器，就能走进去。**

[![在线体验](https://img.shields.io/badge/▶_在线体验-GitHub_Pages-2ea44f?style=for-the-badge)](https://zhaijinzhou.github.io/blacksmith-street/)
[![Three.js](https://img.shields.io/badge/Three.js-r169-000000?style=flat-square)](https://threejs.org/)
[![WebGL2](https://img.shields.io/badge/WebGL-2.0-990000?style=flat-square)](https://developer.mozilla.org/docs/Web/API/WebGL_API)
[![实测 240 FPS](https://img.shields.io/badge/实测-240_FPS_·_RTX_5070_Ti-brightgreen?style=flat-square)](#-能力表现benchmark)
[![License MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

![铁匠街黄昏全景——右上角为实机 HUD：240 fps · 535 draws · 807k tris · ⚡ GPU 加速 · NVIDIA GeForce RTX 5070 Ti](docs/screenshots/hero-dusk.png)

> **模型卡摘要**
>
> - **这是什么模型**：一个用 Three.js 写的**程序化实时 3D 世界模型 / 可交互中世纪街区**。不是机器学习权重模型，没有训练集、损失函数或推理 token。
> - **什么时候做的、做了多久**：2026-12-27（Asia/Shanghai）。按本机文件时间戳，13:37 起生成项目 → 14:15 完成初版单文件（约 38 分钟）→ 14:22–14:30 做 GPU 性能诊断、适配与验证（约 8 分钟）；合计约 **52 分钟**（不含本次 GitHub 发布排版）。
> - **调参调的是什么**：没有学习率/温度这类训练超参；本文把**场景生成参数、渲染器档位、光照/后期/粒子参数**完整列在[「调参与关键规格」](#-调参与关键规格)里。
> - **本地部署状态**：✅ 已在本机 **NVIDIA GeForce RTX 5070 Ti** 上以硬件 ANGLE Direct3D11 实跑，HUD 显示 `⚡ GPU 加速`；1584×921 窗口稳定 **240 fps**（240 Hz 刷新率封顶）。
> - **能力边界**：风格化程序化实时渲染，不是照片扫描/光线追踪；默认 Edge 若关闭硬件加速会回退到 CPU 软件渲染，同机仅约 **8 fps**，页面会明确警告并引导改用 GPU 启动器。
>
> 本文是项目自己的「模型卡 + 实测记录」，不引用第三方横评跑分，也不宣称优于任何其他项目；所有性能数字都来自同一台机器、同一份构建。

---

## 📌 一眼看懂

| 项目 | 内容 |
| --- | --- |
| 模型类型 | 程序化实时 3D 世界模型（Three.js r169 + WebGL2），可实时交互 |
| 世界观 | 秋日黄昏的中世纪奇幻街区，核心地标是一座**可以走进去的铁匠铺** |
| 场景规模 | 核心街区约 80 × 100 米，1 Three.js 单位 = 1 米；含远景地面 460 × 460 米及远山 |
| 美术来源 | **零外部美术资源**：几何、纹理、材质、天空、光照、粒子全部运行时程序化生成 |
| 默认全景负载 | 535 draw calls · 806,895 三角面 · 1,010 个点精灵；约 506 geometries / 51 textures / 37 Shader programs（含后处理，随视角略变） |
| 第一人称铁匠铺内景 | 90 draw calls · 709,037 三角面 · 240 fps（室内遮挡剔除后负载更低） |
| 关键实测 | 硬件 GPU：**240 fps**（平均帧间隔 4.17 ms，p95 4.3 ms）；CPU 软件 WARP：**约 8 fps**（帧间隔 122–125 ms） |
| 交付形态 | ① 双击即用的离线单文件 `铁匠街.html`（680 KB）② Windows 一键 GPU 启动器 ③ GitHub Pages 在线版 ④ 可重新构建的 Vite 源码 |
| 制作日期 / 耗时 | 2026-12-27 · 约 52 分钟（13:37–14:30，按文件时间戳） |
| 制作方式 | 与 AI 编程助手协作从零生成；本次补做 GPU 排障、真实帧率采样、展示面整理与发布 |
| 许可证 | [MIT](LICENSE) |

---

## 🖼 展示面

以下三张都是**最终构建的实机截屏**，不是概念图、不是离线路径追踪渲染图；右上角保留真实 HUD，可直接看到帧率与当前显卡适配器。

### ① 黄昏全景 · 秋日街区

![秋日黄昏下的中世纪街区，暖橙色天空、红瓦屋顶、石墙与木梁、街灯和远处群山](docs/screenshots/hero-dusk.png)

- **第三人称轨道视角**，默认全景：535 draw calls / 806,895 三角面 / 1,010 points。
- 低角度夕阳做唯一投影源，PBR 石墙、灰泥、木材、屋瓦、金属在逆光与雾气里分层。
- 右上角绿色 `⚡ GPU 加速 · NVIDIA GeForce RTX 5070 Ti` + `240 fps` 说明本机已真正用上独立显卡。

### ② 第一人称 · 走进铁匠铺

![第一人称站在铁匠铺内部，正对发光的锻造炉，周围有烟罩、风箱、水桶、工具墙和石砖墙](docs/screenshots/forge-interior.png)

- 按 HUD「第一人称」或 `V` 切换；从街道可进入双开敞门的铁匠铺内部。
- 锻造炉口有暖色体积感辉光、向上飘的火星、铁砧、风箱、淬火桶、木桶、工具墙和石砖墙。
- 室内视角：90 draw calls / 709,037 三角面，仍然 240 fps；说明不是只有「一张好看的外景」，内部也有可探索内容。

### ③ 夜晚 · 炉火与暖窗

![铁匠街夜景：深蓝星空下，炉火、暖黄窗灯和街灯在雾里发光](docs/screenshots/night-lights.png)

- 按 `N` 或 HUD「昼夜切换」：约 2.5 秒平滑过渡，太阳→月亮、天空/雾色/半球光/点光源/星空一起插值。
- 炉火带有不规则闪烁，暖窗与街灯成为夜景主光源；ACES Filmic 色调映射 + Bloom 让高亮不过曝、暗部仍有层次。

---

## 🧭 这是什么模型？

| 维度 | 实现 |
| --- | --- |
| **模型类别** | 程序化实时世界 / 可交互 3D 场景（Procedural Real-time World）。输入不是 prompt，而是固定随机种子；输出是一整个能实时渲染、能走动、能切昼夜的三维街区。 |
| **几何建模** | `ExtrudeGeometry` / `LatheGeometry` / `TubeGeometry` / 自定义 loft 组合出建筑、屋顶、工具与铁匠铺；瓦片、草丛、落叶、花等用 `InstancedMesh` 批量绘制；街道路面沿样条曲线铺设。 |
| **表面材质** | `MeshStandardMaterial` PBR 为主，玻璃/水等用 `MeshPhysicalMaterial`；`map` / `normalMap` / `roughnessMap` 等贴图全部来自 `CanvasTexture` 程序化绘制（石墙、灰泥、木纹、瓦面、金属、布料、皮革、旗帜、书页、火焰贴图…）。 |
| **光照系统** | 低角度夕阳方向光（唯一投影源，2048² PCFSoft 阴影贴图）+ 半球环境光 + 夜间月光 + 最多 18 盏有限集合点光源（炉火/窗灯/灯笼），物理 candela 风格强度与距离衰减；阴影只在首帧和昼夜过渡时刷新。 |
| **大气与后期** | 三色渐变天空穹顶 Shader + 420 颗夜间星星 + `FogExp2`；`EffectComposer`: RenderPass → UnrealBloomPass → OutputPass，ACES Filmic 色调映射，输出 sRGB。 |
| **动态元素** | 招牌摆动、旗帜、风箱、炉火面片等由 `registry.animators` 驱动；炉口火星、烟囱烟雾、空气浮尘使用带逐点 size/alpha 的自定义 `Points` 着色器；150 片飘落秋叶用 `InstancedMesh`；粒子位置在 CPU 更新、绘制在 GPU。 |
| **可交互性** | 第一人称步行：WASD/方向键、Shift 疾跑、Q/E 键盘转向、鼠标视角（Pointer Lock）或拖拽回退；第三人称 Orbit 旋转/缩放/平移；OBB 碰撞推挤、贴地、行走头部摆动；HUD 可切视角、昼夜、光照强度、雾气、Bloom、重置场景。 |
| **可复现性** | 固定主种子 `20261227`（`mulberry32`），各模块独立随机流：地形 +11、道路 +22、建筑 +33、铁匠铺 +44、道具 +55、植被 +66、粒子 +77、布局 +88；同一版本每次加载布局一致。 |
| **部署形态** | Vite 构建后把全部 JS/CSS 内联进一个 HTML；免安装、免服务器、免联网，双击即可离线运行。 |

> 一句话：**它更像一个「可执行的微缩世界」而不是一张静态模型图**——几何在启动时生成，光照每帧计算，粒子与相机持续更新；真正被「部署」到浏览器里运行的是这套世界生成与渲染逻辑。

---

## 🎛 调参与关键规格

> 说明：本项目没有训练权重、学习率、batch size、epoch、temperature、top-p、困惑度之类指标。下面列出等价于「模型卡参数」的全部关键设置；数值均直接取自源码常量与最终构建的运行时读数。

### 1) 世界生成与相机

| 参数 | 值 | 含义 |
| --- | --- | --- |
| `SEED` | `20261227` | 全局主随机种子，保证可复现 |
| `WORLD.block` | `80 × 100` m | 核心街区范围（x × z） |
| `WORLD.groundSize` | `460` m | 含远景的地面总边长 |
| `WORLD.streetWidth` | `5` m | 街道宽度 |
| `WORLD.streetSetback` | `3.2` m | 街道两侧建筑退让距离 |
| 街道中心线 | 9 个控制点，自南向北蜿蜒（z: -54 → +52） | 形成柔和弯街而不是笔直棋盘 |
| 相机 FOV / near / far | `62°` / `0.1 m` / `900 m` | 透视相机 |
| Orbit 初始机位 / 目标 | `[26, 18, 34]` / `[-2, 3, 2]` | 全景展示默认构图 |
| Orbit 距离限制 / 俯仰上限 | `4–180 m` / `π × 0.495` | 不穿地、不飞出场景 |
| Orbit 阻尼 | `dampingFactor = 0.06` | 拖拽收手的惯性 |
| 第一人称眼高 | `1.7 m` | 贴近真实成人视平线 |
| 步行 / 疾跑速度 | `3.4` / `6.0 m/s` | 可慢慢逛也可快速穿街 |
| 玩家碰撞半径 / 活动边界 | `0.35 m` / `±210 m` | OBB 推挤求解 + 世界边界夹取 |
| 第一人称传送样例 | `铁匠街.html?tp=smith`（再点第一人称） | 直接站到铁匠铺门口，用于展示/调试 |

### 2) 渲染器档位

| 参数 | 值 |
| --- | --- |
| 上下文 | WebGL2，`antialias: true`，`powerPreference: 'high-performance'` |
| 像素比 | `min(2, devicePixelRatio)`；本机 DPR = 1，渲染分辨率与 CSS 像素 1:1 |
| 阴影 | `PCFSoftShadowMap`；方向光阴影贴图 2048 × 2048；`autoUpdate = false`，首帧/昼夜过渡期间按需刷新 |
| 阴影相机 | left/right `±62 m`，top/bottom `±62 m`，near `10`，far `260` |
| 阴影偏移 | bias `-0.0004`，normalBias `0.45` |
| 色调映射 | `ACESFilmicToneMapping`，`toneMappingExposure = 1.18` |
| 输出色彩空间 | `SRGBColorSpace` |
| 统计方式 | `renderer.info.autoReset = false`，按整帧手动 reset，计入后处理各 pass |

### 3) 光照、大气与后处理

| 参数 | 黄昏 Dusk | 夜晚 Night |
| --- | --- | --- |
| 太阳/月亮主方向光强度 | `3.1`（暖橙 `#ffa050`） | `0.28`（冷月光色 `#8aa8d8`） |
| 主光位置 | `[34, 26, 60]` 低角度东南夕阳 | `[-50, 40, -50]` |
| 半球光强度 | `0.85` | `0.30` |
| 额外月光方向光强度 | `0` | 最多 `0.5`（随 nightness 后半段淡入） |
| 点光源亮度倍率 `pointScale` | `1.0` | `1.7` |
| 雾（`FogExp2`）密度 | `0.0065` | `0.0065 × 1.35 ≈ 0.00878`；关闭时 `0.00001` |
| 天空穹顶 | 球半径 `420 m`，32 × 20 分段，BackSide 三色渐变 Shader | 夜空三色 + 星星透明度最高 0.9 |
| 星星 | — | `420` 个点，仅上半球，`sizeAttenuation:false` |
| 昼夜过渡 | `nightness: 0 → 1` 线性插值，`2.5 s` 完成 | 反向同样 2.5 s |
| 点光源上限 / 衰减 | 最多 `18` 盏，`decay = 1.8`；炉火 `distance = 11 m`，灯/窗 `7.5 m` | 强度随昼夜倍率同步过渡，炉火多频正弦叠加闪烁 |
| 点光源基准强度 | `registry intensity × 14`（物理 candela 风格换算） | 光照滑杆范围 `0.1–2.5`，默认 `1.0` |
| Bloom | `UnrealBloomPass(strength 0.38, radius 0.55, threshold 0.82)`，可开关 | 同左 |
| 后期管线 | RenderPass → UnrealBloomPass → OutputPass | 同左 |

### 4) 粒子与动态细节

| 系统 | 数量 / 参数 | 绘制方式 |
| --- | --- | --- |
| 熔炉火星 | 每个炉口发射器 `90` 粒子；寿命 `0.8–2.0 s`，初速向上 `0.7–1.9 m/s`，微重力、正弦湍流、暖色渐变 | 自定义 Points，Additive Blending，`depthWrite:false` |
| 烟囱烟雾 | 每个烟囱 `9` 粒子；寿命 `4.5–7.5 s`，边升边扩散 `0.35 → 2.55` 尺寸，淡入淡出 | 自定义 Points，Normal Blending |
| 空气浮尘 | `320` 粒子，在约 `80 × 7 × 96 m` 空间内做低频正弦漂浮 | 自定义 Points，Additive Blending |
| 飘落秋叶 | `150` 片，三色金橙红，受风偏移、三轴旋转、落地后回到树冠 | InstancedMesh + `alphaTest:0.42` 程序化叶形贴图 |
| 屋顶瓦片 / 石缝杂草 / 地面落叶 | 由世界模块批量写入 `registry`，主循环统一 InstancedMesh 实例化 | 每种材质一次绘制调用 |
| 点精灵尺寸衰减 | `gl_PointSize = aSize × pixelRatio × (240 / max(1,-mv.z))` | 顶点着色器内完成 |

---

## 🚀 本地部署状态

| 项 | 状态 / 实测值 |
| --- | --- |
| 部署日期 | 2026-12-27（Asia/Shanghai） |
| 交付物 | 根目录 `铁匠街.html` 单文件（696,774 bytes ≈ 680 KB，无外部请求）；`docs/index.html` 为同一份产物的 Pages 入口（逐字节一致） |
| 构建链 | Vite 5.4.21 + Three.js 0.169.0；`npm run build:single` 重新构建并同步生成 Pages 入口 |
| 本机系统 | Windows 11 专业工作站版，Build 26200；桌面 2560 × 1440 @ 240 Hz；DPR = 1；16 个逻辑处理器 |
| 本机显卡 | NVIDIA GeForce RTX 5070 Ti，驱动 32.0.16.1664（另有一个 MuMu 虚拟显示适配器，不参与 WebGL 渲染） |
| 实测浏览器 | Chrome 159.0.8154.113（独立 GPU 配置目录，应用窗口）；Edge 159 全新配置交叉验证结果一致 |
| WebGL 后端 | WebGL2 / ANGLE Direct3D11（硬件） |
| 实际适配器字符串 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11)` |
| 页面内状态 | `window.__smith.gpu.software === false`；HUD 绿色 `⚡ GPU 加速 · NVIDIA GeForce RTX 5070 Ti` |
| 稳定性 | 最终构建经启动器冷启动 → 自动核验 → 三次连续 3 秒采样 → 正常关闭，无报错；关闭后无残留测试进程 |
| 默认 Edge 的状态 | ⚠ 该用户配置中 `hardware_acceleration_mode.enabled = false`，WebGL 回退 WARP 软件渲染；页面显示橙色警告 `⚠ CPU 软件渲染` 并提示使用 GPU 启动器（**未改动日常 Edge 配置**） |

### 一键打开（Windows，推荐）

双击根目录的 **`启动铁匠街（GPU加速）.cmd`**。

- 启动器由 `scripts/launch-gpu.ps1` 实现，使用 `%LOCALAPPDATA%\TiejiangStreet\GpuBrowserProfile` **独立浏览器配置目录**启动 Chrome（未安装则回退 Edge）的 `--app` 无地址栏窗口。
- 独立配置默认开启硬件加速，不继承日常 Edge 的禁用项；也不会碰你的书签、密码、扩展或登录数据。
- 关键启动参数：`--use-angle=d3d11 --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy --force_high_performance_gpu`。
- 页面自身无法把已被浏览器指定的 WARP 上下文「切回」GPU（`powerPreference` 只是偏好提示）；所以要真正用上显卡，入口和浏览器配置必须一起对。启动器解决的就是这一层。

### 其它打开方式

| 方式 | 说明 |
| --- | --- |
| 在线版 | <https://zhaijinzhou.github.io/blacksmith-street/>（GitHub Pages，内容与离线单文件相同） |
| 直接打开离线文件 | 用**已开启硬件加速**的 Chrome / Edge / Firefox 打开 `铁匠街.html`，无需服务器或联网 |
| 希望日常直接双击 HTML 也用 GPU | 在 Edge「设置 → 系统和性能」开启「在可用时使用图形加速」，完全退出并重启 Edge |
| 开发模式 | `npm install` → `npm run dev`（Vite 开发服务器，默认 `127.0.0.1:5173`） |
| 重新出单文件 | `npm run build:single`（同时更新根目录 `铁匠街.html` 与 `docs/index.html`） |
| 预览生产构建 | `npm run build` → `npm run preview -- --port 4173 --strictPort`；`dist/index.html` 需经 HTTP 访问，直接双击会被 `file://` 的 CORS 拦截 |

> 若构建遇到 Windows 临时文件 `EBUSY`：先在 PowerShell 执行 `$env:TMP='E:\test\.tmp'; $env:TEMP='E:\test\.tmp'` 再构建。

---

## 📊 能力表现（Benchmark）

### 实验设置

- **被测对象**：同一台机器、同一份最终构建、同一个默认第三人称机位；只有浏览器渲染路径不同。
- **硬件组**：Chrome 159，独立配置目录 → ANGLE Direct3D11 直接调用 NVIDIA RTX 5070 Ti。
- **软件对照组**：Edge 159 + 关闭硬件加速的用户配置（等价于本机默认双击 HTML 的路径）→ Microsoft Basic Render Driver（WARP，CPU 光栅化）。
- **测量方法**：通过浏览器调试协议在页面内用 `requestAnimationFrame` 时间戳统计连续帧间隔，丢弃前 2 帧预热，每个工况连续采样 3 次 × 3 秒（每次约 721 帧 / 24–26 帧），取结果如下。HUD 的 fps 使用真实帧间隔统计，仿真步长仍单独限制在 50 ms，防止慢帧导致动画跳变。
- **采样日期**：2026-12-27。

### 帧率 / 帧时间

| 渲染路径 | 实际 WebGL 适配器 | 渲染内区分辨率 | 平均帧间隔 | 帧率（三次采样） |
| --- | --- | --- | --- | --- |
| 🐌 CPU 软件渲染：默认 Edge，硬件加速关闭 | ANGLE (Microsoft, **Microsoft Basic Render Driver** … Direct3D11) | 1256 × 708 | 122.4 – 125.3 ms（p50 ≈ 121–125 ms） | **7.98 – 8.17 fps**，HUD 显示 `8 fps` |
| ⚡ GPU 硬件加速：一键启动器实际窗口 | ANGLE (NVIDIA, **GeForce RTX 5070 Ti** … Direct3D11) | 1584 × 921 | **4.17 ms**（p50 4.2 ms，p95 4.3 ms） | **240.04 fps** × 3 次 |
| ⚡ GPU 硬件加速：Chrome 标准开发窗口 | 同上 | 1264 × 705 | 4.17 ms（p50 4.2 ms，p95 4.3 ms） | **240.05 fps** × 3 次 |
| ⚡ GPU 硬件加速：Chrome 大窗口 | 同上 | 2544 × 1345 | 4.17 ms（p50 4.2 ms，p95 4.3 ms） | **240.05 fps** × 3 次 |

> **读法**：桌面与虚拟显示输出上限为 240 Hz，因此 4.17 ms ≈ 1/240 s 是 rAF 的节拍上限，不是 GPU 已满载。能确认的是：从 1256×708 到 2544×1345，RTX 5070 Ti 路径都稳定跟上 240 Hz；CPU WARP 路径则只有约 8 fps。相对软件路径，GPU 路径实测帧率约 **30 倍**、平均帧间隔约降至 **1/29**。不声称超过 240 fps 的极限性能。

### 渲染负载

| 视角 | draw calls | 三角面 | 点精灵 | HUD 帧率 |
| --- | ---: | ---: | ---: | ---: |
| 黄昏全景（第三人称默认机位，含 Bloom/Output 后处理） | 535 | 806,895 | 1,010 | 240 fps |
| 第一人称 · 铁匠铺内景 | 90 | 709,037 | 场景粒子系统持续运行 | 240 fps |
| 夜间全景（同机位，月亮/星空/灯火全开） | 535 | 806,895 | 1,010 | 240 fps |

渲染器资源统计（默认全景）：约 506 geometries、51 textures、37 Shader programs；不同视角/时间段会因可见对象与材质略有浮动。

### 能力清单

| 能力 | 状态 | 证据 / 备注 |
| --- | --- | --- |
| 程序化生成完整街区：地形、远山、曲线道路、沿街建筑、屋顶、石墙/木梁/灰泥细节 | ✅ | 展示图①实机全景 |
| 程序化 PBR 材质库与运行时 Canvas 纹理 | ✅ | 源码 `textures/canvas.js`、`materials.js`；无任何外部图片/模型文件 |
| 可进入的铁匠铺内部：锻造炉、烟罩、风箱、铁砧、淬火桶、工具墙、木桶等 | ✅ | 展示图②第一人称实机截图 |
| 第三人称轨道浏览 + 第一人称步行/疾跑/视角切换 | ✅ | 展示图①②；源码 `controls/orbit.js`、`controls/fps.js` |
| 昼夜切换：天空、雾、主光、半球光、月光、星空、点光源整体 2.5 s 过渡 | ✅ | 展示图③；程序化切换到 `nightness = 1` 后实拍，240 fps |
| 雾气开关、Bloom 开关、全局光照强度滑杆、场景重置 | ✅ 已实现 | HUD 绑定见 `ui/hud.js`；默认全开时测得上述成绩 |
| 粒子与动态：火星、烟、浮尘、飘叶、招牌/旗帜/炉火等 | ✅ | Fire/烟粒子在展示图①③可见；自定义 Points Shader + InstancedMesh |
| 碰撞、贴地与步行手感 | ✅ 已实现 | OBB 推挤求解、半径 0.35 m、眼高 1.7 m、头部摆动；可亲自用 WASD 体验 |
| 确定性复现 | ✅ | 固定种子 + 模块独立随机流；每次加载布局一致 |
| GPU / CPU 渲染路径自诊断 | ✅ 实机双路径验证 | `src/utils/gpu.js` 读取 `WEBGL_debug_renderer_info`；硬件绿色状态、软件橙色警告均已截图核实 |

### 已知边界（不吹成全能）

- **不是机器学习模型**：没有权重、训练/微调、推理框架、token/s、困惑度、MMLU 之类分数；「参数」是场景与渲染参数。
- **不是扫描/摄影测量模型**：是代码生成的风格化低多边形世界，纹理是 Canvas 程序化绘制，不追求照片级材质。
- **性能依赖渲染路径**：本机 GPU 路径 240 fps 封顶；若浏览器关闭硬件加速，WARP 约 8 fps。换其它显卡、高 DPR 屏幕或移动端未做系统横评，不保证同样帧率。
- **未做第三方对比实验**：没有拿其它项目做同一 benchmark，因此不写「跑赢某模型」之类结论；「能力就这样子」——如实展示它已经做到的与没做的。

---

## 🕹 操作方式

| 输入 | 作用 |
| --- | --- |
| `V` | 第三人称轨道 / 第一人称步行 切换 |
| 第一人称：点击画面 | 锁定鼠标指针（`Esc` 释放） |
| `W A S D` / 方向键 | 移动；`Shift` 疾跑 |
| `Q` / `E` | 键盘转向（指针锁定不可用时的回退） |
| 第一人称未锁定：左键拖拽画面 | 回退视角 |
| `N` | 黄昏 / 夜晚 切换（2.5 秒过渡） |
| `F` | 雾气开关 |
| 第三人称：左键旋转 / 滚轮缩放 / 右键平移 | Orbit 相机 |
| 左上 HUD | 视角切换、昼夜切换、光照强度滑杆、雾气、Bloom、重置场景 |
| 右上 HUD | 真实 fps、draw calls、三角面数、实际显卡适配器 / 软件渲染警告 |
| `?tp=smith` URL 参数 | 把第一人称出生点放到铁匠铺门口（进入后点「第一人称」或按 `V`） |

---

## 🔍 GPU 排障记录：为什么一开始「像跑在 CPU 上」

这不是错觉，也不是 `powerPreference: 'high-performance'` 没写——**是默认浏览器真的把 WebGL 交给了 CPU 软件光栅器**。

1. 本机 `.html` 默认关联 Microsoft Edge（`MSEdgeHTM`）。Edge 用户配置 `Local State` 中 `hardware_acceleration_mode.enabled = false`。
2. 检查 Edge 的 GPU 进程命令行，实际带有 `--use-gl=angle --use-angle=d3d11-warp-webgl --disable-gpu-compositing`；页面里 `WEBGL_debug_renderer_info` 返回 `ANGLE (Microsoft, Microsoft Basic Render Driver … Direct3D11)`，即 **WARP**。
3. 同一份页面、同一台机器，用独立新配置的 Chrome / Edge 打开时返回 `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti … Direct3D11)`，帧率从约 8 fps 升到 240 fps——**场景代码没变，变的是浏览器用哪块芯片渲染**。
4. 修复分两层：
   - **启动层**：`启动铁匠街（GPU加速）.cmd` + `scripts/launch-gpu.ps1` 用独立配置和硬件 ANGLE 参数启动，打开即用 GPU；
   - **应用层**：`src/utils/gpu.js` 检测真实适配器，HUD 标明 `⚡ GPU 加速` 或 `⚠ CPU 软件渲染`；软件路径会在页面底部弹出解决办法，并把真实帧率如实显示为约 8 fps（旧版因使用上限截断后的 dt 会把 8 fps 误显示成 20 fps，已修正统计口径）。

---

## 📁 仓库结构

```text
.
├─ 铁匠街.html                  # 离线单文件产物（680 KB，所有 JS/CSS 内联）
├─ 启动铁匠街（GPU加速）.cmd     # Windows 一键 GPU 加速启动入口（纯 ASCII，编码安全）
├─ index.html                   # Vite 源入口（HUD/加载遮罩/提示样式）
├─ package.json / package-lock.json / vite.config.js
├─ README.md                    # 本模型卡 / 展示面 / 实测记录
├─ LICENSE                      # MIT
├─ docs/                        # GitHub Pages 发布目录（main 分支 /docs）
│  ├─ index.html                # 与根目录离线版逐字节一致的 Pages 入口
│  ├─ .nojekyll
│  └─ screenshots/
│     ├─ hero-dusk.png          # 黄昏全景（实机）
│     ├─ forge-interior.png     # 第一人称铁匠铺（实机）
│     └─ night-lights.png       # 夜景灯火（实机）
├─ scripts/
│  ├─ launch-gpu.ps1            # 独立配置 GPU 启动器（UTF-8 with BOM）
│  └─ make-single.mjs           # 内联成单文件并同步输出 docs/index.html
└─ src/
   ├─ main.js                   # 渲染器 / 世界装配 / 主循环 / 真实帧率统计
   ├─ config.js                 # 种子、世界尺寸、街道控制点、调色板、相机
   ├─ materials.js              # PBR 材质库
   ├─ textures/canvas.js        # 程序化纹理工厂（石/木/瓦/布/皮/金属/纸/旗…）
   ├─ utils/                    # random / geo / meshify / gpu 适配器检测
   ├─ world/                    # registry / street / layout / terrain / road /
   │                            # buildingParts / buildings / weapons / blacksmith / props / nature
   ├─ fx/                       # lighting / particles / postfx
   ├─ controls/                 # orbit / fps
   └─ ui/hud.js                 # HUD 绑定、GPU/软件状态显示、加载进度
```

---

## 🧱 技术栈与许可

- **运行时**：Three.js r169、WebGL2、原生 ES Modules、CSS、Canvas 2D 程序化纹理
- **构建**：Vite 5.4.21、Node.js 脚本内联
- **辅助**：Windows PowerShell 5.1+ 启动器（已按 UTF-8 with BOM 写入并通过 PS 5.1 / pwsh 7 解析校验）
- **许可证**：[MIT](LICENSE) © 2026 zhaijinzhou

如果这个可执行的小世界让你会心一笑，欢迎点个 ⭐，或者打开在线版亲自走进铁匠铺看看炉火。⚒
