// ============================================================
// world/props.js —— 街道道具与陈设
// 橡木桶 / 货箱 / 麻袋 / 手推车 / 水井 / 路灯 / 长凳 / 栅栏 /
// 告示牌 / 稻草堆 / 陶罐面包水果摊 / 旗杆旗帜 / 碎石木屑
// 碰撞体与灯光发射点注册到 registry
// ============================================================

import * as THREE from 'three';
import { RNG_SEEDS } from '../config.js';
import { Rng } from '../utils/random.js';
import { box, cyl, sphere, merge, xform, lathe, noiseDisplace } from '../utils/geo.js';
import { meshify } from '../utils/meshify.js';
import { getLayout } from './layout.js';
import { streetFrame } from './street.js';
import { registry, addCollider, onAnimate } from './registry.js';
import { crateGeo, materialForKey } from './buildings.js';
import { makeHorseshoe } from './weapons.js';

/** 建筑朝街方向单位向量 */
function frontDir(b) { return new THREE.Vector2(Math.sin(b.rotY), Math.cos(b.rotY)); }
/** 朝街方向的切向（垂直）单位向量 */
function tangentDir(b) { const d = frontDir(b); return new THREE.Vector2(d.y, -d.x); }

/** 橡木桶构建器（Lathe 鼓形 + 铁箍） */
export function makeBarrel(rng, { r = 0.32, h = 0.85 } = {}) {
  const parts = { wood: [], hoops: [] };
  const bulge = r * 1.18;
  const profile = [
    [0.001, 0], [r * 0.86, 0.01], [r * 0.97, h * 0.12], [bulge, h * 0.5],
    [r * 0.97, h * 0.88], [r * 0.86, h - 0.01], [0.001, h],
  ];
  parts.wood.push(lathe(profile, 13));
  for (const fy of [0.14, 0.5, 0.86]) {
    const rr = fy === 0.5 ? bulge + 0.012 : r * 0.99 + (fy === 0.14 || fy === 0.86 ? 0.012 : 0);
    parts.hoops.push(xform(new THREE.TorusGeometry(rr, 0.016, 5, 15), { pos: [0, h * fy, 0], rot: [Math.PI / 2, 0, 0] }));
  }
  // 顶盖
  parts.wood.push(cyl(r * 0.85, r * 0.85, 0.03, 13, [0, h + 0.005, 0]));
  return [
    { g: merge(parts.wood), m: 'oakMid' },
    { g: merge(parts.hoops), m: 'ironDark' },
  ];
}

/** 麻袋（噪声位移球 + 扎口） */
export function makeSack(rng, { s = 0.3 } = {}) {
  const g = sphere(s, 8, 7);
  g.scale(1, 0.82, 1);
  noiseDisplace(g, 0.12, 5.2);
  const neck = cyl(s * 0.22, s * 0.4, s * 0.3, 7, [0, s * 0.85, 0]);
  const tie = xform(new THREE.TorusGeometry(s * 0.24, s * 0.05, 5, 9), { pos: [0, s * 0.82, 0], rot: [Math.PI / 2, 0, 0] });
  return [
    { g: merge([g, neck]), m: 'sack' },
    { g: tie, m: 'rope' },
  ];
}

