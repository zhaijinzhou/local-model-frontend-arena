// ============================================================
// world/buildingParts.js —— 建筑构件库（局部坐标构建）
// 每个构件返回 [{g: BufferGeometry, m: 材质键}] 列表，
// 由 buildings.js 按材质键合并成网格；瓦片场返回实例列表。
// 约定：墙面外表面 z=0，室内朝 -z；y=0 为构件底。
// ============================================================

import * as THREE from 'three';
import { box, cyl, sphere, extrude, lathe, merge, xform, paint, tube, catenary } from '../utils/geo.js';

const M4 = new THREE.Matrix4();
const V3 = THREE.Vector3;

// ---------- 墙体（带门窗洞） ----------

/** 洞参数: {x, y(中心), w, h, arch?}  墙局部坐标 x∈[-w/2,w/2], y∈[0,h] */
export function wallWithHoles(w, h, thickness, holes = []) {
  const shape = new THREE.Shape();
  shape.moveTo(-w / 2, 0);
  shape.lineTo(w / 2, 0);
  shape.lineTo(w / 2, h);
  shape.lineTo(-w / 2, h);
  shape.closePath();
  for (const ho of holes) {
    const p = new THREE.Path();
    const x0 = ho.x - ho.w / 2, x1 = ho.x + ho.w / 2;
    const y0 = ho.y - ho.h / 2, y1 = ho.y + ho.h / 2;
    if (ho.arch) {
      const r = ho.w / 2;
      const yArc = y1 - r; // 拱心高度
      p.moveTo(x0, y0);
      p.lineTo(x0, yArc);
      p.absarc(ho.x, yArc, r, Math.PI, 0, true);
      p.lineTo(x1, y0);
      p.closePath();
    } else {
      p.moveTo(x0, y0);
      p.lineTo(x1, y0);
      p.lineTo(x1, y1);
      p.lineTo(x0, y1);
      p.closePath();
    }
    shape.holes.push(p);
  }
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness, bevelEnabled: false, curveSegments: 10,
  });
  return geo;
}

// ---------- 窗 ----------

/**
 * 窗构件：洞中心在原点，墙面 z=0，室内 -z
 * 返回构件列表；玻璃/百叶/花箱可选
 */
export function windowParts(opts) {
  const {
    w = 0.9, h = 1.15, rng,
    muntX = 2, muntY = 3,
    shutters = false, shutterOpen = 0.9,
    flowerBox = false, sillMat = 'stone',
    glassMat = 'glass',
  } = opts;
  const out = [];
  const fw = 0.09;   // 框宽
  const fd = 0.14;   // 框深

  // 外框（四周）
  out.push({ g: box(w + fw * 2, fw, fd, [0, h / 2 + fw / 2, -fd / 2 + 0.03]), m: 'oakDark' });
  out.push({ g: box(w + fw * 2, fw, fd, [0, -h / 2 - fw / 2, -fd / 2 + 0.03]), m: 'oakDark' });
  out.push({ g: box(fw, h, fd, [-w / 2 - fw / 2, 0, -fd / 2 + 0.03]), m: 'oakDark' });
  out.push({ g: box(fw, h, fd, [w / 2 + fw / 2, 0, -fd / 2 + 0.03]), m: 'oakDark' });
  // 窗台石（外挑 + 滴水棱）
  out.push({ g: box(w + 0.34, 0.07, 0.26, [0, -h / 2 - fw - 0.035, 0.06]), m: sillMat });
  // 过梁
  out.push({ g: box(w + 0.4, 0.13, 0.14, [0, h / 2 + fw + 0.065, 0.0]), m: 'oakDark' });
  // 玻璃（内凹）
  out.push({ g: box(w - 0.04, h - 0.04, 0.02, [0, 0, -0.13]), m: glassMat });
  // 窗格
  const mz = -0.105;
  for (let i = 1; i <= muntX; i++) {
    const x = -w / 2 + (w * i) / (muntX + 1);
    out.push({ g: box(0.028, h - 0.05, 0.03, [x, 0, mz]), m: 'oakDark' });
  }
  for (let i = 1; i <= muntY; i++) {
    const y = -h / 2 + (h * i) / (muntY + 1);
    out.push({ g: box(w - 0.05, 0.028, 0.03, [0, y, mz]), m: 'oakDark' });
  }
  // 百叶窗
  if (shutters) {
    const sw = w / 2 - 0.01;
    for (const s of [-1, 1]) {
      const hingeX = s * (w / 2 + fw);
      // 门板从铰链(原点)向洞内展开
      const leaf = merge([
        box(sw, h + 0.05, 0.045, [-s * sw / 2, 0, 0]),
        box(sw - 0.06, 0.05, 0.06, [-s * sw / 2, h / 2 - 0.12, 0.01]),
        box(sw - 0.06, 0.05, 0.06, [-s * sw / 2, -h / 2 + 0.12, 0.01]),
        box(sw - 0.06, 0.05, 0.06, [-s * sw / 2, 0, 0.01]),
      ]);
      const openAng = s * shutterOpen * (rng.chance(0.5) ? 1 : 0.45);
      xform(leaf, { rot: [0, openAng, 0] });    // 绕铰链原点旋转
      xform(leaf, { pos: [hingeX, 0, 0.055] }); // 移到洞口边缘
      out.push({ g: leaf, m: 'shutter' });
    }
  }
  // 花箱
  if (flowerBox) {
    const bx = box(w + 0.1, 0.2, 0.22, [0, -h / 2 - fw - 0.17, 0.14]);
    out.push({ g: bx, m: 'oakMid' });
    const n = rng.int(4, 7);
    for (let i = 0; i < n; i++) {
      const x = -w / 2 + rng.range(0.08, w - 0.08);
      out.push({ g: sphere(0.05, 6, 5, [x, -h / 2 - fw - 0.05, 0.14 + rng.sym(0.05)]), m: rng.pick(['bloomRed', 'bloomYellow', 'bloomWhite']) });
      out.push({ g: box(0.03, 0.1, 0.03, [x, -h / 2 - fw - 0.1, 0.14]), m: 'leafSolid' });
    }
  }
  return out;
}

