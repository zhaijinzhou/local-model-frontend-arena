// characters.js —— 角色：铁匠（锤击循环）/ 学徒（拉风箱）/ 柴堆猫（呼吸+甩尾）
// 所有动画与 forge.js 严格同步：hammerPhase / bellowsPump 同一时间基 t
import * as THREE from 'three';
import { toon } from './materials.js';
import { getTEX } from './textures.js';
import { bevelBox, mesh, group, lerp, smoothstep, hash3, contactShadow } from './utils.js';
import { FORGE, bellowsPump, hammerPhase, hammerFlash } from './forge.js';

/* ---------- 通用：一段手臂（肩 pivot → 肘 pivot → 手 pivot，几何原点都在关节处） ---------- */
function makeArm({ upperLen, foreLen, thick, sleeveMat, skinMat }) {
  const shoulder = new THREE.Group();
  const upperGeo = new THREE.BoxGeometry(thick, upperLen, thick);
  upperGeo.translate(0, -upperLen / 2, 0);
  shoulder.add(mesh(upperGeo, sleeveMat, {}));
  const elbow = group([0, -upperLen, 0]);
  shoulder.add(elbow);
  const foreGeo = new THREE.BoxGeometry(thick * 0.88, foreLen, thick * 0.88);
  foreGeo.translate(0, -foreLen / 2, 0);
  elbow.add(mesh(foreGeo, skinMat, {})); // 挽起的袖子 → 小臂露皮肤
  const hand = group([0, -foreLen, 0]);
  elbow.add(hand);
  hand.add(mesh(new THREE.SphereGeometry(thick * 0.62, 7, 6), skinMat, {}));
  return { shoulder, elbow, hand };
}

