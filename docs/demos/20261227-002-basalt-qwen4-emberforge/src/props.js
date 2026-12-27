// props.js —— 场地点缀：辘轳水井（桶轮）/ 木桶 / 烟囱烟雾（铁匠炉 + 房屋）/ 野花
// 布局避让：building.js 的 BLD（墙体+前棚）、FORGE 各工位、PATH 步道
import * as THREE from 'three';
import { toon } from './materials.js';
import { getTEX } from './textures.js';
import { bevelBox, mesh, group, mergedFrom, contactShadow, hash3, lerp } from './utils.js';
import { FORGE } from './forge.js';
import { BLD } from './building.js';

const TAU = Math.PI * 2;

/* ================= 水井（石环 + 双柱辘轳 + 辐条桶轮 + 吊桶轻摆） ================= */
function buildWell(app, G) {
  const tex = getTEX();
  const stoneMat = toon(0x8f887a, { map: tex.stoneWarm, grad: null });
  const stoneDark = toon(0x55504a, { map: tex.stone, grad: null });
  const postMat = toon(0x5d4028, { map: tex.woodDark, grad: null });
  const beamMat = toon(0x6e4c30, { map: tex.woodWarm, grad: null });
  const ropeMat = toon(0x8f7f5e, { grad: null });
  const ironMat = toon(0x4a4a52, { map: tex.metal, grad: null });

  const root = group([-3.2, 0, 3.3], 0.5);
  G.add(root);

  // 井壁：外石环 + 内壁 + 顶缘圆环 + 水面
  root.add(mesh(new THREE.CylinderGeometry(0.5, 0.55, 0.6, 14), stoneMat, { pos: [0, 0.3, 0] }));
  const inner = mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.62, 14, 1, true), stoneDark, { pos: [0, 0.31, 0], cast: false });
  inner.material = stoneDark.clone();
  inner.material.side = THREE.BackSide;
  root.add(inner);
  root.add(mesh(new THREE.TorusGeometry(0.44, 0.065, 6, 18), stoneMat, { pos: [0, 0.6, 0], rot: [Math.PI / 2, 0, 0] }));
  root.add(mesh(new THREE.CircleGeometry(0.37, 14), toon(0x27424e, { map: tex.water, grad: null }),
    { pos: [0, 0.34, 0], rot: [-Math.PI / 2, 0, 0], cast: false }));

  // 双立柱 + 横梁轴
  for (const s of [-1, 1]) {
    root.add(mesh(bevelBox(0.085, 1.3, 0.085), postMat, { pos: [s * 0.44, 1.2, 0], rot: [0, 0, -s * 0.03] }));
  }
  const axle = mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.12, 8), beamMat, { pos: [0, 1.7, 0], rot: [0, 0, Math.PI / 2] });
  root.add(axle);
  // 缠绳卷筒 + 绳圈
  root.add(mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.4, 10), postMat, { pos: [0, 1.7, 0], rot: [0, 0, Math.PI / 2] }));
  for (let i = -1; i <= 1; i++) {
    root.add(mesh(new THREE.TorusGeometry(0.088, 0.009, 4, 12), ropeMat, { pos: [i * 0.1, 1.7, 0], rot: [0, Math.PI / 2, 0], cast: false }));
  }

  // 桶轮（辐条轮盘，+X 端）
  const wheel = group([0.63, 1.7, 0]);
  root.add(wheel);
  wheel.add(mesh(new THREE.TorusGeometry(0.17, 0.022, 6, 20), beamMat, { rot: [0, Math.PI / 2, 0] }));
  for (let k = 0; k < 6; k++) {
    wheel.add(mesh(new THREE.BoxGeometry(0.016, 0.33, 0.016), beamMat, { rot: [k * Math.PI / 3, 0, 0], cast: false }));
  }
  wheel.add(mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.07, 8), ironMat, { rot: [0, 0, Math.PI / 2], cast: false }));
  // 摇柄：销 + 握球
  wheel.add(mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.1, 6), ironMat, { pos: [0.05, 0.13, 0], rot: [0, 0, Math.PI / 2], cast: false }));
  wheel.add(mesh(new THREE.SphereGeometry(0.026, 7, 6), postMat, { pos: [0.1, 0.13, 0] }));

  // 绳 + 吊桶（pivot 在卷筒下方，轻摆）
  const ropePivot = group([0, 1.6, 0]);
  root.add(ropePivot);
  const ropeGeo = new THREE.CylinderGeometry(0.011, 0.011, 0.6, 5);
  ropeGeo.translate(0, -0.3, 0);
  ropePivot.add(mesh(ropeGeo, ropeMat, { cast: false }));
  const bucket = group([0, -0.68, 0]);
  ropePivot.add(bucket);
  bucket.add(mesh(new THREE.CylinderGeometry(0.1, 0.082, 0.16, 10), toon(0x7a5433, { map: tex.woodWarm, grad: null }), { pos: [0, 0.02, 0] }));
  bucket.add(mesh(new THREE.TorusGeometry(0.098, 0.008, 4, 14), ironMat, { pos: [0, 0.07, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  bucket.add(mesh(new THREE.TorusGeometry(0.086, 0.008, 4, 14), ironMat, { pos: [0, -0.03, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  bucket.add(mesh(new THREE.TorusGeometry(0.09, 0.007, 4, 12, Math.PI), ironMat, { pos: [0, 0.1, 0], rot: [0, 0, 0], cast: false }));

  app.updaters.push((t) => {
    ropePivot.rotation.z = 0.035 * Math.sin(t * 0.9 + 1.3);
    ropePivot.rotation.x = 0.025 * Math.sin(t * 0.65);
  });
  G.add(contactShadow(-3.2, 3.3, 1.35, 0.34));
}

/* ================= 木桶 ================= */
function makeBarrel(app, G, x, z, { h = 0.52, r = 0.2, rotY = 0, lying = false } = {}) {
  const tex = getTEX();
  const woodMat = toon(0x7a5433, { map: tex.woodWarm, grad: null });
  const topMat = toon(0x8a6440, { map: tex.woodLight, grad: null });
  const bandMat = toon(0x4a4a52, { map: tex.metal, grad: null });

  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.82, h, 11), woodMat, {}));
  const bandYs = [-h * 0.32, 0, h * 0.32];
  const bandRs = [r * 0.9, r * 0.94, r * 0.9];
  for (let i = 0; i < 3; i++) {
    g.add(mesh(new THREE.TorusGeometry(bandRs[i], 0.011, 4, 15), bandMat, { pos: [0, bandYs[i], 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  }
  g.add(mesh(new THREE.CylinderGeometry(r * 0.88, r * 0.88, 0.025, 11), topMat, { pos: [0, h / 2 - 0.008, 0], cast: false }));
  if (lying) {
    g.rotation.z = Math.PI / 2;
    g.position.set(x, r * 0.84, z);
    g.rotation.y = rotY;
  } else {
    g.position.set(x, h / 2, z);
    g.rotation.y = rotY;
  }
  G.add(g);
  return g;
}

function buildBarrels(app, G) {
  makeBarrel(app, G, -4.42, -1.05, { rotY: 0.4 });
  makeBarrel(app, G, -4.62, -1.82, { rotY: 1.7, h: 0.46, r: 0.18 });
  makeBarrel(app, G, -2.3, 3.95, { rotY: 0.75, lying: true });
  G.add(contactShadow(-4.42, -1.05, 0.52, 0.32));
  G.add(contactShadow(-4.62, -1.82, 0.48, 0.3));
  G.add(contactShadow(-2.3, 3.95, 0.62, 0.3));
}

/* ================= 烟囱烟雾（Sprite  puff 循环，纯 t 确定性） ================= */
function makeSmoke(G, { origin, count, period, rise, size, grow, driftX, driftZ, color, maxOpacity, seed, spin = 0.06 }) {
  const tex = getTEX();
  const puffs = [];
  for (let i = 0; i < count; i++) {
    const m = new THREE.SpriteMaterial({
      map: tex.smoke, transparent: true, depthWrite: false,
      color, opacity: 0,
    });
    const s = new THREE.Sprite(m);
    s.renderOrder = 6;
    G.add(s);
    puffs.push({ s, m, ph: i / count, j: hash3(seed, i, 11) });
  }
  return { puffs, origin, period, rise, size, grow, driftX, driftZ, maxOpacity, spin };
}

function updateSmoke(sys, t) {
  const { puffs, origin, period, rise, size, grow, driftX, driftZ, maxOpacity, spin } = sys;
  for (let i = 0; i < puffs.length; i++) {
    const p = puffs[i];
    const life = ((t / period) + p.ph + p.j * 0.13) % 1;
    const dx = driftX * Math.pow(life, 1.5);
    const dz = driftZ * Math.pow(life, 1.5);
    p.s.position.set(
      origin[0] + dx + 0.05 * Math.sin(t * 0.8 + i * 2.1) * life,
      origin[1] + rise * Math.pow(life, 0.85),
      origin[2] + dz + 0.04 * Math.sin(t * 0.6 + i * 1.7) * life,
    );
    const sc = size * (0.3 + grow * life);
    p.s.scale.set(sc, sc, 1);
    p.m.opacity = maxOpacity * Math.pow(Math.max(0, Math.sin(Math.PI * life)), 0.9);
    p.m.rotation = p.j * TAU + t * spin * (p.j > 0.5 ? 1 : -1);
  }
}

/* ================= 野花（拒绝采样，避让建筑/工区/步道/井） ================= */
function distToPolyline(x, z, pts) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az;
    const wx = x - ax, wz = z - az;
    const len2 = vx * vx + vz * vz;
    const u = len2 > 0 ? Math.max(0, Math.min(1, (wx * vx + wz * vz) / len2)) : 0;
    const dx = wx - vx * u, dz = wz - vz * u;
    best = Math.min(best, Math.hypot(dx, dz));
  }
  return best;
}

function inAnyZone(x, z) {
  // 建筑+前棚
  if (x > BLD.X0 - 0.5 && x < BLD.X1 + 0.6 && z > BLD.Z0 - 0.4 && z < BLD.PORCH_Z + 0.35) return true;
  // 武器架（西墙外）
  if (Math.hypot(x + 4.72, z - 0.62) < 1.05) return true;
  // 工作台（西庭院）
  if (x > -5.45 && x < -4.1 && z > 1.3 && z < 3.3) return true;
  // 铁匠工区（炉台/砧/淬火/砂轮/煤堆/柴堆/围栏内场）
  if (x > 1.3 && x < 5.85 && z > -4.0 && z < 2.55) return true;
  // 水井
  if (Math.hypot(x + 3.2, z - 3.3) < 1.05) return true;
  // 步道
  if (distToPolyline(x, z, FORGE.PATH) < 0.5) return true;
  return false;
}

function insideBase(x, z) {
  // base.js 超椭圆轮廓（RX 5.95, RZ 5.05, p=3, 含噪声）的安全内缩
  const a = Math.abs(x) / 5.25, b = Math.abs(z) / 4.45;
  return a * a * a + b * b * b < 0.9;
}

function buildFlowers(app, G) {
  const rng = app.rng;
  const target = 46;
  const pts = [];
  for (let tries = 0; tries < 600 && pts.length < target; tries++) {
    const th = rng.f() * TAU;
    const rr = Math.sqrt(rng.f());
    const x = Math.cos(th) * 5.25 * rr, z = Math.sin(th) * 4.45 * rr;
    if (!insideBase(x, z)) continue;
    if (inAnyZone(x, z)) continue;
    // 与已放花保持最小间距
    let ok = true;
    for (const p of pts) {
      if (Math.hypot(p[0] - x, p[1] - z) < 0.34) { ok = false; break; }
    }
    if (ok) pts.push([x, z, 0.09 + rng.f() * 0.09, rng.f()]);
  }

  const stemGeo = new THREE.CylinderGeometry(0.008, 0.012, 1, 4);
  stemGeo.translate(0, 0.5, 0);
  const stemTr = pts.map(([x, z, h]) => ({ pos: [x, 0, z], scale: [1, h, 1] }));
  const stemMesh = new THREE.Mesh(mergedFrom(stemGeo, stemTr), toon(0x5f7a3a, { grad: null }));
  stemMesh.castShadow = false;
  G.add(stemMesh);

  const palette = [0xd8484f, 0xf0c04a, 0xeee8d8, 0xb078c0];
  const headGeo = new THREE.IcosahedronGeometry(0.032, 0);
  const centers = [];
  palette.forEach((color, ci) => {
    const sub = pts.filter((_, i) => i % palette.length === ci);
    if (!sub.length) return;
    const tr = sub.map(([x, z, h, r]) => {
      const ox = (r - 0.5) * 0.03, oz = (hash3(ci, Math.floor(x * 97), 3) - 0.5) * 0.03;
      centers.push({ pos: [x + ox, h + 0.012, z + oz], scale: 0.75 + r * 0.5 });
      return { pos: [x + ox, h, z + oz], scale: 0.75 + r * 0.55, rot: [r * 0.5, r * TAU, 0] };
    });
    const m = new THREE.Mesh(mergedFrom(headGeo, tr), toon(color, { grad: null, flat: true }));
    m.castShadow = false;
    G.add(m);
  });
  const centerMesh = new THREE.Mesh(mergedFrom(new THREE.IcosahedronGeometry(0.013, 0), centers), toon(0x6b4f2a, { grad: null }));
  centerMesh.castShadow = false;
  G.add(centerMesh);
}

/* ================= 入口 ================= */
export function buildProps(app) {
  const G = new THREE.Group();
  G.name = 'props';
  app.scene.add(G);

  buildWell(app, G);
  buildBarrels(app, G);
  buildFlowers(app, G);

  // 烟雾：铁匠炉烟囱（浓、快）+ 房屋烟囱（淡、慢）
  const forgeSmoke = makeSmoke(G, {
    origin: FORGE.SMOKE, count: 8, period: 4.0, rise: 2.5, size: 0.42, grow: 2.3,
    driftX: 0.75, driftZ: 0.35, color: 0xa8a196, maxOpacity: 0.5, seed: 5, spin: 0.07,
  });
  const chimZ = (BLD.Z0 + BLD.Z1) / 2; // = -1.7，屋脊 z（building.js 同款）
  const houseSmoke = makeSmoke(G, {
    origin: [-3.3, 6.6, chimZ], count: 5, period: 6.0, rise: 1.9, size: 0.3, grow: 2.0,
    driftX: 0.5, driftZ: 0.22, color: 0xc9c2b6, maxOpacity: 0.3, seed: 9, spin: 0.04,
  });
  app.updaters.push((t) => {
    updateSmoke(forgeSmoke, t);
    updateSmoke(houseSmoke, t);
  });

  return { group: G };
}
