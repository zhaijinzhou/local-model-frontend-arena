# 🧪 本地模型前端极限评测场 · Local Model Frontend Arena · 自动对比台账

> 本文件由 `npm run bench:sync` 从 `experiments/runs/*/record.json` 自动生成，请勿手改；请改记录后重新同步。

生成时间：`2026-12-28T11:04:26.830Z` · 已登记 **9** 轮 · **1** 个模型 · **8** 个提示词版本

## 总览

| 指标 | 累计 / 覆盖 |
| --- | ---: |
| 已登记 Run | 9 |
| 被测模型（provider/model） | 1 |
| 提示词版本（id@version） | 8 |
| 同提示词对比组 | 8 |
| 模型输出 tokens 合计（含 reasoning/工具参数口径） | 7,649,239 |
| 墙钟耗时合计（各 run 含间隔） | 20 小时 16 分 48.73 秒 |

## ⓪ 跨提示词事实一览（只并列记录，不按不同题排名）

| Run | 模型 | 提示词 | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 / 工具调用 |
| --- | --- | --- | --- | ---: | ---: | ---: | ---: |
| ★ `20261227-001-basalt-qwen4-tiejiangjie` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · max · preset standard | `tiejiangjie-v1@v1`<br>Three.js 中世纪奇幻铁匠铺街景 · 完整原始需求 | completed | 42 分 5.59 秒 | 312,075 | 288.3 | 214 / 291 |
| `20261227-002-basalt-qwen4-emberforge` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · max · preset standard | `emberforge-v1@v1`<br>Three.js 风格化中世纪奇幻铁匠铺 · 12×12m 收藏级微缩场景（原始完整需求） | completed | 3 小时 44 分 54.92 秒 | 1,452,524 | 303.7 | 632 / 1031 |
| `20261227-003-basalt-qwen4-speaker` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · max · preset standard | `speaker-showcase-v1@v1`<br>Babylon.js 科技感桌面音箱展示场景（原始需求） | completed | 1 分 42.60 秒 | 13,493 | 271.9 | 10 / 9 |
| `20261227-004-basalt-qwen4-r3f-product` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · max · preset standard | `r3f-product-v1@v1`<br>React Three Fiber 产品展示页（初始需求，后续换源为安装反馈） | completed | 18 分 19.65 秒 | 92,978 | 261.2 | 29 / 53 |
| `20261227-005-basalt-qwen4-mechwhale` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · max · preset standard | `mechwhale-v1@v1`<br>Babylon.js 博物馆收藏级原创奇幻机械鲸鱼（两轮共用同一原文） | completed | 13 小时 32 分 56.35 秒 | 5,175,520 | 306.6 | 1617 / 2588 |
| `20261228-006-basalt-qwen4-leviathan-high` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · high · preset standard | `mechwhale-v1@v1`<br>Babylon.js 博物馆收藏级原创奇幻机械鲸鱼（与 Run #005 同一规范原文） | completed | 1 小时 23 分 17.21 秒 | 417,668 | 287.4 | 227 / 327 |
| `20261228-007-basalt-qwen4-energy-core` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · high · preset basalt-adaptive | `energy-core-v1@v1`<br>Babylon.js 有金属质感的机械能量核心（49字符短提示） | completed | 74.13 s | 11,926 | 323.8 | 18 / 24 |
| `20261228-008-basalt-qwen4-pump-twin` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · high · preset basalt-adaptive | `pump-twin-v1@v1`<br>Babylon.js 赛博朋克数字孪生泵机/涡轮热感监控（原始完整需求） | completed | 27 分 37.69 秒 | 110,229 | 328.4 | 63 / 87 |
| `20261228-009-basalt-qwen4-studio-lamp` | Qwen4 35B A3B · Basalt NVFP4<br>`basalt/qwen4` · high · preset basalt-adaptive | `studio-lamp-v1@v1`<br>Babylon.js 暗色摄影棚 PBR 材质配置器（原始完整需求） | completed | 4 分 40.59 秒 | 62,826 | 309.2 | 35 / 60 |

