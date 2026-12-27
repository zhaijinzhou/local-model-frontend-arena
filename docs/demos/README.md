# 后续 Run 的生成物 Demo 存放区

这里是给以后多轮测试预留的目录，**不覆盖**基线在线体验 `docs/index.html`。

每轮有可玩的单文件生成物时：

```text
docs/demos/<runId>/index.html
```

例如：

```text
docs/demos/20261227-002-basalt-qwen4-tiejiangjie-high/index.html
```

对应在线地址：`https://zhaijinzhou.github.io/blacksmith-street/demos/<runId>/`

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

约定：单文件 demo 通常几百 KB，放 main 可接受；若是几十 MB 的多文件构建或资源包，请改用 git 标签 `run/<runId>` 或 GitHub Release 资产，不把大量二进制塞进 main。
