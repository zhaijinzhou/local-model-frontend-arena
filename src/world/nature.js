// ============================================================
// world/nature.js —— 自然植被
// 秋季橡树（递归枝干 + 顶点色树冠）/ 枯树 / 灌木 / 野花实例 /
// 墙面藤蔓 / 南瓜 / 树桩
// 放置采用种子化拒绝采样：避开建筑 OBB、街道走廊、水井
// ============================================================

import * as THREE from 'three';
import { RNG_SEEDS, PALETTE } from '../config.js';
import { Rng } from '../utils/random.js';
import { box, cyl, sphere, merge, xform, lathe, noiseDisplace, paint } from '../utils/geo.js';
import { getLayout } from './layout.js';
import { streetCurve, halfWidth } from './street.js';
import { addCollider } from './registry.js';
import { registry } from './registry.js';

const LEAF_COLORS = [PALETTE.leafOrange, PALETTE.leafGold, PALETTE.leafRed, 0xc89030];

/** 构建一棵秋季橡树：返回 { trunk: BufferGeometry, canopy: BufferGeometry }（局部坐标，底面 y=0） */
function makeOak(rng, { height = 6.5, spread = 3.2 } = {}) {
  const trunkParts = [];
  const trunkH = height * 0.42;
  const trunkR = height * 0.045;
  // 树干（带板根）
  const profile = [
    [trunkR * 1.9, 0], [trunkR * 1.25, trunkH * 0.06], [trunkR, trunkH * 0.4],
    [trunkR * 0.82, trunkH * 0.75], [trunkR * 0.6, trunkH],
  ];
  trunkParts.push(lathe(profile, 8));
  // 主枝
  const nBranch = rng.int(4, 6);
  const branchTips = [];
  for (let i = 0; i < nBranch; i++) {
    const a = (i / nBranch) * Math.PI * 2 + rng.sym(0.6);
    const tilt = rng.range(0.5, 0.95); // 与竖直方向夹角
    const len = height * rng.range(0.3, 0.45);
    const bx = Math.cos(a), bz = Math.sin(a);
    // 枝干：从树干上部伸出
    const start = new THREE.Vector3(0, trunkH * rng.range(0.72, 0.98), 0);
    const dir = new THREE.Vector3(bx * Math.sin(tilt), Math.cos(tilt), bz * Math.sin(tilt)).normalize();
    const end = start.clone().add(dir.clone().multiplyScalar(len));
    // 用两段圆柱拼弯枝
    const mid = start.clone().add(dir.clone().multiplyScalar(len * 0.55)).add(new THREE.Vector3(0, len * 0.08, 0));
    const seg1 = tubeBetween(start, mid, trunkR * 0.42, trunkR * 0.3);
    const seg2 = tubeBetween(mid, end, trunkR * 0.3, trunkR * 0.14);
    trunkParts.push(seg1, seg2);
    branchTips.push(end);
    // 分叉小枝
    if (rng.chance(0.7)) {
      const a2 = a + rng.sym(1.2);
      const end2 = end.clone().add(new THREE.Vector3(Math.cos(a2) * len * 0.35, len * 0.22, Math.sin(a2) * len * 0.35));
      trunkParts.push(tubeBetween(end, end2, trunkR * 0.16, trunkR * 0.07));
      branchTips.push(end2);
    }
  }
  const trunk = merge(trunkParts);
  // 树冠：多个噪声位移球堆叠在枝梢周围，顶点色秋季混合
  const canopyParts = [];
  const nClumps = rng.int(5, 8);
  for (let i = 0; i < nClumps; i++) {
    const tip = branchTips[rng.int(0, branchTips.length - 1)];
    const r = spread * rng.range(0.32, 0.52);
    const g = new THREE.IcosahedronGeometry(r, 1);
    noiseDisplace(g, 0.22, 3.3 + i);
    xform(g, {
      pos: [tip.x + rng.sym(r * 0.4), tip.y + rng.sym(r * 0.3) + r * 0.25, tip.z + rng.sym(r * 0.4)],
      scale: [1, rng.range(0.72, 0.95), 1],
    });
    // 顶点色：树冠基色 + 斑块
    const base = new THREE.Color(LEAF_COLORS[rng.int(0, LEAF_COLORS.length - 1)]);
    const base2 = new THREE.Color(LEAF_COLORS[rng.int(0, LEAF_COLORS.length - 1)]);
    const mix = rng.range(0.25, 0.6);
    paint(g, (c, x, y, z) => {
      const t = 0.5 + 0.5 * Math.sin(x * 5.1 + z * 4.3 + y * 3.7);
      c.copy(base).lerp(base2, t * mix);
      // 顶部受光偏亮、底部偏暗
      const shade = 0.82 + 0.3 * ((y + r) / (2 * r));
      c.multiplyScalar(shade);
    });
    canopyParts.push(g);
  }
  // 中央大冠
  const crown = new THREE.IcosahedronGeometry(spread * 0.55, 1);
  noiseDisplace(crown, 0.2, 9.1);
  xform(crown, { pos: [0, height * 0.78, 0], scale: [1, 0.75, 1] });
  paint(crown, (c, x, y, z) => {
    c.set(LEAF_COLORS[0]).lerp(new THREE.Color(LEAF_COLORS[1]), 0.5 + 0.5 * Math.sin(x * 3.3 + z * 5.7));
    c.multiplyScalar(0.85 + 0.25 * ((y + spread) / (2 * spread)));
  });
  canopyParts.push(crown);
  return { trunk, canopy: merge(canopyParts, { useColor: true }) };
}

