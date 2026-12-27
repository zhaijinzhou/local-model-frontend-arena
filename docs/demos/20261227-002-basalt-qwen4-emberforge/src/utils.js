// utils.js —— 通用几何/数学/网格辅助库（全部程序化，无外部资源）
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

/* ---------------- 随机数 ---------------- */
export function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function makeRng(seed = 1234) {
  const f = mulberry32(seed);
  return {
    f,
    range: (a, b) => a + (b - a) * f(),
    int: (a, b) => (b === undefined ? Math.floor(f() * a) : Math.floor(a + (b - a + 1) * f())),
    pick: (arr) => arr[Math.floor(f() * arr.length)],
    chance: (p = 0.5) => f() < p,
    sign: () => (f() < 0.5 ? -1 : 1),
  };
}

/* ---------------- 数学小工具 ---------------- */
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export function smoothstep(a, b, x) {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
}

// 位置哈希噪声：同一坐标永远得到同一值（保证共享顶点不裂缝）
export function hash3(x, y, z, seed = 1) {
  let h = seed * 374761393 + Math.imul(x | 0, 668265263) + Math.imul(y | 0, 2246822519) + Math.imul(z | 0, 3266489917);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

// 按坐标哈希做顶点抖动（碎石/岩石/石墙表面用）
export function jitterGeometry(geo, amt = 0.03, seed = 1) {
  const pos = geo.attributes.position;
  const q = 1e4; // 量化到网格，保证重合顶点位移一致
  for (let i = 0; i < pos.count; i++) {
    const x = Math.round(pos.getX(i) * q), y = Math.round(pos.getY(i) * q), z = Math.round(pos.getZ(i) * q);
    const nx = (hash3(x, y, z, seed) - 0.5) * 2 * amt;
    const ny = (hash3(x + 71, y, z, seed) - 0.5) * 2 * amt;
    const nz = (hash3(x, y + 137, z, seed) - 0.5) * 2 * amt;
    pos.setXYZ(i, pos.getX(i) + nx, pos.getY(i) + ny, pos.getZ(i) + nz);
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

/* ---------------- 形状 / 挤出 ---------------- */
export function roundedRectShape(w, h, r) {
  const s = new THREE.Shape();
  const x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

// 中心对齐、带倒角的盒体（木工感：所有木件/石件都用它）
export function bevelBox(w, h, d, { bevel = 0.02, seg = 2, curveSeg = 2 } = {}) {
  const b = Math.min(bevel, w / 3, h / 3, d / 3);
  const shape = roundedRectShape(w - 2 * b, h - 2 * b, Math.min(b * 1.6, (w - 2 * b) / 3, (h - 2 * b) / 3));
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: d - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b,
    bevelSegments: seg, curveSegments: curveSeg, steps: 1,
  });
  geo.translate(0, 0, -(d - 2 * b) / 2);
  return geo;
}

/* ---------------- 放样（loft） ---------------- */
// rings: [[Vector3,...], ...] 每环点数相同；生成侧面 + 可选端盖 + UV
export function loft(rings, { capStart = true, capEnd = true, uvScaleU = 1, uvScaleV = 1 } = {}) {
  const n = rings[0].length;
  const R = rings.length;
  const positions = [], uvs = [], indices = [];
  for (let i = 0; i < R; i++) {
    for (let j = 0; j < n; j++) {
      const p = rings[i][j];
      positions.push(p.x, p.y, p.z);
      uvs.push((j / n) * uvScaleU, (i / (R - 1 || 1)) * uvScaleV);
    }
  }
  for (let i = 0; i < R - 1; i++) {
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n;
      const a = i * n + j, b = i * n + j2, c = (i + 1) * n + j, d = (i + 1) * n + j2;
      indices.push(a, c, b, b, c, d);
    }
  }
  const pushCap = (ringIdx, flip) => {
    const ring = rings[ringIdx];
    const cx = ring.reduce((s, p) => s + p.x, 0) / n;
    const cy = ring.reduce((s, p) => s + p.y, 0) / n;
    const cz = ring.reduce((s, p) => s + p.z, 0) / n;
    const ci = positions.length / 3;
    positions.push(cx, cy, cz); uvs.push(0.5, 0.5);
    for (let j = 0; j < n; j++) {
      const j2 = (j + 1) % n;
      if (flip) indices.push(ci, ringIdx * n + j2, ringIdx * n + j);
      else indices.push(ci, ringIdx * n + j, ringIdx * n + j2);
    }
  };
  if (capStart) pushCap(0, true);
  if (capEnd) pushCap(R - 1, false);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

// 圆环点集（用于放样）：center 圆心，u/v 为环平面基向量
function circleRing(center, u, v, radius, segs, radiusFn = null, k = 0) {
  const pts = [];
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2;
    const r = radiusFn ? radiusFn(a, k) : radius;
    pts.push(new THREE.Vector3(
      center.x + (u.x * Math.cos(a) + v.x * Math.sin(a)) * r,
      center.y + (u.y * Math.cos(a) + v.y * Math.sin(a)) * r,
      center.z + (u.z * Math.cos(a) + v.z * Math.sin(a)) * r,
    ));
  }
  return pts;
}

// 沿曲线变半径管（兽角、树干、麻绳、树根）
export function taperedTube(curve, radiusFn, tubularSegs = 16, radialSegs = 8, cap = true) {
  const frames = curve.computeFrenetFrames(tubularSegs, false);
  const rings = [];
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const p = curve.getPointAt(t);
    const N = frames.normals[i], B = frames.binormals[i];
    rings.push(circleRing(p, N, B, 1, radialSegs, (a) => radiusFn(t, a), i));
  }
  return loft(rings, { capStart: cap, capEnd: cap });
}

