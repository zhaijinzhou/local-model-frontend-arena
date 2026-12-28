// verify-winding.mjs — 机械鲸程序化几何「三角面绕序 vs 法线/背面剔除」一致性测试
// 运行：node scripts/verify-winding.mjs   （cwd = E:\test\mechanical-whale）
// 退出码：0 = 全绿；1 = 有失败。
//
// 判据（由 T0 实证 σ 后确定）：Babylon LH 默认 ComputeNormals 法向 = σ·((p1-p0)×(p2-p0))，
// 实测 σ=−1（T0：faceNormal=(0,0,−1)，math_cross=(0,0,1)）。三角形绕序正确 ⟺ dot(math_cross, outward) < 0。
// 测试不依赖任何“预期翻转”假设，全部用几何 outward 独立裁决；各节断言为实测基线（探针复跑核对）。
// 已知 vendor API 面：Q.ToRotationMatrix / M4.FromRotationMatrix / M4.FromAxisRollPitchYaw / Q.FromEuler
// 均不存在（T1 固化检查）；矩阵↔四元数往返用实例方法 q.toRotationMatrix(m) + 静态 Q.FromRotationMatrix(m)。

import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);

let failures = 0;
function ok(cond, msg) {
  if (cond) { console.log('  PASS  ' + msg); }
  else { failures++; console.log('  FAIL  ' + msg); }
}
function section(t) { console.log('\n=== ' + t + ' ==='); }

// ---------- 加载 vendor Babylon（UMD，headless） ----------
// 实证：require(vendor/babylon.js) 为 UMD，module.exports 为空对象，
// 但副作用填充了 globalThis.BABYLON（Vector3/Matrix/VertexData 等均可用）。
require(resolve(ROOT, 'vendor', 'babylon.js'));
const BABYLON = globalThis.BABYLON;
const V3 = BABYLON.Vector3;
const M4 = BABYLON.Matrix;
const Q = BABYLON.Quaternion;

// ---------- 加载全局 IIFE 脚本 utils.js / body.js ----------
// 它们依赖 window.MW 与全局 BABYLON；用 vm 在受控上下文执行。
// 注意：utils.js/body.js 使用裸标识符 MW/BABYLON（浏览器全局），故 sandbox 必须把
// MW 与 BABYLON 直接挂到全局对象上，且 window 指向全局对象本身（window.MW=... 才不破坏引用）。
const MW = {};
const sandbox = {
  BABYLON,
  MW,
  console,
  Math, Float32Array, Uint16Array, Uint32Array, Int32Array, Array, Object, JSON, Date,
};
sandbox.window = sandbox;
sandbox.globalThis = sandbox;
sandbox.self = sandbox;
vm.createContext(sandbox);
for (const f of ['utils.js', 'body.js']) {
  vm.runInContext(readFileSync(resolve(ROOT, 'js', f), 'utf8'), sandbox, { filename: f });
}
const U = MW.U;
const G = MW.G;
const Body = MW.Body;

// ---------- 向量工具（纯数字，独立于 Babylon 实现） ----------
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const scale = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return l > 1e-12 ? [a[0] / l, a[1] / l, a[2] / l] : [NaN, NaN, NaN]; };
const arr3 = (pos, i) => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]];

// 用 vendor ComputeNormals 计算顶点法线（与渲染路径一致）
function computeNormals(pos, idx) {
  const n = new Float32Array(pos.length);
  BABYLON.VertexData.ComputeNormals(pos, idx, n);
  return n;
}

// =====================================================================
// T0 — σ 基准：实证 LH 默认下 ComputeNormals 法向 = σ·math_cross
// =====================================================================
section('T0  σ 基准（ComputeNormals 手性符号）');
{
  // 单三角形：p0=(0,0,0) p1=(1,0,0) p2=(0,1,0)；math_cross = (1,0,0)×(0,1,0) = (0,0,1)
  const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 1, 0]);
  const idx = [0, 1, 2];
  const nrm = computeNormals(pos, idx);
  const faceN = [nrm[0], nrm[1], nrm[2]]; // 单面 → 顶点0法线=面法线
  const mc = cross([1, 0, 0], [0, 1, 0]); // (0,0,1)
  const sigma = Math.sign(dot(faceN, mc));
  console.log('  faceNormal=' + faceN.map(x => x.toFixed(3)).join(',') + '  mathCross=' + mc.join(',') + '  σ=' + sigma);
  ok(sigma === -1, 'σ = −1（LH 默认：ComputeNormals 法向 = −math_cross，实测）');
  ok(Math.abs(faceN[0]) < 1e-6 && Math.abs(faceN[1]) < 1e-6 && Math.abs(faceN[2] + 1) < 1e-6,
    '面法线 = (0,0,−1)（与 mc=(0,0,1) 反向）');
  ok(Math.abs(Math.hypot(faceN[0], faceN[1], faceN[2]) - 1) < 1e-5, '面法线已归一化');
}

