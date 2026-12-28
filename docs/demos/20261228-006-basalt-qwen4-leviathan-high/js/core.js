/* ============================================================
 * core.js — 背部能量核心（博物馆级细节）
 * 黄铜六棱基座 + 铆钉环 + 玻璃罩 + 悬浮晶体 + 双能量环 + 呼吸点光
 * 基座通过 Skin.bindNodeSurface 贴合脊柱表面，随躯干波动
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const G = WM.G;
  const Skin = WM.Skin;

  const Core = {
    _crystal: null,
    _ring1: null,
    _ring2: null,
    _light: null,
    _halo: null,
    _glowCore: null,
    _baseY: 0,

    build(scene, M) {
      const U_CORE = 0.52;          // 脊柱参数：最大体幅附近
      const root = new B.TransformNode("coreRoot", scene);
      Skin.bindNodeSurface(root, U_CORE, Math.PI / 2, 0.015, { align: true });

      /* ---------- 1. 六棱黄铜基座 ---------- */
      const base = B.MeshBuilder.CreateCylinder("coreBase", {
        diameterTop: 0.46, diameterBottom: 0.7, height: 0.2, tessellation: 6,
      }, scene);
      base.material = M.brassDark;
      base.parent = root;
      base.position.y = 0.1;
      base.rotation.y = Math.PI / 6;

      // 基座顶缘装饰环（轴 Y，天然水平）
      const collar = G.makeRing("coreCollar", scene, 0.2, 0.3, 0.045, M.brass, 24);
      collar.parent = root;
      collar.position.y = 0.21;

      // 基座六边铆钉
      const rivetProto = G.makeRivetDome("coreRivetProto", scene, 0.028, M.gold);
      rivetProto.isVisible = false;
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const inst = rivetProto.clone("coreRivet" + i);
        inst.isVisible = true;
        inst.parent = root;
        inst.position.set(Math.cos(a) * 0.31, 0.1, Math.sin(a) * 0.31);
      }

      /* ---------- 2. 玻璃罩（黄铜肋条笼） ---------- */
      const dome = B.MeshBuilder.CreateSphere("coreDome", {
        diameter: 0.66, segments: 20, slice: 0.62,
      }, scene);
      dome.material = M.glass;
      dome.parent = root;
      dome.position.y = 0.22;

      // 4 根经向黄铜肋
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2 + Math.PI / 8;
        const ribPath = [];
        for (let k = 0; k <= 10; k++) {
          const ph = (k / 10) * Math.PI * 0.5; // 0..90°
          const r = 0.34;
          ribPath.push(new B.Vector3(
            Math.cos(a) * Math.cos(ph) * r,
            0.22 + Math.sin(ph) * r,
            Math.sin(a) * Math.cos(ph) * r
          ));
        }
        const rib = B.MeshBuilder.CreateTube("coreRib" + i, {
          path: ribPath, radius: 0.018, tessellation: 6,
        }, scene);
        rib.material = M.brass;
        rib.parent = root;
      }
      // 顶部冠帽
      const cap = B.MeshBuilder.CreateCylinder("coreCap", {
        diameterTop: 0.06, diameterBottom: 0.16, height: 0.12, tessellation: 8,
      }, scene);
      cap.material = M.gold;
      cap.parent = root;
      cap.position.y = 0.62;
      const finial = B.MeshBuilder.CreateSphere("coreFinial", { diameter: 0.08, segments: 10 }, scene);
      finial.material = M.gold;
      finial.parent = root;
      finial.position.y = 0.7;

      /* ---------- 3. 悬浮晶体 ---------- */
      const crystal = B.MeshBuilder.CreatePolyhedron("coreCrystal", { type: 3, size: 0.15 }, scene);
      crystal.material = M.crystal;
      crystal.parent = root;
      crystal.position.y = 0.4;
      this._crystal = crystal;
      this._baseY = 0.4;

      // 晶体内核亮球
      const glowCore = B.MeshBuilder.CreateSphere("coreGlow", { diameter: 0.14, segments: 12 }, scene);
      glowCore.material = M.pupil;
      glowCore.parent = crystal;
      this._glowCore = glowCore;

      /* ---------- 4. 双能量环（自定义 shader 脉动） ---------- */
      const ring1 = G.makeRing("coreRing1", scene, 0.24, 0.28, 0.03, M.energyCopper, 40);
      ring1.parent = root;
      ring1.position.y = 0.4;
      ring1.rotation.x = Math.PI / 2.6;
      this._ring1 = ring1;

      const ring2 = G.makeRing("coreRing2", scene, 0.3, 0.33, 0.024, M.energyCopper, 40);
      ring2.parent = root;
      ring2.position.y = 0.4;
      ring2.rotation.z = Math.PI / 3;
      this._ring2 = ring2;

      /* ---------- 5. 光晕壳（additive）+ 呼吸点光 ---------- */
      const halo = B.MeshBuilder.CreateSphere("coreHalo", { diameter: 0.5, segments: 16 }, scene);
      const haloMat = new B.StandardMaterial("coreHaloMat", scene);
      haloMat.emissiveColor = new B.Color3(0.15, 0.85, 0.7);
      haloMat.disableLighting = true;
      haloMat.alpha = 0.12;
      haloMat.alphaMode = B.Constants.ALPHA_ADD;
      haloMat.backFaceCulling = false;
      halo.material = haloMat;
      halo.parent = root;
      halo.position.y = 0.4;
      halo.isPickable = false;
      this._halo = halo;

      const light = new B.PointLight("coreLight", B.Vector3.Zero(), scene);
      light.parent = root;
      light.position.y = 0.4;
      light.diffuse = new B.Color3(0.2, 0.95, 0.78);
      light.specular = new B.Color3(0.5, 1.0, 0.9);
      light.range = 7;
      light.intensity = 2.2;
      this._light = light;

      // 基座下方一圈符文饰带（自发光贴图圆环）
      const runeBand = B.MeshBuilder.CreateCylinder("coreRuneBand", {
        diameter: 0.74, height: 0.09, tessellation: 32,
        sideOrientation: B.Mesh.DOUBLESIDE,
      }, scene);
      const runeMat = M.rune.clone("coreRuneMat");
      runeMat.emissiveTexture = M.rune.emissiveTexture.clone();
      runeMat.emissiveTexture.uScale = 1;
      runeMat.emissiveTexture.vScale = 1;
      runeBand.material = runeMat;
      runeBand.parent = root;
      runeBand.position.y = -0.005;

      return root;
    },

    update(t, dt) {
      if (!this._crystal) return;
      // 晶体自转 + 浮动
      this._crystal.rotation.y += dt * 0.7;
      this._crystal.rotation.x = Math.sin(t * 0.5) * 0.25;
      this._crystal.position.y = this._baseY + Math.sin(t * 1.3) * 0.02;
      // 双环差速旋转
      this._ring1.rotation.y += dt * 1.1;
      this._ring1.rotation.x += dt * 0.35;
      this._ring2.rotation.y -= dt * 0.8;
      this._ring2.rotation.z += dt * 0.3;
      // 呼吸脉动：慢波 + 高频微颤
      const pulse = 0.75 + 0.45 * Math.sin(t * 1.6) + 0.12 * Math.sin(t * 7.3);
      this._light.intensity = 1.6 * pulse + 0.6;
      const s = 1 + 0.06 * Math.sin(t * 1.6);
      this._halo.scaling.setAll(s);
      this._halo.material.alpha = 0.08 + 0.06 * pulse;
      this._glowCore.scaling.setAll(0.9 + 0.18 * pulse);
    },
  };

  WM.Core = Core;
})(window);