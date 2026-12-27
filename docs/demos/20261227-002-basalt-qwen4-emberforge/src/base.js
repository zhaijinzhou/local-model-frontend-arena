// base.js —— 不规则石质底座 + 泥土顶面 + 苔藓/草簇
import * as THREE from 'three';
import { makeRng, loft, jitterGeometry, mergedFrom } from './utils.js';
import { getTEX } from './textures.js';
import { toon } from './materials.js';

const TAU = Math.PI * 2;

// 超椭圆 + 周期噪声的底座轮廓（闭合、无缝）
function outlinePoint(theta, rx, rz, p = 3.0, seedPh = 0) {
  const c = Math.abs(Math.cos(theta)), s = Math.abs(Math.sin(theta));
  let r = 1 / Math.pow(Math.pow(c, p) + Math.pow(s, p), 1 / p);
  r *= 1
    + 0.055 * Math.sin(3 * theta + 1.3 + seedPh)
    + 0.042 * Math.sin(5 * theta + 4.1 - seedPh * 0.7)
    + 0.028 * Math.sin(8 * theta + 2.2 + seedPh * 1.9)
    + 0.018 * Math.sin(13 * theta + 5.6);
  return { x: rx * r * Math.cos(theta), z: rz * r * Math.sin(theta) };
}

function outlineRing(y, rx, rz, scale, segs, p, seedPh) {
  const pts = [];
  for (let j = 0; j < segs; j++) {
    const th = (j / segs) * TAU;
    const q = outlinePoint(th, rx, rz, p, seedPh);
    pts.push(new THREE.Vector3(q.x * scale, y, q.z * scale));
  }
  return pts;
}