> 不同提示词对应的任务规模/目标不同：上表只让事实可见，不把绝对耗时或 tokens 当作同题优劣评分；同题对照请看 ①。

## ① 生成效率与推理参数（同提示词分组对比）

### `tiejiangjie-v1@v1` · Three.js 中世纪奇幻铁匠铺街景 · 完整原始需求

> 当前该提示词组只有 1 条基线记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| ★ `20261227-001-basalt-qwen4-tiejiangjie` | 2026-12-27 13:37:05.012 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh<br>preset `standard` | 32768 | 未记录 | completed | 42 分 5.59 秒 | 312,075 | 288.3 | 214 | 291 |

### `emberforge-v1@v1` · Three.js 风格化中世纪奇幻铁匠铺 · 12×12m 收藏级微缩场景（原始完整需求）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261227-002-basalt-qwen4-emberforge` | 2026-12-27 16:25:48.086 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh<br>preset `standard` | 32768 | 未记录 | completed | 3 小时 44 分 54.92 秒 | 1,452,524 | 303.7 | 632 | 1031 |

### `speaker-showcase-v1@v1` · Babylon.js 科技感桌面音箱展示场景（原始需求）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261227-003-basalt-qwen4-speaker` | 2026-12-27 21:07:35.907 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh<br>preset `standard` | 32768 | 未记录 | completed | 1 分 42.60 秒 | 13,493 | 271.9 | 10 | 9 |

### `r3f-product-v1@v1` · React Three Fiber 产品展示页（初始需求，后续换源为安装反馈）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261227-004-basalt-qwen4-r3f-product` | 2026-12-27 21:12:07.587 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh<br>preset `standard` | 32768 | 未记录 | completed | 18 分 19.65 秒 | 92,978 | 261.2 | 29 | 53 |

### `mechwhale-v1@v1` · Babylon.js 博物馆收藏级原创奇幻机械鲸鱼（两轮共用同一原文）

> 共 2 条同提示词结果，可按列横向比较。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261227-005-basalt-qwen4-mechwhale` | 2026-12-27 23:46:15.024 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `max` → xhigh<br>preset `standard` | 32768 | 未记录 | completed | 13 小时 32 分 56.35 秒 | 5,175,520 | 306.6 | 1617 | 2588 |
| `20261228-006-basalt-qwen4-leviathan-high` | 2026-12-28 14:59:11.814 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `high` → high<br>preset `standard` | 32768 | 未记录 | completed | 1 小时 23 分 17.21 秒 | 417,668 | 287.4 | 227 | 327 |

### `energy-core-v1@v1` · Babylon.js 有金属质感的机械能量核心（49字符短提示）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261228-007-basalt-qwen4-energy-core` | 2026-12-28 17:32:23.432 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `high` → high<br>preset `basalt-adaptive` | 32768 | 未记录 | completed | 74.13 s | 11,926 | 323.8 | 18 | 24 |

### `pump-twin-v1@v1` · Babylon.js 赛博朋克数字孪生泵机/涡轮热感监控（原始完整需求）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261228-008-basalt-qwen4-pump-twin` | 2026-12-28 18:03:30.593 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `high` → high<br>preset `basalt-adaptive` | 32768 | 未记录 | completed | 27 分 37.69 秒 | 110,229 | 328.4 | 63 | 87 |

### `studio-lamp-v1@v1` · Babylon.js 暗色摄影棚 PBR 材质配置器（原始完整需求）

> 当前该提示词组只有 1 条记录；再追加同 `prompt.id@version` 的新 run 后，会自动在下方并排。