/* ================= 铁匠 ================= */
function buildSmith(app, G) {
  const tex = getTEX();
  const skinMat = toon(0xd9a077);
  const shirtMat = toon(0x77503a);
  const pantsMat = toon(0x3a3f4a);
  const bootMat = toon(0x2a2320);
  const hairMat = toon(0x33241c);
  const apronMat = toon(0x4a3222, { map: tex.leather, grad: null });
  const steelMat = toon(0x767d87, { map: tex.metal, grad: null });
  const woodMat = toon(0x5d4028, { map: tex.woodWarm, grad: null });

  const root = group([1.85, 0, 0.55]); // 面向 +X（铁砧在 2.3）
  G.add(root);

  // 腿脚（站姿微开）
  root.add(mesh(bevelBox(0.14, 0.08, 0.1), bootMat, { pos: [0.03, 0.04, -0.09] }));
  root.add(mesh(bevelBox(0.14, 0.08, 0.1), bootMat, { pos: [0.03, 0.04, 0.09] }));
  root.add(mesh(bevelBox(0.11, 0.32, 0.12), pantsMat, { pos: [0, 0.24, -0.09] }));
  root.add(mesh(bevelBox(0.11, 0.32, 0.12), pantsMat, { pos: [0, 0.24, 0.09] }));
  root.add(mesh(bevelBox(0.2, 0.12, 0.26), pantsMat, { pos: [0, 0.44, 0] }));

  // 躯干（pivot 在腰，前倾用）
  const torso = group([0, 0.5, 0]);
  root.add(torso);
  torso.add(mesh(bevelBox(0.22, 0.34, 0.3), shirtMat, { pos: [0, 0.17, 0] }));
  // 皮围裙：前胸板 + 垂裙 + 双肩带
  torso.add(mesh(bevelBox(0.03, 0.36, 0.24), apronMat, { pos: [0.115, 0.16, 0], cast: false }));
  torso.add(mesh(bevelBox(0.03, 0.22, 0.26), apronMat, { pos: [0.115, -0.1, 0], cast: false }));
  torso.add(mesh(bevelBox(0.025, 0.14, 0.03), apronMat, { pos: [0.1, 0.32, -0.08], rot: [0, 0, 0.3], cast: false }));
  torso.add(mesh(bevelBox(0.025, 0.14, 0.03), apronMat, { pos: [0.1, 0.32, 0.08], rot: [0, 0, 0.3], cast: false }));

  // 头（pivot 在颈）
  const headPivot = group([0, 0.36, 0]);
  torso.add(headPivot);
  headPivot.add(mesh(new THREE.SphereGeometry(0.115, 10, 8), skinMat, { pos: [0, 0.1, 0], scale: [0.95, 1.05, 0.95] }));
  // 头发 + 胡须 + 红头带 + 鼻
  headPivot.add(mesh(new THREE.SphereGeometry(0.118, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.55), hairMat,
    { pos: [0, 0.115, 0], rot: [-0.25, 0, 0], cast: false }));
  headPivot.add(mesh(bevelBox(0.05, 0.09, 0.11), hairMat, { pos: [0.085, 0.02, 0], rot: [0, 0, -0.25], cast: false }));
  headPivot.add(mesh(new THREE.TorusGeometry(0.108, 0.016, 5, 14), toon(0x8a2f22),
    { pos: [0, 0.145, 0], rot: [Math.PI / 2, 0, 0], cast: false }));
  headPivot.add(mesh(new THREE.SphereGeometry(0.02, 6, 5), skinMat, { pos: [0.105, 0.09, 0], cast: false }));

  // 手臂：右=锤，左=钳
  const armR = makeArm({ upperLen: 0.26, foreLen: 0.24, thick: 0.085, sleeveMat: shirtMat, skinMat });
  armR.shoulder.position.set(0, 0.3, -0.185);
  torso.add(armR.shoulder);
  const armL = makeArm({ upperLen: 0.26, foreLen: 0.24, thick: 0.085, sleeveMat: shirtMat, skinMat });
  armL.shoulder.position.set(0, 0.3, 0.185);
  torso.add(armL.shoulder);

  // 大锤（右手）：柄沿手 -Y，锤头在末端（Z 向长 = 垂直摆动面）
  const hammer = group([0, -0.02, 0]);
  armR.hand.add(hammer);
  const handleGeo = new THREE.CylinderGeometry(0.014, 0.017, 0.3, 6);
  handleGeo.translate(0, -0.15, 0);
  hammer.add(mesh(handleGeo, woodMat, {}));
  hammer.add(mesh(bevelBox(0.05, 0.055, 0.13), steelMat, { pos: [0, -0.3, 0] }));
  hammer.add(mesh(bevelBox(0.055, 0.03, 0.05), steelMat, { pos: [0, -0.3, 0], cast: false }));

  // 钳子夹红铁（左手）：两臂微张，指向砧面
  const tongs = group([0, -0.02, 0]);
  tongs.rotation.z = 0.42;
  armL.hand.add(tongs);
  const jawMat = toon(0x2e3138, { map: tex.iron, grad: null });
  const jawGeo = new THREE.BoxGeometry(0.014, 0.34, 0.01);
  jawGeo.translate(0, -0.17, 0);
  tongs.add(mesh(jawGeo, jawMat, { rot: [0.06, 0, 0] }));
  tongs.add(mesh(jawGeo.clone(), jawMat, { rot: [-0.06, 0, 0] }));
  tongs.add(mesh(new THREE.SphereGeometry(0.018, 6, 5), jawMat, { cast: false }));

  // 锤击姿态常数（rotation.z：0=下垂，正=向前摆，面向 +X）
  const LOW = { sh: 0.62, el: -0.55, wr: -0.25 };
  const HIGH = { sh: -1.95, el: -0.95, wr: 0.5 };

  app.updaters.push((t) => {
    const p = hammerPhase(t);
    const flash = hammerFlash(t);
    let sh, el, wr;
    if (p < 0.42) {
      // 抬臂：LOW → HIGH，smoothstep
      const u = smoothstep(0, 1, p / 0.42);
      sh = lerp(LOW.sh, HIGH.sh, u); el = lerp(LOW.el, HIGH.el, u); wr = lerp(LOW.wr, HIGH.wr, u);
    } else if (p < FORGE.IMPACT_P) {
      // 快速下击：HIGH → LOW，二次加速
      const u = (p - 0.42) / (FORGE.IMPACT_P - 0.42);
      const e = u * u;
      sh = lerp(HIGH.sh, LOW.sh + 0.06, e); el = lerp(HIGH.el, LOW.el, e); wr = lerp(HIGH.wr, LOW.wr, e);
    } else {
      // 回位：冲击过冲衰减 + 呼吸
      const u = (p - FORGE.IMPACT_P) / (1 - FORGE.IMPACT_P);
      const bounce = Math.sin(u * Math.PI * 3) * (1 - u) * 0.07;
      sh = LOW.sh + bounce; el = LOW.el; wr = LOW.wr + bounce * 0.5;
    }
    armR.shoulder.rotation.z = sh;
    armR.elbow.rotation.z = el;
    hammer.rotation.z = wr;
    // 左臂（钳）微动配合
    armL.shoulder.rotation.z = 0.72 + 0.05 * flash;
    armL.elbow.rotation.z = -0.88;
    // 躯干/头：冲击前倾点头，抬臂时略后仰
    const raise = p < 0.42 ? smoothstep(0, 1, p / 0.42) : (p < FORGE.IMPACT_P ? 1 - (p - 0.42) / 0.1 : 0);
    torso.rotation.z = -0.045 + 0.1 * flash - 0.035 * raise + 0.012 * Math.sin(t * 1.3);
    headPivot.rotation.z = -0.16 - 0.14 * flash;
    root.position.x = 1.85 + 0.012 * Math.sin(t * 0.7);
    root.position.y = 0.004 * Math.sin(t * 2.6) * (1 - flash);
  });
  G.add(contactShadow(1.85, 0.55, 0.72, 0.36));
}