/** 木制手推车（双辐条轮 +  axle + 车身 + 车辕） */
export function makeCart(rng, { len = 2.4, wid = 1.2 } = {}) {
  const wood = [], dark = [], iron = [];
  // 车身（底板 + 侧板 + 尾板）
  wood.push(box(wid, 0.08, len, [0, 0.62, 0]));
  for (const s of [-1, 1]) {
    wood.push(box(0.06, 0.42, len, [s * (wid / 2 - 0.03), 0.86, 0]));
    // 板条缝
    dark.push(box(0.065, 0.05, len * 0.98, [s * (wid / 2 - 0.03), 0.86, 0]));
  }
  wood.push(box(wid, 0.42, 0.06, [0, 0.86, -len / 2 + 0.03]));
  // 轮 x2（辐条轮）
  const wheelR = 0.52;
  for (const s of [-1, 1]) {
    const wz = s * (len / 2 - 0.45);
    const wx = wid / 2 + 0.12;
    for (const side of [-1, 1]) {
      const cx = side * wx;
      const rim = new THREE.TorusGeometry(wheelR, 0.045, 6, 18);
      xform(rim, { pos: [cx, wheelR, wz], rot: [0, Math.PI / 2, 0] });
      dark.push(rim);
      const hub = cyl(0.07, 0.07, 0.12, 8, [cx, wheelR, wz], [0, 0, Math.PI / 2]);
      iron.push(hub);
      const nSpokes = 8;
      for (let i = 0; i < nSpokes; i++) {
        const a = (i / nSpokes) * Math.PI * 2;
        const spoke = box(0.035, wheelR * 0.92, 0.035, [cx, wheelR + Math.cos(a) * wheelR * 0.46, wz + Math.sin(a) * wheelR * 0.46], [a, 0, 0]);
        wood.push(spoke);
      }
    }
  }
  // 车轴
  iron.push(cyl(0.04, 0.04, wid + 0.5, 7, [0, wheelR, len / 2 - 0.45], [0, 0, Math.PI / 2]));
  // 车辕 x2
  for (const s of [-1, 1]) {
    const shaft = box(0.06, 0.07, 1.7, [s * (wid / 2 - 0.15), 0.55, -len / 2 - 0.7], [0.12, 0, 0]);
    dark.push(shaft);
  }
  // 支撑腿
  for (const s of [-1, 1]) {
    wood.push(box(0.08, 0.55, 0.08, [s * (wid / 2 - 0.12), 0.3, -len / 2 + 0.3]));
  }
  return [
    { g: merge(wood), m: 'oakMid' },
    { g: merge(dark), m: 'oakDark' },
    { g: merge(iron), m: 'ironDark' },
  ];
}

/** 石砌水井（摇柄 + 绳索 + 水桶 + 小屋顶） */
function makeWell(rng) {
  const layout = getLayout();
  const { x, z, rotY } = layout.well;
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const entries = [];
  const R = 0.85, wallH = 0.9;
  // 井壁（环形石砌：外径/内径 lathe）
  const ring = lathe([
    [R - 0.22, 0], [R, 0.02], [R, wallH - 0.06], [R + 0.06, wallH], [R - 0.28, wallH], [R - 0.28, 0.02],
  ], 18);
  entries.push({ g: ring, m: 'stone' });
  // 井沿压顶石
  const coping = [];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    coping.push(box(0.3, 0.09, 0.24, [Math.cos(a) * (R - 0.11), wallH + 0.045, Math.sin(a) * (R - 0.11)], [0, -a, 0]));
  }
  entries.push({ g: merge(coping), m: 'stoneDark' });
  // 井内水面
  entries.push({ g: cyl(R - 0.3, R - 0.3, 0.02, 14, [0, 0.35, 0]), m: 'water' });
  // 立柱 x2 + 横杠
  for (const s of [-1, 1]) {
    entries.push({ g: box(0.14, 2.1, 0.14, [s * (R + 0.02), 1.05, 0]), m: 'oakDark' });
  }
  entries.push({ g: cyl(0.07, 0.07, 2 * R + 0.5, 8, [0, 1.95, 0], [0, 0, Math.PI / 2]), m: 'oakMid' });
  // 摇柄
  entries.push({ g: cyl(0.025, 0.025, 0.22, 6, [R + 0.2, 1.95, 0.12], [Math.PI / 2, 0, 0]), m: 'ironDark' });
  entries.push({ g: box(0.05, 0.18, 0.05, [R + 0.2, 1.86, 0.22]), m: 'oakDark' });
  // 绳索 + 水桶
  entries.push({ g: cyl(0.015, 0.015, 1.0, 5, [0, 1.45, 0]), m: 'rope' });
  const bucket = lathe([[0.001, 0], [0.13, 0.01], [0.15, 0.16], [0.14, 0.2]], 9);
  xform(bucket, { pos: [0, 0.9, 0] });
  entries.push({ g: bucket, m: 'oakMid' });
  entries.push({ g: xform(new THREE.TorusGeometry(0.145, 0.011, 4, 10), { pos: [0, 1.04, 0], rot: [Math.PI / 2, 0, 0] }), m: 'ironDark' });
  // 小屋顶（双坡木板）
  for (const s of [-1, 1]) {
    entries.push({ g: box(2 * R + 0.9, 0.06, 1.15, [0, 2.42, s * 0.42], [s * 0.52, 0, 0]), m: 'planksDark' });
  }
  entries.push({ g: box(2 * R + 0.95, 0.09, 0.12, [0, 2.72, 0]), m: 'oakDark' });
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  addCollider(x, z, R + 0.1, R + 0.1, rotY, 0, 1.0);
  return group;
}

