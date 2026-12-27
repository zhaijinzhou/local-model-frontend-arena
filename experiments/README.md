# 🧪 本地模型能力测试 · 实验台账

这里是「铁匠街」仓库为**多轮本地模型测试、不同提示词对照、多次上传**预留的长期空间。  
原则只有一句：**提示词原文不可变；每次测试追加一个 run；只从记录自动生成对比，不手改对比结果。**

- 在线对比面板：<https://zhaijinzhou.github.io/blacksmith-street/benchmark.html>
- Markdown 对比表：[COMPARISON.md](COMPARISON.md)
- 机器可读索引：[index.json](index.json)
- 当前唯一基线：`20261227-001-basalt-qwen4-tiejiangjie`（本地千问4 35B，详见[基线模型卡](#当前基线)）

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
│  └─ tiejiangjie-v1.md      # 当前基线原始提示词（2,953 字符，SHA-256 1eb73d94…fef）
└─ runs/                     # ★ 每轮测试一个目录，永不覆盖
   └─ 20261227-001-basalt-qwen4-tiejiangjie/
      └─ record.json         # 这一轮的唯一事实来源：模型/部署/调参/时间线/tokens/评价/产物/归属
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

面板与 `COMPARISON.md` 按 `prompt.id@version` 分组。`tiejiangjie-v1` 的 run 只和 `tiejiangjie-v1` 的其它 run 同表。换题（不同 id/version）自动进入另一个组，**不把不同提示词任务的绝对 tokens/fps 硬比成排名**。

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

## 4. 当前基线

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

下一轮要做的只是：准备提示词/模型配置 → 跑 → 复制模板填实测 → `npm run bench:sync` → push。页面与对比表会自动多一行，不需要再改展示代码。