// ---------- 门 ----------

/**
 * 门构件：洞口底边中心在原点，墙面 z=0
 * openAngleL/R: 左右门扇开启角（弧度，绕铰链）
 */
export function doorParts(opts) {
  const { w = 1.3, h = 2.2, rng, arch = false, double = false, openAngleL = 0, openAngleR = 0 } = opts;
  const out = [];
  const fw = 0.12; // 门框宽

  // 门框
  out.push({ g: box(fw, h + (arch ? w / 2 : 0) + fw, 0.2, [-w / 2 - fw / 2, (h + (arch ? w / 2 : 0) + fw) / 2, -0.04]), m: 'oakDark' });
  out.push({ g: box(fw, h + (arch ? w / 2 : 0) + fw, 0.2, [w / 2 + fw / 2, (h + (arch ? w / 2 : 0) + fw) / 2, -0.04]), m: 'oakDark' });
  if (!arch) out.push({ g: box(w + fw * 2, fw, 0.22, [0, h + fw / 2, -0.04]), m: 'oakDark' });
  // 门槛石
  out.push({ g: box(w + 0.5, 0.12, 0.55, [0, 0.05, 0.22]), m: 'stone' });

  const leafZ = -0.14; // 门扇内凹

  if (arch) {
    // 拱形整扇门：archShape 挤出 + 板缝
    const r = w / 2 - 0.03;
    const shape = new THREE.Shape();
    shape.moveTo(-r, 0.04);
    shape.lineTo(-r, h - r);
    shape.absarc(0, h - r, r, Math.PI, 0, true);
    shape.lineTo(r, 0.04);
    shape.closePath();
    const leaf = extrude(shape, 0.06, { bevel: 0.012, centered: false });
    // 板缝线
    const seams = [];
    const nSeam = Math.floor(w / 0.2);
    for (let i = 1; i < nSeam; i++) {
      const x = -r + (i * 2 * r) / nSeam;
      const topY = h - r + Math.sqrt(Math.max(0, r * r - x * x));
      seams.push(box(0.016, topY - 0.06, 0.075, [x, (topY + 0.04) / 2, 0.035]));
    }
    const leafG = merge([leaf, ...seams]);
    xform(leafG, { pos: [0, 0, leafZ] });
    out.push({ g: leafG, m: 'planksDark' });
    addDoorIron(out, w, h, rng, leafZ, 0);
  } else if (double) {
    const lw = w / 2 - 0.02;
    for (const s of [-1, 1]) {
      const open = s < 0 ? openAngleL : openAngleR;
      const hingeX = s * (w / 2 - 0.01);
      // 门扇以铰链为原点构建（向内 -s 方向展开）
      const parts = [];
      const nPlank = Math.max(3, Math.floor(lw / 0.19));
      for (let i = 0; i < nPlank; i++) {
        const pw = lw / nPlank;
        const px = -s * (pw / 2 + i * pw);
        parts.push(box(pw - 0.014, h - 0.05, 0.05, [px, h / 2, leafZ + rng.sym(0.01)]));
      }
      // 横 brace（内侧可见）
      parts.push(box(lw - 0.04, 0.12, 0.04, [-s * lw / 2, h * 0.28, leafZ - 0.05]));
      parts.push(box(lw - 0.04, 0.12, 0.04, [-s * lw / 2, h * 0.74, leafZ - 0.05]));
      const leaf = merge(parts);
      // 铰链铁件（随门扇动）
      const ironParts = [];
      for (const hy of [h * 0.22, h * 0.78]) {
        ironParts.push(box(0.3, 0.06, 0.025, [-s * 0.16, hy, leafZ + 0.035]));
        ironParts.push(cyl(0.035, 0.035, 0.1, 8, [0, hy, leafZ + 0.02]));
      }
      const iron = merge(ironParts);
      // 绕铰链(原点)旋转后平移到铰链位置
      for (const g of [leaf, iron]) {
        xform(g, { rot: [0, s * open, 0] });
        xform(g, { pos: [hingeX, 0, 0] });
      }
      out.push({ g: leaf, m: 'planksDark' });
      out.push({ g: iron, m: 'ironDark' });
      // 门环（右扇，仅关闭时）
      if (s > 0 && openAngleR === 0) {
        const ringX = hingeX - lw * 0.82;
        out.push({ g: cyl(0.05, 0.06, 0.03, 10, [ringX, h * 0.52, leafZ + 0.04], [Math.PI / 2, 0, 0]), m: 'ironDark' });
        out.push({
          g: xform(new THREE.TorusGeometry(0.075, 0.014, 6, 14), { pos: [ringX, h * 0.52 - 0.06, leafZ + 0.05], rot: [0.2, 0, 0] }),
          m: 'steel',
        });
      }
    }
  } else {
    // 单扇：独立木板拼接
    const nPlank = Math.max(4, Math.floor(w / 0.18));
    const parts = [];
    for (let i = 0; i < nPlank; i++) {
      const pw = (w - 0.06) / nPlank;
      const px = -w / 2 + 0.03 + pw / 2 + i * pw;
      parts.push(box(pw - 0.013, h - 0.04, 0.05, [px, h / 2, leafZ + rng.sym(0.012)], [0, rng.sym(0.02), 0]));
    }
    parts.push(box(w - 0.08, 0.13, 0.045, [0, h * 0.26, leafZ - 0.05]));
    parts.push(box(w - 0.08, 0.13, 0.045, [0, h * 0.72, leafZ - 0.05]));
    const leaf = merge(parts);
    out.push({ g: leaf, m: 'planksDark' });
    addDoorIron(out, w, h, rng, leafZ, 0);
  }
  return out;
}

