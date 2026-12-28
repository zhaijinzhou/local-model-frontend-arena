/* ============================================================
 * main.js — 入口装配：引擎 / 场景 / 相机 / 灯光 / 主循环
 * 装配顺序：Spine.build → Mats.build → 各部件 build → 蒸汽挂载
 * 每帧顺序：Spine.update → Skin.update → 各部件 update → Mats.update
 * ============================================================ */
(function (global) {
  "use strict";
  const B = global.BABYLON;
  const WM = global.WM;

  const canvas = document.getElementById("renderCanvas");
  const overlay = document.getElementById("overlay");
  const errBox = document.getElementById("err");

  function fail(msg, e) {
    console.error(msg, e);
    if (overlay) overlay.classList.remove("hidden");
    if (errBox) { errBox.style.display = "block"; errBox.textContent = String((e && e.message) || e || msg); }
  }

  /* ---------- 引擎与场景 ---------- */
  const engine = new B.Engine(canvas, true, { stencil: true, antialias: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.006, 0.02, 0.038, 1);

  // 深海雾：距离越远越吞入蓝黑
  scene.fogMode = B.Scene.FOGMODE_EXP2;
  scene.fogDensity = 0.0085;
  scene.fogColor = new B.Color3(0.01, 0.035, 0.06);

  // 环境反射（预滤波 .env，PBR 金属高光来源）
  try {
    scene.environmentTexture = B.CubeTexture.CreateFromPrefilteredData("lib/environmentSpecular.env", scene);
  } catch (e) {
    console.warn("environmentSpecular.env 加载失败，PBR 将缺少环境反射：", e);
  }

  // 图像后处理：ACES 色调映射 + 曝光/对比
  const ipc = scene.imageProcessingConfiguration;
  ipc.toneMappingEnabled = true;
  ipc.toneMappingType = B.ImageProcessingConfiguration.TONEMAPPING_ACES;
  ipc.exposure = 1.15;
  ipc.contrast = 1.12;

  /* ---------- 相机（鲸鱼沿 X 轴：头 +x，尾 -x） ---------- */
  const camera = new B.ArcRotateCamera(
    "cam", -Math.PI * 0.72, 1.18, 17,
    new B.Vector3(0.5, 0.4, 0), scene
  );
  camera.attachControl(canvas, true);
  camera.lowerRadiusLimit = 5;
  camera.upperRadiusLimit = 45;
  camera.wheelDeltaPercentage = 0.02;
  camera.minZ = 0.1;
  camera.maxZ = 300;
  // 闲置自动环绕（交互后暂停）
  camera.useAutoRotationBehavior = true;
  if (camera.autoRotationBehavior) {
    camera.autoRotationBehavior.idleRotationSpeed = 0.06;
    camera.autoRotationBehavior.idleRotationWaitTime = 3500;
    camera.autoRotationBehavior.idleRotationSpinupTime = 2000;
  }

  /* ---------- 灯光 ---------- */
  const hemi = new B.HemisphericLight("hemi", new B.Vector3(0, 1, 0), scene);
  hemi.intensity = 0.35;
  hemi.diffuse = new B.Color3(0.55, 0.65, 0.75);
  hemi.groundColor = new B.Color3(0.05, 0.1, 0.14);

  const key = new B.DirectionalLight("key", new B.Vector3(-0.45, -1, -0.35), scene);
  key.position = new B.Vector3(8, 14, 6);
  key.intensity = 1.6;
  key.diffuse = new B.Color3(1.0, 0.93, 0.82); // 暖色主光（海面上的夕阳）

  const rim = new B.DirectionalLight("rim", new B.Vector3(0.6, -0.25, 0.75), scene);
  rim.intensity = 0.7;
  rim.diffuse = new B.Color3(0.3, 0.75, 0.7); // 青色轮廓光（深海生物光）

  /* ---------- 辉光层（自发光件：符文 / 舷窗 / 晶体 / 口腔） ---------- */
  const gl = new B.GlowLayer("glow", scene, { mainTextureSamples: 2 });
  gl.intensity = 0.75;

  /* ---------- 鲸体装配 ---------- */
  let headRef = null;
  let armorRef = null;
  try {
    WM.Spine.build();
    const M = WM.Mats.build(scene);
    WM.Body.build(scene, M);          // 壳体 + 腹甲（蒙皮）
    armorRef = WM.Armor.build(scene, M); // 装甲带 + 侧舷板 + 颈环 + 腹甲 + 舱盖
    WM.Internal.build(scene, M);      // 桁架 / 传动轴 / 齿轮舱 / 铜管 / 压力容器
    WM.Fins.build(scene, M);          // 背鳍 / 胸鳍 / 尾鳍
    headRef = WM.Head.build(scene, M); // 头部（下颌 / 呼吸孔）
    WM.Core.build(scene, M);          // 背部能量核心
    WM.Details.build(scene, M);       // 舷窗 / 栏杆 / 铭牌 / 桅灯 / 烟囱
    if (headRef) WM.Details.attachSteam(headRef, scene); // 呼吸孔蒸汽
  } catch (e) {
    fail("鲸体装配失败", e);
    return;
  }

  /* ---------- 主循环 ---------- */
  let t = 0;
  let frames = 0;
  engine.runRenderLoop(function () {
    const dt = Math.min(engine.getDeltaTime() / 1000, 0.05);
    t += dt;
    WM.Spine.update(t);      // 行波脊柱（必须最先）
    WM.Skin.update(t);       // 蒙皮网格 + 节点绑定（依赖最新脊柱帧）
    WM.Head.update(t);       // 下颌开合 / 呼吸孔
    WM.Fins.update(t);       // 鳍摆动
    WM.Core.update(t, dt);   // 晶体悬浮 / 能量环 / 呼吸点光
    WM.Internal.update(t, dt); // 齿轮组
    if (armorRef && armorRef.update) armorRef.update(t, dt); // 舱盖齿轮 + 门摆动
    WM.Details.update(t, dt);  // 舷窗脉动 / 桅灯 / 蒸汽
    WM.Mats.update(t, camera);  // 能量 shader 时间
    scene.render();
    // 首帧渲染完成后淡出加载层
    if (overlay && ++frames === 3) overlay.classList.add("hidden");
  });

  window.addEventListener("resize", function () { engine.resize(); });

  // 调试入口
  global.__whale = { engine: engine, scene: scene, camera: camera, t: function () { return t; } };
})(window);
