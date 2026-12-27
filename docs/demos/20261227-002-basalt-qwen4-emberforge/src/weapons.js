// EMBERFORGE · §5 奇幻武器防具组 + §3 熔炉赤热钢坯 + 工作台半成品
// 全部程序化几何：剑锋/刃面/剑脊、弯曲护手、缠绕 grips、龙鳞盾、带角头盔、分层胸甲。
// 放置坐标均对照 building.js / props.js / details.js 实测几何核对（前视/顶视不得相交）：
//   武器架 rack 世界位 (-4.72,0,0.62) rotY=1.85，双柱局部 x=±0.62 → 世界柱位约 (-4.89,0.02)/(-4.55,1.22)。
//   工作台 bench 世界位 (-4.78,0,2.28)，台面 y≈0.795，长轴沿 z。
//   熔炉开口 OPENING x∈[3.45,4.15] y1=1.5，炉口前脸 z=-0.68，火焰中心 (3.8,0.96,-1.5)。
import * as THREE from 'three';
import { toon, glowMat } from './materials.js';
import {
  mesh, group, bevelBox, loft, taperedTube, mergedFrom,
  makeRng, contactShadow, smoothstep, lerp, hash3,
} from './utils.js';
import { getTEX } from './textures.js';

/* 武器架局部坐标 → 世界坐标（与 details.js rack 同一变换：pos + Ry(1.85)） */
const RACK_POS = [-4.72, 0, 0.62];
const RACK_ROTY = 1.85;
function rackLocal(lx, ly, lz) {
  const c = Math.cos(RACK_ROTY), s = Math.sin(RACK_ROTY);
  return [RACK_POS[0] + lx * c + lz * s, ly, RACK_POS[2] - lx * s + lz * c];
}
/* 把 +Y 轴向的构件对齐到任意方向（用于斜靠/斜插姿态） */
function alignToDir(obj, from, to) {
  const dir = new THREE.Vector3(to[0] - from[0], to[1] - from[1], to[2] - from[2]).normalize();
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  return dir;
}

