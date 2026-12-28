/* ============================================================
 * details.js — 细节件：发光舷窗 / 背部栏杆 / 铭牌 / 桅灯 / 烟囱 / 蒸汽
 * 全部经 Skin.bindNodeSurface 贴合脊柱表面，随躯干波动
 * 节点约定（align）：局部 x=切线(向头)，y=交叉，z=表面外法线
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const G = WM.G;
  const T = WM.T;
  const Skin = WM.Skin;
  const Spine = WM.Spine;

  const Details = {
    _glowMats: [],      // 舷窗发光材质（相位错开脉动）
    _mastMat: null,     // 桅灯材质
    _mastLight: null,
    _steam: null,       // ParticleSystem
    _steamNode: null,   // 喷气口锚点（挂在头根节点下）
    _steamVec: null,    // 粒子发射器位置缓存
    _headRef: null,

    build(scene, M) {
      this._glowMats.length = 0;
      this.portholes(scene, M);
      this.railing(scene, M);
      this.nameplate(scene, M);
      this.mastLight(scene, M);
      this.chimney(scene, M);
      return this;
    },

    /* ---------- 1. 发光舷窗 ×5（尾部两侧，交替左右） ---------- */
    portholes(scene, M) {
      const us = [-0.22, -0.16, -0.10, -0.04, 0.02];
      for (let i = 0; i < us.length; i++) {
        const side = i % 2 === 0 ? 0.55 : Math.PI - 0.55; // 右舷 / 左舷
        const node = new B.TransformNode("portNode" + i, scene);
        Skin.bindNodeSurface(node, us[i], side, 0.02, { align: true });

        // 黄铜外缘（torus 轴 Y -> 旋到 z）
        const rim = B.MeshBuilder.CreateTorus("portRim" + i, {
          diameter: 0.36, thickness: 0.055, tessellation: 28,
        }, scene);
        rim.material = M.brass;
        rim.parent = node;
        rim.rotation.x = Math.PI / 2;
        rim.position.z = 0.015;

        // 内圈暗铜
        const inner = G.makeRing("portInner" + i, scene, 0.13, 0.175, 0.05, M.brassDark, 24);
        inner.parent = node;
        inner.rotation.x = Math.PI / 2;
        inner.position.z = 0.01;

        // 玻璃（disc 法线默认 +z，无需旋转）
        const glass = B.MeshBuilder.CreateDisc("portGlass" + i, {
          radius: 0.135, tessellation: 24,
        }, scene);
        glass.material = M.glass;
        glass.parent = node;
        glass.position.z = 0.02;

        // 内部暖光（每窗独立材质，相位错开闪烁）
        const glowMat = M.lantern.clone("portGlowMat" + i);
        glowMat.emissiveIntensity = 1;
        const glow = B.MeshBuilder.CreateDisc("portGlow" + i, {
          radius: 0.115, tessellation: 20,
        }, scene);
        glow.material = glowMat;
        glow.parent = node;
        glow.position.z = -0.015;
        this._glowMats.push({ mat: glowMat, phase: i * 1.7 });

        // 8 颗六角螺栓围圈
        const boltProto = G.makeBoltHex("portBoltProto" + i, scene, 0.022, 0.035, M.gold);
        boltProto.isVisible = false;
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2 + Math.PI / 8;
          const bolt = boltProto.clone("portBolt" + i + "_" + k);
          bolt.isVisible = true;
          bolt.parent = node;
          bolt.rotation.x = Math.PI / 2; // 螺栓轴 Y -> z（垂直窗面）
          bolt.position.set(Math.cos(a) * 0.21, Math.sin(a) * 0.21, 0.02);
        }
      }
    },

    /* ---------- 2. 背部栏杆（u 0.62→0.94，立柱随表面起伏） ---------- */
    railing(scene, M) {
      const n = 7;
      const u0 = 0.62, u1 = 0.94;
      const th = Math.PI / 2;
      const postH = 0.3;
      const pts = [];
      for (let i = 0; i < n; i++) {
        const u = U.lerp(u0, u1, i / (n - 1));
        const node = new B.TransformNode("railNode" + i, scene);
        Skin.bindNodeSurface(node, u, th, 0.015, { align: true });
        pts.push(Spine.surfacePoint(u, th, 1, 0.015).p.clone());

        // 立柱：沿局部 z（外法线=背侧向上）
        const post = B.MeshBuilder.CreateCylinder("railPost" + i, {
          diameter: 0.035, height: postH, tessellation: 10,
        }, scene);
        post.material = M.brass;
        post.parent = node;
        post.rotation.x = Math.PI / 2;
        post.position.z = postH / 2;

        // 柱顶圆球
        const knob = B.MeshBuilder.CreateSphere("railKnob" + i, { diameter: 0.055, segments: 10 }, scene);
        knob.material = M.gold;
        knob.parent = node;
        knob.position.z = postH;

        // 底盘
        const foot = G.makeRing("railFoot" + i, scene, 0.02, 0.055, 0.025, M.brassDark, 14);
        foot.parent = node;
        foot.position.z = 0.012;
      }
      // 横杆：相邻立柱顶之间（沿切线 x），长度按实际表面距离
      for (let i = 0; i < n - 1; i++) {
        const a = pts[i], b = pts[i + 1];
        const len = B.Vector3.Distance(a, b);
        const mid = B.Vector3.Center(a, b);
        // 用中间 u 建一个节点承载横杆，保持贴面
        const uMid = U.lerp(u0, u1, (i + 0.5) / (n - 1));
        const node = new B.TransformNode("railBarNode" + i, scene);
        Skin.bindNodeSurface(node, uMid, th, 0.015, { align: true });
        const bar = B.MeshBuilder.CreateCylinder("railBar" + i, {
          diameter: 0.028, height: len * 1.06, tessellation: 8,
        }, scene);
        bar.material = M.brass;
        bar.parent = node;
        bar.rotation.z = Math.PI / 2; // 圆柱轴 Y -> x（切线方向）
        bar.position.z = postH - 0.02;
      }
    },

    /* ---------- 3. 铭牌（头颈侧上方，蚀刻文字） ---------- */
    nameplate(scene, M) {
      const node = new B.TransformNode("plateNode", scene);
      Skin.bindNodeSurface(node, 0.9, Math.PI / 2 + 0.72, 0.02, { align: true });

      // 黄铜底板
      const plate = B.MeshBuilder.CreateBox("plateBase", {
        width: 0.62, height: 0.32, depth: 0.025,
      }, scene);
      plate.material = M.brass;
      plate.parent = node;
      plate.position.z = 0.012;

      // 蚀刻面（DynamicTexture，双面）
      const face = B.MeshBuilder.CreatePlane("plateFace", {
        width: 0.56, height: 0.27, sideOrientation: B.Mesh.DOUBLESIDE,
      }, scene);
      const fm = new B.StandardMaterial("plateFaceMat", scene);
      const tex = T.nameplate(scene, ["LEVIATHAN MACHINA", "No. 042 — ATELIER OF DEEP TIDES"], 512, 256);
      fm.diffuseTexture = tex;
      fm.specularColor = new B.Color3(0.4, 0.35, 0.2);
      fm.emissiveColor = new B.Color3(0.12, 0.1, 0.06);
      face.material = fm;
      face.parent = node;
      face.position.z = 0.026;

      // 四角铆钉
      const rivetProto = G.makeRivetDome("plateRivetProto", scene, 0.02, M.gold);
      rivetProto.isVisible = false;
      const corners = [[-0.27, 0.12], [0.27, 0.12], [-0.27, -0.12], [0.27, -0.12]];
      for (let i = 0; i < 4; i++) {
        const rv = rivetProto.clone("plateRivet" + i);
        rv.isVisible = true;
        rv.parent = node;
        rv.rotation.x = -Math.PI / 2; // 铆钉轴 Y -> +z
        rv.position.set(corners[i][0], corners[i][1], 0.028);
      }
    },

    /* ---------- 4. 桅灯（背鳍前，u=0.86 背侧） ---------- */
    mastLight(scene, M) {
      const node = new B.TransformNode("mastNode", scene);
      Skin.bindNodeSurface(node, 0.86, Math.PI / 2, 0.01, { align: true });

      // 灯杆
      const pole = B.MeshBuilder.CreateCylinder("mastPole", {
        diameter: 0.045, height: 0.55, tessellation: 10,
      }, scene);
      pole.material = M.brassDark;
      pole.parent = node;
      pole.rotation.x = Math.PI / 2;
      pole.position.z = 0.275;

      // 灯罩（倒锥）
      const hood = B.MeshBuilder.CreateCylinder("mastHood", {
        diameterTop: 0.02, diameterBottom: 0.2, height: 0.12, tessellation: 12,
      }, scene);
      hood.material = M.brass;
      hood.parent = node;
      hood.rotation.x = -Math.PI / 2; // 锥口朝下(-z 侧)
      hood.position.z = 0.56;

      // 灯泡
      const mat = M.lantern.clone("mastLampMat");
      const bulb = B.MeshBuilder.CreateSphere("mastBulb", { diameter: 0.11, segments: 12 }, scene);
      bulb.material = mat;
      bulb.parent = node;
      bulb.position.z = 0.5;
      this._mastMat = mat;

      // 暖光点光源（随灯闪烁）
      const light = new B.PointLight("mastLight", B.Vector3.Zero(), scene);
      light.parent = node;
      light.position.z = 0.5;
      light.diffuse = new B.Color3(1.0, 0.65, 0.25);
      light.range = 4.5;
      light.intensity = 1.4;
      this._mastLight = light;
    },

    /* ---------- 5. 烟囱（u=0.70 背侧，蒸汽从这里与喷气孔联动） ---------- */
    chimney(scene, M) {
      const node = new B.TransformNode("chimNode", scene);
      Skin.bindNodeSurface(node, 0.70, Math.PI / 2, 0.0, { align: true });

      const stack = B.MeshBuilder.CreateCylinder("chimStack", {
        diameterTop: 0.16, diameterBottom: 0.24, height: 0.5, tessellation: 16,
      }, scene);
      stack.material = M.copper;
      stack.parent = node;
      stack.rotation.x = Math.PI / 2;
      stack.position.z = 0.25;

      // 顶缘翻边
      const lip = G.makeRing("chimLip", scene, 0.14, 0.2, 0.05, M.brassDark, 20);
      lip.parent = node;
      lip.rotation.x = Math.PI / 2;
      lip.position.z = 0.5;

      // 两道铆钉箍带
      for (const zz of [0.14, 0.34]) {
        const band = G.makeRing("chimBand" + zz, scene, 0.235, 0.26, 0.03, M.brassDark, 20);
        band.parent = node;
        band.rotation.x = Math.PI / 2;
        band.position.z = zz;
      }
      // 侧压力仪表
      const gauge = B.MeshBuilder.CreateCylinder("chimGauge", {
        diameter: 0.12, height: 0.04, tessellation: 16,
      }, scene);
      gauge.material = M.brass;
      gauge.parent = node;
      gauge.rotation.z = Math.PI / 2;
      gauge.position.set(0.16, 0, 0.2);
      const gaugeFace = B.MeshBuilder.CreateDisc("chimGaugeFace", { radius: 0.045, tessellation: 16 }, scene);
      const gm = new B.StandardMaterial("gaugeFaceMat", scene);
      gm.emissiveColor = new B.Color3(0.9, 0.85, 0.6);
      gm.disableLighting = true;
      gaugeFace.material = gm;
      gaugeFace.parent = node;
      gaugeFace.rotation.y = Math.PI / 2;
      gaugeFace.position.set(0.185, 0, 0.2);
    },

    /* ---------- 6. 蒸汽粒子（锚在头部喷气孔，随头运动） ---------- */
    attachSteam(headRef, scene) {
      this._headRef = headRef;
      if (!headRef || !headRef.blowhole || !headRef.root) return;

      const anchor = new B.TransformNode("steamAnchor", scene);
      anchor.parent = headRef.root;
      anchor.position.copyFrom(headRef.blowhole);
      this._steamNode = anchor;
      this._steamVec = anchor.absolutePosition.clone();

      const ps = new B.ParticleSystem("steam", 400, scene);
      ps.particleTexture = T.steamPuff(scene);
      ps.emitter = this._steamVec; // Vector3，每帧从 anchor 同步
      ps.minEmitPower = 0.6;
      ps.maxEmitPower = 1.6;
      ps.minLifeTime = 1.2;
      ps.maxLifeTime = 2.6;
      ps.emitRate = 30;
      ps.minSize = 0.25;
      ps.maxSize = 0.75;
      ps.direction1 = new B.Vector3(-0.35, 1.6, -0.35);
      ps.direction2 = new B.Vector3(0.35, 2.6, 0.35);
      ps.gravity = new B.Vector3(0, 0.9, 0); // 蒸汽上浮
      ps.color1 = new B.Color4(0.75, 0.82, 0.88, 0.35);
      ps.color2 = new B.Color4(0.6, 0.7, 0.8, 0.22);
      ps.colorDead = new B.Color4(0.5, 0.6, 0.7, 0);
      ps.minAngularSpeed = -0.8;
      ps.maxAngularSpeed = 0.8;
      ps.blendMode = B.ParticleSystem.BLENDMODE_STANDARD;
      ps.updateSpeed = 0.012;
      ps.start();
      this._steam = ps;
    },

    update(t, dt) {
      // 舷窗暖光：慢波 + 高频微闪，相位错开
      for (let i = 0; i < this._glowMats.length; i++) {
        const g = this._glowMats[i];
        const v = 0.8 + 0.35 * Math.sin(t * 0.9 + g.phase) + 0.12 * Math.sin(t * 6.1 + g.phase * 2.3);
        g.mat.emissiveIntensity = Math.max(0.3, v);
      }
      // 桅灯闪烁
      if (this._mastMat) {
        const v = 0.85 + 0.3 * Math.sin(t * 2.2) + 0.15 * Math.sin(t * 9.7 + 1.3);
        this._mastMat.emissiveIntensity = Math.max(0.4, v);
        if (this._mastLight) this._mastLight.intensity = 1.2 * v;
      }
      // 蒸汽：发射器跟随喷气孔 + 间歇喷发
      if (this._steam && this._steamNode) {
        this._steamNode.computeWorldMatrix(true);
        this._steamVec.copyFrom(this._steamNode.absolutePosition);
        const burst = Math.pow(Math.max(0, Math.sin(t * 0.45 + 1.0)), 6); // 周期性强喷
        this._steam.emitRate = 14 + 40 * burst + 6 * Math.sin(t * 3.1);
      }
    },
  };

  WM.Details = Details;
})(window);