/* ================= 学徒（拉风箱） ================= */
function buildApprentice(app, G) {
  const skinMat = toon(0xe0b189);
  const shirtMat = toon(0x6a6248);
  const pantsMat = toon(0x44506a);
  const hairMat = toon(0x4a3222);
  const bootMat = toon(0x33291f);

  const root = group([1.42, 0, -1.35]); // 面向 +X（风箱握点 FORGE.BELLOWS_GRIP）
  G.add(root);

  root.add(mesh(bevelBox(0.12, 0.07, 0.09), bootMat, { pos: [0.02, 0.035, -0.075] }));
  root.add(mesh(bevelBox(0.12, 0.07, 0.09), bootMat, { pos: [0.02, 0.035, 0.075] }));
  root.add(mesh(bevelBox(0.095, 0.28, 0.1), pantsMat, { pos: [0, 0.21, -0.075] }));
  root.add(mesh(bevelBox(0.095, 0.28, 0.1), pantsMat, { pos: [0, 0.21, 0.075] }));
  root.add(mesh(bevelBox(0.17, 0.1, 0.22), pantsMat, { pos: [0, 0.4, 0] }));

  const torso = group([0, 0.45, 0]);
  root.add(torso);
  torso.add(mesh(bevelBox(0.19, 0.3, 0.26), shirtMat, { pos: [0, 0.15, 0] }));
  torso.add(mesh(bevelBox(0.02, 0.28, 0.025), toon(0x54402c), { pos: [0.09, 0.16, -0.07], rot: [0, 0, 0.1], cast: false }));
  torso.add(mesh(bevelBox(0.02, 0.28, 0.025), toon(0x54402c), { pos: [0.09, 0.16, 0.07], rot: [0, 0, 0.1], cast: false }));

  const headPivot = group([0, 0.32, 0]);
  torso.add(headPivot);
  headPivot.add(mesh(new THREE.SphereGeometry(0.1, 10, 8), skinMat, { pos: [0, 0.09, 0], scale: [0.95, 1.02, 0.95] }));
  // 乱发：顶球 + 三撮小锥
  headPivot.add(mesh(new THREE.SphereGeometry(0.104, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.5), hairMat,
    { pos: [0, 0.1, 0], cast: false }));
  for (let i = 0; i < 3; i++) {
    headPivot.add(mesh(new THREE.ConeGeometry(0.02, 0.05, 4), hairMat,
      { pos: [-0.02 + i * 0.03, 0.185, -0.04 + i * 0.04], rot: [0.3 - i * 0.3, 0, -0.4], cast: false }));
  }
  headPivot.add(mesh(new THREE.SphereGeometry(0.017, 6, 5), skinMat, { pos: [0.092, 0.08, 0], cast: false }));

  // 双臂前伸握手柄（握点 ≈ (1.6, 0.74, -1.35) 世界）
  const armR = makeArm({ upperLen: 0.18, foreLen: 0.16, thick: 0.07, sleeveMat: shirtMat, skinMat });
  armR.shoulder.position.set(0, 0.26, -0.15);
  torso.add(armR.shoulder);
  const armL = makeArm({ upperLen: 0.18, foreLen: 0.16, thick: 0.07, sleeveMat: shirtMat, skinMat });
  armL.shoulder.position.set(0, 0.26, 0.15);
  torso.add(armL.shoulder);

  app.updaters.push((t) => {
    const pump = bellowsPump(t);
    // 身体前后移动：压缩时前推
    root.position.x = 1.4 + 0.05 * pump;
    torso.rotation.z = -0.1 + 0.2 * pump;
    headPivot.rotation.z = -0.1 - 0.1 * pump;
    const sh = 0.42 + 0.16 * pump, el = -0.95 + 0.14 * pump;
    armR.shoulder.rotation.z = sh; armR.elbow.rotation.z = el;
    armL.shoulder.rotation.z = sh + 0.04; armL.elbow.rotation.z = el - 0.05;
    // 手臂微颤
    armR.shoulder.rotation.x = 0.02 * Math.sin(t * 4.8);
    armL.shoulder.rotation.x = -0.02 * Math.sin(t * 4.8 + 1);
  });
  G.add(contactShadow(1.44, -1.35, 0.58, 0.32));
}

