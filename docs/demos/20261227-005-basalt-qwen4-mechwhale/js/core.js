/* ============================================================
 * 机械鲸 Machaena Cetus — core.js
 * 侧腹能量核心舷窗：黄铜轮缘 + 沉筒腔体 + 脉动晶核 + 玻璃罩 +
 * 三层陀螺环 + 符文带 + 双压力表 + 手轮阀 + 双辉光导管。
 * 挂载点 (t=0.64, θ=+1.15)：探针实测 θ 正号落在 -z 侧，
 * 即默认相机可见面。局部坐标 y = 船壳外法线（轮缘朝外）。
 * t 避开对开舱门带 [0.305,0.585]（armor.js layout 中侧列 hatch 段），
 * 落在静态侧腹板段 [0.585,0.69] 内；导管走 rOff=0.26 避开装甲板面（外表面≈0.19），
 * 后沿平行甲板延伸、尾端保持平台高度并向尾鳍下探；接驳盒以立柱锚在尾部
 * （t≈0.82）裸 hull 上，管端接盒顶。
 * 脉动由 Math.sin(time) 驱动；晶核自发光与点光强度随脉动呼吸；
 * 环组转速乘 Deform.state.coreSpin；表针/手轮乘 steamRate。
 * 每帧零分配：所有 scratch / 路径点数组构建期预分配。
 * ============================================================ */
