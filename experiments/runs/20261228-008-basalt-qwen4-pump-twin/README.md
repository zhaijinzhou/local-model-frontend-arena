# Run #008 · TURBINE–PUMP UNIT 07 · 赛博朋克工业数字孪生热感监控

> **Qwen4 35B A3B · Basalt NVFP4** · provider `basalt` / model `qwen4` · reasoning `high` · preset `basalt-adaptive` · completed

![TURBINE–PUMP UNIT 07 · 赛博朋克工业数字孪生热感监控 实机预览](<../../../docs/screenshots/20261228-008-pump-twin-default.png>)

## ⚡ 一眼看懂

| 项 | 实测 / 原文 |
| --- | --- |
| 提示词 | `pump-twin-v1@v1` · Babylon.js 赛博朋克数字孪生泵机/涡轮热感监控（原始完整需求） |
| 规模 / 哈希 | **750 字符 / 7 行 / 1,484 bytes** · SHA-256 `e3211f7e8a510b42136d4aa8d1205099b059fa5a531b0a0aff82e7877dac8065`<br>原始输入为 CRLF；规范库仅统一换行符为 LF，文字未改 |
| 墙钟 | **27 分 37.687 秒**（2026-12-28 18:03:30.593 起，Asia/Shanghai） |
| 输出 tokens | **110,229**（含 reasoning/工具参数口径）；未缓存输入 223,576；缓存读取 3,814,279 |
| 模型 / 工具 / 编排 | llmMs 372,736 · toolMs 198,525 · 其余墙钟约 18 分 6.426 秒 |
| 平均解码吞吐 | **328.41 output tokens/s**（decodeTokens÷decodeMs，非峰值）；含TTFT的整体 295.73 tok/s |
| 回复 / 工具调用 | **63 / 87** |
| 上下文压缩事件 | start 5 / end 5 / summary 5 |
| 产物位置（本机） | `E:\test1\pump-twin` |
| 公开可玩副本 | [20261228-008-basalt-qwen4-pump-twin](../../../docs/demos/20261228-008-basalt-qwen4-pump-twin/) · [在线打开](https://zhaijinzhou.github.io/local-model-frontend-arena/demos/20261228-008-basalt-qwen4-pump-twin/) |
| 硬件复测 | 129.02 fps · ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11) · 1600×1000 单次约3秒 rAF；这是生成物渲染，不是模型生成速度 |
| 人工 Rubric | **未评分（null）**；本页不替评审者打分 |

## 🧠 过程解读

高约束提示：颜色必须由 emissiveColor 驱动、异常件叠 wireframe ShaderMaterial 做全局脉冲、30Hz onBeforeRenderObservable 数据更新、材质预热不重建、GlowLayer blurKernelSize64/intensity0.8、DefaultRenderingPipeline bloomThreshold≈0.1 + 色散。第一次尝试在 18:04 因宿主内存低水位被 DSH RAM guard 中止（1266MiB free <2048MiB），当时已进行大量 API 核对与草稿；18:21 goal resume 后完成 index.html 并自动 QA。最终视觉是极强霓虹热感、粉紫/橙红异常件和冷青正常件，左侧 9 项温度面板、30Hz 数据更新。QA `ok:true, issues:[]`、62 meshes、无效网格0，但报告仍有主壳径向法线 warning/manual_review_required。耗时 27m37.69s 里包含约16m44.7s 中断等待，有效尝试约10m53s。

## ⏱ 原始时间线（逐轮求和与 DSH 对账）

| Turn | 这一轮做了什么 | 起 → 止 | 墙钟 | 回复 | 工具 | 输出 tokens | 结果 |
| ---: | --- | --- | ---: | ---: | ---: | ---: | --- |
| 1 | 首轮尝试（已产出局部过程）：逐项核对 Babylon 9.40 API/单行源码，turn于18:04因宿主 RAM 低水位中止（1266MiB <2048MiB guard） | 18:03:30.593 → 18:04:44.237 | 73.644 秒 | 7 | 10 | 9,669 | error · RAM low (1266 MiB free < 2048 MiB guard): request stopped; other programs took 2326 MiB since the engine was ready |
| 2 | 18:21 goal resume 后继续：完成 index.html 场景/材质预热/30Hz数据映射/GlowLayer/管线，最终 QA与交付 | 18:21:28.939 → 18:31:08.280 | 9 分 39.341 秒 | 56 | 77 | 100,560 | completed |

> 墙钟含 turn1 被 RAM guard 中止后等待恢复的约16分44.7秒；有效尝试合计约10分52.985秒。 token 统计来自原始 `assistant/message.usage`，与 DSH `sessionStats/tokenUsage` 一致。