// 沿曲线的方木梁（屋顶椽子、招牌支架、围栏）
export function rectBeamAlongCurve(curve, w, h, segs = 12) {
  const frames = curve.computeFrenetFrames(segs, false);
  const rings = [];
  for (let i = 0; i <= segs; i++) {
    const p = curve.getPointAt(i / segs);
    const N = frames.normals[i], B = frames.binormals[i];
    // 梁截面：局部 "上"=N "右"=B，矩形四点
    const hw = w / 2, hh = h / 2;
    const pts = [
      new THREE.Vector3().copy(p).addScaledVector(N, hh).addScaledVector(B, hw),
      new THREE.Vector3().copy(p).addScaledVector(N, hh).addScaledVector(B, -hw),
      new THREE.Vector3().copy(p).addScaledVector(N, -hh).addScaledVector(B, -hw),
      new THREE.Vector3().copy(p).addScaledVector(N, -hh).addScaledVector(B, hw),
    ];
    rings.push(pts);
  }
  return loft(rings, { capStart: true, capEnd: true });
}

/* ---------------- 岩石 ---------------- */
export function makeRock(radius = 0.3, detail = 1, rough = 0.35, rng = makeRng(7), { squash = 1, seed = 3 } = {}) {
  const geo = new THREE.IcosahedronGeometry(radius, detail);
  jitterGeometry(geo, radius * rough, seed);
  if (squash !== 1) {
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) pos.setY(i, pos.getY(i) * squash);
    pos.needsUpdate = true;
    geo.computeVertexNormals();
  }
  return geo;
}

/* ---------------- 链条（真实环环相扣） ---------------- */
export function makeChain(a, b, { links = 10, linkR = 0.035, wireR = 0.009, sag = 0.14, mat = null } = {}) {
  const g = new THREE.Group();
  const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
  mid.y -= sag;
  const curve = new THREE.QuadraticBezierCurve3(a.clone(), mid, b.clone());
  const pts = curve.getSpacedPoints(links); // links+1 个点
  const up = new THREE.Vector3(0, 1, 0);
  for (let i = 0; i < links; i++) {
    const p0 = pts[i], p1 = pts[i + 1];
    const center = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    const dir = new THREE.Vector3().subVectors(p1, p0).normalize();
    const torus = new THREE.TorusGeometry(linkR, wireR, 6, 14);
    // 环平面包含链方向：先让 torus 法线垂直于 dir
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), dir);
    m.compose(center, q, new THREE.Vector3(1, 1, 1));
    // torus 默认在 XY 平面（法线 +Z）；绕局部 Z 交替转 90°
    const spin = new THREE.Matrix4().makeRotationZ(i % 2 === 0 ? Math.PI / 2 : 0);
    m.multiply(spin);
    torus.applyMatrix4(m);
    const mesh = new THREE.Mesh(torus, mat);
    mesh.castShadow = true;
    g.add(mesh);
  }
  return g;
}

