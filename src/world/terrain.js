// ============================================================
// world/terrain.js —— 地形 / 远山 / 远景森林 / 散布岩石
// 地形网格用值噪声生成起伏山丘（镇区保持平坦供建筑放置）
// 远山为多层褶皱山脊帘幕，森林为实例化树冠集群
// ============================================================

import * as THREE from 'three';
import { WORLD, PALETTE, RNG_SEEDS } from '../config.js';
import { makeNoise2D, mulberry32, Rng } from '../utils/random.js';
import { noiseDisplace } from '../utils/geo.js';

function smoothstep(a, b, x) {
  const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}

/**
 * 创建地形系统
 * @returns {{group: THREE.Group, heightAt: (x:number,z:number)=>number}}
 */
export function createTerrain(M, scene) {
  const group = new THREE.Group();
  group.name = 'terrain';
  const rng = new Rng(RNG_SEEDS.terrain);
  const noise = makeNoise2D(RNG_SEEDS.terrain, 5);

  // ---------- 高度函数（解析式，供碰撞/相机复用） ----------
  const heightAt = (x, z) => {
    const d = Math.hypot(x, z);
    const flat = smoothstep(52, 92, d);          // 镇区外山丘起势
    const hills = (noise(x * 0.0075 + 100, z * 0.0075 + 50) - 0.42) * 16 * flat;
    const detailScale = 0.1 + 1.1 * smoothstep(26, 66, d);
    const detail = (noise(x * 0.045, z * 0.045) - 0.5) * 0.55 * detailScale;
    return hills + detail;
  };

  // ---------- 地面网格 ----------
  const size = WORLD.groundSize;
  const seg = 150;
  const geo = new THREE.PlaneGeometry(size, size, seg, seg);
  geo.rotateX(-Math.PI / 2);
  const pos = geo.attributes.position;
  const colors = new Float32Array(pos.count * 3);
  const cGrassDry = new THREE.Color(PALETTE.grassDry);
  const cGrassGreen = new THREE.Color(PALETTE.grassGreen);
  const cDirt = new THREE.Color(PALETTE.dirt);
  const cMud = new THREE.Color(PALETTE.mud);
  const tmp = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const y = heightAt(x, z);
    pos.setY(i, y);
    // 顶点色：草/土混合
    const n1 = noise(x * 0.02 + 300, z * 0.02);
    const n2 = noise(x * 0.09 + 700, z * 0.09);
    tmp.copy(cGrassGreen).lerp(cGrassDry, smoothstep(0.35, 0.75, n1));
    const dirtMix = smoothstep(0.55, 0.85, n2) * 0.8 + smoothstep(2.0, -1.0, y) * 0.3;
    tmp.lerp(cDirt, Math.min(0.85, dirtMix));
    if (n2 > 0.8) tmp.lerp(cMud, 0.4);
    // 黄昏暖调微扰
    const w = (noise(x * 0.013 + 900, z * 0.013) - 0.5) * 0.08;
    colors[i * 3] = tmp.r + w;
    colors[i * 3 + 1] = tmp.g + w * 0.6;
    colors[i * 3 + 2] = tmp.b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // UV 按米缩放（配合 dirt 纹理 repeat）
  const uv = geo.attributes.uv;
  for (let i = 0; i < uv.count; i++) {
    uv.setXY(i, pos.getX(i) * 0.25, pos.getZ(i) * 0.25);
  }
  const ground = new THREE.Mesh(geo, M.ground);
  ground.receiveShadow = true;
  ground.name = 'ground';
  group.add(ground);

  // ---------- 远山（三层山脊帘幕） ----------
  const mountainLayers = [
    { R: 175, H: 42, seedOff: 11, color: 0x57534e, snow: 0.0 },
    { R: 225, H: 66, seedOff: 29, color: 0x625e5c, snow: 0.55 },
    { R: 285, H: 92, seedOff: 47, color: 0x6e6a6e, snow: 0.72 },
  ];
  for (const layer of mountainLayers) {
    const ridge = makeMountainRidge(layer, noise);
    group.add(ridge);
  }

  // ---------- 远景森林（实例化树冠 + 树干） ----------
  const forest = makeDistantForest(rng, noise, heightAt);
  group.add(forest);

  // ---------- 散布岩石 ----------
  const rocks = makeScatteredRocks(rng, heightAt);
  group.add(rocks);

  scene.add(group);
  return { group, heightAt };
}