/** 两点间锥形圆柱（枝干段） */
function tubeBetween(a, b, rA, rB) {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const g = new THREE.CylinderGeometry(rB, rA, len, 6, 1);
  // 默认沿 Y；旋转到 a→b 方向
  const up = new THREE.Vector3(0, 1, 0);
  const q = new THREE.Quaternion().setFromUnitVectors(up, dir.clone().normalize());
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  const m = new THREE.Matrix4().compose(mid, q, new THREE.Vector3(1, 1, 1));
  g.applyMatrix4(m);
  return g;
}

/** 枯树：主干 + 光秃岔枝 */
function makeDeadTree(rng, { height = 4.5 } = {}) {
  const parts = [];
  const trunkH = height * 0.55;
  const trunkR = height * 0.035;
  parts.push(lathe([[trunkR * 1.7, 0], [trunkR, trunkH * 0.5], [trunkR * 0.55, trunkH]], 7));
  const nB = rng.int(4, 7);
  for (let i = 0; i < nB; i++) {
    const a = (i / nB) * Math.PI * 2 + rng.sym(0.8);
    const tilt = rng.range(0.7, 1.25);
    const len = height * rng.range(0.28, 0.45);
    const start = new THREE.Vector3(0, trunkH * rng.range(0.55, 0.98), 0);
    const dir = new THREE.Vector3(Math.cos(a) * Math.sin(tilt), Math.cos(tilt), Math.sin(a) * Math.sin(tilt)).normalize();
    const end = start.clone().add(dir.clone().multiplyScalar(len));
    parts.push(tubeBetween(start, end, trunkR * 0.35, trunkR * 0.08));
    if (rng.chance(0.6)) {
      const end2 = end.clone().add(new THREE.Vector3(rng.sym(0.5), rng.range(0.3, 0.8), rng.sym(0.5)).multiplyScalar(len * 0.4));
      parts.push(tubeBetween(end, end2, trunkR * 0.1, trunkR * 0.03));
    }
  }
  return merge(parts);
}

/** 灌木：2~3 个噪声球 */
function makeBush(rng, { s = 0.55 } = {}) {
  const parts = [];
  const n = rng.int(2, 3);
  for (let i = 0; i < n; i++) {
    const g = new THREE.IcosahedronGeometry(s * rng.range(0.6, 1.0), 1);
    noiseDisplace(g, 0.25, 4.4 + i * 2.2);
    xform(g, { pos: [rng.sym(s * 0.5), s * rng.range(0.4, 0.7), rng.sym(s * 0.5)], scale: [1, 0.8, 1] });
    paint(g, (c, x, y, z) => {
      c.set(PALETTE.leafOrange).lerp(new THREE.Color(PALETTE.grassGreen), rng.chance(0.5) ? 0.3 : 0.05);
      c.multiplyScalar(0.75 + 0.3 * ((y + s) / (2 * s)));
    });
    parts.push(g);
  }
  return merge(parts, { useColor: true });
}

