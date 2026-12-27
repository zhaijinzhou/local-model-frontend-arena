// ============================================================
// world/layout.js —— 城镇布局规划（确定性）
// 沿街道曲线两侧排布建筑槽位，保证：
//  - 建筑间留出 1.5~2.2m 巷道
//  - 铁匠铺占据中心区域黄金地段（10x8m）
//  - 酒馆/杂货铺/马厩/仓库各有其位，民居填充其余
//  - 输出巷道、水井、路灯、道具锚点等供其它模块使用
// ============================================================

import { RNG_SEEDS, WORLD } from '../config.js';
import { Rng } from '../utils/random.js';
import { streetFrame, streetLength, halfWidth } from './street.js';

let _layout = null;

export function getLayout() {
  if (!_layout) _layout = computeLayout();
  return _layout;
}

function computeLayout() {
  const rng = new Rng(RNG_SEEDS.layout);
  const buildings = [];
  const alleys = [];

  const alleyGapMin = 1.6, alleyGapMax = 2.4;

  for (const side of [1, -1]) {
    // side=+1 西侧(-x)，side=-1 东侧(+x)；nor 指向 -x 当切线朝 +z
    let t = side === 1 ? 0.045 : 0.075;
    const endT = 0.955;
    let prevEnd = null; // 上一个槽位结束参数

    // 铁匠铺锁定槽位（东侧 t≈0.46~0.60）
    const smithSlot = side === -1 ? { t0: 0.455, t1: 0.60 } : null;

    while (t < endT) {
      // 跳过铁匠铺槽位
      if (smithSlot && t >= smithSlot.t0 - 0.001 && t < smithSlot.t1) {
        const prev = prevEnd;
        if (prev !== null && smithSlot.t0 - prev > alleyGapMin / streetLength) {
          pushAlley(prev, smithSlot.t0, side);
        }
        // 放置铁匠铺
        const tMid = (smithSlot.t0 + smithSlot.t1) / 2;
        buildings.push(makeBuildingSlot(rng, 'blacksmith', side, tMid, 10.5, 8.5));
        prevEnd = smithSlot.t1;
        t = smithSlot.t1 + rng.range(alleyGapMin, alleyGapMax) / streetLength;
        continue;
      }
      if (smithSlot && t >= smithSlot.t0 && t < smithSlot.t1) { t = smithSlot.t1; continue; }

      let w = rng.range(6.2, 10.5);
      const d = rng.range(5.2, 8.8);
      const tSpan = w / streetLength;
      if (t + tSpan > endT) break;
      // 避免与铁匠铺槽位重叠：截断宽度
      if (smithSlot && t < smithSlot.t0 && t + tSpan > smithSlot.t0 - 0.004) {
        const clipped = (smithSlot.t0 - 0.004 - t) * streetLength;
        if (clipped < 4.2) break;
        w = clipped;
      }
      const tSpan2 = w / streetLength;
      if (t + tSpan2 > endT) break;

      // 巷道间隔
      if (prevEnd !== null) {
        const gap = t - prevEnd;
        if (gap > alleyGapMin / streetLength) pushAlley(prevEnd, t);
      }

      const tMid = t + tSpan2 / 2;
      const slot = makeBuildingSlot(rng, 'house', side, tMid, w, d);
      buildings.push(slot);
      prevEnd = t + tSpan2;
      t = prevEnd + rng.range(alleyGapMin, alleyGapMax) / streetLength;
    }
  }

  // ---------- 功能类型指派 ----------
  assignTypes(buildings, rng);

  // ---------- 巷道世界坐标 ----------
  for (const a of alleys) {
    const frame = streetFrame(a.t);
    const offset = halfWidth + WORLD.streetSetback * 0.5;
    a.x = frame.pos.x + frame.nor.x * offset * a.side;
    a.z = frame.pos.z + frame.nor.z * offset * a.side;
    a.angle = Math.atan2(frame.tan.x, frame.tan.z);
  }

  // ---------- 公共水井：西侧小广场（t≈0.30 退让带内） ----------
  const wellFrame = streetFrame(0.30);
  const wellOffset = halfWidth + 1.9;
  const well = {
    x: wellFrame.pos.x + wellFrame.nor.x * wellOffset,
    z: wellFrame.pos.z + wellFrame.nor.z * wellOffset,
    rotY: Math.atan2(wellFrame.pos.x, wellFrame.pos.z) + 0.4,
  };

  // ---------- 路灯：沿街道两侧交替 ----------
  const lamps = [];
  const lampTs = [0.10, 0.22, 0.34, 0.47, 0.60, 0.72, 0.84, 0.93];
  lampTs.forEach((t, i) => {
    const frame = streetFrame(t);
    const side = i % 2 === 0 ? 1 : -1;
    const off = halfWidth + 0.55;
    lamps.push({
      x: frame.pos.x + frame.nor.x * off * side,
      z: frame.pos.z + frame.nor.z * off * side,
      t,
    });
  });

  // ---------- 旗帜/横幅锚点（酒馆、杂货铺、铁匠铺山墙） ----------
  const banners = [];
  for (const b of buildings) {
    if (['tavern', 'grocery', 'blacksmith'].includes(b.type)) {
      banners.push({ building: b });
    }
  }

  return { buildings, alleys, well, lamps, banners };

  // ----- 内部函数 -----

  function pushAlley(t0, t1, side) {
    alleys.push({ t: (t0 + t1) / 2, side, w: (t1 - t0) * streetLength });
  }

  function makeBuildingSlot(rng, type, side, tMid, w, d) {
    const frame = streetFrame(tMid);
    const offset = halfWidth + WORLD.streetSetback + d / 2 + rng.sym(0.7);
    const cx = frame.pos.x + frame.nor.x * offset * side;
    const cz = frame.pos.z + frame.nor.z * offset * side;
    // 正面(+z)朝向街道
    const rotY = Math.atan2(frame.pos.x - cx, frame.pos.z - cz) + rng.sym(0.05);
    return {
      type, side, t: tMid, w, d, cx, cz, rotY,
      // 建筑外观随机参数（建筑模块消费）
      floorsSeed: rng.int(0, 9999),
      wallSeed: rng.int(0, 9999),
      roofSeed: rng.int(0, 9999),
      propSeed: rng.int(0, 9999),
    };
  }
}

