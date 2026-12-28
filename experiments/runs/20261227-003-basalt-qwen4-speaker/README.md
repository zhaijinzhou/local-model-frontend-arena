# Run #003 · AURORA X1 · Babylon.js 高端科技产品展示音箱

> **Qwen4 35B A3B · Basalt NVFP4** · provider `basalt` / model `qwen4` · reasoning `max` · preset `standard` · completed

![AURORA X1 · Babylon.js 高端科技产品展示音箱 实机预览](<../../../docs/screenshots/20261227-003-speaker-showcase.png>)

## ⚡ 一眼看懂

| 项 | 实测 / 原文 |
| --- | --- |
| 提示词 | `speaker-showcase-v1@v1` · Babylon.js 科技感桌面音箱展示场景（原始需求） |
| 规模 / 哈希 | **170 字符 / 11 行 / 366 bytes** · SHA-256 `cc97381fcfb4dc826245b3427d0d15fe959757da945a318a381d82cc774c45ee`<br>原始输入为 CRLF；规范库仅统一换行符为 LF，文字未改 |
| 墙钟 | **1 分 42.600 秒**（2026-12-27 21:07:35.907 起，Asia/Shanghai） |
| 输出 tokens | **13,493**（含 reasoning/工具参数口径）；未缓存输入 33,996；缓存读取 404,296 |
| 模型 / 工具 / 编排 | llmMs 59,541 · toolMs 42,366 · 其余墙钟约 0.693 秒 |
| 平均解码吞吐 | **271.87 output tokens/s**（decodeTokens÷decodeMs，非峰值）；含TTFT的整体 226.62 tok/s |
| 回复 / 工具调用 | **10 / 9** |
| 上下文压缩事件 | start 0 / end 0 / summary 0 |
| 产物位置（本机） | `E:\test\speaker-showcase.html` |
| 公开可玩副本 | [20261227-003-basalt-qwen4-speaker](../../../docs/demos/20261227-003-basalt-qwen4-speaker/) · [在线打开](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-003-basalt-qwen4-speaker/) |
| 硬件复测 | 216.24 fps · ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1600×1000 单次约3秒 rAF；这是生成物渲染，不是模型生成速度 |
| 人工 Rubric | **未评分（null）**；本页不替评审者打分 |

## 🧠 过程解读

AURORA X1 是一次「短提示、单轮、快速直出」样本：Qwen4 在 102.6 秒内写出单 HTML，并自行判断 Babylon.js CDN 与 HDR 资产可达。它的能力展示偏“产品发布会主视觉”：拉丝金属、青色发光环、冷色雾面反射地面，而不是高密度叙事场景。公开副本的画面由发布阶段 Headless Chrome + 本机代理加载外部 CDN 后实拍；唯一 404 是站点 favicon。

## ⏱ 原始时间线（逐轮求和与 DSH 对账）

| Turn | 这一轮做了什么 | 起 → 止 | 墙钟 | 回复 | 工具 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 单轮从零生成：按 Babylon.js 提示写出 AURORA X1 单文件展示页，运行自检并交付 | 21:07:35.907 → 21:09:18.507 | 1 分 42.600 秒 | 10 | 9 | 13,493 | completed |

> 墙钟为首轮到末轮的真实跨度，含模型、工具、压缩/编排及恢复间隔。 token 统计来自原始 `assistant/message.usage`，与 DSH `sessionStats/tokenUsage` 一致。

## 📝 原始提示词（全文，未删改文字）

规范文件：[../../prompts/speaker-showcase-v1.md](../../prompts/speaker-showcase-v1.md)；哈希见上。

````text
使用 Babylon.js 创建一个高端科技产品展示场景：

- 中央放置一个未来主义桌面音箱
- 使用 ArcRotateCamera
- 使用 HDR 环境光和 PBR 材质
- 地面有柔和反射
- 添加三点布光和接触阴影
- 鼠标拖拽旋转，滚轮缩放
- 模型缓慢自动旋转
- 使用后处理增加轻微 Bloom
- 页面整体为深色科技风格
````

## 🖼 效果预览

### 20261227-003-speaker-showcase.png

![docs/screenshots/20261227-003-speaker-showcase.png](../../../docs/screenshots/20261227-003-speaker-showcase.png)

发布阶段 DeepSeek 复测截图（公开副本，Headless Chrome 159 + RTX 5070 Ti，1600×1000） · 308,675 bytes · SHA-256 `f2d3092eebf5ff8f…`

## 🧩 验证、边界与归属

- **生成模型**：Qwen4 35B A3B · Basalt NVFP4，本地 Basalt v0.11.0 / `http://127.0.0.1:8088/v1`。生成时实际在线：原始会话成功响应全部 `provider=basalt, model=qwen4`。审计时 DSH health 记录为不可达/进程未运行；权重 32.02 GiB、运行时与历史日志仍在本机。
- **生成时调参**：reasoningEffort `max` → xhigh，harness preset `standard`，maxTokens 32768，上下文 131072；temperature/top_p/top_k 原始事件未捕获，全部为 null。
- **独立复测**：发布阶段（DeepSeek 会话）用 HeadlessChrome 159 + RTX 5070 Ti 硬件 ANGLE D3D11，1600×1000 加载公开副本：HTTP 200，rAF 216.24 fps，平均帧间隔 4.62 ms，p95 7.50 ms。公开发布副本经有网环境加载并渲染；唯一 console 404 是 /favicon.ico，不是场景错误。 该结果是下游渲染复测，不计作 Qwen4 生成成绩。
- **产物归属**：basalt/qwen4 · 本地千问4 35B · Qwen4 35B A3B · Basalt NVFP4；发布阶段处理：DeepSeek 发布会话：原样复制、归档、独立复测/截图、写模型卡；生成源码零改动。。
- **边界**：单文件不是完全离线：Babylon.js 与预滤波 HDR 环境贴图来自 cdn.babylonjs.com / assets.babylonjs.com；无网络或 CDN 被墙时不能完整加载。
- **边界**：发布阶段实测 console 仅 1 条 404：站点未提供 /favicon.ico，与场景代码无关。
- **边界**：短提示词单轮完成；与后续长程高密度雕塑题不是同一难度。

- **原始记录**：[record.json](record.json) · [experiments/COMPARISON.md](../../COMPARISON.md) · [在线评测场](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) · [返回首页](../../../README.md)。
