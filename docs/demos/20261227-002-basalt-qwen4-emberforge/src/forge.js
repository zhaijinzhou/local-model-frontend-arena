// forge.js —— 锻造区：炉台/火箱/风箱/铁砧/打铁火花/淬火桶/砂轮机/煤堆木堆/工具架/围栏/石板地坪
// 全部程序化几何 + canvas 贴图；所有动画只依赖时间 t（确定性，暂停即冻结）
import * as THREE from 'three';
import { toon, glowMat, flameMaterial, shimmerMaterial } from './materials.js';
import { getTEX } from './textures.js';
import {
  makeRng, lerp, clamp, smoothstep, hash3, jitterGeometry, bevelBox, loft,
  mergedFrom, makeRock, taperedTube, contactShadow, mesh, group,
} from './utils.js';

/* ================= 布局常量（characters.js / props.js 共用） ================= */
export const FORGE = {
  // 炉台与火箱
  HEARTH: { x: 3.8, z: -1.5 },            // 炉台中心
  PLATFORM: { w: 2.14, d: 1.64, h: 0.5 }, // 石砌炉台（顶面 y=0.5）
  FIREBOX_Y0: 0.5,                        // 火箱墙体底
  OPENING: { x0: 3.45, x1: 4.15, y1: 1.5 }, // 正面开口（两柱之间）
  FLAME: [3.8, 0.96, -1.5],               // 火焰片中心
  SMOKE: [3.8, 3.66, -1.55],              // 烟囱口（props.js 烟雾锚点）
  // 风箱（学徒站 x=1.5 拉手柄）
  BELLOWS: { x: 2.3, z: -1.35 },
  BELLOWS_GRIP: [1.62, 0.74, -1.35],      // 手柄握点（世界坐标，学徒双手）
  BELLOWS_OMEGA: 2.4,                     // 拉泵角速度
  // 铁砧与工件
  ANVIL: { x: 2.3, z: 0.5 },              // 砧组中心（树桩顶 y=0.5）
  WORKPIECE: [2.38, 0.8425, 0.5],         // 红铁料中心
  SPARK_ORIGIN: [2.38, 0.87, 0.5],        // 火花发射点
  HAMMER_PERIOD: 1.15,                    // 打铁循环周期（秒）
  IMPACT_P: 0.52,                         // 锤落相位（0..1）
  // 其它设备
  QUENCH: { x: 3.7, z: 0.75 },            // 淬火桶
  BUCKET: [3.15, 0, 1.15],                // 水桶
  GRIND: { x: 5.0, z: 0.95 },             // 砂轮机
  COAL: { x: 4.8, z: -0.45 },             // 煤堆
  WOOD: { x: 4.3, z: -2.5 },              // 柴堆
  CAT: [4.3, 0.618, -2.5],                // 猫伏击点（柴堆顶）
  RACK: { x: 1.05, z: -0.45 },            // 工具架
  FENCE: [[1.8, 3.45], [3.0, 3.3], [4.2, 3.0], [5.0, 2.05]], // 前右围栏
  PATH: [[-1.5, 3.2], [-0.85, 3.05], [-0.15, 2.8], [0.5, 2.45], [1.1, 2.0], [1.65, 1.55], [2.0, 1.1], [2.3, 0.95]], // 门口步道
};

/* ================= 共享动画函数（forge 与 characters 严格同步） ================= */
export function bellowsPump(t) { return 0.5 - 0.5 * Math.cos(t * FORGE.BELLOWS_OMEGA); }
export function bellowsGap(t) { return lerp(0.17, 0.06, bellowsPump(t)); }   // 皮老虎张开高度
export function bellowsTopY(t) { return 0.5 + bellowsGap(t); }                // 顶板顶面世界 y
export function hammerPhase(t) { return (t % FORGE.HAMMER_PERIOD) / FORGE.HAMMER_PERIOD; }
// 锤落闪光包络：0 → 冲击相位起 0.14 周期内线性衰减
export function hammerFlash(t) {
  const p = hammerPhase(t);
  if (p < FORGE.IMPACT_P) return 0;
  return Math.max(0, 1 - (p - FORGE.IMPACT_P) / 0.14);
}

