# ⚒ 余烬铁匠铺 · EMBERFORGE — Run #002 模型卡

**同一个本地千问4 35B，换了一道完全不同的题：这次不是可漫游街区，而是一座 12 × 12 米的收藏级中世纪奇幻铁匠铺微缩场景。**

[![Model](https://img.shields.io/badge/模型-Qwen4_35B_A3B_·_Basalt_NVFP4-8a5cf6?style=flat-square)](#模型与本地部署)
[![Run](https://img.shields.io/badge/Run_%23002-different_prompt-1f6feb?style=flat-square)](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)
[![Wall](https://img.shields.io/badge/墙钟-3小时44分54.92秒-f0a030?style=flat-square)](#耗时与用量实测)
[![Tokens](https://img.shields.io/badge/输出-1,452,524_tokens-2ea44f?style=flat-square)](#耗时与用量实测)
[![Runtime](https://img.shields.io/badge/原始产物独立复测-237.53_FPS-2ea44f?style=flat-square)](#独立复测最终原始产物)

![余烬铁匠铺 EMBERFORGE 最终原始产物的实机截图 —— 暖色炉火与蓝紫夜色](<../../../docs/screenshots/20261227-002-emberforge-forge.png>)

> **归属先写清**：本项目 `index.html`、12 个原生 ES Module、vendored three、最终修复与交付，全部是 **本地千问4 35B（provider `basalt` / model `qwen4`）** 在 9 轮自动 goal 续作中生成。发布阶段（DeepSeek 会话）只做了**原样复制、独立复测、截图、写模型卡**，没有改动一行生成源码；所以这里的代码、画面、功能都属于模型原始产物。

---

## ⚡ 一分钟答案

| 你关心的 | Run #002 实查结果 |
| --- | --- |
| **哪个模型？** | 仍是本地 **千问4 35B 大语言模型**：`basalt/qwen4`，显示名 **Qwen4 35B A3B · Basalt NVFP4**，Basalt v0.11.0，本机回环 `127.0.0.1:8088`。 |
| **和 Run #001 的区别？** | **换了提示词**。Run #001 是 `tiejiangjie-v1`：80×100 m 可漫游街区；Run #002 是 `emberforge-v1`：12×12 m 单座微缩工坊、收藏级高密度细节、暗夜暖冷光照、正交 45° 相机。不是同一道题的排名赛。 |
| **这次提示词是什么？** | 2026-12-27 **16:25:48** 下达；正文 **2,387 字符 / 129 行 / UTF-8 6,366 bytes**，SHA-256 `189d9674…83e87`。全文逐字收录在[下方](#-原始提示词全文未删改)，规范文件 [experiments/prompts/emberforge-v1.md](../../prompts/emberforge-v1.md)。 |
| **做了多久？** | 首轮开始 **16:25:48.086** → 最终完成 **20:10:43.004**（Asia/Shanghai），墙钟 **3 小时 44 分 54.918 秒**。不是单次输出：是 **9 轮自动 goal 续作**、632 条模型回复、1,031 次工具调用，全部 `completed`，无宿主内存报错。 |
| **模型用量？** | 输出 **1,452,524 tokens**（含 reasoning/工具调用参数），未缓存输入 28,397,978，缓存命中 7,134,004；DSH `decodeMs` 4,782,252 ms，平均解码 **303.73 output tokens/s**。 |
| **做出来是什么？** | **余烬铁匠铺 · EMBERFORGE**：独立浮岛底座上的高细节手绘风格化铁匠工坊，蓝紫瓦屋顶/暖黄灰泥木梁/高耸炉房烟囱，锻造炉橙红火光、发光剑坯、烟雾火星、灯串、铁匠与铁砧、盔甲武器架、工作台与庭院散件。原生 ESM + importmap，无需构建器。 |
| **东西在哪？** | 原始目录 `E:\test\blacksmith-diorama\`；公开可玩副本 `docs/demos/20261227-002-basalt-qwen4-emberforge/`；在线地址 <https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/>；规范记录 [record.json](record.json)。 |
| **实测跑得怎样？** | 发布阶段独立用 Headless Chrome 159 + NVIDIA RTX 5070 Ti（ANGLE Direct3D11），1600×1000，原样最终产物：HTTP 200，console error 0，page error 0，失败请求 0；三采样 **239.70 / 239.02 / 233.87 fps**，均值 **237.53 fps**；单帧 1,356 draw calls / 151,963 三角面。 |

---

## 🧠 模型与本地部署

| 项目 | 实查值 | 证据 |
| --- | --- | --- |
| 生成主体 | provider `basalt` · model id `qwen4` · **Qwen4 35B A3B · Basalt NVFP4** | 原始日志 490 个 `request/header` 全部一致；632 条助手回复 `assistant/message.source` 均为 `provider=basalt, model=qwen4` |
| 角色 | 从自然语言提示词独立完成建模代码编写、调试、截图自检、修复与交付 | `assistant/message` 632 条；`tool/call` 1,031 次 |
| 推理引擎 | Basalt v0.11.0 · windows-x64，本地 OpenAI-compatible 服务 | `basalt.exe`；DSH provider `api: openai-completions` |
| 端点 | `http://127.0.0.1:8088/v1`（本机回环） | DSH profile；原始响应 provider/model |
| 权重 | `C:\models\basalt\models\Qwen4-35B-A3B-NVFP4.basalt` · 32.02 GiB | 本机文件系统 |
| 生成时状态 | ✅ 本地服务实际在线，九轮全部由 `qwen4` 返回 | 原始 `request/header`、`assistant/message.source`、`chatcmpl-…` 响应记录 |
| 发布审计时状态 | ✅ `http://127.0.0.1:8088/health`：`ok, loaded=true, model=qwen4, max_context=131072`；`/v1/models` 返回 `owned_by=basalt`、`gpus=1, gpu_ids=[0]` | 2026-12-27 20:37 左右现场查询 |
| 硬件环境 | Windows 11 专业工作站版 Build 26200；16 逻辑处理器；NVIDIA GeForce RTX 5070 Ti，驱动 32.0.16.1664 | 本机查询；独立复测实际适配器为 RTX 5070 Ti D3D11 |
| 上下文压缩 | 原始日志有 1,109 个 `compaction/start`、1,109 个 `end`、753 个 `summary` 事件 | 长任务反复压缩上下文仍完成 9 轮，无 attempt error |

### 本次推理调参（模型侧）

| 参数 | 值 | 说明 |
| --- | --- | --- |
| `provider` / `model` | `basalt` / `qwen4` | 490 个请求头唯一配置 |
| `reasoningEffort` | **`max`** → DSH 映射 `xhigh` | 服务模型元数据支持 `xhigh/high/low/none`，默认 `xhigh` |
| `maxTokens` | **`32768`** | 原始请求头 `config.maxTokens`，全部轮次相同 |
| DSH `request/context.contextWindow` | **`131072`** | 本次原始事件里是 128K；区别于 Run #001 当时 DSH 声明 262144 的记录，按各自实际日志分别登记 |
| Basalt 服务端 `max-context` | **`131072`** | `/health` 与 `/v1/models` 当前实测；`basalt_config.json` 同 |
| KV Cache | 配置文件写 `int8`；审计时运行进程 live API `/v1/models` 返回 `basalt.kv = "nvfp4"` | 两个读数原样并列，生成请求头没有 KV 字段，本记录不强行归一 |
| 运行槽位 / GPU | `slots=2`，`gpus=1`，`gpu_ids=[0]` | 审计时 live API，非请求参数 |
| `temperature` / `top_p` / `top_k` | **未记录 → null** | 所审计请求头只保留 reasoningEffort/maxTokens；不填猜测值，不把服务默认冒充实测 |
| API 形态 | `openai-completions` | DSH provider 配置 |

> 结论：与 Run #001 是**同一个模型、同一运行时/量化、同一 `reasoningEffort=max`、同一 `maxTokens=32768`** 的第二次生成；变量是**提示词不同**。上下文/KV 读数的差异如实列明，不夸大调参差异。

---

## 📝 原始提示词（全文，未删改）

- **下达时间**：2026-12-27 16:25:48.079 / 首轮开始 16:25:48.086（Asia/Shanghai）。
- **来源**：原始日志首个 `goal/change(operation=create).goal.objective`；仅去掉 DSH 运行时外层 `<goal_round>/Objective` 包装。
- **规模**：**2,387 字符、129 行、UTF-8 6,366 bytes**。
- **SHA-256**：`189d9674eb3dc1686f6e5e23fabc0dadeec1231ceb3124b367c1ec8682483e87`。
- **原样独立文件**：[../../prompts/emberforge-v1.md](../../prompts/emberforge-v1.md)。

````text
# Three.js 风格化中世纪奇幻铁匠铺

## 1. 核心设计目标

使用 Three.js 构建一座高细节、重度风格化的中世纪奇幻铁匠铺。场景范围严格控制在 12 × 12 米以内，采用独立微缩景观形式，支持360度旋转观察。

整体美术风格采用手绘材质、夸张几何轮廓、不规则建筑结构、厚重木石材质和浓郁的奇幻色彩。建筑具有强烈的视觉辨识度，呈现古老矮人铁匠或传奇武器锻造大师的工作场所。

重点追求模型精致程度、形体设计、材质层次、道具细节与美术统一性。

## 2. 铁匠铺建筑

建筑采用非对称结构，由主体工坊、高耸烟囱、露天锻造棚和小型储藏阁楼组成。

屋顶采用极具奇幻特色的陡峭曲面结构，屋脊微微弯曲，屋檐向外延伸。深蓝灰色瓦片逐片排列，具有厚度、破损边缘、轻微翘曲和随机色差。

建筑底部由厚重的不规则石块构成，每块石头具有不同的轮廓、倒角、裂缝及风化程度。上部采用深棕色木梁与暖黄色灰泥墙。木梁宽厚、略微弯曲，具有清晰的木纹、斧凿痕迹、节疤和金属固定件。

正面设置大型拱形入口，门框由粗壮木柱和雕刻石块构成。木门由宽厚木板拼接，装饰黑铁铰链、铆钉、门环和魔法符文。

建筑外侧设置铁锤与剑交叉造型的悬挂招牌，使用真实三维几何构建锁链、铁环、木质支架和浮雕图案。

## 3. 锻造炉

锻造炉是整个场景最重要的视觉焦点。

构建大型圆拱形石砌熔炉，采用略微夸张的厚重结构。炉口由深色耐火砖环绕，边缘存在明显烧灼痕迹和金属加固结构。

炉膛内部包含：

- 不规则堆积的燃烧木炭。
- 呈现暗红、橙红、金黄色变化的高温余烬。
- 多层次、持续变化的火焰。
- 正在加热的剑胚。
- 向上飘散的细小火星。
- 炉口附近的热浪扭曲效果。
- 被火光照亮的石砖内壁。

烟囱采用粗壮、不完全笔直的石砖结构，顶部设置金属防雨罩，持续冒出具有自然形态的灰色烟雾。

## 4. 铁砧与工作台

铁砧摆放在独立的粗大树桩上，具有完整的锻造结构，包括锥形砧角、平整打击面、方形工具孔、底部支脚和金属固定带。

铁砧表面具有锤击凹痕、边缘磨损、细微刮痕与深色氧化区域。树桩具有自然年轮、树皮残留、纵向裂缝与不规则切割面。

工作台由多块厚重木板拼接，设置抽屉、铸铁把手、金属夹具、台钳及挂钩。台面布置正在制作的武器、铁锤、锉刀、皮革、散落铆钉和金属碎屑。

每件工具均使用独立几何体建模，并包含合理的功能结构。

## 5. 奇幻武器与盔甲

设计具有原创奇幻世界特色的武器与防具。

包括：

- 镶嵌蓝色魔法水晶的双手重剑。
- 带有金色花纹和弯曲护手的骑士长剑。
- 雕刻古代符文的矮人战斧。
- 具有龙鳞装饰的青铜盾牌。
- 带有角状结构和金属浮雕的重型头盔。
- 具有多层金属甲片的骑士胸甲。
- 尚未完成锻造的赤红色剑胚。

武器必须具有清晰的剑锋、刃面、剑脊、护手、握柄、配重块与装饰结构。适度夸张轮廓，强化奇幻世界的视觉特色。

武器架由粗糙木材和金属支撑件构成，各件武器以不同角度自然摆放。

## 6. 微观环境细节

在有限空间内增加具有叙事性的独立道具：

- 由独立木板和金属箍组成的木桶。
- 盛有冷却水的淬火槽。
- 带有裂纹和切割痕迹的磨刀石。
- 装满矿石与木炭的麻布袋。
- 具有真实轮辐结构的小型运货手推车。
- 缠绕式麻绳、铁链、马蹄铁和金属零件。
- 悬挂于墙面的皮革围裙和粗布手套。
- 具有蜡油流淌细节的蜡烛。
- 展开的武器设计羊皮纸。
- 带有神秘符号的炼金药瓶。
- 半开的宝箱及内部发出微光的矿石。
- 墙角生长的蘑菇、苔藓和少量奇幻植物。

地面分布铁屑、煤灰、木屑、碎石、烧焦木块、破损瓦片和散落工具。

所有细节应符合使用习惯与空间逻辑，营造长期经营、持续工作的生活气息。

## 7. 微缩场景底座

将整个铁匠铺放置在独立、不规则轮廓的立体地形底座上。

底座包含具有厚度的岩石剖面、泥土层、破损石板、青苔、草地与少量裸露树根。边缘自然破碎，形成精致的收藏级微缩模型效果。

场景外部保持简洁的深色背景，突出铁匠铺主体。

## 8. 美术与材质

采用浓郁的手绘风格化材质，避免过度追求照片级写实。

- 木材：暖棕色，夸张木纹，深色裂纹，明亮磨损边缘。
- 石材：蓝灰色与暖灰色交替，厚重倒角，手绘阴影。
- 金属：冷灰色主体，锐利高光，金色或青铜色装饰。
- 屋瓦：深蓝、青灰、紫灰色变化。
- 魔法水晶：青蓝色或紫色半透明结构。
- 火焰：饱和橙色、金黄色与深红色。

利用程序化 CanvasTexture、自定义 Shader、顶点颜色和环境遮蔽效果，表现手绘明暗、边缘高光、表面磨损及材质色彩变化。

## 9. 光照和镜头

采用具有戏剧性的暖冷对比光照。

熔炉与灯笼提供明亮的橙黄色局部光源，外部环境使用低强度蓝紫色补光，强化建筑的体积感与奇幻氛围。

设置柔和阴影、局部接触阴影、适度辉光、火星粒子及动态烟雾。

默认采用正交相机，以约45度俯视角度展示整个微缩铁匠铺。支持 OrbitControls 旋转、缩放和平移，并允许近距离观察任何微小道具。

## 10. Three.js 建模要求

使用自定义 BufferGeometry、ExtrudeGeometry、LatheGeometry、TubeGeometry、曲线建模、倒角结构和多层组合几何。

严禁将复杂物体简化为缺乏细节的基础几何体堆叠。重点刻画物体轮廓、结构连接、厚度、边缘处理、功能部件及材质差异。

所有近景物体应经得起镜头放大观察。优先保证少量模型的精致程度，控制场景规模，避免添加无关建筑、地形和远景。

最终输出一个完整、可运行、具有收藏级微缩模型质感的 Three.js 中世纪奇幻铁匠铺作品。
````

**任务要点**：12×12 m 以内独立微缩景观、360°旋转、手绘奇幻风格、非对称主体工坊+烟囱+露天锻造棚+储藏阁楼；圆拱锻造炉、余烬火焰加热剑坯火星热浪；铁砧树桩工作台；七类奇幻武器/盔甲；桶/淬火槽/手推车/围裙/蜡烛/宝箱/磨刀石等叙事道具；立体地形底座；暖橙炉火对冷蓝补光；正交 45°、OrbitControls、Bloom/阴影/粒子；禁用简单盒子堆砌，强调轮廓/倒角/连接/材质差异。

---

## ⏱ 耗时与用量实测

**时间均为 2026-12-27、Asia/Shanghai、墙钟时间**；token 由原始 632 条 `assistant/message.usage` 逐轮求和，与 DSH 投影 `sessionStats/tokenUsage` 完全对账。

| Goal 轮次 | 这一轮主要在做什么 | 起 → 止 | 墙钟 | 模型回复 | 工具调用 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 从空目录搭建、材质/纹理/场景首版 | 16:25:48.086 → 17:13:55.490 | 48 分 07.40 秒 | 75 | 169 | 518,548 | ✅ |
| 2 | 修 `mergedFrom` 数组 scale 的 NaN，场景恢复 | 17:13:55.495 → 17:42:00.857 | 28 分 05.36 秒 | 89 | 112 | 142,458 | ✅ |
| 3 | 横幅/灯串挂点、`rand()` 修复、渲染复核 | 17:42:00.863 → 18:36:07.242 | 54 分 06.38 秒 | 117 | 294 | 439,039 | ✅ |
| 4 | 四机位验收、发布 final-front/side/top/forge | 18:36:07.247 → 19:17:12.213 | 41 分 04.97 秒 | 158 | 194 | 165,472 | ✅ |
| 5 | 修 `main.js` 补丁语法、重置按钮、浏览器交互实测 | 19:17:12.223 → 19:31:20.254 | 14 分 08.03 秒 | 57 | 90 | 66,300 | ✅ |
| 6 | 炉膛剑坯辉光、移除前景悬空树根 | 19:31:20.260 → 19:40:49.162 | 9 分 28.90 秒 | 39 | 47 | 28,524 | ✅ |
| 7 | 四机位质检招牌/烟囱/灯串/工作台 | 19:40:49.168 → 19:53:41.966 | 12 分 52.80 秒 | 42 | 48 | 45,872 | ✅ |
| 8 | 十节规格逐条审计、补屋顶破瓦/工具/双手等 | 19:53:41.973 → 20:04:45.002 | 11 分 03.03 秒 | 32 | 49 | 34,780 | ✅ |
| 9 | 补门铰链/旋转体蜡烛、最终渲染复验、标记 complete 并交付 | 20:04:45.009 → 20:10:43.004 | 5 分 57.995 秒 | 23 | 28 | 11,531 | ✅ |
| **合计** | **一个提示词 → 9 轮自动续作 → 完整交付** | **16:25:48.086 → 20:10:43.004** | **3 小时 44 分 54.918 秒** | **632** | **1,031** | **1,452,524** | **全部完成** |

### 聚合指标

| 指标 | Run #002 实测 |
| --- | ---: |
| 墙钟跨度（首轮开始 → 第 9 轮结束） | **13,494.918 s = 3 h 44 min 54.918 s** |
| 有效自动工作（9 轮连续 goal，无人工追加提示） | 9 turns，全部 `completed`；goal 在 20:10:18.289 标记 complete |
| 模型调用累计 `llmMs` | **7,398,596 ms = 2 h 03 min 18.596 s**（其中 TTFT 2,616,344 ms 占 632 步） |
| 解码 `decodeMs` / `decodeTokens` | **4,782,252 ms / 1,452,524 tokens** |
| **平均解码吞吐** | **303.73 output tokens/s**（decodeTokens ÷ decodeMs；整段会话均值，不是峰值） |
| 含首 token 等待的模型整体速率 | 196.32 output tokens/s（decodeTokens ÷ llmMs） |
| 工具执行 `toolMs` | **613,188 ms = 10 min 13.188 s** |
| 编排/上下文压缩/调度等其它墙钟开销 | 约 **5,483.134 s = 1 h 31 min 23.134 s**（= wall − llmMs − toolMs，含大量上下文压缩回合） |
| 未缓存输入 tokens | **28,397,978** |
| 缓存命中读取 tokens | **7,134,004** |
| 模型回复 / 工具调用 | **632 / 1,031** |
| 首 token 平均等待 | 约 4,139.8 ms/步 |
| 宿主机错误 / 内存 guard 中断 | **0**（九个 turn 全部 completed） |

> `outputTokens` 为 DSH/API 用量口径，**包含模型 reasoning 与工具调用参数**，不等于最终源码体积；墙钟包含模型、工具、上下文压缩与自动编排，九轮之间没有等待人工输入，也没有把渲染 fps 混入模型吞吐。全部数值可由 `record.json` 的 `timeline/totals` 复算。

---

## 🖼 它长什么样（最终代码实机截图）

三张都由发布阶段对**最终 Qwen4 代码原样**在 Headless Chrome 159 + RTX 5070 Ti 下重新拍摄，未做后期修图；右上角「自动旋转 / 重置视角 / 正视图」和左下角 EMBERFORGE HUD 是产物自带的界面。

### ① 夜色下的 EMBERFORGE 微缩工坊 · 封面近景

![EMBERFORGE 暖色工坊立面、蓝紫瓦片、屋脊灯串、烟囱与炉房红光](<../../../docs/screenshots/20261227-002-emberforge-forge.png>)

暖橙煤油灯/炉火/窗灯与冷蓝环境补光形成强对比；蓝紫瓦片逐片起伏并带暖色反光，曲屋面、老虎窗、砖红烟囱、木梁灰泥墙、招牌与红色旗帜、串灯、院落花草蘑菇和浮岛岩层都在画面里。

### ② 默认等轴视角 · 完整浮岛与炉区焦点

![EMBERFORGE 默认等轴视角：整座浮岛、主工坊、炉房、铁匠、铁砧、井和庭院](<../../../docs/screenshots/20261227-002-emberforge-overview.png>)

默认正交相机约等轴俯视：主体工坊 + 右侧发光炉房/烟囱 + 前景铁匠与铁砧、水井、木桶、手推车、武器架；所有内容在一个不规则浮岛上。画面偏暗是模型的暗夜暖冷光照设计，不是加载失败。

### ③ 正面 3/4 视角 · 立面与庭院

![EMBERFORGE 正面斜视：灰泥木梁立面、瓦顶灯串、招牌旗帜、灯串与石井](<../../../docs/screenshots/20261227-002-emberforge-front.png>)

更直观看到非对称轮廓：左侧灰泥山墙与圆窗、主屋顶破洞/补板与檐口层次、门廊横梁及灯串、入口双旗、右侧炉房、庭院石井与围墙、绿植和发光蘑菇；烟柱/炉火烟持续上升。

---

## 🧩 生成产物是什么、实际交付了什么

**余烬铁匠铺 · EMBERFORGE** 是一个无需打包器的原生 ESM Three.js 微缩场景：

| 维度 | 实际交付（以文件系统 / 独立运行为准） |
| --- | --- |
| 形态 | 独立暗夜浮岛上的 12×12 m 内单座工坊；正交相机 + OrbitControls + 自动旋转 / 重置 / 正视图；不是 Run #001 那种第一人称街区 |
| 源码 | `index.html` + **12 个原生 ES Module**（`base / building / characters / details / forge / main / materials / props / textures / utils / weapons / yard`），JS 约 **4,642 行 / 216,181 bytes** |
| 运行依赖 | vendored **Three.js r180**（`three.core.js` 实查 `REVISION='180'`，与 `package.json` 的 `^0.180.0` 及实际 node_modules 0.180.0 一致；`description` 字段里的 r169 是旧文案，以实际运行文件为准），另有 OrbitControls、EffectComposer、UnrealBloomPass、OutputPass、BufferGeometryUtils 等本地副本；**无 CDN、无外链图片** |
| 交互 | 左键旋转、右键平移、滚轮缩放；右上角自动旋转/重置视角/正视图按钮；正视图带高亮与拖拽取消 |
| 渲染 | WebGLRenderer antialias、pixelRatio ≤2、PCFSoft 阴影、ACESFilmic 曝光 1.32、EffectComposer + UnrealBloomPass；暖橙炉火/灯串/窗灯 + 冷蓝补光/月光 |
| 动态与细节 | 炉火/余烬/剑坯 HDR 辉光、烟囱烟柱、炉口热浪 shader、火星与蒸汽、灯串/旗帜、铁匠与铁砧、武器盔甲架、工作台工具、浮岛岩层/苔藓/草花/萤火 |
| 程序化 | 全部几何由代码生成（Extrude/Lathe/Tube/自定义 BufferGeometry/曲线/倒角/组合合并），纹理全为 CanvasTexture 程序化，零外部美术资源 |

> 小口径说明：模型最终回复里把模块写成「含 village 共 13 个」，实际 `src/` 是 12 个文件、没有 `village.js`；本记录以真实文件系统统计为准，不照抄自述。模型自检称最终 GitHub 版本 r0.160 的说法也不采用，实际 vendored 运行版本是 r180。

### 模型在过程中展示了什么能力

- **长程自主**：一个 2,387 字符的完整需求，自动推进 **9 个连续 goal 轮次**；每轮结束都检查 `get_goal`，最终才调用 `update_goal complete`。没有靠用户中途补需求。
- **自检与调试**：从空目录写模块 → 自己 grep/read 源码 → 跑语法检查 → 浏览器加载/截图 → 根据异常与视觉结果改代码。典型是 turn 2 定位 `mergedFrom` 对数组 `scale` 处理缺失，修复 32 个 NaN 网格；turn 3 修复 `rand()` 调用及悬点；turn 5 清除补丁残留 `});` 恢复启动。
- **多模态视觉自检**：原始日志 `tool/call` 中多次出现 `read_image` / `cua_run_code` 截图驱动检查（约截图/图像读取集中在 turn4–9），模型根据正视图/特写修正灯串、横幅、树根、屋顶破瓦、铁匠双手、门铰链等。
- **迭代到规格清单**：turn 8–9 对照十节要求逐项审计并补丁，最后才交付；过程中上下文反复压缩（1,109 次 compaction start）仍保持任务连续性。
- **交付形态自主选择**：针对「无构建器、离线可运行」目标，写出原生 ESM + importmap + vendor three 的静态项目并自带 `server.js`；这是与 Run #001 单文件 Vite 不同的合理工程路径。

---

## ✅ 独立复测：最终原始产物

发布阶段（DeepSeek 会话，**非生成模型本身**）在 `http://127.0.0.1:3000/` 对最终磁盘代码进行复测。副本与原目录排除 `node_modules` 后 **30 个文件逐个 SHA-256 一致**，清单哈希 `1ea3b7e3…103f6`；没有人为改代码、提亮画面或替换资源。

| 项 | 实测值 |
| --- | --- |
| 浏览器 / 方式 | HeadlessChrome/159.0.0.0（Chrome 159）+ puppeteer-core；窗口 1600×1000，DPR 1，renderer pixelRatio 1，canvas 1600×1000 |
| WebGL 适配器 | `ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11)`；WebGL 2.0 |
| 加载与错误 | HTTP 200；`consoleErrors=[]`、`pageErrors=[]`、`requestFailed=[]`，页面 HUD 正常显示 |
| 相机 / 交互 UI | OrthographicCamera；默认 `position [17.13, 27.3, 19.93]`，zoom 1；HUD「⚒ 余烬铁匠铺 · EMBERFORGE」 |
| rAF 采样（3 × 约 3 秒） | **239.70 / 239.02 / 233.87 fps**（721 / 718 / 703 帧）；均值 **237.53 fps** |
| 平均帧间隔（三次） | 4.17 / 4.18 / 4.28 ms；均值 4.21 ms；三次 p95 均 4.3 ms；最大间隔 6.3 / 8.2 / 8.4 ms |
| 调度说明 | 桌面 rAF 节拍约 240 Hz；第三次略低至 233.87 fps，按三次实值保留，不写成完美 240 |
| 单帧渲染负载 | **1,356 draw calls**、**151,963 三角面**、496 point sprites；697 geometries、46 textures、30 Shader programs（含 Bloom/Output 等后处理 pass） |
| 场景图统计 | 967 个对象、786 个 Mesh、7 盏灯、246 个独立材质实例、692 个独立几何；`InstancedMesh = 0`（本产物主要用合并几何而非实例化，如实记录） |
| 回退路径 | 未测软件 WARP/移动/其它 GPU，各项保持未测，不编数字 |

> **不要把 237.53 fps 当成 Qwen4 的速度**：它是发布阶段对最终 Qwen4 产物的浏览器渲染复测。Qwen4 的本次生成能力指标是上文的墙钟/tokens/tok/s/回复与工具次数，以及它最终交付的原样代码质量。与 Run #001 的 240.04 fps 都接近 240 Hz 节拍上限，不能由这两个数推出哪个模型更强。

---

## 📦 产物与证据在哪里

| 内容 | 位置 | 说明 |
| --- | --- | --- |
| 原始生成目录（本机） | `E:\test\blacksmith-diorama\` | `index.html`、`src\` 12 模块、`vendor\three\` r180、`package.json`、`package-lock.json`、`server.js`；`node_modules` 仅本地依赖、未发布 |
| 公开展示副本 | [docs/demos/20261227-002-basalt-qwen4-emberforge/](../../../docs/demos/20261227-002-basalt-qwen4-emberforge/) | 30 文件 / **2,327,175 bytes**，与原始目录（排除 node_modules）逐文件哈希一致；GitHub Pages 可直接静态访问 |
| 在线可玩 | <https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/> | 多文件 ESM：经 HTTPS 静态托管，无需构建器；本地原始预览为 `http://127.0.0.1:3000/` |
| 实机截图 | `docs/screenshots/20261227-002-emberforge-{overview,forge,front}.png` | 发布阶段对最终原始代码实拍，1600×1000；同时保存在本 run 的 artifacts 记录中（bytes+sha256） |
| 原始提示词（规范库） | [../../prompts/emberforge-v1.md](../../prompts/emberforge-v1.md) | 逐字节原文，6,366 bytes，哈希见上 |
| 规范 Run 记录 | [record.json](record.json) | 模型/部署/调参/9 轮 timeline/totals/独立复测/归属/哈希，全部机器可读 |
| 原始生成会话（只留本机） | `%USERPROFILE%\.dsh\sessions\--E-test--\session-b12d94cb-5cb3-4b76-bdfc-6b408caf590f\session.v4.jsonl.zstd` | **32,838,526 bytes**，最后写入 20:10:43；含系统提示、内部推理与上下文，不整份公开 |
| DSH 投影缓存（只留本机） | `%USERPROFILE%\.dsh\storages\session_projcache\sessions\session-b12d94cb-5cb3-4b76-bdfc-6b408caf590f.json` | 104,832 bytes；用于 totals 对账 |
| 在线台账 / 自动对比 | <https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html> · [COMPARISON.md](../../COMPARISON.md) | 每新增一条规范记录自动重建，不需要手改 HTML |

---

## 📊 与 Run #001 的事实并列（不同提示词，不排名）

| 指标 | ★ Run #001 `tiejiangjie-v1` | Run #002 `emberforge-v1` | 口径备注 |
| --- | ---: | ---: | --- |
| 本地模型 | Qwen4 35B A3B · Basalt NVFP4 | 同左 | 同 provider/model/runtime/reasoning max/maxTokens |
| 提示词规模 | 2,953 字符 / 171 行 | 2,387 字符 / 129 行 | 不同题：街区 vs 微缩工坊 |
| 状态与轮次 | 初始生成 interrupted 2 次后恢复，后续修复/窗口总 5 轮 | 9 轮自动 goal 全部 completed，无报错 | Run #001 是用户任务+后续反馈；Run #002 是自动续作 |
| 墙钟 | 42 分 05.595 秒（全5轮，含用户间隔） | **3 小时 44 分 54.918 秒**（9轮连续） | 包含范围不同，不能直接作速度排名 |
| 首轮核心生成 | turn1–3 有效 33 分 07.822 秒 + 等待 54.371 秒 | 9 个 goal 轮次全部属于同一生成任务 | — |
| 输出 tokens | 312,075（首轮 294,879） | **1,452,524** | API 口径含 reasoning/工具参数 |
| 平均解码 tok/s | 288.3 | **303.73** | 同 DSH decodeTokens/decodeMs 口径 |
| 模型回复 / 工具调用 | 214 / 291 | **632 / 1,031** | 工具调用是原始 tool/call 计数 |
| 交付形态 | 原交付单文件离线 HTML；后由发布阶段加 GPU 启动/诊断 | 原生 ESM 多文件 + vendor r180，**发布阶段零源码改动** | 两题初始要求不同 |
| 最终产物硬件 GPU fps | 240.04（发布加固后） | **237.53**（原始生成物独立复测） | 都是下游渲染，不是模型生成速度 |
| 主要渲染负载 | 535 draws / 806,895 tris | **1,356 draws / 151,963 tris** | 前者大场景宽视野，后者高密度微缩小件；负载结构不同 |
| 人工 Rubric | 待评分 null | 待评分 null | 不由模型或发布脚本自打分 |

> 对「不同提示词结果表现」的正确读法：Run #002 的绝对耗时/tokens 远高于 Run #001，是因为它并非一次同题重跑，而是同一模型接下了一个强调收藏级微观细节、经历 9 轮自主打磨的高密度建模任务；两者解码速度接近（288.3 vs 303.73 tok/s），说明本地模型吞吐稳定。好不好看、指令覆盖几分，留给统一人工 rubric 后续评分；本页只负责把事实记录准确、并排透明。

---

## 🧾 复算口径

- **模型归属**：逐条解析原始 zstd 日志的 `request/header`（490 个全是 `basalt/qwen4/max/32768`）、`request/context`（`contextWindow=131072`）、`assistant/message.source`（632 条全 `provider=basalt,model=qwen4`）及 `usage`。
- **时间**：`turn/start`、`turn/end` 毫秒时间戳；`totals.wallSeconds = (turn9.end − turn1.start)/1000 = 13,494.918 s`；`llmMs/toolMs/decodeMs/ttftMs` 与 DSH 投影 `sessionStats` 对账；`otherWallMs` 为墙钟减模型与工具时间的剩余编排开销。
- **工具调用**：原始 `tool/call` 事件共 1,031，按 turn 求和与明细见 `record.json.timeline[].toolCalls`。
- **提示词**：`experiments/prompts/emberforge-v1.md` 6,366 bytes / 2,387 字符 / 129 行，SHA-256 `189d9674…83e87`，与原始首个 `goal.objective` 逐字节一致（只去掉运行时包装）。
- **复测**：`.tmp/audit2/emberforge-runtime-audit.json` 的原始读数已写入 [record.json](record.json)；rAF 连续帧间隔采样，每组丢前 2 帧预热后统计；非模型速度。

**下一步**：想看更多同题或新题结果 → [在线测试台账](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html)；想自己新增一轮 → [experiments/README.md](../../README.md)。