"use strict";
(function () {
  const V3 = BABYLON.Vector3;

  const Core = {};

  /* 挂载参数（探针实测坐标） */
  const PT = 0.64;     // 体轴参数：舱门带 aft 的静态侧腹板段
  const PTH = 1.15;    // θ：+ 号侧 = -z = 默认相机可见面
  const ROFF = 0.13;   // 根节点离壳高度（装甲板顶面附近）

  Core.build = function (scene, opts) {
    const mats = opts.mats;
    const D = MW.Body.Deform;
    const P = MW.Body.worldPoint;
    const meshes = opts.meshes || [];

    /* ---------- 材质 ---------- */
    const cavityMat = new BABYLON.PBRMaterial("coreCavity", scene);
    cavityMat.albedoColor = new BABYLON.Color3(0.05, 0.06, 0.07);
    cavityMat.metallic = 0.3;
    cavityMat.roughness = 0.9;

    const crystalMat = new BABYLON.PBRMaterial("coreCrystal", scene);
    crystalMat.albedoColor = new BABYLON.Color3(0.02, 0.10, 0.12);
    crystalMat.emissiveColor = new BABYLON.Color3(0.10, 0.85, 1.00);
    crystalMat.metallic = 0.1;
    crystalMat.roughness = 0.25;
    const crystalBase = { r: 0.10, g: 0.85, b: 1.00 };

    const glassMat = mats.glass.clone("coreGlass");
    glassMat.alpha = 0.18;
    glassMat.backFaceCulling = false;

    const flowMat = mats.flowA || mats.glowCore || crystalMat;

    /* ---------- 根节点：每帧对齐船壳表面帧 ---------- */
    const root = new BABYLON.TransformNode("coreRoot", scene);
    root.rotationQuaternion = new BABYLON.Quaternion();
    /* 舷窗整体放大：原尺寸在全身远景里只是一枚硬币，
     * 放大 1.6 倍后陀螺环 / 符文带 / 撑杆在默认机位可读 */
    root.scaling.setAll(1.6);

    /* 构建期小工具 */
    const add = (m, mat, parent) => {
      m.material = mat;
      m.parent = parent || root;
      m.isPickable = false;
      meshes.push(m);
      return m;
    };
    const cyl = (name, o, mat, parent) =>
      add(BABYLON.MeshBuilder.CreateCylinder(name, o, scene), mat, parent);
    const tor = (name, o, mat, parent) =>
      add(BABYLON.MeshBuilder.CreateTorus(name, o, scene), mat, parent);
    const box = (name, o, mat, parent) =>
      add(BABYLON.MeshBuilder.CreateBox(name, o, scene), mat, parent);
    const sph = (name, o, mat, parent) =>
      add(BABYLON.MeshBuilder.CreateSphere(name, o, scene), mat, parent);

    /* ---------- 舷窗主体 ---------- */
    tor("coreRim", { diameter: 1.02, thickness: 0.10, tessellation: 40 },
      mats.brassAged).position.y = 0.20;

    for (let i = 0; i < 10; i++) {
      const a = i * Math.PI / 5;
      cyl("coreBolt" + i, { diameter: 0.06, height: 0.06, tessellation: 6 },
        mats.brassDark || mats.brassAged)
        .position.set(Math.cos(a) * 0.56, 0.14, Math.sin(a) * 0.56);
    }

    cyl("coreBarrel", { diameter: 0.98, height: 0.46, tessellation: 32,
      cap: 0, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
      cavityMat).position.y = 0.03;
    cyl("coreFloor", { diameter: 0.96, height: 0.03, tessellation: 32 },
      cavityMat).position.y = -0.14;

    /* 径向机械撑杆：沉筒外壁 → 轮缘内圈，六根均布 */
    for (let i = 0; i < 6; i++) {
      const sa = i * Math.PI / 3 + Math.PI / 6;
      const strut = box("coreStrut" + i, { width: 0.52, height: 0.05, depth: 0.07 },
        mats.brassDark || mats.brassAged);
      strut.position.set(Math.cos(sa) * 0.44, 0.02, Math.sin(sa) * 0.44);
      strut.rotation.y = -sa;
    }

    /* 脉动晶核：双锥八面体，缩放呼吸 */
    const crystalNode = new BABYLON.TransformNode("coreCrystalNode", scene);
    crystalNode.parent = root;
    crystalNode.position.y = 0.10;
    cyl("coreCrystalTop", { diameterBottom: 0.30, diameterTop: 0,
      height: 0.26, tessellation: 8 }, crystalMat, crystalNode)
      .position.y = 0.13;
    cyl("coreCrystalBot", { diameterTop: 0.30, diameterBottom: 0,
      height: 0.20, tessellation: 8 }, crystalMat, crystalNode)
      .position.y = -0.10;

    /* 玻璃罩：半椭球扣在轮缘内 */
    const dome = sph("coreDome", { diameter: 0.90, segments: 16 }, glassMat);
    dome.scaling.y = 0.62;
    dome.position.y = 0.16;

    /* ---------- 三层陀螺环（各自枢轴进动） ---------- */
    const ringDefs = [
      { d: 0.62, th: 0.028, stud: 0.045, tilt: "x", tiltV: 0.35, axis: "y", spd: 0.9 },
      { d: 0.52, th: 0.026, stud: 0.040, tilt: "z", tiltV: Math.PI / 2, axis: "y", spd: -0.7 },
      { d: 0.42, th: 0.024, stud: 0.035, tilt: "x", tiltV: Math.PI / 2, axis: "z", spd: 0.55 },
    ];
    const pivots = [];
    ringDefs.forEach((rd, i) => {
      const pv = new BABYLON.TransformNode("coreRingPivot" + i, scene);
      pv.parent = root;
      pv.position.y = 0.10;
      const ring = tor("coreRing" + i, { diameter: rd.d, thickness: rd.th,
        tessellation: 36 }, mats.brassPolished, pv);
      ring.rotation[rd.tilt] = rd.tiltV;
      const r = rd.d / 2;
      [[r, 0, 0], [-r, 0, 0], [0, 0, r], [0, 0, -r]].forEach((s, k) => {
        sph("coreStud" + i + "_" + k, { diameter: rd.stud, segments: 6 },
          mats.brassPolished, ring).position.set(s[0], 0, s[2]);
      });
      pivots.push({ pv: pv, axis: rd.axis, spd: rd.spd });
    });

    /* ---------- 符文带：轮缘外一圈缓转刻纹 ---------- */
    const runeBand = cyl("coreRuneBand", { diameter: 1.16, height: 0.14,
      tessellation: 40, cap: 0, sideOrientation: BABYLON.Mesh.DOUBLESIDE },
      mats.rune);
    runeBand.position.y = 0.34;

    /* ---------- 双压力表（局部 x 负侧） ---------- */
    const needles = [];
    [-0.35, 0.35].forEach((gz, i) => {
      const gx = -0.75;
      cyl("coreGaugeStem" + i, { diameter: 0.05, height: 0.16, tessellation: 8 },
        mats.steelDark).position.set(gx, 0.08, gz);
      tor("coreGaugeRim" + i, { diameter: 0.20, thickness: 0.035,
        tessellation: 24 }, mats.brassAged).position.set(gx, 0.17, gz);
      cyl("coreGaugeFace" + i, { diameter: 0.185, height: 0.012,
        tessellation: 24 }, mats.gaugeFace).position.set(gx, 0.168, gz);
      const np = new BABYLON.TransformNode("coreNeedlePivot" + i, scene);
      np.parent = root;
      np.position.set(gx, 0.178, gz);
      box("coreNeedle" + i, { width: 0.016, height: 0.012, depth: 0.11 },
        mats.steelDark, np).position.z = 0.045;
      needles.push(np);
    });

    /* ---------- 手轮阀（局部 x 正侧） ---------- */
    cyl("coreValveStub", { diameter: 0.09, height: 0.20, tessellation: 10 },
      mats.steelDark).position.set(0.78, 0.10, 0);
    const wheelPivot = new BABYLON.TransformNode("coreWheelPivot", scene);
    wheelPivot.parent = root;
    wheelPivot.position.set(0.78, 0.22, 0);
    tor("coreWheel", { diameter: 0.24, thickness: 0.03, tessellation: 24 },
      mats.brassPolished, wheelPivot);
    for (let k = 0; k < 3; k++) {
      const sp = box("coreWheelSpoke" + k,
        { width: 0.22, height: 0.022, depth: 0.022 },
        mats.brassPolished, wheelPivot);
      sp.rotation.y = k * Math.PI / 3;
    }
    sph("coreWheelHub", { diameter: 0.07, segments: 8 },
      mats.brassPolished, wheelPivot);

    /* ---------- 辉光导管 ×2：舷窗 → 背脊缝隙接线盒 ---------- */
    const conduitDefs = [
      [[0.625, 1.30], [0.725, 0.3356], [0.825, -0.021]],   // 左舷
      [[0.655, 1.30], [0.7333, 0.5534], [0.8167, 0.0971]], // 右舷
    ];
    const SEGS = 14;
    const conduits = conduitDefs.map((cd, i) => {
      const pts = [];
      for (let s = 0; s < SEGS; s++) pts.push(new V3(0, 0, 0));
      const tube = BABYLON.MeshBuilder.CreateTube("coreConduit" + i,
        { path: pts, radius: 0.055, tessellation: 8 }, scene);
      add(tube, flowMat);
      // 路径点每帧由 worldPoint 采样，是世界空间坐标：不能挂 root，
      // 否则根变换叠加在世界坐标上，管体会被二次变换甩出船壳
      tube.parent = null;
      // 接线盒 + 发光缝
      const jNode = new BABYLON.TransformNode("coreJunction" + i, scene);
      D.anchor(jNode, cd[2][0], cd[2][1], 0.15);
      // 立柱：把接线盒落到缝隙内的裸 hull 上，避免悬空
      cyl("coreJStem" + i, { diameter: 0.05, height: 0.15 },
        mats.steelDark, jNode).position.y = -0.075;
      box("coreJBox" + i, { width: 0.16, height: 0.09, depth: 0.12 },
        mats.steelDark, jNode).position.y = 0.045;
      box("coreJSlit" + i, { width: 0.12, height: 0.02, depth: 0.02 },
        flowMat, jNode).position.y = 0.10;
      return { cd: cd, pts: pts, tube: tube, jNode: jNode };
    });

    /* ---------- 腔内点光：随脉动呼吸 ---------- */
    const light = new BABYLON.PointLight("coreLight", V3.Zero(), scene);
    light.parent = root;
    light.position.set(0, 0.30, 0);
    light.diffuse = new BABYLON.Color3(0.25, 0.85, 1.0);
    light.range = 12;

    /* ---------- 每帧更新（零分配） ---------- */
    const _x = new V3(), _y = new V3(), _z = new V3();
    const _c = [new V3(), new V3(), new V3()];
    let lastT = -1;

    function update(time) {
      const cs = D.state.coreSpin, sr = D.state.steamRate;
      if (lastT < 0) lastT = time;
      const dt = Math.min(0.1, Math.max(0, time - lastT));
      lastT = time;

      /* 舱门闸门联动：闸门只调制晶核自发光/点光亮度（深水熄灭）；
       * 舷窗组件与外部管路（导管+接驳盒）常显——能量管路在深水也找得到。 */
      const open = MW.Armor.hatchOpen ? MW.Armor.hatchOpen() : 1;

      /* 脉动：缩放 + 自发光 + 点光同步呼吸 */
      const pulse = 0.5 + 0.5 * Math.sin(time * 2.1);
      crystalNode.scaling.setAll(1 + 0.10 * pulse);
      /* 晶核悬浮：在腔内缓慢上下漂，与脉动错相 */
      crystalNode.position.y = 0.10 + 0.035 * Math.sin(time * 1.3);
      const g = (0.55 + 1.15 * pulse) * open;
      crystalMat.emissiveColor.r = crystalBase.r * g;
      crystalMat.emissiveColor.g = crystalBase.g * g;
      crystalMat.emissiveColor.b = crystalBase.b * g;
      light.intensity = (0.70 + 0.80 * pulse) * open;

      /* 环组进动 × 齿轮转速 */
      for (const p of pivots) {
        p.pv.rotation[p.axis] += dt * p.spd * cs;
      }
      runeBand.rotation.y = time * 0.15 * cs;

      /* 表针抖动 + 手轮缓摆 × 蒸汽排放 */
      needles[0].rotation.y = -2.1 + sr * 2.1 + 0.015 * Math.sin(time * 9.1);
      needles[1].rotation.y = -2.1 + sr * 2.1 + 0.015 * Math.sin(time * 8.3 + 2.1);
      wheelPivot.rotation.y = Math.sin(time * 0.45) * 0.9;

      /* 根节点对齐表面帧：x=tan, y=nor, z=x×y */
      const fr = D.frameAt(PT, PTH, 0, time);
      _x.set(fr.tan.x, fr.tan.y, fr.tan.z);
      _y.set(fr.nor.x, fr.nor.y, fr.nor.z);
      V3.CrossToRef(_x, _y, _z);
      BABYLON.Quaternion.RotationQuaternionFromAxis(_x, _y, _z, root.rotationQuaternion);
      root.position.set(
        fr.pos.x + fr.nor.x * ROFF,
        fr.pos.y + fr.nor.y * ROFF,
        fr.pos.z + fr.nor.z * ROFF);

      /* 导管：三次控制点 → 二次贝塞尔采样 → 管实例更新 */
      for (const c of conduits) {
        P(c.cd[0][0], c.cd[0][1], 0.26, time, _c[0]);
        P(c.cd[1][0], c.cd[1][1], 0.26, time, _c[1]);
        P(c.cd[2][0], c.cd[2][1], 0.24, time, _c[2]);
        for (let s = 0; s < SEGS; s++) {
          const u = s / (SEGS - 1);
          const w0 = (1 - u) * (1 - u), w1 = 2 * (1 - u) * u, w2 = u * u;
          c.pts[s].set(
            w0 * _c[0].x + w1 * _c[1].x + w2 * _c[2].x,
            w0 * _c[0].y + w1 * _c[1].y + w2 * _c[2].y,
            w0 * _c[0].z + w1 * _c[1].z + w2 * _c[2].z);
        }
        BABYLON.MeshBuilder.CreateTube(c.tube.name,
          { path: c.pts, instance: c.tube });
      }
    }

    /* 首帧标定（防闪跳），再挂入每帧回调 */
    update(0);
    D.onUpdate(update);

    return { root: root, light: light };
  };

  window.MW = window.MW || {};
  MW.Core = Core;
})();