| Run | 提交时间 | 模型 | 运行时 / 量化 | reasoningEffort | maxTokens | temperature / top_p | 状态 | 墙钟 | 输出 tokens | 平均 tok/s | 模型回复 | 工具调用 |
| --- | --- | --- | --- | --- | ---: | --- | --- | ---: | ---: | ---: | ---: | ---: |
| `20261228-009-basalt-qwen4-studio-lamp` | 2026-12-28 18:39:08.709 | **Qwen4 35B A3B · Basalt NVFP4**<br>`basalt/qwen4` | Basalt v0.11.0 · NVFP4 | `high` → high<br>preset `basalt-adaptive` | 32768 | 未记录 | completed | 4 分 40.59 秒 | 62,826 | 309.2 | 35 | 60 |

## ② 产物质量与下游实测（只登记有证据的指标）

| Run | 构建 / 运行方式 | 单文件交付 | 离线本地打开验证 | WebGL 渲染 | 产物硬件 GPU fps | 软件回退 fps | Draw calls | 三角面 | 人工 Rubric |
| --- | --- | --- | --- | --- | ---: | ---: | ---: | ---: | --- |
| `20261227-001-basalt-qwen4-tiejiangjie` | ✅ | ✅ | ✅ | ✅ | 240.04 | 7.98–8.17 | 535 | 806,895 | 待评分（null） |
| `20261227-002-basalt-qwen4-emberforge` | ✅ 无需构建（原生 HTML/ESM 直跑） | — 本提示词不要求 | ✅ | ✅ | 237.53 | — | 1356 | 151,963 | 待评分（null） |
| `20261227-003-basalt-qwen4-speaker` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ❌ | ✅ | 216.24 | — | — | — | 待评分（null） |
| `20261227-004-basalt-qwen4-r3f-product` | ✅ | — | ❌ | ✅ | 228.21 | — | — | — | 待评分（null） |
| `20261227-005-basalt-qwen4-mechwhale` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ✅ | ✅ | 126.24 | — | — | — | 待评分（null） |
| `20261228-006-basalt-qwen4-leviathan-high` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ✅ | ✅ | 100.64 | — | — | — | 待评分（null） |
| `20261228-007-basalt-qwen4-energy-core` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ✅ | ✅ | 234.36 | — | — | — | 待评分（null） |
| `20261228-008-basalt-qwen4-pump-twin` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ✅ | ✅ | 129.02 | — | — | — | 待评分（null） |
| `20261228-009-basalt-qwen4-studio-lamp` | ✅ 无需构建（原生 HTML/ESM 直跑） | — | ✅ | ✅ | 199.19 | — | — | — | 待评分（null） |

> 产物 fps 是生成物在浏览器里的 WebGL 渲染性能，不是大语言模型推理速度；若产物经过发布阶段人工加固，须在 `evaluation.objective.finalArtifactHasPostGenerationChanges` 标注，不能冒充模型原始成绩。不同提示词对交付形态要求不同（单文件 HTML、原生 ESM 多文件……），「不要求」不等于失败。

## 公开平台对照席位

**公开平台同题实测：0 条已登记。** 所审计工作区的新增生成记录全部来自本地 `basalt/qwen4`；没有把任何公开平台的宣传跑分或不同提示词结果冒充同题对照。

对照规则见 [PUBLIC-PLATFORM-PROTOCOL.md](PUBLIC-PLATFORM-PROTOCOL.md)：同 `prompt.id@version`、标注平台/版本/日期/使用方式、墙钟/tokens 只填平台公布或实测值（未知 null）、产物预览与人工 Rubric 同标准。

## ③ 如何追加下一轮

1. 新提示词或修订：在 `experiments/prompts/` 新建文件，不改旧文件；更新 `prompt.id/version`。
2. 新建 `experiments/runs/YYYYMMDD-NNN-<model>-<prompt-slug>/record.json`，从 `experiments/templates/record.template.json` 复制填写。
3. 若产出了新 demo：单文件放到 `docs/demos/<runId>/index.html`；不要覆盖基线 `docs/index.html`。
4. 在本机执行 `npm run bench:sync`：校验、重算本表与 `docs/benchmark.html`。
5. 提交并上传；同一提示词版本的不同模型/调参会自动并排。
