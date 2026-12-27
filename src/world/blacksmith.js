// ============================================================
// world/blacksmith.js —— 铁匠铺（街区核心建筑）
// 两层木石混合 10.5 x 8.5m：
//  - 室内：锻造炉(拱口+煤床+烟囱罩)、铁砧+木墩、皮革风箱+操纵杆、
//    淬火桶、旋转磨刀石、工作台+虎钳、工具架、武器架、储物架
//  - 背面露天锻造区：lean-to 棚 + 小炉 + 砧 + 矿石/铁锭货堆
//  - 正面：双开大门敞开、铁锤招牌(摆动)、门灯、山墙旗帜
//  - 注册：炉火/烟雾发射点、暖光点、家具碰撞体、瓦片实例
// ============================================================

import * as THREE from 'three';
import { RNG_SEEDS } from '../config.js';
import { Rng } from '../utils/random.js';
import { box, cyl, sphere, merge, xform, extrude, lathe, loft } from '../utils/geo.js';
import { meshify } from '../utils/meshify.js';
import { getLayout } from './layout.js';
import { registry, addCollider, localToWorld, onAnimate } from './registry.js';
import {
  wallWithHoles, windowParts, doorParts, roofTileField, timberFraming,
  chimneyParts, hangingSignParts,
} from './buildingParts.js';
import { makeLongsword, makeShield, makeHammer, makeTongs, makeFile, makeChisel, makeHelmet, makeIngot, makeOre, makeSwordBlank, makeToolRack } from './weapons.js';
import { addBanner, crateGeo, materialForKey } from './buildings.js';

const V3 = THREE.Vector3;