/* ================= 内部小工具 ================= */
function rectRing(cx, y, cz, w, d) {
  const hw = w / 2, hd = d / 2;
  return [
    new THREE.Vector3(cx - hw, y, cz - hd),
    new THREE.Vector3(cx + hw, y, cz - hd),
    new THREE.Vector3(cx + hw, y, cz + hd),
    new THREE.Vector3(cx - hw, y, cz + hd),
  ];
}
function circRing(cx, y, cz, r, segs) {
  const pts = [];
  for (let j = 0; j < segs; j++) {
    const a = (j / segs) * Math.PI * 2;
    pts.push(new THREE.Vector3(cx + Math.cos(a) * r, y, cz + Math.sin(a) * r));
  }
  return pts;
}
function distToSeg(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const tt = clamp(((px - ax) * dx + (pz - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
  return Math.hypot(ax + dx * tt - px, az + dz * tt - pz);
}

/* ================= 主构建 ================= */
export function buildForge(app) {
  const tex = getTEX();
  const rng = app.rng;
  const G = new THREE.Group();
  G.name = 'forge';
  app.scene.add(G);
  const push = (fn) => app.updaters.push(fn);

  /* ---------- 材质（与 building.js 同套调色，贴图 canvas 已带色 → 轻 tint） ---------- */
  const stoneMat    = toon(0x9a8f7c, { map: tex.stoneWarm, grad: null });
  const flagMatA    = toon(0x8f949c, { map: tex.stone, grad: null });
  const flagMatB    = toon(0x9c968a, { map: tex.stone, grad: null });
  const flagMatC    = toon(0x848a93, { map: tex.stone, grad: null });
  const brickMat    = toon(0xffffff, { map: tex.firebrick, grad: null });
  const brickDark   = toon(0xb9917f, { map: tex.firebrick, grad: null });
  const ironMat     = toon(0x2e3138, { map: tex.iron, grad: null });
  const steelMat    = toon(0x767d87, { map: tex.metal, grad: null });
  const steelBright = toon(0xaab2bc, { map: tex.metal, grad: null });
  const woodMat     = toon(0x5d4028, { map: tex.woodWarm, grad: null });
  const woodDarkMat = toon(0x4a3320, { map: tex.woodDark, grad: null });
  const barrelMat   = toon(0x6e563c, { map: tex.woodGray, grad: null, side: THREE.DoubleSide });
  const barkMat     = toon(0xffffff, { map: tex.bark, grad: null });
  const ringsMat    = toon(0xffffff, { map: tex.rings, grad: null });
  const coalMat     = toon(0xffffff, { map: tex.coal, grad: null, emissive: 0xff4a10, ei: 0.3 });
  const coalPileMat = toon(0xe8e4de, { map: tex.coal, grad: null });
  const leatherMat  = toon(0xffffff, { map: tex.leather, grad: null });
  const waterMat    = toon(0xffffff, { map: tex.water, grad: null, transparent: true, opacity: 0.94 });
  const hoodMat     = toon(0x4a4e57, { map: tex.metal, grad: null, side: THREE.DoubleSide });
  const sootMat     = toon(0x181310, { map: tex.soot, grad: null });
  const hotMat      = toon(0x2a1c14, { emissive: 0xff5a10, ei: 1.2 });
  const wheelMat    = toon(0x8f8878, { map: tex.stone, grad: null });

  /* ================= 1. 炉台（石砌基座 + 顶缘碎石 + 前台阶） ================= */
  const hearth = FORGE.HEARTH;
  G.add(mesh(bevelBox(FORGE.PLATFORM.w, FORGE.PLATFORM.h, FORGE.PLATFORM.d), stoneMat,
    { pos: [hearth.x, 0.25, hearth.z] }));
  {
    // 顶缘一圈不规则碎石压缝
    const rockBase = makeRock(0.15, 1, 0.4, rng, { squash: 0.62, seed: 5 });
    const items = [];
    for (let i = 0; i < 15; i++) {
      const edge = i % 4;
      let x, z;
      const t = rng.range(0.06, 0.94);
      if (edge === 0) { x = hearth.x - 1.0 + 2.0 * t; z = hearth.z - 0.78; }
      else if (edge === 1) { x = hearth.x - 1.0 + 2.0 * t; z = hearth.z + 0.78; }
      else if (edge === 2) { x = hearth.x - 1.03; z = hearth.z - 0.7 + 1.4 * t; }
      else { x = hearth.x + 1.03; z = hearth.z - 0.7 + 1.4 * t; }
      items.push({ pos: [x, 0.47, z], rot: [0, rng.range(0, Math.PI * 2), 0], scale: rng.range(0.75, 1.3) });
    }
    G.add(mesh(mergedFrom(rockBase, items), stoneMat, { cast: false }));
  }
  // 前台阶（开口正前方）
  G.add(mesh(bevelBox(0.92, 0.16, 0.34), stoneMat, { pos: [3.8, 0.08, -0.5] }));

  /* ================= 2. 火箱（firebrick 砖墙 + 烟熏lintel） ================= */
  const FY = 1.02, FH = 1.04; // 墙中心 y / 高（0.5..1.54）
  G.add(mesh(bevelBox(1.9, FH, 0.22), brickMat, { pos: [3.8, FY, -2.19] }));            // 后墙
  G.add(mesh(bevelBox(0.22, FH, 1.16), brickMat, { pos: [3.02, FY, -1.48] }));          // 左墙
  G.add(mesh(bevelBox(0.22, FH, 1.16), brickMat, { pos: [4.58, FY, -1.48] }));          // 右墙
  G.add(mesh(bevelBox(0.62, FH, 0.24), brickMat, { pos: [3.14, FY, -0.82] }));          // 前左柱
  G.add(mesh(bevelBox(0.62, FH, 0.24), brickMat, { pos: [4.46, FY, -0.82] }));          // 前右柱
  G.add(mesh(bevelBox(1.94, 0.18, 0.3), brickMat, { pos: [3.8, 1.63, -0.82] }));        // lintel
  G.add(mesh(bevelBox(1.9, 0.055, 0.27), sootMat, { pos: [3.8, 1.525, -0.82], cast: false })); // lintel 下烟熏带
  // 火箱内壁熏黑背板 + 内壁红光
  G.add(mesh(new THREE.PlaneGeometry(1.5, 0.95), toon(0x140e0a, { map: tex.firebrick, grad: null }),
    { pos: [3.8, 1.0, -2.06], rot: [0, 0, 0], cast: false, receive: false }));
  const innerGlow = mesh(new THREE.PlaneGeometry(1.45, 0.9),
    glowMat(0xff5a1a, { opacity: 0.16, side: THREE.DoubleSide }),
    { pos: [3.8, 1.0, -2.04], cast: false, receive: false, renderOrder: 3 });
  G.add(innerGlow);

  /* ================= 3. 炉火：煤床 / 火焰 / 光 / 余烬 / 热浪 ================= */
  {
    const coalBase = makeRock(0.11, 1, 0.45, rng, { squash: 0.65, seed: 9 });
    const items = [];
    for (let i = 0; i < 11; i++) {
      items.push({
        pos: [3.8 + rng.range(-0.42, 0.42), rng.range(0.53, 0.6), -1.5 + rng.range(-0.26, 0.26)],
        rot: [0, rng.range(0, Math.PI * 2), rng.range(-0.2, 0.2)],
        scale: rng.range(0.7, 1.35),
      });
    }
    G.add(mesh(mergedFrom(coalBase, items), coalMat, { cast: false }));
  }
  const flames = [];
  for (let i = 0; i < 3; i++) {
    const f = mesh(new THREE.PlaneGeometry(0.66, 0.92),
      flameMaterial({ speed: 1.15, scale: 1.05, opacity: 0.95 }),
      { pos: FORGE.FLAME, rot: [0, (i * Math.PI) / 3, 0], cast: false, receive: false, renderOrder: 4 });
    G.add(f); flames.push(f);
  }
  const fireLight = new THREE.PointLight(0xff7a30, 13, 10, 2);
  fireLight.position.set(3.8, 1.1, -1.3);
  G.add(fireLight);
  const hearthGlowMat = new THREE.SpriteMaterial({
    map: tex.glow, color: 0xff8a3a, blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.55, toneMapped: false,
  });
  const hearthGlow = new THREE.Sprite(hearthGlowMat);
  hearthGlow.position.set(3.8, 0.82, -1.18);
  hearthGlow.scale.set(1.35, 1.35, 1);
  G.add(hearthGlow);
  // 上升余烬（6 颗循环）
  const embers = [];
  for (let i = 0; i < 6; i++) {
    const m = new THREE.SpriteMaterial({
      map: tex.glow, color: 0xff7a2a, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0, toneMapped: false,
    });
    const s = new THREE.Sprite(m);
    s.scale.set(0.06, 0.06, 1);
    G.add(s);
    embers.push({ s, m, T: 1.7 + i * 0.24, ph: i * 0.83 });
  }
  // 开口前热浪 shimmer
  const shimmer = mesh(new THREE.PlaneGeometry(1.0, 1.35), shimmerMaterial(),
    { pos: [3.8, 1.28, -0.64], cast: false, receive: false, renderOrder: 5 });
  G.add(shimmer);
  // §3 炉膛内正在加热的剑胚：斜卧煤床前缘，赤红自发光 + 加色辉光，呼吸随炉火
  {
    const billetMat = toon(0x2a1208, { emissive: 0xff4a00, ei: 1.8 });
    G.add(mesh(bevelBox(0.34, 0.032, 0.06, { bevel: 0.008 }), billetMat,
      { pos: [3.82, 0.63, -1.36], rot: [0.1, 0.55, -0.05], cast: false }));
    const bGlowMat = new THREE.SpriteMaterial({
      map: tex.glow, color: 0xff5a10, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0.4, toneMapped: false,
    });
    const bGlow = new THREE.Sprite(bGlowMat);
    bGlow.position.set(3.82, 0.68, -1.36);
    bGlow.scale.set(0.3, 0.3, 1);
    G.add(bGlow);
    push((t) => {
      const heat = 0.7 + 0.3 * Math.sin(t * 0.7 + 2.1) + 0.15 * Math.sin(t * 2.3);
      billetMat.emissiveIntensity = 1.5 + heat * 0.7;
      bGlowMat.opacity = 0.28 + heat * 0.18;
      const s = 0.24 + heat * 0.1;
      bGlow.scale.set(s, s, 1);
    });
  }

  /* ================= 4. 烟罩 + 烟囱 ================= */
  {
    const rings = [
      rectRing(3.8, 1.74, -1.55, 1.78, 1.36),
      rectRing(3.8, 2.12, -1.55, 1.18, 0.98),
      rectRing(3.8, 2.54, -1.55, 0.54, 0.54),
    ];
    G.add(mesh(loft(rings, { capStart: false, capEnd: false }), hoodMat, {}));
    // 罩口沿框
    const rim = [];
    rim.push({ pos: [3.8, 1.755, -1.55 - 0.66], scale: [1.86, 1, 1] });
    rim.push({ pos: [3.8, 1.755, -1.55 + 0.66], scale: [1.86, 1, 1] });
    G.add(mesh(mergedFrom(new THREE.BoxGeometry(1, 0.05, 0.07), rim.slice(0, 2)), ironMat, {}));
    const rimS = [];
    rimS.push({ pos: [3.8 - 0.87, 1.755, -1.55], scale: [1, 1, 1.34] });
    rimS.push({ pos: [3.8 + 0.87, 1.755, -1.55], scale: [1, 1, 1.34] });
    G.add(mesh(mergedFrom(new THREE.BoxGeometry(0.07, 0.05, 1), rimS), ironMat, {}));
    // 烟囱
    G.add(mesh(bevelBox(0.46, 0.95, 0.46), brickDark, { pos: [3.8, 3.015, -1.55] }));
    G.add(mesh(bevelBox(0.56, 0.09, 0.56), sootMat, { pos: [3.8, 3.535, -1.55] }));
    // 金属防雨罩：四根细铁柱撑起四棱锥顶盖，烟从柱间排出
    const capPosts = new THREE.CylinderGeometry(0.016, 0.016, 0.20, 6);
    for (const [px, pz] of [[-0.2, -0.2], [0.2, -0.2], [-0.2, 0.2], [0.2, 0.2]]) {
      G.add(mesh(capPosts, ironMat, { pos: [3.8 + px, 3.68, -1.55 + pz], cast: false }));
    }
    const rainCap = mesh(new THREE.ConeGeometry(0.42, 0.16, 4, 1), ironMat, { pos: [3.8, 3.84, -1.55] });
    rainCap.rotation.y = Math.PI / 4;
    G.add(rainCap);
    G.add(mesh(new THREE.SphereGeometry(0.035, 8, 6), ironMat, { pos: [3.8, 3.94, -1.55], cast: false }));
  }

  /* ================= 5. 风箱（学徒拉泵，动画见 updater） ================= */
  const bellowsG = group([FORGE.BELLOWS.x, 0, FORGE.BELLOWS.z]);
  G.add(bellowsG);
  bellowsG.add(mesh(bevelBox(0.74, 0.4, 0.62), stoneMat, { pos: [0, 0.2, 0] }));            // 石座
  bellowsG.add(mesh(bevelBox(0.7, 0.05, 0.54), woodDarkMat, { pos: [0.01, 0.425, 0] }));   // 底板
  const leather = mesh(bevelBox(0.62, 1, 0.46, { bevel: 0.03 }), leatherMat, { pos: [0.01, 0.5, 0] });
  bellowsG.add(leather);
  const topPlank = mesh(bevelBox(0.7, 0.05, 0.54), woodDarkMat, { pos: [0.01, 0.6, 0] });
  bellowsG.add(topPlank);
  // 顶板手柄连杆 → 学徒握点
  const rod = mesh(new THREE.BoxGeometry(1, 0.035, 0.05), woodMat, {});
  bellowsG.add(rod);
  // 出风管（穿过炉体左墙入火箱）
  {
    const pipeGeo = new THREE.CylinderGeometry(0.028, 0.05, 0.5, 8);
    pipeGeo.rotateZ(-Math.PI / 2); // 轴向 +X
    bellowsG.add(mesh(pipeGeo, ironMat, { pos: [0.62, 0.56, 0] }));
    const colGeo = new THREE.TorusGeometry(0.045, 0.012, 5, 12);
    colGeo.rotateY(Math.PI / 2);
    bellowsG.add(mesh(colGeo, ironMat, { pos: [0.42, 0.56, 0], cast: false }));
    bellowsG.add(mesh(colGeo.clone(), ironMat, { pos: [0.8, 0.56, 0], cast: false }));
    bellowsG.add(mesh(bevelBox(0.14, 0.13, 0.15), woodDarkMat, { pos: [0.4, 0.56, 0] })); // 风室
  }
  // 风箱动画：皮老虎缩放 + 顶板 + 连杆（与 characters.js 学徒握手同一函数）
  {
    const A = new THREE.Vector3(-0.32, 0, 0);   // 顶板后缘（局部）
    const B = new THREE.Vector3(-0.68, 0.74, 0); // 握点（世界 y 固定 0.74）
    const mid = new THREE.Vector3();
    push((t) => {
      const gap = bellowsGap(t);
      leather.scale.y = gap;
      leather.position.y = 0.45 + gap / 2;
      topPlank.position.y = 0.45 + gap + 0.025;
      A.y = bellowsTopY(t);
      mid.addVectors(A, B).multiplyScalar(0.5);
      rod.position.copy(mid);
      rod.scale.x = Math.hypot(B.x - A.x, B.y - A.y);
      rod.rotation.z = Math.atan2(B.y - A.y, B.x - A.x);
    });
  }

  /* ================= 6. 铁砧（树桩 + 铁砧 + 红铁料） ================= */
  {
    const stumpGeo = new THREE.CylinderGeometry(0.24, 0.3, 0.5, 9);
    jitterGeometry(stumpGeo, 0.02, 11);
    const stump = new THREE.Mesh(stumpGeo, [barkMat, ringsMat, ringsMat]);
    stump.position.set(FORGE.ANVIL.x, 0.25, FORGE.ANVIL.z);
    stump.castShadow = stump.receiveShadow = true;
    G.add(stump);

    const ag = group([FORGE.ANVIL.x, 0.5, FORGE.ANVIL.z]);
    G.add(ag);
    ag.add(mesh(bevelBox(0.36, 0.07, 0.24), ironMat, { pos: [0, 0.035, 0] }));
    ag.add(mesh(bevelBox(0.2, 0.14, 0.14), ironMat, { pos: [0, 0.14, 0] }));
    ag.add(mesh(bevelBox(0.52, 0.1, 0.2), steelMat, { pos: [0, 0.26, 0] }));
    ag.add(mesh(bevelBox(0.5, 0.015, 0.19), steelBright, { pos: [0, 0.3175, 0], cast: false }));
    const hornGeo = new THREE.ConeGeometry(0.065, 0.3, 8);
    hornGeo.rotateZ(-Math.PI / 2);
    ag.add(mesh(hornGeo, steelMat, { pos: [0.4, 0.26, 0] }));
    ag.add(mesh(bevelBox(0.1, 0.09, 0.16), steelMat, { pos: [-0.3, 0.255, 0] }));
    // §4 方孔（hardy hole）：箍边 + 暗孔
    ag.add(mesh(bevelBox(0.1, 0.008, 0.1, { bevel: 0.005 }), ironMat, { pos: [-0.17, 0.323, 0], cast: false }));
    ag.add(mesh(new THREE.BoxGeometry(0.066, 0.008, 0.066), toon(0x0e1116, { grad: null }), { pos: [-0.17, 0.322, 0], cast: false }));
    // §4 腰部加固箍带 ×2
    ag.add(mesh(bevelBox(0.24, 0.03, 0.18), steelMat, { pos: [0, 0.115, 0] }));
    ag.add(mesh(bevelBox(0.23, 0.026, 0.17), steelMat, { pos: [0, 0.178, 0] }));
    // 斜靠树桩的钳子
    ag.add(mesh(bevelBox(0.018, 0.52, 0.012), ironMat, { pos: [-0.34, -0.2, 0.24], rot: [0.22, 0, 0.12] }));
    ag.add(mesh(bevelBox(0.018, 0.52, 0.012), ironMat, { pos: [-0.3, -0.2, 0.27], rot: [0.22, 0, 0.2] }));
  }
  const workpiece = mesh(bevelBox(0.17, 0.035, 0.05), hotMat,
    { pos: FORGE.WORKPIECE, rot: [0, 0.3, 0], cast: false });
  G.add(workpiece);
  const wpGlowMat = new THREE.SpriteMaterial({
    map: tex.glow, color: 0xff6a20, blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, opacity: 0.4, toneMapped: false,
  });
  const wpGlow = new THREE.Sprite(wpGlowMat);
  wpGlow.position.set(FORGE.WORKPIECE[0], FORGE.WORKPIECE[1] + 0.03, FORGE.WORKPIECE[2]);
  wpGlow.scale.set(0.38, 0.38, 1);
  G.add(wpGlow);

  /* ================= 7. 打铁火花（Points，确定性：由 hammerPhase 驱动） ================= */
  const SPARKS = 36;
  const sparkVel = [], sparkLife = [];
  for (let i = 0; i < SPARKS; i++) {
    const ang = rng.range(0, Math.PI * 2);
    const elev = rng.range(0.5, 0.95);
    const spd = rng.range(1.0, 2.6);
    sparkVel.push(new THREE.Vector3(
      Math.cos(ang) * spd * (1 - elev) * 0.85,
      spd * elev * 1.45,
      Math.sin(ang) * spd * (1 - elev) * 0.85,
    ));
    sparkLife.push(rng.range(0.3, 0.62));
  }
  const sparkGeo = new THREE.BufferGeometry();
  const sparkPos = new Float32Array(SPARKS * 3);
  const sparkCol = new Float32Array(SPARKS * 3);
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPos, 3).setUsage(THREE.DynamicDrawUsage));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkCol, 3).setUsage(THREE.DynamicDrawUsage));
  const sparkMat = new THREE.PointsMaterial({
    size: 0.05, map: tex.glow, vertexColors: true, blending: THREE.AdditiveBlending,
    depthWrite: false, transparent: true, toneMapped: false, sizeAttenuation: true,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat);
  sparks.frustumCulled = false;
  G.add(sparks);
  const impactLight = new THREE.PointLight(0xffa050, 0, 4.5, 2);
  impactLight.position.set(FORGE.SPARK_ORIGIN[0], 1.0, FORGE.SPARK_ORIGIN[2]);
  G.add(impactLight);
  {
    const o = FORGE.SPARK_ORIGIN;
    const GRAV = -6.0;
    push((t) => {
      // 当前周期内最近一次锤落的年龄
      const u = t / FORGE.HAMMER_PERIOD - FORGE.IMPACT_P;
      const k = u >= 0 ? Math.floor(u) : -1;
      const age = k >= 0 ? u - k : -1;
      const flash = age >= 0 && age < 0.16 ? 1 - age / 0.16 : 0;
      for (let i = 0; i < SPARKS; i++) {
        const v = sparkVel[i];
        const life = sparkLife[i];
        if (age < 0 || age > life) {
          sparkPos[i * 3] = 0; sparkPos[i * 3 + 1] = -99; sparkPos[i * 3 + 2] = 0;
          sparkCol[i * 3] = sparkCol[i * 3 + 1] = sparkCol[i * 3 + 2] = 0;
          continue;
        }
        const j = 1 + (hash3(i, k, 3) - 0.5) * 0.4; // 每周期方向微扰
        const px = o[0] + v.x * j * age;
        const py = o[1] + v.y * j * age + 0.5 * GRAV * age * age;
        const pz = o[2] + v.z * j * age;
        sparkPos[i * 3] = px; sparkPos[i * 3 + 1] = py; sparkPos[i * 3 + 2] = pz;
        const fade = 1 - age / life;
        sparkCol[i * 3] = fade;
        sparkCol[i * 3 + 1] = 0.5 * fade + 0.32 * fade * fade;
        sparkCol[i * 3 + 2] = 0.16 * fade * fade;
      }
      sparkGeo.attributes.position.needsUpdate = true;
      sparkGeo.attributes.color.needsUpdate = true;
      impactLight.intensity = flash * 11;
      // 工件热度：慢呼吸 + 锤击脉冲
      const heat = 0.6 + 0.22 * Math.sin(t * 0.9) + flash * 0.9;
      hotMat.emissiveIntensity = 0.55 + heat * 1.7;
      wpGlowMat.opacity = 0.3 + heat * 0.32;
      const ws = 0.34 + heat * 0.12;
      wpGlow.scale.set(ws, ws, 1);
    });
  }

  /* ================= 8. 淬火桶 + 水面 + 蒸汽 ================= */
  {
    const q = FORGE.QUENCH;
    const rings = [
      circRing(q.x, 0.02, q.z, 0.235, 12),
      circRing(q.x, 0.16, q.z, 0.3, 12),
      circRing(q.x, 0.34, q.z, 0.325, 12),
      circRing(q.x, 0.48, q.z, 0.3, 12),
    ];
    G.add(mesh(loft(rings, { capStart: true, capEnd: false }), barrelMat, {}));
    const bandGeo = new THREE.TorusGeometry(0.302, 0.016, 5, 18);
    bandGeo.rotateX(Math.PI / 2);
    G.add(mesh(bandGeo, ironMat, { pos: [q.x, 0.12, q.z], cast: false }));
    G.add(mesh(bandGeo.clone(), ironMat, { pos: [q.x, 0.4, q.z], cast: false }));
    const waterGeo = new THREE.CircleGeometry(0.285, 16);
    waterGeo.rotateX(-Math.PI / 2);
    const water = mesh(waterGeo, waterMat, { pos: [q.x, 0.425, q.z], cast: false, receive: false, renderOrder: 3 });
    G.add(water);
    // 蒸汽：5 颗循环 sprite，锤击时增强
    const steams = [];
    for (let i = 0; i < 5; i++) {
      const m = new THREE.SpriteMaterial({
        map: tex.smoke, color: 0xd8e4ee, transparent: true, opacity: 0,
        depthWrite: false, toneMapped: false,
      });
      const s = new THREE.Sprite(m);
      G.add(s);
      steams.push({ s, m, T: 2.2 + i * 0.33, ph: i * 0.79, ox: rng.range(-0.12, 0.12), oz: rng.range(-0.12, 0.12) });
    }
    push((t) => {
      water.rotation.y = t * 0.12;
      water.position.y = 0.425 + 0.003 * Math.sin(t * 1.7);
      const flash = hammerFlash(t);
      for (const st of steams) {
        const local = ((t + st.ph) % st.T) / st.T;
        st.s.position.set(
          q.x + st.ox + Math.sin(t * 0.8 + st.ph * 3) * 0.05 * local,
          0.5 + local * 0.85,
          q.z + st.oz + Math.cos(t * 0.7 + st.ph * 2) * 0.05 * local,
        );
        const sc = 0.14 + local * 0.44;
        st.s.scale.set(sc, sc, 1);
        st.m.opacity = 0.4 * Math.pow(Math.sin(Math.PI * local), 0.8) * (1 + 1.3 * flash);
      }
    });
  }
  // 小水桶（淬火桶旁）
  {
    const [bx, , bz] = FORGE.BUCKET;
    const rings = [
      circRing(bx, 0.02, bz, 0.13, 10),
      circRing(bx, 0.12, bz, 0.155, 10),
      circRing(bx, 0.24, bz, 0.17, 10),
      circRing(bx, 0.26, bz, 0.17, 10),
    ];
    G.add(mesh(loft(rings, { capStart: true, capEnd: false }),
      toon(0x7a6244, { map: tex.woodGray, grad: null, side: THREE.DoubleSide }), {}));
    const band = new THREE.TorusGeometry(0.163, 0.01, 5, 14);
    band.rotateX(Math.PI / 2);
    G.add(mesh(band, ironMat, { pos: [bx, 0.22, bz], cast: false }));
    const handle = new THREE.TorusGeometry(0.15, 0.008, 5, 14, Math.PI);
    G.add(mesh(handle, ironMat, { pos: [bx, 0.26, bz], rot: [0, 0.5, 0], cast: false }));
  }

  /* ================= 9. 砂轮机（石轮 + 曲柄，慢速旋转） ================= */
  {
    const gr = FORGE.GRIND;
    const gg = group([gr.x, 0, gr.z], 0.35); // 略转向场地中心
    G.add(gg);
    gg.add(mesh(bevelBox(0.26, 0.09, 0.6), woodDarkMat, { pos: [0, 0.045, 0] }));
    gg.add(mesh(bevelBox(0.07, 0.5, 0.07), woodMat, { pos: [0, 0.34, -0.24] }));
    gg.add(mesh(bevelBox(0.07, 0.5, 0.07), woodMat, { pos: [0, 0.34, 0.24] }));
    const axleGeo = new THREE.CylinderGeometry(0.024, 0.024, 0.6, 6);
    axleGeo.rotateZ(Math.PI / 2);
    gg.add(mesh(axleGeo, ironMat, { pos: [0, 0.55, 0] }));
    const pivot = group([0, 0.55, 0]);
    gg.add(pivot);
    const wheelGeo = new THREE.CylinderGeometry(0.3, 0.3, 0.085, 20);
    wheelGeo.rotateZ(Math.PI / 2); // 轴向 X
    pivot.add(mesh(wheelGeo, wheelMat, {}));
    const hubGeo = new THREE.CylinderGeometry(0.05, 0.05, 0.11, 8);
    hubGeo.rotateZ(Math.PI / 2);
    pivot.add(mesh(hubGeo, ironMat, {}));
    pivot.add(mesh(bevelBox(0.028, 0.17, 0.028), woodDarkMat, { pos: [0.07, 0.085, 0] }));
    pivot.add(mesh(new THREE.SphereGeometry(0.028, 7, 6), woodMat, { pos: [0.07, 0.17, 0] }));
    // 磨削火花微光
    const gsMat = new THREE.SpriteMaterial({
      map: tex.glow, color: 0xffc060, blending: THREE.AdditiveBlending,
      depthWrite: false, transparent: true, opacity: 0, toneMapped: false,
    });
    const gs = new THREE.Sprite(gsMat);
    gs.position.set(0, -0.27, 0.03);
    gs.scale.set(0.2, 0.2, 1);
    pivot.add(gs);
    push((t) => {
      pivot.rotation.x = t * 0.55;
      const f = Math.pow(Math.max(0, Math.sin(t * 1.7)), 6);
      gsMat.opacity = 0.1 + 0.35 * f;
      gs.scale.setScalar(0.14 + 0.12 * f);
    });
  }

  /* ================= 10. 煤堆 + 铁锹 ================= */
  {
    const cp = FORGE.COAL;
    const coalBase = makeRock(0.13, 1, 0.42, rng, { squash: 0.72, seed: 21 });
    const items = [];
    for (let i = 0; i < 10; i++) {
      const a = rng.range(0, Math.PI * 2), r = rng.range(0, 0.3);
      items.push({
        pos: [cp.x + Math.cos(a) * r, rng.range(0.05, 0.14), cp.z + Math.sin(a) * r],
        rot: [rng.range(-0.3, 0.3), rng.range(0, Math.PI * 2), rng.range(-0.3, 0.3)],
        scale: rng.range(0.7, 1.25),
      });
    }
    G.add(mesh(mergedFrom(coalBase, items), coalPileMat, {}));
    // 倚靠煤堆的铁锹
    G.add(mesh(bevelBox(0.13, 0.2, 0.025), ironMat, { pos: [4.5, 0.1, -0.14], rot: [0.3, -0.5, 0.35] }));
    const handleCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(4.52, 0.08, -0.16),
      new THREE.Vector3(4.6, 0.45, -0.3),
      new THREE.Vector3(4.68, 0.9, -0.42),
    ]);
    G.add(mesh(taperedTube(handleCurve, (tt) => 0.02 - 0.006 * tt, 10, 6), woodMat, {}));
    const gripGeo = new THREE.TorusGeometry(0.04, 0.011, 5, 10);
    G.add(mesh(gripGeo, woodDarkMat, { pos: [4.68, 0.93, -0.42], rot: [0, 0.6, 0], cast: false }));
  }

  /* ================= 11. 柴堆（4-3-2-1 层叠原木，端面年轮） ================= */
  {
    const wp = FORGE.WOOD;
    const rows = [
      { y: 0.085, zs: [-0.28, -0.095, 0.095, 0.28], lens: [0.9, 0.85, 0.92, 0.88] },
      { y: 0.245, zs: [-0.19, 0, 0.19], lens: [0.86, 0.9, 0.84] },
      { y: 0.395, zs: [-0.095, 0.095], lens: [0.88, 0.86] },
      { y: 0.535, zs: [0], lens: [0.9] },
    ];
    for (const row of rows) {
      row.zs.forEach((z, i) => {
        const geo = new THREE.CylinderGeometry(0.078, 0.088, row.lens[i], 7);
        geo.rotateZ(Math.PI / 2); // 轴向 X，端面朝 ±X
        const m = mesh(geo, [barkMat, ringsMat, ringsMat], {
          pos: [wp.x + rng.range(-0.05, 0.05), row.y, wp.z + z],
          rot: [0, rng.range(-0.07, 0.07), 0],
        });
        G.add(m);
      });
    }
  }

  /* ================= 12. 工具架（锤子/钳/撬棍/马蹄铁，轻摆动） ================= */
  {
    const rk = FORGE.RACK;
    const rg = group([rk.x, 0, rk.z], Math.PI / 2); // 局部 +X → 世界 -Z? 直接按世界轴摆放更直观：
    rg.rotation.y = 0;
    G.add(rg);
    rg.add(mesh(bevelBox(0.07, 1.42, 0.07), woodDarkMat, { pos: [0, 0.71, -0.4] }));
    rg.add(mesh(bevelBox(0.07, 1.42, 0.07), woodDarkMat, { pos: [0, 0.71, 0.4] }));
    rg.add(mesh(bevelBox(0.16, 0.1, 0.16), stoneMat, { pos: [0, 0.05, -0.4], cast: false }));
    rg.add(mesh(bevelBox(0.16, 0.1, 0.16), stoneMat, { pos: [0, 0.05, 0.4], cast: false }));
    rg.add(mesh(bevelBox(0.06, 0.07, 0.94), woodMat, { pos: [0, 1.385, 0] }));
    // 悬挂件（pivot 在横梁下，绕 Z 摆动）
    const sway = [];
    const hang = (z) => { const p = group([0, 1.345, z]); rg.add(p); sway.push(p); return p; };
    {
      const p = hang(-0.25); // 马蹄铁
      const shoe = new THREE.TorusGeometry(0.055, 0.013, 5, 12, Math.PI * 1.35);
      p.add(mesh(shoe, ironMat, { pos: [0, -0.075, 0], rot: [0, Math.PI / 2, -0.55] }));
    }
    {
      const p = hang(-0.05); // 锤子
      p.add(mesh(new THREE.CylinderGeometry(0.013, 0.016, 0.36, 6), woodMat, { pos: [0, -0.18, 0] }));
      p.add(mesh(bevelBox(0.045, 0.05, 0.12), steelMat, { pos: [0, -0.38, 0] }));
    }
    {
      const p = hang(0.15); // 钳子
      p.add(mesh(bevelBox(0.018, 0.42, 0.012), ironMat, { pos: [0, -0.22, 0.014], rot: [0.06, 0, 0] }));
      p.add(mesh(bevelBox(0.018, 0.42, 0.012), ironMat, { pos: [0, -0.22, -0.014], rot: [-0.06, 0, 0] }));
      p.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), ironMat, { pos: [0, -0.16, 0], cast: false }));
    }
    {
      const p = hang(0.33); // 撬棍
      p.add(mesh(bevelBox(0.024, 0.5, 0.024), ironMat, { pos: [0, -0.25, 0], rot: [0.04, 0, 0] }));
      p.add(mesh(bevelBox(0.024, 0.06, 0.05), ironMat, { pos: [0, -0.52, 0.02], rot: [0.5, 0, 0] }));
    }
    push((t) => {
      sway.forEach((p, i) => {
        const ph = i * 1.7;
        p.rotation.z = 0.04 * Math.sin(t * 1.35 + ph) + 0.015 * Math.sin(t * 2.7 + ph * 2);
      });
    });
  }

  /* ================= 13. 前右围栏 ================= */
  {
    const pts = FORGE.FENCE.map(([x, z]) => new THREE.Vector3(x, 0, z));
    const postGeo = bevelBox(0.085, 0.78, 0.085);
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      G.add(mesh(postGeo, woodDarkMat, {
        pos: [p.x, 0.39, p.z],
        rot: [rng.range(-0.035, 0.035), rng.range(0, Math.PI), rng.range(-0.035, 0.035)],
      }));
    }
    const railGeo = new THREE.BoxGeometry(1, 0.055, 0.035);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const len = a.distanceTo(b) + 0.12;
      const mid = new THREE.Vector3().addVectors(a, b).multiplyScalar(0.5);
      const ry = Math.atan2(-(b.z - a.z), b.x - a.x);
      for (const y of [0.34, 0.64]) {
        G.add(mesh(railGeo, woodMat, {
          pos: [mid.x, y + rng.range(-0.012, 0.012), mid.z],
          rot: [0, ry, rng.range(-0.015, 0.015)],
          scale: [len, 1, 1],
        }));
      }
    }
  }

  /* ================= 14. 场地石板：淬火区椭圆地坪 + 门口步道 ================= */
  {
    // 椭圆拒绝采样 + 设施排除区 + 基底边界约束
    const inBase = (x, z) => Math.pow(Math.abs(x) / 5.95, 3) + Math.pow(Math.abs(z) / 5.05, 3) <= 0.6;
    const excluded = (x, z) => {
      if (Math.abs(x - 3.8) < 1.22 && Math.abs(z + 1.5) < 1.08) return true;   // 炉台
      if (Math.abs(x - 2.3) < 0.52 && Math.abs(z + 1.35) < 0.48) return true;  // 风箱座
      if (Math.hypot(x - 2.3, z - 0.5) < 0.55) return true;                    // 铁砧
      if (Math.hypot(x - 3.7, z - 0.75) < 0.5) return true;                    // 淬火桶
      if (Math.hypot(x - 3.15, z - 1.15) < 0.34) return true;                  // 水桶
      if (Math.abs(x - 5.0) < 0.32 && Math.abs(z - 0.95) < 0.44) return true;  // 砂轮机
      if (Math.hypot(x - 4.8, z + 0.45) < 0.56) return true;                   // 煤堆
      if (Math.abs(x - 4.3) < 0.64 && Math.abs(z + 2.5) < 0.46) return true;   // 柴堆
      if (Math.abs(x - 1.05) < 0.22 && Math.abs(z + 0.45) < 0.6) return true;  // 工具架
      for (let i = 0; i < FORGE.PATH.length - 1; i++) {                        // 步道走廊
        const [ax, az] = FORGE.PATH[i], [bx, bz] = FORGE.PATH[i + 1];
        if (distToSeg(x, z, ax, az, bx, bz) < 0.3) return true;
      }
      return false;
    };
    const buckets = [[], [], []];
    const mats = [flagMatA, flagMatB, flagMatC];
    let tries = 0;
    while (tries < 500 && buckets[0].length + buckets[1].length + buckets[2].length < 46) {
      tries++;
      const a = rng.range(0, Math.PI * 2), r = Math.sqrt(rng.f) * 0.95;
      const x = 3.2 + Math.cos(a) * 2.1 * r;
      const z = -0.5 + Math.sin(a) * 2.3 * r;
      if (!inBase(x, z) || excluded(x, z)) continue;
      const rad = rng.range(0.14, 0.26);
      const th = rng.range(0.045, 0.08);
      buckets[tries % 3].push({
        pos: [x, th / 2 - 0.012, z],
        rot: [0, rng.range(0, Math.PI * 2), 0],
        scale: rad / 0.2, scaleY: th / 0.05,
      });
    }
    buckets.forEach((items, i) => {
      if (items.length) G.add(mesh(mergedFrom(new THREE.CylinderGeometry(0.2, 0.216, 0.05, 6), items), mats[i], { cast: false }));
    });
    // 步道石块（门口 → 铁砧）
    const pathItems = [];
    FORGE.PATH.forEach(([x, z]) => {
      pathItems.push({ pos: [x + rng.range(-0.05, 0.05), 0.016, z + rng.range(-0.05, 0.05)], rot: [0, rng.range(0, Math.PI * 2), 0], scale: rng.range(0.85, 1.15) });
    });
    const rad = 0.2;
    G.add(mesh(mergedFrom(new THREE.CylinderGeometry(rad, rad * 1.1, 0.055, 6), pathItems), flagMatB, { cast: false }));
  }

  /* ================= 15. 接触阴影贴片 ================= */
  const shadows = [
    [3.8, -1.5, 2.7, 0.5], [2.3, -1.35, 1.05, 0.4], [2.3, 0.5, 0.95, 0.42],
    [3.7, 0.75, 0.95, 0.42], [3.15, 1.15, 0.5, 0.36], [5.0, 0.95, 1.0, 0.38],
    [4.8, -0.45, 0.95, 0.4], [4.3, -2.5, 1.5, 0.42], [1.05, -0.45, 0.8, 0.32],
  ];
  for (const [x, z, size, op] of shadows) G.add(contactShadow(x, z, size, op));

  /* ================= 16. 炉火全局动画（光/火焰/内壁/余烬） ================= */
  push((t) => {
    const pump = bellowsPump(t);
    const flick = 0.5 + 0.5 * (Math.sin(t * 9.1) * 0.5 + Math.sin(t * 13.7 + 1.3) * 0.3 + Math.sin(t * 23.1 + 2.1) * 0.2);
    fireLight.intensity = 10 + 8 * pump + 3.5 * flick;
    coalMat.emissiveIntensity = 0.2 + 0.3 * pump + 0.1 * flick;
    innerGlow.material.opacity = 0.11 + 0.09 * pump + 0.03 * flick;
    hearthGlowMat.opacity = 0.42 + 0.22 * pump + 0.1 * flick;
    const hg = 1.25 + 0.2 * pump + 0.08 * flick;
    hearthGlow.scale.set(hg, hg, 1);
    flames.forEach((f, i) => {
      f.scale.y = 0.88 + 0.22 * pump + 0.05 * Math.sin(t * 6.1 + i * 2.1);
      f.scale.x = 0.96 + 0.05 * Math.sin(t * 5.3 + i * 1.7);
    });
    for (const e of embers) {
      const local = ((t + e.ph) % e.T) / e.T;
      e.s.position.set(
        3.8 + Math.sin(t * 2 + e.ph * 4) * 0.12,
        0.6 + local * 0.88,
        -1.5 + Math.cos(t * 1.7 + e.ph * 3) * 0.09,
      );
      const sc = 0.055 * (1 - local * 0.45);
      e.s.scale.set(sc, sc, 1);
      e.m.opacity = 0.85 * (1 - local) * smoothstep(0, 0.15, local);
    }
  });

  return { group: G };
}