/** 南瓜：压扁噪声球 + 瓜蒂 */
function makePumpkin(rng) {
  const r = rng.range(0.14, 0.22);
  const g = new THREE.SphereGeometry(r, 10, 8);
  g.scale(1.15, 0.78, 1.15);
  // 瓜棱
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const a = Math.atan2(z, x);
    const ridge = 1 + 0.06 * Math.cos(a * 8);
    pos.setX(i, x * ridge);
    pos.setZ(i, z * ridge);
  }
  g.computeVertexNormals();
  const stem = cyl(0.018, 0.03, 0.09, 5, [0, r * 0.8, 0], [rng.sym(0.3), 0, rng.sym(0.3)]);
  return [
    { g, m: 'fruitYellow' },
    { g: stem, m: 'barkDead' },
  ];
}

export function createNature(M, scene) {
  const rng = new Rng(RNG_SEEDS.nature);
  const layout = getLayout();
  const group = new THREE.Group();
  group.name = 'nature';
  scene.add(group);

  // ---------- 采样工具 ----------
  const streetSamples = [];
  for (let i = 0; i <= 60; i++) streetSamples.push(streetCurve.getPoint(i / 60));
  const distToStreet = (x, z) => {
    let d = Infinity;
    for (const p of streetSamples) {
      const dd = Math.hypot(x - p.x, z - p.z);
      if (dd < d) d = dd;
    }
    return d;
  };
  const insideBuilding = (x, z, pad = 2.2) => {
    for (const b of layout.buildings) {
      const dx = x - b.cx, dz = z - b.cz;
      const lx = dx * Math.cos(b.rotY) - dz * Math.sin(b.rotY);
      const lz = dx * Math.sin(b.rotY) + dz * Math.cos(b.rotY);
      if (Math.abs(lx) < b.w / 2 + pad && Math.abs(lz) < b.d / 2 + pad) return true;
    }
    // 铁匠铺背面棚子区域
    return false;
  };
  const nearWell = (x, z) => Math.hypot(x - layout.well.x, z - layout.well.z) < 4.5;
  const spotOK = (x, z, pad = 2.2, streetPad = halfWidth + 1.6) =>
    distToStreet(x, z) > streetPad && !insideBuilding(x, z, pad) && !nearWell(x, z);

  // ---------- 橡树（街区边缘与空地） ----------
  const oakTrunks = [], oakCanopies = [];
  let placed = 0, guard = 0;
  const treeSpots = [];
  while (placed < 16 && guard++ < 600) {
    // 在街区范围内采样，偏好边缘
    const x = rng.sym(44), z = rng.sym(52);
    const edgeBias = Math.max(Math.abs(x) / 44, Math.abs(z) / 52);
    if (rng.chance(0.4) && edgeBias < 0.55) continue; // 40% 拒绝中心区
    if (!spotOK(x, z, 2.6)) continue;
    let tooClose = false;
    for (const t of treeSpots) if (Math.hypot(x - t[0], z - t[1]) < 6.5) { tooClose = true; break; }
    if (tooClose) continue;
    treeSpots.push([x, z]);
    const height = rng.range(5.2, 8.5);
    const { trunk, canopy } = makeOak(rng, { height, spread: height * rng.range(0.42, 0.55) });
    const rotY = rng.range(0, Math.PI * 2);
    xform(trunk, { rot: [0, rotY, 0] });
    xform(canopy, { rot: [0, rotY, 0] });
    xform(trunk, { pos: [x, 0, z] });
    xform(canopy, { pos: [x, 0, z] });
    oakTrunks.push(trunk);
    oakCanopies.push(canopy);
    addCollider(x, z, 0.4, 0.4, 0, 0, 2);
    placed++;
  }
  if (oakTrunks.length) {
    const tm = new THREE.Mesh(merge(oakTrunks), M.trunk);
    tm.castShadow = true; tm.receiveShadow = true;
    group.add(tm);
    const cm = new THREE.Mesh(merge(oakCanopies), M.canopy);
    cm.castShadow = true;
    group.add(cm);
  }

  // ---------- 枯树（2~3 棵） ----------
  const deadTrunks = [];
  let dPlaced = 0; guard = 0;
  while (dPlaced < 3 && guard++ < 300) {
    const x = rng.sym(40), z = rng.sym(48);
    if (!spotOK(x, z, 2.0)) continue;
    const dt = makeDeadTree(rng, { height: rng.range(3.6, 5.5) });
    xform(dt, { rot: [0, rng.range(0, 6), 0], pos: [x, 0, z] });
    deadTrunks.push(dt);
    dPlaced++;
  }
  if (deadTrunks.length) {
    const dm = new THREE.Mesh(merge(deadTrunks), M.barkDead);
    dm.castShadow = true;
    group.add(dm);
  }

  // ---------- 灌木 ----------
  const bushGeos = [];
  let bPlaced = 0; guard = 0;
  while (bPlaced < 26 && guard++ < 500) {
    const x = rng.sym(46), z = rng.sym(54);
    if (distToStreet(x, z) < halfWidth + 0.8) continue;
    if (insideBuilding(x, z, 0.8)) continue;
    const bg = makeBush(rng, { s: rng.range(0.4, 0.85) });
    xform(bg, { rot: [0, rng.range(0, 6), 0], pos: [x, 0, z] });
    bushGeos.push(bg);
    bPlaced++;
  }
  if (bushGeos.length) {
    const bm = new THREE.Mesh(merge(bushGeos), M.canopy);
    bm.castShadow = true; bm.receiveShadow = true;
    group.add(bm);
  }

  // ---------- 野花（InstancedMesh 交叉面片） ----------
  const flowerVariants = [
    { mat: M.flowerYellow, count: 90 },
    { mat: M.flowerRed, count: 60 },
    { mat: M.flowerPurple, count: 70 },
  ];
  // 十字面片几何
  const quadA = new THREE.PlaneGeometry(0.34, 0.3);
  quadA.translate(0, 0.15, 0);
  const quadB = quadA.clone();
  xform(quadB, { rot: [0, Math.PI / 2, 0] });
  const flowerGeo = merge([quadA, quadB]);
  for (const v of flowerVariants) {
    const inst = new THREE.InstancedMesh(flowerGeo, v.mat, v.count);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    let n = 0, guard2 = 0;
    while (n < v.count && guard2++ < v.count * 12) {
      const x = rng.sym(44), z = rng.sym(52);
      const ds = distToStreet(x, z);
      if (ds < halfWidth + 0.4 || ds > halfWidth + 9) continue; // 路边草地
      if (insideBuilding(x, z, 0.5)) continue;
      const s = rng.range(0.7, 1.5);
      e.set(0, rng.range(0, Math.PI * 2), 0);
      q.setFromEuler(e);
      m4.compose(new THREE.Vector3(x, 0, z), q, new THREE.Vector3(s, s, s));
      inst.setMatrixAt(n, m4);
      n++;
    }
    inst.count = n;
    inst.instanceMatrix.needsUpdate = true;
    inst.castShadow = false;
    inst.receiveShadow = false;
    group.add(inst);
  }

  // ---------- 墙面藤蔓（选几栋建筑） ----------
  const vineGeos = [];
  const candidates = layout.buildings.filter((b) => b.type === 'house' || b.type === 'tavern');
  let vPlaced = 0;
  for (const b of candidates) {
    if (vPlaced >= 5) break;
    if (!rng.chance(0.45)) continue;
    const dir = new THREE.Vector2(Math.sin(b.rotY), Math.cos(b.rotY));
    const tan = new THREE.Vector2(dir.y, -dir.x);
    const side = rng.sign();
    // 沿侧墙爬
    const wallC = new THREE.Vector3(
      b.cx + side * dir.x * (b.w / 2) * 0 + tan.x * side * (b.w / 2),
      0,
      b.cz + tan.y * side * (b.w / 2),
    );
    // 墙面法线方向 = ±tan
    const nx = tan.x * side, nz = tan.y * side;
    const vines = [];
    const nV = rng.int(3, 5);
    for (let i = 0; i < nV; i++) {
      const along = rng.sym(b.d / 2 - 0.6);
      const h = rng.range(1.2, Math.min(3.2, b.floors * 2.6));
      const px = wallC.x + dir.x * along + nx * 0.12;
      const pz = wallC.z + dir.y * along + nz * 0.12;
      // 藤蔓主干（细长三角柱）
      vines.push(box(0.05, h, 0.05, [px, h / 2, pz], [rng.sym(0.06), 0, rng.sym(0.06)]));
      // 叶片簇
      const nLeaf = rng.int(6, 10);
      for (let j = 0; j < nLeaf; j++) {
        const ly = rng.range(0.2, h);
        const lx2 = px + rng.sym(0.3) + nx * rng.range(0.02, 0.1);
        const lz2 = pz + rng.sym(0.3) + nz * rng.range(0.02, 0.1);
        const leaf = new THREE.PlaneGeometry(rng.range(0.12, 0.22), rng.range(0.1, 0.18));
        xform(leaf, { pos: [lx2, ly, lz2], rot: [rng.sym(0.6), rng.range(0, 6), rng.sym(0.6)] });
        paint(leaf, (c) => c.set(PALETTE.leafOrange).lerp(new THREE.Color(PALETTE.leafRed), rng.range(0, 0.7)).multiplyScalar(rng.range(0.8, 1.1)));
        vines.push(leaf);
      }
    }
    vineGeos.push(merge(vines, { useColor: true }));
    vPlaced++;
  }
  if (vineGeos.length) {
    const vm = new THREE.Mesh(merge(vineGeos), M.canopy);
    vm.castShadow = true;
    group.add(vm);
  }

  // ---------- 南瓜（马厩干草堆旁 + 杂货铺边） ----------
  const pumpkinEntries = [];
  const stable = layout.buildings.find((b) => b.type === 'stable');
  if (stable) {
    const dir = new THREE.Vector2(Math.sin(stable.rotY), Math.cos(stable.rotY));
    const tan = new THREE.Vector2(dir.y, -dir.x);
    const px = stable.cx + dir.x * (stable.d / 2 + 2.4) + tan.x * 1.8;
    const pz = stable.cz + dir.y * (stable.d / 2 + 2.4) + tan.y * 1.8;
    for (let i = 0; i < 5; i++) {
      const pr = makePumpkin(rng);
      const ox = rng.sym(0.7), oz = rng.sym(0.7);
      for (const e of pr) {
        const g0 = e.g.clone();
        xform(g0, { pos: [px + ox, 0.12, pz + oz], rot: [0, rng.range(0, 6), 0] });
        pumpkinEntries.push({ g: g0, m: e.m });
      }
    }
  }
  if (pumpkinEntries.length) {
    // 分组合并
    const byKey = new Map();
    for (const e of pumpkinEntries) {
      if (!byKey.has(e.m)) byKey.set(e.m, []);
      byKey.get(e.m).push(e.g);
    }
    for (const [key, geos] of byKey) {
      const mesh = new THREE.Mesh(merge(geos), key === 'fruitYellow' ? M.fruitYellow : M.barkDead);
      mesh.castShadow = true;
      group.add(mesh);
    }
  }

  // ---------- 树桩（林地边缘） ----------
  const stumpGeos = [];
  for (let i = 0; i < 6; i++) {
    const x = rng.sym(42), z = rng.sym(50);
    if (!spotOK(x, z, 1.6)) continue;
    const r = rng.range(0.25, 0.45);
    const st = lathe([[r * 1.3, 0], [r, 0.08], [r * 0.95, 0.4], [r * 0.8, 0.44]], 8);
    noiseDisplace(st, 0.1, 5.5);
    xform(st, { pos: [x, 0, z] });
    stumpGeos.push(st);
  }
  if (stumpGeos.length) {
    const sm = new THREE.Mesh(merge(stumpGeos), M.trunk);
    sm.castShadow = true; sm.receiveShadow = true;
    group.add(sm);
  }

  // 注册到场景
  return { group, treeSpots };
}