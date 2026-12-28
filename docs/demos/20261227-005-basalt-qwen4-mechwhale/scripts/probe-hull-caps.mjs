// probe-hull-caps.mjs — 临时探针（修复后验证）：对 T4 端盖扇形三角形做双 outward 裁决。
// 复现 T4 的顶点/索引布局（修复后：后盖取 NR-1 行环），对 96 个端盖三角形分别用：
//   (a) 测试/运行时假设：前盖 +X、后盖 −X（verify-winding.mjs T4 outwardAt；body.js outwardAt 同约定）
//   (b) 真实几何：前盖 −tan(0)、后盖 +tan(1)（环平面法向、背离鲸体；环由 nor/bin 张成，
//       T6 已证 bin=tan×nor 正交归一 → 环平面法向 = tan）
// 同时输出轮廓 2D 叉积符号分布（rv_j*rl_j1 − rl_j*rv_j1）：星形则全号一致、扇形 mc 方向统一。
// 历史裁决（旧布局，后盖误取第 0 行顶点）：后盖 ±X 判错=16、真实 outward 判错=22，
// 轮廓星形 48/48 → 判错源于横贯鲸体的不共面巨型三角形，而非扇形绕序错误；
// 修复为取 NR-1 行环后，两种 outward 均应判错=0。
import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import vm from 'node:vm';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
require(resolve(ROOT, 'vendor', 'babylon.js'));
const BABYLON = globalThis.BABYLON;

const MW = {};
const sandbox = {
  BABYLON, MW, console,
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
const Body = MW.Body;

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const norm = (a) => { const l = Math.hypot(a[0], a[1], a[2]); return [a[0] / l, a[1] / l, a[2] / l]; };
const neg = (a) => [-a[0], -a[1], -a[2]];
const arr3 = (p, i) => [p[i * 3], p[i * 3 + 1], p[i * 3 + 2]];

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

// ---- 轮廓 2D 叉积符号分布（星形判定）----
for (const [label, t] of [['t=0（前环）', 0], ['t=1（后环）', 1]]) {
  const pts = [];
  for (let j = 0; j < NA; j++) {
    const sl = Body.surfaceLocal(t, j / NA * U.TAU);
    pts.push([sl.vert, sl.lat]);
  }
  let negCount = 0, posCount = 0, zeroCount = 0;
  const negJs = [];
  for (let j = 0; j < NA; j++) {
    const j1 = (j + 1) % NA;
    const s2 = pts[j][0] * pts[j1][1] - pts[j][1] * pts[j1][0];
    if (s2 < -1e-12) { negCount++; negJs.push(j); } else if (s2 > 1e-12) posCount++; else zeroCount++;
  }
  console.log(`轮廓 ${label}: 2D叉积 正=${posCount} 负=${negCount} 零=${zeroCount}` + (negJs.length ? ` 负号 j=[${negJs.join(',')}]` : ''));
}

// ---- 端盖三角形双裁决 ----
const tan0 = norm([fFront.tan.x, fFront.tan.y, fFront.tan.z]);
const tan1 = norm([fRear.tan.x, fRear.tan.y, fRear.tan.z]);
console.log('tan(0)=' + tan0.map(v => v.toFixed(4)).join(',') + '  tan(0)·X=' + tan0[0].toFixed(4));
console.log('tan(1)=' + tan1.map(v => v.toFixed(4)).join(',') + '  tan(1)·X=' + tan1[0].toFixed(4));

const cF = arr3(positions, cFront), cR = arr3(positions, cRear);
const rearBase = (NR - 1) * NA; // 后盖顶点基行（t=1 环）——修复后布局
let frontBadX = 0, frontBadTrue = 0, rearBadX = 0, rearBadTrue = 0;
const frontBadJs = [], rearBadJs = [];
for (let j = 0; j < NA; j++) {
  const j1 = (j + 1) % NA;
  // 前盖 (cFront, j, j1)
  const mf = cross(sub(arr3(positions, j), cF), sub(arr3(positions, j1), cF));
  const dfX = dot(mf, [1, 0, 0]);          // 测试假设 outward=+X
  const dfT = dot(mf, neg(tan0));          // 真实 outward=−tan(0)（背离鲸体）
  if (dfX >= 0) { frontBadX++; frontBadJs.push(j); }
  if (dfT >= 0) frontBadTrue++;
  // 后盖 (cRear, rearBase+j1, rearBase+j) —— 修复后布局：取 NR-1 行（t=1）环
  const mr = cross(sub(arr3(positions, rearBase + j1), cR), sub(arr3(positions, rearBase + j), cR));
  const drX = dot(mr, [-1, 0, 0]);         // 测试假设 outward=−X
  const drT = dot(mr, tan1);               // 真实 outward=+tan(1)
  if (drX >= 0) { rearBadX++; rearBadJs.push(j); }
  if (drT >= 0) rearBadTrue++;
}
console.log(`前盖 48: ±X 假设判错=${frontBadX}${frontBadJs.length ? ' j=[' + frontBadJs.join(',') + ']' : ''}  真实outward(−tan0)判错=${frontBadTrue}`);
console.log(`后盖 48: ±X 假设判错=${rearBadX}${rearBadJs.length ? ' j=[' + rearBadJs.join(',') + ']' : ''}  真实outward(+tan1)判错=${rearBadTrue}`);
console.log(`合计 capBad: ±X 假设=${frontBadX + rearBadX}（修复后期望 0）  真实 outward=${frontBadTrue + rearBadTrue}（修复后期望 0）`);
