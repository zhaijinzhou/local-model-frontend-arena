# 🧪 本地模型前端极限评测场 · Local Model Frontend Arena · 实验台账

这里是「铁匠街」仓库为**多轮本地模型测试、不同提示词对照、多次上传**预留的长期空间。  
原则只有一句：**提示词原文不可变；每次测试追加一个 run；只从记录自动生成对比，不手改对比结果。**

- 在线对比面板：<https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html>
- Markdown 对比表：[COMPARISON.md](COMPARISON.md)
- 机器可读索引：[index.json](index.json)
- 已登记 **9 条真实记录 / 1 个本地模型 / 8 个提示词版本**（截至 2026-12-28 18:58）：覆盖 Three.js、React Three Fiber、Babylon.js；从 49 字符短提示到超长机械鲸、从 74 秒到 13 小时 32 分；详见[已登记 Runs](#4-已登记-runs)。
- 跨提示词事实并列见在线台账与 [COMPARISON.md](COMPARISON.md) 的「⓪ 跨提示词事实一览」；同题严格对照按 `prompt.id@version` 分组，当前 `mechwhale-v1` 已有 max vs high 两条同原文记录。
- **公开平台对照**：规则见 [PUBLIC-PLATFORM-PROTOCOL.md](PUBLIC-PLATFORM-PROTOCOL.md)。审计时公开平台同题实测为 0 条，面板明示 0、不借通用榜单/营销数字填充；schema/validator 已允许公开平台未公布 tokens 时填 `null`。

---

## 1. 目录约定

```text
experiments/
├─ README.md                 # 本规范
├─ index.json                # 自动生成：全部 run 的规范化摘要，给面板/脚本消费（勿手改）
├─ COMPARISON.md             # 自动生成：Markdown 对比台账（勿手改）
├─ schema/
│  └─ run.schema.json        # 单轮记录的 JSON Schema（draft 2020-12），编辑器可补全/校验
├─ templates/
│  ├─ record.template.json   # 新 run 的空白记录模板
│  └─ prompt.template.md     # 新提示词的空模板
├─ prompts/                  # ★ 提示词原文库：只增不改
│  ├─ tiejiangjie-v1.md      # Run #001：80×100m 可漫游街区（2,953 字符，SHA-256 1eb73d94…fef）
│  └─ emberforge-v1.md       # Run #002：12×12m 收藏级微缩工坊（2,387 字符，SHA-256 189d9674…83e87）
└─ runs/                     # ★ 每轮测试一个目录，永不覆盖
   ├─ 20261227-001-basalt-qwen4-tiejiangjie/
   │  └─ record.json         # 这一轮的唯一事实来源：模型/部署/调参/时间线/tokens/评价/产物/归属
   └─ 20261227-002-basalt-qwen4-emberforge/
      ├─ record.json         # 同模型不同提示词；9 轮 goal、632 回复、1031 工具调用
      └─ README.md           # Run #002 专属模型卡：提示词全文、耗时/tokens、截图、复测、归属
```

自动生成的在线展示与索引：

```text
scripts/experiments.mjs        # 校验 + 摘要 + Markdown + 在线台账
docs/benchmark.html            # 在线对比面板（GitHub Pages: /blacksmith-street/benchmark.html）
docs/generation-record.json    # v1.1.0 的最初审计归档（保留；规范记录以 run record.json 为准）
```

**基线生成物保持不变**：`docs/index.html` 仍是「铁匠街」在线体验入口，`铁匠街.html` 仍是离线单文件。以后新 run 的 demo 放 `docs/demos/<runId>/index.html`，不覆盖基线。

---

## 2. 以后新增一轮，按这六步

### 第 1 步：固定提示词

- 新题：在 `experiments/prompts/` 新建 `<id>.md`，`id` 用小写字母/数字/连字符。
- 同题修订：**新建** `<id>-v2.md`（或递增 run 记录的 `prompt.version`），旧文件一个字节都不改。这样旧 run 的哈希永远可复验。
- 文件里只放**用户原始提示词正文**，不要放模型回复、运行调参、你的评价。
- 计算：`sha256sum experiments/prompts/<file>.md`（Windows：`Get-FileHash -Algorithm SHA256`）。

### 第 2 步：实际跑一轮本地模型

建议记录（能拿到多少记多少，拿不到就保持 null，不编）：

- 模型：provider / model id / 显示名 / 量化 / 运行时版本 / 权重路径与大小；
- 部署：端点、GPU、KV Cache、服务端上下文、硬件、驱动、当时是否在线；
- 调参：reasoningEffort、maxTokens、contextWindow、temperature / top_p / top_k、seed 等；来源是实际请求头/服务端日志，不能把默认猜测当观测；
- 时间线：每次尝试起止、中断原因、恢复情况；模型回复条数、工具调用数；
- 用量：uncached input / cache read / output tokens / decodeMs / 平均 tok/s（注明统计口径）。

### 第 3 步：保存产物并标明归属

| 产物 | 推荐位置 | 说明 |
| --- | --- | --- |
| 生成源码/文档 | 当轮工作目录 | `artifact.path` 记本机绝对路径；公开副本可放 `runs/<runId>/source/` 或另分支 |
| 可直接玩的单文件 demo | `docs/demos/<runId>/index.html` | ~几百 KB 放 main 可接受；面板的 Run 卡片可链过去 |
| 多文件/大体积构建 | git tag `run/<runId>` 或 Release asset | 避免把每个版本的 `node_modules`、大资源塞爆 main |
| 截图/封面 | `docs/screenshots/<runId>-*.png` | record 的 `evaluation.coverImage` 写相对 `docs/` 的路径 |
| 原始会话日志/权重 | **只留本机** | record 只记路径/大小/哈希；含系统提示、内部推理的日志不整份公开 |

**归属必须分栏**：`provenance.generatedBy` 是模型原始产出；`provenance.postGenerationBy` 是后续人工或另一个模型/会话的改动（没有就写 `none`）。后续加固后的帧率等写进 `evaluation.objective.finalArtifactRuntime`，并把 `finalArtifactHasPostGenerationChanges` 标为 `true`，不能冒充模型原始成绩。

### 第 4 步：复制并填写 record

```powershell
$run = '20261227-002-basalt-qwen4-tiejiangjie-high'   # 示例：同日第2轮、同模型、同题、换 reasoning
New-Item -ItemType Directory -Force "experiments\runs\$run"
Copy-Item experiments\templates\record.template.json "experiments\runs\$run\record.json"
# 编辑 record.json：runId 必须等于目录名
```

命名格式：`YYYYMMDD-NNN-<provider>-<model>-<prompt-id>[-<variant>]`

- `NNN` 是当天递增序号（001、002…），保证唯一。
- 换模型/量化/推理档位/同题不同版本 → 新 run。
- 同一配置做多次随机重复 → 也用新 run，可在 `tags` 写 `repeat-1` 并在 `inference` 增加实际记录的 seed 等字段（schema 允许扩展字段）。
- `status`：`completed` / `partial` / `failed` / `aborted`；即使失败也值得留档，别只上传成功案例。
- 未观测的温度等：`sampling.status = "not-recorded"` 且数值全为 `null`；不要为了表格好看填默认值。
- 人工评分 `rubric`：统一 0–5，未评保持 `null` + `status: "not-yet-scored"`；只有真实评审后才改 `scored`。

### 第 5 步：校验 + 自动重建对比

```powershell
npm run bench:validate   # 只校验：runId/目录名、提示词哈希与字数、每轮 tokens 求和、产物路径/哈希、rubric 边界等
npm run bench:sync       # 校验通过后重建 experiments/index.json、COMPARISON.md、docs/benchmark.html
# 若修改了生成源码，再 npm run build:single 重新生成 docs/index.html 与根单文件
```

校验不通过时脚本**不会**写出半成品索引，会列出全部错误路径。当前脚本不依赖 ajv 等第三方包；JSON Schema 供编辑器使用，核心一致性由 `scripts/experiments.mjs` 校验。

### 第 6 步：提交、上传、打标记

```powershell
git add experiments docs/benchmark.html docs/demos docs/screenshots   # 按实际新增文件
git commit -m "bench: add run <runId> — <模型> × <提示词>"
git tag -a "run/<runId>" -m "本地模型评测：<runId>"                   # 可选：给该轮快照打标签
git push origin main
git push origin "run/<runId>"                                         # 如果打了 tag
```

需要对外宣布时再建 GitHub Release；日常测试不必每轮都发 Release。不要 `git push --force` 改历史，不删除旧 run 记录。

---

## 3. 怎么比才公平

### 只有同提示词版本才并排

面板与 `COMPARISON.md` 按 `prompt.id@version` 分组。`tiejiangjie-v1` 的 run 只和 `tiejiangjie-v1` 的其它 run 同表；`emberforge-v1` 的 run 只和 `emberforge-v1` 的其它 run 同表。换题（不同 id/version）自动进入另一个组，**不把不同提示词任务的绝对 tokens/fps 硬比成排名**。为方便看「同一模型换题表现」，总览另设「跨提示词事实一览」仅并列客观数字，不评分。

### 可横向比较的维度

| 层 | 字段（record.json） | 说明 |
| --- | --- | --- |
| 模型/部署 | `model.*`、`deployment.*` | 模型、量化、运行时、GPU、KV Cache、上下文；不同硬件要注明 |
| 推理调参 | `inference.*` | reasoningEffort、maxTokens、temperature/top_p/top_k；未记录不补猜 |
| 生成效率 | `totals.*` | wallSeconds、outputTokens、uncachedInputTokens、cacheReadTokens、decodeMs、averageDecodeTokensPerSecond、modelMessages、toolCalls |
| 交付可靠性 | `status`、`timeline[].outcome`、`evaluation.objective.*` | 是否完成、是否中断后可恢复、构建通过、单文件、离线打开、人工修复 |
| 产物客观实测 | `evaluation.objective.finalArtifactRuntime` | 硬件/软件回退 fps、draw calls、三角面、分辨率、适配器；模型原始 vs 后续加固分开 |
| 人工质量 | `evaluation.rubric.*` | instructionCoverage、visualQuality、interaction、codeQuality、robustness，各 0–5，未评分 null |

### 注意口径

- **output tokens** 是模型 API 的用量口径，包含 reasoning 与工具调用参数，不等于最终代码行数/体积。
- **tok/s** 是生成速度；**fps** 是浏览器渲染生成物的速度。两者不可相加、不可互称「模型性能」。
- **墙钟耗时** 含工具执行、等待、错误重试、用户阅读间隔；尽量同时给 `llmMs` / `toolMs` / `decodeMs`，别只挑最好看的数字。
- 后续人工加固的成果单列；若要比较「模型原始交付」，可另加一个只跑原始产物的 run/复测字段，别覆盖历史。
- 当前是本地单机自测台账，不是多模型营销排行榜；样本量小时不要下统计显著性结论。

---

## 4. 已登记 Runs

### ★ Run #001 · 基线 · `tiejiangjie-v1`（不同题：80×100m 可漫游街区）

`20261227-001-basalt-qwen4-tiejiangjie`

| 项 | 值 |
| --- | --- |
| 模型 | provider `basalt` / model `qwen4` · **Qwen4 35B A3B · Basalt NVFP4** |
| 引擎/端点 | Basalt v0.11.0 · `http://127.0.0.1:8088/v1` · `gpu:0` · KV `int8` · 服务端 max-context `131072` |
| 推理调参 | `reasoningEffort=max → xhigh` · `maxTokens=32768` · DSH contextWindow `262144` · temperature/top_p/top_k 未记录 |
| 提示词 | `tiejiangjie-v1` v1，2,953 字符，SHA-256 `1eb73d94…fef`，原文 [prompts/tiejiangjie-v1.md](prompts/tiejiangjie-v1.md) |
| 首轮生成 | turn 1–3 墙钟 **34 分 02.193 秒**（有效尝试 33 分 07.822 秒 + RAM guard 中断等待 54.371 秒） |
| 用量 | 首轮输出 **294,879 tokens**；全 5 轮 **312,075 tokens**，平均解码 **≈288.3 tok/s** |
| 交付 | turn 4 修成单文件，`铁匠街.html` 创建于 14:15:03.562；全 5 轮结束 14:19:10.607 |
| 最终产物参考 | 发布阶段加固后 RTX 5070 Ti WebGL 240 fps；WARP CPU ≈8 fps；人工 rubric 仍未评分（null） |
| 记录 | [runs/20261227-001-basalt-qwen4-tiejiangjie/record.json](runs/20261227-001-basalt-qwen4-tiejiangjie/record.json) |

### Run #002 · 同模型不同提示词 · `emberforge-v1`（12×12m 收藏级微缩工坊）

`20261227-002-basalt-qwen4-emberforge`

| 项 | 值 |
| --- | --- |
| 模型 | 同 Run #001：provider `basalt` / model `qwen4` · **Qwen4 35B A3B · Basalt NVFP4** · Basalt v0.11.0 |
| 生成时调参 | `reasoningEffort=max → xhigh` · `maxTokens=32768` · DSH request-context / 服务端 max-context `131072` · temperature/top_p/top_k 未记录 |
| 提示词 | `emberforge-v1` v1，**2,387 字符 / 129 行 / 6,366 bytes**，SHA-256 `189d9674eb3dc1686f6e5e23fabc0dadeec1231ceb3124b367c1ec8682483e87`，原文 [prompts/emberforge-v1.md](prompts/emberforge-v1.md) |
| 生成跨度 | 2026-12-27 **16:25:48.086 → 20:10:43.004**，墙钟 **3 小时 44 分 54.918 秒**；9 个自动 goal 轮次全部 completed，无报错/内存中断 |
| 模型用量 | 输出 **1,452,524 tokens**，未缓存输入 28,397,978，缓存读取 7,134,004；模型回复 632，工具调用 1,031；`decodeMs=4,782,252`，**平均解码 303.73 tok/s** |
| 交付物 | **余烬铁匠铺 · EMBERFORGE**：`index.html` + 12 个原生 ESM 模块（约 4,642 行）+ vendored three r180；无构建器、无外链资源，静态 HTTP 直接运行 |
| 公开产物 | `docs/demos/20261227-002-basalt-qwen4-emberforge/`（30 文件 / 2,327,175 bytes，与原始目录逐文件哈希一致） |
| 在线体验 | <https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/> |
| 独立复测 | 发布阶段对**原样最终代码**：Headless Chrome 159 + RTX 5070 Ti，1600×1000，HTTP 200、零 console/page error、零失败请求；三采样 239.70 / 239.02 / 233.87 → 均值 **237.53 fps**；1,356 draw calls / 151,963 tris。不是 Qwen4 生成速度，也没有人工修改代码。 |
| 规模对比（不同题不排名） | Run #001 墙钟 42 分 05.6 秒 / 312,075 输出 tokens / 288.3 tok/s；Run #002 墙钟 3 小时 44 分 54.9 秒 / 1,452,524 tokens / 303.73 tok/s。解码吞吐接近，任务规模/目标不同。 |
| 记录 / 模型卡 | [record.json](runs/20261227-002-basalt-qwen4-emberforge/record.json) · [Run #002 README（提示词全文、时间线、截图、归属）](runs/20261227-002-basalt-qwen4-emberforge/README.md) |

### Run #003–#009 · 后续七轮（2026-12-27 晚 → 2026-12-28）

全部为本地 `basalt/qwen4`（Qwen4 35B A3B · Basalt NVFP4，Basalt v0.11.0，maxTokens 32768，request-context 131072，temperature/top_p/top_k 未记录）。区别在提示词、`reasoningEffort` 与 DSH 预设；原始日志均逐条复算并与投影对账。

| Run | 提示词（规范库） | 档位 / preset | 墙钟 | 输出 tokens | 平均解码 tok/s | 回复 / 工具 | 核心事实 |
| --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| **#003** speaker | `speaker-showcase-v1` · 170字符 | max / standard | 1分42.60秒 | 13,493 | 271.87 | 10 / 9 | Babylon.js AURORA X1 单文件，外部 CDN；单轮直出 |
| **#004** r3f | `r3f-product-v1` · 201字符 | max / standard | 18分19.65秒 | 92,978 | 261.17 | 29 / 53 | React Three Fiber + Vite + BoomBox GLB + drei；首轮被用户中止，换源后完成；发布托管仅改相对路径前缀 |
| **#005** mechwhale | `mechwhale-v1` · 1512字符 | **max / standard** | **13小时32分56.35秒** | **5,175,520** | 306.61 | 1617 / 2588 | 机械鲸首次极端长程：1297请求、2885次compaction、turn5撞32768 max-tokens后约2h54m恢复；最终完成但成本/效率问题显著 |
| **#006** leviathan | **同一 `mechwhale-v1`** | **high / standard** | **1小时23分17.21秒** | **417,668** | 287.37 | 227 / 327 | 同原文换 high 的复测；最终 smoke 241帧/483 meshes/104,872顶点/无问题；相对 #005 输出约−91.9%、墙钟约−89.6%（非同变量严格实验） |
| **#007** energy | `energy-core-v1` · 49字符 | high / basalt-adaptive | 74.13秒 | 11,926 | 323.81 | 18 / 24 | 短提示→金属机械能量核心；本地vendored Babylon离线，QA四视图ok/issues[]，115 meshes |
| **#008** pump | `pump-twin-v1` · 750字符 | high / basalt-adaptive | 27分37.69秒 | 110,229 | 328.41 | 63 / 87 | 赛博朋克泵机热感数字孪生；turn1 RAM guard中止，隔16m44.7s恢复完成；emissive/线框脉冲/Glow/pipeline，QA 62 meshes |
| **#009** studio | `studio-lamp-v1` · 887字符 | high / basalt-adaptive | 4分40.59秒 | 62,826 | 309.24 | 35 / 60 | 暗棚台灯PBR材质配置器；预实例材质/chip+拾取高亮，QA/交互探针；输出较少但美术/细节边界见记录 |

- 每轮详细证据：`runs/<runId>/record.json`；提示词原文：`prompts/<id>.md`；预览：`docs/screenshots/2026122*-*.png`；可玩副本：`docs/demos/<runId>/`。
- 硬件复测（发布阶段，Headless Chrome 159 + RTX 5070 Ti，1600×1000，各约3秒单次rAF）分别为：#003 216.24、#004 228.21、#005 126.24、#006 100.64、#007 234.36、#008 129.02、#009 199.19 fps。只证明产物可运行与大致流畅度，不是模型生成速度、不是严格渲染 benchmark。
- 自动生成的 [COMPARISON.md](COMPARISON.md) 包含 9 行事实总表、8 组同题分组；`mechwhale-v1` 组已自动并排 #005/#006。在线面板：<https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html>。

下一轮要做的只是：准备提示词/模型配置 → 跑 → 复制模板填实测 → `npm run bench:sync` → push。页面与对比表会自动多一行，不需要再改展示代码。
