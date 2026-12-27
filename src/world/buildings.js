// ============================================================
// world/buildings.js —— 建筑装配模块
// 消费 layout.js 的槽位数据，用 buildingParts.js 构件组装：
// 基座/带洞墙体/木骨架/出挑二楼/山墙/瓦屋顶/烟囱/门窗/类型特异装饰
// 输出：LOD 建筑组、碰撞体、瓦片实例、烟雾发射点、窗光点、门锚点
// ============================================================

import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { Rng } from '../utils/random.js';
import { box, cyl, sphere, merge, xform, extrude, lathe } from '../utils/geo.js';
import { getLayout } from './layout.js';
import { registry, addCollider, localToWorld, onAnimate } from './registry.js';
import {
  wallWithHoles, windowParts, doorParts, roofTileField, thatchRoof,
  timberFraming, chimneyParts, balconyParts, awningParts, hangingSignParts,
  hoistParts, stallFenceParts, laundryParts, ladderParts,
} from './buildingParts.js';

const ROOF_COLORS = [PALETTE.roofTerracotta, PALETTE.roofSlate, PALETTE.roofBrown, PALETTE.roofDark, 0x8a4a28];
const PLASTER_KEYS = ['plasterCream', 'plasterOchre', 'plasterPink', 'plasterGrey', 'plasterWhite'];

/** 材质键解析（供 meshify / 其它模块复用） */
export function materialForKey(key, M) {
  switch (key) {
    case 'oakDark': return M.oakDark;
    case 'oakMid': return M.oakMid;
    case 'stone': return M.stone;
    case 'foundation': return M.foundation;
    case 'redBrick': return M.redBrick;
    case 'plasterCream': return M.plasterCream;
    case 'plasterOchre': return M.plasterOchre;
    case 'plasterPink': return M.plasterPink;
    case 'plasterGrey': return M.plasterGrey;
    case 'plasterWhite': return M.plasterWhite;
    case 'planks': return M.planks;
    case 'planksDark': return M.planksDark;
    case 'glass': return M.glass;
    case 'glassWarm': return M.glassWarm;
    case 'thatch': return M.thatch;
    case 'iron': return M.iron;
    case 'ironDark': return M.ironDark;
    case 'steel': return M.steel;
    case 'shutter': return M.oakGrey;
    case 'clothRed': return M.clothRed;
    case 'clothGreen': return M.clothGreen;
    case 'clothBlue': return M.clothBlue;
    case 'clothBeige': return M.clothBeige;
    case 'clothWhite': return M.clothWhite;
    case 'clothBrown': return M.clothBrown;
    case 'rope': return M.rope;
    case 'signBoard': return M.planks;
    case 'signEmblem': return M.ironDark;
    case 'bloomRed': return M.bloomRed;
    case 'bloomYellow': return M.bloomYellow;
    case 'bloomWhite': return M.bloomWhite;
    case 'leafSolid': return M.leafSolid;
    case 'water': return M.water;
    case 'hay': return M.hay;
    case 'pottery': return M.pottery;
    case 'potteryDark': return M.potteryDark;
    case 'interiorDark': return M.interiorDark;
    case 'coal': return M.coal;
    default: return M.plasterCream;
  }
}

/** 将构件列表按材质键合并成网格并加入组 */
function flushEntries(entries, group, M, opts = {}) {
  const byKey = new Map();
  for (const e of entries) {
    if (!e || !e.g) continue;
    if (!byKey.has(e.m)) byKey.set(e.m, []);
    byKey.get(e.m).push(e.g);
  }
  for (const [key, geos] of byKey) {
    const mat = materialForKey(key, M);
    const merged = geos.length === 1 ? geos[0] : merge(geos);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'b_' + key;
    const noShadow = key === 'glass' || key === 'glassWarm' || key === 'interiorDark';
    mesh.castShadow = !noShadow && opts.castShadow !== false;
    mesh.receiveShadow = !noShadow;
    group.add(mesh);
  }
}

