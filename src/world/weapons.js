// ============================================================
// world/weapons.js —— 武器与工具构建器
// 每个构建器返回 [{g, m}] 构件条目（材质键），围绕原点构建：
//  - 剑类：+Y 为剑尖方向，柄底 y=0
//  - 长杆类（矛/叉/耙）：+Y 为杆方向，底端 y=0
//  - 斧/锤/钳：头部在原点附近，柄向下 -Y
// 由 props/blacksmith 旋转平移后合并摆放
// ============================================================

import * as THREE from 'three';
import { box, cyl, sphere, merge, xform, extrude, lathe, loft, bladeRing, noiseDisplace } from '../utils/geo.js';

const TAU = Math.PI * 2;

/** 椭圆环（胸甲放样用）：n 段，rx/rz 半径 */
function ellipseRing(rx, rz, n = 12) {
  const ring = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * TAU;
    ring.push([Math.cos(a) * rx, Math.sin(a) * rz]);
  }
  return ring;
}

// ---------- 剑类 ----------

/** 长剑：菱形截面放样剑刃 + 护手 + 皮革缠柄 + 配重球 */
export function makeLongsword(rng, { scale = 1 } = {}) {
  const bladeLen = rng.range(0.82, 0.95) * scale;
  const s = scale;
  const parts = { blade: [], hilt: [], grip: [], pommel: [] };

  // 剑刃（带中脊菱形截面，向剑尖渐窄）
  const sections = [
    { y: 0.02 * s, ring: bladeRing(0.052 * s, 0.014 * s) },
    { y: bladeLen * 0.45, ring: bladeRing(0.047 * s, 0.012 * s) },
    { y: bladeLen * 0.8, ring: bladeRing(0.032 * s, 0.009 * s) },
    { y: bladeLen, ring: bladeRing(0.0035 * s, 0.0035 * s) },
  ];
  parts.blade.push(loft(sections, { capStart: false, capEnd: true }));
  // 血槽（细长暗色内嵌，视觉上增加细节）
  const fuller = box(0.012 * s, bladeLen * 0.72, 0.03 * s, [0, bladeLen * 0.42, 0]);
  parts.blade.push(fuller);

  // 护手（微弯横档 + 两端球状收头）
  const guard = box(0.30 * s, 0.035 * s, 0.05 * s, [0, 0, 0], [0, 0, rng.sym(0.06)]);
  parts.hilt.push(guard);
  parts.hilt.push(sphere(0.028 * s, 7, 6, [-0.15 * s, 0, 0]));
  parts.hilt.push(sphere(0.028 * s, 7, 6, [0.15 * s, 0, 0]));
  // 护手座
  parts.hilt.push(box(0.07 * s, 0.06 * s, 0.06 * s, [0, 0.03 * s, 0]));

  // 握柄（皮革 + 金属丝环）
  const gripH = 0.19 * s;
  parts.grip.push(cyl(0.021 * s, 0.024 * s, gripH, 8, [0, -gripH / 2 - 0.02 * s, 0]));
  for (let i = 0; i < 4; i++) {
    const y = -0.04 * s - i * (gripH / 4.5);
    const wire = new THREE.TorusGeometry(0.024 * s, 0.0035 * s, 4, 10);
    xform(wire, { pos: [0, y, 0], rot: [Math.PI / 2, 0, 0] });
    parts.grip.push(wire);
  }

  // 配重球（透镜状）
  const pom = lathe([
    [0.001, 0], [0.042 * s, 0.008 * s], [0.05 * s, 0.026 * s],
    [0.042 * s, 0.044 * s], [0.001, 0.052 * s],
  ], 10);
  xform(pom, { pos: [0, -gripH - 0.075 * s, 0] });
  parts.pommel.push(pom);

  return [
    { g: merge(parts.blade), m: 'steel' },
    { g: merge(parts.hilt), m: 'ironDark' },
    { g: merge(parts.grip), m: 'leatherDark' },
    { g: merge(parts.pommel), m: rng.chance(0.5) ? 'brass' : 'steel' },
  ];
}

/** 短剑 */
export function makeShortsword(rng, { scale = 0.62 } = {}) {
  const e = makeLongsword(rng, { scale });
  return e;
}

