// ============================================================
// world/road.js —— 弯曲石板街道
// 程序化生成：泥土路基带 + 不规则石板(InstancedMesh x5 变体) +
// 路缘石 + 水坑/泥斑 + 石缝杂草 + 巷道小径
// 每块石板独立轮廓、厚度、颜色、旋转与高度差
// ============================================================

import * as THREE from 'three';
import { WORLD, PALETTE, RNG_SEEDS } from '../config.js';
import { Rng } from '../utils/random.js';
import { extrude, merge } from '../utils/geo.js';
import { streetCurve, streetFrame, streetLength, halfWidth } from './street.js';
import { getLayout } from './layout.js';
import { registry } from './registry.js';

/** 沿曲线生成带状几何（泥土路等） */
function curveRibbon(curve, t0, t1, widthFn, yFn, segs, uvScale = 0.25) {
  const positions = [], uvs = [], indices = [];
  let acc = 0;
  let prev = null;
  for (let i = 0; i <= segs; i++) {
    const t = t0 + (t1 - t0) * (i / segs);
    const frame = streetFrame(t);
    if (prev) acc += prev.distanceTo(frame.pos);
    prev = frame.pos;
    const w = widthFn(t) / 2;
    const y = yFn(t, i);
    const lx = frame.pos.x - frame.nor.x * w, lz = frame.pos.z - frame.nor.z * w;
    const rx = frame.pos.x + frame.nor.x * w, rz = frame.pos.z + frame.nor.z * w;
    positions.push(lx, y, lz, rx, y, rz);
    uvs.push(0, acc * uvScale, 1, acc * uvScale);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 直线带几何（巷道小径） */
function stripGeometry(px, pz, dirX, dirZ, len, w0, w1, y, segs = 6, uvScale = 0.25) {
  const positions = [], uvs = [], indices = [];
  const perpX = -dirZ, perpZ = dirX;
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const d = len * t;
    const w = (w0 + (w1 - w0) * t) / 2;
    const cx = px + dirX * d, cz = pz + dirZ * d;
    positions.push(cx - perpX * w, y, cz - perpZ * w, cx + perpX * w, y, cz + perpZ * w);
    uvs.push(0, d * uvScale, 1, d * uvScale);
    if (i < segs) {
      const a = i * 2;
      indices.push(a, a + 1, a + 3, a, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/** 不规则石板轮廓几何（单位尺寸 ~1m，供实例缩放） */
function cobbleGeometry(rng) {
  const n = rng.int(5, 8);
  const pts = [];
  let angleSum = 0;
  const angles = [];
  for (let i = 0; i < n; i++) angles.push(rng.range(0, Math.PI * 2));
  angles.sort((a, b) => a - b);
  for (let i = 0; i < n; i++) {
    const a = angles[i] + (i > 0 ? rng.range(0, 0.3) : 0);
    const r = rng.range(0.36, 0.5);
    pts.push(new THREE.Vector2(Math.cos(a) * r, Math.sin(a) * r));
  }
  const shape = new THREE.Shape(pts);
  const geo = extrude(shape, 0.13, { bevel: 0.045, bevelSeg: 1, curveSeg: 2, centered: true });
  geo.rotateX(-Math.PI / 2); // 挤出面朝上
  return geo;
}

export function createRoad(M, scene) {
  const group = new THREE.Group();
  group.name = 'road';
  const rng = new Rng(RNG_SEEDS.road);
  const layout = getLayout();

  // ---------- 泥土路基（含路肩） ----------
  const dirtGeo = curveRibbon(
    streetCurve, 0, 1,
    (t) => WORLD.streetWidth + 2.6 + Math.sin(t * 40) * 0.3,
    (t) => 0.015 + Math.sin(t * 63) * 0.008,
    160,
  );
  const dirtMesh = new THREE.Mesh(dirtGeo, M.dirt);
  dirtMesh.receiveShadow = true;
  dirtMesh.name = 'road-dirt';
  group.add(dirtMesh);

  // ---------- 巷道小径 ----------
  const alleyGeos = [];
  for (const a of layout.alleys) {
    const frame = streetFrame(a.t);
    const inwardX = frame.nor.x * a.side, inwardZ = frame.nor.z * a.side;
    const startX = frame.pos.x + inwardX * (halfWidth + 0.1);
    const startZ = frame.pos.z + inwardZ * (halfWidth + 0.1);
    const w = Math.max(1.4, Math.min(2.6, a.w));
    alleyGeos.push(stripGeometry(startX, startZ, inwardX, inwardZ, 6.5, w, w * 0.8, 0.02));
  }
  if (alleyGeos.length) {
    const alleyMesh = new THREE.Mesh(merge(alleyGeos), M.dirt);
    alleyMesh.receiveShadow = true;
    group.add(alleyMesh);
  }

  // ---------- 石板路（5 种变体 InstancedMesh） ----------
  const variants = [];
  for (let v = 0; v < 5; v++) variants.push({ geo: cobbleGeometry(rng), list: [] });

  const step = 0.46;
  const nT = Math.floor(streetLength / step);
  const colStep = 0.44;
  const dummy = new THREE.Object3D();
  const col = new THREE.Color();

  for (let i = 0; i <= nT; i++) {
    const t = i / nT;
    const frame = streetFrame(t);
    const across = -(halfWidth + 0.55);
    for (let o = across; o <= halfWidth + 0.55; o += colStep) {
      if (rng.chance(0.07)) continue; // 缺失石板
      const jitterO = rng.sym(0.1);
      const jitterT = rng.sym(0.12);
      const px = frame.pos.x + frame.nor.x * (o + jitterO) + frame.tan.x * jitterT;
      const pz = frame.pos.z + frame.nor.z * (o + jitterO) + frame.tan.z * jitterT;
      const vi = rng.int(0, 4);
      const v = variants[vi];
      const s = rng.range(0.4, 0.56);
      dummy.position.set(px, 0.045 + rng.sym(0.016), pz);
      dummy.rotation.set(rng.sym(0.05), rng.range(0, Math.PI * 2), rng.sym(0.05));
      dummy.scale.set(s * rng.range(0.85, 1.2), s * rng.range(0.7, 1.15), s * rng.range(0.85, 1.2));
      dummy.updateMatrix();
      v.list.push(dummy.matrix.clone());
      // 颜色：灰褐变化，偶发苔绿
      const hue = rng.chance(0.12) ? rng.range(0.2, 0.3) : rng.range(0.06, 0.12);
      const sat = rng.chance(0.12) ? rng.range(0.15, 0.3) : rng.range(0.04, 0.14);
      const lig = rng.range(0.32, 0.58);
      col.setHSL(hue, sat, lig);
      v.list[v.list.length - 1].userData = { color: col.clone() };
    }
  }

  for (const v of variants) {
    if (!v.list.length) continue;
    const im = new THREE.InstancedMesh(v.geo, M.cobble, v.list.length);
    im.name = 'cobbles';
    v.list.forEach((mat, idx) => {
      im.setMatrixAt(idx, mat);
      im.setColorAt(idx, mat.userData.color);
    });
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.receiveShadow = true;
    im.castShadow = false;
    group.add(im);
  }

  // ---------- 路缘石（两侧较大扁石） ----------
  const curbGeo = (() => {
    const shape = new THREE.Shape();
    const w = 0.62, h = 0.3;
    shape.moveTo(-w / 2, -h / 2);
    shape.lineTo(w / 2, -h / 2 + 0.02);
    shape.lineTo(w / 2 - 0.03, h / 2);
    shape.lineTo(-w / 2 + 0.04, h / 2 - 0.02);
    shape.closePath();
    const g = extrude(shape, 0.16, { bevel: 0.03, bevelSeg: 1, centered: true });
    g.rotateX(-Math.PI / 2);
    return g;
  })();
  const curbList = [];
  for (const sideSign of [-1, 1]) {
    const n = Math.floor(streetLength / 0.72);
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      const frame = streetFrame(t);
      const o = (halfWidth + 0.95) * sideSign + rng.sym(0.06);
      dummy.position.set(
        frame.pos.x + frame.nor.x * o,
        0.05 + rng.sym(0.012),
        frame.pos.z + frame.nor.z * o,
      );
      dummy.rotation.set(0, Math.atan2(frame.tan.x, frame.tan.z) + rng.sym(0.08), rng.sym(0.03));
      const s = rng.range(0.9, 1.15);
      dummy.scale.set(s, rng.range(0.8, 1.2), s);
      dummy.updateMatrix();
      curbList.push({ matrix: dummy.matrix.clone(), color: col.setHSL(0.09, rng.range(0.04, 0.12), rng.range(0.34, 0.55)).clone() });
    }
  }
  const curbIM = new THREE.InstancedMesh(curbGeo, M.cobble, curbList.length);
  curbList.forEach((c, i) => {
    curbIM.setMatrixAt(i, c.matrix);
    curbIM.setColorAt(i, c.color);
  });
  curbIM.instanceMatrix.needsUpdate = true;
  if (curbIM.instanceColor) curbIM.instanceColor.needsUpdate = true;
  curbIM.receiveShadow = true;
  curbIM.name = 'curbs';
  group.add(curbIM);

  // ---------- 水坑 ----------
  const puddleGeos = [];
  for (let i = 0; i < 9; i++) {
    const t = rng.range(0.06, 0.94);
    const frame = streetFrame(t);
    const o = rng.sym(halfWidth - 0.6);
    const px = frame.pos.x + frame.nor.x * o;
    const pz = frame.pos.z + frame.nor.z * o;
    const r = rng.range(0.35, 0.85);
    const g = new THREE.CircleGeometry(r, rng.int(7, 10));
    g.rotateX(-Math.PI / 2);
    // 边缘抖动
    const pos = g.attributes.position;
    for (let k = 1; k < pos.count; k++) {
      pos.setX(k, pos.getX(k) * rng.range(0.75, 1.25));
      pos.setZ(k, pos.getZ(k) * rng.range(0.75, 1.25));
    }
    g.translate(px, 0.062, pz);
    puddleGeos.push(g);
  }
  const puddles = new THREE.Mesh(merge(puddleGeos), M.water);
  puddles.name = 'puddles';
  puddles.renderOrder = 2;
  group.add(puddles);

  // ---------- 泥斑 ----------
  const mudGeos = [];
  for (let i = 0; i < 6; i++) {
    const t = rng.range(0.05, 0.95);
    const frame = streetFrame(t);
    const o = rng.sym(halfWidth + 0.8);
    const r = rng.range(0.5, 1.3);
    const g = new THREE.CircleGeometry(r, 8);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position;
    for (let k = 1; k < pos.count; k++) {
      pos.setX(k, pos.getX(k) * rng.range(0.7, 1.3));
      pos.setZ(k, pos.getZ(k) * rng.range(0.7, 1.3));
    }
    g.translate(frame.pos.x + frame.nor.x * o, 0.028, frame.pos.z + frame.nor.z * o);
    mudGeos.push(g);
  }
  const mud = new THREE.Mesh(merge(mudGeos), M.mud);
  mud.name = 'mud-patches';
  group.add(mud);

  // ---------- 石缝杂草（注册到全局实例收集器） ----------
  for (let i = 0; i < 320; i++) {
    const t = rng.range(0.02, 0.98);
    const frame = streetFrame(t);
    const edge = rng.chance(0.5) ? -1 : 1;
    const o = edge * (halfWidth + rng.range(-0.3, 1.3));
    registry.grassInstances.push({
      x: frame.pos.x + frame.nor.x * o + rng.sym(0.15),
      z: frame.pos.z + frame.nor.z * o + rng.sym(0.15),
      y: 0.03,
      scale: rng.range(0.45, 1.0),
      rotY: rng.range(0, Math.PI * 2),
      variant: rng.chance(0.6) ? 'dry' : 'green',
    });
  }
  // 巷道内杂草
  for (const a of layout.alleys) {
    const frame = streetFrame(a.t);
    for (let i = 0; i < 14; i++) {
      const o = halfWidth + rng.range(0.3, 4.5);
      const lateral = rng.sym(a.w * 0.4);
      registry.grassInstances.push({
        x: frame.pos.x + frame.nor.x * a.side * o + frame.tan.x * lateral,
        z: frame.pos.z + frame.nor.z * a.side * o + frame.tan.z * lateral,
        y: 0.03,
        scale: rng.range(0.5, 1.1),
        rotY: rng.range(0, Math.PI * 2),
        variant: rng.chance(0.5) ? 'dry' : 'green',
      });
    }
  }

  // ---------- 路边落叶 ----------
  for (let i = 0; i < 260; i++) {
    const t = rng.range(0.02, 0.98);
    const frame = streetFrame(t);
    const o = rng.sym(halfWidth + 1.6);
    registry.groundLeafInstances.push({
      x: frame.pos.x + frame.nor.x * o,
      z: frame.pos.z + frame.nor.z * o,
      y: 0.055 + rng.sym(0.01),
      scale: rng.range(0.7, 1.3),
      rotY: rng.range(0, Math.PI * 2),
      tint: rng.pick([0xffffff, 0xffd0a0, 0xe0b080, 0xc8a070]),
    });
  }

  scene.add(group);
  return { group };
}