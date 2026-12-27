// ============================================================
// utils/geo.js —— 几何构建助手
// 合并、变换、放样(loft)、挤出、旋转成型、噪声位移、悬链线等
// 供建筑 / 道具 / 武器 / 植被模块复用
// ============================================================

import * as THREE from 'three';
import * as BufferGeometryUtils from 'three/addons/utils/BufferGeometryUtils.js';

const _m4 = new THREE.Matrix4();
const _q = new THREE.Quaternion();
const _e = new THREE.Euler();
const _v = new THREE.Vector3();

/** 对几何体应用 位置/旋转/缩放（就地） */
export function xform(geo, { pos, rot, scale } = {}) {
  if (pos) _v.set(pos[0], pos[1], pos[2]);
  else _v.set(0, 0, 0);
  if (rot) _e.set(rot[0], rot[1], rot[2]);
  else _e.set(0, 0, 0);
  _q.setFromEuler(_e);
  const s = scale ?? [1, 1, 1];
  _m4.compose(_v, _q, typeof s === 'number' ? new THREE.Vector3(s, s, s) : new THREE.Vector3(...s));
  geo.applyMatrix4(_m4);
  return geo;
}

/** 快捷盒体 */
export function box(w, h, d, pos, rot, seg) {
  const g = new THREE.BoxGeometry(w, h, d, seg?.[0] ?? 1, seg?.[1] ?? 1, seg?.[2] ?? 1);
  if (pos || rot) xform(g, { pos, rot });
  return g;
}

/** 快捷圆柱 */
export function cyl(rt, rb, h, seg, pos, rot, openEnded = false) {
  const g = new THREE.CylinderGeometry(rt, rb, h, seg, 1, openEnded);
  if (pos || rot) xform(g, { pos, rot });
  return g;
}

/** 快捷球 / 二十面体 */
export function sphere(r, wSeg = 10, hSeg = 8, pos) {
  const g = new THREE.SphereGeometry(r, wSeg, hSeg);
  if (pos) xform(g, { pos });
  return g;
}

/** 给几何体填充顶点色（uniform 或按函数） */
export function paint(geo, colorOrFn) {
  const count = geo.attributes.position.count;
  const colors = new Float32Array(count * 3);
  const c = new THREE.Color();
  for (let i = 0; i < count; i++) {
    if (typeof colorOrFn === 'function') {
      colorOrFn(c, geo.attributes.position.getX(i), geo.attributes.position.getY(i), geo.attributes.position.getZ(i), i);
    } else {
      c.set(colorOrFn);
    }
    colors[i * 3] = c.r; colors[i * 3 + 1] = c.g; colors[i * 3 + 2] = c.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}

/** 确保几何体具备合并所需的统一属性（position/normal/uv[/color]） */
function normalizeAttrs(geo, hasColor) {
  // 补 uv
  if (!geo.attributes.uv) {
    const n = geo.attributes.position.count;
    geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2), 2));
  }
  // 补 color（若集合中其它成员带 color）
  if (hasColor && !geo.attributes.color) {
    const n = geo.attributes.position.count;
    const colors = new Float32Array(n * 3).fill(1);
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  }
  // 去掉多余属性（mergeGeometries 要求属性集合一致）
  for (const key of Object.keys(geo.attributes)) {
    if (!['position', 'normal', 'uv', 'color'].includes(key)) geo.deleteAttribute(key);
  }
  if (!geo.attributes.normal) geo.computeVertexNormals();
  return geo;
}

/**
 * 合并几何体列表（自动处理属性一致性）
 * @param {THREE.BufferGeometry[]} geoms
 * @param {{useColor?:boolean}} opts useColor=true 时要求/补齐 color 属性
 */
export function merge(geoms, opts = {}) {
  let list = geoms.filter(Boolean);
  if (list.length === 0) return new THREE.BufferGeometry();
  const hasColor = opts.useColor === true || list.some((g) => g.attributes.color);
  list.forEach((g, idx) => {
    if (!g.attributes.position) {
      throw new Error(`merge: 成员#${idx} 缺少 position (type=${g.type || '?'}, attrs=${Object.keys(g.attributes).join('/') || '无'}, idx=${g.index ? '有' : '无'})`);
    }
    normalizeAttrs(g, hasColor);
  });
  // 索引一致性：混合时全部转为非索引
  const anyNonIndexed = list.some((g) => g.index === null);
  if (anyNonIndexed) {
    list = list.map((g) => (g.index ? g.toNonIndexed() : g));
  }
  const merged = BufferGeometryUtils.mergeGeometries(list, false);
  if (!merged) throw new Error('merge: 几何体属性不一致，合并失败');
  return merged;
}

/** 带倒角的形状挤出（默认居中，深度沿 +z） */
export function extrude(shape, depth, { bevel = 0.02, bevelSeg = 2, curveSeg = 12, centered = true } = {}) {
  const g = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: 0,
    bevelSegments: bevelSeg,
    curveSegments: curveSeg,
  });
  if (centered) {
    g.computeBoundingBox();
    const bb = g.boundingBox;
    g.translate(-(bb.min.x + bb.max.x) / 2, -(bb.min.y + bb.max.y) / 2, -depth / 2);
  }
  return g;
}

/** 旋转成型：profile 为 Vector2 数组（x=半径, y=高度） */
export function lathe(profile, seg = 16, phiStart = 0, phiLength = Math.PI * 2) {
  const pts = profile.map((p) => new THREE.Vector2(Math.max(p[0], 0.0001), p[1]));
  return new THREE.LatheGeometry(pts, seg, phiStart, phiLength);
}