/* ---------------- 批量实例合并（性能：数百瓦片/铆钉 → 1 次 draw call） ---------------- */
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _e = new THREE.Euler(), _s = new THREE.Vector3(), _p = new THREE.Vector3();
export function mergedFrom(baseGeo, transforms) {
  const geos = [];
  for (const t of transforms) {
    const g = baseGeo.clone();
    if (t.mat) {
      g.applyMatrix4(t.mat); // 基向量矩阵（表面贴合）
    } else {
      _p.fromArray(t.pos || [0, 0, 0]);
      _e.fromArray(t.rot || [0, 0, 0]);
      _q.setFromEuler(_e);
      const sc = t.scale ?? 1;
      if (Array.isArray(sc)) _s.fromArray(sc); // scale 为 [x,y,z] 数组时按分量解析（与 mesh() 一致）
      else _s.set(sc, t.scaleY ?? sc, t.scaleZ ?? sc);
      _m.compose(_p, _q, _s);
      g.applyMatrix4(_m);
    }
    geos.push(g);
  }
  const merged = mergeGeometries(geos, false);
  geos.forEach((g) => g.dispose());
  return merged;
}

// 用基向量构造放置矩阵（表面贴合用）
export function basisMatrix(pos, xAxis, yAxis, zAxis, extraRot = null, scale = 1) {
  const m = new THREE.Matrix4().makeBasis(
    xAxis.clone().normalize(), yAxis.clone().normalize(), zAxis.clone().normalize(),
  );
  const q = new THREE.Quaternion().setFromRotationMatrix(m);
  if (extraRot) q.multiply(new THREE.Quaternion().setFromEuler(extraRot));
  const s = typeof scale === 'number' ? new THREE.Vector3(scale, scale, scale) : scale;
  return new THREE.Matrix4().compose(pos.clone(), q, s);
}

/* ---------------- 接触阴影贴片 ---------------- */
let _shadowTex = null;
export function shadowTexture() {
  if (_shadowTex) return _shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.38)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  _shadowTex = new THREE.CanvasTexture(c);
  return _shadowTex;
}

// 地面接触阴影（软阴影补丁）：返回需要 add 的 Mesh
export function contactShadow(x, z, size, opacity = 0.4, y = 0.012) {
  const mat = new THREE.MeshBasicMaterial({
    map: shadowTexture(), transparent: true, opacity, depthWrite: false,
    color: 0x000000, blending: THREE.NormalBlending,
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
  m.rotation.x = -Math.PI / 2;
  m.position.set(x, y, z);
  m.renderOrder = 2;
  return m;
}

/* ---------------- 快速建 mesh 辅助 ---------------- */
export function mesh(geo, mat, { pos = [0, 0, 0], rot = [0, 0, 0], scale = 1, cast = true, receive = true, renderOrder = 0 } = {}) {
  const m = new THREE.Mesh(geo, mat);
  m.position.fromArray(pos);
  m.rotation.fromArray(rot);
  if (typeof scale === 'number') m.scale.setScalar(scale); else m.scale.fromArray(scale);
  m.castShadow = cast;
  m.receiveShadow = receive;
  m.renderOrder = renderOrder;
  return m;
}

export function group(pos = [0, 0, 0], rotY = 0) {
  const g = new THREE.Group();
  g.position.fromArray(pos);
  g.rotation.y = rotY;
  return g;
}