/** 门铁件：铰链带、铆钉、门环 */
function addDoorIron(out, w, h, rng, leafZ, _) {
  // 铰链（左侧两组 strap）
  for (const hy of [h * 0.2, h * 0.8]) {
    out.push({ g: box(w * 0.62, 0.055, 0.022, [-w * 0.16, hy, leafZ + 0.038]), m: 'ironDark' });
    out.push({ g: box(0.16, 0.16, 0.03, [-w / 2 + 0.02, hy, leafZ + 0.03]), m: 'ironDark' });
    // 铆钉
    for (let i = 0; i < 3; i++) {
      const rx = -w / 2 + 0.12 + i * (w * 0.2);
      out.push({ g: cyl(0.018, 0.022, 0.03, 6, [rx, hy, leafZ + 0.05], [Math.PI / 2, 0, 0]), m: 'steel' });
    }
  }
  // 门环
  const ringX = w * 0.28;
  out.push({ g: cyl(0.05, 0.062, 0.035, 10, [ringX, h * 0.55, leafZ + 0.045], [Math.PI / 2, 0, 0]), m: 'ironDark' });
  out.push({
    g: xform(new THREE.TorusGeometry(0.08, 0.015, 6, 16), { pos: [ringX, h * 0.55 - 0.07, leafZ + 0.055], rot: [0.15, 0, 0] }),
    m: 'steel',
  });
}

// ---------- 屋顶瓦场 ----------

/**
 * 双坡屋顶瓦片实例场
 * @param {object} p halfSpan(半跨,含檐口), rise(屋脊高), lengthX( ridge 方向长度),
 *   y0(檐口底高), ridgeAxis 'x'|'z', baseColor(THREE.Color), rng, gableOverhang
 * @returns {{tiles: Array<{m:THREE.Matrix4, c:THREE.Color}>, deck: Array<{g,m}>, trim: Array<{g,m}>}}
 * tiles 的矩阵为屋顶局部坐标（檐口中点为原点，ridge 方向为 X）
 */
