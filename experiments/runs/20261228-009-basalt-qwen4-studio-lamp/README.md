# Run #009 · STUDIO LAMP · 暗色摄影棚台灯 PBR 材质配置器

> **Qwen4 35B A3B · Basalt NVFP4** · provider `basalt` / model `qwen4` · reasoning `high` · preset `basalt-adaptive` · completed

![STUDIO LAMP · 暗色摄影棚台灯 PBR 材质配置器 实机预览](<../../../docs/screenshots/20261228-009-studio-lamp-metal.png>)

## ⚡ 一眼看懂

| 项 | 实测 / 原文 |
| --- | --- |
| 提示词 | `studio-lamp-v1@v1` · Babylon.js 暗色摄影棚 PBR 材质配置器（原始完整需求） |
| 规模 / 哈希 | **887 字符 / 5 行 / 1,795 bytes** · SHA-256 `1b59fb40c9a1b3fb62b133f305ac478c93e438442da679697095d353d85c35ba`<br>原始输入为 CRLF；规范库仅统一换行符为 LF，文字未改 |
| 墙钟 | **4 分 40.587 秒**（2026-12-28 18:39:08.709 起，Asia/Shanghai） |
| 输出 tokens | **62,826**（含 reasoning/工具参数口径）；未缓存输入 124,901；缓存读取 1,919,305 |
| 模型 / 工具 / 编排 | llmMs 222,729 · toolMs 38,848 · 其余墙钟约 19.010 秒 |
| 平均解码吞吐 | **309.24 output tokens/s**（decodeTokens÷decodeMs，非峰值）；含TTFT的整体 282.07 tok/s |
| 回复 / 工具调用 | **35 / 60** |
| 上下文压缩事件 | start 2 / end 2 / summary 2 |
| 产物位置（本机） | `E:\test1\studio-lamp-configurator` |
| 公开可玩副本 | [20261228-009-basalt-qwen4-studio-lamp](../../../docs/demos/20261228-009-basalt-qwen4-studio-lamp/) · [在线打开](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-009-basalt-qwen4-studio-lamp/) |
| 硬件复测 | 199.19 fps · ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1600×1000 单次约3秒 rAF；这是生成物渲染，不是模型生成速度 |
| 人工 Rubric | **未评分（null）**；本页不替评审者打分 |

## 🧠 过程解读

最后一轮是交互/PBR 细节题：fov0.6 长焦暗棚、只有指定三盏灯、每部件预实例化四种 PBR 材质、scene.pick 拾取后仅用低强度暖 emissive+GlowLayer 高亮、材质切换直接替换预建实例而非 clone。模型单轮约4分41秒交付 index+CSS+JS+vendored Babylon；生成阶段自写 Playwright `interact_test.py` 用真实鼠标点击画布与 DOM 质感芯片，验证选中灯罩→换成拉丝金属→循环→取消，并留下三张交互截图。自动 QA 四视图 ok、6 meshes、无效网格0；视觉刻意很暗、产品小，展示能力更多是“约束遵循 + 可测交互”，不是炫技大场景。

## ⏱ 原始时间线（逐轮求和与 DSH 对账）

| Turn | 这一轮做了什么 | 起 → 止 | 墙钟 | 回复 | 工具 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 单轮生成暗棚台灯配置器 + 交互探针；按视觉QA多轮修部件堆叠/金属默认真色/轮廓灯范围/地面裁切，最终交付 | 18:39:08.709 → 18:43:49.296 | 4 分 40.587 秒 | 35 | 60 | 62,826 | completed |

> 墙钟为首轮到末轮的真实跨度，含模型、工具、压缩/编排及恢复间隔。 token 统计来自原始 `assistant/message.usage`，与 DSH `sessionStats/tokenUsage` 一致。

## 📝 原始提示词（全文，未删改文字）

规范文件：[../../prompts/studio-lamp-v1.md](../../prompts/studio-lamp-v1.md)；哈希见上。

````text
用 Babylon.js 构建一个暗色摄影棚风格的产品配置器。场景底色用极深的暖灰（Color4(0.04, 0.035, 0.03, 1)），相机为 ArcRotateCamera，fov 压到 0.6，让产品有“长焦静物”的压缩感。产品用一个由多个 mesh 组成的几何体（例如一个极简的台灯或手表），每个部件独立挂 PBRMaterial，但材质库预先实例化：为每个部件准备 3–4 个 PBRMaterial 实例，覆盖“哑光陶瓷”“拉丝金属”“高光漆面”“半透明树脂”四种质感，参数差异集中在 metallic、roughness、clearCoat.isEnabled 和 clearCoat.intensity 上，而不是只改 albedoColor。