## 📝 原始提示词（全文，未删改文字）

规范文件：[../../prompts/pump-twin-v1.md](../../prompts/pump-twin-v1.md)；哈希见上。

````text
用 Babylon.js 构建一个赛博朋克工业监控风格的数字孪生场景。场景底色设为极暗蓝黑（scene.clearColor 用 Color4(0.03, 0.04, 0.08, 1)），相机用 ArcRotateCamera 以低角度俯视一台由基本几何体拼装的泵机/涡轮机组。

核心是数据驱动的“热感”材质：每个部件挂载一个 PBRMaterial，但不要直接改 albedoColor——改用 emissiveColor 驱动颜色变化。温度正常时 emissive 为冷青色（#00e5ff），超过阈值后向品红→橙红渐变；同时叠一层 GlowLayer，设置 blurKernelSize: 64、intensity: 0.8，让异常部件在暗场景中“烧”出光晕。对于“数据异常”的部件，额外克隆一个 wireframe 网格叠在上面，通过自定义 ShaderMaterial 让线框的 alpha 随一个全局“警报脉冲”uniform 做正弦振荡，脉冲频率与异常等级挂钩。

数据模拟函数以 30Hz 更新一组部件温度值，使用 onBeforeRenderObservable 驱动，但不要每帧重建材质——提前为每个部件创建好材质实例，只更新 emissiveColor 的 Color3 引用。最后挂一个 DefaultRenderingPipeline，开启 bloomEnabled，bloomThreshold 压到 0.1 左右以捕获微弱的 emissive 辉光，再叠一层极轻微的 chromaticAberration（强度 0.5–1.0），让整个画面有“监控信号略微失真”的质感。

请给出完整的场景初始化、材质预热与数据映射逻辑，以及 GlowLayer 与管线参数的注释。
````

## 🖼 效果预览

### 20261228-008-pump-twin-default.png

![docs/screenshots/20261228-008-pump-twin-default.png](../../../docs/screenshots/20261228-008-pump-twin-default.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 757,070 bytes · SHA-256 `46dcc6ece5e3cc51…`

### 20261228-008-pump-twin-detail.png

![docs/screenshots/20261228-008-pump-twin-detail.png](../../../docs/screenshots/20261228-008-pump-twin-detail.png)

生成阶段原生产物自带验证截图（原始项目最终代码；原尺寸见文件） · 976,436 bytes · SHA-256 `2cf1fcd75a7c08f0…`

## 🧩 验证、边界与归属

- **生成模型**：Qwen4 35B A3B · Basalt NVFP4，本地 Basalt v0.11.0 / `http://127.0.0.1:8088/v1`。生成时实际在线：原始会话成功响应全部 `provider=basalt, model=qwen4`。审计时 DSH health 记录为不可达/进程未运行；权重 32.02 GiB、运行时与历史日志仍在本机。
- **生成时调参**：reasoningEffort `high` → high，harness preset `basalt-adaptive`，maxTokens 32768，上下文 131072；temperature/top_p/top_k 原始事件未捕获，全部为 null。
- **独立复测**：发布阶段（DeepSeek 会话）用 HeadlessChrome 159 + RTX 5070 Ti 硬件 ANGLE D3D11，1600×1000 加载公开副本：HTTP 200，rAF 129.02 fps，平均帧间隔 7.75 ms，p95 18.50 ms。 该结果是下游渲染复测，不计作 Qwen4 生成成绩。
- **生成阶段自动 QA**：`ok=true`，`issues=[]`；视图 default:62 meshes/54 active，side:62 meshes/54 active，detail:62 meshes/51 active，mobile:62 meshes/54 active；警告：default: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；mobile: 未核验主壳径向法线；如为等长逐环外壳，请传 --hull 和 --ring。；`manualReviewRequired=true`。
- **产物归属**：basalt/qwen4 · 本地千问4 35B · Qwen4 35B A3B · Basalt NVFP4；发布阶段处理：DeepSeek 发布会话：原样复制、归档、独立复测/截图、写模型卡；生成源码零改动。。
- **边界**：经历一次宿主内存保护中止和约16m44.7s等待，成功属于中断后恢复，不应写成一次通过。
- **边界**：最终视觉为强烈霓虹/镜头发散风格；是否“赛博朋克感足够/过曝”留人工rubric。
- **边界**：QA阈值/告警项：主壳径向法线未核验（自动报告warning），manual_review_required=true；不掩盖。

- **原始记录**：[record.json](record.json) · [experiments/COMPARISON.md](../../COMPARISON.md) · [在线评测场](https://zhaijinzhou.github.io/local-model-frontend-arena/benchmark.html) · [返回首页](../../../README.md)。