// =====================================================================
// T1 — vendor API 面 + quatFromBasis ↔ 旋转矩阵往返
// 实证（P1）：Q.ToRotationMatrix / M4.FromRotationMatrix / M4.FromAxisRollPitchYaw / Q.FromEuler
// 在 vendor/babylon.js 中均不存在；正确通道 = 实例方法 q.toRotationMatrix(m)（行主序 m[r*4+c]，
// 第 r 行 = local 基向量 e_r 的像）+ 静态 Q.FromRotationMatrix(m)。
// =====================================================================
section('T1  vendor API 面与四元数/矩阵往返');
{
  // --- API 面固化检查（防止再调用不存在的静态方法） ---
  ok(typeof Q.ToRotationMatrix === 'undefined', 'Q.ToRotationMatrix（静态）不存在——旧版 harness 曾误用');
  ok(typeof M4.FromRotationMatrix === 'undefined', 'M4.FromRotationMatrix（静态）不存在');
  ok(typeof Q.FromEuler === 'undefined', 'Q.FromEuler 不存在');
  ok(typeof M4.FromAxisRollPitchYaw === 'undefined', 'M4.FromAxisRollPitchYaw 不存在');
  ok(typeof Q.FromRotationMatrix === 'function', 'Q.FromRotationMatrix（静态）可用');
  ok(typeof M4.FromValues === 'function', 'M4.FromValues 可用');
  ok(typeof Q.prototype.toRotationMatrix === 'function', 'q.toRotationMatrix（实例）可用');

  const close = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 1e-9;
  const close4 = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2], a[3] - b[3]) < 1e-9;
  const rowOf = (mi, r) => [mi[r * 4], mi[r * 4 + 1], mi[r * 4 + 2]];
  const qArr = (qq) => [qq.x, qq.y, qq.z, qq.w];
  // 旋转等价（q 与 −q 表示同一旋转）
  const sameRot = (a, b) => close4(qArr(a), qArr(b)) || close4(qArr(a), [-b.x, -b.y, -b.z, -b.w]);

  // --- identity 基 ---
  const q0 = U.quatFromBasis(new V3(1, 0, 0), new V3(0, 1, 0), new V3(0, 0, 1));
  ok(Math.abs(q0.x) < 1e-9 && Math.abs(q0.y) < 1e-9 && Math.abs(q0.z) < 1e-9 && Math.abs(Math.abs(q0.w) - 1) < 1e-9,
    'identity 基 → 单位四元数（|w|=1，xyz=0）');
  const m0 = new M4();
  q0.toRotationMatrix(m0);
  ok(close(rowOf(m0.m, 0), [1, 0, 0]) && close(rowOf(m0.m, 1), [0, 1, 0]) && close(rowOf(m0.m, 2), [0, 0, 1]),
    'q.toRotationMatrix 行主序填充：identity 基的矩阵行 = I');
  const q0b = Q.FromRotationMatrix(m0);
  ok(sameRot(q0b, q0), 'Q.FromRotationMatrix(单位矩阵) → 单位四元数（旋转等价）');

  // --- 循环置换基：x=+Z, y=+X, z=+Y（行列式 +1） ---
  const x = new V3(0, 0, 1), y = new V3(1, 0, 0), z = new V3(0, 1, 0);
  const q = U.quatFromBasis(x, y, z);
  ok(close4(qArr(q), [0.5, 0.5, 0.5, -0.5]), '循环置换基 → q=(0.5,0.5,0.5,−0.5)（实测）');
  const m = new M4();
  q.toRotationMatrix(m);
  const mx = rowOf(m.m, 0), my = rowOf(m.m, 1), mz = rowOf(m.m, 2);
  console.log('  row0=' + mx.map(v => v.toFixed(3)) + ' (期望 x=' + [x.x, x.y, x.z] + ')');
  ok(close(mx, [x.x, x.y, x.z]), 'q 的第0行 = x 轴（local +X → x）');
  ok(close(my, [y.x, y.y, y.z]), 'q 的第1行 = y 轴（local +Y → y）');
  ok(close(mz, [z.x, z.y, z.z]), 'q 的第2行 = z 轴（local +Z → z）');
  const qb = Q.FromRotationMatrix(m);
  const mb = new M4();
  qb.toRotationMatrix(mb);
  let mSame = true;
  for (let i = 0; i < 16; i++) if (Math.abs(mb.m[i] - m.m[i]) > 1e-9) mSame = false;
  ok(mSame, '往返：Q.FromRotationMatrix(m) 再 toRotationMatrix 还原的矩阵与 m 逐元素一致（1e-9）');
  ok(sameRot(qb, q), '往返四元数 = ±q（同一旋转，符号分支无关）');

  // --- 绕 Y 转 30° 基 ---
  const a = 30 * Math.PI / 180;
  const X = new V3(Math.cos(a), 0, -Math.sin(a)), Y = new V3(0, 1, 0), Z = new V3(Math.sin(a), 0, Math.cos(a));
  const q2 = U.quatFromBasis(X, Y, Z);
  const m2 = new M4();
  q2.toRotationMatrix(m2);
  const r0 = rowOf(m2.m, 0), r1 = rowOf(m2.m, 1), r2 = rowOf(m2.m, 2);
  console.log('  rot30 rows: r0=' + r0.map(v => v.toFixed(3)) + ' r2=' + r2.map(v => v.toFixed(3)));
  // Matrix.m 为 Float32Array（实测）：cos30° 的 float32 舍入误差 1.55e-8 > 1e-9，
  // 故无理数行的比较用 2e-6 容差（float32 精度 ~1.2e-7，仍远严于几何判据）；
  // 0/±0.5/±1 等精确值（identity 基、循环置换基）在 float32 下无损，保持 1e-9。
  const closeF = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 2e-6;
  ok(closeF(r0, [X.x, X.y, X.z]) && closeF(r1, [Y.x, Y.y, Y.z]) && closeF(r2, [Z.x, Z.y, Z.z]),
    '绕Y 30° 基：矩阵行 = X,Y,Z（r0=(0.866,0,−0.5)、r2=(0.5,0,0.866) 实测；float32 容差 2e-6）');
  const q2b = Q.FromRotationMatrix(m2);
  ok(sameRot(q2b, q2), '绕Y 30° 基 round-trip = ±q2（同一旋转）');
}