export function roofTileField(p) {
  const { halfSpan, rise, lengthX, y0, ridgeAxis = 'x', baseColor, rng, gableOverhang = 0.35 } = p;
  const tiles = [];
  const deck = [];
  const trim = [];
  const slopeAngle = Math.atan2(rise, halfSpan);
  const slopeLen = Math.hypot(halfSpan, rise);
  const totalLen = lengthX + gableOverhang * 2;

  const tileW = 0.42, tileL = 0.27, rowStep = 0.185, colStep = 0.395;
  const rows = Math.ceil(slopeLen / rowStep);
  const cols = Math.ceil(totalLen / colStep);

  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (const side of [1, -1]) {
    // 坡面方向：side=+1 → +z 坡
    for (let r = 0; r < rows; r++) {
      const t = (r + 0.55) / rows; // 从檐口到屋脊
      const along = t * slopeLen;
      // 坡面参数点（局部：y0 为檐口高）
      const py = y0 + Math.sin(slopeAngle) * along + 0.02 + r * 0.012;
      const pz = side * (halfSpan - Math.cos(slopeAngle) * along);
      for (let c = 0; c < cols; c++) {
        if (rng.chance(0.03)) continue; // 缺瓦
        const px = -totalLen / 2 + colStep / 2 + c * colStep + rng.sym(0.012);
        dummy.position.set(px, py + rng.sym(0.01), pz);
        dummy.rotation.set(
          side * slopeAngle + rng.sym(0.035),
          rng.sym(0.03),
          rng.sym(0.02),
        );
        const s = rng.range(0.92, 1.08);
        dummy.scale.set(s, 1, s * rng.range(0.95, 1.1));
        dummy.updateMatrix();
        col.copy(baseColor);
        const jitter = rng.range(-0.09, 0.09);
        col.offsetHSL(rng.sym(0.015), rng.sym(0.05), jitter);
        if (rng.chance(0.07)) col.offsetHSL(0, 0.05, rng.range(0.08, 0.16)); // 新瓦
        tiles.push({ m: dummy.matrix.clone(), c: col.clone() });
      }
    }
    // 屋脊压顶瓦
    for (let c = 0; c < cols; c++) {
      const px = -totalLen / 2 + colStep / 2 + c * colStep;
      dummy.position.set(px, y0 + rise + 0.05, side * 0.09);
      dummy.rotation.set(side * (slopeAngle - 0.5), rng.sym(0.02), 0);
      dummy.scale.set(1.05, 1.2, 1.5);
      dummy.updateMatrix();
      col.copy(baseColor).offsetHSL(0, 0, -0.06);
      tiles.push({ m: dummy.matrix.clone(), c: col.clone() });
    }
  }

  // 屋顶基层板（瓦下遮光）
  for (const side of [1, -1]) {
    const deckG = box(totalLen, 0.06, slopeLen + 0.1);
    xform(deckG, {
      pos: [0, y0 + rise / 2 - 0.03, side * halfSpan / 2],
      rot: [side * slopeAngle, 0, 0],
    });
    deck.push({ g: deckG, m: 'planksDark' });
  }
  // 博风板（两坡的山墙边缘）
  for (const gx of [-1, 1]) {
    for (const side of [1, -1]) {
      const bG = box(0.07, 0.24, slopeLen + 0.15);
      xform(bG, {
        pos: [gx * (totalLen / 2 + 0.02), y0 + rise / 2, side * halfSpan / 2],
        rot: [side * slopeAngle, 0, 0],
      });
      trim.push({ g: bG, m: 'oakDark' });
    }
  }
  // 檐口封板
  for (const side of [1, -1]) {
    const fG = box(totalLen + 0.1, 0.2, 0.06);
    xform(fG, { pos: [0, y0 - 0.06, side * (halfSpan + 0.03)] });
    trim.push({ g: fG, m: 'oakDark' });
  }
  // 屋脊正脊
  const ridgeG = box(totalLen + 0.15, 0.16, 0.22);
  xform(ridgeG, { pos: [0, y0 + rise + 0.1, 0] });
  trim.push({ g: ridgeG, m: 'oakDark' });

  return { tiles, deck, trim, slopeAngle, slopeLen };
}

/** 茅草屋顶 */
export function thatchRoof(p) {
  const { halfSpan, rise, lengthX, y0, rng } = p;
  const slopeAngle = Math.atan2(rise, halfSpan);
  const slopeLen = Math.hypot(halfSpan, rise);
  const totalLen = lengthX + 0.7;
  const out = [];
  for (const side of [1, -1]) {
    const g = box(totalLen, 0.34, slopeLen + 0.25, undefined, undefined, [Math.max(2, Math.ceil(totalLen)), 1, 4]);
    // 细分以制造下垂感
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const z = pos.getZ(i);
      if (pos.getY(i) < 0) pos.setY(i, pos.getY(i) - Math.abs(z) * 0.12);
    }
    g.computeVertexNormals();
    xform(g, { pos: [0, y0 + rise / 2 + 0.1, side * halfSpan / 2], rot: [side * slopeAngle, 0, 0] });
    out.push({ g, m: 'thatch' });
  }
  // 屋脊草卷
  const ridge = cyl(0.2, 0.2, totalLen, 8, [0, y0 + rise + 0.22, 0], [0, 0, Math.PI / 2]);
  out.push({ g: ridge, m: 'thatch' });
  return out;
}

