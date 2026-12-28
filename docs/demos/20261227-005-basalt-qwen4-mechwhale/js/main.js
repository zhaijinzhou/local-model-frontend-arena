/* ============================================================
 * 机械鲸 Machaena Cetus — main.js
 * 场景装配：引擎 / 轨道相机 / 灯光 / 雾 / 辉光层 / 深海穹顶，
 * 材质库 → 船体 → 零件 的构建顺序，UI 操纵台绑定，主渲染循环。
 * ============================================================ */
"use strict";
(function () {
  function boot() {
    const canvas = document.getElementById("view");
    const loading = document.getElementById("loading");
    const fail = (msg) => {
      if (loading) {
        loading.style.display = "flex";
        loading.style.letterSpacing = "0";
        loading.textContent = msg;
      }
    };
    if (!canvas || !window.BABYLON) {
      fail("加载失败：找不到 BabylonJS 运行时。");
      return;
    }

    /* ---------- 引擎与场景 ---------- */
    const engine = new BABYLON.Engine(canvas, true, {
      stencil: true,
      antialias: true,
      preserveDrawingBuffer: false,
    }, true);
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.006, 0.024, 0.042, 1.0);

    /* 深渊雾：让远处融入黑暗 */
    scene.fogMode = BABYLON.Scene.FOGMODE_EXP2;
    scene.fogDensity = 0.0115;
    scene.fogColor = new BABYLON.Color3(0.02, 0.05, 0.08);

    /* ---------- 相机：轨道环绕 ----------
     * 开场机位：从头颈左上方俯看控制台，表盘与主体同框清晰可读；
     * 半径 27 的全身远景会让主体过小，故默认拉近到头部仪表区。 */
    const camera = new BABYLON.ArcRotateCamera(
      "camera", -2.392, 1.25, 2.5,
      new BABYLON.Vector3(-1.0, 2.5, -0.8), scene);
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 1.5;
    camera.upperRadiusLimit = 70;
    camera.lowerBetaLimit = 0.15;
    camera.upperBetaLimit = Math.PI - 0.15;
    camera.wheelDeltaPercentage = 0.015;
    camera.pinchDeltaPercentage = 0.008;
    camera.panningSensibility = 600;
    camera.minZ = 0.1;
    camera.maxZ = 600;
    /* 闲置 5 秒后缓慢自转展示 */
    camera.useAutoRotationBehavior = true;
    if (camera.autoRotationBehavior) {
      camera.autoRotationBehavior.idleRotationSpeed = 0.045;
      camera.autoRotationBehavior.idleRotationWaitTime = 5000;
      camera.autoRotationBehavior.idleRotationSpinupTime = 2500;
    }

    /* ---------- 灯光 ---------- */
    const hemi = new BABYLON.HemisphericLight("hemi",
      new BABYLON.Vector3(0, 1, 0), scene);
    hemi.intensity = 0.42;
    hemi.diffuse = new BABYLON.Color3(0.55, 0.68, 0.82);
    // 地面光提亮一点：腹面叠瓦与鳍下表面不再塌成纯黑
    hemi.groundColor = new BABYLON.Color3(0.10, 0.14, 0.20);

    const sun = new BABYLON.DirectionalLight("sun",
      new BABYLON.Vector3(-0.55, -1, 0.45), scene);
    sun.position = new BABYLON.Vector3(18, 30, -14);
    sun.intensity = 1.65;
    sun.diffuse = new BABYLON.Color3(0.85, 0.92, 1.0);
    sun.specular = new BABYLON.Color3(0.9, 0.95, 1.0);

    const abyss = new BABYLON.PointLight("abyss",
      new BABYLON.Vector3(-14, -6, 8), scene);
    abyss.diffuse = new BABYLON.Color3(0.1, 0.5, 0.7);
    abyss.intensity = 0.5;
    abyss.range = 60;

    /* 轮廓光：从背侧后方扫来（三点布光的第三点），
     * 冷青边缘光把钢壳轮廓从黑背景里剥出来 */
    const rim = new BABYLON.DirectionalLight("rim",
      new BABYLON.Vector3(-0.5, -0.3, -0.8), scene);
    rim.intensity = 1.05;
    rim.diffuse = new BABYLON.Color3(0.16, 0.55, 0.72);
    rim.specular = new BABYLON.Color3(0.5, 0.8, 0.9);

    /* 探照灯：从鲸体前上方（相机侧）打向鲸身，主光 */
    const spot = new BABYLON.SpotLight("spot",
      new BABYLON.Vector3(2, 8, -4),
      new BABYLON.Vector3(-2.5, -7.5, 4).normalize(),
      Math.PI / 3.5, 2, scene);
    spot.intensity = 2.6;
    spot.range = 50;
    spot.diffuse = new BABYLON.Color3(0.92, 0.96, 1.0);
    spot.specular = new BABYLON.Color3(1, 1, 1);

    /* ---------- 辉光层：虹膜 / 喉咙 / 灯火 ---------- */
    const glow = new BABYLON.GlowLayer("glow", scene, {
      mainTextureSamples: 2,
      blurKernelSize: 42,
    });
    glow.intensity = 0.85;

    /* ---------- 海雪悬浮颗粒：缓慢下沉的微光尘，强化深渊纵深 ---------- */
    {
      const snowTex = new BABYLON.DynamicTexture("mwSnowTex",
        { width: 32, height: 32 }, scene, false);
      const ctx = snowTex.getContext();
      const sg = ctx.createRadialGradient(16, 16, 1, 16, 16, 15);
      sg.addColorStop(0, "rgba(224,238,248,0.95)");
      sg.addColorStop(0.5, "rgba(200,220,236,0.38)");
      sg.addColorStop(1, "rgba(190,210,230,0)");
      ctx.fillStyle = sg;
      ctx.fillRect(0, 0, 32, 32);
      snowTex.update(false);
      snowTex.hasAlpha = true;
      const snow = new BABYLON.ParticleSystem("marineSnow", 320, scene);
      snow.particleTexture = snowTex;
      snow.emitter = new BABYLON.Vector3(0, 0, 0);
      snow.minEmitBox = new BABYLON.Vector3(-34, -22, -34);
      snow.maxEmitBox = new BABYLON.Vector3(34, 22, 34);
      snow.color1 = new BABYLON.Color4(0.75, 0.85, 0.95, 0.42);
      snow.color2 = new BABYLON.Color4(0.60, 0.75, 0.90, 0.26);
      snow.colorDead = new BABYLON.Color4(0.50, 0.60, 0.75, 0);
      snow.minSize = 0.05;
      snow.maxSize = 0.14;
      snow.minLifeTime = 7;
      snow.maxLifeTime = 14;
      snow.emitRate = 28;
      snow.blendMode = BABYLON.ParticleSystem.BLENDMODE_ADD;
      snow.gravity = new BABYLON.Vector3(0, -0.012, 0);
      snow.direction1 = new BABYLON.Vector3(-0.05, -0.02, -0.05);
      snow.direction2 = new BABYLON.Vector3(0.05, 0.02, 0.05);
      snow.minEmitPower = 0.02;
      snow.maxEmitPower = 0.08;
      snow.updateSpeed = 0.01;
      snow.start();
    }

    /* ---------- 材质库 → 船体 → 零件 ---------- */
    const mats = MW.Mat.build(scene);

    const body = MW.Body.build(scene, { mats: mats });
    const parts = MW.Parts.build(scene, { mats: mats });
    const armor = MW.Armor.build(scene, { mats: mats });
    const core = MW.Core.build(scene, { mats: mats, meshes: armor.meshes });

    /* ---------- 深海穹顶（背景球，内侧渲染） ---------- */
    if (mats.backdrop) {
      const dome = BABYLON.MeshBuilder.CreateSphere("dome",
        { diameter: 420, segments: 12, sideOrientation: BABYLON.Mesh.BACKSIDE }, scene);
      dome.material = mats.backdrop;
      dome.infiniteDistance = true;
      dome.isPickable = false;
      dome.applyFog = false;
    }

    /* ---------- UI 操纵台绑定 ---------- */
    const state = MW.Body.Deform.state;
    const BINDS = [
      ["s_jaw", "v_jaw", "jawOpen"],
      ["s_throat", "v_throat", "throatGlow"],
      ["s_swish", "v_swish", "tailSwish"],
      ["s_flap", "v_flap", "finFlap"],
      ["s_iris", "v_iris", "eyeIris"],
      ["s_spin", "v_spin", "coreSpin"],
      ["s_steam", "v_steam", "steamRate"],
      ["s_depth", "v_depth", "depth"],
    ];
    for (const [sid, vid, key] of BINDS) {
      const el = document.getElementById(sid);
      const out = document.getElementById(vid);
      if (!el) continue;
      const apply = () => {
        state[key] = parseFloat(el.value);
        if (out) out.textContent = state[key].toFixed(2);
      };
      el.addEventListener("input", apply);
      apply();
    }

    /* ---------- 主循环 ---------- */
    engine.runRenderLoop(() => {
      const time = performance.now() * 0.001;
      MW.Body.Deform.tick(time);
      if (MW.Mat.tick) MW.Mat.tick(time);
      scene.render();
    });

    window.addEventListener("resize", () => engine.resize());

    /* 首帧就绪后收起加载层 */
    scene.executeWhenReady(() => {
      if (loading) loading.style.display = "none";
    });

    /* 调试出口 */
    window.__MW = { engine, scene, camera, body, parts, armor, core, mats };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