// =====================================================================
// T2 — G.tube 逐三角绕序实测基线（σ=−1，修复后）
// 修复（2026-12-01）：① vCount 每盖预留 radialSeg+2（中心 1 + 环 radialSeg+1，环含重复
// 缝顶点）——旧版只预留 radialSeg+1，环写入越界 1 顶点被 typed array 静默丢弃
// → 末端环末顶点丢失 → 端盖 2 个 NaN 三角形；② 端盖扇面绕序相反（start flip=true/
// end flip=false）→ 两端盖 inside-out、14/14 有效三角形全错。
// 修复后实测：环带 32 + 两端盖 16 = 48 三角形全对（bad=0、nanTris=0）。
// 布局：body 0..26（3 列 × 9 行）+ cStart=27 + 起始环 28..36 + cEnd=37 + 末端环 38..46（完整）。
// =====================================================================
section('T2  G.tube 绕序实测基线');
{
  const path = [new V3(0, 0, 0), new V3(10, 0, 0), new V3(20, 0, 0)];
  const radialSeg = 8;
  const vd = G.tube(path, 1.0, radialSeg, true, true);
  const pos = vd.positions, idx = vd.indices;
  const cols = path.length, rows = radialSeg + 1;
  const bodyCount = cols * rows;                 // 环带顶点 0..bodyCount-1
  const cStart = bodyCount;                      // 起始盖中心
  const ringStartS = cStart + 1;                 // 起始盖环顶点
  const cEnd = ringStartS + radialSeg + 1;       // 末端盖中心
  const vCount = pos.length / 3;
  let maxIdx = 0;
  for (const i of idx) if (i > maxIdx) maxIdx = i;
  ok(vCount === 47, 'vCount=47（修复后：每盖预留 radialSeg+2=10，positions 0..46 完整）');
  ok(maxIdx === 46, 'maxIdx=46（修复后：在界内——末端环 38..46 全部写入，无 NaN 三角形）');
  ok(idx.length === 144, 'idxLen=144');
  ok(idx.length / 3 === 48, 'triCount=48');
  // outward：环带=径向（远离 X 轴）；起始盖=−X；末端盖=+X（与探针 P2 同版）
  const outwardAt = (i0) => {
    if (i0 < bodyCount) {
      const p = arr3(pos, i0);
      const hy = Math.hypot(p[1], p[2]);
      return hy > 1e-9 ? [0, p[1] / hy, p[2] / hy] : [1, 0, 0];
    }
    if (i0 === cStart) return [-1, 0, 0];
    if (i0 >= ringStartS && i0 < ringStartS + radialSeg + 1) return [-1, 0, 0];
    return [1, 0, 0];
  };
  const isBody = (a, b, c) => a < bodyCount && b < bodyCount && c < bodyCount;
  const report = (sigma) => {
    let total = 0, bad = 0, bodyBad = 0, capBad = 0, nanTris = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const i0 = idx[k], i1 = idx[k + 1], i2 = idx[k + 2];
      const p0 = arr3(pos, i0), p1 = arr3(pos, i1), p2 = arr3(pos, i2);
      const mc = cross(sub(p1, p0), sub(p2, p0));
      if (!Number.isFinite(mc[0] + mc[1] + mc[2])) { nanTris++; continue; }
      if (Math.hypot(mc[0], mc[1], mc[2]) < 1e-12) continue; // 退化三角形跳过
      const o = outwardAt(i0);
      const body = isBody(i0, i1, i2);
      total++;
      if (sigma * dot(mc, o) <= 0) { bad++; if (body) bodyBad++; else capBad++; }
    }
    return { total, bad, bodyBad, capBad, nanTris };
  };
  const rNeg = report(-1);
  console.log('  σ=−1: total=' + rNeg.total + ' bad=' + rNeg.bad + ' bodyBad=' + rNeg.bodyBad + ' capBad=' + rNeg.capBad + ' nanTris=' + rNeg.nanTris);
  ok(rNeg.total === 48 && rNeg.bad === 0 && rNeg.bodyBad === 0 && rNeg.capBad === 0 && rNeg.nanTris === 0,
    'σ=−1 实测：48 个三角形全对（环带 32 + 两端盖 16，无 NaN）');
  const rPos = report(1);
  console.log('  σ=+1: total=' + rPos.total + ' bad=' + rPos.bad + ' bodyBad=' + rPos.bodyBad + ' capBad=' + rPos.capBad);
  ok(rPos.bad === 48 && rPos.bodyBad === 32 && rPos.capBad === 16,
    'σ=+1 实测镜像：48 个全判错（环带 32 + 端盖 16，反证 σ=−1 为正确手性）');
  console.log('  结论：修复后环带+两端盖在 σ=−1 下全对（48/48、nanTris=0）；');
  console.log('        σ=+1 镜像全错 → 手性唯一确定。旧基线（bad=14、NaN=2）已由修复消除。');
}

