/* ============================================================
 * fins.js — 鳍系统：机械胸鳍×2（层叠板+铰链+扑动）、
 * 背鳍、腹鳍×2、尾鳍（黄铜前缘梁 + 虹膜能量膜 + 翼尖灯）
 * 全部为绑定节点的刚性组件，扑动在子节点上做局部动画
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const Spine = WM.Spine;
  const Skin = WM.Skin;
  const G = WM.G;

  /* 网格放样助手：fn(i,j)->{x,y,z,u,v}，节点局部空间 */
  function loftGrid(name, scene, nu, nv, fn, closeV) {
    const positions = new Float32Array(nu * nv * 3);
    const normals = new Float32Array(nu * nv * 3);
    const uvs = new Float32Array(nu * nv * 2);
    const indices = [];
    let k = 0;
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++, k++) {
        const r = fn(i / (nu - 1), j / (nv - 1), i, j);
        positions[k * 3] = r.x; positions[k * 3 + 1] = r.y; positions[k * 3 + 2] = r.z;
        uvs[k * 2] = r.u !== undefined ? r.u : i / (nu - 1);
        uvs[k * 2 + 1] = r.v !== undefined ? r.v : j / (nv - 1);
      }
    }
    const wrap = closeV ? nv : nv - 1;
    for (let i = 0; i < nu - 1; i++) {
      for (let j = 0; j < wrap; j++) {
        const j2 = (j + 1) % nv;
        const a = i * nv + j, b = i * nv + j2, c = (i + 1) * nv + j, d = (i + 1) * nv + j2;
        indices.push(a, c, b, b, c, d);
      }
    }
    B.VertexData.ComputeNormals(positions, indices, normals);
    const mesh = new B.Mesh(name, scene);
    mesh.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
    mesh.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
    mesh.setVerticesData(B.VertexBuffer.UVKind, uvs, true);
    return mesh;
  }

  const Fins = {
    _anim: [],   // { node, fn(t) } 每帧局部动画
    build(scene, M) {
      this._anim.length = 0;
      const out = {};

      /* ============ 1. 胸鳍 ×2：层叠黄铜板 + 铰链 + 支撑杆 ============ */
      const pecDefs = [
        { u: 0.60, th: -0.14 * Math.PI, phase: 0 },          // 右
        { u: 0.60, th: Math.PI + 0.14 * Math.PI, phase: Math.PI * 0.7 }, // 左
      ];
      for (let s = 0; s < 2; s++) {
        const d = pecDefs[s];
        const root = new B.TransformNode("pecRoot" + s, scene);
        Skin.bindNodeSurface(root, d.u, d.th, 0.02, { align: true });
        // 节点系：x=切线(朝头)，y=侧向，z=外法线。鳍向 -x(后) 与 +z(外) 展开
        const anim = new B.TransformNode("pecAnim" + s, scene);
        anim.parent = root;
        // 基座铰链筒
        const hinge = B.MeshBuilder.CreateCylinder("pecHinge" + s, { diameter: 0.16, height: 0.5, tessellation: 14 }, scene);
        hinge.material = M.brassDark;
        hinge.rotation.z = Math.PI / 2; // 沿切线
        hinge.parent = anim;
        // 三层鳍板：上层黄铜大板，中下层钢板略小、略低
        const plateMats = [M.brass, M.steel, M.enamelTeal];
        for (let k = 0; k < 3; k++) {
          const L = 1.55 - k * 0.28;       // 展长
          const sweep = 0.6 + k * 0.1;     // 后掠
          const drop = k * 0.09;           // 层间距
          const plate = loftGrid("pecPlate" + s + k, scene, 14, 8, (tt, cc) => {
            const span = tt;
            const z = 0.06 + span * L;                      // 向外
            const chord = U.lerp(0.42, 0.16, Math.pow(span, 1.25)); // 弦长收敛
            const x = -span * sweep - cc * chord + chord * 0.5 * (1 - span * 0.4);
            const y = -drop + Math.sin(cc * Math.PI) * 0.05 * (1 - span) + span * span * 0.12;
            return { x, y, z, u: span, v: cc };
          });
          plate.material = plateMats[k];
          plate.parent = anim;
          plate.position.z = 0.02;
        }
        // 鳍板加强筋（2 根沿展向的细梁）
        for (const f of [0.3, 0.65]) {
          const rib = B.MeshBuilder.CreateBox("pecRib" + s + f, { width: 0.9, height: 0.035, depth: 0.035 }, scene);
          rib.material = M.brassDark;
          rib.parent = anim;
          rib.position.set(-f * 0.55, -0.02, 0.06 + f * 1.55 * 0.5);
          rib.rotation.y = Math.atan2(0.6, 1.55) * (s ? 1 : 1);
        }
        // 支撑液压杆（铰链 -> 鳍 mid）
        const strut = B.MeshBuilder.CreateCylinder("pecStrut" + s, { diameter: 0.05, height: 0.85, tessellation: 8 }, scene);
        strut.material = M.steel;
        strut.parent = anim;
        strut.position.set(-0.3, -0.12, 0.45);
        strut.rotation.z = Math.PI / 2.6;
        // 扑动动画：绕切线(x)俯仰 + 轻微后掠摆动
        this._anim.push({
          node: anim,
          fn: (t) => {
            anim.rotation.x = Math.sin(t * 1.25 + d.phase) * 0.20 - 0.05;
            anim.rotation.y = Math.sin(t * 1.25 + d.phase + 1.2) * 0.07;
          },
        });
        out["pec" + s] = root;
      }

      /* ============ 2. 背鳍（机械三角鳍 + 肋条） ============ */
      {
        const root = new B.TransformNode("dorsalFinRoot", scene);
        Skin.bindNodeSurface(root, 0.74, Math.PI / 2, 0.0, { align: true });
        // z=外法线(朝上)：鳍向上展开
        const fin = loftGrid("dorsalFin", scene, 12, 8, (tt, cc) => {
          const z = 0.02 + tt * 0.85;
          const lead = 0.42 - tt * 0.95;    // 前缘后掠
          const trail = -0.30 - tt * 0.10;
          const x = U.lerp(lead, trail, cc);
          const y = Math.sin(cc * Math.PI) * 0.06 * (1 - tt * 0.5) - 0.02;
          return { x, y, z, u: tt, v: cc };
        });
        fin.material = M.enamelBlueDark;
        fin.parent = root;
        // 前缘黄铜梁
        const path = [];
        for (let i = 0; i <= 10; i++) {
          const tt = i / 10;
          path.push(new B.Vector3(0.42 - tt * 0.95, 0, 0.02 + tt * 0.85));
        }
        const spar = B.MeshBuilder.CreateTube("dorsalSpar", { path, radius: 0.045, tessellation: 8 }, scene);
        spar.material = M.brass;
        spar.parent = root;
        // 横肋 ×3
        for (let k = 0; k < 3; k++) {
          const tt = 0.25 + k * 0.25;
          const lead = 0.42 - tt * 0.95, trail = -0.30 - tt * 0.10;
          const rib = B.MeshBuilder.CreateBox("dorsalRib" + k, { width: Math.abs(lead - trail), height: 0.03, depth: 0.03 }, scene);
          rib.material = M.brassDark;
          rib.parent = root;
          rib.position.set((lead + trail) / 2, 0.01, 0.02 + tt * 0.85);
        }
        out.dorsal = root;
      }

      /* ============ 3. 腹鳍 ×2（小稳鳍） ============ */
      const pelvDefs = [
        { u: 0.44, th: Math.PI * 1.28, phase: 0.5 },
        { u: 0.44, th: Math.PI * 1.72, phase: 2.1 },
      ];
      for (let s = 0; s < 2; s++) {
        const d = pelvDefs[s];
        const root = new B.TransformNode("pelvicRoot" + s, scene);
        Skin.bindNodeSurface(root, d.u, d.th, 0.0, { align: true });
        const anim = new B.TransformNode("pelvicAnim" + s, scene);
        anim.parent = root;
        const fin = loftGrid("pelvicFin" + s, scene, 10, 6, (tt, cc) => {
          const z = 0.02 + tt * 0.62;
          const chord = U.lerp(0.3, 0.1, tt);
          const x = -tt * 0.3 - cc * chord;
          const y = Math.sin(cc * Math.PI) * 0.03 + tt * tt * 0.05;
          return { x, y, z, u: tt, v: cc };
        });
        fin.material = M.steel;
        fin.parent = anim;
        this._anim.push({
          node: anim,
          fn: (t) => { anim.rotation.x = Math.sin(t * 1.6 + d.phase) * 0.10; },
        });
        out["pelv" + s] = root;
      }

      /* ============ 4. 尾鳍：黄铜前缘梁 + 能量虹膜膜 + 翼尖灯 ============ */
      {
        const root = new B.TransformNode("flukeRoot", scene);
        Skin.bindNodeAxis(root, -0.30, { align: true });
        // 节点系：x=侧向，y=上，z=切线(朝头)。尾鳍向 -z(后) 与 ±x(两侧) 展开
        const anim = new B.TransformNode("flukeAnim", scene);
        anim.parent = root;
        anim.position.z = -0.15;

        for (const s of [1, -1]) {
          const membrane = loftGrid("flukeMembrane" + (s > 0 ? "R" : "L"), scene, 22, 8, (tt, cc) => {
            const x = s * (0.10 + tt * 2.35);
            const zLead = 0.30 - 0.60 * tt;
            const zTrail = -0.42 - 1.05 * tt;
            const z = U.lerp(zLead, zTrail, cc);
            const y = 0.24 * Math.pow(tt, 1.8) + Math.sin(cc * Math.PI) * 0.07 * tt;
            return { x, y, z, u: tt * 1.5, v: cc };
          });
          membrane.material = M.membrane;
          membrane.parent = anim;
          // 前缘梁（tube 沿前缘）
          const path = [];
          for (let i = 0; i <= 12; i++) {
            const tt = i / 12;
            path.push(new B.Vector3(s * (0.10 + tt * 2.35), 0.24 * Math.pow(tt, 1.8), 0.30 - 0.60 * tt));
          }
          const spar = B.MeshBuilder.CreateTube("flukeSpar" + s, { path, radius: 0.055, tessellation: 8 }, scene);
          spar.material = M.brass;
          spar.parent = anim;
          // 翼缘铆钉梁（后缘细梁）
          const path2 = [];
          for (let i = 0; i <= 12; i++) {
            const tt = i / 12;
            path2.push(new B.Vector3(s * (0.10 + tt * 2.35), 0.24 * Math.pow(tt, 1.8), -0.42 - 1.05 * tt));
          }
          const spar2 = B.MeshBuilder.CreateTube("flukeSpar2" + s, { path: path2, radius: 0.03, tessellation: 6 }, scene);
          spar2.material = M.brassDark;
          spar2.parent = anim;
          // 翼尖灯（琥珀发光球 + 黄铜灯罩）
          const tipX = s * (0.10 + 2.35), tipZ = 0.30 - 0.60, tipY = 0.24;
          const lampHousing = B.MeshBuilder.CreateCylinder("flukeLampH" + s, { diameterTop: 0.02, diameterBottom: 0.16, height: 0.14, tessellation: 10 }, scene);
          lampHousing.material = M.brassDark;
          lampHousing.parent = anim;
          lampHousing.position.set(tipX, tipY + 0.05, tipZ);
          const lamp = B.MeshBuilder.CreateSphere("flukeLamp" + s, { diameter: 0.11, segments: 10 }, scene);
          lamp.material = M.lantern;
          lamp.parent = anim;
          lamp.position.set(tipX, tipY - 0.04, tipZ);
        }
        // 根部整流罩
        const fairing = B.MeshBuilder.CreateSphere("flukeFairing", { diameter: 1, segments: 14 }, scene);
        fairing.material = M.brassDark;
        fairing.scaling.set(0.5, 0.42, 0.9);
        fairing.parent = anim;
        // 尾鳍微扭动画（脊柱波已提供主摆动，这里叠加颤振）
        this._anim.push({
          node: anim,
          fn: (t) => {
            anim.rotation.z = Math.sin(t * 1.15 + 0.6) * 0.055;
            anim.rotation.x = Math.sin(t * 1.15) * 0.045;
          },
        });
        out.fluke = root;
      }

      return out;
    },

    update(t) {
      for (let i = 0; i < this._anim.length; i++) this._anim[i].fn(t);
    },
  };

  WM.Fins = Fins;
})(window);