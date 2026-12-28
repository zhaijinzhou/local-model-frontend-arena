# 🆚 公开平台对照协议 · Public Platform Protocol v1

> 目的：让**本地模型前端极限测试**与公开平台（ChatGPT、Claude、Gemini、Grok、DeepSeek、通义千问、Kimi、豆包等）的结果可以公平并排，而不是拿厂商宣传跑分或不同题目的截图互相比较。
>
> **当前状态（2026-12-28 审计）**：本仓库已登记 9 条真实 Run，全部是本地 `basalt/qwen4`。在 `E:\test`、`E:\test1` 及 DSH 会话日志中没有发现「同一提示词交给公开平台生成」的产物或记录，因此**公开平台同题实测 = 0 条**。在线面板与自动对比表明确显示 0；没有用任何公开平台的通用榜单数字、营销案例或其它提示词结果冒充对照。名额已预留，证据到了只追加记录。

## 1. 对照必须同题

- 以 `prompt.id@version` + `prompt.sha256` 对齐；例如机械鲸对照必须用 `mechwhale-v1@v1`，原文 `experiments/prompts/mechwhale-v1.md`，不能改用别的鲸鱼 prompt。
- 公开平台如果对提示词做了截断、改写、系统预置增强、联网检索或人工二次拼接，必须在 `notes/deployment` 标出，不能仍称同题单变量。
- 同一平台不同模型版本、不同日期、不同入口（Web/App/API/Agent/Canvas）都算不同条件；写清版本或「网页未标明」并记 null，不假设等价。

## 2. Run 记录怎么写

公开平台结果与本地一样放进 `experiments/runs/<runId>/record.json`（继续使用 `local-model-eval/run/v1`，允许扩展字段）：

```json
{
  "runId": "YYYYMMDD-NNN-openai-gpt-x-speaker",
  "status": "completed",
  "model": { "provider": "openai", "modelId": "<平台明确版本或 web-unlabeled>", "displayName": "<公开产品名>" },
  "deployment": {
    "scope": "remote-api 或 public-web（扩展标注）",
    "endpoint": "https://…（可公开的入口）",
    "accessMode": "api | web-chat | agent-canvas",
    "region": "<地区/套餐档位，若与结果有关>",
    "date": "YYYY-MM-DD",
    "toolsEnabled": "<联网/代码解释器/画布等实际状态>"
  },
  "inference": {
    "reasoningEffort": "平台公开档位或 unknown",
    "maxTokens": null,
    "sampling": { "status": "not-recorded", "temperature": null, "topP": null }
  },
  "timeline": [ { "turn": 1, "start": "…", "end": "…", "wallSeconds": 0, "outcome": "completed" } ],
  "totals": { "wallSeconds": 0, "outputTokens": null, "modelMessages": 0, "toolCalls": null },
  "artifacts": [ { "type": "screenshot", "publicPath": "docs/screenshots/<runId>-….png" } ],
  "evaluation": { "rubric": { "status": "not-yet-scored", "instructionCoverage": null, "visualQuality": null, "interaction": null, "codeQuality": null, "robustness": null } }
}
```

说明：

- 现有 validator 要求 `totals.outputTokens`、`modelMessages`、`toolCalls` 为整数；公开平台未公布的字段在录入前需扩展脚本/记录为 nullable，并把「未公布」与「实测为0」区分开，不能用 0 或猜测值填。
- `provider/modelId/displayName` 必填，网页端确实不显示版本就写 `web-unlabeled` 并在 notes 说明，不硬编一个版本号。
- 提示词仍是用户原文逐字文件；公开平台若拒答、截断或需要多轮才继续，timeline 如实记 aborted / refused / resumed，不算 completed。

## 3. 时间怎么比

| 指标 | 口径 |
| --- | --- |
| 墙钟 `wallSeconds` | 从把原始提示词交给平台 → 最终可打开产物/最终答复；包含排队、限流、平台重试与人工等待，并把这些分开备注 |
| 有效计算时间 | 平台只公布「思考/生成秒数」时另记 `platformReportedGenerationSeconds`，不与本地墙钟混为一列 |
| 多轮 | 每次用户追加提示（如「继续」「换源」）单独记 turn，不能把人工多轮包装成一次完成 |
| 首 token / 流式 | 平台公布则记 `platformReportedTtftMs`；未公布 null |
| 本地基线 | `totals.llmMs/toolMs/decodeMs` 与墙钟已分栏；本地 token 是 API 用量口径含 reasoning/工具参数，不直接等同公开平台计费 token |

## 4. 用量与成本怎么比

- 公开平台只在**官网账单、API usage 或界面明确显示**时填 `outputTokens/inputTokens`；未公布 → `null` 并标 `not-disclosed`。
- 订阅制不公开 tokens 时，可记录套餐月费/消息额度/是否触发上限，但不要折算成「等价 tokens」当作实测。
- 本地的电费、显卡折旧、模型权重 32.02 GiB 与 Basalt 运行时也是本地成本，若比较成本应另列口径；当前台账只记录 tokens/墙钟/tok/s，不宣称总成本谁更低。

## 5. 产物与预览怎么存

- 公开平台通常不提供可下载、可复现的源码。至少归档：最终答复文本、生成代码（若平台给出）、可访问链接（注明会过期/需登录）、**本地保存的原始分辨率截图/录屏**、访问日期。
- 若平台生成物托管在临时沙盒，尽量在失效前把截图/必要代码副本放入 `docs/screenshots/` 或对应 run；不要只记一个会过期的 URL。
- 与本仓库相同：原始平台完整会话/账号信息不必公开，只公开提示词原文自身（同本地）、聚合统计、可验证结果。

## 6. 效果怎么评

- 客观层：是否产出可运行页面、是否黑屏/报错、是否支持交互与要求的关键 API/材质/动效、响应式、浏览器兼容；保留截图和冒烟证据。
- 人工 Rubric 统一 0–5，五项：`instructionCoverage` 指令覆盖、`visualQuality` 视觉完成度、`interaction` 交互正确性/流畅性、`codeQuality` 代码结构可维护性、`robustness` 稳定性/边界处理。
- 建议锚点：0 未实现/完全不可用；1 仅碎片/大面积缺失；2 能跑但明显缺陷或仅完成一半；3 基本达标、明显可改进；4 完整且高质量；5 近乎无懈可击的收藏级/生产级。由实际评审者给分；未评分必须 null，不让生成模型或发布脚本自打分。
- 画面截取尺寸/机位/动态相位尽量一致；产品/展示题同时保留默认态和交互态截图（如本仓库 Run #009 的默认 vs 拉丝金属选中态），避免只挑最好看的一帧。

## 7. 公开平台录入后的自动呈现

满足协议并同步 `npm run bench:sync` 后：

1. 在线面板顶部「被测模型」会从 1 增加，公开平台的 Run 卡片进入台账；
2. 「同提示词对比」把相同 `prompt.id@version` 的本地与公开记录放在同一张表；
3. 「公开平台对照席位」从 0 条提示占位变为真实对照表；
4. 人工 Rubric 尚未评分仍为 `null`，不会因为平台名气或价格自动加分。

> 一句话：**公开平台数字只来自同题、可追溯、注明口径的真实记录。没有证据就明确空白；不编、不借、不混。**