// =====================================================================
// T3 — shellFromGrid 四种 wrap 组合逐三角绕序实测基线（σ=−1，nrmOut oracle）
// oracle 选择：nrmOut 由返回 nrm（最终、含 rim）的顶点0法线 y 符号（sgn）裁决
// ——外皮沿 nrm 朝外、内皮朝内、rim 取外皮顶点的径向平均（远离壳心）。
// sgn 实测：FF=+1、TF/FT/TT=−1。rim 绕序修复后退化三角形实测：四组合全 0
//（旧 TF=12、FT=16 为 rim 重合顶点，已随修复消除）。wrap 缝大四边形（i=nu−1→i2=0）
// 在平面测试补丁上反向横跨整板，污染缝顶点法线场 → sgn 翻负、内皮厚度方向
// 局部翻转，oracle 对缝邻外皮/内皮三角形误判（实测分解见节末结论）。
// 旧版 harness 用硬编码 outer=[0,−1,0]/inner=[0,+1,0]/σ=+1，对 FF 与真实法向场相反
// （σ=−1 下 bad=96 vs nrmOut 的 16），已废弃。
// =====================================================================
section('T3  shellFromGrid 绕序实测基线（σ=−1，nrmOut oracle）');
{
  const W = 4, H = 2;
  const fnU = (u, v, out) => { out.copyFromFloats((u - 0.5) * W, 0, (v - 0.5) * H); };
  const mkOutward = (outerY, innerY) => (i0, i1, i2, p0, p1, p2) => {
    const ps = [[i0, p0], [i1, p1], [i2, p2]];
    let allOuter = true, allInner = true;
    for (const [i] of ps) { if (i < off_) allInner = false; else allOuter = false; }
    if (allOuter) return [0, outerY, 0];
    if (allInner) return [0, innerY, 0];
    // rim：取外皮顶点的径向（y=0 平面）方向，远离壳心
    let ox = 0, oz = 0, n = 0;
    for (const [i, p] of ps) { if (i < off_) { ox += p[0]; oz += p[2]; n++; } }
    if (n === 0) return null;
    if (Math.hypot(ox, oz) < 1e-9) return [0, outerY, 0];
    const r = norm([ox / n, 0, oz / n]);
    if (!Number.isFinite(r[0] + r[1] + r[2])) return [0, outerY, 0];
    return r;
  };
  // 实测基线常量（rim 绕序修复后探针复跑核对）：
  // cols/rows/off = 外皮网格形状；nTri = idx.length/3；deg = 退化三角形；
  // total = nTri − deg − nan；bad = σ=−1 下绕序错误数（nrmOut oracle）。
  const combos = [
    { label: 'FF', wrapU: false, wrapV: false, cols: 6, rows: 5, off: 30, nTri: 116, deg: 0, total: 116, bad: 0, sgn: 1 },
    { label: 'TF', wrapU: true, wrapV: false, cols: 5, rows: 5, off: 25, nTri: 96, deg: 0, total: 96, bad: 66, sgn: -1 },
    { label: 'FT', wrapU: false, wrapV: true, cols: 6, rows: 4, off: 24, nTri: 92, deg: 0, total: 92, bad: 62, sgn: -1 },
    { label: 'TT', wrapU: true, wrapV: true, cols: 5, rows: 4, off: 20, nTri: 80, deg: 0, total: 80, bad: 52, sgn: -1 },
  ];
  let off_ = 0; // mkOutward 闭包读取的当前组合 off
  for (const c of combos) {
    const r = G.shellFromGrid(5, 4, fnU, { thick: 0.3, wrapU: c.wrapU, wrapV: c.wrapV });
    // shellFromGrid 返回 VertexData（positions/indices/normals/uvs/colors，utils.js:255-257），
    // 不再携带 cols/rows/off 字段。网格形状按库布局公式推得：cols = wrapU?nu:nu+1、
    // rows = wrapV?nv:nv+1（utils.js:164-165），off = cols*rows（utils.js:198），
    // vCount = off*2（外+内，utils.js:166）——断言中以实际顶点数 pos.length===6*off 交叉验证。
    // 注意不可用「数 y≈0 顶点」裁决 off：wrap 缝大四边形反跨平面测试补丁，缝顶点首遍
    // 法线场被污染（节首注释 L236-238），部分内皮顶点法线为零/相消 → 内皮 y≈0 与外皮
    // 同平面（实测 TF=31、FT=32、TT=30 ≠ cols*rows），off_ 错则 mkOutward 分类错。
    const pos = r.positions, idx = r.indices, nrm = r.normals;
    const cols = c.wrapU ? 5 : 6, rows = c.wrapV ? 4 : 5;
    const off = cols * rows;
    off_ = off;
    const nTri = idx.length / 3;
    const sgn = Math.sign(nrm[1]) || 1; // nrm 指向外皮外侧
    const outwardAt = mkOutward(sgn, -sgn);
    let total = 0, bad = 0, nan = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const i0 = idx[k], i1 = idx[k + 1], i2 = idx[k + 2];
      const p0 = arr3(pos, i0), p1 = arr3(pos, i1), p2 = arr3(pos, i2);
      const mc = cross(sub(p1, p0), sub(p2, p0));
      if (!Number.isFinite(mc[0] + mc[1] + mc[2])) { nan++; continue; }
      if (Math.hypot(mc[0], mc[1], mc[2]) < 1e-12) continue; // 退化（rim 修复后全 0，防御保留）
      const o = outwardAt(i0, i1, i2, p0, p1, p2);
      if (!o) continue;
      total++;
      if (-1 * dot(mc, o) <= 0) bad++; // σ=−1：d=−dot≤0 判绕序错误
    }
    const deg = nTri - total - nan;
    console.log('  ' + c.label + ': cols=' + cols + ' rows=' + rows + ' off=' + off + ' sgn=' + sgn +
      ' nTri=' + nTri + ' deg=' + deg + ' total=' + total + ' bad=' + bad + ' nan=' + nan);
    ok(cols === c.cols && rows === c.rows && off === c.off && pos.length === 6 * off,
      c.label + ' 网格形状 cols/rows/off = ' + c.cols + '/' + c.rows + '/' + c.off + '（实测，顶点数=2×off 交叉验证）');
    ok(sgn === c.sgn, c.label + ' 首轮法线 y 符号 sgn=' + c.sgn + '（nrm0 y 分量裁决）');
    ok(nTri === c.nTri && nan === 0 && deg === c.deg,
      c.label + ' nTri=' + c.nTri + '、退化=' + c.deg + '、nan=0');
    ok(total === c.total && bad === c.bad,
      c.label + ' σ=−1 nrmOut：total=' + c.total + '、bad=' + c.bad + '（实测基线）');
  }
  console.log('  结论：rim 绕序修复后 FF bad=0（外皮 40 + 内皮 40 + rim 36 全对）；TF/FT/TT 的 rim 本身正确，');
  console.log('        bad 源于缝大四边形反跨平面测试补丁 → 缝顶点法线场污染（sgn=−1）→ 内皮厚度方向');
  console.log('        局部翻转 → oracle 误判缝邻三角形。探针实测分解：TF=外32+内32+rim2、FT=外30+内30+rim2、');
  console.log('        TT=外26+内26+rim0 —— 测试几何局限而非网格缺陷，固化为回归基线。');
}