/** 匕首：短刃 + 简单护手 + 木柄 */
export function makeDagger(rng) {
  const bladeLen = rng.range(0.16, 0.22);
  const sections = [
    { y: 0.01, ring: bladeRing(0.028, 0.008) },
    { y: bladeLen * 0.6, ring: bladeRing(0.022, 0.006) },
    { y: bladeLen, ring: bladeRing(0.003, 0.003) },
  ];
  const blade = loft(sections, { capStart: false, capEnd: true });
  const guard = box(0.11, 0.02, 0.035, [0, 0, 0]);
  const grip = cyl(0.016, 0.019, 0.1, 7, [0, -0.06, 0]);
  const pom = sphere(0.024, 7, 6, [0, -0.115, 0]);
  return [
    { g: blade, m: 'steel' },
    { g: guard, m: 'brass' },
    { g: merge([grip, pom]), m: rng.chance(0.5) ? 'leatherDark' : 'oakDark' },
  ];
}

// ---------- 长杆武器 ----------

/** 战斧：木柄 + 新月形斧刃（挤出）+ 銎套 */
export function makeBattleaxe(rng) {
  const shaftH = rng.range(0.62, 0.78);
  const shaft = cyl(0.021, 0.026, shaftH, 7, [0, -shaftH / 2, 0]);
  // 斧刃轮廓：新月形
  const headW = rng.range(0.17, 0.22);
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.07);
  shape.quadraticCurveTo(headW * 0.9, 0.12, headW, 0.015);
  shape.quadraticCurveTo(headW * 1.05, -0.09, headW * 0.55, -0.13);
  shape.quadraticCurveTo(headW * 0.2, -0.075, 0.02, -0.07);
  shape.closePath();
  const bladeG = extrude(shape, 0.022, { bevel: 0.006, bevelSeg: 1, curveSeg: 14 });
  xform(bladeG, { rot: [0, Math.PI / 2, 0] }); // 刃面朝 X
  xform(bladeG, { pos: [0.015, 0, 0] });
  // 銎套
  const socket = cyl(0.032, 0.036, 0.11, 8, [0, 0, 0]);
  // 尾锤尖
  const butt = cyl(0.012, 0.024, 0.06, 6, [0, -shaftH - 0.02, 0]);
  return [
    { g: shaft, m: 'oakMid' },
    { g: bladeG, m: 'steel' },
    { g: merge([socket, butt]), m: 'ironDark' },
  ];
}

/** 长矛：2m 矛杆 + 套筒 + 柳叶刃 + 红缨 */
export function makeSpear(rng, { len = 2.0 } = {}) {
  const shaft = cyl(0.017, 0.021, len, 7, [0, len / 2, 0]);
  const socket = cyl(0.024, 0.02, 0.12, 8, [0, len + 0.04, 0]);
  const bladeLen = rng.range(0.24, 0.3);
  const sections = [
    { y: len + 0.1, ring: bladeRing(0.032, 0.008) },
    { y: len + 0.1 + bladeLen * 0.55, ring: bladeRing(0.026, 0.006) },
    { y: len + 0.1 + bladeLen, ring: bladeRing(0.003, 0.003) },
  ];
  const blade = loft(sections, { capStart: false, capEnd: true });
  // 缨
  const tassel = cyl(0.001, 0.03, 0.09, 6, [0, len + 0.06, 0]);
  return [
    { g: shaft, m: 'oakMid' },
    { g: merge([socket, blade]), m: 'steel' },
    { g: tassel, m: 'clothRed' },
  ];
}

/** 草叉 */
export function makePitchfork(rng) {
  const shaftH = rng.range(1.5, 1.7);
  const shaft = cyl(0.018, 0.022, shaftH, 6, [0, shaftH / 2, 0]);
  const tines = [];
  const nT = rng.int(3, 4);
  for (let i = 0; i < nT; i++) {
    const x = (i - (nT - 1) / 2) * 0.07;
    const tine = box(0.014, 0.42, 0.02, [x, shaftH + 0.2, 0], [rng.sym(0.06), 0, -x * 0.5]);
    tines.push(tine);
  }
  const headBar = box(nT * 0.07 + 0.03, 0.03, 0.025, [0, shaftH - 0.01, 0]);
  return [
    { g: shaft, m: 'oakMid' },
    { g: merge([...tines, headBar]), m: 'iron' },
  ];
}

/** 耙子 */
export function makeRake(rng) {
  const shaftH = rng.range(1.4, 1.6);
  const shaft = cyl(0.018, 0.022, shaftH, 6, [0, shaftH / 2, 0]);
  const bar = box(0.5, 0.035, 0.04, [0, shaftH + 0.01, 0]);
  const teeth = [];
  for (let i = 0; i < 7; i++) {
    const x = -0.21 + i * 0.07;
    teeth.push(box(0.016, 0.14, 0.02, [x, shaftH - 0.07, 0.015], [0.35, 0, 0]));
  }
  return [
    { g: shaft, m: 'oakMid' },
    { g: merge([bar, ...teeth]), m: 'iron' },
  ];
}

