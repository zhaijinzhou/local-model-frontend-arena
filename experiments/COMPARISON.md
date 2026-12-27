# 🧪 本地模型能力测试 · 自动对比台账

> 本文件由 `npm run bench:sync` 从 `experiments/runs/*/record.json` 自动生成，请勿手改；请改记录后重新同步。

生成时间：`2026-12-27T12:44:00.444Z` · 已登记 **2** 轮 · **1** 个模型 · **2** 个提示词版本

## 总览

| 指标 | 累计 / 覆盖 |
| --- | ---: |
| 已登记 Run | 2 |
| 被测模型（provider/model） | 1 |
| 提示词版本（id@version） | 2 |
| 同提示词对比组 | 2 |
| 模型输出 tokens 合计（含 reasoning/工具参数口径） | 1,764,599 |
| 墙钟耗时合计（各 run 含间隔） | 4 小时 27 分 0.51 秒 |

## ⓪ 跨提示词事实一览（只并列记录，不按不同题排名）

| Run | 模型 | 提示词 | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 / 工具调用 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| ★ `20261227-001-basalt-qwen4-tiejiangjie` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` | `tiejiangjie-v1@v1`<br>Three.js 中世纪奇幻铁匠铺街景 · 完整原始需求 | completed | 42 分 5.59 秒 | 312,075 | 288.3 | 214 / 291 |
| `20261227-002-basalt-qwen4-emberforge` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` | `emberforge-v1@v1`<br>Three.js 风格化中世纪奇幻铁匠铺 · 12×12m 收藏级微缩场景（原始完整需求） | completed | 3 小时 44 分 54.92 秒 | 1,452,524 | 303.7 | 632 / 1031 |

> 不同提示词对应的任务规模/目标不同：上表只让事实可见，不把绝对耗时或 tokens 当作同题优劣评分；同题对照请看 ①。

## ① 生成效率与推理参数（同提示词分组对比）

### `tiejiangjie-v1@v1` · Three.js 中世纪奇幻铁匠铺街景 · 完整原始需求

> 当前该提示词组只有 1 条基线记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| ★ `20261227-001-basalt-qwen4-tiejiangjie` | 2026-12-27 13:37:05.012 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh | 32768 | 未记录 | completed | 42 分 5.59 秒 | 312,075 | 288.3 | 214 | 291 |

### `emberforge-v1@v1` · Three.js 风格化中世纪奇幻铁匠铺 · 12×12m 收藏级微缩场景（原始完整需求）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261227-002-basalt-qwen4-emberforge` | 2026-12-27 16:25:48.086 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh | 32768 | 未记录 | completed | 3 小时 44 分 54.92 秒 | 1,452,524 | 303.7 | 632 | 1031 |

## ② 产物质量与下游实测（只登记有证据的指标）

| Run | 构建 / 运行方式 | 单文件交付 | 离线本地打开验证 | WebGL 渲染 | 产物硬件 GPU fps | 软件回退 fps | Draw calls | 三角面 | 人工 Rubric |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `20261227-001-basalt-qwen4-tiejiangjie` | ✅ | ✅ | ✅ | ✅ | 240.04 | 7.98–8.17 | 535 | 806,895 | 待评分（null） |
| `20261227-002-basalt-qwen4-emberforge` | ✅ 无需构建（原生 ESM 直跑） | — 本提示词不要求 | ✅ | ✅ | 237.53 | — | 1356 | 151,963 | 待评分（null） |

> 产物 fps 是生成物在浏览器里的 WebGL 渲染性能，不是大语言模型推理速度；若产物经过发布阶段人工加固，须在 `evaluation.objective.finalArtifactHasPostGenerationChanges` 标注，不能冒充模型原始成绩。不同提示词对交付形态要求不同（单文件 HTML、原生 ESM 多文件……），「不要求」不等于失败。

## ③ 如何追加下一轮

1. 新提示词或修订：在 `experiments/prompts/` 新建文件，不改旧文件；更新 `prompt.id/version`。
2. 新建 `experiments/runs/YYYYMMDD-NNN-<model>-<prompt-slug>/record.json`，从 `experiments/templates/record.template.json` 复制填写。
3. 若产出了新 demo：单文件放到 `docs/demos/<runId>/index.html`；不要覆盖基线 `docs/index.html`。
4. 在本机执行 `npm run bench:sync`：校验、重算本表与 `docs/benchmark.html`。
5. 提交并上传；同一提示词版本的不同模型/调参会自动并排。
