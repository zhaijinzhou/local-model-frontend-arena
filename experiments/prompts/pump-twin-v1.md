用 Babylon.js 构建一个赛博朋克工业监控风格的数字孪生场景。场景底色设为极暗蓝黑（scene.clearColor 用 Color4(0.03, 0.04, 0.08, 1)），相机用 ArcRotateCamera 以低角度俯视一台由基本几何体拼装的泵机/涡轮机组。

核心是数据驱动的“热感”材质：每个部件挂载一个 PBRMaterial，但不要直接改 albedoColor——改用 emissiveColor 驱动颜色变化。温度正常时 emissive 为冷青色（#00e5ff），超过阈值后向品红→橙红渐变；同时叠一层 GlowLayer，设置 blurKernelSize: 64、intensity: 0.8，让异常部件在暗场景中“烧”出光晕。对于“数据异常”的部件，额外克隆一个 wireframe 网格叠在上面，通过自定义 ShaderMaterial 让线框的 alpha 随一个全局“警报脉冲”uniform 做正弦振荡，脉冲频率与异常等级挂钩。

数据模拟函数以 30Hz 更新一组部件温度值，使用 onBeforeRenderObservable 驱动，但不要每帧重建材质——提前为每个部件创建好材质实例，只更新 emissiveColor 的 Color3 引用。最后挂一个 DefaultRenderingPipeline，开启 bloomEnabled，bloomThreshold 压到 0.1 左右以捕获微弱的 emissive 辉光，再叠一层极轻微的 chromaticAberration（强度 0.5–1.0），让整个画面有“监控信号略微失真”的质感。

请给出完整的场景初始化、材质预热与数据映射逻辑，以及 GlowLayer 与管线参数的注释。