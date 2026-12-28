# Run #007 · MECHANICAL ENERGY CORE · 金属机械能量核心

> **Qwen4 35B A3B · Basalt NVFP4** · provider `basalt` / model `qwen4` · reasoning `high` · preset `basalt-adaptive` · completed

![MECHANICAL ENERGY CORE · 金属机械能量核心 实机预览](<../../../docs/screenshots/20261228-007-energy-core-default.png>)

## ⚡ 一眼看懂

| 项 | 实测 / 原文 |
| --- | --- |
| 提示词 | `energy-core-v1@v1` · Babylon.js 有金属质感的机械能量核心（49字符短提示） |
| 规模 / 哈希 | **49 字符 / 1 行 / 123 bytes** · SHA-256 `48b89f57c991fd692f32e1e8bc0146389633e9434f398f268851122238111467` |
| 墙钟 | **74.131 秒**（2026-12-28 17:32:23.432 起，Asia/Shanghai） |
| 输出 tokens | **11,926**（含 reasoning/工具参数口径）；未缓存输入 35,205；缓存读取 623,068 |
| 模型 / 工具 / 编排 | llmMs 47,303 · toolMs 27,747 · 其余墙钟约 -0.919 秒 |
| 平均解码吞吐 | **323.81 output tokens/s**（decodeTokens÷decodeMs，非峰值）；含TTFT的整体 252.12 tok/s |
| 回复 / 工具调用 | **18 / 24** |
| 上下文压缩事件 | start 0 / end 0 / summary 0 |
| 产物位置（本机） | `E:\test1\energy-core` |
| 公开可玩副本 | [20261228-007-basalt-qwen4-energy-core](../../../docs/demos/20261228-007-basalt-qwen4-energy-core/) · [在线打开](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-007-basalt-qwen4-energy-core/) |
| 硬件复测 | 234.36 fps · ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1600×1000 单次约3秒 rAF；这是生成物渲染，不是模型生成速度 |
| 人工 Rubric | **未评分（null）**；本页不替评审者打分 |

## 🧠 过程解读

最短提示基线：仅 49 个字符“使用 Babylon.js 制作一个有金属质感的机械能量核心，支持旋转观察，提供完整可运行的网页”。模型在 74 秒左右、18 条回复内直出约 900 行单 HTML，并主动把 Babylon.js 9.40.0 与 environmentSpecular.env 下载为本地 assets，保证离线运行。视觉效果偏手绘风格化机械雕塑：青色能量球/Glow/点光，金属环、装甲板、铆钉、齿轮与双陀螺仪。自动 QA 四视图 `ok:true, issues:[]`，115 meshes、无效网格0。它说明短而开放的需求能快速得到完整且可运行的结果，但复杂度和美术深度不能与长程建筑/机械鲸题等同。

## ⏱ 原始时间线（逐轮求和与 DSH 对账）

| Turn | 这一轮做了什么 | 起 → 止 | 墙钟 | 回复 | 工具 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 单轮短提示直出：18条回复/24次工具调用完成 index.html，下载 Babylon.js 与环境贴图到 assets 后自检交付 | 17:32:23.432 → 17:33:37.563 | 74.131 秒 | 18 | 24 | 11,926 | completed |

> 墙钟为首轮到末轮的真实跨度，含模型、工具、压缩/编排及恢复间隔。 token 统计来自原始 `assistant/message.usage`，与 DSH `sessionStats/tokenUsage` 一致。

## 📝 原始提示词（全文，未删改文字）

规范文件：[../../prompts/energy-core-v1.md](../../prompts/energy-core-v1.md)；哈希见上。

````text
使用 Babylon.js 制作一个有金属质感的机械能量核心，支持旋转观察，提供完整可运行的网页。
````

## 🖼 效果预览

### 20261228-007-energy-core-default.png

![docs/screenshots/20261228-007-energy-core-default.png](../../../docs/screenshots/20261228-007-energy-core-default.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 193,095 bytes · SHA-256 `09364fca708a18ec…`

### 20261228-007-energy-core-detail.png

![docs/screenshots/20261228-007-energy-core-detail.png](../../../docs/screenshots/20261228-007-energy-core-detail.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 364,533 bytes · SHA-256 `bb1e9ef3e122912c…`

## 🧩 验证、边界与归属

- **生成模型**：Qwen4 35B A3B · Basalt NVFP4，本地 Basalt v0.11.0 / `http://127.0.0.1:8088/v1`。生成时实际在线：原始会话成功响应全部 `provider=basalt, model=qwen4`。审计时 DSH health 记录为不可达/进程未运行；权重 32.02 GiB、运行时与历史日志仍在本机。
- **生成时调参**：reasoningEffort `high` → high，harness preset `basalt-adaptive`，maxTokens 32768，上下文 131072；temperature/top_p/top_k 原始事件未捕获，全部为 null。
- **独立复测**：发布阶段（DeepSeek 会话）用 HeadlessChrome 159 + RTX 5070 Ti 硬件 ANGLE D3D11，1600×1000 加载公开副本：HTTP 200，rAF 234.36 fps，平均帧间隔 4.27 ms，p95 4.90 ms。 该结果是下游渲染复测，不计作 Qwen4 生成成绩。
- **生成阶段自动 QA**：`ok=true`，`issues=[]`；视图 default:115 meshes/114 active，side:115 meshes/114 active，detail:115 meshes/81 active，mobile:115 meshes/85 active；警告：default: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；mobile: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；`manualReviewRequired=true`。
- **产物归属**：basalt/qwen4 · 本地千问4 35B · Qwen4 35B A3B · Basalt NVFP4；发布阶段处理：DeepSeek 发布会话：原样复制、归档、独立复测/截图、写模型卡；生成源码零改动。。
- **边界**：短提示任务范围窄，不能与超长建筑/雕塑题按同一难度直接比较。
- **边界**：QA 报告由 basalt-qa 生成，默认/移动等仅自动验证网格有效性/渲染，不等同人工美术满分。

- **原始记录**：[record.json](record.json) · [experiments/COMPARISON.md](../../COMPARISON.md) · [在线评测场](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) · [返回首页](../../../README.md)。