// ---------- 木框架 ----------

/**
 * 木骨架：角柱/地栿/顶梁/中柱/斜撑/出挑斜撑/山墙中柱
 * skipZones: {front/back/left/right: [{x,y,w,h}]} 墙局部坐标， studs 避让
 */
export function timberFraming(p) {
  const {
    w, d, floorHeights, plinthH, jetty, jettyAmount,
    rng, skipZones = {}, style = 'timber',
  } = p;
  const out = [];
  const sec = 0.2;    // 柱截面
  const emb = 0.055;  // 埋入墙面深度（其余外露）
  const jettyW = jetty ? jettyAmount * 2 : 0;
  const jettyD = jetty ? jettyAmount : 0;

  let yBase = plinthH;
  for (let f = 0; f < floorHeights.length; f++) {
    const hf = floorHeights[f];
    const fw = w + (f === 1 ? jettyW : 0);
    const fd = d + (f === 1 ? jettyD : 0);
    const zShift = f === 1 && jetty ? jettyAmount * 0.5 : 0;
    const timber = style !== 'stone' || f === 1;
    const fx = fw / 2 + sec / 2 - emb; // 角柱中心（外露）
    const fz = fd / 2 + sec / 2 - emb;

    if (timber) {
      // 角柱
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          out.push({ g: box(sec, hf + 0.12, sec, [sx * fx, yBase + hf / 2, sz * fz + zShift]), m: 'oakDark' });
        }
      }
      // 地栿 & 顶梁（四周水平，外露于墙面）
      for (const yy of [yBase + sec / 2 - 0.02, yBase + hf - sec / 2 + 0.02]) {
        for (const sz of [-1, 1]) {
          out.push({ g: box(fw + sec, sec, sec * 0.85, [0, yy, sz * fz + zShift]), m: 'oakDark' });
        }
        for (const sx of [-1, 1]) {
          out.push({ g: box(sec * 0.85, sec, fd + sec, [sx * fx, yy, zShift]), m: 'oakDark' });
        }
      }
      // 中柱与斜撑（前后墙，避让门窗洞）
      const zones = { front: skipZones.front?.[f] ?? [], back: skipZones.back?.[f] ?? [] };
      const nBays = Math.max(2, Math.round(fw / 1.55));
      for (const sz of [-1, 1]) {
        const zy = sz > 0 ? 'front' : 'back';
        const zc = sz * fz + zShift;
        for (let b = 1; b < nBays; b++) {
          const x = -fw / 2 + (fw * b) / nBays;
          if (zones[zy].some((zn) => Math.abs(zn.x - x) < zn.w / 2 + 0.22)) continue;
          out.push({ g: box(sec * 0.7, hf - sec * 1.6, sec * 0.65, [x, yBase + hf / 2, zc]), m: 'oakDark' });
        }
        for (let b = 0; b < nBays; b++) {
          if (!rng.chance(0.38)) continue;
          const x = -fw / 2 + (fw * (b + 0.5)) / nBays;
          if (zones[zy].some((zn) => Math.abs(zn.x - x) < zn.w / 2 + 0.3)) continue;
          const bayW = fw / nBays - sec;
          const len = Math.hypot(bayW, hf - sec * 2) * 0.9;
          const ang = Math.atan2(hf - sec * 2, bayW) * (rng.chance(0.5) ? 1 : -1);
          out.push({ g: box(len, sec * 0.55, sec * 0.5, [x, yBase + hf / 2, zc], [0, 0, ang]), m: 'oakDark' });
        }
      }
      // 侧墙中柱
      const nBaysS = Math.max(1, Math.round(fd / 1.9));
      for (let b = 1; b < nBaysS; b++) {
        const z = -fd / 2 + (fd * b) / nBaysS + zShift;
        for (const sx of [-1, 1]) {
          out.push({ g: box(sec * 0.65, hf - sec * 1.6, sec * 0.65, [sx * fx, yBase + hf / 2, z]), m: 'oakDark' });
        }
      }
    }

    // 出挑斜撑（支撑外挑二楼）
    if (f === 1 && jetty) {
      for (let i = 0; i <= 3; i++) {
        const x = -fw / 2 + 0.5 + ((fw - 1) * i) / 3;
        const strut = box(0.15, jettyAmount * 1.45, 0.15);
        xform(strut, { rot: [Math.PI / 4, 0, 0] });
        xform(strut, { pos: [x, yBase - jettyAmount * 0.45, fd / 2 + zShift - jettyAmount * 0.5] });
        out.push({ g: strut, m: 'oakDark' });
      }
      for (const sx of [-1, 1]) {
        const strut = box(0.15, jettyAmount * 1.45, 0.15);
        xform(strut, { rot: [0, 0, Math.PI / 4] });
        xform(strut, { pos: [sx * (fw / 2 + jettyAmount * 0.02), yBase - jettyAmount * 0.45, zShift] });
        out.push({ g: strut, m: 'oakDark' });
      }
    }
    yBase += hf;
  }

  // 出挑处外露梁头
  if (jetty) {
    const yBand = plinthH + floorHeights[0];
    for (let i = 0; i < 5; i++) {
      const x = -w / 2 + 0.5 + ((w - 1) * i) / 4;
      out.push({ g: box(0.13, 0.17, jettyAmount * 1.1, [x, yBand - 0.1, d / 2 + jettyAmount * 0.42]), m: 'oakDark' });
    }
  }
  return out;
}