function makeMountainRidge(layer, noise) {
  const { R, H, seedOff, color, snow } = layer;
  const N = 220; // 角度分段
  const positions = [];
  const colors = [];
  const indices = [];
  const baseColor = new THREE.Color(color);
  const rockColor = new THREE.Color(0x7a7570);
  const snowColor = new THREE.Color(0xe8e8f0);
  const darkColor = new THREE.Color(0x3a3733);
  const rng = new Rng(seedOff * 7717);

  const heightAtAngle = (a) => {
    const x = Math.cos(a), z = Math.sin(a);
    let h = 0;
    h += (noise(x * 2.2 + seedOff, z * 2.2) ) * H;
    h += (noise(x * 5.5 + seedOff * 2, z * 5.5) - 0.5) * H * 0.45;
    h += (noise(x * 11 + seedOff * 3, z * 11) - 0.5) * H * 0.18;
    return Math.max(2, h + H * 0.25);
  };

  const rows = 3; // 底部 -> 山腰 -> 峰线
  for (let i = 0; i <= N; i++) {
    const a = (i / N) * Math.PI * 2;
    const peak = heightAtAngle(a);
    const cos = Math.cos(a), sin = Math.sin(a);
    // 三排：外底、中腰、峰线（带抖动）
    const rBottom = R + 46;
    const rMid = R + 16;
    const jitterB = rng.sym(6), jitterM = rng.sym(5), jitterP = rng.sym(4);
    const yBot = -6, yMid = peak * 0.42 + rng.sym(3);
    const yPeak = peak + jitterP;
    positions.push(
      cos * (rBottom + jitterB), yBot, sin * (rBottom + jitterB),
      cos * (rMid + jitterM), yMid, sin * (rMid + jitterM),
      cos * R, yPeak, sin * R,
    );
    // 颜色：底暗、腰岩色、峰按高度染雪
    colors.push(darkColor.r, darkColor.g, darkColor.b);
    const midC = baseColor.clone().lerp(rockColor, 0.5);
    colors.push(midC.r, midC.g, midC.b);
    const t = smoothstep(H * (1 - snow) * 0.9, H * 1.15, yPeak);
    const peakC = baseColor.clone().lerp(rockColor, 0.35).lerp(snowColor, t);
    colors.push(peakC.r, peakC.g, peakC.b);
  }
  for (let i = 0; i < N; i++) {
    const a = i * 3, b = (i + 1) * 3;
    // 底->腰
    indices.push(a, b, b + 1, a, b + 1, a + 1);
    // 腰->峰
    indices.push(a + 1, b + 1, b + 2, a + 1, b + 2, a + 2);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({
    vertexColors: true, roughness: 1, metalness: 0, flatShading: true, side: THREE.DoubleSide,
  }));
  mesh.name = 'mountain-' + seedOff;
  return mesh;
}

