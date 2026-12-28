/* ============================================================
 * gear.js — 程序化机械标准件：齿轮、垫圈、铆钉、六角螺栓
 * 全部由自定义 VertexData / MeshBuilder 生成，无外部模型
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;

  const G = {};

  /* ---------- 齿轮 ----------
   * opts: radius 齿顶圆半径, teeth 齿数, toothDepth 齿高,
   *       thickness 厚度, holeR 轴孔半径, rimW 轮缘宽,
   *       spokes 辐条数(0=实心盘), material
   * 轴向为局部 Z 轴；返回合并后的 Mesh（原点在轴心）
   */
  G.makeGear = function (name, scene, opts) {
    const teeth = Math.max(6, opts.teeth | 0);
    const rOut = opts.radius;
    const rRoot = rOut - (opts.toothDepth || rOut * 0.18);
    const t = opts.thickness || rOut * 0.22;
    const holeR = opts.holeR || rOut * 0.16;
    const rimW = opts.rimW || Math.max(rOut * 0.14, t);
    const rInner = Math.max(holeR + 0.02, rRoot - rimW); // 轮缘内半径
    const spokes = opts.spokes == null ? 4 : opts.spokes;

    const positions = [], normals = [], uvs = [], indices = [];
    const push = (x, y, z) => { positions.push(x, y, z); uvs.push(x / (2 * rOut) + 0.5, y / (2 * rOut) + 0.5); return positions.length / 3 - 1; };

    /* 齿廓：每齿 4 点（根-顶-顶-根），角度均分并留齿隙 */
    const pts = [];
    const per = (Math.PI * 2) / teeth;
    for (let i = 0; i < teeth; i++) {
      const a0 = i * per;
      const rootHalf = per * 0.30, tipHalf = per * 0.16;
      pts.push([a0 - rootHalf, rRoot]);
      pts.push([a0 - tipHalf, rOut]);
      pts.push([a0 + tipHalf, rOut]);
      pts.push([a0 + rootHalf, rRoot]);
    }
    const n = pts.length;

    /* 外圈环 × (上/下) */
    const ringTop = [], ringBot = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i][0], r = pts[i][1];
      const c = Math.cos(a), s = Math.sin(a);
      ringTop.push(push(c * r, s * r, t / 2));
      ringBot.push(push(c * r, s * r, -t / 2));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      indices.push(ringTop[i], ringTop[j], ringBot[j]);
      indices.push(ringTop[i], ringBot[j], ringBot[i]);
    }
    /* 顶/底面：外圈 -> 内圈（与外圈同数、同角度的圆），条带剖分 */
    const innerTop = [], innerBot = [];
    for (let i = 0; i < n; i++) {
      const a = pts[i][0];
      const c = Math.cos(a), s = Math.sin(a);
      innerTop.push(push(c * rInner, s * rInner, t / 2));
      innerBot.push(push(c * rInner, s * rInner, -t / 2));
    }
    for (let i = 0; i < n; i++) {
      const j = (i + 1) % n;
      indices.push(ringTop[i], innerTop[j], innerTop[i]);
      indices.push(ringTop[i], ringTop[j], innerTop[j]);
      indices.push(ringBot[i], innerBot[i], innerBot[j]);
      indices.push(ringBot[i], innerBot[j], ringBot[j]);
    }
    /* 内孔壁 + 轴毂 */
    const holeSeg = 16;
    const holeTop = [], holeBot = [];
    for (let i = 0; i <= holeSeg; i++) {
      const a = (i / holeSeg) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      holeTop.push(push(c * holeR, s * holeR, t / 2));
      holeBot.push(push(c * holeR, s * holeR, -t / 2));
    }
    for (let i = 0; i < holeSeg; i++) {
      indices.push(holeTop[i], holeBot[i], holeBot[i + 1]);
      indices.push(holeTop[i], holeBot[i + 1], holeTop[i + 1]);
    }
    /* 轮毂凸台（上下各一短圆柱环） */
    const hubR = holeR * 1.9, hubT = t * 0.75;
    const hubTopO = [], hubTopI = [], hubBotO = [], hubBotI = [];
    for (let i = 0; i <= holeSeg; i++) {
      const a = (i / holeSeg) * Math.PI * 2;
      const c = Math.cos(a), s = Math.sin(a);
      hubTopO.push(push(c * hubR, s * hubR, t / 2 + hubT));
      hubTopI.push(push(c * holeR, s * holeR, t / 2 + hubT));
      hubBotO.push(push(c * hubR, s * hubR, t / 2));
      hubBotI.push(push(c * holeR, s * holeR, t / 2));
    }
    for (let i = 0; i < holeSeg; i++) {
      indices.push(hubTopO[i], hubTopI[i], hubTopI[i + 1]);
      indices.push(hubTopO[i], hubTopI[i + 1], hubTopO[i + 1]);
      indices.push(hubBotO[i], hubBotI[i + 1], hubBotI[i]);
      indices.push(hubBotO[i], hubBotO[i + 1], hubBotI[i + 1]);
      indices.push(hubTopO[i], hubBotO[i + 1], hubBotO[i]);
      indices.push(hubTopO[i], hubTopO[i + 1], hubBotO[i + 1]);
    }

    const vd = new B.VertexData();
    vd.positions = positions; vd.indices = indices; vd.uvs = uvs;
    B.VertexData.ComputeNormals(positions, indices, normals);
    /* 绕序自检：顶面（z=+t/2 的首个顶点）法线应朝 +Z，否则整体翻转 */
    if (normals[ringTop[0] * 3 + 2] < 0) {
      for (let i = 0; i < indices.length; i += 3) {
        const tmp = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = tmp;
      }
      normals.length = 0;
      B.VertexData.ComputeNormals(positions, indices, normals);
    }
    vd.normals = normals;
    const mesh = U.meshFromVertexData(name, scene, vd);

    /* 辐条/实心盘 + 减重孔装饰：用薄圆柱桥接 */
    const parts = [mesh];
    if (spokes > 0 && rInner > holeR + 0.08) {
      // 轮辐：从轮毂到轮缘的扁条
      const spokeLen = rInner - hubR + 0.06;
      for (let i = 0; i < spokes; i++) {
        const a = (i / spokes) * Math.PI * 2;
        const bar = B.MeshBuilder.CreateBox(name + "_sp" + i, {
          width: spokeLen, height: rRoot * 0.16, depth: t * 0.7,
        }, scene);
        bar.position.set(Math.cos(a) * (hubR + spokeLen / 2 - 0.03), Math.sin(a) * (hubR + spokeLen / 2 - 0.03), 0);
        bar.rotation.z = a;
        parts.push(bar);
      }
      // 轮辐间减重盘（半透明感的暗盘，增加层次）
      const disc = B.MeshBuilder.CreateCylinder(name + "_disc", {
        diameter: (rInner + 0.02) * 2, height: t * 0.3, tessellation: 28,
      }, scene);
      disc.rotation.x = Math.PI / 2;
      parts.push(disc);
    } else {
      const disc = B.MeshBuilder.CreateCylinder(name + "_disc", {
        diameter: rInner * 2 + 0.04, height: t * 0.8, tessellation: 28,
      }, scene);
      disc.rotation.x = Math.PI / 2;
      parts.push(disc);
    }
    const merged = U.mergeMeshes(parts, name);
    if (opts.material) merged.material = opts.material;
    return merged;
  };

  /* ---------- 垫圈/法兰环（lathe 矩形截面旋转体） ---------- */
  G.makeRing = function (name, scene, holeR, outerR, thickness, material, tess) {
    const shape = [
      new B.Vector3(holeR, -thickness / 2, 0),
      new B.Vector3(outerR, -thickness / 2, 0),
      new B.Vector3(outerR, thickness / 2, 0),
      new B.Vector3(holeR, thickness / 2, 0),
      new B.Vector3(holeR, -thickness / 2, 0),
    ];
    const m = B.MeshBuilder.CreateLathe(name, {
      shape, tessellation: tess || 28,
      sideOrientation: B.Mesh.DOUBLESIDE,
    }, scene);
    if (material) m.material = material;
    return m;
  };

  /* ---------- 半圆铆钉（lathe 穹顶） ---------- */
  G.makeRivetDome = function (name, scene, r, material) {
    const shape = [];
    const steps = 5;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * (Math.PI / 2);
      shape.push(new B.Vector3(Math.cos(a) * r, Math.sin(a) * r * 0.62, 0));
    }
    shape.push(new B.Vector3(0.0005, 0, 0));
    const m = B.MeshBuilder.CreateLathe(name, {
      shape, tessellation: 10, sideOrientation: B.Mesh.DOUBLESIDE,
    }, scene);
    if (material) m.material = material;
    return m;
  };

  /* ---------- 六角螺栓头 ---------- */
  G.makeBoltHex = function (name, scene, r, h, material) {
    const m = B.MeshBuilder.CreateCylinder(name, {
      diameter: r * 2, height: h, tessellation: 6,
    }, scene);
    if (material) m.material = material;
    return m;
  };

  /* ---------- 批量铆钉沿路径布置 ----------
   * points: [{p:Vector3, n:Vector3}] 位置与法向
   * 返回合并 Mesh（刚性使用，不蒙皮）
   */
  G.rivetRow = function (name, scene, proto, points, scaleJitter) {
    const rand = U.rng(points.length * 31 + 7);
    const parts = [];
    for (let i = 0; i < points.length; i++) {
      const inst = proto.clone(name + i);
      const s = 1 + (scaleJitter ? (rand() - 0.5) * scaleJitter : 0);
      inst.scaling.setAll(s);
      inst.position.copyFrom(points[i].p);
      // 让 lathe 的 Y 轴对齐法向
      inst.rotationQuaternion = B.Quaternion.FromUnitVectorsToRef(
        B.Axis.Y, points[i].n, new B.Quaternion());
      parts.push(inst);
    }
    return U.mergeMeshes(parts, name, true);
  };

  WM.G = G;
})(window);