let materialRef = null; // createProps 内注入

/** 路灯（铸铁柱 + 灯笼） */
function makeStreetLamp(rng, lx, lz, idx) {
  const group = new THREE.Group();
  group.position.set(lx, 0, lz);
  const entries = [];
  // 基座
  entries.push({ g: cyl(0.22, 0.3, 0.25, 8, [0, 0.12, 0]), m: 'stoneDark' });
  // 柱（微收分）
  entries.push({ g: cyl(0.055, 0.085, 2.9, 8, [0, 1.6, 0]), m: 'ironDark' });
  entries.push({ g: cyl(0.075, 0.075, 0.06, 8, [0, 2.5, 0]), m: 'iron' });
  // 顶饰
  entries.push({ g: sphere(0.07, 7, 6, [0, 3.1, 0]), m: 'brass' });
  // 灯笼框架
  const ly = 2.92;
  entries.push({ g: box(0.26, 0.04, 0.26, [0, ly + 0.2, 0]), m: 'ironDark' });
  const cap = lathe([[0.001, 0.14], [0.2, 0.05], [0.22, 0], [0.001, 0]], 4);
  xform(cap, { pos: [0, ly + 0.2, 0] });
  entries.push({ g: cap, m: 'ironDark' });
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
    entries.push({ g: box(0.025, 0.36, 0.025, [sx * 0.11, ly, sz2 * 0.11]), m: 'ironDark' });
  }
  entries.push({ g: box(0.24, 0.03, 0.24, [0, ly - 0.19, 0]), m: 'ironDark' });
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  // 灯芯（发光体 + 点光注册）
  const glow = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), materialRef.lanternGlow);
  glow.position.set(0, ly, 0);
  group.add(glow);
  registry.emitters.lanterns.push({ pos: [lx, ly, lz] });
  registry.lightSpots.push({ pos: [lx, ly, lz], intensity: 1.15 });
  addCollider(lx, lz, 0.16, 0.16, 0, 0, 3);
  return group;
}

/** 长凳 */
function makeBench(rng, x, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const entries = [];
  for (const s of [-1, 1]) {
    entries.push({ g: box(0.12, 0.44, 0.5, [s * 0.75, 0.22, 0]), m: 'oakDark' });
  }
  for (let i = 0; i < 3; i++) {
    entries.push({ g: box(1.8, 0.05, 0.14, [0, 0.46, -0.16 + i * 0.16]), m: 'planks' });
  }
  for (const s of [-1, 1]) {
    entries.push({ g: box(0.1, 0.5, 0.1, [s * 0.75, 0.7, -0.22], [-0.15, 0, 0]), m: 'oakDark' });
  }
  for (let i = 0; i < 2; i++) {
    entries.push({ g: box(1.8, 0.05, 0.12, [0, 0.68 + i * 0.2, -0.24 - i * 0.03], [-0.15, 0, 0]), m: 'planks' });
  }
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  addCollider(x, z, 0.95, 0.3, rotY, 0, 0.55);
  return group;
}