function computeDoorSpec(slot, rng, w, hf0) {
  switch (slot.type) {
    case 'tavern':
      return { x: rng.sym(w * 0.16), w: rng.range(2.3, 2.7), h: Math.min(2.45, hf0 - 0.35), double: true };
    case 'grocery':
      return { x: rng.sym(w * 0.14), w: rng.range(1.7, 2.1), h: Math.min(2.3, hf0 - 0.35), double: rng.chance(0.6) };
    case 'warehouse':
      return { x: rng.sym(w * 0.08), w: rng.range(2.7, 3.2), h: Math.min(rng.range(2.7, 3.1), hf0 - 0.3), double: true, arch: rng.chance(0.45) };
    case 'stable':
      return { x: rng.sym(w * 0.08), w: rng.range(3.0, 3.6), h: Math.min(2.55, hf0 - 0.4), opening: true };
    default: {
      const arch = rng.chance(0.3);
      const dw = arch ? rng.range(1.0, 1.25) : rng.range(1.05, 1.4);
      return { x: rng.sym(Math.max(0.4, w / 2 - dw / 2 - 0.9)), w: dw, h: Math.min(2.15, hf0 - 0.35), arch };
    }
  }
}

/**
 * 创建单栋建筑（局部坐标，+z 为正面/街道方向）
 */
