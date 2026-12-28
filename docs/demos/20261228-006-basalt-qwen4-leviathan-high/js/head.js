/* ============================================================
 * head.js — 头部总成（刚性，绑定到脊柱 u≈0.98 的轴向节点）
 * 上颌放样壳 + 下颌铰链（缓慢开合动画）+ 牙齿 + 护目镜眼睛
 * + 呼吸孔 + 水手灯（闪烁）+ 船铭牌 + 口腔辉光
 * 节点系：x=侧向(右+)，y=上，z=切线(朝吻端)
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const Skin = WM.Skin;
  const G = WM.G;

  /* 头型剖面表（s=0 根, s=1 吻端） */
  const RX = [[0, 0.34], [0.15, 0.42], [0.35, 0.40], [0.6, 0.30], [0.8, 0.19], [0.95, 0.08], [1, 0.02]];
  const RY = [[0, 0.36], [0.2, 0.38], [0.5, 0.30], [0.75, 0.20], [1, 0.03]];
  const CY = [[0, -0.22], [0.3, -0.26], [0.7, -0.30], [1, -0.34]];
  const rxAt = (s) => U.tableInterp(RX, s);
  const ryAt = (s) => U.tableInterp(RY, s);
  const cyAt = (s) => U.tableInterp(CY, s);

  const HEAD_LEN = 1.85;

  /* 沿 z 放样一段超椭圆弧壳 */
  function loftArc(name, scene, z0, z1, nu, nv, thA, thB, rxTab, ryTab, cyTab, mat, closeTip) {
    const positions = new Float32Array(nu * nv * 3);
    const normals = new Float32Array(nu * nv * 3);
    const uvs = new Float32Array(nu * nv * 2);
    const indices = [];
    let k = 0;
    for (let i = 0; i < nu; i++) {
      const s = i / (nu - 1);
      const z = U.lerp(z0, z1, s);
      const a = rxTab(s), b = ryTab(s), cy = cyTab(s);
      for (let j = 0; j < nv; j++, k++) {
        const th = U.lerp(thA, thB, j / (nv - 1));
        const [px, py] = U.superXY(th, a, b, 2.3, 2.7);
        positions[k * 3] = px; positions[k * 3 + 1] = py + cy; positions[k * 3 + 2] = z;
        uvs[k * 2] = s; uvs[k * 2 + 1] = j / (nv - 1);
      }
    }
    for (let i = 0; i < nu - 1; i++) {
      for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
    B.VertexData.ComputeNormals(positions, indices, normals);
    const mesh = new B.Mesh(name, scene);
    mesh.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
    mesh.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
    mesh.setVerticesData(B.VertexBuffer.UVKind, uvs, true);
    mesh.material = mat;
    if (closeTip) {
      // 吻端封头：小半球盖住末端环口
      const cap = B.MeshBuilder.CreateSphere(name + "Cap", { diameter: rxTab(1) * 2 + 0.03, segments: 8 }, scene);
      cap.material = mat;
      cap.position.set(0, cyTab(1), z1);
      cap.scaling.z = 0.8;
      cap.parent = mesh;
    }
    return mesh;
  }

  const Head = {
    _jaw: null, _lanternMat: null, _maw: null,
    build(scene, M) {
      const out = {};
      const root = new B.TransformNode("headRoot", scene);
      Skin.bindNodeAxis(root, 0.98, { align: true });

      /* ---------- 1. 上颌壳 ---------- */
      const upper = loftArc("headUpper", scene, 0.02, HEAD_LEN, 20, 26,
        0.05 * Math.PI, 0.95 * Math.PI, rxAt, ryAt, cyAt, M.enamelBlue, true);
      upper.parent = root;
      out.upper = upper;

      /* 口腔暗腔 + 辉光（上颌开口内侧） */
      const mawBox = B.MeshBuilder.CreateBox("headMaw", { width: 0.52, height: 0.3, depth: 1.25 }, scene);
      const mawMat = M.mawGlow.clone("mawGlowHead");
      mawBox.material = mawMat;
      mawBox.parent = root;
      mawBox.position.set(0, -0.20, 0.85);
      this._maw = mawMat;

      /* ---------- 2. 下颌（铰链子节点） ---------- */
      const jawAnim = new B.TransformNode("jawAnim", scene);
      jawAnim.parent = root;
      jawAnim.position.set(0, 0, 0.16); // 铰链位置
      const lRX = (s) => rxAt(s * 0.86) * 0.82;
      const lRY = (s) => ryAt(s * 0.86) * 0.72;
      const lCY = (s) => cyAt(s * 0.8) - 0.10;
      const lower = loftArc("headLower", scene, -0.12, 1.46, 16, 22,
        0.97 * Math.PI, 2.03 * Math.PI, lRX, lRY, lCY, M.enamelBlueDark, true);
      lower.parent = jawAnim;
      out.lower = lower;

      /* 铰链结构：两侧黄铜铰链座 + 贯穿销轴 */
      for (const s of [1, -1]) {
        const blk = B.MeshBuilder.CreateBox("jawHingeBlk" + s, { width: 0.1, height: 0.16, depth: 0.22 }, scene);
        blk.material = M.brassDark;
        blk.parent = root;
        blk.position.set(s * 0.30, -0.12, 0.16);
        const pin = B.MeshBuilder.CreateCylinder("jawPin" + s, { diameter: 0.07, height: 0.14, tessellation: 10 }, scene);
        pin.material = M.steel;
        pin.parent = root;
        pin.rotation.z = Math.PI / 2;
        pin.position.set(s * 0.36, -0.12, 0.16);
      }

      /* ---------- 3. 牙齿（上颌下垂 / 下颌上伸） ---------- */
      const toothProto = B.MeshBuilder.CreateCylinder("toothProto", { diameterTop: 0.004, diameterBottom: 0.075, height: 0.17, tessellation: 7 }, scene);
      toothProto.material = M.steel;
      toothProto.isVisible = false;
      const toothZs = [0.45, 0.68, 0.92, 1.16, 1.40];
      for (let i = 0; i < toothZs.length; i++) {
        const z = toothZs[i], s = z / HEAD_LEN;
        const xr = rxAt(s) * 0.96;
        for (const sd of [1, -1]) {
          // 上牙：挂在口线上缘，尖端向下
          const tu = toothProto.clone("toothU" + i + sd);
          tu.isVisible = true;
          tu.parent = root;
          tu.rotation.x = Math.PI;
          tu.position.set(sd * xr, cyAt(s) + 0.045, z);
          // 下牙：挂在下颌缘，尖端向上（随颌动）
          const tl = toothProto.clone("toothL" + i + sd);
          tl.isVisible = true;
          tl.parent = jawAnim;
          const sl = (z - 0.16) / 1.46;
          const xl = lRX(U.clamp(sl, 0, 1)) * 0.96;
          tl.position.set(sd * xl, lCY(U.clamp(sl, 0, 1)) + 0.03, z - 0.16);
        }
      }

      /* ---------- 4. 眼睛（护目镜 + 琥珀瞳 + 玻璃罩） ---------- */
      for (const s of [1, -1]) {
        const z = 0.52, sr = z / HEAD_LEN;
        const ex = rxAt(sr) * 0.98, ey = cyAt(sr) + 0.14;
        const ring = G.makeRing("eyeRing" + s, scene, 0.085, 0.155, 0.05, M.brass, 20);
        ring.parent = root;
        ring.rotation.z = s * Math.PI / 2; // 环轴 Y -> ±X
        ring.position.set(s * ex, ey, z);
        const pupil = B.MeshBuilder.CreateSphere("eyePupil" + s, { diameter: 0.13, segments: 10 }, scene);
        pupil.material = M.pupil;
        pupil.parent = root;
        pupil.position.set(s * (ex - 0.01), ey, z);
        const cover = B.MeshBuilder.CreateSphere("eyeCover" + s, { diameter: 0.17, segments: 10 }, scene);
        cover.material = M.glass;
        cover.parent = root;
        cover.scaling.x = 0.45;
        cover.position.set(s * (ex + 0.03), ey, z);
        // 护目镜螺栓
        for (let b = 0; b < 4; b++) {
          const bolt = G.makeBoltHex("eyeBolt" + s + b, scene, 0.02, 0.03, M.brassDark);
          bolt.parent = root;
          const a = b * Math.PI / 2 + Math.PI / 4;
          bolt.rotation.z = s * Math.PI / 2;
          bolt.position.set(s * (ex + 0.02), ey + Math.cos(a) * 0.125, z + Math.sin(a) * 0.125);
        }
      }

      /* ---------- 5. 呼吸孔（黄铜漏斗） ---------- */
      {
        const z = 1.08, s = z / HEAD_LEN;
        const topY = cyAt(s) + ryAt(s);
        const funnel = B.MeshBuilder.CreateCylinder("blowhole", { diameterTop: 0.24, diameterBottom: 0.15, height: 0.16, tessellation: 14 }, scene);
        funnel.material = M.brassDark;
        funnel.parent = root;
        funnel.position.set(0, topY + 0.04, z);
        const rim = G.makeRing("blowholeRim", scene, 0.10, 0.145, 0.035, M.brass, 18);
        rim.parent = root;
        rim.position.set(0, topY + 0.12, z);
        const inner = B.MeshBuilder.CreateDisc("blowholeInner", { radius: 0.095, tessellation: 14 }, scene);
        inner.material = M.ironDark;
        inner.parent = root;
        inner.rotation.x = Math.PI / 2;
        inner.position.set(0, topY + 0.115, z);
        out.blowhole = new B.Vector3(0, topY + 0.15, z); // 局部坐标，供蒸汽使用
      }

      /* ---------- 6. 水手灯（灯杆 + 灯笼 Cage + 闪烁玻璃） ---------- */
      {
        const z = 0.24, s = z / HEAD_LEN;
        const topY = cyAt(s) + ryAt(s);
        const pole = B.MeshBuilder.CreateCylinder("lanternPole", { diameter: 0.045, height: 0.42, tessellation: 8 }, scene);
        pole.material = M.brassDark;
        pole.parent = root;
        pole.position.set(0, topY + 0.20, z);
        const ly = topY + 0.46;
        const capT = B.MeshBuilder.CreateCylinder("lanternCapT", { diameterTop: 0.05, diameterBottom: 0.2, height: 0.07, tessellation: 10 }, scene);
        capT.material = M.brass; capT.parent = root; capT.position.set(0, ly + 0.10, z);
        const capB = B.MeshBuilder.CreateCylinder("lanternCapB", { diameter: 0.18, height: 0.04, tessellation: 10 }, scene);
        capB.material = M.brass; capB.parent = root; capB.position.set(0, ly - 0.10, z);
        for (let b = 0; b < 4; b++) {
          const a = b * Math.PI / 2 + Math.PI / 4;
          const bar = B.MeshBuilder.CreateBox("lanternBar" + b, { width: 0.022, height: 0.20, depth: 0.022 }, scene);
          bar.material = M.brassDark; bar.parent = root;
          bar.position.set(Math.cos(a) * 0.075, ly, z + Math.sin(a) * 0.075);
        }
        const glassMat = M.lantern.clone("lanternFlicker");
        const glass = B.MeshBuilder.CreateSphere("lanternGlass", { diameter: 0.13, segments: 10 }, scene);
        glass.material = glassMat; glass.parent = root;
        glass.position.set(0, ly, z);
        this._lanternMat = glassMat;
      }

      /* ---------- 7. 船铭牌（左舷） ---------- */
      {
        const z = 0.85, s = z / HEAD_LEN;
        const plate = B.MeshBuilder.CreatePlane("nameplate", { width: 0.85, height: 0.26 }, scene);
        const mat = new B.PBRMaterial("nameplateMat", scene);
        const tex = WM.T.nameplate(scene, ["LEVIATHAN MACHINA", "No. 1899 · BABYLON YARD"]);
        mat.albedoTexture = tex;
        mat.metallic = 0.75; mat.roughness = 0.42;
        mat.backFaceCulling = false;
        mat.emissiveTexture = tex;
        mat.emissiveIntensity = 0.25;
        plate.material = mat;
        plate.parent = root;
        plate.rotation.y = -Math.PI / 2;
        plate.position.set(-(rxAt(s) + 0.03), cyAt(s) + 0.10, z);
      }

      /* ---------- 8. 上颌缘铆钉（沿口线两排） ---------- */
      {
        const proto = G.makeRivetDome("rivetHeadProto", scene, 0.032, M.brass);
        proto.isVisible = false;
        for (const th of [0.08, 0.92]) {
          for (let i = 0; i < 9; i++) {
            const z = 0.28 + i * 0.16, s = z / HEAD_LEN;
            const [px, py] = U.superXY(th * Math.PI, rxAt(s), ryAt(s), 2.3, 2.7);
            const r = proto.clone("rivetHead" + th + i);
            r.isVisible = true;
            r.parent = root;
            r.rotation.x = Math.PI / 2;
            r.position.set(px * 1.01, py + cyAt(s), z);
            // 让 dome 朝外：dome 轴 Y -> 径向（近似沿 theta 外法线，此处侧向即可）
          }
        }
      }

      out.root = root;
      this._jaw = jawAnim;
      return out;
    },

    update(t) {
      // 下颌缓慢开合：偶发深呼吸式张嘴
      if (this._jaw) {
        const open = Math.pow(Math.max(0, Math.sin(t * 0.30 + 0.8)), 8) * 0.24;
        this._jaw.rotation.x = open;
      }
      // 灯笼烛光闪烁
      if (this._lanternMat) {
        this._lanternMat.emissiveIntensity =
          1.55 + 0.35 * Math.sin(t * 9.3) * Math.sin(t * 5.1 + 1.7) + 0.15 * Math.sin(t * 23.7);
      }
      // 口腔辉光随张嘴增强
      if (this._maw) {
        this._maw.emissiveIntensity = 0.7 + 0.9 * Math.pow(Math.max(0, Math.sin(t * 0.30 + 0.8)), 8);
      }
    },
  };

  WM.Head = Head;
})(window);