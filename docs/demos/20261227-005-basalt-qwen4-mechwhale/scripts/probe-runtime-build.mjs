/**
 * 运行时实测探针（临时）：
 * vm 沙箱加载 vendor + js/utils.js + js/body.js，NullEngine + Scene 真实执行
 * MW.Body.build(scene)，实测：
 *   1) buildHull 内 fixWinding 的返回值 flipped（修复后应恒为 false）；
 *   2) 真实 hullVD 的顶点/索引规模与端盖行结构（旧 bug 签名：后盖三角形混入第 0 行顶点）；
 *   3) σ=−1 全量绕序报告（band 真实法向场 + 端盖 ±X，与 T4 判据一致）。
 */
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import vm from 'node:vm';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
require(resolve(ROOT, 'vendor', 'babylon.js'));
const BABYLON = globalThis.BABYLON;

const sandbox = {
  BABYLON, MW: {}, console,
  Math, Date, JSON, Number, String, Array, Object, Boolean, Promise, RegExp, Error,
  Float32Array, Float64Array, Int32Array, Uint16Array, Uint32Array, Uint8Array,
  isNaN, isFinite, parseFloat, parseInt, setTimeout, clearTimeout,
};
sandbox.window = sandbox; sandbox.globalThis = sandbox; sandbox.self = sandbox;
vm.createContext(sandbox);
for (const f of ['js/utils.js', 'js/body.js']) {
  vm.runInContext(readFileSync(resolve(ROOT, f), 'utf8'), sandbox, { filename: f });
}
const MW = sandbox.MW;
// buildHull 仅执行 mesh.material = MW.Mat.mats.hull（赋值），桩即可
MW.Mat = { mats: { hull: null } };

const engine = new BABYLON.NullEngine();
const scene = new BABYLON.Scene(engine);
const { hull } = MW.Body.build(scene);

console.log('flipped =', hull.flipped);
const vd = hull.vd;
const positions = vd.positions, indices = vd.indices;
console.log('vd: positions=' + positions.length + ' indices=' + indices.length +
  ' normals=' + vd.normals.length + ' uvs=' + vd.uvs.length + ' colors=' + vd.colors.length);

const NR = 84, NA = 48;
const cFront = NR * NA, cRear = NR * NA + 1, rearBase = (NR - 1) * NA;
const P = (vi) => [positions[vi * 3], positions[vi * 3 + 1], positions[vi * 3 + 2]];

// ---- 结构断言：越界/NaN/退化 + 端盖行结构 ----
let oob = 0, nan = 0, degen = 0, capFrontMixed = 0, capRearMixed = 0;
for (let k = 0; k < indices.length; k += 3) {
  const a = indices[k], b = indices[k + 1], c = indices[k + 2];
  if (a < 0 || a > cRear || b < 0 || b > cRear || c < 0 || c > cRear) oob++;
  const p0 = P(a), p1 = P(b), p2 = P(c);
  if (![...p0, ...p1, ...p2].every(Number.isFinite)) { nan++; continue; }
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  if (Math.hypot(n[0], n[1], n[2]) < 1e-12) degen++;
  if (a === cFront || b === cFront || c === cFront) {
    for (const v of [a, b, c]) if (v !== cFront && v >= NA) capFrontMixed++;
  } else if (a === cRear || b === cRear || c === cRear) {
    // 后盖环顶点合法范围 [rearBase, cFront)；旧 bug（错接第 0 行）会被 v < rearBase 捕获
    for (const v of [a, b, c]) if (v !== cRear && (v < rearBase || v >= cFront)) capRearMixed++;
  }
}
console.log('结构: oob=' + oob + ' nan=' + nan + ' degen=' + degen +
  ' 前盖混行=' + capFrontMixed + ' 后盖混行=' + capRearMixed);

// ---- σ=−1 全量绕序报告（与 T4 判据一致；band outward 复刻 body.js L376-386）----
const TAU = Math.PI * 2;
const rf = MW.Body.restFrames, NF = rf.length;
function sampleRest(t) { // 复刻 body.js L53-63：lerp + normalize
  const f = Math.min(1, Math.max(0, t)) * (NF - 1);
  const i0 = Math.min(Math.floor(f), NF - 2);
  const u = f - i0;
  const A = rf[i0], B = rf[i0 + 1];
  const L = (p, q) => p + (q - p) * u;
  const nrm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return { x: x / l, y: y / l, z: z / l }; };
  return {
    nor: nrm(L(A.nor.x, B.nor.x), L(A.nor.y, B.nor.y), L(A.nor.z, B.nor.z)),
    bin: nrm(L(A.bin.x, B.bin.x), L(A.bin.y, B.bin.y), L(A.bin.z, B.bin.z)),
  };
}
const outwardAt = (vi) => {
  if (vi < NR * NA) {
    const i = Math.floor(vi / NA), j = vi % NA;
    const t = i / (NR - 1), th = j / NA * TAU;
    const nl = MW.Body.normalLocal(t, th); // 共享对象，立即取值
    const f = sampleRest(t);
    return { x: f.nor.x * nl.nv + f.bin.x * nl.nl, y: f.nor.y * nl.nv + f.bin.y * nl.nl, z: f.nor.z * nl.nv + f.bin.z * nl.nl };
  }
  return vi === cFront ? { x: 1, y: 0, z: 0 } : { x: -1, y: 0, z: 0 };
};

let bandTri = 0, bandBad = 0, capTri = 0, capBad = 0;
for (let k = 0; k < indices.length; k += 3) {
  const a = indices[k], b = indices[k + 1], c = indices[k + 2];
  const p0 = P(a), p1 = P(b), p2 = P(c);
  const e1 = [p1[0] - p0[0], p1[1] - p0[1], p1[2] - p0[2]];
  const e2 = [p2[0] - p0[0], p2[1] - p0[1], p2[2] - p0[2]];
  const n = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const oa = outwardAt(a), ob = outwardAt(b), oc = outwardAt(c);
  const d = n[0] * (oa.x + ob.x + oc.x) + n[1] * (oa.y + ob.y + oc.y) + n[2] * (oa.z + ob.z + oc.z);
  const isCap = a === cFront || b === cFront || c === cFront || a === cRear || b === cRear || c === cRear;
  if (isCap) { capTri++; if (d >= 0) capBad++; }
  else { bandTri++; if (d >= 0) bandBad++; }
}
console.log('σ=−1 实测: bandTri=' + bandTri + ' bandBad=' + bandBad + ' capTri=' + capTri + ' capBad=' + capBad);

const ok = hull.flipped === false && oob === 0 && nan === 0 && degen === 0 &&
  capFrontMixed === 0 && capRearMixed === 0 && bandBad === 0 && capBad === 0 &&
  indices.length === 8064 * 3 && positions.length === (NR * NA + 2) * 3;
console.log(ok ? 'PASS：运行时真实构建全部达标' : 'FAIL：存在缺陷，见上');
process.exit(ok ? 0 : 1);