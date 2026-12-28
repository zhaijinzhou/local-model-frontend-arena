# ⚒ 铁匠街 · Blacksmith Street

**同一个本地千问4 35B，两道完全不同的提示词：一座可漫游的秋暮铁匠街，一座收藏级暗夜微缩工坊。**

[![Local Model](https://img.shields.io/badge/本地模型-Qwen4_35B_A3B_·_Basalt_NVFP4-8a5cf6?style=for-the-badge)](#-模型卡本地千问4-35b)
[![Run 001](https://img.shields.io/badge/Run_%23001_基线-42分05秒_·_312,075_tokens-1f6feb?style=flat-square)](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)
[![Run 002](https://img.shields.io/badge/Run_%23002_同模型不同题-3h44m55s_·_1,452,524_tokens-f0a030?style=flat-square)](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)
[![Runtime](https://img.shields.io/badge/产物实测-RTX_5070_Ti_·_240_/_237.5_FPS-2ea44f?style=flat-square)](#run-002)
[![Live Demo](https://img.shields.io/badge/▶_在线体验-GitHub_Pages-2ea44f?style=flat-square)](https://zhaijinzhou.github.io/local-model-frontend-arena/)
[![Benchmark Ledger](https://img.shields.io/badge/🧪_模型测试台账-可追加对比-8a5cf6?style=flat-square)](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)
[![License MIT](https://img.shields.io/badge/License-MIT-blue?style=flat-square)](LICENSE)

![铁匠街黄昏全景——最终发布版实机画面，右上角 HUD 显示 240 fps 与 NVIDIA GeForce RTX 5070 Ti](docs/screenshots/hero-dusk.png)

> ## ⚡ Run #001 基线 · 先把四件事说清楚
>
> | 你关心的 | 从原始生成日志查实的结果 |
> | --- | --- |
> | **这是什么模型？** | 生成主体是**运行在本机的千问4 35B**：DSH provider `basalt` / model `qwen4`，运行时显示名 **Qwen4 35B A3B · Basalt NVFP4**。它是本地代码生成大模型；Three.js 只是它写出的建模底座和运行载体。 |
> | **用的什么提示词？** | 用户于 **2026-12-27 13:37:05（北京时间）** 下达的原始提示词，正文 **2,953 字符 / 171 行**。全文原样收录在[下方](#-原始提示词全文未删改)，也有独立文件 [PROMPT.md](PROMPT.md)；SHA-256 `1eb73d94…fef`。 |
> | **花了多长时间？** | **首轮生成（turn 1–3）墙钟 34 分 02 秒**：其中有效尝试 33 分 07.8 秒，另 54.4 秒是宿主内存告警后的等待重试；期间经历 2 次中断。随后同一模型在 turn 4 用 98.9 秒修成可双击的单文件，`铁匠街.html` 创建于 **14:15:03**（距首次请求约 38 分钟）。包含最后调整窗口的 5 轮会话到 **14:19:10** 结束，总跨度 42 分 06 秒。 |
> | **东西都放哪儿？** | 生成产物：本机 **`E:\test\`**（`src/`、`index.html`、`dist/`、`铁匠街.html`、`scripts/make-single.mjs`）；线上：本仓库 + GitHub Pages；生成记录：`%USERPROFILE%\.dsh\sessions\--E-test--\session-9cbc6ab2-d9f7-4450-a079-598c843e5778\session.v4.jsonl.zstd`；模型与运行时：`C:\models\basalt\`。详见[产物在哪里](#-产物在哪里)与[本地部署状态](#-本地部署状态)。 |
>
> **归属说明**：场景源码主体、首次构建、单文件打包与原始 README 由本地 Qwen4 生成。后续另一次 DeepSeek 会话负责 GPU 排障/启动器、真实帧率 HUD、Pages 部署与本展示页整理；这些增补单独列出，不算作 Qwen4 的原始生成成绩。模型权重和完整原始日志不随仓库上传，本地保留。

## 🧪 实验与对比空间：以后测多少轮都往这里追加

这不是一次性的展示页，而是**持续累计的本地模型能力评测台账**。截至 2026-12-27 20:41 已登记 **2 条真实 Run**：`20261227-001` 基线 + `20261227-002` 同模型不同提示词。以后换模型、换量化、换推理调参、换提示词版本、甚至失败/中断的尝试，都各自新增一个不可变的 Run，**不覆盖基线、不手改对比表**。

| 入口 | 用途 |
| --- | --- |
| [🧪 在线测试台账](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) | 自动生成的对比面板：Run 卡片、同提示词并排表、预留维度；每新增一条记录自动多一行 |
| [experiments/README.md](experiments/README.md) | 实验规范：命名、六步新增流程、归属规则、口径、如何保存新 demo |
| [experiments/COMPARISON.md](experiments/COMPARISON.md) | 自动生成的 Markdown 对比表（与在线台账同源） |
| [experiments/index.json](experiments/index.json) | 自动生成的机器可读摘要索引，供面板/脚本消费 |
| [experiments/schema/run.schema.json](experiments/schema/run.schema.json) | 单轮记录 JSON Schema：模型、部署、推理调参、时间线、tokens、评价、产物 |
| [experiments/templates/record.template.json](experiments/templates/record.template.json) | 下一轮的空白记录模板；复制到 `experiments/runs/<runId>/record.json` 填写 |
| [experiments/prompts/](experiments/prompts/) | 提示词原文库：只增不改；`tiejiangjie-v1.md`（2,953 字符，80×100m 可漫游街区）与 `emberforge-v1.md`（2,387 字符，12×12m 收藏级微缩工坊） |
| [Run #001 规范记录](experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json) | ★ 基线：首轮/全五轮耗时、tokens、调参、产物、客观结果与待评分 rubric |
| [Run #002 规范记录](experiments/runs/20261227-002-basalt-qwen4-emberforge/record.json) · [模型卡](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md) | 同模型 / 不同提示词：原始提示词全文、9 轮耗时 3h44m54.918s、1,452,524 输出 tokens、632 回复 / 1,031 工具调用、产物与独立复测、归属 |

**预留的对比空间**

- **同提示词 · 不同模型/量化/推理档位**：沿用同一个 `tiejiangjie-v1@v1` 或 `emberforge-v1@v1`，例如以后新增 `20261227-003-<provider>-<model>-tiejiangjie`，面板会自动把它和对应基线并排进同一张表。
- **同模型 · 不同提示词/版本**：已实际落地 Run #002：同一 `basalt/qwen4`、同一推理档位，换成 `emberforge-v1` 后进入独立对比组；总览新增「跨提示词事实并列」只展示客观数字，不把不同题硬排成模型强弱。
- **重复试验 · 失败样本**：`status` 支持 `completed / partial / failed / aborted`，中断和失败也留档；人工评分未做时严格保持 `null`。
- **多次上传 · 新生成物**：以后每轮的 demo 放 `docs/demos/<runId>/index.html`，截图放 `docs/screenshots/`；基线 `docs/index.html` 永不被覆盖。大体积构建可用 `run/<runId>` 标签或 Release 资产。
- **可持续维护**：`npm run bench:validate` 校验目录名、提示词 SHA-256/字数、turns token 求和、产物路径/哈希等；`npm run bench:sync` 自动重建索引、Markdown 表和在线面板。脚本零第三方依赖；当前索引含 **2 条真实记录**，并已验证新增记录会自动进入对应分组与跨提示词总览。

> 模型推理速度（tok/s）、墙钟耗时、产物 WebGL fps、人工质量评分是不同维度，台账分栏记录；后续人工加固必须单列，不能混进模型原始成绩。

<a id="run-002"></a>

## 🆕 最新登记 · Run #002 · 余烬铁匠铺 EMBERFORGE

**同一个本地千问4 35B，换了一道更“刁钻”的题：不建街区，改做一座 12×12 米以内的收藏级暗夜微缩工坊。它自主打磨了 9 轮，最终交付可运行的原生 ESM Three.js 项目。**

![余烬铁匠铺 EMBERFORGE 最终原样代码实机截图：暖橙炉火、蓝紫瓦顶、灯串、烟囱与浮岛庭院](docs/screenshots/20261227-002-emberforge-forge.png)

| Run #002 实查 | 结果 |
| --- | --- |
| 模型 / 调参 | 本地 **Qwen4 35B A3B · Basalt NVFP4**（`basalt/qwen4`，Basalt v0.11.0，GPU0，生成时本地 8088 在线）；`reasoningEffort=max → xhigh`、`maxTokens=32768`、request-context/服务端 max-context `131072`；temperature 等未记录保持 null |
| 提示词 | `emberforge-v1` v1，**2,387 字符 / 129 行 / 6,366 bytes**，2026-12-27 **16:25:48** 下达，SHA-256 `189d9674eb3dc1686f6e5e23fabc0dadeec1231ceb3124b367c1ec8682483e87`；全文逐字收录在 [Run #002 模型卡](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md) 与 [提示词原文](experiments/prompts/emberforge-v1.md) |
| 生成耗时 | **16:25:48.086 → 20:10:43.004** = **3 小时 44 分 54.918 秒**；9 轮自动 goal 续作全部 completed、无报错中断；模型累计 2h03m18.6s、工具 10m13.2s、其余为编排/上下文压缩 |
| 模型用量 | 输出 **1,452,524 tokens**（含 reasoning/工具调用参数），未缓存输入 28,397,978，缓存读取 7,134,004；模型回复 **632**、工具调用 **1,031**；平均解码 **303.73 tokens/s**（全会话均值） |
| 做成了什么 | **余烬铁匠铺 · EMBERFORGE**：暗夜浮岛上的高密度手绘风格化铁匠工坊——蓝紫瓦顶/老虎窗/暖黄木梁灰泥墙、炉房与烟囱烟柱、炉火/加热剑坯/热浪/串灯/旗帜、铁匠与铁砧、盔甲武器、工作台工具、水井/推车/木桶/草花蘑菇。`index.html` + **12 个原生 ESM 模块**约 4,642 行 + vendored **Three.js r180**，无构建器、无外链资源 |
| 产物在哪 | 本机原始：`E:\test\blacksmith-diorama\`；公开副本：[docs/demos/20261227-002-basalt-qwen4-emberforge/](docs/demos/20261227-002-basalt-qwen4-emberforge/)（30 文件 / 2,327,175 bytes，与原始排除 `node_modules` 后逐文件 SHA-256 一致）；在线玩：<https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/> |
| 独立复测（发布阶段，不改模型源码） | Headless Chrome 159 + **RTX 5070 Ti · ANGLE D3D11**，1600×1000，HTTP 200、console/page error 0、失败请求 0；rAF 三采样 **239.70 / 239.02 / 233.87 fps → 均值 237.53 fps**；**1,356 draw calls / 151,963 三角面** / 496 points；场景 967 对象、786 Mesh、7 灯、246 材质、692 几何。属于下游渲染成绩，不是 Qwen4 生成速度 |
| 归属 | **整个项目均为 Qwen4 原始产出**；发布阶段只做原样复制、独立复测、截图与模型卡，源码零改动。因此 fps/截图是测量结果，不算模型原始成绩 |

**与 Run #001 怎么对照**：两轮同为 `Qwen4 35B A3B · Basalt NVFP4`、`max/32768`，但提示词是不同任务（2,953 字符 80×100m 可漫游街区 vs 2,387 字符 12×12m 收藏级微缩工坊）。事实并列：Run #001 42 分 05.6 秒 / 214 回复 / 291 工具调用 / 312,075 tokens / 288.3 tok/s；Run #002 3 小时 44 分 54.9 秒 / 632 回复 / 1,031 工具调用 / 1,452,524 tokens / 303.73 tok/s。两者解码吞吐接近；耗时/tokens 差异主要来自任务规模、9 轮自主精修与交付形态不同，**不据此给不同题排名**。人工 Rubric 两轮都仍为 `null`。完整九轮时间线、提示词原文、截图与证据见 [Run #002 模型卡](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md)。

---

## 🧠 模型卡：本地千问4 35B

| 项目 | 实查值 | 证据来源 |
| --- | --- | --- |
| 模型角色 | 从自然语言提示词生成整个可运行项目的主体大语言模型 | 原始会话 `assistant/message.source = {kind:"model", provider:"basalt", model:"qwen4"}` |
| 模型标识 | provider `basalt` · model id `qwen4` | 原始会话全部 12 个 `request/header`；DSH `modelSelection.lastUsed` |
| 运行时显示名 | **Qwen4 35B A3B · Basalt NVFP4** | DSH profile `cordis.patch.yml` 的 `basalt.models[qwen4].name` |
| 量化格式 | **NVFP4**（权重文件后缀 `.basalt`） | 模型显示名 + 本地权重文件名 |
| 推理引擎 | **Basalt v0.11.0 · windows-x64**，本地 OpenAI-compatible 服务 | `C:\models\basalt\v0.11.0\basalt-v0.11.0-windows-x64\bin\basalt.exe`；DSH provider 配为 `api: openai-completions` |
| 推理位置 | **本机回环 `http://127.0.0.1:8088/v1`**；配置 `gpu: 0` | `C:\models\basalt\basalt_config.json`；DSH `baseURL` |
| 权重文件 | `C:\models\basalt\models\Qwen4-35B-A3B-NVFP4.basalt` · **34,384,266,513 bytes（32.02 GiB）** | 本机文件系统实查（2026-12-27） |
| 权重文件时间 | 2026-12-20 07:48:56（本地时间） | 文件时间戳 |
| 部署机器 | 同一台 Windows 11 专业工作站版（Build 26200），NVIDIA GeForce RTX 5070 Ti，驱动 32.0.16.1664，16 逻辑处理器 | DSH 环境与本机查询 |
| 是否调用云端模型生成主体 | **不是**。生成主体会话的每次响应均来自 provider `basalt` / model `qwen4`；端点为本机 8088 | 原始事件 `request/header`、`assistant/message.source`、回复 `replayState.response.provider/model` |

### 本次推理的调参（模型侧）

| 参数 | 实际值 | 说明 |
| --- | --- | --- |
| `reasoningEffort` | **`max`** | 每个原始 `request/header.config` 都是 `max`；DSH 对该本地模型的档位映射为 `max → xhigh` |
| `maxTokens` | **`32768`** | 原始请求头每轮固定；`adapterDefaults.maxTokens = true` |
| DSH 声明 `contextWindow` | `262144`（256K） | `request/context` 与 provider 模型声明 |
| Basalt 服务端 `max-context` | **`131072`**（128K） | `C:\models\basalt\basalt_config.json` |
| KV Cache 类型 | **`int8`** | 同上，`models[0].kv = "int8"` |
| 分配 GPU | `gpu: 0` | 同上；具体显存占用峰值未在日志中记录，本文不编造 |
| API 形态 | `openai-completions`，本地回环 8088 | DSH provider 配置 |
| 采样参数 `temperature` / `top_p` / `top_k` | **原始记录未捕获，不填猜测值** | 所审计的 DSH 请求头只保留 `reasoningEffort` / `maxTokens`；这些采样值未写入事件，不能冒充已知实参 |

> 这些才是**这次生成时的模型推理参数**。下面「产物侧调参」里的 FOV、Bloom、点光源数量等是模型写出的 Three.js 场景参数，属于生成物的运行规格，不是大语言模型的超参数。

### 本地部署状态（生成时 vs. 审计时）

| 状态项 | 结果 |
| --- | --- |
| 生成时（2026-12-27 13:37–14:19） | ✅ **本地 Basalt 推理实际在线并完成生成**：原始日志逐次记录 `provider=basalt, model=qwen4`，每个助手回复都有自己的 `chatcmpl-…` 响应 ID 与 usage；5 轮累计 214 条模型回复 |
| 推理入口 | `http://127.0.0.1:8088/v1`，由本机 `basalt.exe` 提供，不回传云端 |
| 本地模型文件 | `C:\models\basalt\models\Qwen4-35B-A3B-NVFP4.basalt`（32.02 GiB） |
| 本地服务配置 | alias `qwen4`、GPU `0`、KV `int8`、最大上下文 `131072`、端口 `8088` |
| 运行时版本 | Basalt `v0.11.0`（2026-12-27 12:52 解包就绪；随后 13:37 开始本项目生成） |
| 审计时（2026-12-27 16:07:34） | ⚠️ `http://127.0.0.1:8088/health` **当前不可达**（`state: unreachable`, `loaded: false`）；说明服务目前已停止/未加载，但本地权重、运行时、历史推理用量记录都在。本文报告的是**生成当时实际运行过**，不把历史在线状态写成当前在线 |
| 运行稳定性事件 | 首轮与第一次重试被 DSH 宿主内存保护中止：可用内存 1472 / 1536 MiB，低于 2048 MiB guard；第二次恢复后从检查点继续并完成。不是模型返回格式损坏 |
| 资源边界 | Basalt 自述为本地 LLM 推理引擎；其 README 说明 MoE 专家权重可放显存、放不下的专家走系统内存。本项目只确认配置 `gpu:0` 与上述内存告警，**没有实测峰值 VRAM / 平均功耗数据** |

---

## 📝 原始提示词（全文，未删改）

- **下达时间**：2026-12-27 13:37:05.012（Asia/Shanghai），原始会话首个 `turn/start`。
- **提取位置**：原始会话首个 `goal/change(operation=create).goal.objective`，即用户下达的原始任务正文。DSH 运行时在外层加的 `<goal_round> / Objective:` 包装不属于提示词。
- **规模与校验**：2,953 个字符、171 行、UTF-8 7,315 bytes；SHA-256 `1eb73d94365e830d6e004764146514fd530c2463a81214d7142dd9d09f0abfef`。独立原样文件：[PROMPT.md](PROMPT.md)；规范实验记录：[Run #001 record.json](experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json)；v1.1.0 审计归档：[docs/generation-record.json](docs/generation-record.json)。

````text
# Three.js 中世纪奇幻铁匠铺街景

请使用 Three.js 构建一个完整、精细、可自由探索的中世纪奇幻城镇街区，以铁匠铺为核心场景。通过程序化几何建模、程序化纹理、PBR 材质、动态光照与粒子系统，实现具有高品质 RPG 游戏美术风格的三维环境。

## 一、场景布局

建立约 80 × 100 米的城镇街区，所有模型采用统一的真实世界比例，1 个 Three.js 单位对应 1 米。

- 中央设置宽约 5 米的弯曲石板街道。
- 街道两侧分布 8 至 12 栋高低错落的中世纪建筑。
- 铁匠铺位于街道中心区域，占地约 10 × 8 米。
- 铁匠铺侧面设置露天锻造区与货物堆放区。
- 周围设置酒馆、杂货铺、民居、马厩、仓库和公共水井。
- 建筑之间存在宽约 1.5 至 2 米的狭窄巷道。
- 远景设置城墙、城门、瞭望塔、山脉与森林。

避免所有建筑呈规则网格排列，增加随机偏移、旋转、高度差及自然空间层次。

## 二、建筑建模

采用模块化程序建模方式，逐步构建建筑的基础结构和装饰细节。

### 铁匠铺

构建一座两层木石混合建筑，包括：

- 逐块堆砌的不规则石砖墙体。
- 深棕色橡木承重柱、横梁和交叉斜撑。
- 浅米色灰泥墙面。
- 外挑式二楼与木质阳台。
- 倾斜双坡屋顶、屋脊、逐片排列的陶瓦。
- 带有砖石结构的烟囱。
- 木质窗框、窗台、玻璃、百叶窗与窗格。
- 由独立木板拼接而成的厚重木门。
- 金属门铰链、门环和铆钉。
- 布制遮雨棚及木质支撑结构。
- 通过金属锁链悬挂的铁锤形招牌。

门窗应具有实际厚度、凹陷结构及内部空间。屋顶瓦片应具有轻微的随机旋转、颜色差异与高度偏移。

### 周围建筑

为不同功能的建筑设计独立外观：

- 酒馆：宽大的木质入口、悬挂酒杯招牌、二楼阳台。
- 杂货铺：布制遮阳棚、商品展示架、木质柜台。
- 民居：狭小窗户、晾衣绳、花盆、外部木梯。
- 仓库：大型双开木门、货物吊装结构、堆叠木箱。
- 马厩：开放式木栏、饮马槽、干草堆。

每栋建筑随机调整墙体颜色、楼层高度、屋顶坡度、木梁布局与窗户数量，形成丰富的建筑轮廓。

## 三、铁匠铺内部与锻造区域

构建能够进入并观察的室内空间，完整呈现铁匠工作环境。

### 核心设备

- 具有石砖外壳、拱形炉口和高温煤炭的锻造炉。
- 由长方体、圆柱体和自定义几何体组合构成的铁砧。
- 皮革风箱及木质操纵杆。
- 盛有冷却水的木制淬火桶。
- 带有木纹、金属划痕的工作台。
- 可旋转的圆形磨刀石及其支撑架。
- 木制工具架、武器架及储物柜。

### 武器与工具

使用 ExtrudeGeometry、LatheGeometry、TubeGeometry 和自定义 BufferGeometry 构建具有独立轮廓的道具。

- 长剑、短剑、匕首、战斧与长矛。
- 骑士头盔、胸甲、护臂与盾牌。
- 铁锤、火钳、凿子、锉刀、剪钳。
- 马蹄铁、金属铆钉、铁链、铁矿石和金属锭。
- 未完成的剑胚及等待修理的农业工具。

武器应具有剑锋、剑脊、护手、握柄、配重球等结构。金属部分呈现合理的反射效果，握柄采用木材与皮革材质。

## 四、街道与环境道具

通过程序化算法生成不规则石板路。每块石板具有独立轮廓、厚度、颜色、旋转角度与轻微高度差。

在石板之间生成泥土、苔藓、杂草、裂缝及小型水坑。

丰富街区中的道具：

- 带有金属箍的橡木桶。
- 带有木质加强筋与铆钉的货箱。
- 自然堆叠的麻布袋。
- 具有轮辐、轮轴与车身结构的木制马车。
- 石砌公共水井、摇柄、绳索与水桶。
- 铁质路灯、悬挂灯笼、火把。
- 陶罐、酒瓶、木碗、面包与水果。
- 木质栅栏、路边长凳、告示牌和旗帜。
- 稻草堆、碎石、木屑、掉落树叶。

所有道具必须具有合理的尺寸、接触关系、空间分布和自然堆叠效果。

## 五、自然环境

使用程序化几何生成植物与自然景观。

- 具有树干、树枝及分层树冠的橡树。
- 枯树、灌木、野花、蕨类植物与藤蔓。
- 生长于建筑墙角及石板缝隙的杂草。
- 缓慢飘落的秋季树叶。
- 远处具有不同高度和轮廓的森林。
- 通过地形网格生成起伏山丘及远景山脉。

植物采用自然的随机分布，避免重复形状和机械排列。

## 六、程序化材质

主要使用 MeshStandardMaterial 与 MeshPhysicalMaterial。

通过 CanvasTexture、Noise 算法及程序生成的纹理实现：

- 石砖的风化、斑驳、裂纹和苔藓。
- 木材的纵向纹理、年轮、节疤及深浅变化。
- 金属的锈蚀、刮痕、氧化和边缘磨损。
- 屋顶瓦片的颗粒感及颜色差异。
- 灰泥墙面的粗糙颗粒及污渍。
- 布料的纤维、褶皱与破损。
- 皮革表面的缝线及使用痕迹。

合理设置 roughness、metalness、bumpMap、normalMap、emissive 等材质属性，强化模型的空间质感。

## 七、光照与动态效果

场景设定为秋季黄昏，营造古老、温暖且神秘的幻想氛围。

- 使用 DirectionalLight 模拟低角度夕阳。
- 使用 HemisphereLight 提供环境照明。
- 使用暖橙色 PointLight 模拟熔炉、蜡烛和灯笼。
- 启用实时阴影与柔和阴影。
- 使用 FogExp2 模拟远距离环境雾。
- 模拟灯火的自然亮度波动。
- 使用粒子系统生成熔炉火星、烟囱烟雾、空气浮尘和飘落树叶。
- 设置轻微摆动的旗帜、悬挂招牌和植被。
- 对发光区域使用克制的 Bloom 后处理。
- 使用 ACESFilmicToneMapping 改善整体色彩和明暗层次。

## 八、交互功能

提供两种场景浏览模式：

1. 第一人称漫游：WASD 移动，鼠标控制视角，支持基础碰撞检测。
2. 第三人称观察：使用 OrbitControls 旋转、缩放和平移场景。

增加日夜切换、光照强度调节、雾气开关及场景重置功能。支持进入铁匠铺内部查看设备和道具。

## 九、性能优化

- 对重复使用的石砖、瓦片、木梁、植物采用 InstancedMesh。
- 对静态装饰物进行合理的几何体合并。
- 使用 LOD 控制远近模型复杂度。
- 使用固定随机种子确保场景可复现。
- 合理控制实时阴影光源数量。
- 重复利用几何体和材质资源。
- 优先保证近景细节，降低远景模型复杂度。
- 以 RTX 4060 显卡流畅运行为性能目标。

## 十、代码交付要求

输出完整、可直接运行的 Three.js 项目，将建筑、道具、植被、地形、光照及交互系统进行模块化封装。

优先通过代码生成所有基础几何模型与纹理，避免依赖大量外部模型资源。允许使用 Three.js 官方扩展模块。

不要仅使用简单立方体堆叠来表现复杂建筑和道具。充分利用自定义几何体、曲线、拉伸、旋转成型、倒角和组合建模技术。

最终场景应具有成熟的游戏环境美术表现，重点保证建筑结构可信、道具丰富、材质自然、空间协调以及沉浸式探索体验。
````

**后续两轮用户反馈（仍由同一个本地 `qwen4` 处理）**

1. **Turn 4 · 14:14:25**：「你交付的这个HTML文件我打不开呀。而且我在你的这几次调试中，看到好像运行得很慢很卡呀，它是不是在CPU上进行计算呢？为什么不放在GPU上呢？」→ 模型定位到 `file://` 下外部 ES module 被 CORS 拦截，写出 `scripts/make-single.mjs` 并交付单文件；对 GPU 原因的第一次解释不准确，发布阶段已另行纠正（见[产物运行排障](#-产物运行排障渲染路径为什么一开始像跑在-cpu-上)）。
2. **Turn 5 · 14:17:55**：「> 虚拟显示适配器　我想要它显示在我正常使用的这个屏幕上，好吧」→ 模型检查窗口并重新最大化到主屏；这一轮主要操作桌面窗口，没有新的场景建模产出。

---

## ⏱ 生成耗时与用量（DSH 日志实测）

下列时间全部为 **2026-12-27、Asia/Shanghai、墙钟时间**；token 来自原始会话每条 `assistant/message.usage` 逐条求和，与 DSH 会话统计 totals 对账一致。

| 轮次 | 用途 | 起 → 止 | 墙钟耗时 | 模型回复数 | 工具调用 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 从空工作区按提示词搭建整个项目 | 13:37:05.012 → 13:54:46.461 | **17 分 41.4 秒** | 87 | 140 | 237,097 | ⚠️ 宿主 RAM 保护中止；已写出主体源码 |
| 2 | 自动重试 | 13:55:00.248 → 13:55:00.831 | **0.58 秒** | 0 | 0 | 0 | ⚠️ 仍低于内存阈值，未产生输出 |
| 3 | 恢复检查点，继续修复、构建、自检并交付 | 13:55:41.415 → 14:11:07.205 | **15 分 25.8 秒** | 105 | 126 | 57,782 | ✅ completed；14:10:56 标记 goal 完成 |
| 4 | 用户反馈 HTML 打不开且卡 → 生成单文件离线版并交付 | 14:14:10.630 → 14:15:49.535 | **1 分 38.9 秒** | 12 | 15 | 10,251 | ✅ completed；`铁匠街.html` 14:15:03 创建，14:15:45 正式呈现 |
| 5 | 用户要求把窗口放到正常使用的屏幕 | 14:17:55.522 → 14:19:10.607 | **1 分 15.1 秒** | 10 | 10 | 6,945 | ✅ completed；窗口调整 |
| **合计** | **同一会话 5 轮** | **13:37:05.012 → 14:19:10.607** | **42 分 05.6 秒**（含等待用户阅读的间隔） | **214** | **291** | **312,075** | — |

### 首轮生成成绩（turn 1–3，模型做出项目主体）

| 指标 | 实测值 |
| --- | ---: |
| 首次请求 → 第 3 轮结束（墙钟） | **2,042.193 秒 = 34 分 02.193 秒** |
| 有效生成尝试累计 | 1,061.449 + 0.583 + 925.790 = **1,987.822 秒 = 33 分 07.822 秒** |
| 内存告警中断/等待间隔 | 54.371 秒 |
| 模型成功回复条数 | 192（87 + 105） |
| 工具调用次数 | 266（140 + 126） |
| 输出 tokens（含推理与工具调用参数） | **294,879** |
| 未缓存输入 tokens | 842,620 |
| 缓存命中读取 tokens | 23,146,861 |
| 两次中断原因原文摘要 | `RAM low (1472 MiB free < 2048 MiB guard): request stopped; other programs took 2786 MiB since the engine was ready`；重试时 `1536 MiB free < 2048 MiB guard` |
| 首次可离线打开的单文件 | `E:\test\铁匠街.html`，创建于 **14:15:03.562**；从首次请求算约 **38 分钟**（含 turn 4 的修复） |

### 全 5 轮累计用量与推理吞吐（DSH 统计）

- **输出 tokens：312,075**（含模型 `reasoning` 与工具调用文本，是 API 用量口径，**不等于最终代码行数/体积**）
- 未缓存输入 tokens：**968,440**；缓存命中读取：**25,686,038**
- 累计模型耗时 `llmMs`：**1,316,981 ms = 21 分 56.981 秒**；其中解码 `decodeMs`：**1,082,486 ms = 18 分 02.486 秒**
- 累计工具执行 `toolMs`：**633,535 ms = 10 分 33.535 秒**；首 token 等待 `ttftMs` 累计 234,495 ms（214 个计量步）
- **平均解码吞吐 ≈ 312,075 ÷ 1,082.486 s = 288.3 output tokens/s**（DSH `decodeTokens / decodeMs` 口径，整段会话平均，不代表峰值；不将渲染 FPS 与它混算）
- 期间发生 6 次上下文压缩（`compaction/start` / `end` 各 6 次），模型仍持续完成 214 条回复，说明长程工具调用任务能保持到交付

> 复算脚本口径：读取 zstd 原始日志 → `turn/start|end` 求墙钟 → `assistant/message` 按 `turn` 汇总 `usage`；与 `.dsh\storages\session_projcache\sessions\session-9cbc6ab2-….json` 的 `sessionStats/tokenUsage` 完全一致。

---

## 📦 产物在哪里

### 本机生成产物（工作区 `E:\test\`）

| 路径 | 产出者 | 说明 |
| --- | --- | --- |
| `src/`（生成主体时 24 个 JS 文件；现 25 个） | **Qwen4**（后续新增 `src/utils/gpu.js` 为发布阶段） | `world/` 场景、`textures/canvas.js`、`materials.js`、`fx/`、`controls/`、`ui/hud.js`、`utils/`、`main.js`；当前源码共 25 文件、约 6,551 行 |
| `index.html`、`vite.config.js`、`package.json`、`package-lock.json` | **Qwen4** | Vite 入口、配置、three `^0.169.0` 与 Vite `^5.4.8` 依赖清单 |
| `dist/` | **Qwen4** 代码经 Vite 构建 | 初版交付的构建目录；其 `dist/index.html` 引用外部模块，`file://` 直开会被 CORS 拦截，因此才有 turn 4 |
| `scripts/make-single.mjs` | **Qwen4（turn 4）** | 把 Vite 产物内联成单文件；发布阶段扩展为同步输出 `docs/index.html` |
| **`铁匠街.html`** | **Qwen4（turn 4 生成并正式呈现）** | 零依赖离线单文件，首次创建 14:15:03.562；模型交付时约 677 KB；当前版本经发布阶段重新构建为 696,774 bytes（含 GPU 诊断 HUD） |
| `README.md`（初版） | Qwen4 | turn 3/4 写过的初版说明；**你现在读到的模型卡已由发布阶段重写** |
| `docs/screenshots/*.png`、`docs/generation-record.json`、`PROMPT.md`、`scripts/launch-gpu.ps1`、`scripts/experiments.mjs`、`experiments/`、`docs/benchmark.html`、`src/utils/gpu.js`、当前 README | 发布阶段（DeepSeek Harness 另一会话） | 真实截图、模型卡、持续评测台账/在线对比面板、证据归档、GPU 启动/诊断、Pages 入口；不冒充 Qwen4 的原始输出 |

### 生成过程记录（本机 DSH 数据）

| 内容 | 位置 | 规模 |
| --- | --- | --- |
| 原始生成会话（含提示词、每条模型回复、工具调用、用量、错误） | `%USERPROFILE%\.dsh\sessions\--E-test--\session-9cbc6ab2-d9f7-4450-a079-598c843e5778\session.v4.jsonl.zstd` | 2,138,885 bytes；最后写入 14:19:10 |
| 会话投影缓存（标题、模型选择、统计 totals） | `%USERPROFILE%\.dsh\storages\session_projcache\sessions\session-9cbc6ab2-d9f7-4450-a079-598c843e5778.json` | 88,949 bytes |
| DSH 本地模型配置 | `%USERPROFILE%\.dsh\profiles\desktop\cordis.patch.yml` 的 `llm-pi-ai.providers.basalt` | provider `basalt`，端点 8088，模型 `qwen4` |
| 原始提示词（本仓库公开） | [PROMPT.md](PROMPT.md) | 7,315 bytes，2,953 字符，SHA-256 已记录 |
| 提示词原文库（规范位置） | [experiments/prompts/tiejiangjie-v1.md](experiments/prompts/tiejiangjie-v1.md) | 与 PROMPT.md 逐字节一致的规范副本；以后新提示词都放这里，只增不改 |
| Run #002 提示词原文（第二道题） | [experiments/prompts/emberforge-v1.md](experiments/prompts/emberforge-v1.md) | 2,387 字符 / 129 行 / 6,366 bytes，SHA-256 `189d9674…83e87`；与原始首轮 goal.objective 逐字一致 |
| **Run #001 规范记录（后续对比基线）** | [experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json](experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json) | 机器可读 JSON：模型/部署/调参/5 轮时间线/tokens/产物/客观结果/待评分 rubric |
| **Run #002 规范记录 + 模型卡** | [record.json](experiments/runs/20261227-002-basalt-qwen4-emberforge/record.json) · [Run #002 README](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md) | 同模型不同提示词：9 轮自动 goal、632 回复/1031 工具调用、墙钟/tokens/吞吐、独立复测、原始提示词全文、归属；公开展示副本已在 `docs/demos/…` |
| v1.1.0 原始审计汇总（归档保留） | [docs/generation-record.json](docs/generation-record.json) | 首版脱敏审计；规范化字段与后续追加以 Run record 为准 |
| 自动汇总索引 / 对比表 / 在线台账 | [experiments/index.json](experiments/index.json) · [COMPARISON.md](experiments/COMPARISON.md) · [benchmark.html](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) | 由 `npm run bench:sync` 从所有 run 生成；不手改 |

> 原始日志除用户提示词外还含系统提示、模型内部推理和其它会话内容，因此**不整份上传**；公开仓库只放用户原始提示词与聚合统计，完整原件留在本机上述路径。

### 模型与推理运行时（本机 `C:\models\basalt\`）

| 内容 | 位置 |
| --- | --- |
| 权重 | `C:\models\basalt\models\Qwen4-35B-A3B-NVFP4.basalt`（32.02 GiB） |
| Basalt v0.11.0 可执行文件 | `C:\models\basalt\v0.11.0\basalt-v0.11.0-windows-x64\bin\basalt.exe` |
| 运行时配置（已脱敏字段见模型卡） | `C:\models\basalt\basalt_config.json` |
| 历史累计运行计数（非本项目专用） | `C:\models\basalt\basalt_config.totals.json`；截至审计含 requests 597 等累计值，不能当成本项目用量；本项目用量以 DSH 原始会话为准 |

### 线上镜像（发布阶段整理）

- GitHub 仓库：<https://github.com/zhaijinzhou/local-model-frontend-arena>
- GitHub Pages 实机可玩版：<https://zhaijinzhou.github.io/local-model-frontend-arena/>（`docs/index.html`）
- Release：<https://github.com/zhaijinzhou/local-model-frontend-arena/releases>

> 权重文件 32 GiB 与完整会话日志不进入 Git；本仓库是生成产物的公开镜像 + 可核验的模型卡。

---

## 🖼 展示面：模型把提示词做成了什么

以下三张是**最终发布版的真实渲染截图**，不是概念图。场景主体（石木建筑、铁匠铺、炉火、室内道具、夜间灯火）由 Qwen4 按上面的提示词生成；右上角的 GPU 状态 HUD 是发布阶段新增的运行诊断，不改变模型原始场景设计。

### ① 黄昏全景 · 秋日街区

![秋日黄昏下的中世纪街区，暖橙天空、红瓦屋顶、石墙木梁、街灯与远山](docs/screenshots/hero-dusk.png)

- 提示词里的「约 80×100 米城镇、5 米宽弯曲石板街、8–12 栋高低错落建筑、远山森林、秋季黄昏」变成了可实时渲染的全景。
- 第三人称默认机位：535 draw calls / 806,895 三角面 / 1,010 点精灵；右上角实测 240 fps，`⚡ GPU 加速 · NVIDIA GeForce RTX 5070 Ti`。

### ② 第一人称 · 走进铁匠铺

![第一人称在铁匠铺内正对发光锻造炉，周围有石砖墙、木桶、风箱、工具与梁柱](docs/screenshots/forge-interior.png)

- 对应提示词第三、八节：石砖外壳拱形炉口、高温炭火辉光、铁砧、风箱、淬火桶、工作台、工具墙、木梁与可进入室内。
- 室内机位：90 draw calls / 709,037 三角面 / 240 fps（室内可见集合更小）。

### ③ 夜晚 · 炉火与暖窗

![深蓝星空下的铁匠街夜景，炉火、窗灯和街灯在雾中发光](docs/screenshots/night-lights.png)

- 对应提示词第七节：DirectionalLight 低角度夕阳、HemisphereLight、暖橙 PointLight、实时阴影、FogExp2、灯火亮度波动、克制的 Bloom、ACESFilmicToneMapping。
- 按 `N` 或 HUD 切换后 2.5 秒过渡到 `nightness=1`：月/星/窗灯/炉火全开，仍为 240 fps。

---

## 🧩 生成产物的能力清单

| 提示词要求 → 最终交付物中的实现 | 归属 | 验证 / 说明 |
| --- | --- | --- |
| 模块化程序化建模：建筑、屋顶瓦片、烟囱、门窗、阳台、酒馆/杂货铺/仓库/马厩/水井等 | Qwen4 生成 | `src/world/buildings.js`、`buildingParts.js`、`layout.js` 等；全景/内景截图 |
| 铁匠铺室内锻造区：炉、炉口炭火、铁砧、风箱、淬火桶、工作台、磨刀石、武器工具 | Qwen4 生成 | `world/blacksmith.js`、`weapons.js`；第一人称内景图 |
| 武器/工具用 ExtrudeGeometry、LatheGeometry、TubeGeometry 与自定义几何组合 | Qwen4 生成 | 源码几何工厂 `utils/geo.js` 与各模块；模型在 turn 1/3 多次自检修复 merged 几何问题 |
| 程序化 PBR 材质：石/木/瓦/金属/布/皮革等风化纹理与法线/粗糙度 | Qwen4 生成 | `materials.js`、`textures/canvas.js`；无外部美术资源 |
| 弯曲石板路、自然道具、秋季植被、远山与森林 | Qwen4 生成 | `world/road.js`、`props.js`、`nature.js`、`terrain.js` |
| 夕阳/月光/炉火/窗灯、实时阴影、雾、Bloom、ACES、昼夜切换 | Qwen4 生成 | `fx/lighting.js`、`fx/postfx.js`；三张实机截图与夜景切换实测 |
| 粒子：火星、烟、浮尘、飘叶、轻摆；固定种子可复现 | Qwen4 生成 | `fx/particles.js`、`config.js`；运行效果见截图 |
| 第一人称 WASD/Shift/QE + 第三人称 Orbit、碰撞、昼夜/雾/Bloom/光照滑杆、重置 | Qwen4 生成 | `controls/fps.js`、`controls/orbit.js`、`ui/hud.js`；模型 turn 3 修复输入门控与出生点 |
| 构建为可交付项目；`file://` 单文件离线版 | Qwen4（turn 4） | `npm run build` 初版通过；`scripts/make-single.mjs`、`铁匠街.html` |
| **GPU 加速启动器、适配器检测/警告、真实帧率 HUD、GitHub Pages、模型卡** | **发布阶段增补** | `scripts/launch-gpu.ps1`、`src/utils/gpu.js`、当前 README 等；不计入 Qwen4 原始生成 |

---

## 📊 能力表现

### A. 生成模型（本地千问4 35B）的实测表现

| 维度 | 首轮生成 turn 1–3 | 同会话全部 5 轮 |
| --- | ---: | ---: |
| 墙钟跨度 | **34 分 02.193 秒**（含 54.371 秒错误等待） | **42 分 05.595 秒**（含用户阅读间隔） |
| 有效推理/工具执行 | 模型回复 192 条；工具调用 266 次 | 模型回复 214 条；工具调用 291 次；DSH 记录 llmMs 21 分 56.981 秒 + toolMs 10 分 33.535 秒 |
| 输出 tokens | **294,879** | **312,075** |
| 未缓存输入 | 842,620 | 968,440 |
| 缓存命中读取 | 23,146,861 | 25,686,038 |
| 平均解码速度 | —（DSH 只给全会话 decodeMs） | **≈288.3 output tokens/s** |
| 中断/恢复 | RAM 低水位中止 2 次，恢复后完成 | 全部任务最终 completed |
| 交付物 | 可构建的 Vite/Three.js 场景项目 | + 可双击离线单文件 + 窗口调整 |

**从这些记录能看到的能力**：单条 2,953 字符、覆盖面很广的中文需求，被拆成 192 次模型回复、266 次工具调用完成从零编码；能自己写模块、跑构建、看浏览器/截图、定位并修运行时错误（merge 几何、光照强度、输入、统计口径等），并在长上下文里通过 6 次压缩继续工作直到交付。最终源码在 turn 3 经 Vite 构建通过，turn 4 进一步做成离线可用单文件。

**同时要如实写明的边界**：

- 不是「一次生成零错误」。首轮被宿主内存保护打断两次（不是模型 API 格式错误），恢复后靠已有文件和检查点续作；编码过程也有多轮自检修复。
- 生成模型 turn 3/4/5 对低帧率的解释（「虚拟显示适配器把 rAF 钳制在 20fps」等）**不准确**。发布阶段独立排查发现真正原因是 Edge 关闭硬件加速走 WARP 软件光栅化，真实只有约 8 fps；并且旧 HUD 因 dt 截断把 8 误显示成 20。该修复与 240 fps 成绩属于发布阶段加固，不应算作 Qwen4 的推理或建模成绩。
- 以上是**单模型本地自测记录**，没有其它模型在同一提示词、同一机器上的对照；不引用营销跑分，不宣称排名。

### B. 生成产物的运行表现（下游渲染）

> 这一节回答「做出来的东西跑得怎么样」，与上一节大语言模型的推理速度不是同一指标。

| 渲染路径 | 实际 WebGL 适配器 | 窗口内区分辨率 | 平均帧间隔 | 帧率（3 次 × 3 秒 rAF 采样） |
| --- | --- | --- | --- | --- |
| 🐌 CPU 软件渲染：本机默认 Edge（硬件加速被关闭） | ANGLE (Microsoft, **Microsoft Basic Render Driver** … Direct3D11 / WARP) | 1256 × 708 | 122.4 – 125.3 ms | **7.98 – 8.17 fps**，修正后 HUD 显示 8 fps |
| ⚡ GPU：一键启动器实际窗口 · Chrome 159 | ANGLE (NVIDIA, **GeForce RTX 5070 Ti** … Direct3D11) | 1584 × 921 | **4.17 ms**（p50 4.2，p95 4.3） | **240.04 fps** × 3 |
| ⚡ GPU：Chrome 标准开发窗口 | 同上 | 1264 × 705 | 4.17 ms | **240.05 fps** × 3 |
| ⚡ GPU：Chrome 大窗口 | 同上 | 2544 × 1345 | 4.17 ms | **240.05 fps** × 3 |

- 240 fps 是桌面 240 Hz 刷新率/`requestAnimationFrame` 节拍上限，不代表 GPU 已到极限；硬件路径相对软件 WARP 实测约 **30 倍**帧率。
- GitHub Pages 线上同构建用硬件 Chrome 复测：240.05 / 239.69 / 240.06 fps，适配器为 RTX 5070 Ti；线上入口 HTTP 200，内容与 `docs/index.html` SHA-256 一致。
- 渲染负载：黄昏全景 535 draws / 806,895 tris / 1,010 points；铁匠铺内景 90 draws / 709,037 tris；约 506 geometries、51 textures、37 shader programs（随视角微小浮动）。
- 这些数字是**产物作为 WebGL 应用的运行性能**，不是 Qwen4 的生成速度；两边不要混为一谈。

---

## 🎛 产物侧调参：Three.js 场景与渲染规格

> 以下是 Qwen4 写出的场景代码在最终版本中的关键参数（以及发布阶段对 HUD/帧率的修正）。它们是「生成物的调参」，不是大模型训练或采样超参。

### 1）世界生成与相机

| 参数 | 值 | 含义 |
| --- | --- | --- |
| `SEED` | `20261227` | 固定主种子，场景可复现 |
| `WORLD.block` | `80 × 100` m | 核心街区范围（x × z） |
| `WORLD.groundSize` | `460` m | 含远景的地面总边长 |
| `WORLD.streetWidth` / `streetSetback` | `5` m / `3.2` m | 弯曲街道宽、建筑退让 |
| 街道中心线 | 9 个控制点，z: −54 → +52 | 南→北蜿蜒而非规则网格 |
| FOV / near / far | `62°` / `0.1` / `900` m | 透视相机 |
| Orbit 初始机位 / 目标 | `[26,18,34]` / `[-2,3,2]` | 默认全景构图 |
| Orbit 距离 / 俯仰 / 阻尼 | `4–180 m` / `π×0.495` / `0.06` | 不穿地、不飞远、带惯性 |
| 第一人称眼高 / 半径 | `1.7 m` / `0.35 m` | WASD 漫游与 OBB 推挤 |
| 步行 / 疾跑 | `3.4` / `6.0 m/s` | 可慢逛可快跑 |
| 开发传送 | `?tp=smith` 后点第一人称 | 直接进铁匠铺内景用于展示 |

### 2）渲染器与阴影

| 参数 | 值 |
| --- | --- |
| 上下文 | WebGL2，`antialias: true`，`powerPreference:'high-performance'` |
| 像素比 | `min(2, devicePixelRatio)`；实测机 DPR 1 |
| 阴影 | `PCFSoftShadowMap`，方向光贴图 `2048×2048` |
| 阴影相机 / 偏移 | `±62 m` 正交范围，near 10 / far 260；bias −0.0004，normalBias 0.45 |
| 阴影刷新 | `autoUpdate=false`；首帧与昼夜过渡期间按需刷新，静态帧不重算 |
| 帧统计 | `info.autoReset=false`，每帧手动 reset 计入后处理全 pass；HUD fps 用未截断真实 dt |

### 3）光照、大气、后期

| 参数 | 黄昏 Dusk | 夜晚 Night |
| --- | --- | --- |
| 主方向光强度 | `3.1`（暖橙 `#ffa050`） | `0.28`（冷月光色 `#8aa8d8`） |
| 主光位置 | `[34,26,60]` 低角度东南夕阳 | `[-50,40,-50]` |
| 半球环境光 | `0.85` | `0.30` |
| 额外月光方向光 | 0 | 最多 `0.5` |
| 点光源亮度倍率 | `1.0` | `1.7` |
| `FogExp2` 密度 | `0.0065` | `×1.35 ≈ 0.00878`；关雾时 `0.00001` |
| 天空穹顶 | 三色渐变 Shader，半径 420 m，32×20 段 BackSide | 夜空渐变；420 颗星透明度最高 0.9 |
| 点光源 | 最多 `18` 盏，candela 风格基准 `registry intensity ×14`，decay `1.8`；炉火距离 11 m，窗/灯 7.5 m，闪烁为多频正弦 | 随 nightness 同步过渡；滑杆 0.1–2.5，默认 1.0 |
| 昼夜过渡 | nightness 0→1 线性 2.5 s | 反向同速 |
| 后处理 | RenderPass → UnrealBloomPass(`strength 0.38, radius 0.55, threshold 0.82`) → OutputPass；ACESFilmic 曝光 1.18，输出 sRGB | 同左，Bloom 可开关 |

### 4）粒子与动态细节

| 系统 | 数量 / 参数 | 绘制 |
| --- | --- | --- |
| 熔炉火星 | 每发射器 `90` 粒子，寿命 0.8–2.0 s，初速向上 0.7–1.9 m/s，微重力+正弦湍流+暖色渐变；实测约 270 粒子 | 自定义 Points，Additive，depthWrite false |
| 烟囱烟雾 | 每烟囱 `9` 粒子，寿命 4.5–7.5 s，上升扩散，淡入淡出；实测约 72 粒子 | 自定义 Points，Normal Blending |
| 空气浮尘 | `320` 粒子，约 80×7×96 m 空间低频漂浮 | 自定义 Points，Additive |
| 飘落秋叶 | `150` 片三色叶，受风偏移、三轴旋转、落地回树冠 | InstancedMesh + alphaTest 0.42 |
| 瓦片/石缝草/落叶等 | 世界模块收集后统一 `InstancedMesh`；静态装饰合并几何 | 批量绘制，降 draw calls |
| 点尺寸 | `aSize × pixelRatio × (240 / max(1, −mv.z))` | 顶点着色器 |

---

## 🕹 操作方式

| 输入 | 作用 |
| --- | --- |
| `V` | 第三人称轨道 / 第一人称步行 切换 |
| 第一人称：点击画面 | 锁定鼠标（`Esc` 释放）；未锁定时左键拖拽或 Q/E 也可转向 |
| `W A S D` / 方向键 | 移动；`Shift` 疾跑 |
| `N` | 黄昏 / 夜晚 切换（约 2.5 秒） |
| `F` | 雾气开关 |
| 第三人称：左键 / 滚轮 / 右键 | 旋转 / 缩放 / 平移 |
| 左上 HUD | 视角、昼夜、光照强度、雾气、Bloom、重置 |
| 右上 HUD | 真实 fps、draw calls、三角面数、实际适配器；软渲染时橙色警告 |
| `?tp=smith` | 第一人称出生点放到铁匠铺门口/进入后点第一人称，直接看内景 |

### 打开方式

- **Windows 离线 GPU 推荐**：双击根目录 `启动铁匠街（GPU加速）.cmd`。它用独立配置目录启动 Chrome（无则 Edge）应用窗口，不改动日常浏览器设置；页面内明确显示实际适配器。
- **在线版**：<https://zhaijinzhou.github.io/local-model-frontend-arena/>
- **直接打开**：用已开启硬件加速的 Chrome / Edge / Firefox 打开 `铁匠街.html`，无需联网或服务器。
- **开发**：`npm install` → `npm run dev`；`npm run build:single` 同步生成根离线文件与 `docs/index.html`。
- GPU 启动器与软件渲染警告属于发布阶段增补；详见下节。

---

## 🔍 产物运行排障：渲染路径为什么一开始像跑在 CPU 上

1. 本机 `.html` 默认关联 Edge，其用户配置 `hardware_acceleration_mode.enabled=false`；GPU 进程命令行出现 `--use-angle=d3d11-warp-webgl --disable-gpu-compositing`，WebGL 返回 `ANGLE (Microsoft, Microsoft Basic Render Driver …)`，即 **WARP 用 CPU 做光栅化**。这就是原始生成会话里「慢/卡」的真正根因，不是 Qwen4 推理，也不是场景必须依赖 CPU。
2. 同一份页面用新配置的 Chrome/Edge 打开，适配器变为 NVIDIA RTX 5070 Ti / Direct3D11，帧率从约 8 fps 升到 240 fps；场景代码没变，变的是浏览器使用哪块芯片。
3. 修复分两层：`scripts/launch-gpu.ps1` 用独立配置 + 硬件 ANGLE 参数启动；`src/utils/gpu.js` 读取真实适配器，绿色 `⚡ GPU 加速` 或橙色 `⚠ CPU 软件渲染` + 底部解决办法。HUD 改用真实帧间隔，修正旧版把 8 fps 报成 20 fps 的问题。
4. **这两个修复是发布阶段（另一 DeepSeek 会话）做的**。Qwen4 原始生成里已经把 WebGL 场景/程序化纹理/光照写出来，但没有完成可靠的 GPU 诊断；它的成绩应按产物主体、turn 3 构建通过、turn 4 单文件交付来记，不把后续加固混进去。

---

## 📁 仓库结构

```text
.
├─ PROMPT.md                    # ★ 生成模型收到的原始提示词全文（2,953 字符，逐字节原样）
├─ 铁匠街.html                   # 离线单文件（Qwen4 turn4 产出；发布阶段重建加诊断，696,774 bytes）
├─ 启动铁匠街（GPU加速）.cmd      # 发布阶段：Windows GPU 启动入口
├─ index.html                   # Vite 源入口
├─ package.json / package-lock.json / vite.config.js
├─ README.md                    # 台账总览 + Run #001 基线模型卡 + Run #002 最新登记
├─ LICENSE                      # MIT
├─ docs/
│  ├─ index.html                # GitHub Pages 入口（与离线版同产物）
│  ├─ benchmark.html            # ★ 在线测试台账（自动生成）：Run 卡片 + 同提示词对比 + 预留维度
│  ├─ generation-record.json    # v1.1.0 原始会话审计归档（规范记录已迁入 experiments/runs/…）
│  ├─ demos/20261227-002-basalt-qwen4-emberforge/   # ★ Run #002 公开可玩副本（Qwen4 原始最终代码，多文件 ESM）
│  ├─ .nojekyll
│  └─ screenshots/
│     ├─ hero-dusk.png          # 黄昏全景实机
│     ├─ forge-interior.png     # 第一人称铁匠铺实机
│     ├─ night-lights.png       # 夜景灯火实机
│     └─ 20261227-002-emberforge-{overview,forge,front}.png  # Run #002 最终原样代码独立复拍
├─ experiments/                 # ★ 本地模型能力测试的长期台账（只增不覆盖）
│  ├─ README.md                 # 六步新增流程、命名、归属与口径规范
│  ├─ index.json                # 自动生成：全部 run 的规范化索引
│  ├─ COMPARISON.md             # 自动生成：同提示词分组对比表
│  ├─ schema/run.schema.json    # 单轮记录 JSON Schema
│  ├─ templates/                # record.template.json / prompt.template.md
│  ├─ prompts/
│  │  ├─ tiejiangjie-v1.md      # Run #001：80×100m 可漫游街区，2,953 字符
│  │  └─ emberforge-v1.md       # Run #002：12×12m 收藏级微缩工坊，2,387 字符
│  └─ runs/
│     ├─ 20261227-001-basalt-qwen4-tiejiangjie/record.json   # ★ Run #001 基线记录
│     └─ 20261227-002-basalt-qwen4-emberforge/
│        ├─ record.json         # Run #002 规范记录：9轮/tokens/复测/归属
│        └─ README.md           # Run #002 专属模型卡（提示词全文、时间线、截图）
├─ scripts/
│  ├─ make-single.mjs           # Qwen4 turn4 起：内联单文件；发布阶段扩展输出 docs
│  ├─ launch-gpu.ps1            # 发布阶段：独立配置 GPU 启动器（UTF-8 with BOM）
│  └─ experiments.mjs           # 发布阶段：台账校验、索引、Markdown 与在线面板生成
└─ src/
   ├─ main.js                   # 总装/主循环/Qwen4 原版 + 发布阶段真实帧率统计
   ├─ config.js                 # 种子、世界尺寸、街道控制点、调色板、相机
   ├─ materials.js / textures/canvas.js
   ├─ utils/                    # random / geo / meshify（Qwen4）；gpu.js（发布阶段）
   ├─ world/                    # registry / street / layout / terrain / road /
   │                            # buildingParts / buildings / weapons / blacksmith / props / nature
   ├─ fx/                       # lighting / particles / postfx
   ├─ controls/                 # orbit / fps
   └─ ui/hud.js                 # Qwen4 原 HUD + 发布阶段适配器状态/警告
```

---

## 🧾 证据与复算

- **提示词**：`PROMPT.md` 2,953 字符，SHA-256 `1eb73d94365e830d6e004764146514fd530c2463a81214d7142dd9d09f0abfef`；与原始日志首个 `goal.objective` 逐字符一致（仅去掉 DSH 运行时 `<goal_round>Objective` 包装）。
- **模型归属**：逐条解析 `session.v4.jsonl.zstd` 的 `request/header`、`request/context`、`assistant/message.source`、`assistant/message.usage`；所有成功的项目生成回复均为 `provider=basalt, model=qwen4`。
- **时间/tokens**：`turn/start`、`turn/end` 的毫秒时间戳；`assistant/message.usage` 按 turn 求和，与 DSH 投影 `sessionStats`（`turns=5, steps=216, llmMs=1316981, toolMs=633535, ttftMs=234495, ttftSteps=214, decodeMs=1082486, decodeTokens=312075`）和 `tokenUsage.totals` 对账。
- **机器可读（规范）**：[experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json](experiments/runs/20261227-001-basalt-qwen4-tiejiangjie/record.json)，以及自动汇总的 [experiments/index.json](experiments/index.json)。v1.1.0 的原始审计归档仍保留在 [docs/generation-record.json](docs/generation-record.json)。原始完整日志体积 2,138,885 bytes，保留本地；不在仓库公开模型权重或含内部推理的整份转录。
- **Run #002 证据**：原始会话 `session-b12d94cb-5cb3-4b76-bdfc-6b408caf590f`（32,838,526 bytes，最后写入 20:10:43）逐条审计：9 个 turn 全 completed；490 个请求头全 `basalt/qwen4/max/32768`；632 条回复 usage 求和输出 1,452,524 / 未缓存输入 28,397,978 / cacheRead 7,134,004；`tool/call` 1,031；与投影 `sessionStats`（turns9, steps632, llmMs7398596, toolMs613188, ttftMs2616344, ttftSteps632, decodeMs4782252, decodeTokens1452524）完全对账。提示词原文 2,387 字符 hash `189d9674…83e87`。完整规范 [record.json](experiments/runs/20261227-002-basalt-qwen4-emberforge/record.json) + [Run #002 模型卡](experiments/runs/20261227-002-basalt-qwen4-emberforge/README.md)。
- **多轮对比规范**：见 [experiments/README.md](experiments/README.md)。摘要数值由 `npm run bench:validate` 校验（提示词文件 SHA-256/字符数/行数/bytes、runId=目录名、turns 输出 tokens 求和、rubric 0–5/null、产物路径与哈希等）；对比表、索引、在线面板只由 `npm run bench:sync` 生成。当前真实登记 **2 条 Run / 1 个模型 / 2 个提示词版本**；曾用合成第二行验证自动并排并清理，本轮又实际新增了 Run #002。

## 🧱 技术栈与许可

- **生成模型**：本地千问4 35B —— Qwen4 35B A3B · Basalt NVFP4（provider `basalt` / model `qwen4`，Basalt v0.11.0，GPU0，KV int8）
- **生成产物**：Three.js r169、WebGL2、原生 ES Modules、Canvas 2D 程序化纹理、Vite 5.4.21；离线单文件零外部资源
- **Run #002 产物**：Three.js **r180**（vendored 本地副本，无 CDN）、原生 ES Modules + importmap、12 个源码模块约 4,642 行、无构建器；静态 HTTP 直接运行
- **发布工程**：Vite 构建/内联脚本、PowerShell GPU 启动器、GitHub Pages、DSH 原始会话审计、零依赖 Node 评测台账（`bench:validate` / `bench:sync`）
- **许可证**：[MIT](LICENSE) © 2026 zhaijinzhou

**从 2,953 字的可漫游街区，到 2,387 字的收藏级微缩工坊——两座不同的 Three.js 世界，主体都由这台机器上的本地千问4 35B 一步步写成。** ⚒