/** 镰刀：弯刃 + 短木柄 */
export function makeSickle(rng) {
  const r = rng.range(0.13, 0.17);
  const shape = new THREE.Shape();
  shape.absarc(0, 0, r, Math.PI * 0.15, Math.PI * 1.05, false);
  shape.absarc(0.02, 0.01, r * 0.82, Math.PI * 1.05, Math.PI * 0.15, true);
  shape.closePath();
  const blade = extrude(shape, 0.008, { bevel: 0.002, bevelSeg: 1, curveSeg: 18 });
  xform(blade, { rot: [0, 0, Math.PI * 0.6] });
  const handle = cyl(0.017, 0.021, 0.16, 6, [r * 0.55, -0.09, 0], [0, 0, 0.5]);
  return [
    { g: blade, m: 'steel' },
    { g: handle, m: 'oakDark' },
  ];
}

// ---------- 防具 ----------

/** 骑士头盔：圆顶 + 护鼻 + 颊板 + 檐铆钉 */
export function makeHelmet(rng) {
  const dome = lathe([
    [0.001, 0.155], [0.06, 0.15], [0.105, 0.125], [0.125, 0.08],
    [0.13, 0.03], [0.128, 0], [0.12, -0.01],
  ], 14);
  const rim = new THREE.TorusGeometry(0.126, 0.012, 5, 16);
  xform(rim, { pos: [0, 0.005, 0], rot: [Math.PI / 2, 0, 0] });
  const nasal = box(0.03, 0.12, 0.018, [0, 0.045, 0.118], [0.18, 0, 0]);
  const cheekL = box(0.055, 0.1, 0.016, [-0.1, 0.03, 0.075], [0.1, -0.5, 0]);
  const cheekR = box(0.055, 0.1, 0.016, [0.1, 0.03, 0.075], [0.1, 0.5, 0]);
  const rivets = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * TAU;
    rivets.push(sphere(0.009, 5, 4, [Math.cos(a) * 0.128, 0.012, Math.sin(a) * 0.128]));
  }
  return [
    { g: merge([dome, cheekL, cheekR]), m: 'steel' },
    { g: merge([rim, nasal, ...rivets]), m: 'ironDark' },
  ];
}

/** 胸甲：椭圆环放样躯干 + 护颈 + 肩甲 + 臂甲 */
export function makeCuirass(rng) {
  const sections = [
    { y: 0, ring: ellipseRing(0.15, 0.10, 14) },
    { y: 0.12, ring: ellipseRing(0.165, 0.115, 14) },
    { y: 0.3, ring: ellipseRing(0.175, 0.12, 14) },
    { y: 0.44, ring: ellipseRing(0.16, 0.105, 14) },
    { y: 0.52, ring: ellipseRing(0.11, 0.085, 14) },
  ];
  const torso = loft(sections, { capStart: true, capEnd: true });
  const gorget = lathe([
    [0.085, 0], [0.115, 0.03], [0.1, 0.07], [0.082, 0.08],
  ], 12);
  xform(gorget, { pos: [0, 0.52, 0] });
  const pauldronL = new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI, 0, Math.PI * 0.6);
  xform(pauldronL, { pos: [-0.19, 0.46, 0], rot: [0, 0, 0.5] });
  const pauldronR = new THREE.SphereGeometry(0.085, 10, 8, 0, Math.PI, 0, Math.PI * 0.6);
  xform(pauldronR, { pos: [0.19, 0.46, 0], rot: [0, Math.PI, -0.5] });
  const vambraceL = cyl(0.045, 0.05, 0.2, 9, [-0.26, 0.26, 0], [0, 0, 0.25], true);
  const vambraceR = cyl(0.045, 0.05, 0.2, 9, [0.26, 0.26, 0], [0, 0, -0.25], true);
  return [
    { g: merge([torso, gorget]), m: 'steel' },
    { g: merge([pauldronL, pauldronR, vambraceL, vambraceR]), m: 'steelDark' },
  ];
}