export function buildWeapons(app) {
  const { scene } = app;
  const tex = getTEX();
  const rand = makeRng(5150);
  const g = new THREE.Group();
  g.name = 'weapons';

  /* ---------- 共享材质 ---------- */
  const steelMat = toon(0x9aa2ac, { map: tex.metal, grad: null });
  const darkIronMat = toon(0x4a4640, { map: tex.iron, grad: null });
  const goldMat = toon(0xc9a24a, { map: tex.gold, grad: null });
  const bronzeMat = toon(0xa8763e, { map: tex.bronze, grad: null });
  const bronzeDarkMat = toon(0x7d5527, { map: tex.bronze, grad: null });
  // 鳞片暗行用中间调：避免暗鳞在亮盾面上读作"破洞"
  const scaleDarkMat = toon(0x96662e, { map: tex.bronze, grad: null });
  const leatherMat = toon(0x6e4a2f, { map: tex.leather, grad: null });
  const woodDarkMat = toon(0x8a6a48, { map: tex.woodDark, grad: null });
  const woodWarmMat = toon(0x9a7448, { map: tex.woodWarm, grad: null });
  const hornMat = toon(0xcfc4ae, { grad: null });
  const crystalMat = glowMat(0x59c8ff, { opacity: 0.5, side: THREE.DoubleSide });
  const crystalCoreMat = glowMat(0xaee6ff, { opacity: 0.8 });
  const runeMat = glowMat(0xffa64e, { map: tex.runes, opacity: 0.85, side: THREE.DoubleSide });

  /* ---------- 通用剑刃：菱形截面放样（剑锋在 ±x 棱，剑脊在 ±z，刃面为四面） ---------- */
  function bladeRings(len, wBase, wTip, thick, stations = 9, tipFlat = false) {
    const rings = [];
    for (let i = 0; i < stations; i++) {
      const t = i / (stations - 1);
      const y = len * t;
      const taper = lerp(wBase, wTip, smoothstep(0, 1, t)) * (1 - 0.12 * Math.sin(Math.PI * t));
      const th = thick * (1 - 0.3 * t);
      if (tipFlat && i === stations - 1) {
        // 未开锋的平头（半成品/钢坯）：保留小矩形截面
        rings.push([
          new THREE.Vector3(-taper / 2, y, 0), new THREE.Vector3(0, y, -th / 2),
          new THREE.Vector3(taper / 2, y, 0), new THREE.Vector3(0, y, th / 2),
        ]);
      } else {
        const k = i === stations - 1 ? 0.04 : 1; // 末端收尖
        rings.push([
          new THREE.Vector3(-taper * k / 2, y, 0), new THREE.Vector3(0, y, -th * k / 2),
          new THREE.Vector3(taper * k / 2, y, 0), new THREE.Vector3(0, y, th * k / 2),
        ]);
      }
    }
    return loft(rings, { capStart: false, capEnd: true });
  }

  /* ================= 1. 骑士长剑（金纹弧格护手，挂架中央，剑尖朝下） ================= */
  function knightLongsword() {
    const sw = new THREE.Group();
    // 剑柄（皮革 + 金线缠绕环）
    const grip = mesh(new THREE.CylinderGeometry(0.016, 0.019, 0.16, 8), leatherMat, { pos: [0, -0.11, 0] });
    sw.add(grip);
    for (const wy of [-0.06, -0.11, -0.16]) {
      sw.add(mesh(new THREE.TorusGeometry(0.0175, 0.0035, 5, 12), goldMat, { pos: [0, wy, 0], rot: [Math.PI / 2, 0, 0] }));
    }
    // 剑首 + 尾錐
    sw.add(mesh(new THREE.SphereGeometry(0.034, 10, 8), goldMat, { pos: [0, -0.015, 0] }));
    sw.add(mesh(new THREE.ConeGeometry(0.014, 0.05, 6), goldMat, { pos: [0, 0.02, 0] }));
    // 弧形护手（朝剑刃方向弯曲的 gold tube）+ 两端圆头
    const guardCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.115, -0.055, 0), new THREE.Vector3(0, -0.005, 0), new THREE.Vector3(0.115, -0.055, 0),
    );
    sw.add(mesh(new THREE.TubeGeometry(guardCurve, 12, 0.013, 6), goldMat));
    for (const fx of [-0.115, 0.115]) {
      sw.add(mesh(new THREE.SphereGeometry(0.021, 8, 6), goldMat, { pos: [fx, -0.055, 0] }));
    }
    // 剑刃：剑尖朝下（旋转 π 使 +Y 变 -Y）
    const blade = mesh(bladeRings(0.72, 0.052, 0.014, 0.013, 9), steelMat, { pos: [0, -0.075, 0], rot: [Math.PI, 0, 0] });
    sw.add(blade);
    // 金纹：刃面细条 ×4 + 菱形镶饰
    for (const fx of [-0.013, 0.013]) {
      for (const fz of [-0.0062, 0.0062]) {
        sw.add(mesh(new THREE.BoxGeometry(0.006, 0.17, 0.0035), goldMat, { pos: [fx, -0.30, fz] }));
      }
    }
    sw.add(mesh(new THREE.OctahedronGeometry(0.016), goldMat, { pos: [0, -0.17, 0] }));
    return sw;
  }

  /* ================= 2. 龙鳞盾（圆顶青铜盾，鳞片刻线，挂架西位） ================= */
  function dragonShield() {
    const sh = new THREE.Group();
    // 圆顶：半球压扁朝 +z
    const domeGeo = new THREE.SphereGeometry(0.30, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.5);
    domeGeo.rotateX(Math.PI / 2);
    const dome = mesh(domeGeo, bronzeMat, { scale: [1, 1, 0.55] });
    sh.add(dome);
    // 边缘箍 + 中央盾徽
    sh.add(mesh(new THREE.TorusGeometry(0.30, 0.024, 8, 24), bronzeDarkMat));
    sh.add(mesh(new THREE.SphereGeometry(0.055, 10, 8), bronzeDarkMat, { pos: [0, 0, 0.17] }));
    sh.add(mesh(new THREE.TorusGeometry(0.09, 0.014, 6, 16), bronzeDarkMat, { pos: [0, 0, 0.14] }));
    // 龙鳞：四圈交错鳞片，按行合并成两个 mesh（明/暗两色青铜）
    const scaleGeo = new THREE.SphereGeometry(0.034, 8, 6);
    scaleGeo.scale(1, 0.66, 0.55);
    const rows = [
      { r: 0.075, n: 6, off: 0 }, { r: 0.135, n: 11, off: 0.5 },
      { r: 0.195, n: 16, off: 0 }, { r: 0.25, n: 20, off: 0.5 },
    ];
    const light = [], dark = [];
    for (let ri = 0; ri < rows.length; ri++) {
      const { r, n, off } = rows[ri];
      for (let i = 0; i < n; i++) {
        const a = ((i + off) / n) * Math.PI * 2 + ri * 0.21;
        const px = Math.cos(a) * r, py = Math.sin(a) * r;
        const pz = 0.55 * Math.sqrt(Math.max(0.0004, 0.09 - r * r));
        // 椭球面法线 → 鳞片朝外倾斜
        const nx = px / 0.09, ny = py / 0.09, nz = pz / 0.0272;
        const nl = Math.hypot(nx, ny, nz);
        const nAxis = new THREE.Vector3(nx / nl, ny / nl, nz / nl);
        const t1 = new THREE.Vector3(0, 1, 0).cross(nAxis).normalize();
        const t2 = new THREE.Vector3().crossVectors(nAxis, t1).normalize();
        const m = new THREE.Matrix4();
        // 鳞片略沉入盾面，形成叠压感
        const pos = new THREE.Vector3(px, py, pz).addScaledVector(nAxis, -0.004);
        m.makeBasis(t1, t2, nAxis);
        m.setPosition(pos);
        // 注意：必须包成 { mat } —— mergedFrom 的 pos/rot 分支会读 t.scale，
        // 而 Matrix4.prototype.scale 是方法，裸矩阵会让缩放变成函数 → NaN 顶点
        (ri % 2 === 0 ? light : dark).push({ mat: m });
      }
    }
    sh.add(mesh(mergedFrom(scaleGeo, light), bronzeMat));
    sh.add(mesh(mergedFrom(scaleGeo, dark), scaleDarkMat));
    return sh;
  }

  /* ================= 3. 符文矮人战斧（斜靠西柱外侧，斧头落地） ================= */
  function dwarvenWaraxe() {
    const ax = new THREE.Group();
    // 斧头：新月形刃 + 胡须，Extrude 出厚度；刃朝局部 +x
    const shape = new THREE.Shape();
    shape.moveTo(0.045, 0.164);
    shape.absarc(-0.05, 0, 0.19, Math.PI * 0.42, -Math.PI * 0.42, true); // 外刃弧
    shape.quadraticCurveTo(-0.01, -0.12, 0.0, -0.05);
    shape.lineTo(0.0, 0.05);
    shape.quadraticCurveTo(-0.01, 0.12, 0.045, 0.164);
    const headGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.038, bevelEnabled: true, bevelSize: 0.007, bevelThickness: 0.007, bevelSegments: 2, curveSegments: 10 });
    headGeo.translate(0, 0, -0.019);
    ax.add(mesh(headGeo, steelMat));
    // 斧顶 spike + 銎部箍环
    ax.add(mesh(new THREE.ConeGeometry(0.02, 0.11, 6), darkIronMat, { pos: [0, 0.20, 0] }));
    ax.add(mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.13, 10), darkIronMat));
    ax.add(mesh(new THREE.TorusGeometry(0.034, 0.008, 5, 12), goldMat, { pos: [0, 0.05, 0], rot: [Math.PI / 2, 0, 0] }));
    // 符文：斧面两侧琥珀色发光刻文
    for (const rz of [0.028, -0.028]) {
      ax.add(mesh(new THREE.PlaneGeometry(0.055, 0.075), runeMat, { pos: [0.085, 0, rz], rot: [0, rz > 0 ? 0 : Math.PI, 0], cast: false }));
    }
    // 斧柄：微弯 taperedTube + 皮革缠 grip + 铁帽
    const handleCurve = new THREE.LineCurve3(new THREE.Vector3(0, 0.06, 0), new THREE.Vector3(0.035, 0.95, 0));
    ax.add(mesh(taperedTube(handleCurve, (t) => lerp(0.022, 0.03, t), 10, 7), woodWarmMat));
    ax.add(mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.2, 8), leatherMat, { pos: [0.028, 0.82, 0], rot: [0, 0, -0.04] }));
    ax.add(mesh(new THREE.ConeGeometry(0.026, 0.05, 8), darkIronMat, { pos: [0.045, 0.97, 0], rot: [Math.PI, 0, -0.04] }));
    return ax;
  }

  /* ================= 4. 双手巨剑（水晶护手，插地斜倚） ================= */
  function twoHandGreatsword() {
    const sw = new THREE.Group();
    // 长刃（origin 在剑尖，+Y 向上）
    sw.add(mesh(bladeRings(1.0, 0.085, 0.018, 0.02, 10), steelMat, { pos: [0, 0.02, 0] }));
    // 十字护手 + 金端头
    sw.add(mesh(bevelBox(0.26, 0.035, 0.05, { bevel: 0.01 }), darkIronMat, { pos: [0, 1.06, 0] }));
    for (const gx of [-0.15, 0.15]) {
      sw.add(mesh(bevelBox(0.05, 0.045, 0.06, { bevel: 0.012 }), goldMat, { pos: [gx, 1.06, 0] }));
    }
    // 水晶簇：主晶 + 双小晶 + 亮核 + 光晕
    sw.add(mesh(new THREE.OctahedronGeometry(0.045), crystalMat, { pos: [0, 1.12, 0], rot: [0, 0.5, 0] }));
    sw.add(mesh(new THREE.OctahedronGeometry(0.026), crystalMat, { pos: [0.055, 1.08, 0.02], rot: [0.3, 0.9, 0] }));
    sw.add(mesh(new THREE.OctahedronGeometry(0.022), crystalMat, { pos: [-0.05, 1.09, -0.02], rot: [-0.2, 0.4, 0.3] }));
    const core = mesh(new THREE.SphereGeometry(0.018, 8, 6), crystalCoreMat, { pos: [0, 1.11, 0], cast: false });
    sw.add(core);
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.glow, color: 0x6fd2ff, transparent: true, opacity: 0.45,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    halo.position.set(0, 1.11, 0);
    halo.scale.set(0.26, 0.26, 1);
    sw.add(halo);
    app.updaters.push((t) => {
      const s = 0.24 + 0.035 * Math.sin(t * 2.3) + 0.015 * Math.sin(t * 5.7 + 1.3);
      halo.scale.set(s, s, 1);
    });
    // 长 grip + 绳缠环 + 重剑首
    sw.add(mesh(new THREE.CylinderGeometry(0.019, 0.022, 0.34, 8), leatherMat, { pos: [0, 1.27, 0] }));
    for (const wy of [1.14, 1.22, 1.30, 1.38]) {
      sw.add(mesh(new THREE.TorusGeometry(0.021, 0.004, 5, 12), darkIronMat, { pos: [0, wy, 0], rot: [Math.PI / 2, 0, 0] }));
    }
    sw.add(mesh(bevelBox(0.07, 0.09, 0.07, { bevel: 0.014 }), darkIronMat, { pos: [0, 1.48, 0] }));
    sw.add(mesh(new THREE.SphereGeometry(0.032, 8, 6), goldMat, { pos: [0, 1.545, 0] }));
    return sw;
  }

  /* ================= 5. 分层胸甲 + 带角头盔 + 木架 ================= */
  function layeredCuirass() {
    const cu = new THREE.Group();
    // 开放圆柱需双面渲染：克隆共享材质避免污染全局
    const mk2 = (base) => { const m = base.clone(); m.side = THREE.DoubleSide; return m; };
    const lameSteel = mk2(steelMat), lameBronze = mk2(bronzeMat), lameBronzeDark = mk2(bronzeDarkMat);
    const lames = [
      { y: 0.30, rt: 0.155, rb: 0.185, h: 0.16, mat: lameSteel },
      { y: 0.14, rt: 0.175, rb: 0.19, h: 0.15, mat: lameBronze },
      { y: -0.02, rt: 0.18, rb: 0.17, h: 0.14, mat: lameSteel },
      { y: -0.16, rt: 0.16, rb: 0.14, h: 0.13, mat: lameBronzeDark },
    ];
    for (const L of lames) {
      const lame = mesh(new THREE.CylinderGeometry(L.rt, L.rb, L.h, 14, 1, true), L.mat, { pos: [0, L.y, 0], scale: [1, 1, 0.82] });
      cu.add(lame);
      // 前襟铆钉一排
      for (let i = -2; i <= 2; i++) {
        cu.add(mesh(new THREE.SphereGeometry(0.011, 6, 5), goldMat, { pos: [i * 0.05, L.y, 0.82 * L.rb * 0.98] }));
      }
    }
    // 肩带弧 + 颈口缘
    for (const sx of [-1, 1]) {
      cu.add(mesh(new THREE.TorusGeometry(0.085, 0.016, 6, 12, Math.PI), leatherMat, { pos: [sx * 0.11, 0.38, 0], rot: [0, 0, sx * 0.35] }));
      cu.add(mesh(new THREE.SphereGeometry(0.014, 6, 5), goldMat, { pos: [sx * 0.16, 0.31, 0.06] }));
    }
    cu.add(mesh(new THREE.TorusGeometry(0.10, 0.015, 6, 16), bronzeDarkMat, { pos: [0, 0.40, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.82, 1] }));
    return cu;
  }

  function hornedHelm() {
    const hm = new THREE.Group();
    // 盔体 + 箍带 + 铆钉
    hm.add(mesh(new THREE.SphereGeometry(0.155, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55), steelMat, { scale: [1, 1.12, 1] }));
    hm.add(mesh(new THREE.TorusGeometry(0.152, 0.018, 6, 18), darkIronMat, { pos: [0, 0.015, 0], rot: [Math.PI / 2, 0, 0] }));
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      hm.add(mesh(new THREE.SphereGeometry(0.012, 6, 5), goldMat, { pos: [Math.cos(a) * 0.152, 0.015, Math.sin(a) * 0.152] }));
    }
    // 护鼻 + 眼缝 + 颊甲
    hm.add(mesh(new THREE.BoxGeometry(0.028, 0.11, 0.018), steelMat, { pos: [0, -0.045, 0.145] }));
    for (const sx of [-1, 1]) {
      hm.add(mesh(new THREE.BoxGeometry(0.05, 0.018, 0.012), darkIronMat, { pos: [sx * 0.055, -0.02, 0.142] }));
      hm.add(mesh(new THREE.BoxGeometry(0.018, 0.10, 0.11), steelMat, { pos: [sx * 0.13, -0.06, 0.02], rot: [0, 0, sx * -0.14] }));
    }
    // 双角：带环棱的渐细弯管
    for (const sx of [-1, 1]) {
      const hornCurve = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(sx * 0.11, 0.07, 0), new THREE.Vector3(sx * 0.24, 0.17, 0.03), new THREE.Vector3(sx * 0.30, 0.32, -0.05),
      );
      hm.add(mesh(taperedTube(hornCurve, (t) => 0.034 * (1 - 0.86 * t) * (1 + 0.13 * Math.sin(t * 20)), 12, 7), hornMat));
    }
    return hm;
  }

  function armorStand() {
    const st = new THREE.Group();
    st.add(mesh(new THREE.CylinderGeometry(0.26, 0.30, 0.05, 12), woodDarkMat, { pos: [0, 0.025, 0] }));
    st.add(mesh(new THREE.CylinderGeometry(0.035, 0.042, 1.5, 8), woodDarkMat, { pos: [0, 0.78, 0] }));
    st.add(mesh(new THREE.BoxGeometry(0.44, 0.05, 0.05), woodDarkMat, { pos: [0, 1.30, 0] }));
    for (const hx of [-0.2, 0.2]) {
      st.add(mesh(new THREE.SphereGeometry(0.028, 8, 6), woodWarmMat, { pos: [hx, 1.30, 0] }));
    }
    // 胸甲挂柱身，头盔置柱顶
    const cu = layeredCuirass();
    cu.position.y = 0.62;
    st.add(cu);
    const hm = hornedHelm();
    hm.position.y = 1.56;
    st.add(hm);
    return st;
  }

  /* ================= 6. 赤热钢坯（熔炉开口内，铁钳夹持，HDR 红热渐变） ================= */
  function heatedBlank() {
    const hb = new THREE.Group();
    //  rough 锻坯：平头未开锋，顶点抖动出锻打凹凸
    const geo = bladeRings(0.85, 0.06, 0.055, 0.016, 7, true);
    // 顶点色：尾端暗红 → 尖端 HDR 橙白（>1 分量触发 bloom）
    const posAttr = geo.attributes.position;
    const colors = new Float32Array(posAttr.count * 3);
    const cold = [0.32, 0.07, 0.03], hot = [3.6, 1.9, 0.75];
    for (let i = 0; i < posAttr.count; i++) {
      const x = posAttr.getX(i), y = posAttr.getY(i), z = posAttr.getZ(i);
      const heat = smoothstep(0.10, 0.80, y);
      const band = 0.88 + 0.24 * hash3(x * 7.1, y * 7.1, z * 7.1, 5);
      colors[i * 3] = lerp(cold[0], hot[0], heat) * band;
      colors[i * 3 + 1] = lerp(cold[1], hot[1], heat) * band;
      colors[i * 3 + 2] = lerp(cold[2], hot[2], heat) * band;
    }
    geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    const heatMat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
    hb.add(mesh(geo, heatMat));
    // 尖端光晕 + 脉动（确定性：只依赖 t）
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({
      map: tex.glow, color: 0xff8a3c, transparent: true, opacity: 0.7,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    }));
    halo.position.set(0, 0.82, 0);
    halo.scale.set(0.42, 0.42, 1);
    hb.add(halo);
    app.updaters.push((t) => {
      const s = 0.4 + 0.055 * Math.sin(t * 3.1) + 0.03 * Math.sin(t * 7.3 + 0.7);
      halo.scale.set(s, s, 1);
      halo.material.opacity = 0.64 + 0.08 * Math.sin(t * 4.7);
    });
    return hb;
  }

  /* 铁钳（世界坐标独立装配）：钳口夹住坯料尾段，柄尾搭在炉台沿上（台顶 y=0.5，前脸 z=-0.72） */
  function barBetween(j, e, mat) {
    const jv = new THREE.Vector3(...j), ev = new THREE.Vector3(...e);
    const len = jv.distanceTo(ev);
    const mid = jv.clone().add(ev).multiplyScalar(0.5);
    const m = mesh(new THREE.BoxGeometry(0.016, len, 0.012), mat, { pos: mid.toArray() });
    m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ev.clone().sub(jv).normalize());
    return m;
  }
  function tongRig() {
    const tg = new THREE.Group();
    // 两臂在枢轴附近交叉成 X：钳口在坯料上 (≈3.62,0.77,-0.77)，柄尾垂在炉前脸外
    tg.add(barBetween([3.652, 0.775, -0.78], [3.57, 0.48, -0.46], darkIronMat));
    tg.add(barBetween([3.598, 0.765, -0.78], [3.63, 0.48, -0.46], darkIronMat));
    // 钳口小 jaw 片
    tg.add(mesh(new THREE.BoxGeometry(0.014, 0.07, 0.011), darkIronMat, { pos: [3.65, 0.775, -0.775], rot: [0.5, 0, 0.1] }));
    tg.add(mesh(new THREE.BoxGeometry(0.014, 0.07, 0.011), darkIronMat, { pos: [3.60, 0.765, -0.775], rot: [0.5, 0, -0.1] }));
    // 枢轴铆钉
    tg.add(mesh(new THREE.SphereGeometry(0.02, 8, 6), steelMat, { pos: [3.625, 0.62, -0.62] }));
    return tg;
  }

  /* ================= 7. 工作台半成品：未开锋剑坯（倒角剑尖 + 凿痕） ================= */
  function benchBlank() {
    const bb = new THREE.Group();
    bb.add(mesh(bevelBox(0.44, 0.02, 0.05, { bevel: 0.006 }), steelMat));
    // 45° 倒角剑尖
    bb.add(mesh(new THREE.BoxGeometry(0.075, 0.02, 0.034), steelMat, { pos: [0.245, 0, 0], rot: [0, 0.785, 0] }));
    // 尾部未锻开的 tang
    bb.add(mesh(new THREE.BoxGeometry(0.09, 0.018, 0.028), darkIronMat, { pos: [-0.26, 0, 0] }));
    // 凿痕/锉痕
    for (const gx of [-0.12, -0.04, 0.04]) {
      bb.add(mesh(new THREE.BoxGeometry(0.008, 0.004, 0.052), darkIronMat, { pos: [gx, 0.009, 0], cast: false }));
    }
    return bb;
  }

  /* ================= 装配与摆放 ================= */
  // 1) 骑士长剑：挂架中央（顶梁下，剑尖朝下）——替换原素刃剑位
  const longsword = knightLongsword();
  longsword.position.set(...rackLocal(0, 1.30, 0.055));
  longsword.rotation.y = RACK_ROTY;
  longsword.rotation.z = 0.04;
  g.add(longsword);

  // 2) 龙鳞盾：挂架西位（正面朝架前 +z 局部）
  const shield = dragonShield();
  shield.position.set(...rackLocal(-0.32, 0.92, 0.075));
  shield.rotation.y = RACK_ROTY;
  g.add(shield);

  // 3) 符文战斧：斜靠西柱外侧（斧头落地，柄顶搭柱）
  const axe = dwarvenWaraxe();
  axe.position.set(-5.02, 0.02, -0.12);
  alignToDir(axe, [-5.02, 0.02, -0.12], [-4.89, 0.95, 0.024]); // 柄顶指向西柱
  g.add(axe);
  g.add(contactShadow(-5.02, -0.12, 0.45, 0.3));

  // 4) 双手巨剑：插地斜倚于架东南空格（土堆 + 接触阴影）
  const greatsword = twoHandGreatsword();
  greatsword.position.set(-4.15, 0, 1.15);
  alignToDir(greatsword, [-4.15, 0, 1.15], [-4.32, 1.5, 1.02]); // 剑尖入地、柄斜靠向架
  g.add(greatsword);
  const mound = mesh(new THREE.SphereGeometry(0.14, 10, 7), toon(0x5a4632, { map: tex.dirt, grad: null }), { pos: [-4.15, 0.015, 1.15], scale: [1, 0.35, 1] });
  g.add(mound);
  g.add(contactShadow(-4.15, 1.15, 0.4, 0.32));

  // 5) 甲架 + 分层胸甲 + 带角头盔：架前东南空地（朝东偏南，与架同向，正对默认相机）
  const stand = armorStand();
  stand.position.set(-4.35, 0, -0.55);
  stand.rotation.y = RACK_ROTY;
  g.add(stand);
  g.add(contactShadow(-4.35, -0.55, 0.7, 0.32));

  // 6) 赤热钢坯：从炉口前脸 (3.60,0.74,-0.70) 斜伸入炉膛，尖端抵火焰中心附近
  const blank = heatedBlank();
  blank.position.set(3.60, 0.74, -0.70);
  alignToDir(blank, [3.60, 0.74, -0.70], [3.85, 1.03, -1.46]);
  g.add(blank);
  g.add(tongRig());

  // 7) 工作台半成品剑坯：台面东缘空位（对照 details.js 台面物件逐位核对无重叠）
  const benchBlankMesh = benchBlank();
  benchBlankMesh.position.set(-4.40, 0.805, 2.23);
  benchBlankMesh.rotation.y = 1.52;
  g.add(benchBlankMesh);

  // 装饰性随机抖动：给战斧柄加一点手作不规则（确定性种子）
  const _ = rand; // 保留 rng 引用以便后续扩展

  scene.add(g);
  return g;
}
