# Run #004 · Aurora Boom · React Three Fiber 产品展示页

> **Qwen4 35B A3B · Basalt NVFP4** · provider `basalt` / model `qwen4` · reasoning `max` · preset `standard` · completed

![Aurora Boom · React Three Fiber 产品展示页 实机预览](<../../../docs/screenshots/20261227-004-r3f-product-showcase.png>)

## ⚡ 一眼看懂

| 项 | 实测 / 原文 |
| --- | --- |
| 提示词 | `r3f-product-v1@v1` · React Three Fiber 产品展示页（初始需求，后续换源为安装反馈） |
| 规模 / 哈希 | **201 字符 / 10 行 / 343 bytes** · SHA-256 `0f923ab625a79c1f6b5813a3bb6f9ca75b655222e9c73dd9677d11dc5f662f46`<br>原始输入为 CRLF；规范库仅统一换行符为 LF，文字未改 |
| 墙钟 | **18 分 19.655 秒**（2026-12-27 21:12:07.587 起，Asia/Shanghai） |
| 输出 tokens | **92,978**（含 reasoning/工具参数口径）；未缓存输入 1,144,725；缓存读取 360,408 |
| 模型 / 工具 / 编排 | llmMs 478,851 · toolMs 386,190 · 其余墙钟约 3 分 54.614 秒 |
| 平均解码吞吐 | **261.17 output tokens/s**（decodeTokens÷decodeMs，非峰值）；含TTFT的整体 194.17 tok/s |
| 回复 / 工具调用 | **29 / 53** |
| 上下文压缩事件 | start 50 / end 49 / summary 38 |
| 产物位置（本机） | `E:\test\r3f-product-showcase\dist` |
| 公开可玩副本 | [20261227-004-basalt-qwen4-r3f-product](../../../docs/demos/20261227-004-basalt-qwen4-r3f-product/) · [在线打开](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-004-basalt-qwen4-r3f-product/) |
| 硬件复测 | 228.21 fps · ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1600×1000 单次约3秒 rAF；这是生成物渲染，不是模型生成速度 |
| 人工 Rubric | **未评分（null）**；本页不替评审者打分 |

## 🧠 过程解读

这一轮验证了 Qwen4 在现代 React 前端工程链上的能力，也暴露了真实交付摩擦：首轮写好了 13 个项目文件，却在 `npm install` 下载依赖时耗时过久被用户中止（`aborted by user`）。用户追问“什么依赖装了5分钟、换个国内源”后，模型改 `.npmrc`/`vite.config.js`，解决 Windows esbuild 临时目录权限问题，最终 625 个模块生产构建通过。模型引入的是 Khronos BoomBox 示例 GLB（原提示词明确要求加载 GLB），不是手写全部几何。公开发布副本只重写了根绝对 URL 前缀以支持 Pages 子路径。

## ⏱ 原始时间线（逐轮求和与 DSH 对账）

| Turn | 这一轮做了什么 | 起 → 止 | 墙钟 | 回复 | 工具 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 首轮：写 R3F/Vite 源码并并行下载 BoomBox.glb、npm install；因装包过久被用户中止（已写13个项目文件） | 21:12:07.587 → 21:20:45.758 | 8 分 38.171 秒 | 6 | 19 | 34,910 | aborted · aborted by user |
| 2 | 按用户反馈切国内源继续：写 vite.config.js/.npmrc，解决构建临时目录权限，npm run build 通过并验证页面/模型 200/206 | 21:21:01.657 → 21:30:27.242 | 9 分 25.585 秒 | 23 | 34 | 58,068 | completed |
| 3 | 后续一次零输出中断调用（0回复、0工具），不计入交付墙钟 | 22:44:45.324 → 22:44:45.481 | 0.157 秒 | 0 | 0 | 0 | interrupted |

> 墙钟取首轮开始到第2轮交付结束（18分19.655秒），不含22:44:45一次0回复0工具的后台中断调用；模型/工具统计为turn1+2。 token 统计来自原始 `assistant/message.usage`，与 DSH `sessionStats/tokenUsage` 一致。

## 📝 原始提示词（全文，未删改文字）

规范文件：[../../prompts/r3f-product-v1.md](../../prompts/r3f-product-v1.md)；哈希见上。

````text
使用 React Three Fiber 创建一个产品展示页：

- Canvas 作为 3D 场景容器
- 使用 Environment preset="studio"
- 使用 OrbitControls
- 添加 ContactShadows
- 中间加载一个 GLB 产品模型
- 使用 Float 让模型轻微悬浮
- 使用 Html 在模型旁边显示产品参数
- 添加一个切换材质颜色的控制面板
````

## 🖼 效果预览

### 20261227-004-r3f-product-showcase.png

![docs/screenshots/20261227-004-r3f-product-showcase.png](../../../docs/screenshots/20261227-004-r3f-product-showcase.png)

发布阶段 DeepSeek 复测截图（公开副本，Headless Chrome 159 + RTX 5070 Ti，1600×1000） · 440,446 bytes · SHA-256 `2902e2c8afad4cac…`

## 🧩 验证、边界与归属

- **生成模型**：Qwen4 35B A3B · Basalt NVFP4，本地 Basalt v0.11.0 / `http://127.0.0.1:8088/v1`。生成时实际在线：原始会话成功响应全部 `provider=basalt, model=qwen4`。审计时 DSH health 记录为不可达/进程未运行；权重 32.02 GiB、运行时与历史日志仍在本机。
- **生成时调参**：reasoningEffort `max` → xhigh，harness preset `standard`，maxTokens 32768，上下文 131072；temperature/top_p/top_k 原始事件未捕获，全部为 null。
- **独立复测**：发布阶段（DeepSeek 会话）用 HeadlessChrome 159 + RTX 5070 Ti 硬件 ANGLE D3D11，1600×1000 加载公开副本：HTTP 200，rAF 228.21 fps，平均帧间隔 4.38 ms，p95 4.90 ms。测试前通过本机代理访问外网 HDRI CDN；GLB 与 assets 从本机 docs 副本 200 加载。零 console/page error。 该结果是下游渲染复测，不计作 Qwen4 生成成绩。
- **产物归属**：basalt/qwen4 · 本地千问4 35B · Qwen4 35B A3B · Basalt NVFP4；发布阶段处理：DeepSeek 发布会话：复制原始项目、归档源码、对托管副本重写相对 URL 前缀并复测、写模型卡。原始本地 dist/源码未改。。
- **边界**：首轮被用户中止（依赖下载耗时），不是一次无干预完成；turn2 是响应用户“换国内源”的后续修复。
- **边界**：原 dist 使用根绝对路径 /assets 与 /models/BoomBox.glb；发布阶段为 GitHub Pages 子路径仅重写这两处 URL 前缀（托管适配），逻辑/源码未改，故 finalArtifactHasPostGenerationChanges=true。
- **边界**：Environment preset="studio" 首次需联网从 CDN 取 HDR（原 README 已注明）；GLB 是 Khronos 的 BoomBox 示例资产，不是模型手写几何。
- **边界**：原始完整 node_modules 不发布；R3F 源码另归档在 experiments/runs/<runId>/source/，可运行适配构建在 docs/demos/。

- **原始记录**：[record.json](record.json) · [experiments/COMPARISON.md](../../COMPARISON.md) · [在线评测场](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) · [返回首页](../../../README.md)。
