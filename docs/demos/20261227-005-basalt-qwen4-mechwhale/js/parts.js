/* ============================================================
 * 机械鲸 Machaena Cetus — parts.js
 * 全身机械零件：尾鳍 / 胸鳍×2 / 背鳍 / 下颌 / 眼×2 / 喉咙辉光板 /
 *               蒸汽排管×3 / 舷窗齿轮×2 / 船首灯 / 铭牌
 *
 * 约定（与 body.js 一致）：
 *  - 每个零件挂在 Deform.anchor 注册的锚点 TransformNode 下；
 *  - 锚点局部坐标：X = 脊柱切线（指向尾部），Y = 外法向，Z = tan×nor；
 *  - 锚点节点的 position / rotationQuaternion 每帧被 Deform.tick 覆写，
 *    因此需要独立动画的零件必须再挂一层 pivot 节点，旋转只加在 pivot 上；
 *  - 材质优先复用 MW.Mat.mats；缺失时（如无头验证场景）自建 PBR 兜底。
 * ============================================================ */
"use strict";
(function () {
  const U = MW.U, G = MW.G, Body = MW.Body;

  function build(scene, opts) {
    opts = opts || {};
    const M = opts.mats || (MW.Mat && MW.Mat.mats) || {};
    const Deform = Body.Deform;
    const st = Deform.state;
    const prof = Body.profiles;
    const meshes = [];
    const groups = {};
    // 蒸汽方向锥临时向量（每帧复用，避免 GC）
    const _steamN = BABYLON.Vector3.Zero();
    const _steamT = BABYLON.Vector3.Zero();
    const _steamA = BABYLON.Vector3.Zero();

    /* ---------- 材质工具 ---------- */
    function own(name, setup) {
      try {
        const m = new BABYLON.PBRMaterial(name, scene);
        setup(m);
        return m;
      } catch (e) { return null; }
    }
    function pick(name, setup) { return M[name] || own(name, setup); }
    function node(name, parent) {
      const n = new BABYLON.TransformNode(name, scene);
      if (parent) n.parent = parent;
      return n;
    }
    function put(mesh, parent, mat) {
      if (parent) mesh.parent = parent;
      if (mat) mesh.material = mat;
      meshes.push(mesh);
      return mesh;
    }
    function anchorNode(name, t, th, rOff) {
      const n = new BABYLON.TransformNode(name, scene);
      Deform.anchor(n, t, th, rOff);
      return n;
    }
    const C3 = (r, g, b) => new BABYLON.Color3(r, g, b);

    /* ---------- 自建兜底材质（共享材质缺失时使用） ---------- */
    const matBrassAged = pick("brassAged", (m) => {
      m.albedoColor = C3(0.72, 0.55, 0.28); m.metallic = 0.95; m.roughness = 0.42;
    });
    const matBrassPolished = pick("brassPolished", (m) => {
      m.albedoColor = C3(0.88, 0.68, 0.32); m.metallic = 1.0; m.roughness = 0.20;
    });
    const matBrassDark = pick("brassDark", (m) => {
      m.albedoColor = C3(0.45, 0.34, 0.16); m.metallic = 0.9; m.roughness = 0.5;
    });
    const matSteelBlue = pick("steelBlue", (m) => {
      m.albedoColor = C3(0.44, 0.51, 0.60); m.metallic = 0.85; m.roughness = 0.30;
    });
    /* 鳍类顶点色：根部暗 → 鳍尖亮，前/后缘高光，内皮冷灰。
     * i/j 为网格坐标（u=展向 0 根→1 尖，v=弦向 0 前缘→1 后缘）。 */
    function finCol(v, isInner, colors, i, j, nu, nv, off) {
      const k4 = v * 4;
      if (isInner) {
        colors[k4] = 0.34; colors[k4 + 1] = 0.38; colors[k4 + 2] = 0.46; colors[k4 + 3] = 1;
        return;
      }
      const u = i / nu, w = j / nv;
      const tip = U.smoothstep(0.55, 1.0, u);
      const edge = 1 - U.smoothstep(0.0, 0.14, Math.min(w, 1 - w));
      const root = 1 - U.smoothstep(0.0, 0.16, u);
      let r = 0.78 + 0.22 * tip, g = 0.84 + 0.20 * tip, b = 0.92 + 0.16 * tip;
      r *= 1 - 0.22 * root; g *= 1 - 0.20 * root; b *= 1 - 0.16 * root;
      r += 0.10 * edge; g += 0.12 * edge; b += 0.14 * edge;
      colors[k4] = r; colors[k4 + 1] = g; colors[k4 + 2] = b; colors[k4 + 3] = 1;
    }
    const matSteelDark = pick("steelDark", (m) => {
      m.albedoColor = C3(0.22, 0.24, 0.27); m.metallic = 0.9; m.roughness = 0.45;
    });
    const matIronDark = pick("ironDark", (m) => {
      m.albedoColor = C3(0.16, 0.15, 0.14); m.metallic = 0.85; m.roughness = 0.55;
    });
    const matCopper = pick("copper", (m) => {
      m.albedoColor = C3(0.78, 0.42, 0.26); m.metallic = 0.95; m.roughness = 0.34;
    });
    const matIvory = pick("enamelIvory", (m) => {
      m.albedoColor = C3(0.88, 0.86, 0.78); m.metallic = 0.1; m.roughness = 0.35;
    });
    const matCavity = pick("cavity", (m) => {
      m.albedoColor = C3(0.012, 0.012, 0.015); m.metallic = 0.0; m.roughness = 0.9;
    });

    /* ---------- 动画专用材质（emissive 每帧更新） ---------- */
    const matIris = own("mwIris", (m) => {
      m.albedoColor = C3(0.12, 0.07, 0.02);
      m.metallic = 0.1; m.roughness = 0.35;
      m.emissiveColor = C3(1.0, 0.62, 0.18);
    });
    const matThroat = own("mwThroat", (m) => {
      m.albedoColor = C3(0.02, 0.05, 0.06);
      m.metallic = 0.15; m.roughness = 0.4;
      m.emissiveColor = C3(0.08, 0.8, 1.0);
    });
    // 蒸汽粒子贴图：128×128 径向渐变软点（白心 → 透明边）
    const steamTex = new BABYLON.DynamicTexture("mwSteamTex",
      { width: 128, height: 128 }, scene, false);
    {
      const ctx = steamTex.getContext();
      const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.45, "rgba(236,242,248,0.55)");
      g.addColorStop(1, "rgba(220,230,240,0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, 128, 128);
      steamTex.update(false);
      steamTex.hasAlpha = true;
    }
    const matFlame = own("mwFlame", (m) => {
      m.albedoColor = C3(0.2, 0.1, 0.02);
      m.emissiveColor = C3(1.0, 0.72, 0.30);
    });
    const matEyeBlack = own("mwEyeBlack", (m) => {
      m.albedoColor = C3(0.015, 0.015, 0.02);
      m.metallic = 0.25; m.roughness = 0.12;
    });
    const matGlassDome = own("mwGlassDome", (m) => {
      m.albedoColor = C3(0.62, 0.76, 0.86);
      m.metallic = 0; m.roughness = 0.06; m.alpha = 0.22;
    });
    const matLampGlass = own("mwLampGlass", (m) => {
      m.albedoColor = C3(1.0, 0.78, 0.38);
      m.metallic = 0; m.roughness = 0.15; m.alpha = 0.5;
      m.emissiveColor = C3(0.85, 0.5, 0.12);
    });

    /* ============ 1. 尾鳍 + 尾柄 ============ */
    const tTail = 0.985;
    const aTail = anchorNode("tail_anchor", tTail, 0, -0.55 * prof.fDorsal(tTail));
    const stock = put(
      G.mesh("tail_stock", G.tube(
        [new BABYLON.Vector3(-0.85, 0, 0), new BABYLON.Vector3(0.55, 0, 0)],
        (t) => U.lerp(0.30, 0.13, t), 12, false, false), scene, matIronDark),
      aTail);
    const flukePivot = node("fluke_pivot", aTail);
    function flukeLobeVD(side) {
      // u: 0=鳍根 → 1=鳍尖（沿展向）；v: 0=前缘 → 1=后缘（沿弦向）
      return G.shellFromGrid(12, 8, (u, v, out) => {
        const chord = U.lerp(1.70, 0.50, Math.pow(u, 1.15));
        const sweep = 1.15 * Math.pow(u, 1.6);          // 后掠
        const x = -0.45 + v * chord + sweep;
        const span = 2.10 * u * (1 - 0.15 * v);          // 展向长度
        const camber = 0.20 * Math.sin(Math.PI * U.clamp01(v * 0.85 + 0.12)) * (1 - 0.45 * u);
        const dihedral = 0.28 * u * u;                   // 鳍尖上反
        out.set(x, camber + dihedral, side * span);
      }, { wrapU: false, wrapV: false, thick: 0.11, bevel: 0.02, colorFn: finCol });
    }
    put(G.mesh("fluke_L", flukeLobeVD(+1), scene, matSteelBlue), flukePivot).useVertexColors = true;
    put(G.mesh("fluke_R", flukeLobeVD(-1), scene, matSteelBlue), flukePivot).useVertexColors = true;
    // 后缘加强肋：鳍根→鳍尖弦向 spar 管，半径渐缩，消除刀片感
    for (const side of [+1, -1]) {
      const pts = [];
      for (let k = 0; k <= 8; k++) {
        const u = k / 8;
        const chord = U.lerp(1.70, 0.50, Math.pow(u, 1.15));
        const sweep = 1.15 * Math.pow(u, 1.6);
        const camber = 0.20 * Math.sin(Math.PI * U.clamp01(0.97)) * (1 - 0.45 * u);
        const dihedral = 0.28 * u * u;
        pts.push(new BABYLON.Vector3(-0.45 + chord + sweep, camber + dihedral, side * 2.10 * u * 0.85));
      }
      put(G.mesh("fluke_spar_" + (side > 0 ? "L" : "R"),
        G.tube(pts, (t) => U.lerp(0.055, 0.02, t), 8, false, false), scene, matBrassDark), flukePivot);
    }
    groups.tail = { anchor: aTail, pivot: flukePivot, stock: stock };

    /* ============ 2. 胸鳍 ×2 ============ */
    const pects = [];
    for (const side of [+1, -1]) {
      const tag = side > 0 ? "L" : "R";
      const a = anchorNode("pect_anchor_" + tag, 0.30, side * Math.PI / 2, 0.02);
      const pivot = node("pect_pivot_" + tag, a);
      const vd = G.shellFromGrid(10, 7, (u, v, out) => {
        const chord = U.lerp(1.30, 0.55, Math.pow(u, 1.1));
        const sweep = 0.80 * Math.pow(u, 1.5);
        const x = -0.35 + v * chord + sweep;
        const y = u * 1.75 * (1 - 0.12 * v);             // 沿局部 +Y（外法向）伸展
        const camber = side * (0.10 * Math.sin(Math.PI * v) * (1 - 0.4 * u) + 0.04 * u);
        out.set(x, y, camber);
      }, { wrapU: false, wrapV: false, thick: 0.055, bevel: 0.01, colorFn: finCol });
      put(G.mesh("pect_fin_" + tag, vd, scene, matSteelBlue), pivot).useVertexColors = true;
      pects.push({ anchor: a, pivot: pivot, side: side });
    }
    groups.pectoral = pects;

    /* ============ 3. 背鳍 ============ */
    const aDorsal = anchorNode("dorsal_anchor", 0.60, 0, 0.01);
    const dorsalPivot = node("dorsal_pivot", aDorsal);
    const dorsalVD = G.shellFromGrid(8, 7, (u, v, out) => {
      const chord = U.lerp(1.05, 0.28, Math.pow(u, 1.1));
      const sweep = 0.55 * Math.pow(u, 1.5);
      const x = -0.30 + v * chord + sweep;
      const y = u * 0.80 * (1 - 0.10 * v);
      const z = 0.07 * Math.sin(Math.PI * v) * (1 - 0.5 * u);
      out.set(x, y, z);
    }, { wrapU: false, wrapV: false, thick: 0.055, bevel: 0.01, colorFn: finCol });
    put(G.mesh("dorsal_fin", dorsalVD, scene, matSteelBlue), dorsalPivot).useVertexColors = true;
    groups.dorsal = { anchor: aDorsal, pivot: dorsalPivot };

    /* ============ 4. 下颌 ============ */
    const aJaw = anchorNode("jaw_anchor", 0.15, Math.PI, 0.02);
    const jawPivot = node("jaw_pivot", aJaw);
    const jawVD = G.shellFromGrid(10, 9, (u, v, out) => {
      const L = 2.55;                                    // 下颌长（局部 -X = 吻部方向）
      const x = -u * L;
      const a = (v - 0.5) * 2;                           // -1..1 横向
      const halfW = 0.95 - 0.52 * u * u;                 // 向吻端收窄
      const z = a * halfW;
      const y = 0.10 + 0.42 * (1 - a * a) * (1 - 0.30 * u) + 0.26 * u; // 兜状下垂（局部 +Y = 世界向下）
      out.set(x, y, z);
    }, { wrapU: false, wrapV: false, thick: 0.12, bevel: 0.015 });
    put(G.mesh("jaw_plate", jawVD, scene, matIvory), jawPivot);
    for (const s of [+1, -1]) {                          // 铰链销（横向黄铜圆柱）+ 根座凸台
      const hinge = BABYLON.MeshBuilder.CreateCylinder("jaw_hinge_" + (s > 0 ? "L" : "R"),
        { diameter: 0.22, height: 0.34, tessellation: 12 }, scene);
      hinge.rotation.x = Math.PI / 2;
      hinge.position.set(-0.05, 0.10, s * 0.88);
      put(hinge, jawPivot, matBrassDark);
      const boss = BABYLON.MeshBuilder.CreateCylinder("jaw_boss_" + (s > 0 ? "L" : "R"),
        { diameter: 0.32, height: 0.12, tessellation: 16 }, scene);
      boss.rotation.x = Math.PI / 2;
      boss.position.set(-0.05, 0.10, s * 0.80);
      put(boss, jawPivot, matBrassDark);
      // 象牙板缘包边：勾勒下颌轮廓，衔接头部壳体的视觉断差
      const pts = [];
      for (let k = 0; k <= 6; k++) {
        const u = k / 6;
        pts.push(new BABYLON.Vector3(-u * 2.55, 0.10 + 0.26 * u, s * (0.95 - 0.52 * u * u)));
      }
      put(G.mesh("jaw_rail_" + (s > 0 ? "L" : "R"),
        G.tube(pts, (t) => U.lerp(0.05, 0.028, t), 8, false, false), scene, matBrassDark), jawPivot);
    }
    groups.jaw = { anchor: aJaw, pivot: jawPivot };

    /* ============ 5. 眼 ×2 ============ */
    const eyes = [];
    for (const side of [+1, -1]) {
      const tag = side > 0 ? "L" : "R";
      const a = anchorNode("eye_anchor_" + tag, 0.155, side * 1.0, 0.05);
      const ring = BABYLON.MeshBuilder.CreateTorus("eye_ring_" + tag,
        { diameter: 0.58, thickness: 0.10, tessellation: 22 }, scene);
      ring.position.y = 0.02;
      put(ring, a, matBrassPolished);
      const ball = BABYLON.MeshBuilder.CreateSphere("eye_ball_" + tag,
        { diameter: 0.48, segments: 14 }, scene);
      ball.position.y = 0.05;
      put(ball, a, matEyeBlack);
      const iris = BABYLON.MeshBuilder.CreateSphere("eye_iris_" + tag,
        { diameter: 0.20, segments: 10 }, scene);
      iris.position.y = 0.24;
      put(iris, a, matIris);
      eyes.push({ anchor: a, ring: ring, ball: ball, iris: iris });
    }
    groups.eyes = eyes;

    /* ============ 6. 喉咙辉光板 ============ */
    const aThroat = anchorNode("throat_anchor", 0.26, Math.PI, 0.03);
    const throatVD = G.shellFromGrid(12, 7, (u, v, out) => {
      const x = U.lerp(-1.05, 1.15, u);
      const halfW = 0.52 * Math.pow(Math.sin(Math.PI * u), 0.6);
      const a = (v - 0.5) * 2;
      const z = a * halfW;
      const y = 0.035 + 0.09 * (1 - a * a) * Math.sin(Math.PI * u);
      out.set(x, y, z);
    }, { wrapU: false, wrapV: false, thick: 0.035, bevel: 0.008 });
    const throatMesh = put(G.mesh("throat_glow", throatVD, scene, matThroat), aThroat);
    groups.throat = { anchor: aThroat, mesh: throatMesh };

    /* ============ 7. 蒸汽排管 ×3 ============ */
    const ventSpots = [[0.40, 0.35], [0.55, -0.30], [0.66, 0.12]];
    const vents = [];
    ventSpots.forEach((spot, vi) => {
      const a = anchorNode("vent_anchor_" + vi, spot[0], spot[1], 0.02);
      const flange = BABYLON.MeshBuilder.CreateCylinder("vent_flange_" + vi,
        { diameter: 0.42, height: 0.09, tessellation: 18 }, scene);
      flange.position.y = 0.035;
      put(flange, a, matBrassAged);
      const pipeVD = G.tube([
        new BABYLON.Vector3(0, 0.06, 0), new BABYLON.Vector3(0, 0.30, 0),
        new BABYLON.Vector3(0.10, 0.42, 0), new BABYLON.Vector3(0.34, 0.47, 0),
      ], 0.085, 10, false, true);
      put(G.mesh("vent_pipe_" + vi, pipeVD, scene, matSteelDark), a);
      const ring = BABYLON.MeshBuilder.CreateTorus("vent_ring_" + vi,
        { diameter: 0.21, thickness: 0.05, tessellation: 16 }, scene);
      ring.position.set(0.34, 0.47, 0);
      ring.rotation.z = -Math.PI / 2 + 0.18;             // 环面朝向管口（局部 +X 偏上）
      put(ring, a, matBrassAged);
      // 蒸汽 ParticleSystem：不可见发射盒跟随管口，粒子按世界空间运动
      const emit = BABYLON.MeshBuilder.CreateBox("vent_steam_emit_" + vi,
        { size: 0.05 }, scene);
      emit.parent = a;
      emit.position.set(0.36, 0.50, 0);
      emit.isVisible = false;
      emit.isPickable = false;
      const ps = new BABYLON.ParticleSystem("vent_steam_" + vi, 240, scene);
      ps.particleTexture = steamTex;
      ps.emitter = emit;
      ps.blendMode = BABYLON.ParticleSystem.BLENDMODE_STANDARD;
      ps.gravity = new BABYLON.Vector3(0, 0.10, 0);
      ps.minLifeTime = 1.7; ps.maxLifeTime = 2.7;
      ps.minSize = 0.05; ps.maxSize = 0.55;
      ps.minEmitPower = 0.35; ps.maxEmitPower = 0.75;
      ps.minAngularSpeed = -0.6; ps.maxAngularSpeed = 0.6;
      ps.updateSpeed = 1 / 60;
      ps.color1 = new BABYLON.Color4(0.82, 0.87, 0.92, 0.30);
      ps.color2 = new BABYLON.Color4(0.62, 0.70, 0.78, 0.20);
      ps.colorDead = new BABYLON.Color4(0.55, 0.62, 0.70, 0.0);
      ps.addSizeGradient(0, 0.05);
      ps.addSizeGradient(0.35, 0.22);
      ps.addSizeGradient(1, 0.55);
      const et = ps.particleEmitterType;   // BoxParticleEmitter
      et.minEmitBox = new BABYLON.Vector3(-0.025, -0.025, -0.025);
      et.maxEmitBox = new BABYLON.Vector3(0.025, 0.025, 0.025);
      et.direction1 = new BABYLON.Vector3(0, 1, 0);   // onUpdate 每帧覆写
      et.direction2 = new BABYLON.Vector3(0, 1, 0);
      ps.emitRate = 30;
      ps.start();
      vents.push({ anchor: a, emit: emit, ps: ps });
    });
    groups.vents = vents;

    /* ============ 8. 舷窗齿轮 ×2 ============ */
    const gears = [];
    for (const side of [+1, -1]) {
      const tag = side > 0 ? "L" : "R";
      const a = anchorNode("gear_anchor_" + tag, 0.44, side * 1.35, 0.03);
      const back = BABYLON.MeshBuilder.CreateCylinder("gear_back_" + tag,
        { diameter: 0.98, height: 0.05, tessellation: 22 }, scene);
      back.position.y = -0.015;
      put(back, a, matCavity);
      const ring = BABYLON.MeshBuilder.CreateTorus("gear_ring_" + tag,
        { diameter: 1.02, thickness: 0.12, tessellation: 24 }, scene);
      ring.position.y = 0.05;
      put(ring, a, matBrassDark);
      const dome = BABYLON.MeshBuilder.CreateSphere("gear_dome_" + tag,
        { diameter: 0.92, segments: 12 }, scene);
      dome.scaling.y = 0.22;
      dome.position.y = 0.06;
      put(dome, a, matGlassDome);
      const gear = put(G.mesh("gear_" + tag,
        G.gearVD({ r: 0.30, teeth: 13, thick: 0.06, holeR: 0.075, toothH: 0.07 }),
        scene, matBrassPolished), a);
      gear.position.y = 0.075;
      const hub = BABYLON.MeshBuilder.CreateCylinder("gear_hub_" + tag,
        { diameter: 0.17, height: 0.11, tessellation: 12 }, scene);
      hub.position.y = 0.085;
      put(hub, a, matCopper);
      gears.push({ anchor: a, gear: gear, side: side });
    }
    groups.gears = gears;

    /* ============ 9. 船首灯 ============ */
    const aLamp = anchorNode("lantern_anchor", 0.05, 0.62, 0.04);
    const armVD = G.tube([
      new BABYLON.Vector3(0, 0, 0), new BABYLON.Vector3(0, 0.20, 0.05),
      new BABYLON.Vector3(0, 0.40, 0.10),
    ], 0.042, 8, false, false);
    put(G.mesh("lantern_arm", armVD, scene, matBrassAged), aLamp);
    const lampRing = BABYLON.MeshBuilder.CreateTorus("lantern_ring",
      { diameter: 0.34, thickness: 0.03, tessellation: 18 }, scene);
    lampRing.position.set(0, 0.55, 0.10);
    put(lampRing, aLamp, matBrassAged);
    const lampGlass = BABYLON.MeshBuilder.CreateSphere("lantern_glass",
      { diameter: 0.28, segments: 12 }, scene);
    lampGlass.position.set(0, 0.55, 0.10);
    put(lampGlass, aLamp, matLampGlass);
    const flame = BABYLON.MeshBuilder.CreateSphere("lantern_flame",
      { diameter: 0.12, segments: 8 }, scene);
    flame.position.set(0, 0.55, 0.10);
    put(flame, aLamp, matFlame);
    groups.lantern = { anchor: aLamp, glass: lampGlass, flame: flame };

    /* ============ 10. 铭牌 ============ */
    const aPlate = anchorNode("plate_anchor", 0.20, 1.25, 0.02);
    const plate = BABYLON.MeshBuilder.CreateBox("nameplate",
      { width: 0.95, height: 0.045, depth: 0.34 }, scene);
    plate.position.y = 0.02;
    put(plate, aPlate, pick("nameplate", (m) => {
      m.albedoColor = C3(0.8, 0.62, 0.3); m.metallic = 0.9; m.roughness = 0.3;
    }));
    groups.plate = { anchor: aPlate, mesh: plate };

    /* ============ 动画更新（每帧由 Deform.tick 触发） ============ */
    let _last = -1;
    let _spin = 0;
    Deform.onUpdate(function (time) {
      const dt = _last < 0 ? 1 / 60 : U.clamp(time - _last, 0, 0.1);
      _last = time;

      // 齿轮：按 coreSpin 积分旋转，两侧反向
      _spin += dt * 1.35 * st.coreSpin;
      for (const g of gears) g.gear.rotation.y = _spin * g.side;

      // 尾鳍：绕局部 Y（竖直轴）扫掠 + 轻微俯仰
      flukePivot.rotation.y = 0.16 * st.tailSwish * Math.sin(time * 1.30 - tTail * 7.5 + 0.9);
      flukePivot.rotation.x = 0.05 * Math.sin(time * 0.8 + 2.0);

      // 胸鳍：基线下垂 + 扑动（side 决定方向，见文件头约定）
      const flapAng = 0.30 * st.finFlap * Math.sin(time * 0.85 + 0.6);
      for (const p of pects) p.pivot.rotation.x = p.side * (0.22 - flapAng);

      // 背鳍：随波形轻微侧向摆
      dorsalPivot.rotation.x = 0.07 * st.tailSwish * Math.sin(time * 1.30 - 0.60 * 7.5);

      // 下颌：绕局部 Z 向下开合
      jawPivot.rotation.z = -0.55 * st.jawOpen;

      // 眼睛：虹膜亮度 + 缩放
      const iris = U.clamp01(st.eyeIris);
      const irisPulse = 0.9 + 0.1 * Math.sin(time * 2.2);
      matIris.emissiveColor.copyFromFloats(
        1.0 * iris * irisPulse, 0.62 * iris * irisPulse, 0.18 * iris * irisPulse);
      const irisScale = 0.75 + 0.25 * iris;
      for (const e of eyes) e.iris.scaling.setAll(irisScale);

      // 喉咙辉光：cyan 呼吸
      const glow = (0.06 + 0.94 * U.clamp01(st.throatGlow)) *
        (0.82 + 0.18 * Math.sin(time * 2.6));
      matThroat.emissiveColor.copyFromFloats(0.10 * glow, 0.85 * glow, 1.0 * glow);

      // 蒸汽粒子：emitRate 随 steamRate 缩放；方向锥随锚点朝向每帧重写
      const rate = 0.35 + 0.65 * U.clamp01(st.steamRate);
      for (let vi = 0; vi < vents.length; vi++) {
        const v = vents[vi];
        v.ps.emitRate = 30 * rate;
        // 锚点世界矩阵：世界法向（local +Y）与管口切向（local +X）
        v.anchor.computeWorldMatrix(true);
        v.emit.computeWorldMatrix(true);
        const wm = v.anchor.getWorldMatrix();
        BABYLON.Vector3.TransformNormalToRef(BABYLON.Vector3.UpReadOnly, wm, _steamN);
        _steamN.normalize();
        BABYLON.Vector3.TransformNormalToRef(BABYLON.Vector3.RightReadOnly, wm, _steamT);
        _steamT.normalize();
        // 锥轴 = 0.72·法向 + 0.68·切向（船体表面向外 + 沿管口），归一化
        _steamA.copyFrom(_steamN).scaleInPlace(0.72);
        _steamA.addInPlace(_steamT.scaleInPlace(0.68));
        _steamA.normalize();
        // Box 发射器方向随机化按分量进行：轴 ± 展宽近似锥形
        const s = 0.30;
        const et = v.ps.particleEmitterType;
        et.direction1.set(_steamA.x - s, _steamA.y - s, _steamA.z - s);
        et.direction2.set(_steamA.x + s, _steamA.y + s, _steamA.z + s);
      }

      // 船首灯：灯火闪烁
      const fl = 0.75 + 0.25 * Math.sin(time * 7.3) * Math.sin(time * 3.1 + 1.2);
      matFlame.emissiveColor.copyFromFloats(1.0 * fl, 0.72 * fl, 0.30 * fl);
      matLampGlass.emissiveColor.copyFromFloats(0.85 * fl, 0.5 * fl, 0.12 * fl);
    });

    return { meshes: meshes, groups: groups, state: st };
  }

  MW.Parts = { build: build };
})();