// ---------- 烟囱 ----------

export function chimneyParts(p) {
  const { x, z, yBase, yTop, w = 0.95, d = 0.95, mat = 'redBrick', rng, tilt = 0 } = p;
  const out = [];
  const h = yTop - yBase;
  const shaft = box(w, h, d, [x, yBase + h / 2, z], [tilt * 0.02, 0, tilt * 0.015]);
  out.push({ g: shaft, m: mat });
  // 压顶与出檐
  out.push({ g: box(w + 0.24, 0.14, d + 0.24, [x + tilt * 0.05, yTop + 0.07, z]), m: 'stone' });
  out.push({ g: box(w + 0.1, 0.1, d + 0.1, [x + tilt * 0.04, yTop - 0.05, z]), m: mat });
  // 烟道口
  out.push({ g: box(w * 0.5, 0.16, d * 0.5, [x + tilt * 0.05, yTop + 0.2, z]), m: 'ironDark' });
  // 牛腿支撑
  out.push({ g: box(0.18, 0.3, 0.18, [x - w / 2 - 0.08, yTop - 0.3, z]), m: 'stone' });
  out.push({ g: box(0.18, 0.3, 0.18, [x + w / 2 + 0.08, yTop - 0.3, z]), m: 'stone' });
  return { out, top: [x + tilt * 0.05, yTop + 0.3, z] };
}

// ---------- 阳台（酒馆） ----------

export function balconyParts(p) {
  const { w = 4.2, depth = 1.0, y, rng } = p;
  const out = [];
  // 平台
  out.push({ g: box(w, 0.14, depth, [0, y, depth / 2 - 0.1]), m: 'planks' });
  // 平台梁
  for (let i = 0; i <= 4; i++) {
    const x = -w / 2 + 0.15 + ((w - 0.3) * i) / 4;
    out.push({ g: box(0.12, 0.16, depth + 0.1, [x, y - 0.12, depth / 2 - 0.1]), m: 'oakDark' });
    // 斜撑
    const strut = box(0.1, depth * 1.3, 0.1);
    xform(strut, { rot: [Math.PI / 4, 0, 0] });
    xform(strut, { pos: [x, y - 0.55, depth / 2 - 0.35] });
    out.push({ g: strut, m: 'oakDark' });
  }
  // 栏杆柱
  const nBal = Math.floor(w / 0.34);
  for (let i = 0; i <= nBal; i++) {
    const x = -w / 2 + 0.1 + ((w - 0.2) * i) / nBal;
    out.push({ g: cyl(0.035, 0.045, 0.75, 6, [x, y + 0.44, depth - 0.18]), m: 'oakMid' });
  }
  // 扶手
  out.push({ g: box(w, 0.09, 0.14, [0, y + 0.85, depth - 0.18]), m: 'oakDark' });
  for (const sx of [-1, 1]) {
    out.push({ g: box(0.14, 0.09, depth - 0.1, [sx * (w / 2 - 0.05), y + 0.85, depth / 2 - 0.15]), m: 'oakDark' });
    out.push({ g: cyl(0.045, 0.05, 0.8, 6, [sx * (w / 2 - 0.05), y + 0.45, 0.02]), m: 'oakMid' });
  }
  return out;
}

// ---------- 布棚（杂货铺） ----------