export function createBlacksmith(M, scene) {
  const layout = getLayout();
  const slot = layout.buildings.find((b) => b.type === 'blacksmith');
  const rng = new Rng(RNG_SEEDS.blacksmith);
  const { w, d, rotY, cx, cz } = slot;

  const group = new THREE.Group();
  group.name = 'blacksmith';
  group.position.set(cx, 0, cz);
  group.rotation.y = rotY;

  const entries = [];
  const plinthH = 0.5;
  const wallT = 0.3;
  const hf0 = 3.0, hf1 = 2.8;
  const wallTop = plinthH + hf0 + hf1;
  const jetty = 0.85;           // 二楼出挑
  const jettyAmt = 0.85;
  const forgeX = -2.2, forgeZ = -d / 2 + 1.05; // 锻造炉中心（靠后墙偏左）

  // 世界坐标换算
  const W = (lx, lz) => localToWorld(lx, lz, cx, cz, rotY);
  const seg = (lx, lz, sw, sd, yMax = 3.6) => {
    const [wx, wz] = W(lx, lz);
    addCollider(wx, wz, sw / 2, sd / 2, rotY, 0, yMax);
  };

  // ---------- 基座 ----------
  entries.push({ g: box(w + 0.4, plinthH, d + 0.4, [0, plinthH / 2, 0]), m: 'foundation' });

  // ---------- 墙体布局 ----------
  // 正面：中央大门(3.0 x 2.5) + 两侧窗；侧面/背面窗
  const doorW = 3.0, doorH = 2.5, doorX = 0;
  const frontHoles0 = [
    { x: doorX, y: doorH / 2, w: doorW, h: doorH, arch: false },
    { x: -w / 2 + 1.6, y: 1.75, w: 0.95, h: 1.25 },
    { x: w / 2 - 1.6, y: 1.75, w: 0.95, h: 1.25 },
  ];
  const backHoles0 = [
    { x: -2.6, y: 1.9, w: 0.8, h: 1.0 },
    { x: 2.9, y: 1.9, w: 0.8, h: 1.0 },
  ];
  const sideHoles0 = [
    { x: -1.2, y: 1.8, w: 0.85, h: 1.1 },
    { x: 1.6, y: 1.8, w: 0.85, h: 1.1 },
  ];
  // 二楼（出挑）
  const fw1 = w + jettyAmt * 2, fd1 = d + jettyAmt, zShift1 = jettyAmt * 0.5;
  const frontHoles1 = [
    { x: -fw1 / 2 + 1.5, y: 1.5, w: 0.9, h: 1.2 },
    { x: 0, y: 1.5, w: 0.9, h: 1.2 },
    { x: fw1 / 2 - 1.5, y: 1.5, w: 0.9, h: 1.2 },
  ];
  const backHoles1 = [
    { x: -2.4, y: 1.45, w: 0.8, h: 1.05 },
    { x: 2.4, y: 1.45, w: 0.8, h: 1.05 },
  ];
  const sideHoles1 = [
    { x: -1.0, y: 1.45, w: 0.8, h: 1.05 },
    { x: 1.0, y: 1.45, w: 0.8, h: 1.05 },
  ];

  const applyWall = (g, wall, x, y) => {
    xform(g, { pos: [x, y, 0] });
    if (wall.rotY) xform(g, { rot: [0, wall.rotY, 0] });
    xform(g, { pos: wall.pos });
  };

  // 一层石墙
  {
    const yBase = plinthH;
    const wx = {
      front: { rotY: 0, pos: [0, yBase, d / 2 - wallT] },
      back: { rotY: Math.PI, pos: [0, yBase, -d / 2 + wallT] },
      left: { rotY: Math.PI / 2, pos: [-w / 2, yBase, 0] },
      right: { rotY: -Math.PI / 2, pos: [w / 2, yBase, 0] },
    };
    const faces = [
      ['front', w, frontHoles0], ['back', w, backHoles0],
      ['left', d, sideHoles0], ['right', d, sideHoles0],
    ];
    for (const [face, span, holes] of faces) {
      const g = wallWithHoles(span, hf0, wallT, holes);
      applyWall(g, wx[face], 0, 0);
      entries.push({ g, m: 'stone' });
      // 窗构件（大门洞除外）
      for (const ho of holes) {
        if (face === 'front' && ho.h === doorH) continue;
        const parts = windowParts({
          w: ho.w, h: ho.h, rng, muntX: 2, muntY: 3,
          shutters: rng.chance(0.3), shutterOpen: rng.range(0.6, 1.2),
          flowerBox: false, glassMat: rng.chance(0.5) ? 'glassWarm' : 'glass',
          sillMat: 'stone',
        });
        for (const p of parts) {
          applyWall(p.g, wx[face], ho.x, ho.y);
          entries.push(p);
        }
        if (face === 'front' && rng.chance(0.6)) {
          const wp = W(ho.x, d / 2);
          registry.lightSpots.push({ pos: [wp[0], yBase + ho.y, wp[1]], intensity: 0.55 });
        }
      }
    }
    // 大门（双扇全开）
    const dp = doorParts({ w: doorW, h: doorH, rng, double: true, openAngleL: 1.85, openAngleR: 1.85 });
    for (const p of dp) applyWall(p.g, wx.front, doorX, 0);
    entries.push(...dp);
    // 门外台阶
    entries.push({ g: box(doorW + 0.9, plinthH * 0.92, 0.7, [doorX, plinthH * 0.46, d / 2 + 0.36]), m: 'stone' });
    // 大门石过梁
    entries.push({ g: box(doorW + 0.7, 0.3, wallT + 0.12, [doorX, plinthH + doorH + 0.15, d / 2 - wallT / 2]), m: 'stoneDark' });
  }

  // 二层木骨灰泥墙（出挑）
  {
    const yBase = plinthH + hf0;
    const wx = {
      front: { rotY: 0, pos: [0, yBase, fd1 / 2 + zShift1 - wallT] },
      back: { rotY: Math.PI, pos: [0, yBase, -(fd1 / 2 + zShift1) + wallT] },
      left: { rotY: Math.PI / 2, pos: [-fw1 / 2, yBase, zShift1] },
      right: { rotY: -Math.PI / 2, pos: [fw1 / 2, yBase, zShift1] },
    };
    const faces = [
      ['front', fw1, frontHoles1], ['back', fw1, backHoles1],
      ['left', fd1, sideHoles1], ['right', fd1, sideHoles1],
    ];
    for (const [face, span, holes] of faces) {
      const g = wallWithHoles(span, hf1, wallT, holes);
      applyWall(g, wx[face], 0, 0);
      entries.push({ g, m: 'plasterOchre' });
      for (const ho of holes) {
        const parts = windowParts({
          w: ho.w, h: ho.h, rng, muntX: 2, muntY: 2,
          shutters: rng.chance(0.35), shutterOpen: rng.range(0.4, 1.0),
          flowerBox: face === 'front' && rng.chance(0.4),
          glassMat: 'glassWarm', sillMat: 'planks',
        });
        for (const p of parts) {
          applyWall(p.g, wx[face], ho.x, ho.y);
          entries.push(p);
        }
      }
    }
    // 木骨架（外露）
    entries.push(...timberFraming({
      w, d, floorHeights: [hf0, hf1], plinthH, jetty: true, jettyAmount: jettyAmt,
      rng, skipZones: {
        front: [frontHoles0, frontHoles1], back: [backHoles0, backHoles1],
        left: [sideHoles0, sideHoles1], right: [sideHoles0, sideHoles1],
      },
      style: 'mixed',
    }));
    // 楼层边带
    entries.push({ g: box(fw1 + 0.14, 0.22, fd1 + 0.14, [0, yBase - 0.11, zShift1]), m: 'planksDark' });
    // 二楼楼板 + 暗壳
    entries.push({ g: box(fw1 - 0.5, 0.16, fd1 - 0.5, [0, yBase + 0.08, zShift1]), m: 'planks' });
    entries.push({ g: box(fw1 - 0.55, hf1 - 0.15, fd1 - 0.55, [0, yBase + hf1 / 2, zShift1]), m: 'interiorDark' });
  }

  // 一层室内地板 + 天花梁
  entries.push({ g: box(w - 0.5, 0.12, d - 0.5, [0, plinthH - 0.02, 0]), m: 'dirt' });
  for (let i = 0; i < 4; i++) {
    const z = -d / 2 + 1.2 + i * ((d - 2.4) / 3);
    entries.push({ g: box(w - 0.6, 0.2, 0.18, [0, plinthH + hf0 - 0.12, z]), m: 'oakDark' });
  }
  entries.push({ g: box(0.22, 0.24, d - 0.6, [0, plinthH + hf0 - 0.3, 0]), m: 'oakDark' });

  // ---------- 屋顶 ----------
  {
    const ridgeAxis = 'x';
    const overhang = 0.5, gableOver = 0.35;
    const halfSpan = fd1 / 2 + overhang;
    const lengthX = fw1;
    const rise = halfSpan * 0.62; // 陡坡但不过分
    const roofY0 = wallTop - 0.12;
    const rd = roofTileField({
      halfSpan, rise, lengthX, y0: roofY0,
      baseColor: new THREE.Color(0x5a4a3a), rng, gableOverhang: gableOver,
    });
    for (const e of [...rd.deck, ...rd.trim]) {
      xform(e.g, { pos: [0, 0, zShift1] });
      entries.push(e);
    }
    // 瓦片实例（世界矩阵）
    const bm = new THREE.Matrix4().compose(
      new V3(cx, 0, cz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, rotY, 0)),
      new V3(1, 1, 1),
    );
    const offsetM = new THREE.Matrix4().makeTranslation(0, 0, zShift1);
    const fullM = bm.clone().multiply(offsetM);
    for (const t of rd.tiles) {
      registry.tileInstances.push({ m: fullM.clone().multiply(t.m), c: t.c });
    }
    // 山墙（ridge 沿 x → 山墙在 ±x 两端，三角跨 z 向）
    const baseHalf = fd1 / 2 + 0.08;
    const apexY = rise - 0.06;
    const shape = new THREE.Shape();
    shape.moveTo(-baseHalf, 0); shape.lineTo(baseHalf, 0); shape.lineTo(0, apexY); shape.closePath();
    const gableG = extrude(shape, wallT, { bevel: 0, curveSeg: 2, centered: false });
    const gables = [
      { rotY: Math.PI / 2, pos: [-fw1 / 2, wallTop, zShift1] },
      { rotY: -Math.PI / 2, pos: [fw1 / 2, wallTop, zShift1] },
    ];
    for (const pl of gables) {
      const g = gableG.clone();
      if (pl.rotY) xform(g, { rot: [0, pl.rotY, 0] });
      xform(g, { pos: pl.pos });
      entries.push({ g, m: 'plasterOchre' });
      // 山墙木装饰
      const deco = [];
      deco.push(box(0.16, apexY * 0.95, 0.14, [0, apexY * 0.48, wallT / 2 + 0.02]));
      for (const s of [-1, 1]) {
        const len = Math.hypot(baseHalf * 0.65, apexY * 0.65);
        deco.push(box(len, 0.12, 0.12, [s * baseHalf * 0.32, apexY * 0.36, wallT / 2 + 0.02], [0, 0, s * -Math.atan2(apexY * 0.65, baseHalf * 0.65)]));
      }
      for (const g0 of deco) {
        if (pl.rotY) xform(g0, { rot: [0, pl.rotY, 0] });
        xform(g0, { pos: pl.pos });
        entries.push({ g: g0, m: 'oakDark' });
      }
    }
  }

  // ---------- 大烟囱（炉后，穿透屋顶） ----------
  {
    const cxL = forgeX;      // 与炉体/排烟管同轴
    const czL = forgeZ - 0.1;
    const { out, top } = chimneyParts({
      x: cxL, z: czL, yBase: wallTop - 2.4, yTop: wallTop + 1.6,
      w: 1.15, d: 1.0, mat: 'stone', rng,
    });
    entries.push(...out);
    const wp = W(cxL, czL);
    registry.emitters.chimneys.push({ pos: [wp[0], top[1], wp[1]], strength: 1.5 });
  }

  // ============================================================
  // 室内：锻造区
  // ============================================================

  // ---- 锻造炉 ----
  {
    const hw = 2.5, hd = 1.15, hh = 0.95;
    // 前板（带拱形炉口）
    const front = wallWithHoles(hw, hh, 0.28, [{ x: 0, y: 0.46, w: 0.95, h: 0.66, arch: true }]);
    xform(front, { pos: [forgeX, plinthH, forgeZ + hd / 2 - 0.28] });
    entries.push({ g: front, m: 'stone' });
    // 侧板/后板/炉台
    entries.push({ g: box(0.28, hh, hd, [forgeX - hw / 2 + 0.14, plinthH + hh / 2, forgeZ]), m: 'stone' });
    entries.push({ g: box(0.28, hh, hd, [forgeX + hw / 2 - 0.14, plinthH + hh / 2, forgeZ]), m: 'stone' });
    entries.push({ g: box(hw, hh, 0.24, [forgeX, plinthH + hh / 2, forgeZ - hd / 2 + 0.12]), m: 'stoneDark' });
    // 炉台石板
    entries.push({ g: box(hw + 0.16, 0.12, hd + 0.16, [forgeX, plinthH + hh + 0.06, forgeZ]), m: 'stoneDark' });
    // 煤床（发光）
    entries.push({ g: box(0.95, 0.18, 0.62, [forgeX, plinthH + 0.3, forgeZ + 0.05]), m: 'coal' });
    // 炉栅
    const grate = [];
    for (let i = 0; i < 5; i++) {
      grate.push(box(0.03, 0.03, 0.6, [forgeX - 0.4 + i * 0.2, plinthH + 0.2, forgeZ + 0.05]));
    }
    entries.push({ g: merge(grate), m: 'ironDark' });
    // 排烟罩（锥形放样）+ 管道
    const hood = loft([
      { y: 0, ring: [[-1.05, -0.5], [1.05, -0.5], [1.05, 0.5], [-1.05, 0.5]] },
      { y: 0.75, ring: [[-0.62, -0.3], [0.62, -0.3], [0.62, 0.3], [-0.62, 0.3]] },
      { y: 1.15, ring: [[-0.24, -0.24], [0.24, -0.24], [0.24, 0.24], [-0.24, 0.24]] },
    ], { capStart: false, capEnd: false });
    xform(hood, { pos: [forgeX, plinthH + hh + 0.12, forgeZ] });
    entries.push({ g: hood, m: 'ironDark' });
    const pipe = cyl(0.2, 0.22, wallTop + 1.4 - (plinthH + hh + 1.2), 8, [forgeX, (plinthH + hh + 1.2 + wallTop + 1.4) / 2, forgeZ - 0.1]);
    entries.push({ g: pipe, m: 'ironDark' });
    // 炉口火焰面片（闪烁动画）
    const fireQuad = new THREE.PlaneGeometry(0.85, 0.6);
    const fireMesh = new THREE.Mesh(fireQuad, M.fireBasic);
    fireMesh.position.set(forgeX, plinthH + 0.55, forgeZ + hd / 2 - 0.3);
    group.add(fireMesh);
    onAnimate((t) => {
      const f = 0.8 + Math.sin(t * 9.3) * 0.12 + Math.sin(t * 23.7) * 0.08;
      fireMesh.scale.set(f, 0.85 + Math.sin(t * 13.1) * 0.15, 1);
      fireMesh.material.opacity = 0.7 + Math.sin(t * 17.3) * 0.15;
    });
    // 炉火发射点（火星粒子）
    const fp = W(forgeX, forgeZ + 0.3);
    registry.emitters.furnace.push({ pos: [fp[0], plinthH + 0.75, fp[1]], radius: 0.4 });
    // 炉火暖光
    registry.lightSpots.push({ pos: [fp[0], plinthH + 0.8, fp[1]], intensity: 2.6, forge: true });
    // 炉旁煤堆
    const coalPile = sphere(0.4, 7, 5, [forgeX + hw / 2 + 0.55, plinthH + 0.18, forgeZ + 0.2]);
    coalPile.scale(1, 0.55, 1);
    entries.push({ g: coalPile, m: 'coal' });
    seg(forgeX, forgeZ, hw + 0.3, hd + 0.3, 1.4);
  }

  // ---- 铁砧 + 木墩 ----
  const anvilX = forgeX + 1.9, anvilZ = forgeZ + 2.3;
  {
    // 木墩
    const stump = lathe([
      [0.001, 0], [0.26, 0], [0.24, 0.18], [0.27, 0.34], [0.23, 0.5], [0.001, 0.5],
    ], 10);
    xform(stump, { pos: [anvilX, plinthH, anvilZ] });
    entries.push({ g: stump, m: 'woodRings' });
    entries.push({ g: xform(new THREE.TorusGeometry(0.245, 0.02, 5, 12), { pos: [anvilX, plinthH + 0.14, anvilZ], rot: [Math.PI / 2, 0, 0] }), m: 'ironDark' });
    entries.push({ g: xform(new THREE.TorusGeometry(0.25, 0.02, 5, 12), { pos: [anvilX, plinthH + 0.38, anvilZ], rot: [Math.PI / 2, 0, 0] }), m: 'ironDark' });
    // 砧体：侧影挤出 + 角锥
    const s = new THREE.Shape();
    const pts = [
      [-0.20, 0], [0.12, 0], [0.12, 0.045], [0.055, 0.055], [0.055, 0.085],
      [0.16, 0.085], [0.16, 0.15], [-0.24, 0.15], [-0.24, 0.105], [-0.09, 0.085], [-0.09, 0.055], [-0.20, 0.045],
    ];
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    const body = extrude(s, 0.17, { bevel: 0.008, bevelSeg: 1, curveSeg: 2 });
    xform(body, { pos: [anvilX, plinthH + 0.5, anvilZ], rot: [0, 0.3, 0] });
    entries.push({ g: body, m: 'iron' });
    // 角锥：沿砧体长轴（rotY 0.3 后 profile +x → (cos0.3, 0, -sin0.3)）
    const horn = cyl(0.004, 0.05, 0.19, 8, [0, 0, 0]);
    xform(horn, { pos: [anvilX + 0.21, plinthH + 0.6, anvilZ - 0.065], rot: [0, 0.3, -Math.PI / 2] });
    entries.push({ g: horn, m: 'steel' });
    seg(anvilX, anvilZ, 0.62, 0.62, 1.2);
  }

  // ---- 风箱（动画）----
  {
    const bx = forgeX - 2.0, bz = forgeZ + 0.5;
    // 矮凳
    entries.push({ g: box(0.85, 0.5, 0.6, [bx, plinthH + 0.25, bz]), m: 'oakDark' });
    // 风箱体（下板固定，上板动画）
    const bellows = new THREE.Group();
    bellows.position.set(bx, plinthH + 0.5, bz);
    const bottom = new THREE.Mesh(box(0.72, 0.05, 0.5), M.oakMid);
    bottom.position.y = 0.03;
    const topBoard = new THREE.Mesh(box(0.68, 0.05, 0.46), M.oakMid);
    topBoard.position.y = 0.2;
    topBoard.castShadow = true;
    const leatherSide = new THREE.Mesh(box(0.66, 0.16, 0.44), M.leatherDark);
    leatherSide.position.y = 0.115;
    bellows.add(bottom, topBoard, leatherSide);
    // 风管（朝炉子）
    const nozzle = new THREE.Mesh(cyl(0.028, 0.05, 0.75, 7), M.ironDark);
    nozzle.position.set(0.42, 0.12, -0.12);
    nozzle.rotation.z = -Math.PI / 2.4;
    nozzle.rotation.y = 0.5;
    bellows.add(nozzle);
    // 操纵杆
    const lever = new THREE.Mesh(cyl(0.02, 0.02, 0.7, 6), M.oakDark);
    lever.position.set(-0.3, 0.35, 0.2);
    lever.rotation.z = 0.35;
    bellows.add(lever);
    group.add(bellows);
    onAnimate((t) => {
      const s = Math.sin(t * 1.9);
      topBoard.position.y = 0.17 + s * 0.045;
      leatherSide.scale.y = 0.9 + s * 0.3;
      leatherSide.position.y = 0.1 + s * 0.02;
      lever.rotation.z = 0.35 + s * 0.12;
    });
    seg(bx, bz, 1.0, 0.75, 1.0);
  }

  // ---- 淬火桶 ----
  {
    const qx = anvilX + 1.35, qz = anvilZ + 0.35;
    const tub = lathe([
      [0.001, 0], [0.3, 0.02], [0.36, 0.15], [0.38, 0.35], [0.36, 0.52], [0.33, 0.56],
      [0.3, 0.56], [0.32, 0.5], [0.34, 0.35], [0.32, 0.16], [0.26, 0.05], [0.001, 0.04],
    ], 14);
    xform(tub, { pos: [qx, plinthH, qz] });
    entries.push({ g: tub, m: 'oakMid' });
    for (const hy of [0.12, 0.32, 0.5]) {
      const r = 0.365 + (hy === 0.32 ? 0.015 : 0);
      entries.push({ g: xform(new THREE.TorusGeometry(r, 0.018, 5, 16), { pos: [qx, plinthH + hy, qz], rot: [Math.PI / 2, 0, 0] }), m: 'ironDark' });
    }
    entries.push({ g: cyl(0.31, 0.31, 0.02, 14, [qx, plinthH + 0.46, qz]), m: 'water' });
    seg(qx, qz, 0.85, 0.85, 0.7);
  }

  // ---- 磨刀石（旋转动画）----
  {
    const gx = w / 2 - 1.5, gz = d / 2 - 1.6;
    // 木架
    entries.push({ g: box(0.9, 0.5, 0.5, [gx, plinthH + 0.25, gz]), m: 'oakDark' });
    entries.push({ g: box(0.12, 0.75, 0.12, [gx - 0.38, plinthH + 0.85, gz]), m: 'oakMid' });
    entries.push({ g: box(0.12, 0.75, 0.12, [gx + 0.38, plinthH + 0.85, gz]), m: 'oakMid' });
    // 砂轮（绕自身轴旋转）
    const wheel = new THREE.Mesh(cyl(0.3, 0.3, 0.09, 18), M.stoneDark);
    wheel.position.set(gx, plinthH + 1.05, gz);
    wheel.rotation.x = Math.PI / 2;
    wheel.castShadow = true;
    group.add(wheel);
    // 轴 + 曲柄
    const axle = new THREE.Mesh(cyl(0.025, 0.025, 0.95, 7), M.ironDark);
    axle.position.set(gx, plinthH + 1.05, gz);
    axle.rotation.x = Math.PI / 2;
    group.add(axle);
    const crank = new THREE.Group();
    crank.position.set(gx + 0.5, plinthH + 1.05, gz + 0.1);
    const crankArm = new THREE.Mesh(box(0.03, 0.22, 0.03), M.ironDark);
    crankArm.position.y = 0.11;
    const crankHandle = new THREE.Mesh(cyl(0.02, 0.02, 0.12, 6), M.oakDark);
    crankHandle.position.set(0, 0.2, 0.06);
    crankHandle.rotation.x = Math.PI / 2;
    crank.add(crankArm, crankHandle);
    group.add(crank);
    onAnimate((t, dt) => {
      wheel.rotation.y += dt * 1.5;
      crank.rotation.z -= dt * 1.5;
    });
    // 水槽（接磨浆水）
    entries.push({ g: box(0.5, 0.16, 0.34, [gx, plinthH + 0.56, gz + 0.42]), m: 'oakMid' });
    seg(gx, gz, 1.1, 0.7, 1.3);
  }

  // ---- 工作台 + 虎钳 + 工具 ----
  {
    const wx2 = w / 2 - 0.75, wz2 = -0.5;
    const rotB = Math.PI / 2; // 沿右墙
    // 台面
    entries.push({ g: box(0.75, 0.14, 2.6, [wx2, plinthH + 0.88, wz2]), m: 'planks' });
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) {
      entries.push({ g: box(0.1, 0.88, 0.1, [wx2 + sx * 0.28, plinthH + 0.44, wz2 + sz * 1.15]), m: 'oakDark' });
    }
    entries.push({ g: box(0.6, 0.08, 2.3, [wx2, plinthH + 0.3, wz2]), m: 'planksDark' });
    // 虎钳
    entries.push({ g: box(0.26, 0.2, 0.3, [wx2 - 0.22, plinthH + 1.05, wz2 - 0.9]), m: 'ironDark' });
    entries.push({ g: cyl(0.025, 0.025, 0.3, 6, [wx2 - 0.34, plinthH + 1.05, wz2 - 0.9], [0, 0, Math.PI / 2]), m: 'steel' });
    // 台上工具（锤/钳/锉/凿）
    const toolY = plinthH + 0.96;
    const h1 = merge(makeHammer(rng).map((e) => e.g));
    xform(h1, { pos: [wx2 - 0.1, toolY + 0.03, wz2 + 0.3], rot: [0, 0.8, Math.PI / 2 - 0.1] });
    entries.push({ g: h1, m: 'oakMid' });
    const h2 = merge(makeHammer(rng, { scale: 0.7 }).map((e) => e.g));
    xform(h2, { pos: [wx2 + 0.05, toolY + 0.02, wz2 + 0.62], rot: [0, -0.4, Math.PI / 2] });
    entries.push({ g: h2, m: 'oakMid' });
    const tongs1 = merge(makeTongs(rng, { len: 0.36 }).map((e) => e.g));
    xform(tongs1, { pos: [wx2 - 0.05, toolY + 0.02, wz2 - 0.2], rot: [Math.PI / 2, 0.3, 0] });
    entries.push({ g: tongs1, m: 'iron' });
    const file1 = merge(makeFile(rng).map((e) => e.g));
    xform(file1, { pos: [wx2 + 0.12, toolY + 0.015, wz2 - 0.45], rot: [Math.PI / 2, 0, 0.5] });
    entries.push({ g: file1, m: 'iron' });
    // 蜡烛（暖光）
    entries.push({ g: cyl(0.025, 0.03, 0.14, 7, [wx2 + 0.1, toolY + 0.07, wz2 + 1.0]), m: 'bloomWhite' });
    const candleFlame = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.09), M.fireBasic);
    candleFlame.position.set(wx2 + 0.1, toolY + 0.19, wz2 + 1.0);
    group.add(candleFlame);
    onAnimate((t) => {
      candleFlame.scale.y = 0.8 + Math.sin(t * 15.7) * 0.25;
      candleFlame.rotation.y = t * 2.1;
    });
    const cp = W(wx2 + 0.1, wz2 + 1.0);
    registry.lightSpots.push({ pos: [cp[0], toolY + 0.3, cp[1]], intensity: 0.8 });
    registry.emitters.candles.push({ pos: [cp[0], toolY + 0.2, cp[1]] });
    seg(wx2, wz2, 0.9, 2.8, 1.2);
  }

  // ---- 工具架（左墙）----
  {
    const rackX = -w / 2 + 0.35, rackZ = -1.2;
    const rack = makeToolRack(rng, { w: 1.7 });
    const rackMerged = merge(rack.map((e) => e.g));
    xform(rackMerged, { pos: [rackX, plinthH + 1.9, rackZ], rot: [0, Math.PI / 2, 0] });
    entries.push({ g: rackMerged, m: 'oakDark' });
    // 挂着的工具（钳 x3、锤 x2、凿）
    for (let i = 0; i < 3; i++) {
      const tg = merge(makeTongs(rng, { len: 0.4 }).map((e) => e.g));
      xform(tg, { pos: [rackX + 0.08, plinthH + 1.62, rackZ - 0.6 + i * 0.5], rot: [0.1, Math.PI / 2, 0.06] });
      entries.push({ g: tg, m: 'iron' });
    }
    for (let i = 0; i < 2; i++) {
      const hm = merge(makeHammer(rng, { scale: 0.85 }).map((e) => e.g));
      xform(hm, { pos: [rackX + 0.08, plinthH + 1.72, rackZ + 0.35 + i * 0.45], rot: [0, Math.PI / 2, Math.PI] });
      entries.push({ g: hm, m: 'oakMid' });
    }
    const ch = merge(makeChisel(rng).map((e) => e.g));
    xform(ch, { pos: [rackX + 0.08, plinthH + 1.68, rackZ + 0.78], rot: [0.12, Math.PI / 2, Math.PI - 0.1] });
    entries.push({ g: ch, m: 'steel' });
  }

  // ---- 武器架（右墙前部）----
  {
    const wrX = w / 2 - 0.45, wrZ = d / 2 - 2.6;
    // 立架
    entries.push({ g: box(0.1, 1.7, 0.1, [wrX, plinthH + 0.85, wrZ - 0.8]), m: 'oakDark' });
    entries.push({ g: box(0.1, 1.7, 0.1, [wrX, plinthH + 0.85, wrZ + 0.8]), m: 'oakDark' });
    entries.push({ g: box(0.08, 0.08, 1.7, [wrX, plinthH + 1.6, wrZ]), m: 'oakDark' });
    entries.push({ g: box(0.08, 0.08, 1.7, [wrX, plinthH + 0.9, wrZ]), m: 'oakDark' });
    // 倚墙的长剑 x2
    const sw1 = makeLongsword(rng, { scale: 1.0 });
    const sw2 = makeLongsword(rng, { scale: 0.8 });
    for (const src of [sw1, sw2]) {
      const base = src === sw1 ? { pos: [wrX - 0.25, plinthH + 0.05, wrZ - 0.5], rot: [0.12, 0, -0.22] } : { pos: [wrX - 0.3, plinthH + 0.05, wrZ + 0.1], rot: [0.1, 0, -0.26] };
      for (const e of src) {
        const g0 = e.g.clone();
        xform(g0, base);
        entries.push({ g: g0, m: e.m });
      }
    }
    // 挂盾
    const sh = makeShield(rng, { kind: 'round' });
    for (const e of sh) {
      const g0 = e.g.clone();
      xform(g0, { pos: [wrX - 0.1, plinthH + 1.15, wrZ + 0.75], rot: [0, Math.PI / 2, 0.1] });
      entries.push({ g: g0, m: e.m });
    }
    // 头盔搁板
    entries.push({ g: box(0.4, 0.06, 0.5, [wrX - 0.15, plinthH + 1.63, wrZ - 0.8]), m: 'oakDark' });
    const helm = makeHelmet(rng);
    for (const e of helm) {
      const g0 = e.g.clone();
      xform(g0, { pos: [wrX - 0.15, plinthH + 1.66, wrZ - 0.8], rot: [0, -0.6, 0] });
      entries.push({ g: g0, m: e.m });
    }
    //  unfinished 剑胚挂杆
    const blankBar = box(0.06, 0.06, 1.0, [wrX - 0.05, plinthH + 1.35, wrZ + 0.2]);
    entries.push({ g: blankBar, m: 'oakDark' });
    for (let i = 0; i < 2; i++) {
      const bl = makeSwordBlank(rng);
      for (const e of bl) {
        const g0 = e.g.clone();
        xform(g0, { pos: [wrX - 0.08, plinthH + 1.32 - 0.3, wrZ - 0.05 + i * 0.35], rot: [0, 0, 0.06] });
        entries.push({ g: g0, m: e.m });
      }
    }
    seg(wrX, wrZ, 0.5, 1.9, 1.8);
  }

  // ---- 储物架 + 矿石/铁锭（后右角）----
  {
    const sx = w / 2 - 1.1, sz = -d / 2 + 0.65;
    entries.push({ g: box(1.5, 0.07, 0.55, [sx, plinthH + 1.35, sz]), m: 'planks' });
    entries.push({ g: box(1.5, 0.07, 0.55, [sx, plinthH + 0.8, sz]), m: 'planks' });
    for (const s of [-1, 1]) {
      entries.push({ g: box(0.09, 1.45, 0.09, [sx + s * 0.7, plinthH + 0.72, sz]), m: 'oakDark' });
    }
    // 铁锭堆
    for (let i = 0; i < 4; i++) {
      const ing = makeIngot(rng);
      const g0 = ing[0].g.clone();
      xform(g0, { pos: [sx - 0.45 + i * 0.3, plinthH + 1.4, sz + (i % 2) * 0.12 - 0.06], rot: [0, rng.range(-0.3, 0.3), 0] });
      entries.push({ g: g0, m: 'iron' });
    }
    // 陶罐
    const pot = lathe([[0.001, 0], [0.1, 0], [0.14, 0.08], [0.12, 0.2], [0.08, 0.26], [0.09, 0.3]], 10);
    xform(pot, { pos: [sx + 0.5, plinthH + 0.84, sz] });
    entries.push({ g: pot, m: 'pottery' });
    // 矿石堆（地面）
    for (let i = 0; i < 5; i++) {
      const ore = makeOre(rng, { size: rng.range(0.09, 0.16) });
      const g0 = ore[0].g.clone();
      xform(g0, { pos: [sx - 0.9 + rng.sym(0.3), plinthH + 0.08, sz + 0.55 + rng.sym(0.25)] });
      entries.push({ g: g0, m: 'oreRock' });
    }
    seg(sx, sz, 1.7, 0.8, 1.6);
  }

  // ============================================================
  // 背面露天锻造区（lean-to 棚）
  // ============================================================
  {
    const shedW = 5.2, shedD = 3.0;
    const shedX = 1.6, shedZ = -d / 2 - shedD / 2 - 0.1;
    const postH = 2.3;
    // 立柱 x4
    for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
      const px = shedX + sx * (shedW / 2 - 0.25);
      const pz = shedZ + sz2 * (shedD / 2 - 0.25);
      entries.push({ g: box(0.18, postH, 0.18, [px, postH / 2, pz]), m: 'oakDark' });
      const wp = W(px, pz);
      addCollider(wp[0], wp[1], 0.14, 0.14, rotY, 0, postH);
    }
    // 顶梁 + 斜屋面（靠墙高、外侧低）
    entries.push({ g: box(shedW, 0.16, 0.16, [shedX, postH + 0.08, shedZ + shedD / 2 - 0.25]), m: 'oakDark' });
    entries.push({ g: box(shedW, 0.16, 0.16, [shedX, postH - 0.35, shedZ - shedD / 2 + 0.25]), m: 'oakDark' });
    for (let i = 0; i < 5; i++) {
      const rz = shedZ - shedD / 2 + 0.3 + i * ((shedD - 0.6) / 4);
      const ry = postH - 0.32 + (i / 4) * 0.45; // 外侧低、靠墙高
      entries.push({ g: box(0.12, 0.14, shedD * 0.28, [shedX - shedW / 2 + 0.4 + i * ((shedW - 0.8) / 4), ry, rz], [-0.14, 0, 0]), m: 'oakDark' });
    }
    const roofPanel = box(shedW + 0.3, 0.08, shedD + 0.4, [shedX, postH - 0.06, shedZ], [-0.135, 0, 0]);
    entries.push({ g: roofPanel, m: 'planksDark' });
    // 小炉（圆形石炉 + 管）
    const f2x = shedX - 1.4, f2z = shedZ - 0.2;
    const f2 = lathe([[0.001, 0], [0.55, 0], [0.58, 0.3], [0.5, 0.62], [0.3, 0.72], [0.001, 0.74]], 12);
    xform(f2, { pos: [f2x, 0, f2z] });
    entries.push({ g: f2, m: 'stoneDark' });
    entries.push({ g: cyl(0.24, 0.26, 0.1, 10, [f2x, 0.76, f2z]), m: 'coal' });
    entries.push({ g: cyl(0.09, 0.1, 1.6, 7, [f2x, 1.5, f2z]), m: 'ironDark' });
    const f2p = W(f2x, f2z);
    registry.emitters.furnace.push({ pos: [f2p[0], 0.95, f2p[1]], radius: 0.3 });
    registry.lightSpots.push({ pos: [f2p[0], 1.1, f2p[1]], intensity: 1.4, forge: true });
    // 第二砧（木墩 + 砧）
    const a2x = shedX + 0.6, a2z = shedZ + 0.3;
    const stump2 = cyl(0.22, 0.26, 0.45, 9, [a2x, 0.22, a2z]);
    entries.push({ g: stump2, m: 'woodRings' });
    const anvil2 = extrude((() => {
      const s2 = new THREE.Shape();
      const pts2 = [[-0.16, 0], [0.1, 0], [0.1, 0.04], [0.045, 0.05], [0.045, 0.075], [0.13, 0.075], [0.13, 0.13], [-0.19, 0.13], [-0.19, 0.09], [-0.07, 0.075], [-0.07, 0.05], [-0.16, 0.04]];
      s2.moveTo(pts2[0][0], pts2[0][1]);
      for (let i = 1; i < pts2.length; i++) s2.lineTo(pts2[i][0], pts2[i][1]);
      s2.closePath();
      return s2;
    })(), 0.14, { bevel: 0.006, bevelSeg: 1, curveSeg: 2 });
    xform(anvil2, { pos: [a2x, 0.45, a2z], rot: [0, -0.5, 0] });
    entries.push({ g: anvil2, m: 'iron' });
    // 货堆：木箱 + 麻袋 + 矿石
    const c1 = crateGeo(0.7, rng);
    xform(c1, { pos: [shedX + 1.9, 0.35, shedZ - 0.6], rot: [0, 0.4, 0] });
    entries.push({ g: c1, m: 'planksDark' });
    const c2 = crateGeo(0.55, rng);
    xform(c2, { pos: [shedX + 1.85, 0.98, shedZ - 0.55], rot: [0, -0.25, 0] });
    entries.push({ g: c2, m: 'planksDark' });
    const sackG = sphere(0.3, 7, 6, [shedX + 1.2, 0.26, shedZ + 0.9]);
    sackG.scale(1, 0.85, 1);
    entries.push({ g: sackG, m: 'sack' });
    for (let i = 0; i < 4; i++) {
      const ore = makeOre(rng, { size: rng.range(0.1, 0.18) });
      const g0 = ore[0].g.clone();
      xform(g0, { pos: [shedX - 0.2 + rng.sym(0.4), 0.1, shedZ + 1.0 + rng.sym(0.3)] });
      entries.push({ g: g0, m: 'oreRock' });
    }
    // 水桶
    const bucket = lathe([[0.001, 0], [0.16, 0.01], [0.19, 0.2], [0.17, 0.24]], 10);
    xform(bucket, { pos: [a2x + 0.7, 0, a2z + 0.5] });
    entries.push({ g: bucket, m: 'oakMid' });
    entries.push({ g: xform(new THREE.TorusGeometry(0.185, 0.012, 4, 12), { pos: [a2x + 0.7, 0.18, a2z + 0.5], rot: [Math.PI / 2, 0, 0] }), m: 'ironDark' });
  }

  // ============================================================
  // 招牌 / 旗帜 / 门灯
  // ============================================================
  {
    // 铁锤招牌（二楼正面，门与窗之间，摆动）
    const sign = hangingSignParts({ armLen: 1.15, dropLen: 0.55, boardW: 0.95, boardH: 0.68, emblem: 'hammer', rng });
    const signX = -2.45;
    const signY = plinthH + hf0 + 1.15;
    const signZ = fd1 / 2 + zShift1;
    for (const e of sign.static) { xform(e.g, { pos: [signX, signY, signZ] }); entries.push(e); }
    const swingGroup = new THREE.Group();
    swingGroup.position.set(signX, signY + sign.swing.pivot[1], signZ + sign.swing.pivot[2]);
    const chainsMesh = new THREE.Mesh(sign.swing.chains, M.ironDark);
    const boardMesh = new THREE.Mesh(sign.swing.board, M.planks);
    boardMesh.castShadow = true;
    swingGroup.add(chainsMesh, boardMesh);
    if (sign.swing.emblem) {
      const embMesh = new THREE.Mesh(sign.swing.emblem, M.ironDark);
      swingGroup.add(embMesh);
    }
    group.add(swingGroup);
    onAnimate((t) => {
      swingGroup.rotation.z = Math.sin(t * 1.05 + 1.3) * 0.06 + Math.sin(t * 2.9) * 0.015;
    });
    // 旗帜（二楼正面墙，窗间）
    addBanner(group, M, {
      x: 1.8, y: wallTop - 0.3, z: fd1 / 2 + zShift1 + 0.08,
      mat: M.bannerBlacksmith, w: 0.85, h: 1.7, rng,
    });
    // 门灯（右门柱旁）
    const lx = doorW / 2 + 0.55, lz = d / 2 + 0.18;
    entries.push({ g: box(0.06, 0.06, 0.4, [lx, plinthH + 2.5, lz - 0.15]), m: 'ironDark' });
    const lantern = [];
    lantern.push(box(0.16, 0.22, 0.16, [lx, plinthH + 2.3, lz + 0.05]));
    lantern.push(cyl(0.02, 0.14, 0.1, 4, [lx, plinthH + 2.46, lz + 0.05]));
    entries.push({ g: merge(lantern), m: 'ironDark' });
    const glow = new THREE.Mesh(box(0.1, 0.14, 0.1, [lx, plinthH + 2.3, lz + 0.05]), M.lanternGlow);
    group.add(glow);
    const lp = W(lx, lz + 0.05);
    registry.emitters.lanterns.push({ pos: [lp[0], plinthH + 2.3, lp[1]] });
    registry.lightSpots.push({ pos: [lp[0], plinthH + 2.35, lp[1]], intensity: 1.1 });
  }

  // ---------- 门洞碰撞分段 ----------
  {
    const leftEnd = doorX - doorW / 2 - 0.1;
    const rightStart = doorX + doorW / 2 + 0.1;
    if (leftEnd > -w / 2 + 0.3) seg((-w / 2 + leftEnd) / 2, d / 2 - wallT / 2, leftEnd + w / 2, wallT);
    if (w / 2 - 0.3 > rightStart) seg((rightStart + w / 2) / 2, d / 2 - wallT / 2, w / 2 - rightStart, wallT);
    seg(0, -d / 2 + wallT / 2, w, wallT);
    seg(-w / 2 + wallT / 2, 0, wallT, d);
    seg(w / 2 - wallT / 2, 0, wallT, d);
  }

  // ---------- 合并输出 ----------
  const built = meshify(entries, (key) => materialForKey(key, M));
  group.add(built);
  scene.add(group);

  // 交互热点（HUD）
  const dp2 = W(doorX, d / 2 + 1.6);
  registry.hotspots.push({ pos: [dp2[0], 1.6, dp2[1]], label: '铁匠铺 · The Blacksmith', radius: 3.5 });

  return { group, slot, userData: { doorPos: [dp2[0], 0, dp2[1]] } };
}