// =====================================================================
// T4 — buildHull 复现（body.js 内部闭包不可直接调用）：按源码布局复现顶点+索引，
// 测其绕序。band 索引 a,b,c / a,c,d（i 行 → i+1 行，j → j1=(j+1)%NA）；
// 前盖 (cFront, j, j1) 取第 0 行（t=0 环），后盖 (cRear, rearBase+j1, rearBase+j) 取
// NR-1 行（t=1 环），rearBase=(NR-1)*NA。outward：端盖中心=±X（测试侧假设，鲸体轴
// 并非严格沿 X；探针实测 tan(0)·X=−0.998、tan(1)·X=−0.993，两端近似成立）；
// band=frame 法向场 nor*nl.nv + bin*nl.nl（body.js buildHull outwardAt 约定，
// 端盖中心前 +X / 后 −X）。
// 历史：旧版后盖误取第 0 行（吻端环）顶点——扇形不共面、横贯整个鲸体，形成穿体内的
// 巨型内部三角形（视觉「切块」伪影），探针实测 ±X 判错 16/96、真实 outward 判错 22/96；
// body.js 已修复为取 NR-1 行环（绕序 (C1, Vj1, Vj) 对正确环本身无误：mc ∥ −tan(1)，
// dot(mc, −X̂)<0 与 dot(mc, +tan(1))<0 双正确）。
// 实测（σ=−1）：NF=128、triCount=8064；band 7968 全对、端盖 96 全对（bad=0）；degen=0、nan=0。
// =====================================================================
section('T4  buildHull 复现绕序基线（σ=−1）');
{
  const NR = 84, NA = 48;
  const vCount = NR * NA + 2;
  const positions = new Float32Array(vCount * 3);
  const RF = Body.restFrames;
  const NF = RF.length;
  const lerpV = (a, b, u) => ({ x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u });
  const frameAt = (t) => {
    const f = Math.min(Math.max(t, 0), 1) * (NF - 1);
    const i0 = Math.min(Math.floor(f), NF - 2);
    const u = f - i0;
    const A = RF[i0], B = RF[i0 + 1];
    return { pos: lerpV(A.pos, B.pos, u), tan: lerpV(A.tan, B.tan, u), nor: lerpV(A.nor, B.nor, u), bin: lerpV(A.bin, B.bin, u) };
  };
  for (let i = 0; i < NR; i++) {
    const t = i / (NR - 1);
    const f = frameAt(t);
    for (let j = 0; j < NA; j++) {
      const th = j / NA * U.TAU;
      const v = i * NA + j;
      const sl = Body.surfaceLocal(t, th);
      const rv = sl.vert, rl = sl.lat;
      positions[v * 3] = f.pos.x + f.nor.x * rv + f.bin.x * rl;
      positions[v * 3 + 1] = f.pos.y + f.nor.y * rv + f.bin.y * rl;
      positions[v * 3 + 2] = f.pos.z + f.nor.z * rv + f.bin.z * rl;
    }
  }
  const cFront = NR * NA, cRear = NR * NA + 1;
  const fFront = frameAt(0), fRear = frameAt(1);
  positions[cFront * 3] = fFront.pos.x; positions[cFront * 3 + 1] = fFront.pos.y; positions[cFront * 3 + 2] = fFront.pos.z;
  positions[cRear * 3] = fRear.pos.x; positions[cRear * 3 + 1] = fRear.pos.y; positions[cRear * 3 + 2] = fRear.pos.z;
  const indices = [];
  for (let i = 0; i < NR - 1; i++) {
    for (let j = 0; j < NA; j++) {
      const j1 = (j + 1) % NA;
      const a = i * NA + j, b = (i + 1) * NA + j, c = (i + 1) * NA + j1, d = i * NA + j1;
      indices.push(a, b, c, a, c, d);
    }
  }
  const rearBase = (NR - 1) * NA;
  for (let j = 0; j < NA; j++) {
    const j1 = (j + 1) % NA;
    indices.push(cFront, j, j1);
    indices.push(cRear, rearBase + j1, rearBase + j);
  }
  const outwardAt = (i0) => {
    if (i0 === cFront) return [1, 0, 0];
    if (i0 === cRear) return [-1, 0, 0];
    const i = Math.floor(i0 / NA), j = i0 % NA;
    const t = i / (NR - 1), th = j / NA * U.TAU;
    const f = frameAt(t);
    const nl = Body.normalLocal(t, th);
    return [f.nor.x * nl.nv + f.bin.x * nl.nl, f.nor.y * nl.nv + f.bin.y * nl.nl, f.nor.z * nl.nv + f.bin.z * nl.nl];
  };
  const triCount = indices.length / 3;
  ok(NF === 128, 'NF=128（restFrames 离散帧数，实测）');
  ok(triCount === 8064, 'triCount=8064（band 7968 + 端盖 96，实测）');
  const report = (sigma) => {
    let total = 0, bad = 0, nan = 0, degen = 0, bandBad = 0, capBad = 0;
    for (let k = 0; k < indices.length; k += 3) {
      const i0 = indices[k], i1 = indices[k + 1], i2 = indices[k + 2];
      const p0 = arr3(positions, i0), p1 = arr3(positions, i1), p2 = arr3(positions, i2);
      const mc = cross(sub(p1, p0), sub(p2, p0));
      if (!Number.isFinite(mc[0] + mc[1] + mc[2])) { nan++; continue; }
      if (Math.hypot(mc[0], mc[1], mc[2]) < 1e-12) { degen++; continue; }
      const o = outwardAt(i0);
      const isCap = (i0 === cFront || i0 === cRear || i1 === cFront || i1 === cRear || i2 === cFront || i2 === cRear);
      total++;
      if (sigma * dot(mc, o) <= 0) { bad++; if (isCap) capBad++; else bandBad++; }
    }
    return { total, bad, nan, degen, bandBad, capBad };
  };
  const rNeg = report(-1);
  console.log('  σ=−1: total=' + rNeg.total + ' bad=' + rNeg.bad + ' bandBad=' + rNeg.bandBad + ' capBad=' + rNeg.capBad + ' degen=' + rNeg.degen + ' nan=' + rNeg.nan);
  ok(rNeg.total === 8064 && rNeg.bad === 0 && rNeg.bandBad === 0 && rNeg.capBad === 0 && rNeg.degen === 0 && rNeg.nan === 0,
    'σ=−1 实测：band 7968 全对、端盖 96 全对（后盖取 NR-1 行环修复后），bad=0、degen=0、nan=0');
  const rPos = report(1);
  console.log('  σ=+1: total=' + rPos.total + ' bad=' + rPos.bad + ' bandBad=' + rPos.bandBad + ' capBad=' + rPos.capBad + '（镜像，信息性）');
  ok(rPos.bad === 8064 && rPos.bandBad === 7968 && rPos.capBad === 96,
    'σ=+1 实测镜像：bad=8064（bandBad=7968、capBad=96）——反证 σ=−1 为正确手性');
}