/** 盾：圆角矩形挤出 + 中央盾boss + 包边 + 背面握把 */
export function makeShield(rng, { kind = 'round' } = {}) {
  const w = rng.range(0.5, 0.62), h = rng.range(0.62, 0.78);
  let shape;
  if (kind === 'kite') {
    shape = new THREE.Shape();
    shape.moveTo(-w / 2, h / 2);
    shape.lineTo(w / 2, h / 2);
    shape.quadraticCurveTo(w / 2, -h * 0.1, 0, -h / 2);
    shape.quadraticCurveTo(-w / 2, -h * 0.1, -w / 2, h / 2);
    shape.closePath();
  } else {
    const r = 0.07;
    shape = new THREE.Shape();
    shape.moveTo(-w / 2 + r, -h / 2);
    shape.lineTo(w / 2 - r, -h / 2);
    shape.quadraticCurveTo(w / 2, -h / 2, w / 2, -h / 2 + r);
    shape.lineTo(w / 2, h / 2 - r);
    shape.quadraticCurveTo(w / 2, h / 2, w / 2 - r, h / 2);
    shape.lineTo(-w / 2 + r, h / 2);
    shape.quadraticCurveTo(-w / 2, h / 2, -w / 2, h / 2 - r);
    shape.lineTo(-w / 2, -h / 2 + r);
    shape.quadraticCurveTo(-w / 2, -h / 2, -w / 2 + r, -h / 2);
    shape.closePath();
  }
  const board = extrude(shape, 0.035, { bevel: 0.012, bevelSeg: 2, curveSeg: 10 });
  const rimG = extrude(shape, 0.012, { bevel: 0, curveSeg: 10 });
  xform(rimG, { pos: [0, 0, 0.022], scale: [1.04, 1.03, 1] });
  const boss = new THREE.SphereGeometry(0.075, 10, 8, 0, TAU, 0, Math.PI / 2);
  xform(boss, { pos: [0, 0, 0.03], rot: [-Math.PI / 2, 0, 0] });
  const handle = box(0.04, 0.16, 0.03, [0, 0, -0.045]);
  const woodKey = rng.pick(['planks', 'planksDark', 'oakMid']);
  return [
    { g: board, m: woodKey },
    { g: merge([rimG, boss, handle]), m: 'ironDark' },
  ];
}

// ---------- 工具 ----------

/** 铁锤：木柄 + 方头 + 尖端 */
export function makeHammer(rng, { scale = 1 } = {}) {
  const s = scale;
  const handle = cyl(0.014 * s, 0.018 * s, 0.34 * s, 6, [0, -0.17 * s, 0]);
  const head = box(0.075 * s, 0.062 * s, 0.15 * s, [0, 0.01, 0.01 * s]);
  const peen = cyl(0.012 * s, 0.03 * s, 0.07 * s, 7, [0, 0.01, -0.1 * s], [Math.PI / 2, 0, 0]);
  const wedge = box(0.02 * s, 0.03 * s, 0.02 * s, [0, 0.05 * s, 0.06 * s]);
  return [
    { g: handle, m: 'oakMid' },
    { g: merge([head, peen, wedge]), m: 'ironDark' },
  ];
}

