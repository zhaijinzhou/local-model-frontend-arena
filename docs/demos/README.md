# 后续 Run 的生成物 Demo 存放区

这里是各轮实验生成物的公开 demo 目录，**不覆盖**基线在线体验 `docs/index.html`。

当前已发布 8 个独立 Run 生成物（Run #001 基线在上一层 `docs/index.html`）：

| Run | 目录 | 形态 / 说明 |
| --- | --- | --- |
| #002 | `20261227-002-basalt-qwen4-emberforge/` | Three.js r180 原生 ESM 微缩工坊，原样复制 |
| #003 | `20261227-003-basalt-qwen4-speaker/` | AURORA X1 单 HTML；Babylon/HDR 通过外部 CDN 加载 |
| #004 | `20261227-004-basalt-qwen4-r3f-product/` | R3F/Vite 构建产物；发布阶段仅重写 `/assets`、`/models` 为相对路径；studio HDR 首次需联网 |
| #005 | `20261227-005-basalt-qwen4-mechwhale/` | 机械鲸 max 档；原始项目含 scripts/vendor，原样复制 |
| #006 | `20261228-006-basalt-qwen4-leviathan-high/` | 同提示词 high 档 Leviathan Machina；原样复制 |
| #007 | `20261228-007-basalt-qwen4-energy-core/` | 49 字短提示机械能量核心；本地 vendor Babylon 完全离线 |
| #008 | `20261228-008-basalt-qwen4-pump-twin/` | 热感数字孪生泵机；本地 vendor Babylon 完全离线 |
| #009 | `20261228-009-basalt-qwen4-studio-lamp/` | 暗棚台灯 PBR 配置器；本地 vendor Babylon 完全离线 |

在线评测场：<https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html>；每个 demo 地址为 `https://zhaijinzhou.github.io/local-model-frontend-arena/demos/<runId>/`。

每轮有可玩的单文件生成物时：

```text
docs/demos/<runId>/index.html
```

例如（实际已登记的第二轮）：

```text
docs/demos/20261227-002-basalt-qwen4-emberforge/index.html
```

对应在线地址：`https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261227-002-basalt-qwen4-emberforge/`

多文件 ESM 产物连同 `src/`、`vendor/` 一起放在该 run 的目录下；单文件产物则直接是 `index.html`。

然后在 `experiments/runs/<runId>/record.json` 的 `artifacts` 里登记：

```json
{
  "type": "online-demo",
  "publicPath": "docs/demos/<runId>/index.html",
  "url": "https://zhaijinzhou.github.io/local-model-frontend-arena/demos/<runId>/",
  "producer": "<生成模型>（哪些是后续人工加固请另注）",
  "bytes": 0,
  "sha256": "<构建产物的 sha256>"
}
```

执行 `npm run bench:sync` 后，在线台账 `docs/benchmark.html` 的 Run 卡片会优先链接到该 run 的 `artifacts.url`。

约定：单文件 demo 通常几百 KB；小型多文件源码 + vendor 依赖约 2 MB 也可以放 main（Run #002 即如此）。若是几十 MB 的多文件构建或资源包，请改用 git 标签 `run/<runId>` 或 GitHub Release 资产，不把大量二进制/`node_modules` 塞进 main。