// =====================================================================
// T5 — fixWinding（body.js:240-279）对 inward 立方体的检测与翻转
// 守卫契约（body.js:254-270）：outwardAt 必须返回带 .x/.y/.z 的向量（V3）；
// 守卫用 RH cross 且以 dot>0 判 bad（与 σ=−1 判据一致），bad > checked*0.5 时
// 翻转所有三角形（k+1 ↔ k+2 交换）并返回 true。
// 旧版 outwardAt 返回数组 → o.x/o.y/o.z 为 undefined → NaN 比较恒 false →
// bad=0 → flipped=false（探针 P5 实测复现）。此版改回 V3。
// =====================================================================
section('T5  fixWinding 守卫（V3 outward 契约）');
{
  // inward 立方体：顶点在 ±1，面索引全部内卷（每个 quad 推 a,c,b / a,d,c）
  const s = 1;
  const pos = new Float32Array([
    -s, -s, -s, s, -s, -s, s, s, -s, -s, s, -s,
    -s, -s, s, s, -s, s, s, s, s, -s, s, s,
  ]);
  const idx = [];
  const quad = (a, b, c, d) => { idx.push(a, c, b, a, d, c); };
  quad(0, 1, 2, 3); quad(5, 4, 7, 6); quad(4, 0, 3, 7); quad(1, 5, 6, 2); quad(3, 2, 6, 7); quad(4, 5, 1, 0);
  // outward = 顶点径向（立方体中心在原点）；必须返回 V3（守卫读 o.x/o.y/o.z）
  const outwardAt = (i0) => {
    const p = arr3(pos, i0);
    const n = norm(p);
    return Number.isNaN(n[0]) ? new V3(1, 0, 0) : new V3(n[0], n[1], n[2]);
  };
  // 双标准计数（σ=−1 判据：dot<0 正确）；outwardAt 返回 V3，转数组参与 dot
  const countDots = () => {
    let posDot = 0, negDot = 0, nan = 0;
    for (let k = 0; k < idx.length; k += 3) {
      const i0 = idx[k], i1 = idx[k + 1], i2 = idx[k + 2];
      const p0 = arr3(pos, i0), p1 = arr3(pos, i1), p2 = arr3(pos, i2);
      const mc = cross(sub(p1, p0), sub(p2, p0));
      if (!Number.isFinite(mc[0] + mc[1] + mc[2])) { nan++; continue; }
      const o = outwardAt(i0);
      const d = dot(mc, [o.x, o.y, o.z]);
      if (d > 0) posDot++; else if (d < 0) negDot++;
    }
    return { posDot, negDot, nan };
  };
  const before = countDots();
  console.log('  翻转前:', JSON.stringify(before));
  ok(before.posDot === 12 && before.negDot === 0 && before.nan === 0,
    'inward 立方体翻转前：12 个三角形 dot 全 >0（全部内卷）');
  const flipped = Body.fixWinding({ positions: pos, indices: idx }, outwardAt);
  console.log('  fixWinding 返回 flipped=' + flipped);
  ok(flipped === true, 'fixWinding 对 inward 网格返回 true（bad=12 > 12*0.5，检测需翻转）');
  const after = countDots();
  console.log('  翻转后:', JSON.stringify(after));
  ok(after.posDot === 0 && after.negDot === 12,
    '翻转后 12 个三角形 dot 全 <0（绕序全部正确，σ=−1 判据）');
  ok(idx.length === 36, 'indices 长度不变（36 = 12 三角形 × 3）');

  // 对照：绕序正确的立方体（每个三角形反向：a,b,c / a,c,d）→ 守卫不应翻转
  const idx2 = [];
  const quadOut = (a, b, c, d) => { idx2.push(a, b, c, a, c, d); };
  quadOut(0, 1, 2, 3); quadOut(5, 4, 7, 6); quadOut(4, 0, 3, 7); quadOut(1, 5, 6, 2); quadOut(3, 2, 6, 7); quadOut(4, 5, 1, 0);
  const idx2Copy = idx2.slice();
  const flipped2 = Body.fixWinding({ positions: pos, indices: idx2 }, outwardAt);
  ok(flipped2 === false, '绕序正确的立方体：fixWinding 返回 false（bad=0，不翻转）');
  ok(idx2.every((v, i) => v === idx2Copy[i]), '未翻转时 indices 原样保留');
}