/** 栅栏段（立柱 + 横栏） */
function makeFenceRun(rng, x0, z0, x1, z1) {
  const group = new THREE.Group();
  const entries = [];
  const dx = x1 - x0, dz = z1 - z0;
  const len = Math.hypot(dx, dz);
  const rotY = Math.atan2(dx, dz);
  const nPosts = Math.max(2, Math.round(len / 1.6));
  for (let i = 0; i <= nPosts; i++) {
    const t = i / nPosts;
    const px = x0 + dx * t, pz = z0 + dz * t;
    entries.push({ g: box(0.12, 1.05 + rng.sym(0.06), 0.12, [px, 0.52, pz], [rng.sym(0.03), rng.sym(0.2), rng.sym(0.03)]), m: 'oakDark' });
  }
  for (const hy of [0.42, 0.82]) {
    const rail = box(0.07, 0.09, len, [(x0 + x1) / 2, hy, (z0 + z1) / 2], [0, rotY, 0]);
    entries.push({ g: rail, m: 'planks' });
  }
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  // 碰撞：整段一条 OBB
  addCollider((x0 + x1) / 2, (z0 + z1) / 2, len / 2, 0.12, rotY + Math.PI / 2, 0, 1.1);
  return group;
}

/** 告示牌（木柱 + 斜顶 + 纸张） */
function makeNoticeBoard(rng, x, z, rotY) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.rotation.y = rotY;
  const entries = [];
  for (const s of [-1, 1]) {
    entries.push({ g: box(0.13, 1.9, 0.13, [s * 0.75, 0.95, 0]), m: 'oakDark' });
  }
  entries.push({ g: box(1.7, 1.0, 0.08, [0, 1.35, 0]), m: 'planks' });
  entries.push({ g: box(1.9, 0.08, 0.3, [0, 1.95, 0.06], [0.3, 0, 0]), m: 'planksDark' });
  // 纸张（多张，微倾斜）
  for (let i = 0; i < 4; i++) {
    const pw = rng.range(0.26, 0.36), ph = rng.range(0.34, 0.46);
    entries.push({
      g: box(pw, ph, 0.012, [-0.55 + i * 0.37 + rng.sym(0.04), 1.35 + rng.sym(0.18), 0.05], [0, 0, rng.sym(0.06)]),
      m: 'paper',
    });
  }
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  addCollider(x, z, 0.9, 0.2, rotY, 0, 1.9);
  return group;
}

/** 旗杆 + 波动旗帜 */
function makeFlagPole(rng, x, z, bannerMat, phase) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const entries = [];
  entries.push({ g: cyl(0.28, 0.36, 0.3, 8, [0, 0.15, 0]), m: 'stoneDark' });
  entries.push({ g: cyl(0.045, 0.07, 5.6, 7, [0, 2.8, 0]), m: 'oakDark' });
  entries.push({ g: sphere(0.08, 7, 6, [0, 5.62, 0]), m: 'brass' });
  const built = meshify(entries, (k) => materialForKey(k, materialRef));
  group.add(built);
  // 旗帜（分段平面，顶点波动动画）
  const flagGeo = new THREE.PlaneGeometry(1.5, 0.9, 10, 5);
  flagGeo.translate(0.75, 0, 0); // 左边缘为旗杆悬挂点
  const flag = new THREE.Mesh(flagGeo, bannerMat);
  flag.position.set(0.05, 5.0, 0);
  flag.castShadow = true;
  group.add(flag);
  const basePos = flagGeo.attributes.position.array.slice();
  onAnimate((t) => {
    const pos = flagGeo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const bx = basePos[i * 3], by = basePos[i * 3 + 1];
      const wave = Math.sin(bx * 4.2 - t * 5.5 + phase) * 0.09 * bx
        + Math.sin(by * 5.1 - t * 3.1 + phase * 2) * 0.03 * bx;
      pos.setZ(i, wave);
      pos.setY(i, by + Math.sin(bx * 3.0 - t * 4.0 + phase) * 0.03 * bx);
    }
    pos.needsUpdate = true;
    flagGeo.computeVertexNormals();
    flag.rotation.y = Math.sin(t * 0.7 + phase) * 0.25;
  });
  addCollider(x, z, 0.3, 0.3, 0, 0, 1);
  return group;
}