/* ================= 柴堆猫（呼吸 + 甩尾 + 耳朵 twitch） ================= */
function buildCat(app, G) {
  const [cx, cy, cz] = FORGE.CAT;
  const furMat = toon(0x3a3a42);
  const furLight = toon(0x565660);
  const root = group([cx, cy, cz], -2.14); // 面向场地中心（铁匠铺方向）
  G.add(root);

  const body = mesh(new THREE.SphereGeometry(0.11, 10, 8), furMat, { pos: [0, 0.075, 0], scale: [1.3, 0.72, 0.92] });
  root.add(body);
  // 头 + 耳 + 吻 + 闭眼
  const head = group([0.115, 0.1, 0]);
  root.add(head);
  head.add(mesh(new THREE.SphereGeometry(0.072, 9, 7), furMat, { scale: [0.95, 0.92, 0.95] }));
  const earGeo = new THREE.ConeGeometry(0.026, 0.052, 4);
  const earL = mesh(earGeo, furMat, { pos: [0.005, 0.062, -0.038], rot: [0.25, 0, -0.1] });
  const earR = mesh(earGeo.clone(), furMat, { pos: [0.005, 0.062, 0.038], rot: [-0.25, 0, -0.1] });
  head.add(earL, earR);
  head.add(mesh(new THREE.SphereGeometry(0.03, 7, 6), furLight, { pos: [0.055, -0.015, 0], scale: [1, 0.8, 1.1], cast: false }));
  const eyeMat = toon(0x1a1a20);
  head.add(mesh(new THREE.BoxGeometry(0.006, 0.005, 0.02), eyeMat, { pos: [0.062, 0.022, -0.03], rot: [0, 0, 0.2], cast: false }));
  head.add(mesh(new THREE.BoxGeometry(0.006, 0.005, 0.02), eyeMat, { pos: [0.062, 0.022, 0.03], rot: [0, 0, 0.2], cast: false }));
  // 前爪收在下巴下
  root.add(mesh(new THREE.SphereGeometry(0.028, 6, 5), furLight, { pos: [0.1, 0.02, -0.04], scale: [1.3, 0.8, 1], cast: false }));
  root.add(mesh(new THREE.SphereGeometry(0.028, 6, 5), furLight, { pos: [0.1, 0.02, 0.04], scale: [1.3, 0.8, 1], cast: false }));

  // 尾巴：6 节小球绕身体侧后方盘绕，末节甩动
  const tail = [];
  for (let i = 0; i < 6; i++) {
    const r = Math.max(0.024 - i * 0.0022, 0.008);
    const m = mesh(new THREE.SphereGeometry(r, 6, 5), i >= 4 ? furLight : furMat, { cast: false });
    root.add(m);
    tail.push(m);
  }

  app.updaters.push((t) => {
    // 呼吸
    const br = 1 + 0.045 * Math.sin(t * 2.1);
    body.scale.set(1.3, 0.72 * br, 0.92);
    head.position.y = 0.1 + 0.004 * Math.sin(t * 2.1);
    // 甩尾：缓慢扫动 + 周期性加速 flick
    const flick = Math.pow(Math.max(0, Math.sin(t * 0.55 + 1.2)), 8);
    for (let i = 0; i < tail.length; i++) {
      const s = i / (tail.length - 1);
      const ang = Math.PI + s * (2.4 + 0.5 * flick * s);
      const wob = 0.012 * Math.sin(t * 1.8 + i * 0.9) * s;
      tail[i].position.set(
        Math.cos(ang) * 0.15 + wob,
        0.035 + 0.012 * s + 0.02 * flick * s * s,
        Math.sin(ang) * 0.15,
      );
    }
    // 耳朵随机 twitch（每 ~6.3s 一次，确定性 hash）
    const seg = Math.floor(t / 6.3);
    const local = (t / 6.3) % 1;
    const tw = local < 0.06 && hash3(seg, 17, 5) > 0.45 ? Math.sin(local * 100) * 0.3 : 0;
    earL.rotation.x = 0.25 + tw;
    earR.rotation.x = -0.25 - tw * 0.7;
  });
}

/* ================= 入口 ================= */
export function buildCharacters(app) {
  const G = new THREE.Group();
  G.name = 'characters';
  app.scene.add(G);
  buildSmith(app, G);
  buildApprentice(app, G);
  buildCat(app, G);
  return { group: G };
}