export function createBuilding(slot, M) {
  const rng = new Rng(slot.wallSeed);
  const { w, d, floors } = slot;
  const style = slot.style;
  const jettyOn = !!slot.jetty && floors >= 2;
  const jettyAmount = jettyOn ? slot.jettyAmount : 0;
  const plinthH = style === 'stone' ? 0.55 : 0.42;
  const wallT = 0.28;

  const floorHeights = [];
  for (let f = 0; f < floors; f++) {
    const fh = Array.isArray(slot.floorHeight) ? slot.floorHeight[f] : slot.floorHeight;
    floorHeights.push(fh ?? 2.8);
  }

  const plasterKey0 = rng.pick(PLASTER_KEYS);
  const plasterKey1 = rng.chance(0.45) ? rng.pick(PLASTER_KEYS) : plasterKey0;
  const roofKey = rng.pick(ROOF_COLORS);
  const thatchRoofOn = !jettyOn && floors === 1 && rng.chance(0.18);

  const group = new THREE.Group();
  group.name = 'building-' + slot.type;
  const entries = [];

  // ---------- 基座 ----------
  entries.push({ g: box(w + 0.36, plinthH, d + 0.36, [0, plinthH / 2, 0]), m: 'foundation' });

  // ---------- 门 ----------
  const door = computeDoorSpec(slot, rng, w, floorHeights[0]);
  door.x = Math.max(-w / 2 + door.w / 2 + 0.5, Math.min(w / 2 - door.w / 2 - 0.5, door.x));

  // ---------- 各层墙体洞口 ----------
  const floorsInfo = [];
  for (let f = 0; f < floors; f++) {
    const fw = f === 1 && jettyOn ? w + jettyAmount * 2 : w;
    const fd = f === 1 && jettyOn ? d + jettyAmount : d;
    const zShift = f === 1 && jettyOn ? jettyAmount * 0.5 : 0;
    let yBase = plinthH;
    for (let k = 0; k < f; k++) yBase += floorHeights[k];
    const hf = floorHeights[f];
    const holes = { front: [], back: [], left: [], right: [] };

    // 门洞（底层正面）
    if (f === 0) {
      holes.front.push({ x: door.x, y: door.h / 2, w: door.w, h: door.h, arch: !!door.arch });
    }
    // 酒馆二楼阳台门
    if (slot.type === 'tavern' && f === 1) {
      holes.front.push({ x: rng.sym(fw * 0.1), y: 1.12, w: 0.95, h: 1.95 });
    }

    // 窗洞
    const narrow = slot.type === 'house' && rng.chance(0.4);
    const mkWin = () => {
      const ww = narrow ? rng.range(0.55, 0.78) : rng.range(0.8, 1.1);
      const wh = Math.min(ww * rng.range(1.15, 1.4), hf - 1.0);
      return { w: ww, h: Math.max(0.55, wh) };
    };
    const placeRow = (list, span, n, face) => {
      for (let i = 0; i < n; i++) {
        const win = mkWin();
        let x = -span / 2 + (span * (i + 0.5)) / n + rng.sym(0.22);
        // 避开门洞
        if (f === 0 && face === 'front') {
          const dz = Math.abs(x - door.x);
          if (dz < door.w / 2 + win.w / 2 + 0.55) continue;
        }
        // 避开已放置
        if (list.some((h) => Math.abs(h.x - x) < (h.w + win.w) / 2 + 0.5)) continue;
        const y = hf * rng.range(0.5, 0.6);
        list.push({ x, y, w: win.w, h: win.h });
      }
    };
    const nFront = f === 0 ? Math.max(1, Math.round(fw / 3.0)) : Math.max(1, Math.round(fw / 2.5));
    placeRow(holes.front, fw - 1.2, nFront, 'front');
    const nBack = fw > 7 ? 2 : fw > 4 ? 1 : 0;
    placeRow(holes.back, fw - 1.2, nBack, 'back');
    const nSide = fd > 6.5 ? 2 : fd > 3.8 ? 1 : 0;
    placeRow(holes.left, fd - 1.2, nSide, 'left');
    placeRow(holes.right, fd - 1.2, nSide, 'right');

    floorsInfo.push({ fw, fd, zShift, yBase, hf, holes });
  }

  // ---------- 墙体 + 窗 + 门 ----------
  const wallXforms = (fi) => {
    const { fw, fd, zShift, yBase } = floorsInfo[fi];
    return {
      front: { rotY: 0, pos: [0, yBase, fd / 2 + zShift - wallT] },
      back: { rotY: Math.PI, pos: [0, yBase, -(fd / 2 + zShift) + wallT] },
      left: { rotY: Math.PI / 2, pos: [-fw / 2, yBase, zShift] },
      right: { rotY: -Math.PI / 2, pos: [fw / 2, yBase, zShift] },
    };
  };

  const applyWall = (g, wall, x, y) => {
    xform(g, { pos: [x, y, 0] });
    if (wall.rotY) xform(g, { rot: [0, wall.rotY, 0] });
    xform(g, { pos: wall.pos });
  };

  const warmLights = [];
  for (let f = 0; f < floors; f++) {
    const fi = floorsInfo[f];
    const wx = wallXforms(f);
    const wallKey = style === 'stone' ? 'stone' : (style === 'mixed' && f === 0 ? 'stone' : (f === 1 ? plasterKey1 : plasterKey0));

    for (const face of ['front', 'back', 'left', 'right']) {
      const g = wallWithHoles(face === 'front' || face === 'back' ? fi.fw : fi.fd, fi.hf, wallT, fi.holes[face]);
      applyWall(g, wx[face], 0, 0);
      entries.push({ g, m: wallKey });

      // 窗构件
      for (const ho of fi.holes[face]) {
        const isDoorHole = f === 0 && face === 'front'
          && Math.abs(ho.x - door.x) < 0.01
          && Math.abs(ho.y - door.h / 2) < 0.01
          && Math.abs(ho.w - door.w) < 0.01;
        if (isDoorHole) continue;
        const isBalconyDoor = slot.type === 'tavern' && f === 1 && face === 'front' && ho.h > 1.5;
        const warm = !isBalconyDoor && rng.chance(0.3);
        const parts = windowParts({
          w: ho.w, h: ho.h, rng,
          muntX: ho.w > 0.85 ? 2 : 1,
          muntY: rng.int(2, 4),
          shutters: !isBalconyDoor && rng.chance(0.2),
          shutterOpen: rng.range(0.5, 1.2),
          flowerBox: !isBalconyDoor && rng.chance(0.16),
          glassMat: warm ? 'glassWarm' : 'glass',
          sillMat: style === 'stone' ? 'stone' : 'planks',
        });
        for (const p of parts) {
          applyWall(p.g, wx[face], ho.x, ho.y);
          entries.push(p);
        }
        if (warm && face === 'front') {
          const wp = localToWorld(ho.x, fi.fd / 2 + fi.zShift, slot.cx, slot.cz, slot.rotY);
          warmLights.push({ pos: [wp[0], fi.yBase + ho.y, wp[1]], intensity: rng.range(0.5, 0.9) });
        }
      }
    }

    // 门（底层正面）
    if (f === 0) {
      const dp = doorParts({
        w: door.w, h: door.h, rng,
        arch: !!door.arch, double: !!door.double,
        openAngleL: 0, openAngleR: 0,
      });
      for (const p of dp) applyWall(p.g, wx.front, door.x, 0);
      entries.push(...dp);
      // 门外台阶石
      entries.push({ g: box(door.w + 0.7, plinthH * 0.9, 0.55, [door.x, plinthH * 0.45, d / 2 + 0.28]), m: 'stone' });
    }

    // 室内暗壳（不可进入建筑）
    if (slot.type !== 'blacksmith') {
      entries.push({
        g: box(fi.fw - 0.55, fi.hf - 0.1, fi.fd - 0.55, [0, fi.yBase + fi.hf / 2, fi.zShift]),
        m: 'interiorDark',
      });
    }
    // 楼层边带
    if (f > 0 || jettyOn) {
      entries.push({
        g: box(fi.fw + 0.14, 0.2, fi.fd + 0.14, [0, fi.yBase - 0.1, fi.zShift]),
        m: 'planksDark',
      });
    }
  }

  // 室内地板（稳定/仓库等敞开门可见）
  entries.push({ g: box(w - 0.5, 0.14, d - 0.5, [0, plinthH - 0.07, 0]), m: 'planks' });

  // ---------- 木骨架 ----------
  const skipZones = { front: [], back: [], left: [], right: [] };
  for (let f = 0; f < floors; f++) {
    skipZones.front.push(floorsInfo[f].holes.front);
    skipZones.back.push(floorsInfo[f].holes.back);
    skipZones.left.push(floorsInfo[f].holes.left);
    skipZones.right.push(floorsInfo[f].holes.right);
  }
  if (style !== 'stone') {
    entries.push(...timberFraming({
      w, d, floorHeights, plinthH, jetty: jettyOn, jettyAmount,
      rng, skipZones, style,
    }));
  }

  // ---------- 屋顶 ----------
  const wallTop = plinthH + floorHeights.reduce((a, b) => a + b, 0);
  const topInfo = floorsInfo[floors - 1];
  const ridgeAxis = rng.chance(0.72) ? 'x' : 'z';
  const overhang = 0.45, gableOver = 0.32;
  const halfSpan = (ridgeAxis === 'x' ? topInfo.fd : topInfo.fw) / 2 + overhang;
  const lengthX = ridgeAxis === 'x' ? topInfo.fw : topInfo.fd;
  const rise = halfSpan * slot.roofPitch;
  const roofY0 = wallTop - 0.12;
  const roofRot = ridgeAxis === 'z' ? Math.PI / 2 : 0;
  const zShiftTop = topInfo.zShift;

  if (thatchRoofOn) {
    const tp = thatchRoof({ halfSpan, rise, lengthX, y0: roofY0, rng });
    for (const e of tp) {
      xform(e.g, { rot: [0, roofRot, 0] });
      xform(e.g, { pos: [0, 0, zShiftTop] });
      entries.push(e);
    }
  } else {
    const rd = roofTileField({
      halfSpan, rise, lengthX, y0: roofY0,
      baseColor: new THREE.Color(roofKey), rng, gableOverhang: gableOver,
    });
    for (const e of [...rd.deck, ...rd.trim]) {
      xform(e.g, { rot: [0, roofRot, 0] });
      xform(e.g, { pos: [0, 0, zShiftTop] });
      entries.push(e);
    }
    // 瓦片 -> 全局实例收集器（世界矩阵）
    const bm = new THREE.Matrix4().compose(
      new THREE.Vector3(slot.cx, 0, slot.cz),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(0, slot.rotY, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    const offsetM = new THREE.Matrix4()
      .makeTranslation(0, 0, zShiftTop)
      .multiply(new THREE.Matrix4().makeRotationY(roofRot));
    const fullM = bm.clone().multiply(offsetM);
    for (const t of rd.tiles) {
      registry.tileInstances.push({ m: fullM.clone().multiply(t.m), c: t.c });
    }
  }

  // ---------- 山墙 ----------
  {
    const gableMat = style === 'stone' ? 'stone' : (floors >= 2 ? plasterKey1 : plasterKey0);
    const baseHalf = (ridgeAxis === 'x' ? topInfo.fd : topInfo.fw) / 2 + 0.08;
    const apexY = rise - 0.12 + 0.06;
    const shape = new THREE.Shape();
    shape.moveTo(-baseHalf, 0);
    shape.lineTo(baseHalf, 0);
    shape.lineTo(0, apexY);
    shape.closePath();
    const gableG = extrude(shape, wallT, { bevel: 0, curveSeg: 2, centered: false });
    const placements = ridgeAxis === 'x'
      ? [
          { rotY: Math.PI / 2, pos: [-topInfo.fw / 2, wallTop, zShiftTop] },
          { rotY: -Math.PI / 2, pos: [topInfo.fw / 2, wallTop, zShiftTop] },
        ]
      : [
          { rotY: 0, pos: [0, wallTop, topInfo.fd / 2 + zShiftTop - wallT] },
          { rotY: Math.PI, pos: [0, wallTop, -(topInfo.fd / 2 + zShiftTop) + wallT] },
        ];
    for (const pl of placements) {
      const g = gableG.clone();
      if (pl.rotY) xform(g, { rot: [0, pl.rotY, 0] });
      xform(g, { pos: pl.pos });
      entries.push({ g, m: gableMat });
    }
    // 山墙木装饰（中柱+斜撑）
    if (style !== 'stone') {
      for (const pl of placements) {
        const deco = [];
        deco.push(box(0.16, apexY, 0.14, [0, apexY / 2, wallT / 2 + 0.02]));
        for (const s of [-1, 1]) {
          const len = Math.hypot(baseHalf * 0.7, apexY * 0.7);
          deco.push(box(len, 0.12, 0.12, [s * baseHalf * 0.35, apexY * 0.38, wallT / 2 + 0.02], [0, 0, s * -Math.atan2(apexY * 0.7, baseHalf * 0.7)]));
        }
        deco.push(box(baseHalf * 1.6, 0.14, 0.14, [0, apexY * 0.42, wallT / 2 + 0.02]));
        for (const g0 of deco) {
          if (pl.rotY) xform(g0, { rot: [0, pl.rotY, 0] });
          xform(g0, { pos: pl.pos });
          entries.push({ g: g0, m: 'oakDark' });
        }
      }
    }
  }

  // ---------- 烟囱 ----------
  if (slot.chimney || rng.chance(0.5)) {
    const along = ridgeAxis === 'x' ? topInfo.fw : topInfo.fd;
    const cxL = rng.range(-along / 2 + 1.2, along / 2 - 1.2);
    const side = rng.chance(0.5) ? 1 : -1;
    const czL = side * halfSpan * rng.range(0.3, 0.55);
    const roofYat = roofY0 + rise * (1 - Math.abs(czL) / halfSpan);
    const yTop = roofYat + rng.range(0.75, 1.25);
    const cw = rng.range(0.8, 1.05);
    const { out, top } = chimneyParts({
      x: ridgeAxis === 'x' ? cxL : czL,
      z: ridgeAxis === 'x' ? czL + zShiftTop : cxL,
      yBase: wallTop - 1.7, yTop,
      w: cw, d: cw, mat: rng.chance(0.6) ? 'redBrick' : 'stone', rng,
    });
    entries.push(...out);
    // 烟雾发射点（世界坐标）
    const lx = ridgeAxis === 'x' ? cxL : czL;
    const lz = ridgeAxis === 'x' ? czL + zShiftTop : cxL;
    const wp = localToWorld(lx, lz, slot.cx, slot.cz, slot.rotY);
    registry.emitters.chimneys.push({ pos: [wp[0], top[1], wp[1]], strength: rng.range(0.5, 1.1) });
  }

  // ---------- 类型特异装饰 ----------
  const faceZ0 = d / 2; // 底层正面
  const faceZ1 = topInfo.fd / 2 + topInfo.zShift; // 顶层正面
  const baseY1 = floorsInfo[1]?.yBase ?? wallTop;

  if (slot.type === 'tavern') {
    // 二楼阳台
    const bw = Math.min(4.6, topInfo.fw - 1.0);
    const bal = balconyParts({ w: bw, depth: 1.0, y: baseY1, rng });
    for (const e of bal) { xform(e.g, { pos: [0, 0, faceZ1] }); entries.push(e); }
    // 悬挂酒杯招牌
    const sign = hangingSignParts({ armLen: 1.05, dropLen: 0.5, boardW: 0.85, boardH: 0.6, emblem: 'mug', rng });
    const signX = -topInfo.fw / 2 + 1.0;
    const signY = baseY1 + 1.15;
    for (const e of sign.static) { xform(e.g, { pos: [signX, signY, faceZ1] }); entries.push(e); }
    // 摆动招牌（独立 mesh + 动画）
    const swingGroup = new THREE.Group();
    swingGroup.position.set(signX, signY + sign.swing.pivot[1], faceZ1 + sign.swing.pivot[2]);
    const chainsMesh = new THREE.Mesh(sign.swing.chains, M.ironDark);
    const boardMesh = new THREE.Mesh(sign.swing.board, M.planks);
    boardMesh.castShadow = true;
    swingGroup.add(chainsMesh, boardMesh);
    group.add(swingGroup);
    const phase = rng.range(0, 7);
    onAnimate((t) => {
      swingGroup.rotation.z = Math.sin(t * 1.15 + phase) * 0.055 + Math.sin(t * 2.7 + phase) * 0.015;
    });
    // 山墙旗帜
    addBanner(group, M, {
      x: topInfo.fw / 2 - 0.8, y: baseY1 + topInfo.hf * 0.8, z: faceZ1 + 0.08,
      mat: M.bannerTavern, w: 0.72, h: 1.5, rng,
    });
  }

  if (slot.type === 'grocery') {
    // 布棚
    const aw = awningParts({ w: w * 0.74, depth: 1.75, y: 2.6, rng, clothKey: rng.chance(0.5) ? 'clothRed' : 'clothBeige' });
    for (const e of aw) { xform(e.g, { pos: [0, 0, faceZ0] }); entries.push(e); }
    // 木质柜台 + 商品
    const counterX = w * 0.24, counterZ = faceZ0 + 0.85;
    entries.push({ g: box(1.9, 0.1, 0.7, [counterX, plinthH + 0.95, counterZ]), m: 'planks' });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      entries.push({ g: box(0.09, 0.95, 0.09, [counterX + sx * 0.88, plinthH + 0.47, counterZ + sz * 0.28]), m: 'oakDark' });
    }
    entries.push({ g: box(1.8, 0.07, 0.6, [counterX, plinthH + 0.45, counterZ]), m: 'planksDark' });
    // 商品：面包/水果/陶罐
    for (let i = 0; i < 5; i++) {
      const gx = counterX - 0.7 + i * 0.35 + rng.sym(0.06);
      if (rng.chance(0.5)) {
        entries.push({ g: sphere(0.09, 7, 6, [gx, plinthH + 1.06, counterZ + rng.sym(0.15)]), m: 'bloomYellow' });
      } else {
        entries.push({ g: sphere(0.075, 7, 6, [gx, plinthH + 1.05, counterZ + rng.sym(0.15)]), m: rng.chance(0.5) ? 'bloomRed' : 'leafSolid' });
      }
    }
    // 展示架（靠墙）
    const shelfX = -w * 0.26, shelfZ = faceZ0 + 0.3;
    entries.push({ g: box(1.6, 0.06, 0.4, [shelfX, plinthH + 1.5, shelfZ]), m: 'planks' });
    entries.push({ g: box(1.6, 0.06, 0.4, [shelfX, plinthH + 0.95, shelfZ]), m: 'planks' });
    for (const sx of [-1, 1]) {
      entries.push({ g: box(0.08, 1.6, 0.08, [shelfX + sx * 0.76, plinthH + 0.8, shelfZ]), m: 'oakDark' });
    }
    for (let i = 0; i < 4; i++) {
      entries.push({ g: box(0.22, 0.18, 0.22, [shelfX - 0.6 + i * 0.4, plinthH + 1.62, shelfZ]), m: rng.chance(0.5) ? 'pottery' : 'planksDark' });
    }
    addCollider(...localToWorld(counterX, counterZ, slot.cx, slot.cz, slot.rotY), 1.0, 0.45, slot.rotY, 0, 1.6);
  }

  if (slot.type === 'house') {
    // 晾衣绳
    if (rng.chance(0.7)) {
      const lw = w * rng.range(0.45, 0.6);
      const la = laundryParts({ w: lw, y: rng.range(2.5, 3.0), rng });
      const lx = rng.sym(w * 0.2);
      for (const e of la) { xform(e.g, { pos: [lx, 0, faceZ0 + 0.12] }); entries.push(e); }
    }
    // 外部木梯
    if (rng.chance(0.5)) {
      const lad = ladderParts({ h: Math.min(wallTop * 0.85, 4.2), rng });
      const sx = rng.chance(0.5) ? 1 : -1;
      for (const e of lad) {
        xform(e.g, { rot: [0, sx > 0 ? -Math.PI / 2 : Math.PI / 2, 0] });
        xform(e.g, { pos: [sx * (w / 2 + 0.5), 0, rng.sym(d * 0.28)] });
        entries.push(e);
      }
    }
    // 门口花盆
    for (let i = 0; i < rng.int(1, 3); i++) {
      const px = door.x + rng.sign() * (door.w / 2 + 0.5 + rng.range(0, 0.5));
      const pot = lathe([[0.001, 0], [0.14, 0], [0.17, 0.06], [0.13, 0.24], [0.16, 0.28], [0.15, 0.32]], 9);
      xform(pot, { pos: [px, 0, faceZ0 + 0.45 + rng.sym(0.2)] });
      entries.push({ g: pot, m: 'pottery' });
      entries.push({ g: sphere(0.11, 6, 5, [px, 0.36, faceZ0 + 0.45]), m: 'leafSolid' });
      entries.push({ g: sphere(0.06, 6, 5, [px + rng.sym(0.06), 0.44, faceZ0 + 0.45 + rng.sym(0.05)]), m: rng.pick(['bloomRed', 'bloomYellow', 'bloomWhite']) });
    }
  }

  if (slot.type === 'warehouse') {
    // 吊装架
    const hp = hoistParts({ y: Math.min(3.6, floorHeights[0] - 0.4), reach: 1.5, rng });
    for (const e of hp) { xform(e.g, { pos: [door.x, 0, faceZ0] }); entries.push(e); }
    // 堆叠木箱
    const nCrate = rng.int(3, 6);
    for (let i = 0; i < nCrate; i++) {
      const s = rng.range(0.55, 0.85);
      const stackLevel = i < 2 ? 0 : 1;
      const cx2 = (rng.chance(0.5) ? 1 : -1) * (w / 2 + 0.6 + rng.range(0, 0.4));
      const cz2 = rng.sym(d * 0.35);
      const cg = crateGeo(s, rng);
      xform(cg, { pos: [cx2, s / 2 + stackLevel * s * 0.98, cz2], rot: [0, rng.range(0, 1.5), 0] });
      entries.push({ g: cg, m: 'planksDark' });
      addCollider(...localToWorld(cx2, cz2, slot.cx, slot.cz, slot.rotY), s * 0.6, s * 0.6, slot.rotY, 0, s + 0.4);
    }
  }

  if (slot.type === 'stable') {
    // 敞口栅栏
    const fence = stallFenceParts({ w: door.w - 0.25, depth: 0, rng });
    for (const e of fence) { xform(e.g, { pos: [door.x, plinthH, faceZ0 - 0.35] }); entries.push(e); }
    // 吊草滑轮
    const hp = hoistParts({ y: door.h + 0.45, reach: 0.75, rng });
    for (const e of hp) { xform(e.g, { pos: [door.x + door.w / 2 + 0.6, 0, faceZ0] }); entries.push(e); }
    // 饮马槽
    const tx = door.x + door.w / 2 + 1.7, tz = faceZ0 + 1.1;
    const trough = [];
    trough.push({ g: box(2.3, 0.1, 0.62, [tx, 0.12, tz]), m: 'oakDark' });
    for (const sz of [-1, 1]) trough.push({ g: box(2.3, 0.5, 0.08, [tx, 0.32, tz + sz * 0.27]), m: 'oakMid' });
    for (const sx of [-1, 1]) trough.push({ g: box(0.08, 0.5, 0.62, [tx + sx * 1.11, 0.32, tz]), m: 'oakMid' });
    trough.push({ g: box(2.14, 0.04, 0.46, [tx, 0.44, tz]), m: 'water' });
    for (const e of trough) entries.push(e);
    addCollider(...localToWorld(tx, tz, slot.cx, slot.cz, slot.rotY), 1.2, 0.35, slot.rotY, 0, 0.6);
    // 干草堆
    for (let i = 0; i < rng.int(1, 3); i++) {
      const hx = -w / 2 - rng.range(0.8, 1.6), hz = rng.sym(d * 0.4);
      const hg = box(rng.range(0.9, 1.3), rng.range(0.5, 0.7), rng.range(0.7, 1.0));
      noiseify(hg, 0.08);
      xform(hg, { pos: [hx, hg.parameters.height / 2, hz], rot: [0, rng.range(0, 3), 0] });
      entries.push({ g: hg, m: 'hay' });
    }
  }

  // ---------- 合并输出 ----------
  flushEntries(entries, group, M);
  // 暖光窗注册
  for (const wl of warmLights) registry.lightSpots.push(wl);

  // ---------- 碰撞体（地面层墙体分段，门洞可通行） ----------
  const rot = slot.rotY;
  const seg = (lx, lz, sw, sd, yMax = 3.8) => {
    const [wx, wz] = localToWorld(lx, lz, slot.cx, slot.cz, rot);
    addCollider(wx, wz, sw / 2, sd / 2, rot, 0, yMax);
  };
  seg(0, -d / 2 + wallT / 2, w, wallT);
  seg(-w / 2 + wallT / 2, 0, wallT, d);
  seg(w / 2 - wallT / 2, 0, wallT, d);
  {
    const leftEnd = door.x - door.w / 2 - 0.14;
    const rightStart = door.x + door.w / 2 + 0.14;
    if (leftEnd > -w / 2 + 0.35) seg((-w / 2 + leftEnd) / 2, d / 2 - wallT / 2, leftEnd + w / 2, wallT);
    if (w / 2 - 0.35 > rightStart) seg((rightStart + w / 2) / 2, d / 2 - wallT / 2, w / 2 - rightStart, wallT);
  }

  // ---------- LOD ----------
  const lod = new THREE.LOD();
  lod.position.set(slot.cx, 0, slot.cz);
  lod.rotation.y = rot;
  lod.addLevel(group, 0);
  // 远景代理：体块 + 屋顶三棱柱
  const proxyMatA = new THREE.MeshStandardMaterial({ color: 0xcbb99a, roughness: 0.95 });
  const proxyMatB = new THREE.MeshStandardMaterial({ color: roofKey, roughness: 0.9, flatShading: true });
  const proxy = new THREE.Group();
  const pb = new THREE.Mesh(new THREE.BoxGeometry(w, wallTop, d), proxyMatA);
  pb.position.y = wallTop / 2;
  proxy.add(pb);
  const tri = new THREE.Shape();
  const pHalf = (ridgeAxis === 'x' ? d : w) / 2 + 0.4;
  tri.moveTo(-pHalf, 0); tri.lineTo(pHalf, 0); tri.lineTo(0, rise); tri.closePath();
  const pg = extrude(tri, (ridgeAxis === 'x' ? w : d) + 0.6, { bevel: 0, curveSeg: 1, centered: false });
  pg.rotateY(ridgeAxis === 'x' ? Math.PI / 2 : 0);
  if (ridgeAxis === 'z') pg.rotateY(Math.PI / 2);
  const pm = new THREE.Mesh(pg, proxyMatB);
  pm.position.y = wallTop - 0.1;
  proxy.add(pm);
  lod.addLevel(proxy, 130);

  // ---------- userData：门锚点 ----------
  const doorPos = localToWorld(door.x, d / 2 + 1.0, slot.cx, slot.cz, rot);
  const frontDir = (() => {
    const [fx, fz] = localToWorld(door.x, d / 2 + 2.0, slot.cx, slot.cz, rot);
    const v = new THREE.Vector3(fx - slot.cx, 0, fz - slot.cz).normalize();
    return v;
  })();

  return {
    lod,
    userData: {
      type: slot.type, slot,
      doorPos: [doorPos[0], 0, doorPos[1]],
      frontDir,
      wallTop,
      faceZ0, faceZ1,
    },
  };
}

// ---------- 辅助 ----------

/** 旗帜（顶部悬挂，摆动动画） */
export function addBanner(parent, M, { x, y, z, mat, w = 0.72, h = 1.5, rng, rotY = 0 }) {
  const geo = new THREE.PlaneGeometry(w, h, 1, 4);
  geo.translate(0, -h / 2, 0); // 顶边为原点
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(x, y, z);
  mesh.rotation.y = rotY;
  mesh.castShadow = false;
  parent.add(mesh);
  const phase = rng.range(0, 7);
  onAnimate((t) => {
    mesh.rotation.x = Math.sin(t * 1.6 + phase) * 0.06 + Math.sin(t * 3.1 + phase * 2) * 0.02;
    mesh.rotation.z = Math.sin(t * 0.9 + phase) * 0.03;
  });
  return mesh;
}

/** 木箱几何（板条 + 边框加强筋） */
export function crateGeo(s, rng) {
  const parts = [box(s, s, s)];
  const t = s * 0.1;
  for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push(box(t, s * 1.01, t, [sy * (s / 2 - t / 2 + 0.005), 0, sz * (s / 2 - t / 2 + 0.005)]));
  }
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    parts.push(box(s * 1.01, t, t, [0, sx * (s / 2 - t / 2 + 0.005), sz * (s / 2 - t / 2 + 0.005)]));
  }
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) {
    parts.push(box(t, t, s * 1.01, [sx * (s / 2 - t / 2 + 0.005), sy * (s / 2 - t / 2 + 0.005), 0]));
  }
  // 斜撑（两面）
  const diag = Math.hypot(s, s) * 0.92;
  parts.push(box(diag, t * 0.8, t * 0.5, [0, 0, s / 2], [0, 0, Math.PI / 4]));
  parts.push(box(diag, t * 0.8, t * 0.5, [0, 0, -s / 2], [0, 0, -Math.PI / 4]));
  return merge(parts);
}

/** 几何体轻微噪声化（草堆等） */
export function noiseify(geo, amt) {
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const n = Math.sin(x * 12.9 + y * 7.3) * Math.cos(z * 9.1 + x * 4.7);
    pos.setXYZ(i, x * (1 + n * amt), y * (1 + n * amt * 0.6), z * (1 + n * amt));
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/**
 * 创建全镇建筑（铁匠铺由 blacksmith.js 单独处理）
 */
export function createTownBuildings(M, scene) {
  const layout = getLayout();
  const townGroup = new THREE.Group();
  townGroup.name = 'buildings';
  const built = [];
  for (const slot of layout.buildings) {
    if (slot.type === 'blacksmith') continue;
    const b = createBuilding(slot, M);
    townGroup.add(b.lod);
    built.push(b);
  }
  scene.add(townGroup);
  return { townGroup, built };
}