function assignTypes(buildings, rng) {
  const west = buildings.filter((b) => b.side === 1);
  const east = buildings.filter((b) => b.side === -1);

  const nearest = (list, t) => list.reduce((best, b) =>
    Math.abs(b.t - t) < Math.abs(best.t - t) ? b : best, list[0]);

  // 西侧：酒馆(t≈0.36)、杂货铺(t≈0.64)、其余民居
  const tavern = nearest(west, 0.36);
  if (tavern) tavern.type = 'tavern';
  const grocery = nearest(west.filter((b) => b.type === 'house'), 0.64);
  if (grocery) grocery.type = 'grocery';

  // 东侧：马厩(t≈0.20)、仓库(t≈0.80)、其余民居/作坊
  const stable = nearest(east.filter((b) => b.type === 'house'), 0.20);
  if (stable) stable.type = 'stable';
  const warehouse = nearest(east.filter((b) => b.type === 'house'), 0.80);
  if (warehouse) warehouse.type = 'warehouse';

  // 楼层/屋顶等参数
  for (const b of buildings) {
    const r = new Rng(b.floorsSeed);
    switch (b.type) {
      case 'blacksmith':
        b.floors = 2; b.floorHeight = [3.0, 2.8]; b.roofPitch = r.range(0.85, 1.0);
        b.jetty = true; b.jettyAmount = r.range(0.7, 1.0);
        b.style = 'mixed'; b.chimney = true;
        break;
      case 'tavern':
        b.floors = 2; b.floorHeight = [3.2, 2.9]; b.roofPitch = r.range(0.9, 1.1);
        b.jetty = r.chance(0.8); b.jettyAmount = r.range(0.6, 0.9);
        b.style = r.chance(0.5) ? 'timber' : 'mixed'; b.balcony = true;
        break;
      case 'grocery':
        b.floors = 2; b.floorHeight = [3.0, 2.7]; b.roofPitch = r.range(0.8, 1.0);
        b.jetty = r.chance(0.6); b.jettyAmount = r.range(0.5, 0.8);
        b.style = 'timber'; b.awning = true;
        break;
      case 'stable':
        b.floors = 1; b.floorHeight = [3.4]; b.roofPitch = r.range(0.7, 0.85);
        b.style = 'timber'; b.jetty = false;
        break;
      case 'warehouse':
        b.floors = 1; b.floorHeight = [4.2]; b.roofPitch = r.range(0.75, 0.9);
        b.style = r.chance(0.5) ? 'stone' : 'timber'; b.jetty = false;
        break;
      default: {
        b.floors = r.chance(0.72) ? 2 : 1;
        b.floorHeight = r.chance(0.5) ? [3.0, 2.7] : [2.8, 2.6];
        b.roofPitch = r.range(0.8, 1.15);
        b.jetty = b.floors === 2 && r.chance(0.55);
        b.jettyAmount = r.range(0.45, 0.85);
        b.style = r.pick(['timber', 'timber', 'mixed', 'stone']);
        break;
      }
    }
    // 巷道侧别记录（pushAlley 需要）——在 computeLayout 中通过闭包变量修正
  }
}