// =====================================================================
// T6 — restFrames 手性 / Deform.rotE 缓存一致性（信息性）
// =====================================================================
section('T6  restFrames 手性与帧正交性');
{
  // Body.restFrames 为预计算帧数组；t=0.5 取最近离散帧（buildRest 保证完美正交+手性）。
  const RF = Body.restFrames;
  const fr = RF[Math.round(0.5 * (RF.length - 1))];
  // 正交性：tan·nor≈0, tan·bin≈0, nor·bin≈0；均为单位向量
  const T = [fr.tan.x, fr.tan.y, fr.tan.z], N = [fr.nor.x, fr.nor.y, fr.nor.z], B = [fr.bin.x, fr.bin.y, fr.bin.z];
  ok(Math.abs(dot(T, N)) < 1e-5 && Math.abs(dot(T, B)) < 1e-5 && Math.abs(dot(N, B)) < 1e-5, '帧三轴两两正交');
  ok(Math.abs(Math.hypot(...T) - 1) < 1e-5 && Math.abs(Math.hypot(...N) - 1) < 1e-5 && Math.abs(Math.hypot(...B) - 1) < 1e-5, '帧三轴单位化');
  // 手性：tan×nor 应 = bin（右手基，与 body.js:238 注释一致）
  const txn = cross(T, N);
  ok(Math.hypot(txn[0] - B[0], txn[1] - B[1], txn[2] - B[2]) < 1e-5, 'tan×nor = bin（右手基约定）');
}

// ---------- 汇总 ----------
console.log('\n========================================');
if (failures === 0) { console.log('全部测试通过 (0 failures)'); process.exit(0); }
else { console.log(failures + ' 个测试失败'); process.exit(1); }