export function buildBase(app) {
  const { scene, rng } = app;
  const tex = getTEX();
  const g = new THREE.Group();
  g.name = 'base';

  const RX = 5.95, RZ = 5.05;
  const SEGS = 96;

  /* ---- 岩层侧面（loft，带层理纹理）---- */
  const strataTex = tex.strata.clone();
  strataTex.repeat.set(5, 1.6);
  strataTex.needsUpdate = true;
  const strataMat = toon(0xffffff, { map: strataTex, grad: null, flat: true });

  // 侧面轮廓：顶部 1.0 → 底部略收 0.9，中段带台阶感
  const rings = [];
  const levels = [
    { y: -1.12, s: 0.905 },
    { y: -1.02, s: 0.93 },
    { y: -0.86, s: 0.915 },
    { y: -0.78, s: 0.955 },
    { y: -0.6, s: 0.945 },
    { y: -0.5, s: 0.985 },
    { y: -0.42, s: 0.975 },
    { y: -0.3, s: 1.0 },
  ];
  for (const lv of levels) {
    rings.push(outlineRing(lv.y, RX, RZ, lv.s, SEGS, 3.0, 0));
  }
  const sideGeo = loft(rings, { capStart: true, capEnd: false });
  // UV 重映射：loft 的 u 是 0..1 环向 —— 直接放大 repeat
  const rockSide = new THREE.Mesh(sideGeo, strataMat);
  rockSide.castShadow = true;
  rockSide.receiveShadow = true;
  g.add(rockSide);

  /* ---- 底部封边暗石 ---- */
  const bottomGeo = new THREE.CylinderGeometry(1, 1, 0.14, 40);
  bottomGeo.scale(RX * 0.9, 1, RZ * 0.9);
  const bottomMat = toon(0x2a241c, { grad: null });
  const bottom = new THREE.Mesh(bottomGeo, bottomMat);
  bottom.position.y = -1.14;
  g.add(bottom);

  /* ---- 泥土顶面（挤出，顶盖即地面 y=0）---- */
  const shape = new THREE.Shape();
  const DTH = 0.34; // 挤出厚度
  for (let j = 0; j <= SEGS; j++) {
    const th = (j / SEGS) * TAU;
    const q = outlinePoint(th, RX, RZ, 3.0, 0);
    const x = q.x, y = -q.z; // rotateX(-90°) 后 world z = -shapeY
    if (j === 0) shape.moveTo(x, y); else shape.lineTo(x, y);
  }
  const dirtGeo = new THREE.ExtrudeGeometry(shape, { depth: DTH, bevelEnabled: false, steps: 1, curveSegments: 4 });
  dirtGeo.rotateX(-Math.PI / 2);
  dirtGeo.translate(0, 0, 0);
  // 挤出体 y ∈ [0, DTH]（shape 的 z 变 world y），平移使顶面在 y=0
  dirtGeo.translate(0, -DTH + 0.02, 0);
  const dirtTex = tex.dirt.clone();
  dirtTex.repeat.set(0.32, 0.32);
  dirtTex.needsUpdate = true;
  const dirtMat = toon(0x8a7a5e, { map: dirtTex, grad: null, flat: true });
  const dirt = new THREE.Mesh(dirtGeo, dirtMat);
  dirt.receiveShadow = true;
  dirt.name = 'ground';
  g.add(dirt);

  /* ---- 苔藓斑块 ---- */
  const mossMat = toon(0x51713a, { map: tex.moss, alphaTest: 0.35, side: THREE.DoubleSide, grad: null });
  const mossGeo = new THREE.CircleGeometry(0.3, 7);
  mossGeo.rotateX(-Math.PI / 2);
  const mossTr = [];
  for (let i = 0; i < 16; i++) {
    const th = rng.f() * TAU;
    const rr = Math.sqrt(rng.f()) * 0.92;
    const q = outlinePoint(th, RX, RZ, 3.0, 0);
    const x = q.x * rr, z = q.z * rr;
    // 建筑与炉子区域少放
    if (x > -4.6 && x < 1.4 && z > -4.0 && z < 0.8 && rng.chance(0.75)) continue;
    mossTr.push({
      pos: [x, 0.015, z],
      rot: [0, rng.f() * TAU, 0],
      scale: [0.7 + rng.f() * 1.6, 1, 0.7 + rng.f() * 1.6],
    });
  }
  if (mossTr.length) {
    const mossMerged = mergedFrom(mossGeo, mossTr);
    const mossMesh = new THREE.Mesh(mossMerged, mossMat);
    mossMesh.receiveShadow = true;
    g.add(mossMesh);
  }

  /* ---- 草簇（交叉面片，3 组色调合并）---- */
  const blade = new THREE.PlaneGeometry(0.3, 0.34);
  blade.translate(0, 0.17, 0);
  // 三片交叉草叶合并成一个几何
  const tuftGeo = (() => {
    const b1 = blade.clone();
    const b2 = blade.clone();
    b2.rotateY(Math.PI / 3);
    const b3 = blade.clone();
    b3.rotateY(-Math.PI / 3);
    // 手动合并（避免再引入依赖顺序问题）
    const geos = [b1, b2, b3];
    const posArr = [], normArr = [], uvArr = [], idxArr = [];
    let vo = 0;
    for (const gg of geos) {
      const p = gg.attributes.position, n = gg.attributes.normal, u = gg.attributes.uv, ix = gg.index;
      for (let i = 0; i < p.count; i++) {
        posArr.push(p.getX(i), p.getY(i), p.getZ(i));
        normArr.push(n.getX(i), n.getY(i), n.getZ(i));
        uvArr.push(u.getX(i), u.getY(i));
      }
      for (let i = 0; i < ix.count; i++) idxArr.push(ix.getX(i) + vo);
      vo += p.count;
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(posArr, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(normArr, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uvArr, 2));
    out.setIndex(idxArr);
    return out;
  })();

  const grassTones = [0x77a24e, 0x8db45c, 0x66913f];
  const grassTr = [];
  for (let i = 0; i < 150; i++) {
    const th = rng.f() * TAU;
    const rr = Math.sqrt(rng.f()) * 0.97;
    const q = outlinePoint(th, RX, RZ, 3.0, 0);
    const x = q.x * rr, z = q.z * rr;
    // 中心建筑区稀疏
    if (x > -4.8 && x < 2.0 && z > -4.2 && z < 1.6 && rng.chance(0.8)) continue;
    grassTr.push({
      pos: [x, 0.0, z],
      rot: [0, rng.f() * TAU, 0],
      scale: 0.55 + rng.f() * 0.9,
    });
  }
  for (let tone = 0; tone < grassTones.length; tone++) {
    const sub = grassTr.filter((_, i) => i % 3 === tone);
    if (!sub.length) continue;
    const gm = toon(grassTones[tone], { map: tex.grass, alphaTest: 0.4, side: THREE.DoubleSide, grad: null });
    const merged = mergedFrom(tuftGeo, sub);
    const m = new THREE.Mesh(merged, gm);
    m.castShadow = false;
    m.receiveShadow = true;
    g.add(m);
  }

  /* ---- 散落小石 ---- */
  const stoneMat = toon(0x8b8d94, { grad: null, flat: true });
  const stoneTr = [];
  for (let i = 0; i < 30; i++) {
    const th = rng.f() * TAU;
    const rr = 0.55 + Math.sqrt(rng.f()) * 0.42;
    const q = outlinePoint(th, RX, RZ, 3.0, 0);
    const x = q.x * rr, z = q.z * rr;
    const r = 0.05 + rng.f() * 0.12;
    stoneTr.push({
      pos: [x, r * 0.35, z],
      rot: [rng.f() * 0.6, rng.f() * TAU, rng.f() * 0.6],
      scale: [1 + rng.f(), 0.55 + rng.f() * 0.5, 1 + rng.f()],
    });
  }
  const stoneGeo = jitterGeometry(new THREE.IcosahedronGeometry(0.1, 0), 0.03, 5);
  const stones = new THREE.Mesh(mergedFrom(stoneGeo, stoneTr), stoneMat);
  stones.castShadow = true;
  stones.receiveShadow = true;
  g.add(stones);

  scene.add(g);
  return { group: g, ground: dirt };
}