function makeDistantForest(rng, noise, heightAt) {
  const group = new THREE.Group();
  group.name = 'distant-forest';

  // 树冠：位移二十面体集群
  const blobGeo = new THREE.IcosahedronGeometry(1, 1);
  noiseDisplace(blobGeo, 0.22, 1.4);
  const canopyMat = new THREE.MeshStandardMaterial({ vertexColors: false, roughness: 0.95, metalness: 0 });
  // 用实例色区分秋季色调
  const COUNT = 1100;
  const canopy = new THREE.InstancedMesh(blobGeo, canopyMat, COUNT);
  canopy.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 1, 5);
  trunkGeo.translate(0, 0.5, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4a3a28, roughness: 1 });
  const trunkCount = 420;
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, trunkCount);

  const autumn = [PALETTE.leafOrange, PALETTE.leafRed, PALETTE.leafGold, PALETTE.leafBrown, 0x7a6a28, 0x5a6a30];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();

  let ci = 0, ti = 0;
  let guard = 0;
  while (ci < COUNT && guard < COUNT * 30) {
    guard++;
    // 环形带分布 R ∈ [78, 165]，避开街道走廊
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(78, 168);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 16 && z > -70 && z < 70) continue; // 街道走廊留空
    const y = heightAt(x, z);
    const cluster = rng.int(2, 4);
    const baseScale = rng.range(2.2, 4.6);
    for (let b = 0; b < cluster && ci < COUNT; b++) {
      const ox = rng.sym(2.2), oz = rng.sym(2.2), oy = rng.range(-0.4, 1.2);
      const sc = baseScale * rng.range(0.55, 1.0);
      v.set(x + ox, y + baseScale * 0.85 + oy + sc * 0.4, z + oz);
      e.set(rng.sym(0.2), rng.range(0, 7), rng.sym(0.2));
      q.setFromEuler(e);
      s.set(sc, sc * rng.range(0.7, 0.95), sc);
      m.compose(v, q, s);
      canopy.setMatrixAt(ci, m);
      col.set(rng.pick(autumn)).multiplyScalar(rng.range(0.75, 1.1));
      canopy.setColorAt(ci, col);
      ci++;
    }
    if (ti < trunkCount && rng.chance(0.55)) {
      v.set(x, y, z);
      q.identity();
      const h = baseScale * rng.range(1.1, 1.6);
      s.set(1, h, 1);
      m.compose(v, q, s);
      trunks.setMatrixAt(ti, m);
      ti++;
    }
  }
  canopy.count = ci;
  trunks.count = ti;
  canopy.instanceMatrix.needsUpdate = true;
  if (canopy.instanceColor) canopy.instanceColor.needsUpdate = true;
  trunks.instanceMatrix.needsUpdate = true;
  canopy.castShadow = false;
  canopy.receiveShadow = false;
  group.add(canopy, trunks);
  return group;
}

function makeScatteredRocks(rng, heightAt) {
  const geo = new THREE.IcosahedronGeometry(1, 1);
  noiseDisplace(geo, 0.3, 1.1);
  const mat = new THREE.MeshStandardMaterial({ color: 0x7a7468, roughness: 0.95, flatShading: true });
  const COUNT = 90;
  const rocks = new THREE.InstancedMesh(geo, mat, COUNT);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
  const v = new THREE.Vector3(), s = new THREE.Vector3();
  const col = new THREE.Color();
  let n = 0, guard = 0;
  while (n < COUNT && guard < 3000) {
    guard++;
    const a = rng.range(0, Math.PI * 2);
    const r = rng.range(30, 170);
    const x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (Math.abs(x) < 12 && Math.abs(z) < 55) continue;
    const y = heightAt(x, z);
    const sc = rng.range(0.25, 1.3);
    v.set(x, y + sc * 0.25, z);
    e.set(rng.range(0, 3), rng.range(0, 7), rng.range(0, 3));
    q.setFromEuler(e);
    s.set(sc * rng.range(0.8, 1.4), sc * rng.range(0.5, 0.9), sc * rng.range(0.8, 1.4));
    m.compose(v, q, s);
    rocks.setMatrixAt(n, m);
    col.setHSL(0.09, rng.range(0.05, 0.15), rng.range(0.3, 0.48));
    rocks.setColorAt(n, col);
    n++;
  }
  rocks.count = n;
  rocks.instanceMatrix.needsUpdate = true;
  if (rocks.instanceColor) rocks.instanceColor.needsUpdate = true;
  rocks.castShadow = true;
  rocks.receiveShadow = true;
  return rocks;
}