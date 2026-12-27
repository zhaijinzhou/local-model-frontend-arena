# 后续 Run 的生成物 Demo 存放区

这里是各轮实验生成物的公开 demo 目录，**不覆盖**基线在线体验 `docs/index.html`。

当前已发布：

- `20261227-002-basalt-qwen4-emberforge/` — Run #002「余烬铁匠铺 · EMBERFORGE」，本地千问4 35B 按 `emberforge-v1` 提示词生成的原生 ESM 多文件微缩场景，原样复制、未改源码。在线：<https://zhaijinzhou.github.io/blacksmith-street/demos/20261227-002-basalt-qwen4-emberforge/>

每轮有可玩的单文件生成物时：

```text
docs/demos/<runId>/index.html
```

例如（实际已登记的第二轮）：

```text
docs/demos/20261227-002-basalt-qwen4-emberforge/index.html
```

对应在线地址：`https://zhaijinzhou.github.io/blacksmith-street/demos/20261227-002-basalt-qwen4-emberforge/`

多文件 ESM 产物连同 `src/`、`vendor/` 一起放在该 run 的目录下；单文件产物则直接是 `index.html`。

然后在 `experiments/runs/<runId>/record.json` 的 `artifacts` 里登记：

```json
{
  "type": "online-demo",
  "publicPath": "docs/demos/<runId>/index.html",
  "url": "https://zhaijinzhou.github.io/blacksmith-street/demos/<runId>/",
  "producer": "<生成模型>（哪些是后续人工加固请另注）",
  "bytes": 0,
  "sha256": "<构建产物的 sha256>"
}
```

执行 `npm run bench:sync` 后，在线台账 `docs/benchmark.html` 的 Run 卡片会优先链接到该 run 的 `artifacts.url`。

约定：单文件 demo 通常几百 KB；小型多文件源码 + vendor 依赖约 2 MB 也可以放 main（Run #002 即如此）。若是几十 MB 的多文件构建或资源包，请改用 git 标签 `run/<runId>` 或 GitHub Release 资产，不把大量二进制/`node_modules` 塞进 main。