export function awningParts(p) {
  const { w, depth = 1.6, y, rng, clothKey = 'clothRed' } = p;
  const out = [];
  const segs = 10;
  // 棚布：沿 x 悬挂，z 方向下垂曲面
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const x = -w / 2 + w * t;
    const sag = Math.sin(t * Math.PI) * 0.06;
    for (let j = 0; j <= 4; j++) {
      const u = j / 4;
      const z = u * depth;
      const yy = y - u * 0.45 - Math.sin(u * Math.PI) * 0.12 - sag;
      positions.push(x, yy, z);
      uvs.push(t * 2, u);
    }
  }
  for (let i = 0; i < segs; i++) {
    for (let j = 0; j < 4; j++) {
      const a = i * 5 + j;
      indices.push(a, a + 5, a + 6, a, a + 6, a + 1);
    }
  }
  const clothG = new THREE.BufferGeometry();
  clothG.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  clothG.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  clothG.setIndex(indices);
  clothG.computeVertexNormals();
  out.push({ g: clothG, m: clothKey });
  // 支撑杆
  for (const sx of [-1, 1]) {
    out.push({ g: cyl(0.05, 0.06, y - 0.5, 7, [sx * (w / 2 - 0.1), (y - 0.5) / 2, depth - 0.15]), m: 'oakMid' });
    out.push({ g: box(0.08, 0.08, depth, [sx * (w / 2 - 0.1), y - 0.42, depth / 2 - 0.1], [0.28 * (sx > 0 ? 1 : 1), 0, 0]), m: 'oakDark' });
  }
  // 横杆
  out.push({ g: cyl(0.04, 0.04, w, 6, [0, y - 0.02, 0.05], [0, 0, Math.PI / 2]), m: 'oakDark' });
  return out;
}

// ---------- 悬挂招牌（铁艺臂 + 锁链 +  board） ----------

/**
 * 返回 { static: [...], swing: {g, m, pivot:[x,y,z]} }
 * swing 几何以悬挂点为原点，board 在下方；assembly 做摆动动画
 */
export function hangingSignParts(p) {
  const { armLen = 1.1, dropLen = 0.5, boardW = 0.85, boardH = 0.6, emblem = 'hammer', rng } = p;
  const staticParts = [];
  // 铁艺臂：L 形（墙装座 + 水平臂 + 斜撑）
  staticParts.push({ g: box(0.1, 0.34, 0.1, [0, 0, 0.05]), m: 'ironDark' });
  staticParts.push({ g: cyl(0.035, 0.035, armLen, 8, [0, 0.1, armLen / 2], [Math.PI / 2, 0, 0]), m: 'ironDark' });
  const brace = cyl(0.028, 0.028, armLen * 0.9, 6, [0, -0.18, armLen * 0.42], [Math.PI / 2 - 0.5, 0, 0]);
  staticParts.push({ g: brace, m: 'ironDark' });
  // 卷曲装饰
  const curl = new THREE.TorusGeometry(0.09, 0.018, 5, 10, Math.PI * 1.2);
  xform(curl, { pos: [0, 0.02, armLen - 0.12], rot: [0, Math.PI / 2, 0.6] });
  staticParts.push({ g: curl, m: 'ironDark' });

  // swing：锁链 + 招牌板（原点=臂端悬挂点），链条与板件分离以便不同材质
  const chainParts = [];
  const linkN = 5;
  for (let i = 0; i < linkN; i++) {
    const y = -0.05 - i * (dropLen / linkN) * 0.9;
    const link = new THREE.TorusGeometry(0.035, 0.009, 5, 8);
    xform(link, { pos: [0, y, 0], rot: [0, i % 2 === 0 ? 0 : Math.PI / 2, 0] });
    chainParts.push(link);
  }
  const chains = merge(chainParts);
  const boardY = -dropLen - boardH / 2;
  // 招牌板轮廓
  let boardShape;
  if (emblem === 'hammer') {
    boardShape = new THREE.Shape();
    boardShape.moveTo(-boardW / 2, boardH / 2);
    boardShape.lineTo(boardW / 2, boardH / 2);
    boardShape.lineTo(boardW / 2 - 0.06, -boardH / 2 + 0.05);
    boardShape.quadraticCurveTo(0, -boardH / 2 - 0.08, -boardW / 2 + 0.06, -boardH / 2 + 0.05);
    boardShape.closePath();
  } else {
    boardShape = new THREE.Shape();
    boardShape.moveTo(-boardW / 2, boardH / 2);
    boardShape.lineTo(boardW / 2, boardH / 2);
    boardShape.lineTo(boardW / 2, -boardH / 2);
    boardShape.lineTo(-boardW / 2, -boardH / 2);
    boardShape.closePath();
  }
  const board = extrude(boardShape, 0.05, { bevel: 0.012 });
  xform(board, { pos: [0, boardY, 0] });
  // 徽记浮雕
  const emb = [];
  if (emblem === 'hammer') {
    emb.push(box(0.05, 0.34, 0.03, [0, boardY - 0.02, 0.045]));
    emb.push(box(0.3, 0.12, 0.03, [0, boardY + 0.16, 0.045]));
  } else if (emblem === 'mug') {
    emb.push(box(0.2, 0.22, 0.03, [-0.03, boardY, 0.045]));
    const handle = new THREE.TorusGeometry(0.07, 0.02, 5, 10, Math.PI);
    xform(handle, { pos: [0.09, boardY, 0.045], rot: [0, 0, -Math.PI / 2] });
    emb.push(handle);
  }
  const emblemG = emb.length ? merge(emb) : null;
  return {
    static: staticParts,
    swing: { chains, board, emblem: emblemG, pivot: [0, 0.1, armLen] },
  };
}