/** 火钳：两臂交叉铆接 + 钳口 */
export function makeTongs(rng, { len = 0.42 } = {}) {
  const arms = [];
  for (const s of [-1, 1]) {
    const arm = box(0.018, len, 0.03, [s * 0.012, 0, 0], [0, 0, s * 0.05]);
    // 钳口收窄
    const jaw = box(0.014, 0.09, 0.022, [s * 0.03, len / 2 + 0.04, 0], [0, 0, s * 0.18]);
    arms.push(arm, jaw);
  }
  const rivet = cyl(0.016, 0.016, 0.04, 7, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
  return [{ g: merge(arms), m: 'iron' }, { g: rivet, m: 'ironDark' }];
}

/** 凿子 */
export function makeChisel(rng) {
  const blade = box(0.016, 0.14, 0.03, [0, 0.07, 0], undefined, [1, 3, 1]);
  const tip = box(0.02, 0.03, 0.008, [0, 0.15, 0]);
  const handle = cyl(0.019, 0.023, 0.11, 7, [0, -0.055, 0]);
  const ferrule = cyl(0.024, 0.024, 0.025, 8, [0, 0, 0]);
  return [
    { g: merge([blade, tip]), m: 'steel' },
    { g: handle, m: 'oakMid' },
    { g: ferrule, m: 'brass' },
  ];
}

/** 锉刀 */
export function makeFile(rng) {
  const body = box(0.022, 0.2, 0.008, [0, 0.1, 0], undefined, [1, 6, 1]);
  const tang = cyl(0.006, 0.006, 0.05, 5, [0, -0.02, 0]);
  const handle = cyl(0.018, 0.022, 0.1, 7, [0, -0.09, 0]);
  return [
    { g: merge([body, tang]), m: 'iron' },
    { g: handle, m: 'oakDark' },
  ];
}

/** 剪钳（两用钳） */
export function makePliers(rng) {
  const parts = [];
  for (const s of [-1, 1]) {
    parts.push(box(0.016, 0.2, 0.024, [s * 0.01, 0.1, 0], [0, 0, s * 0.06]));
    parts.push(box(0.014, 0.07, 0.02, [s * 0.022, 0.22, 0], [0, 0, s * 0.2]));
    parts.push(cyl(0.014, 0.017, 0.12, 6, [s * 0.02, -0.06, 0], [0, 0, s * 0.12]));
  }
  const pivot = cyl(0.014, 0.014, 0.032, 7, [0, 0.01, 0], [Math.PI / 2, 0, 0]);
  return [{ g: merge(parts), m: 'iron' }, { g: pivot, m: 'ironDark' }];
}

/** 马蹄铁（部分圆环 + 蹄钉头） */
export function makeHorseshoe(rng) {
  const shoe = new THREE.TorusGeometry(0.075, 0.016, 5, 14, Math.PI * 1.35);
  xform(shoe, { rot: [Math.PI / 2, 0, Math.PI * 0.82] });
  const nails = [];
  for (let i = 0; i < 6; i++) {
    const a = Math.PI * 0.25 + (i / 5) * Math.PI * 0.95;
    nails.push(cyl(0.006, 0.008, 0.012, 5, [Math.cos(a) * 0.075, 0.014, Math.sin(a) * 0.075]));
  }
  return [
    { g: shoe, m: 'iron' },
    { g: merge(nails), m: 'ironDark' },
  ];
}

/** 铁链：n 节链环（交替旋转），沿 -Y 下垂 */
export function makeChain(rng, { links = 10, linkR = 0.035, spacing = 0.055 } = {}) {
  const parts = [];
  for (let i = 0; i < links; i++) {
    const y = -i * spacing;
    const link = new THREE.TorusGeometry(linkR, linkR * 0.28, 5, 10);
    xform(link, { pos: [0, y, 0], rot: [0, i % 2 === 0 ? 0 : Math.PI / 2, 0], scale: [1, 1.3, 1] });
    parts.push(link);
  }
  return [{ g: merge(parts), m: 'ironDark' }];
}

/** 铁矿石（噪声位移多面体） */
export function makeOre(rng, { size = 0.14 } = {}) {
  const g = new THREE.IcosahedronGeometry(size, 1);
  noiseDisplace(g, 0.3, 6.5);
  xform(g, { rot: [rng.range(0, 3), rng.range(0, 3), rng.range(0, 3)] });
  return [{ g, m: 'oreRock' }];
}

/** 金属锭（梯形棱柱） */
export function makeIngot(rng) {
  const sections = [
    { y: 0, ring: [[-0.09, -0.035], [0.09, -0.035], [0.09, 0.035], [-0.09, 0.035]] },
    { y: 0.055, ring: [[-0.065, -0.028], [0.065, -0.028], [0.065, 0.028], [-0.065, 0.028]] },
  ];
  const g = loft(sections, { capStart: true, capEnd: true });
  return [{ g, m: 'iron' }];
}

/** 未完成的剑胚（粗刃 + 柄舌，挂在架上） */
export function makeSwordBlank(rng) {
  const bladeLen = rng.range(0.5, 0.62);
  const sections = [
    { y: 0, ring: bladeRing(0.05, 0.016) },
    { y: bladeLen * 0.7, ring: bladeRing(0.045, 0.014) },
    { y: bladeLen, ring: bladeRing(0.038, 0.012) },
  ];
  const blade = loft(sections, { capStart: false, capEnd: true });
  const tang = box(0.03, 0.16, 0.012, [0, -0.08, 0]);
  return [
    { g: blade, m: 'iron' },
    { g: tang, m: 'ironDark' },
  ];
}

/** 壁挂工具架横杆 + 挂钩 */
export function makeToolRack(rng, { w = 1.6 } = {}) {
  const bar = box(w, 0.07, 0.09, [0, 0, 0]);
  const hooks = [];
  const n = Math.floor(w / 0.28);
  for (let i = 0; i < n; i++) {
    const x = -w / 2 + 0.16 + i * ((w - 0.32) / Math.max(1, n - 1));
    hooks.push(cyl(0.01, 0.01, 0.09, 5, [x, -0.06, 0.03], [0.5, 0, 0]));
  }
  const brackets = [];
  for (const s of [-1, 1]) {
    brackets.push(box(0.06, 0.16, 0.06, [s * (w / 2 - 0.06), 0.08, -0.02]));
  }
  return [
    { g: merge([bar, ...hooks, ...brackets]), m: 'oakDark' },
  ];
}