光照是风格化的核心：只用一盏 DirectionalLight 作为主光（暖白，强度 1.2），一盏 PointLight 作为轮廓光（冷蓝，强度 0.6，放在产品后侧方），以及一个极低强度的环境光（HemisphericLight，强度 0.15，地面色接近黑色）。地面用一个 PBRMaterial 平面，metallic: 0.8，roughness: 0.25，产生微弱的、只保留轮廓的倒影，不抢产品本身。

拾取与切换的“质感”要和摄影棚一致：用 scene.pick 命中部件后，不靠粗暴的 outline，而是通过局部 emissive 微光（emissiveColor 设为极暗的暖色 Color3(0.15, 0.08, 0.02)）叠加 GlowLayer（intensity: 0.3，低强度）来标识选中，让高亮像是“被主光多打了一点点”。材质切换时，用 mesh.material = materials[part][index] 直接替换实例引用（不要 clone 或 dispose），同时更新 clearCoat 相关参数，让高光在轮廓光下的形状随材质变化——陶瓷的高光圆而柔，拉丝金属的高光碎而窄。请给出材质实例的预创建逻辑、拾取与高亮绑定、以及切换时参数更新的核心代码。
````

## 🖼 效果预览

### 20261228-009-studio-lamp-metal.png

![docs/screenshots/20261228-009-studio-lamp-metal.png](../../../docs/screenshots/20261228-009-studio-lamp-metal.png)

qwen4 生成的交互探针（拉丝金属选中态） · 61,983 bytes · SHA-256 `ea3d25e1a307944c…`

### 20261228-009-studio-lamp-metal.png

![docs/screenshots/20261228-009-studio-lamp-metal.png](../../../docs/screenshots/20261228-009-studio-lamp-metal.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 61,983 bytes · SHA-256 `ea3d25e1a307944c…`

### 20261228-009-studio-lamp-default.png

![docs/screenshots/20261228-009-studio-lamp-default.png](../../../docs/screenshots/20261228-009-studio-lamp-default.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 51,975 bytes · SHA-256 `0a524d63b81cda82…`

## 🧩 验证、边界与归属

- **生成模型**：Qwen4 35B A3B · Basalt NVFP4，本地 Basalt v0.11.0 / `http://127.0.0.1:8088/v1`。生成时实际在线：原始会话成功响应全部 `provider=basalt, model=qwen4`。审计时 DSH health 记录为不可达/进程未运行；权重 32.02 GiB、运行时与历史日志仍在本机。
- **生成时调参**：reasoningEffort `high` → high，harness preset `basalt-adaptive`，maxTokens 32768，上下文 131072；temperature/top_p/top_k 原始事件未捕获，全部为 null。
- **独立复测**：发布阶段（DeepSeek 会话）用 HeadlessChrome 159 + RTX 5070 Ti 硬件 ANGLE D3D11，1600×1000 加载公开副本：HTTP 200，rAF 199.19 fps，平均帧间隔 5.02 ms，p95 8.10 ms。 该结果是下游渲染复测，不计作 Qwen4 生成成绩。
- **生成阶段自动 QA**：`ok=true`，`issues=[]`；视图 default:6 meshes/6 active，side:6 meshes/6 active，detail:6 meshes/6 active，mobile:6 meshes/6 active；警告：default: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；mobile: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；`manualReviewRequired=true`。
- **产物归属**：basalt/qwen4 · 本地千问4 35B · Qwen4 35B A3B · Basalt NVFP4；发布阶段处理：DeepSeek 发布会话：原样复制、归档、独立复测/截图、写模型卡；生成源码零改动。。
- **边界**：暗棚风格刻意压低环境与曝光，默认图整体很暗、台灯小；拉丝金属交互态更亮。是否“精致”由人工rubric判断。
- **边界**：自动QA只有6个mesh（台灯结构简化）；达到功能规格不等同高美术细节。
- **边界**：QA警告主壳径向法线未核验且manual_review_required=true；交互截图由模型自带Playwright探针产出。

- **原始记录**：[record.json](record.json) · [experiments/COMPARISON.md](../../COMPARISON.md) · [在线评测场](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) · [返回首页](../../../README.md)。