/** 稻草堆（噪声化圆锥 + 散草） */
function makeHaystack(rng, x, z, s = 1) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  const cone = new THREE.ConeGeometry(1.1 * s, 1.5 * s, 9, 3);
  noiseDisplace(cone, 0.13, 4.1);
  xform(cone, { pos: [0, 0.75 * s, 0] });
  const base = cyl(1.25 * s, 1.35 * s, 0.22 * s, 9, [0, 0.11 * s, 0]);
  const mesh = new THREE.Mesh(merge([cone, base]), materialRef.hay);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  group.add(mesh);
  addCollider(x, z, 1.2 * s, 1.2 * s, 0, 0, 1.4 * s);
  return group;
}

export function createProps(M, scene) {
  materialRef = M;
  const rng = new Rng(RNG_SEEDS.props);
  const layout = getLayout();
  const townGroup = new THREE.Group();
  townGroup.name = 'props';
  scene.add(townGroup);

  // ---- 水井 ----
  townGroup.add(makeWell(rng));

  // ---- 路灯 ----
  for (const lamp of layout.lamps) {
    townGroup.add(makeStreetLamp(rng, lamp.x, lamp.z, layout.lamps.indexOf(lamp)));
  }

  // ---- 酒馆前：旗杆 + 长凳 + 桶 ----
  const tavern = layout.buildings.find((b) => b.type === 'tavern');
  if (tavern) {
    const dir = frontDir(tavern), tan = tangentDir(tavern);
    const fx = tavern.cx + dir.x * (tavern.d / 2 + 2.8);
    const fz = tavern.cz + dir.y * (tavern.d / 2 + 2.8);
    townGroup.add(makeFlagPole(rng, fx, fz, M.bannerTavern, rng.range(0, 6)));
    townGroup.add(makeBench(rng,
      tavern.cx + dir.x * (tavern.d / 2 + 1.4) + tan.x * 2.4,
      tavern.cz + dir.y * (tavern.d / 2 + 1.4) + tan.y * 2.4,
      tavern.rotY));
    // 木桶 x3（沿切向排开，第三个倒置）
    for (let i = 0; i < 3; i++) {
      const bx = tavern.cx + dir.x * (tavern.d / 2 + 1.0) + tan.x * (-1.6 + i * 0.78);
      const bz = tavern.cz + dir.y * (tavern.d / 2 + 1.0) + tan.y * (-1.6 + i * 0.78);
      const g = new THREE.Group();
      g.position.set(bx, 0, bz);
      g.rotation.y = rng.range(0, 6);
      const built = meshify(makeBarrel(rng, { r: 0.34, h: 0.92 }), (k) => materialForKey(k, M));
      g.add(built);
      if (i === 2) { // 倒置桶
        g.rotation.z = Math.PI / 2;
        g.position.y = 0.35;
      }
      townGroup.add(g);
      addCollider(bx, bz, 0.4, 0.4, 0, 0, 1);
    }
  }

  // ---- 杂货铺前：货箱 + 蔬果摊 ----
  const grocery = layout.buildings.find((b) => b.type === 'grocery');
  if (grocery) {
    const dir = frontDir(grocery), tan = tangentDir(grocery);
    const px = grocery.cx + dir.x * (grocery.d / 2 + 1.8);
    const pz = grocery.cz + dir.y * (grocery.d / 2 + 1.8);
    // 货箱（两个并排，第三个叠放）
    const crateSpots = [
      { ox: -1.1, oy: 0, s: rng.range(0.55, 0.7) },
      { ox: -0.3, oy: 0, s: rng.range(0.5, 0.65) },
      { ox: -1.05, oy: 0.66, s: rng.range(0.42, 0.55) },
    ];
    for (const cs of crateSpots) {
      const g = new THREE.Group();
      g.position.set(px + tan.x * cs.ox, cs.oy, pz + tan.y * cs.ox);
      g.rotation.y = rng.range(0, 6);
      g.add(meshify([{ g: crateGeo(cs.s, rng), m: 'planksDark' }], (k) => materialForKey(k, M)));
      townGroup.add(g);
      addCollider(g.position.x, g.position.z, cs.s * 0.62, cs.s * 0.62, g.rotation.y, cs.oy, cs.oy + cs.s);
    }
    // 蔬果摊
    const stallX = px + dir.x * 1.0 + tan.x * 1.4, stallZ = pz + dir.y * 1.0 + tan.y * 1.4;
    const stall = new THREE.Group();
    stall.position.set(stallX, 0, stallZ);
    stall.rotation.y = grocery.rotY;
    const entries = [];
    entries.push({ g: box(1.5, 0.08, 0.8, [0, 0.85, 0]), m: 'planks' });
    for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
      entries.push({ g: box(0.08, 0.85, 0.08, [sx * 0.68, 0.42, sz2 * 0.34]), m: 'oakDark' });
    }
    // 水果（红/黄小球）与面包
    for (let i = 0; i < 9; i++) {
      const fx2 = -0.55 + (i % 5) * 0.28, fz2 = -0.16 + Math.floor(i / 5) * 0.3;
      entries.push({
        g: sphere(0.055, 6, 5, [fx2 + rng.sym(0.03), 0.94, fz2 + rng.sym(0.03)]),
        m: i % 3 === 0 ? 'fruitYellow' : 'fruitRed',
      });
    }
    for (let i = 0; i < 3; i++) {
      const bread = sphere(0.11, 7, 5, [0.42, 0.93, -0.2 + i * 0.22]);
      bread.scale(1.5, 0.7, 0.8);
      entries.push({ g: bread, m: 'bread' });
    }
    stall.add(meshify(entries, (k) => materialForKey(k, M)));
    townGroup.add(stall);
    addCollider(stallX, stallZ, 0.8, 0.45, grocery.rotY, 0, 0.95);
  }

  // ---- 马厩旁：干草堆 + L 形栅栏 + 马蹄铁挂桩 ----
  const stable = layout.buildings.find((b) => b.type === 'stable');
  if (stable) {
    const dir = frontDir(stable), tan = tangentDir(stable);
    const hx = stable.cx + dir.x * (stable.d / 2 + 3.0) + tan.x * 3.4;
    const hz = stable.cz + dir.y * (stable.d / 2 + 3.0) + tan.y * 3.4;
    townGroup.add(makeHaystack(rng, hx, hz, 1.1));
    townGroup.add(makeHaystack(rng, hx + tan.x * 2.6, hz + tan.y * 2.6, 0.8));
    // L 形栅栏：从门前切向延伸 5m，再向建筑方向折 4m
    const f0x = stable.cx + dir.x * (stable.d / 2 + 1.4) + tan.x * 1.0;
    const f0z = stable.cz + dir.y * (stable.d / 2 + 1.4) + tan.y * 1.0;
    const f1x = f0x - tan.x * 5.0, f1z = f0z - tan.y * 5.0;
    const f2x = f1x - dir.x * 4.0, f2z = f1z - dir.y * 4.0;
    townGroup.add(makeFenceRun(rng, f0x, f0z, f1x, f1z));
    townGroup.add(makeFenceRun(rng, f1x, f1z, f2x, f2z));
    // 马蹄铁挂桩
    const hsX = stable.cx + dir.x * (stable.d / 2 + 0.6) - tan.x * 2.6;
    const hsZ = stable.cz + dir.y * (stable.d / 2 + 0.6) - tan.y * 2.6;
    const postG = new THREE.Group();
    postG.position.set(hsX, 0, hsZ);
    const pe = [];
    pe.push({ g: box(0.12, 1.6, 0.12, [0, 0.8, 0]), m: 'oakDark' });
    pe.push({ g: box(0.7, 0.09, 0.09, [0.25, 1.5, 0]), m: 'oakDark' });
    const hs = makeHorseshoe(rng);
    for (const e of hs) {
      const g0 = e.g.clone();
      xform(g0, { pos: [0.5, 1.32, 0], rot: [Math.PI / 2, 0, 0] });
      pe.push({ g: g0, m: e.m });
    }
    postG.add(meshify(pe, (k) => materialForKey(k, M)));
    townGroup.add(postG);
    addCollider(hsX, hsZ, 0.15, 0.15, 0, 0, 1.6);
  }

  // ---- 仓库前：手推车 + 车上麻袋 ----
  const warehouse = layout.buildings.find((b) => b.type === 'warehouse');
  if (warehouse) {
    const dir = frontDir(warehouse);
    const cx2 = warehouse.cx + dir.x * (warehouse.d / 2 + 2.2);
    const cz2 = warehouse.cz + dir.y * (warehouse.d / 2 + 2.2);
    const cartG = new THREE.Group();
    cartG.position.set(cx2, 0, cz2);
    cartG.rotation.y = warehouse.rotY + 0.5;
    cartG.add(meshify(makeCart(rng), (k) => materialForKey(k, M)));
    townGroup.add(cartG);
    addCollider(cx2, cz2, 1.3, 1.0, cartG.rotation.y, 0, 1.3);
    // 车上麻袋
    const tan = tangentDir(warehouse);
    const sackG = new THREE.Group();
    sackG.position.set(cx2 - dir.x * 0.5 + tan.x * 0.3, 0.66, cz2 - dir.y * 0.5 + tan.y * 0.3);
    sackG.add(meshify(makeSack(rng, { s: 0.28 }), (k) => materialForKey(k, M)));
    townGroup.add(sackG);
  }

  // ---- 街道沿线：告示牌 / 长凳 ----
  const boardFrame = streetFrame(0.16);
  townGroup.add(makeNoticeBoard(rng,
    boardFrame.pos.x + boardFrame.nor.x * 3.7,
    boardFrame.pos.z + boardFrame.nor.z * 3.7,
    Math.atan2(-boardFrame.nor.x, -boardFrame.nor.z)));

  const benchFrame = streetFrame(0.70);
  townGroup.add(makeBench(rng,
    benchFrame.pos.x - benchFrame.nor.x * 3.4,
    benchFrame.pos.z - benchFrame.nor.z * 3.4,
    Math.atan2(benchFrame.nor.x, benchFrame.nor.z) + Math.PI / 2));

  // 散落的碎石/木屑（墙根）
  const rubble = [];
  for (const b of layout.buildings) {
    if (rng.chance(0.5)) continue;
    const dir = frontDir(b), tan = tangentDir(b);
    for (let i = 0; i < 4; i++) {
      const along = rng.sym(b.w / 2 - 0.5);
      const rx = b.cx + dir.x * (b.d / 2 + 0.4) + tan.x * along;
      const rz = b.cz + dir.y * (b.d / 2 + 0.4) + tan.y * along;
      const rg = new THREE.IcosahedronGeometry(rng.range(0.05, 0.14), 0);
      noiseDisplace(rg, 0.35, 7.7);
      xform(rg, { pos: [rx, 0.04, rz], rot: [rng.range(0, 3), rng.range(0, 3), rng.range(0, 3)], scale: [1, 0.5, 1] });
      rubble.push(rg);
    }
  }
  if (rubble.length) {
    const rm = new THREE.Mesh(merge(rubble), materialRef.stoneDark);
    rm.receiveShadow = true;
    townGroup.add(rm);
  }

  return { group: townGroup };
}