# 🏟 本地模型前端极限评测场 · Local Model Frontend Arena

**把本地大语言模型放进真实前端工程里压测：不同提示词、不同 Three.js / React Three Fiber / Babylon.js 技术栈、不同推理档位与代理预设，记录原文提示词、真实耗时、tokens、调试过程、失败与最终可玩预览；并为公开平台同题对照保留统一席位。**

[![Local Model](https://img.shields.io/badge/本地模型-Qwen4_35B_A3B_·_Basalt_NVFP4-8a5cf6?style=for-the-badge)](#-被测对象与硬件)
[![Runs](https://img.shields.io/badge/已登记_Run-9_轮真实生成-1f6feb?style=for-the-badge)](#-九轮总表)
[![Prompts](https://img.shields.io/badge/提示词-8_个版本_·_全部原文公开-f0a030?style=for-the-badge)](#-提示词原文库)
[![Live Ledger](https://img.shields.io/badge/🧪_在线评测场-带预览与对比-2ea44f?style=for-the-badge)](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)
[![License MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

> **这不是某一个 3D 项目的展示仓库，而是一份持续增长的本地模型前端能力极限测试报告。**
> 主角是**运行在本机的千问4 35B**（`basalt/qwen4`，显示名 **Qwen4 35B A3B · Basalt NVFP4**，Basalt v0.11.0）；Three.js、React Three Fiber、Babylon.js 只是它被要求使用的不同前端/3D 底座。
>
> 当前快照：**9 轮 / 1 个本地模型 / 8 道提示词 / 3 套图形技术栈**；累计输出 **7,649,239 tokens**，墙钟合计 **20 小时 16 分 48 秒**。从 49 字符一句话到 1,512 字符的“收藏级机械鲸”极限需求，最快 74 秒交付，最慢一轮 **13 小时 32 分**。

## 📌 一分钟看懂

| 维度 | 事实 |
| --- | --- |
| **测什么** | 本地 LLM 的前端 / 实时 3D 生成极限：产品展示、浪漫主义雕塑、微缩工坊、可漫游街区、数字孪生、PBR 材质配置器；既记录成功，也记录中止、RAM 中断、max-tokens 失控、依赖安装慢、长程成本膨胀 |
| **模型与硬件** | 所有生成主体均为本机 `basalt/qwen4` · **Qwen4 35B A3B · Basalt NVFP4** · Basalt v0.11.0 · 权重 32.02 GiB；Windows 11 专业工作站版，RTX 5070 Ti，16 逻辑处理器。生成时走本机回环 `127.0.0.1:8088`，不是云端 API |
| **为什么不是“跑分文章”** | 每一轮都从原始 zstd 会话逐条复算时间线、tokens、回复/工具调用和错误，提示词逐字原文公开并校验 SHA-256；结果与人工评分分开，未评分保持 `null` |
| **最关键的对照** | `mechwhale-v1` 同一 75 行原文：`max` 档首测 **13h32m56s / 5,175,520 tokens / 撞 32K max-tokens**；`high` 档复测 **1h23m17s / 417,668 tokens / 全过程完成**。输出约少 **91.9%**、墙钟约少 **89.6%** |
| **公开平台对照** | 规则已落地：[PUBLIC-PLATFORM-PROTOCOL.md](experiments/PUBLIC-PLATFORM-PROTOCOL.md)。审计所有工作区后，**公开平台同题实测为 0 条**；面板明示占位，不用通用营销数字或不同题结果冒充对照 |
| **原始资料在哪** | 提示词：[experiments/prompts/](experiments/prompts/)；每轮记录/模型卡：[experiments/runs/](experiments/runs/)；自动对比：[COMPARISON.md](experiments/COMPARISON.md)；在线面板：<https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html> |

---

## 🖼 九轮效果预览墙

均为真实生成物运行画面；可点击每张下方链接打开在线可玩副本。截图既有生成阶段自带 QA，也有发布阶段对最终公开副本的独立硬件实拍，具体来源写在各 Run 模型卡。

| | | |
| :---: | :---: | :---: |
| <img src="docs/screenshots/hero-dusk.png" width="340" alt="Run001 铁匠街"><br>**#001 · 铁匠街**<br>Three.js 可漫游街区 · 240 fps | <img src="docs/screenshots/20261227-002-emberforge-forge.png" width="340" alt="Run002 余烬铁匠铺"><br>**#002 · 余烬铁匠铺 EMBERFORGE**<br>Three.js 12×12m 微缩工坊 · 237.53 fps | <img src="docs/screenshots/20261227-003-speaker-showcase.png" width="340" alt="Run003 AURORA X1"><br>**#003 · AURORA X1 音箱**<br>Babylon.js HDR/PBR/反射 · 102.6 秒 |
| <img src="docs/screenshots/20261227-004-r3f-product-showcase.png" width="340" alt="Run004 Aurora Boom"><br>**#004 · Aurora Boom 产品页**<br>React Three Fiber + GLB · 换源后完成 | <img src="docs/screenshots/20261227-005-mechwhale-bow.png" width="340" alt="Run005 机械鲸 max"><br>**#005 · 机械鲸 MACHAENA CETUS**<br>Babylon.js · max 档 · 13h32m 极限长程 | <img src="docs/screenshots/20261228-006-leviathan-side.png" width="340" alt="Run006 Leviathan Machina high"><br>**#006 · Leviathan Machina**<br>同一提示词 · high 档 · 1h23m 复测 |
| <img src="docs/screenshots/20261228-007-energy-core-default.png" width="340" alt="Run007 机械能量核心"><br>**#007 · MECHANICAL ENERGY CORE**<br>49 字符短提示 · 74 秒 · 离线可跑 | <img src="docs/screenshots/20261228-008-pump-twin-default.png" width="340" alt="Run008 泵机热感数字孪生"><br>**#008 · TURBINE–PUMP UNIT 07**<br>热感 emissive/线框脉冲 · RAM 中断后恢复 | <img src="docs/screenshots/20261228-009-studio-lamp-metal.png" width="340" alt="Run009 暗棚台灯配置器"><br>**#009 · STUDIO LAMP 配置器**<br>PBR 材质实例切换 · 真实点击交互验证 |

更多细节图：Run #005 的 [头部特写](docs/screenshots/20261227-005-mechwhale-head.png) / [背脊俯视](docs/screenshots/20261227-005-mechwhale-dorsal.png)；Run #006 的 [默认](docs/screenshots/20261228-006-leviathan-default.png) / [就绪态](docs/screenshots/20261228-006-leviathan-ready.png)；#007 的 [能量球特写](docs/screenshots/20261228-007-energy-core-detail.png)；#008 的 [热感特写](docs/screenshots/20261228-008-pump-twin-detail.png)；#009 的 [默认暗棚态](docs/screenshots/20261228-009-studio-lamp-default.png)。

---

## 🏁 九轮总表

**统一模型**：`basalt/qwen4` · Qwen4 35B A3B · Basalt NVFP4 · Basalt v0.11.0 · `maxTokens=32768` · 原始请求上下文 `131072` · `temperature/top_p/top_k` 未捕获 → `null`。  
**口径**：墙钟为原始 `turn/start → turn/end` 真实跨度；输出 tokens 含 reasoning/工具调用参数；tok/s 是 DSH `decodeTokens/decodeMs` 整段均值；产物 fps 是发布阶段对公开副本的硬件 WebGL 复测（约3秒单次 rAF），**不是模型生成速度**。

| Run | 题目 · 提示词 ID / 字数 | 技术栈 · 推理档位 / preset | 墙钟 | 输出 tokens | 解码 tok/s | 回复 / 工具 | 结果与关键过程 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| **★ #001** | 铁匠街 · 可漫游街区<br>`tiejiangjie-v1` · 2,953 字 | Three.js r169 + Vite · `max` / standard | 42 分 05.6 秒 | 312,075 | 288.3 | 214 / 291 | 首轮34分02秒（RAM guard 中断2次后恢复）；后续做成单文件；发布阶段另加 GPU 诊断。**发布加固后 240 fps** |
| **#002** | 余烬铁匠铺 EMBERFORGE · 12×12m 微缩工坊<br>`emberforge-v1` · 2,387 字 | Three.js r180 原生 ESM · `max` / standard | 3 小时 44 分 54.9 秒 | 1,452,524 | 303.73 | 632 / 1,031 | 9 轮自动 goal 全完成；修 NaN 网格/语法/挂点/穿模；原样最终代码独立复测 **237.53 fps** |
| **#003** | AURORA X1 未来桌面音箱<br>`speaker-showcase-v1` · 170 字 | Babylon.js CDN · `max` / standard | 1 分 42.6 秒 | 13,493 | 271.87 | 10 / 9 | 单轮直出单 HTML；PBR/HDR/反射/三点光/Bloom。依赖外网 CDN，**216.24 fps** |
| **#004** | Aurora Boom R3F 产品展示页<br>`r3f-product-v1` · 201 字 | React Three Fiber + Vite + GLB · `max` / standard | 18 分 19.65 秒 | 92,978 | 261.17 | 29 / 53 | 首轮装依赖过久被用户中止；换国内源后修构建权限并完成。发布副本仅做托管路径适配，**228.21 fps** |
| **#005** | 机械鲸 · 博物馆收藏级蒸汽朋克雕塑<br>`mechwhale-v1` · 1,512 字 | Babylon.js 9.40 本地 · **`max` / standard** | **13 小时 32 分 56.35 秒** | **5,175,520** | 306.61 | **1,617 / 2,588** | **极限压力样本**：1,297 请求、2,885 compaction；turn5 撞 `max-tokens=32768` 后约 2h54m 恢复；大量法线/绕序/拾取/穿模修复；最终完成但成本与输出失控显著。**126.24 fps** |
| **#006** | Leviathan Machina · 同一机械鲸题复测<br>**同一 `mechwhale-v1`** · 1,512 字 | Babylon.js 9.40 本地 · **`high` / standard** | **1 小时 23 分 17.21 秒** | **417,668** | 287.37 | 227 / 327 | 同一规范原文只降 reasoning；4 轮 goal 全完成；修 file:// XHR、法线、齿轮相位、smoke 桩；241帧/483 meshes/104,872顶点零 problem。**100.64 fps** |
| **#007** | MECHANICAL ENERGY CORE<br>`energy-core-v1` · **49 字** | Babylon.js 9.40 本地 · `high` / **basalt-adaptive** | 74.131 秒 | 11,926 | 323.81 | 18 / 24 | 最短提示直出约900行；主动 vendor 资源保证离线；QA 四视图 ok/issues[]，115 meshes/0 无效网格。**234.36 fps** |
| **#008** | TURBINE–PUMP UNIT 07 热感数字孪生<br>`pump-twin-v1` · 750 字 | Babylon.js 9.40 本地 · `high` / **basalt-adaptive** | 27 分 37.69 秒 | 110,229 | 328.41 | 63 / 87 | turn1 因 RAM 低水位中止；等待16m44.7s恢复完成；emissive 热感/异常wireframe脉冲/Glow/pipeline，QA 62 meshes 两警告保留。**129.02 fps** |
| **#009** | STUDIO LAMP 暗棚 PBR 配置器<br>`studio-lamp-v1` · 887 字 | Babylon.js 9.40 本地 · `high` / **basalt-adaptive** | 4 分 40.59 秒 | 62,826 | 309.24 | 35 / 60 | 预实例四类PBR材质、scene.pick 暖高亮、替换实例非clone；模型自写 Playwright 验证真实点击；QA 6 meshes/ok。**199.19 fps** |

> 上表与 [experiments/COMPARISON.md](experiments/COMPARISON.md) 同源，均由 `npm run bench:sync` 从 9 份 `record.json` 自动生成。[在线面板](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) 另有每轮卡片、跨提示词事实表、同题分组与公开平台席位。

---

## 🐋 重点对照：同一道机械鲸题，`max` vs `high`

这是台账里目前唯一一组**同一原文、同一模型、同一量化、同一运行时、同一 standard 预设、同一 maxTokens/上下文**的重复测试。原始日志里 max 轮正文为 LF、high 轮为 CRLF；规范化换行后 75 行 / 1,512 字符逐字相同，共用 [experiments/prompts/mechwhale-v1.md](experiments/prompts/mechwhale-v1.md)，SHA-256 `b497029d…8be5`。变量是 `reasoningEffort`，以及不可控的随机采样/时段资源状态。

| 指标 | Run #005 · `max → xhigh` | Run #006 · `high → high` | 变化（仅该题本次观测） |
| --- | ---: | ---: | ---: |
| 墙钟 | 13 h 32 min 56.347 s | 1 h 23 min 17.207 s | **−89.76%**（约 9.76 倍更快） |
| 输出 tokens | 5,175,520 | 417,668 | **−91.93%**（约 12.39 倍更少） |
| 未缓存输入 tokens | 72,851,135 | 11,051,300 | −84.83% |
| 缓存读取 tokens | 19,056,838 | 1,567,101 | −91.78% |
| 平均解码 tok/s | 306.61 | 287.37 | −6.27%（吞吐接近同一量级） |
| 模型回复 / 工具调用 | 1,617 / 2,588 | 227 / 327 | 分别 −85.96% / −87.36% |
| 模型时间 `llmMs` | 22,625,104 ms（6h17m） | 2,473,628 ms（41m13s） | −89.07% |
| 工具时间 `toolMs` | 1,801,111 ms（30m01s） | 133,503 ms（2m13s） | −92.59% |
| 异常 | turn5 撞 32768 **max-tokens**；36KB 调试泄漏进可见输出；约2h54m 后才恢复 | 4 轮全部 completed；无 max-tokens；最终 smoke 241帧/483 meshes/104,872顶点零 problem | max 档本次显著更不稳、更贵 |
| 交付命名 | **机械鲸 · MACHAENA CETUS**（`E:\test\mechanical-whale`） | **Leviathan Machina**（`E:\test1\whale`） | 不同实现，不是同一代码重跑 |

**能得出的结论**：在这道极端装饰/几何题上，`max` 档首测出现了严重的 token、时间与上下文压缩膨胀，且中途撞上限/输出行为异常；`high` 档复测在保持相近解码速度的同时用约十分之一的时间和 tokens 完成，并通过自己的冒烟验证。  
**不能过度外推的结论**：这是单次观测、不是多随机种子严格 A/B；不同档位可能触发完全不同的实现路线；人工美术/交互质量尚未统一评分（两轮均为 `null`）；不能仅凭这一题断言所有前端任务都应关闭 max。  
详细证据：[Run #005 模型卡](experiments/runs/20261227-005-basalt-qwen4-mechwhale/README.md) · [Run #006 模型卡](experiments/runs/20261228-006-basalt-qwen4-leviathan-high/README.md) · [原始记录 #005](experiments/runs/20261227-005-basalt-qwen4-mechwhale/record.json) / [#006](experiments/runs/20261228-006-basalt-qwen4-leviathan-high/record.json)。

---

## ⏱ 速度、成本与稳定性：从九轮数据能看到什么

- **解码吞吐相当稳定，任务耗时差异巨大**：9 轮平均解码约 **261–328 output tokens/s**，都在同一档；但墙钟从 74 秒到 13.5 小时、输出从 1.2 万到 517 万 tokens。耗时主要不是“每个 token 慢”，而是模型是否陷入长程探索、工具调试、上下文压缩与重复验证。
- **提示词长度不是耗时唯一因素**：49 字符能量核心 74 秒完成；170 字符音箱 102.6 秒；但 1,512 字符机械鲸可跑 13.5 小时。高密度“收藏级/无破面/真实厚度/禁止简单几何”等约束会显著拉长自我验证循环。
- **max 档在复杂长程任务上有明显风险**：机械鲸 `max` 轮的输出 tokens 是 `high` 轮的 12.39 倍，撞一次 32K 输出上限，并产生 2,885 个 compaction 事件；但 max 也在短提示/中等题上交付良好（#003/#007 是 high，baseline #001/#002 是 max 完成）。不能简单说 max 永远差或永远好。
- **basalt-adaptive 预设的初步观测**：#007/#008/#009 使用 `high + basalt-adaptive`，输出分别 1.2万/11万/6.3万 tokens，墙钟 74秒/27分37秒/4分41秒（#008 还含约16分45秒 RAM 等待）；产物均零 pageerror 通过 QA。样本仅3题，不足以宣称统计显著，但显示预设/档位对控制上下文开销很关键。
- **工程摩擦是真实能力的一部分**：#004 依赖安装过久被用户中止后换源修复；#005 `max-tokens` 与输出失控；#008 RAM guard 中断；#001 两次 RAM guard；#009 模型自己写交互探针验证，而非只交截图。失败/等待都保留在时间线与成本里。
- **“能跑”不等于“美术达标”**：多数产物在 RTX 5070 Ti 上 100–240 fps 流畅，但暗部过暗（#006/#009）、霓虹过曝/风格偏差（#008）、结构/材质是否达到收藏级，需要统一人工 Rubric；当前全部未评分 `null`。

---

## 🆚 与公开平台对比：规则、席位与当前事实

目标不是只做本地模型自嗨，而是把**公开平台（ChatGPT、Claude、Gemini、Grok、DeepSeek、通义千问、Kimi、豆包等）的同题前端生成结果**放进同一套证据口径。完整协议见 **[experiments/PUBLIC-PLATFORM-PROTOCOL.md](experiments/PUBLIC-PLATFORM-PROTOCOL.md)**。

| 对照要求 | 本仓库怎么保证 |
| --- | --- |
| 同题 | 用相同 `prompt.id@version` + `prompt.sha256`；机械鲸等原文全部公开，平台若截断/改写/系统预置增强必须标注，不能算同题单变量 |
| 时间 | 从原始提示词到最终可打开产物的墙钟；排队/限流/人工多轮单列。平台若只公布“生成秒数”另记，不混本地含工具执行的墙钟 |
| 用量/成本 | 只填平台官网或 API 实际公布的 tokens；未公布写 `null`，不把订阅套餐硬折算等价 tokens；本地 tokens 是 API 用量口径含 reasoning/工具参数，也不直接等同平台计费口径 |
| 过程 | 多轮、拒答、截断、重试、人工追加提示全部如实记；本地原始日志/工具调用/错误已经逐轮公开聚合，公开平台保留可见对话/最终代码/截图 |
| 预览 | 本地每轮有真实可玩 demo；公开平台产物若只在临时沙盒，归档当时的原始分辨率截图/录屏/可用链接与访问日期，不拿过期链接或宣传视频顶替 |
| 质量 | 同一人工 0–5 Rubric：指令覆盖、视觉、交互、代码质量、鲁棒性；生成模型和发布脚本不自打分；未评保持 `null` |

**当前证据审计结果**：`E:\test` 与 `E:\test1` 中本轮新增的 7 个生成会话全部是本地 `basalt/qwen4`；DSH 里还有使用公开模型的其它会话，但内容是本地启动器/上下文预算/预设优化，**不是同一前端提示词的生成物**，因此未拿来凑数。**公开平台同题实测 = 0 条**，在线面板「公开平台对照席位」明确显示 0 与所需字段；schema/validator 已支持 `remote-api / public-api / public-web`、未公布 `outputTokens=null`。以后录入真实公开平台同题记录，它会自动加入同提示词分组与公开平台表，无需改展示代码。

> 不伪造对比、不引用无法核实的营销跑分。公开平台真实对照需要实际把同一原文交给对应平台并保留证据；证据未到之前，空白本身就是诚实的数据。

---

## 🔬 九轮逐项速读（原文提示词 · 时间 · 过程 · 预览）

每轮完整机器记录在 [experiments/runs/](experiments/runs/)；下面每轮附原文提示词文件、专属模型卡（全文提示词、逐轮时间线、截图来源、限制）。在线可玩链接格式为 `https://zhaijinzhou.github.io/local-model-frontend-arena/demos/<runId>/`。

### ★ Run #001 · 铁匠街 Blacksmith Street
- **提示词**：[tiejiangjie-v1.md](experiments/prompts/tiejiangjie-v1.md)，2,953 字符 / 171 行，2026-12-27 13:37:05；SHA-256 `1eb73d94…fef`。要求 80×100m 可漫游街区、完整建筑/室内锻造/植被/材质/昼夜/交互。
- **耗时/用量**：首轮 turn1–3 墙钟 **34 分 02.193 秒**（有效尝试33分07.8s + RAM guard 等待54.4s；2次中断）；turn4 再用98.9s修成单文件；全5轮总跨度42分05.595s，输出312,075 tokens，平均解码288.3 tok/s，模型回复214/工具291。
- **过程**：本地 Qwen4 从空目录写 24 个源码文件，首次Vite构建通过；中途RAM低水位中断恢复，修merge几何、光照、输入门控、统计口径；后由 DeepSeek 发布阶段补 GPU启动器/诊断/真实HUD（不计入Qwen4原始成绩）。
- **产物/预览**：本机 `E:\test`，离线单文件 `铁匠街.html`；在线基线 [demos 根入口](https://zhaijinzhou.github.io/local-model-frontend-arena/)。[完整基线模型卡（归档）](RUN-001-BASELINE.md) · [record.json](experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json)。

### Run #002 · 余烬铁匠铺 EMBERFORGE
- **提示词**：[emberforge-v1.md](experiments/prompts/emberforge-v1.md)，2,387 字符 / 129 行，16:25:48 下达；SHA-256 `189d9674…83e87`。12×12m收藏级暗夜工坊：锻造炉、蓝紫瓦顶、灯串、烟囱、武器/工具/庭院叙事细节。
- **耗时/用量**：墙钟 **3h44m54.918s**；9轮自动goal全部completed；输出 **1,452,524 tokens**，平均解码303.73 tok/s，632回复/1,031工具调用。
- **过程**：模型自行定位NaN网格（数组scale）、修复挂点/语法/穿模，多次读图自检；最终交付12个原生ESM模块（约4,642行）+vendored three r180，无构建器无外链资源。发布阶段零源码改动，仅原样复制、截图与硬件复测。
- **产物/预览**：[Run #002 模型卡](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md) · [在线玩 EMBERFORGE](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/) · [record.json](experiments/runs/20261227-002-basalt-qwen4-emberforge/record.json)。

### Run #003 · AURORA X1 科技产品展示
- **提示词**：[speaker-showcase-v1.md](experiments/prompts/speaker-showcase-v1.md)，170 字符 / 11 行。Babylon.js 未来桌面音箱：ArcRotateCamera、HDR+PBR、柔反射地面、三点光/接触阴影、自动旋转、Bloom、深色科技风。
- **耗时/用量**：**1分42.6秒**，10回复/9工具调用，输出13,493 tokens，平均解码271.87 tok/s；单轮 completed。
- **过程/产物**：单文件 `speaker-showcase.html` 直出，拉丝金属、石墨机身、冲孔 DynamicTexture、发光环。依赖 cdn.babylonjs.com 与 HDR 资产，并非离线自包含；发布阶段有网硬件复测可见完整渲染，单次rAF216.24fps（唯一console404为favicon）。
- **模型卡/预览**：[Run #003 README](experiments/runs/20261227-003-basalt-qwen4-speaker/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-003-basalt-qwen4-speaker/)。

### Run #004 · Aurora Boom React Three Fiber 产品页
- **提示词**：[r3f-product-v1.md](experiments/prompts/r3f-product-v1.md)，201 字符 /10行：Canvas、Environment studio、OrbitControls、ContactShadows、GLB、Float、Html参数卡、配色面板。后续用户反馈「装5分钟没完，换国内源」记入过程。
- **耗时/用量**：首轮开始→交付 **18分19.65秒**（turn1 518.2s被用户中止；turn2 565.6s完成；另有一次0输出中断0.157s不计入），输出92,978 tokens，平均解码261.17tok/s，29回复/53工具调用。
- **过程/产物**：R3F8+drei9+three r169+Vite5，使用Khronos BoomBox GLB示例资产；首轮卡npm依赖，用户要求换源后模型写 `.npmrc`/`vite.config.js` 修复esbuild临时目录权限，625模块构建通过。公开可玩副本由发布阶段仅重写根绝对URL前缀适配Pages子路径，源码/场景逻辑未改；源码归档在run目录 `source/`。HDR预设首次需联网。
- **模型卡/预览**：[Run #004 README](experiments/runs/20261227-004-basalt-qwen4-r3f-product/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-004-basalt-qwen4-r3f-product/)。

### Run #005 · 机械鲸 MACHAENA CETUS（max 档极限长程）
- **提示词**：[mechwhale-v1.md](experiments/prompts/mechwhale-v1.md)，1,512字符/75行：博物馆收藏级原创奇幻机械鲸，数十块贴合曲率装甲、机械眼/下颌/胸鳍尾鳍、可见能源核心、管线/灯笼/护符、PBR/顶点色/自定义Shader、动态悬浮/鳍尾/齿轮/蒸汽，严禁简单几何堆砌。与#006共用规范原文。
- **耗时/用量**：**13h32m56.347s**；输出 **5,175,520 tokens**；平均解码306.61tok/s；**1,617回复/2,588工具调用**；llmMs6h17m、toolMs30m，其余约6h45m含RAM/编排/长间隔；1297个请求头，2885个compaction start/end、2056 summary。
- **过程**：9个goal轮次；turn1-4通宵长任务，反复写探针/验证法线绕序，修NaN/Geometry包装/灯光/舱盖铰链/导管穿模/硬件显隐。turn5输出达到32768 **max-tokens**，大段调试文本进入可见回复，之后约2h54m才恢复turn6；最终13:18:45标记goal complete、13:19:11结束。完成但成本、稳定性、输出洁癖均暴露严重问题，是极限压力负样本。
- **模型卡/预览**：[Run #005 README](experiments/runs/20261227-005-basalt-qwen4-mechwhale/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-005-basalt-qwen4-mechwhale/)。

### Run #006 · Leviathan Machina（同一机械鲸提示词，high 档复测）
- **提示词**：[mechwhale-v1.md](experiments/prompts/mechwhale-v1.md) 同一原文，规范化后逐字相同；原始日志CRLF仅换行差异。模型same，`standard`预设同，`maxTokens=32768`同，唯一主动变量 `reasoningEffort max→high`。
- **耗时/用量**：**1h23m17.207s**；输出 **417,668 tokens**；平均解码287.37tok/s；227回复/327工具调用；4轮全部completed，无max-tokens。
- **过程**：写出Leviathan Machina，14个原生JS模块（修file:// XHR限制加本地serve、matrix法线、齿轮相位、smoke Canvas2D桩等）；最终冒烟241帧、483 meshes(active351)、104,872 vertices/499,158 indices、36材质/19贴图/5灯，problems NONE，goal complete。相对#005输出少约91.9%、墙钟少约89.6%；严格结论仅限该题这次。
- **模型卡/预览**：[Run #006 README](experiments/runs/20261228-006-basalt-qwen4-leviathan-high/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-006-basalt-qwen4-leviathan-high/)。

### Run #007 · MECHANICAL ENERGY CORE（49 字符短提示）
- **提示词**：[energy-core-v1.md](experiments/prompts/energy-core-v1.md)：「使用 Babylon.js 制作一个有金属质感的机械能量核心，支持旋转观察，提供完整可运行的网页。」49字符/1行。
- **耗时/用量**：**74.131秒**；18回复/24工具调用；输出11,926 tokens；平均解码323.81tok/s；`high + basalt-adaptive`。
- **过程/产物**：单轮直出 index.html，并主动vendor Babylon9.40与环境贴图到assets，完全离线；青色脉动能量球/Glow、六经线约束笼、金铜双陀螺环、赤道装甲/铆钉/齿轮、四种PBR金属。QA四视图 ok:true issues:[]，115 meshes active114/81、invalid0；主壳径向法线未自动核验warning保留。发布硬件复测234.36fps。
- **模型卡/预览**：[Run #007 README](experiments/runs/20261228-007-basalt-qwen4-energy-core/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-007-basalt-qwen4-energy-core/)。

### Run #008 · TURBINE–PUMP UNIT 07 工业热感数字孪生
- **提示词**：[pump-twin-v1.md](experiments/prompts/pump-twin-v1.md)，750字符/7行：极暗蓝黑底、低角度ArcRotateCamera、PBR emissive热感冷青→品红→橙红、异常wireframe Shader脉冲、GlowLayer64/0.8、30Hz数据映射、材质预热不重建、DefaultRenderingPipeline bloom0.1+色散。
- **耗时/用量**：墙钟 **27m37.69s**；输出110,229 tokens；平均解码328.41tok/s；63回复/87工具调用；`high + basalt-adaptive`。其中turn1 73.644s后被宿主RAM guard中止（1266MiB free<2048MiB），等待约16m44.7s后goal resume，turn2 579.341s完成；有效尝试约10m52.985s。
- **过程/产物**：模型先核对Babylon真实API，后完成单HTML约590行+本地vendor assets，30Hz热感调色板/异常脉冲/仪表盘。QA四视图 ok:true issues:[]，62 meshes/active54、invalid0；报告保留主壳径向法线warning/manual_review_required。强霓虹效果见仁见智，硬件复测129.02fps。
- **模型卡/预览**：[Run #008 README](experiments/runs/20261228-008-basalt-qwen4-pump-twin/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-008-basalt-qwen4-pump-twin/)。

### Run #009 · STUDIO LAMP 暗色摄影棚 PBR 配置器
- **提示词**：[studio-lamp-v1.md](experiments/prompts/studio-lamp-v1.md)，887字符/5行：fov0.6长焦暗棚，一暖白方向主光1.2+冷蓝点轮廓0.6+半球0.15，地面metallic0.8/roughness0.25弱反射；每部件4种预实例PBR材质（metallic/roughness/clearCoat差异），scene.pick命中只用暗暖emissive+GlowLayer0.3高亮，切换直接换材质实例非clone。
- **耗时/用量**：**4m40.59s**；输出62,826 tokens；平均解码309.24tok/s；35回复/60工具调用；`high + basalt-adaptive`；单轮completed。
- **过程/产物**：index+CSS+JS+vendored Babylon离线可跑；模型自写 `interact_test.py`（Playwright）用真实鼠标点击验证选中/拉丝金属更换/循环/取消，产出3张交互截图。视觉QA多轮修部件堆叠、金属角度、轮廓灯范围、地面入画；最终QA ok/issues[]，6 meshes、invalid0，保留径向法线warning。暗棚刻意很暗且结构简化，能力亮点在约束遵循与可测交互；硬件复测199.19fps。
- **模型卡/预览**：[Run #009 README](experiments/runs/20261228-009-basalt-qwen4-studio-lamp/README.md) · [在线玩](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-009-basalt-qwen4-studio-lamp/)。

---

## 🔎 过程证据与数据可信度

- **提示词不是摘要**：[experiments/prompts/](experiments/prompts/) 共8份原文；均从原始用户输入或首个 `goal.objective` 提取，只做 CRLF→LF 规范化（能逐字相同对齐），记录 SHA-256/字符/行/bytes；`PROMPT.md` 是Run #001最初原文副本。每轮详细模型卡内嵌全文。
- **时间是实测**：对 zstd 原始事件流逐条解析 `turn/start|end`、`assistant/message.source/usage`、`tool/call`、`goal/change`、`compaction/*`、错误原因；与 DSH `sessionStats/tokenUsage` 对账。墙钟包括失败与等待，`llmMs/toolMs/decodeMs` 拆开列出；未捕获的采样超参不猜。
- **输出 tokens 口径**：模型 API 返回的 usage，含 reasoning 与工具调用参数，不等于最终代码体积或平台计费 token；`tok/s` 是 decode 吞吐，不是渲染 fps。
- **模型归属**：所有9轮实际成功响应 provider `basalt` / model `qwen4`，本地服务。模型权重32.02 GiB、运行时、完整会话日志（Run#005单日志约88.44 MiB压缩）只留本机，不整份上传；公开的是用户原始提示词、聚合统计、生成物与截图。
- **生成 vs 发布改动**：Run#001发布阶段做过GPU启动器/真实帧率HUD；Run#004为GitHub Pages子路径只重写相对URL前缀；其余生成代码/HTML/vendor原样发布。两者均在记录里标注 `finalArtifactHasPostGenerationChanges` 与 producer，不把发布测量或修复算作Qwen4原始成绩。
- **自动化校验**：`npm run bench:validate` 检查9个run目录/ID唯一、prompt文件哈希/字符/行/bytes、时间线输出tokens求和、rubric0–5/null、产物路径/哈希等；`npm run bench:sync` 自动重建 [experiments/index.json](experiments/index.json)、[COMPARISON.md](experiments/COMPARISON.md)、[在线面板](docs/benchmark.html)。

---

## 🗂 仓库结构

```text
.
├─ README.md                         # ★ 本评测总览 / 九轮结果 / 公开平台对照规则入口
├─ RUN-001-BASELINE.md               # Run #001 原始详细模型卡归档（铁匠街）
├─ PROMPT.md                         # Run #001 原始提示词
├─ docs/
│  ├─ index.html                     # Run #001 在线基线（铁匠街，保持可用）
│  ├─ benchmark.html                 # ★ 在线评测场（自动生成：Run卡片/事实表/同题对照/公开平台席位）
│  ├─ demos/
│  │  ├─ 20261227-002-…emberforge/      # Run #002 原生 ESM 微缩工坊
│  │  ├─ 20261227-003-…speaker/         # Run #003 AURORA X1
│  │  ├─ 20261227-004-…r3f-product/     # Run #004 R3F 构建（托管相对路径适配）
│  │  ├─ 20261227-005-…mechwhale/       # Run #005 机械鲸 max 原始项目
│  │  ├─ 20261228-006-…leviathan-high/  # Run #006 同一题 high 复测
│  │  ├─ 20261228-007-…energy-core/     # Run #007 机械能量核心
│  │  ├─ 20261228-008-…pump-twin/       # Run #008 热感数字孪生
│  │  └─ 20261228-009-…studio-lamp/     # Run #009 暗棚台灯配置器
│  ├─ screenshots/                   # 9轮真实截图（命名带日期/Run；另有历史基线图）
│  ├─ generation-record.json         # Run #001原始审计归档
│  └─ .nojekyll
├─ experiments/
│  ├─ README.md                      # 台账规范、六步新增、已登记9轮摘要
│  ├─ PUBLIC-PLATFORM-PROTOCOL.md    # ★ 公开平台同题对照协议（当前0条，不虚填）
│  ├─ COMPARISON.md                  # 自动生成：9轮事实总表 / 8组同题 / 公开平台席位
│  ├─ index.json                     # 自动生成：机器可读索引
│  ├─ schema/run.schema.json         # JSON Schema（支持公开平台nullable tokens/public-web）
│  ├─ templates/                     # record/prompt模板
│  ├─ prompts/                       # ★ 8份提示词原文库（只增不改）
│  └─ runs/
│     ├─ 20261227-001-…tiejiangjie/       # record.json（详情见 RUN-001-BASELINE.md）
│     ├─ 20261227-002-…emberforge/        # record.json + README.md
│     ├─ 20261227-003-…speaker/           # record.json + README.md
│     ├─ 20261227-004-…r3f-product/       # record.json + README.md + source/（原始R3F源码/模型）
│     ├─ 20261227-005-…mechwhale/         # record.json + README.md
│     ├─ 20261228-006-…leviathan-high/    # record.json + README.md
│     ├─ 20261228-007-…energy-core/       # record.json + README.md + qa-report.json
│     ├─ 20261228-008-…pump-twin/         # record.json + README.md + qa-report.json
│     └─ 20261228-009-…studio-lamp/       # record.json + README.md + qa-report.json + interact_test.py
├─ scripts/experiments.mjs           # 零依赖：校验/索引/Markdown/在线面板
├─ scripts/make-single.mjs, launch-gpu.ps1   # Run #001 基线离线构建/GPU启动历史工具
├─ src/, index.html, package*.json, vite.config.js, 铁匠街.html … # Run #001 离线基线源码/产物
└─ LICENSE (MIT)
```

> 仓库从原名 `blacksmith-street` 更名为 **`local-model-frontend-arena`**：因为这里早已不只是铁匠街，而是9轮本地前端极限测试的合集。Run #001 仍是可玩的基准项目之一，不再代表整个主页。

## 🚀 在线入口

- **🧪 评测总面板**：<https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html>
- **Run #001 铁匠街基线**：<https://zhaijinzhou.github.io/local-model-frontend-arena/>
- **Run #002 余烬铁匠铺**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/>
- **Run #003 AURORA X1**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-003-basalt-qwen4-speaker/>
- **Run #004 Aurora Boom R3F**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-004-basalt-qwen4-r3f-product/>
- **Run #005 机械鲸 · max**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-005-basalt-qwen4-mechwhale/>
- **Run #006 Leviathan Machina · high**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-006-basalt-qwen4-leviathan-high/>
- **Run #007 MECHANICAL ENERGY CORE**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-007-basalt-qwen4-energy-core/>
- **Run #008 TURBINE–PUMP UNIT 07**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-008-basalt-qwen4-pump-twin/>
- **Run #009 STUDIO LAMP**：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-009-basalt-qwen4-studio-lamp/>

> 除 Run #003/#004 的 CDN/HDR 外部网络依赖外，其它 Babylon 项目均本地 vendor；R3F GLB 本地但 studio HDR 首次需联网；仅用静态HTTP服务器即可预览，无需构建（Run #004已给构建产物）。

## 🧾 新增测试 / 许可证

新增一轮：新提示词放 `experiments/prompts/`（旧文件不改）→ 新 `record.json` 按模板填实测 → `npm run bench:sync` → 新生成物放 `docs/demos/<runId>/`、截图放 `docs/screenshots/` → commit/push。公开平台同题结果按 [协议](experiments/PUBLIC-PLATFORM-PROTOCOL.md) 录入，不编数字。

[MIT](LICENSE) © 2026 zhaijinzhou · 模型权重/完整原始会话不公开；所有页面脚本/源码来自对应轮次实测审计。