/**
 * 放样：沿 Y 轴堆叠截面环生成几何体（剑刃、斧头、号角等）
 * @param {Array<{y:number, ring:Array<[number,number]>}>} sections 截面环（x,z 坐标对），环顶点数须一致
 * @param {{capStart?:boolean, capEnd?:boolean}} opts
 */
export function loft(sections, opts = {}) {
  const ringCount = sections.length;
  const ringSize = sections[0].ring.length;
  const positions = [];
  const indices = [];
  const uvs = [];

  for (let s = 0; s < ringCount; s++) {
    const { y, ring } = sections[s];
    for (let j = 0; j < ringSize; j++) {
      positions.push(ring[j][0], y, ring[j][1]);
      uvs.push(j / (ringSize - 1), s / (ringCount - 1));
    }
  }
  for (let s = 0; s < ringCount - 1; s++) {
    for (let j = 0; j < ringSize; j++) {
      const j2 = (j + 1) % ringSize;
      const a = s * ringSize + j;
      const b = s * ringSize + j2;
      const c = (s + 1) * ringSize + j2;
      const d = (s + 1) * ringSize + j;
      indices.push(a, b, c, a, c, d);
    }
  }
  // 端点封盖（中心点扇形）
  const cap = (sIdx, flip) => {
    const { y, ring } = sections[sIdx];
    const centerIdx = positions.length / 3;
    let cx = 0, cz = 0;
    for (const [x, z] of ring) { cx += x; cz += z; }
    positions.push(cx / ringSize, y, cz / ringSize);
    uvs.push(0.5, flip ? 0 : 1);
    const base = sIdx * ringSize;
    for (let j = 0; j < ringSize; j++) {
      const j2 = (j + 1) % ringSize;
      if (flip) indices.push(centerIdx, base + j2, base + j);
      else indices.push(centerIdx, base + j, base + j2);
    }
  };
  if (opts.capStart !== false) cap(0, true);
  if (opts.capEnd !== false) cap(ringCount - 1, false);

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(indices);
  g.computeVertexNormals();
  return g;
}

/** 剑刃截面：菱形（带中脊），返回 [x,z] 环 */
export function bladeRing(halfWidth, halfThick) {
  return [
    [-halfWidth, 0],
    [0, halfThick],
    [halfWidth, 0],
    [0, -halfThick],
  ];
}

/** 沿噪声场位移顶点（岩石、树冠、麻袋等有机体） */
export function noiseDisplace(geo, amount, freq, noiseFn) {
  const pos = geo.attributes.position;
  const n = noiseFn || ((x, y, z) =>
    Math.sin(x * freq * 1.7 + y * freq * 2.3) * Math.cos(z * freq * 1.3 - x * freq) *
    Math.sin(y * freq * 3.1 + z * freq * 0.7));
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    const d = 1 + n(x, y, z) * amount;
    pos.setXYZ(i, x * d, y * d, z * d);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/** 悬链线点列（绳索、铁链、晾衣绳）：a、b 为端点，sag 为垂度 */
export function catenary(a, b, sag, n = 12) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n;
    const x = a[0] + (b[0] - a[0]) * t;
    const y = a[1] + (b[1] - a[1]) * t - Math.sin(t * Math.PI) * sag;
    const z = a[2] + (b[2] - a[2]) * t;
    pts.push(new THREE.Vector3(x, y, z));
  }
  return pts;
}

/** 沿点列生成管状几何 */
export function tube(points, radius, radialSeg = 6, tubularSeg) {
  const curve = new THREE.CatmullRomCurve3(points);
  return new THREE.TubeGeometry(curve, tubularSeg ?? Math.max(points.length * 2, 8), radius, radialSeg, false);
}

/** 简单矩形 Shape（可带洞） */
export function rectShape(w, h, holes = []) {
  const s = new THREE.Shape();
  s.moveTo(-w / 2, -h / 2);
  s.lineTo(w / 2, -h / 2);
  s.lineTo(w / 2, h / 2);
  s.lineTo(-w / 2, h / 2);
  s.closePath();
  for (const hole of holes) {
    const p = new THREE.Path();
    const [hx, hy, hw, hh] = hole; // 中心 x,y 与宽高
    p.moveTo(hx - hw / 2, hy - hh / 2);
    p.lineTo(hx + hw / 2, hy - hh / 2);
    p.lineTo(hx + hw / 2, hy + hh / 2);
    p.lineTo(hx - hw / 2, hy + hh / 2);
    p.closePath();
    s.holes.push(p);
  }
  return s;
}

/** 拱形洞 Shape（下半矩形 + 上半圆）：用于炉口、门洞 */
export function archShape(w, hRect, holeFrac = 1) {
  // 外轮廓
  const s = new THREE.Shape();
  const r = w / 2;
  s.moveTo(-r * holeFrac, 0);
  s.lineTo(-r * holeFrac, hRect * holeFrac);
  s.absarc(0, hRect * holeFrac, r * holeFrac, Math.PI, 0, true);
  s.lineTo(r * holeFrac, 0);
  s.closePath();
  return s;
}

/** 将几何体转为 LOD 高层/低层包装（远层用简化盒代理） */
export function makeBoxProxy(geo, material, pos = [0, 0, 0]) {
  geo.computeBoundingBox();
  const bb = geo.boundingBox;
  const size = new THREE.Vector3();
  bb.getSize(size);
  const center = new THREE.Vector3();
  bb.getCenter(center);
  const proxy = new THREE.Mesh(new THREE.BoxGeometry(size.x, size.y, size.z), material);
  proxy.position.copy(center).add(new THREE.Vector3(...pos));
  return proxy;
}

export { THREE };