// ---------- 仓库吊装架 ----------

export function hoistParts(p) {
  const { y, reach = 1.6, rng } = p;
  const out = [];
  // 三角悬臂
  out.push({ g: box(0.16, 0.16, reach, [0, y, reach / 2]), m: 'oakDark' });
  const diag = box(0.12, reach * 1.2, 0.12);
  xform(diag, { rot: [Math.PI / 4 + 0.25, 0, 0] });
  xform(diag, { pos: [0, y - reach * 0.42, reach * 0.4] });
  out.push({ g: diag, m: 'oakDark' });
  // 滑轮
  out.push({ g: cyl(0.12, 0.12, 0.06, 10, [0, y - 0.12, reach - 0.15], [0, 0, Math.PI / 2]), m: 'oakMid' });
  out.push({
    g: xform(new THREE.TorusGeometry(0.12, 0.025, 6, 14), { pos: [0, y - 0.12, reach - 0.15], rot: [0, Math.PI / 2, 0] }),
    m: 'ironDark',
  });
  // 绳索 + 吊钩
  out.push({ g: cyl(0.018, 0.018, y - 1.0, 5, [0, (y - 0.12 + 1.0) / 2 - 0.06, reach - 0.15]), m: 'rope' });
  const hook = new THREE.TorusGeometry(0.07, 0.02, 5, 10, Math.PI * 1.5);
  xform(hook, { pos: [0, 0.95, reach - 0.15], rot: [0, 0, 0.8] });
  out.push({ g: hook, m: 'ironDark' });
  return out;
}

// ---------- 马厩围栏 ----------

export function stallFenceParts(p) {
  const { w, depth, rng } = p;
  const out = [];
  const nPost = Math.max(3, Math.round(w / 1.2));
  for (let i = 0; i <= nPost; i++) {
    const x = -w / 2 + (w * i) / nPost;
    out.push({ g: box(0.14, 1.25, 0.14, [x, 0.62, 0]), m: 'oakMid' });
  }
  for (const yy of [0.45, 0.95]) {
    out.push({ g: box(w, 0.12, 0.09, [0, yy, 0]), m: 'oakMid' });
  }
  return out;
}

// ---------- 晾衣绳（民居） ----------

export function laundryParts(p) {
  const { w, y, rng } = p;
  const out = [];
  const a = [-w / 2, y, 0.15], b = [w / 2, y - 0.06, 0.15];
  const pts = catenary(a, b, 0.18, 10);
  out.push({ g: tube(pts, 0.012, 4), m: 'rope' });
  // 挂着的衣物
  const nCloth = rng.int(2, 4);
  const keys = ['clothWhite', 'clothBlue', 'clothRed', 'clothBeige'];
  for (let i = 0; i < nCloth; i++) {
    const t = (i + 1) / (nCloth + 1);
    const x = a[0] + (b[0] - a[0]) * t;
    const yy = y - Math.sin(t * Math.PI) * 0.18 - 0.02;
    const cw = rng.range(0.35, 0.6), ch = rng.range(0.5, 0.8);
    const g = box(cw, ch, 0.02, [x, yy - ch / 2, 0.15 + rng.sym(0.03)], [rng.sym(0.08), rng.sym(0.15), rng.sym(0.06)]);
    out.push({ g, m: rng.pick(keys) });
  }
  return out;
}

// ---------- 外部木梯（民居） ----------

export function ladderParts(p) {
  const { h = 3.4, rng } = p;
  const out = [];
  const lean = 0.22; // 后倾
  for (const sx of [-1, 1]) {
    const rail = box(0.07, h, 0.09);
    xform(rail, { rot: [lean, 0, 0] });
    xform(rail, { pos: [sx * 0.25, h / 2 * Math.cos(lean), h / 2 * Math.sin(lean)] });
    out.push({ g: rail, m: 'oakMid' });
  }
  const nRung = Math.floor(h / 0.42);
  for (let i = 1; i < nRung; i++) {
    const t = i / nRung;
    const rung = cyl(0.028, 0.028, 0.5, 6, [0, t * h * Math.cos(lean), t * h * Math.sin(lean) + 0.02], [0, 0, Math.PI / 2]);
    out.push({ g: rung, m: 'oakMid' });
  }
  return out;
}

export { merge as _merge };