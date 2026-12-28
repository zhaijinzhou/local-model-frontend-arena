/* ============================================================
 * 机械鲸 — body.js
 * 脊椎曲线 / 剖面参数 / 平行传输帧 / 全局波形变形系统 Deform / 船体网格
 *
 * 坐标约定：
 *   - 脊椎沿 X 轴：t=0 吻端（+X 侧），t=1 尾端（-X 侧）
 *   - 帧：tan=切向（指向尾），nor=背侧（≈+Y），bin=侧向（≈-Z）
 *   - 表面点 P(t,θ) = spine + nor*vert(θ) + bin*lat(θ)，θ=0 背侧，θ=π 腹侧
 *   - 锚点节点本地轴：X=切向(尾向)，Y=表面法向(外)，Z=侧向
 *   - 变形：世界波偏移(尾摆) + root 浮沉/横滚矩阵，全部每帧重算
 * ============================================================ */
"use strict";
(function () {
  const V3 = BABYLON.Vector3;
  const M4 = BABYLON.Matrix;
  const C3 = BABYLON.Color3;
  const U = MW.U, G = MW.G;

  // ---------- 脊椎 ----------
  const SPINE_CTRL = [
    [10.2, 0.10, 0], [8.6, 0.20, 0], [6.8, 0.32, 0], [4.6, 0.44, 0],
    [2.0, 0.50, 0], [-0.8, 0.44, 0], [-3.6, 0.24, 0], [-6.4, -0.04, 0],
    [-9.2, -0.34, 0], [-11.6, -0.62, 0]
  ];
  const spineFn = U.catmull(SPINE_CTRL);

  // ---------- 剖面参数曲线 ----------
  const PT = [0, .05, .12, .22, .32, .42, .52, .62, .72, .82, .90, .96, 1];
  const fWidth = U.curve1(PT, [0.30, 0.85, 1.55, 2.30, 2.85, 3.12, 3.02, 2.62, 2.02, 1.32, 0.74, 0.50, 0.46]);
  const fDorsal = U.curve1(PT, [0.26, 0.78, 1.38, 1.86, 2.20, 2.40, 2.34, 2.04, 1.56, 0.98, 0.56, 0.36, 0.30]);
  const fVentral = U.curve1(PT, [0.30, 0.95, 1.66, 2.20, 2.56, 2.66, 2.46, 2.08, 1.52, 0.92, 0.50, 0.32, 0.27]);
  const fPe = U.curve1(PT, [1.0, 0.95, 0.92, 0.90, 0.90, 0.90, 0.92, 0.95, 0.98, 1.0, 1.0, 1.0, 1.0]);

  // ---------- 静止帧（参考向上，避免扭转漂移） ----------
  const NF = 128;
  const restFrames = [];
  (function buildRest() {
    const pts = [];
    for (let i = 0; i < NF; i++) pts.push(V3.FromArray(spineFn(i / (NF - 1))));
    for (let i = 0; i < NF; i++) {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(NF - 1, i + 1)];
      const T = b.subtract(a).normalize();
      let B = V3.Cross(T, V3.Up());
      if (B.lengthSquared() < 1e-8) B = new V3(0, 0, 1);
      B.normalize();
      const N = V3.Cross(B, T).normalize();
      restFrames.push({ pos: pts[i], tan: T, nor: N, bin: B });
    }
  })();

  // t -> 帧插值（写入 scratch，避免 GC）
  const _rf = { pos: new V3(), tan: new V3(), nor: new V3(), bin: new V3() };
  function sampleRest(t) {
    const f = U.clamp01(t) * (NF - 1);
    const i0 = Math.min(Math.floor(f), NF - 2);
    const u = f - i0;
    const A = restFrames[i0], B = restFrames[i0 + 1];
    _rf.pos.set(U.lerp(A.pos.x, B.pos.x, u), U.lerp(A.pos.y, B.pos.y, u), U.lerp(A.pos.z, B.pos.z, u));
    _rf.tan.set(U.lerp(A.tan.x, B.tan.x, u), U.lerp(A.tan.y, B.tan.y, u), U.lerp(A.tan.z, B.tan.z, u)).normalize();
    _rf.nor.set(U.lerp(A.nor.x, B.nor.x, u), U.lerp(A.nor.y, B.nor.y, u), U.lerp(A.nor.z, B.nor.z, u)).normalize();
    _rf.bin.set(U.lerp(A.bin.x, B.bin.x, u), U.lerp(A.bin.y, B.bin.y, u), U.lerp(A.bin.z, B.bin.z, u)).normalize();
    return _rf;
  }

  // ---------- 表面局部坐标 ----------
  // 返回 {vert, lat}（相对脊椎线的偏移，沿 nor/bin）
  const _sl = { vert: 0, lat: 0 };
  function surfaceLocal(t, th) {
    const c = Math.cos(th), s = Math.sin(th);
    const e = fPe(t);
    const cs = (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), e);
    const sn = (s >= 0 ? 1 : -1) * Math.pow(Math.abs(s), e);
    const w = fWidth(t), hy = fDorsal(t), hd = fVentral(t);
    const h = c >= 0 ? hy : hd;
    let vert = h * cs;
    let lat = w * sn;
    // 头部侧面鼓起（颊部）
    lat *= 1 + 0.20 * U.gauss(t, 0.16, 0.075) * Math.abs(sn);
    // 下颌前突（腹侧前段向下鼓）
    if (c < 0) vert -= 0.34 * U.gauss(t, 0.125, 0.085) * Math.pow(-c, 1.4);
    // 中后段腹部略扁
    lat *= 1 - 0.10 * Math.pow(Math.max(0, -c), 2) * U.gauss(t, 0.45, 0.28);
    _sl.vert = vert; _sl.lat = lat;
    return _sl;
  }

  // 表面法向（局部，nor/bin 分量）
  const _nl = { nv: 0, nl: 0 };
  function normalLocal(t, th) {
    const c = Math.cos(th), s = Math.sin(th);
    const e = fPe(t), q = 2 - e;
    const w = fWidth(t), h = c >= 0 ? fDorsal(t) : fVentral(t);
    let a = (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), q) / h;
    let b = (s >= 0 ? 1 : -1) * Math.pow(Math.abs(s), q) / w;
    const l = Math.sqrt(a * a + b * b) || 1;
    _nl.nv = a / l; _nl.nl = b / l;
    return _nl;
  }

  // ---------- Deform：全局变形系统 ----------
  const Deform = {
    time: 0,
    rootMat: M4.Identity(),
    rotE: new Float32Array(9), // 旋转部分行主序 m0..m8（不含平移）
    waveAmp: 1.25,
    updaters: [],
    anchors: [],
    // 全局动画状态（main.js 驱动）
    state: {
      jawOpen: 0,        // 0..1 下颌开合
    throatGlow: 0.32,  // 喉咙能量亮度（默认微光，避免腹面贴图感）
      tailSwish: 1,      // 尾摆强度系数
      finFlap: 1,        // 鳍扑动强度
      eyeIris: 1,        // 眼光圈开合
      coreSpin: 1,       // 核心环转速
      steamRate: 1,      // 蒸汽排放速率
      depth: -45         // 下潜深度（米，负值）：> -20 浅水开舱门，否则深水闭合
    }
  };

  // 波参数（每帧算一次）
  const _wave = { bobY: 0, yaw: 0, pitch: 0, roll: 0 };
  function waveOffset(t, time, out) {
    const amp = Deform.waveAmp * Deform.state.tailSwish * Math.pow(U.smoothstep(0.26, 0.99, t), 1.25);
    const ph = time * 1.30 - t * 7.5;
    const dv = Math.sin(ph) * amp;
    const dl = Math.sin(ph * 0.78 + 1.35) * amp * 0.22;
    const dv2 = 0.16 * Math.sin(time * 0.5 - t * 2.2) * U.smoothstep(0.05, 0.5, t) * Deform.state.tailSwish;
    out.set(0, dv + dv2, dl);
  }

  const _sp = new V3(), _wo = new V3(), _tmp = new V3();

  // 变形后的脊椎点（世界）
  function spineDeformed(t, time, out) {
    const p = spineFn(t);
    waveOffset(t, time, _wo);
    out.set(p[0] + _wo.x, p[1] + _wo.y, p[2] + _wo.z);
    V3.TransformCoordinatesToRef(out, Deform.rootMat, out);
    return out;
  }

  // 变形后的表面点（世界）。out 可为 null（返回内部 scratch）
  const _pOut = new V3();
  function point(t, th, rOff, time, out) {
    const f = sampleRest(t);
    const sl = surfaceLocal(t, th);
    const nl = normalLocal(t, th);
    const rv = sl.vert + rOff * nl.nv;
    const rl = sl.lat + rOff * nl.nl;
    // 静止世界位置（脊椎 + 帧偏移）
    const px = f.pos.x + f.nor.x * rv + f.bin.x * rl;
    const py = f.pos.y + f.nor.y * rv + f.bin.y * rl;
    const pz = f.pos.z + f.nor.z * rv + f.bin.z * rl;
    // 世界波偏移
    waveOffset(t, time, _wo);
    const wx = px + _wo.x, wy = py + _wo.y, wz = pz + _wo.z;
    // root 旋转 + 平移
    const e = Deform.rotE;
    const ox = e[0] * wx + e[3] * wy + e[6] * wz;
    const oy = e[1] * wx + e[4] * wy + e[7] * wz;
    const oz = e[2] * wx + e[5] * wy + e[8] * wz;
    const dest = out || _pOut;
    dest.set(ox + Deform.rootMat.m[12], oy + Deform.rootMat.m[13], oz + Deform.rootMat.m[14]);
    return dest;
  }

  // 变形后的表面帧（用于锚点/管件）：有限差分
  const _fr = { pos: new V3(), tan: new V3(), nor: new V3(), bin: new V3() };
  function frameAt(t, th, rOff, time) {
    const e = 0.004;
    point(U.clamp(t - e, 0, 1), th, rOff, time, _tmp);
    const p0 = _tmp.clone();
    point(U.clamp(t + e, 0, 1), th, rOff, time, _tmp);
    const p1 = _tmp.clone();
    _fr.tan.copyFrom(p1.subtract(p0)).normalize();
    point(t, U.clamp(th - e, -10, 10), rOff, time, _tmp);
    const q0 = _tmp.clone();
    point(t, U.clamp(th + e, -10, 10), rOff, time, _tmp);
    const q1 = _tmp.clone();
    _fr.bin.copyFrom(q1.subtract(q0)).normalize();
    _fr.nor.copyFrom(V3.Cross(_fr.bin, _fr.tan)).normalize();
    // 朝向校验：与静止法向点积为负则翻转
    const f = sampleRest(t);
    const sl = surfaceLocal(t, th), nl = normalLocal(t, th);
    const rx = f.nor.x * nl.nv + f.bin.x * nl.nl;
    const ry = f.nor.y * nl.nv + f.bin.y * nl.nl;
    const rz = f.nor.z * nl.nv + f.bin.z * nl.nl;
    if (_fr.nor.x * rx + _fr.nor.y * ry + _fr.nor.z * rz < 0) {
      _fr.nor.scaleInPlace(-1); _fr.bin.scaleInPlace(-1);
    }
    point(t, th, rOff, time, _fr.pos);
    return _fr;
  }

  Deform.point = point;
  Deform.frameAt = frameAt;
  Deform.spineDeformed = spineDeformed;
  Deform.sampleRest = sampleRest;
  Deform.surfaceLocal = surfaceLocal;
  Deform.normalLocal = normalLocal;
  Deform.spineFn = spineFn;
  Deform.restFrames = restFrames;
  Deform.profiles = { fWidth, fDorsal, fVentral, fPe };
  Deform.waveOffset = waveOffset; // 供 armor.js 尾鳍/蒸汽等跟随波动

  Deform.onUpdate = function (fn) { Deform.updaters.push(fn); return fn; };

  // 锚点注册：node 跟随 (t,θ,rOff)
  Deform.anchor = function (node, t, th, rOff) {
    const rec = { node, t, th, rOff: rOff || 0 };
    Deform.anchors.push(rec);
    return rec;
  };

  // 每帧推进
  Deform.tick = function (time) {
    Deform.time = time;
    const st = Deform.state;
    _wave.bobY = 0.30 * Math.sin(time * 0.55) + 0.12 * Math.sin(time * 0.93 + 1.7);
    _wave.yaw = 0.020 * Math.sin(time * 0.23 + 0.4);
    _wave.pitch = 0.028 * Math.sin(time * 0.31 + 2.1);
    _wave.roll = 0.035 * Math.sin(time * 0.40 + 0.8);
    const rot = M4.RotationYawPitchRoll(_wave.yaw, _wave.pitch, _wave.roll);
    const trans = M4.Translation(0, _wave.bobY, 0);
    rot.multiplyToRef(trans, Deform.rootMat);
    // 缓存旋转元素（行主序，不含平移）
    const m = rot.m;
    Deform.rotE[0] = m[0]; Deform.rotE[1] = m[1]; Deform.rotE[2] = m[2];
    Deform.rotE[3] = m[4]; Deform.rotE[4] = m[5]; Deform.rotE[5] = m[6];
    Deform.rotE[6] = m[8]; Deform.rotE[7] = m[9]; Deform.rotE[8] = m[10];
    for (let i = 0; i < Deform.updaters.length; i++) Deform.updaters[i](time);
    // 锚点
    for (let i = 0; i < Deform.anchors.length; i++) {
      const a = Deform.anchors[i];
      const fr = frameAt(a.t, a.th, a.rOff, time);
      a.node.position.copyFrom(fr.pos);
      _tmp.copyFrom(fr.tan);
      const z = V3.Cross(fr.tan, fr.nor).normalize(); // 右手基：tan×nor=bin（与 restFrames/frameAt 约定一致）
      a.node.rotationQuaternion = U.quatFromBasis(fr.tan, fr.nor, z);
    }
  };

  // ---------- 缠绕方向自检工具 ----------
  // Babylon LH：ComputeNormals 法向 = -(p1-p0)×(p2-p0)。
  // 若期望外法向 outward，需 (p1-p0)×(p2-p0) = -outward。
  // fixWinding(vd, outwardAt)：outwardAt(vtxIndex) 返回期望外法向 V3；检查前若干三角形，必要时整体反转缠绕。
  function fixWinding(vd, outwardAt) {
    const pos = vd.positions, ind = vd.indices;
    let bad = 0, checked = 0;
    const nTri = Math.min(ind.length / 3, 24);
    for (let k = 0; k < nTri; k++) {
      const i0 = ind[k * 3] * 3, i1 = ind[k * 3 + 1] * 3, i2 = ind[k * 3 + 2] * 3;
      const e1x = pos[i1] - pos[i0], e1y = pos[i1 + 1] - pos[i0 + 1], e1z = pos[i1 + 2] - pos[i0 + 2];
      const e2x = pos[i2] - pos[i0], e2y = pos[i2 + 1] - pos[i0 + 1], e2z = pos[i2 + 2] - pos[i0 + 2];
      // RH 叉积
      const cx = e1y * e2z - e1z * e2y, cy = e1z * e2x - e1x * e2z, cz = e1x * e2y - e1y * e2x;
      const o = outwardAt(ind[k * 3]);
      if (!o) continue;
      // 期望：RH 叉积 · outward < 0（因为 normal = -RH叉积 应朝外）
      if (cx * o.x + cy * o.y + cz * o.z > 0) bad++;
      checked++;
    }
    if (bad > checked * 0.5) {
      for (let k = 0; k < ind.length; k += 3) {
        const tmp = ind[k + 1]; ind[k + 1] = ind[k + 2]; ind[k + 2] = tmp;
      }
      return true;
    }
    return false;
  }
  Deform.fixWinding = fixWinding;

  // ---------- 船体网格 ----------
  const NR = 84, NA = 48; // 环数 × 周向段数
  const hullVD = new BABYLON.VertexData(); // 真实 VertexData：G.mesh 内部调用 vd.applyToMesh，普通对象会崩
  const hullRows = []; // 每环预计算 {t, 行参数}
  const hullCols = []; // 每列预计算 {th, c, s, cs, sn}
  (function precompute() {
    for (let j = 0; j < NA; j++) {
      const th = j / NA * U.TAU;
      const c = Math.cos(th), s = Math.sin(th);
      const e = 0.92;
      hullCols.push({
        th, c, s,
        cs: (c >= 0 ? 1 : -1) * Math.pow(Math.abs(c), e),
        sn: (s >= 0 ? 1 : -1) * Math.pow(Math.abs(s), e),
        q: 2 - e
      });
    }
    for (let i = 0; i < NR; i++) hullRows.push({ t: i / (NR - 1) });
  })();

  // 顶点色：背深腹浅 + 斑驳 + 锈迹
  function hullColorAt(t, th, arr, o) {
    const c = Math.cos(th);
    const n1 = U.fbm2(t * 9 + 3.1, th * 2.2 + 7.7, 4);
    const n2 = U.fbm2(t * 23 + 11, th * 6 + 2, 3);
    // 基色
    let r, g, b;
    const belly = U.smoothstep(0.25, -0.35, c); // c=1 背→0, c=-1 腹→1
    // 背：深海蓝钢 #22405e；腹：灰蓝 #5a6c80
    r = U.lerp(0.133, 0.353, belly);
    g = U.lerp(0.251, 0.424, belly);
    b = U.lerp(0.369, 0.502, belly);
    // 斑驳
    const mot = 0.86 + n1 * 0.28;
    r *= mot; g *= mot; b *= mot;
    // 细颗粒
    const gr = 0.94 + n2 * 0.12;
    r *= gr; g *= gr; b *= gr;
    // 锈迹斑（中后段随机）
    const rust = U.smoothstep(0.68, 0.85, U.fbm2(t * 6 + 40, th * 1.6 + 60, 4)) * U.smoothstep(0.75, 0.35, t) * 0.55;
    r = U.lerp(r, 0.42, rust); g = U.lerp(g, 0.26, rust); b = U.lerp(b, 0.16, rust);
    arr[o] = U.clamp01(r); arr[o + 1] = U.clamp01(g); arr[o + 2] = U.clamp01(b); arr[o + 3] = 1;
  }

  function buildHull(scene) {
    const vCount = NR * NA + 2; // +2 端盖中心
    const positions = new Float32Array(vCount * 3);
    const normals = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const colors = new Float32Array(vCount * 4);
    const indices = [];

    for (let i = 0; i < NR; i++) {
      const t = hullRows[i].t;
      for (let j = 0; j < NA; j++) {
        const v = i * NA + j;
        const col = hullCols[j];
        const sl = surfaceLocal(t, col.th);
        const nl = normalLocal(t, col.th);
        const rv = sl.vert, rl = sl.lat;
        const f = sampleRest(t);
        positions[v * 3] = f.pos.x + f.nor.x * rv + f.bin.x * rl;
        positions[v * 3 + 1] = f.pos.y + f.nor.y * rv + f.bin.y * rl;
        positions[v * 3 + 2] = f.pos.z + f.nor.z * rv + f.bin.z * rl;
        uvs[v * 2] = t * 7;
        uvs[v * 2 + 1] = j / NA * 3;
        hullColorAt(t, col.th, colors, v * 4);
      }
    }
    // 端盖中心
    const cFront = NR * NA, cRear = NR * NA + 1;
    for (const cc of [cFront, cRear]) {
      const p = spineFn(cc === cFront ? 0 : 1);
      positions[cc * 3] = p[0]; positions[cc * 3 + 1] = p[1]; positions[cc * 3 + 2] = p[2];
      uvs[cc * 2] = 0.5; uvs[cc * 2 + 1] = 0.5;
      colors[cc * 4] = 0.2; colors[cc * 4 + 1] = 0.3; colors[cc * 4 + 2] = 0.4; colors[cc * 4 + 3] = 1;
    }
    // 环带
    for (let i = 0; i < NR - 1; i++) {
      for (let j = 0; j < NA; j++) {
        const j1 = (j + 1) % NA;
        const a = i * NA + j, b = (i + 1) * NA + j, c = (i + 1) * NA + j1, d = i * NA + j1;
        indices.push(a, b, c);
        indices.push(a, c, d);
      }
    }
    // 前盖（吻端，outward=+X=-tan）：(C0, Vj, Vj1)
    for (let j = 0; j < NA; j++) {
      const j1 = (j + 1) % NA;
      indices.push(cFront, j, j1);
    }
    // 后盖（尾端，outward=tan）：(C1, Vj1, Vj) —— 顶点取 NR-1 行（t=1）环。
    // 旧版误取第 0 行（吻端环）顶点：扇形不共面、横贯整个鲸体，形成穿体内的
    // 巨型内部三角形（视觉「切块」伪影），且 16/96 绕序错误低于 fixWinding
    // 50% 翻转阈值而不被纠正。
    const rearBase = (NR - 1) * NA;
    for (let j = 0; j < NA; j++) {
      const j1 = (j + 1) % NA;
      indices.push(cRear, rearBase + j1, rearBase + j);
    }

    // 缠绕自检（用前 24 个三角形）
    const outwardAt = (vi) => {
      if (vi < NR * NA) {
        const i = Math.floor(vi / NA), j = vi % NA;
        const t = hullRows[i].t, th = hullCols[j].th;
        const nl = normalLocal(t, th);
        const f = sampleRest(t);
        return new V3(f.nor.x * nl.nv + f.bin.x * nl.nl, f.nor.y * nl.nv + f.bin.y * nl.nl, f.nor.z * nl.nv + f.bin.z * nl.nl);
      }
      // 端盖：前盖 +X，后盖 -X
      return vi === cFront ? new V3(1, 0, 0) : new V3(-1, 0, 0);
    };
    const flipped = fixWinding({ positions, indices }, outwardAt);

    BABYLON.VertexData.ComputeNormals(positions, indices, normals);
    hullVD.positions = positions; hullVD.normals = normals; hullVD.uvs = uvs; hullVD.colors = colors; hullVD.indices = indices;

    const mesh = G.mesh("hull", hullVD, scene, null, true); // updatable：onUpdate 每帧写回 positions/normals
    mesh.material = MW.Mat.mats.hull;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.useVertexColors = true;

    // 预计算每顶点 (t, θ) 供每帧更新
    const vt = new Float32Array(NR * NA), vth = new Float32Array(NR * NA);
    for (let i = 0; i < NR; i++) for (let j = 0; j < NA; j++) {
      vt[i * NA + j] = hullRows[i].t;
      vth[i * NA + j] = hullCols[j].th;
    }
    const _wv = new V3();

    Deform.onUpdate(function (time) {
      const pos = hullVD.positions;
      const e = Deform.rotE;
      const rm = Deform.rootMat;
      const tx = rm.m[12], ty = rm.m[13], tz = rm.m[14];
      for (let v = 0; v < NR * NA; v++) {
        const t = vt[v], th = vth[v];
        const f = sampleRest(t);
        const sl = surfaceLocal(t, th);
        const nl = normalLocal(t, th);
        const rv = sl.vert, rl = sl.lat;
        waveOffset(t, time, _wo);
        const wx = f.pos.x + f.nor.x * rv + f.bin.x * rl + _wo.x;
        const wy = f.pos.y + f.nor.y * rv + f.bin.y * rl + _wo.y;
        const wz = f.pos.z + f.nor.z * rv + f.bin.z * rl + _wo.z;
        pos[v * 3] = e[0] * wx + e[3] * wy + e[6] * wz + tx;
        pos[v * 3 + 1] = e[1] * wx + e[4] * wy + e[7] * wz + ty;
        pos[v * 3 + 2] = e[2] * wx + e[5] * wy + e[8] * wz + tz;
      }
      // 端盖中心
      spineDeformed(0, time, _wv);
      pos[cFront * 3] = _wv.x; pos[cFront * 3 + 1] = _wv.y; pos[cFront * 3 + 2] = _wv.z;
      spineDeformed(1, time, _wv);
      pos[cRear * 3] = _wv.x; pos[cRear * 3 + 1] = _wv.y; pos[cRear * 3 + 2] = _wv.z;
      mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
      BABYLON.VertexData.ComputeNormals(pos, indices, hullVD.normals);
      mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, hullVD.normals);
    });

    return { mesh, vd: hullVD, flipped };
  }

  /* 世界空间表面点（含每帧形变 + 根变换），供装甲板等外部系统跟随壳体。
     直接复用船体同一套 point() 公式；out 可为普通 {x,y,z} 对象或 null。 */
  const _wpo3 = new V3();
  function worldPoint(t, th, rOff, time, out) {
    const v = point(t, th, rOff, time, _wpo3);
    if (out) { out.x = v.x; out.y = v.y; out.z = v.z; return out; }
    return v;
  }

  MW.Body = {
    build: function (scene) {
      const hull = buildHull(scene);
      return { hull };
    },
    Deform,
    spineFn,
    restFrames,
    profiles: { fWidth, fDorsal, fVentral, fPe },
    surfaceLocal,
    normalLocal,
    waveOffset,
    fixWinding,
    worldPoint
  };
})();
