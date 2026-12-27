// yard.js —— 院落杂项与地面散件（规格 §6 / §7 补全）
// 淬火槽 / 磨刀石 / 矿石麻袋 / 手推车 / 绳圈 / 链条+马蹄铁悬挂 / 围裙手套挂墙 /
// 蜡烛滴蜡 / 羊皮纸蓝图 / 炼金瓶 / 宝箱 / 蘑菇丛 / 发光植物 /
// 铁屑 / 煤渣灰 / 木片刨花 / 焦木 / 碎瓦 / 散落工具 /  exposed roots
// 约定：不使用 LatheGeometry（瓶/袋轮廓用 loft 环放样）；材质仅 MeshStandardMaterial；
//       动画 (t)=>{} 推入 app.updaters，纯确定性。
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { mesh, group, bevelBox, loft, contactShadow } from './utils.js';
import { toon } from './materials.js';
import { getTEX, texClone } from './textures.js';

export function buildYard(app) {
  const { scene, rng } = app;
  const push = (fn) => app.updaters.push(fn);
  const tex = getTEX();
  const G = new THREE.Group();
  G.name = 'yard';
  scene.add(G);

  /* ================= 材质（独立 Color 实例） ================= */
  const woodDark = toon(0x6b4a2c, { map: texClone('woodDark', [1, 1]) });
  const woodWarm = toon(0x8a5a33, { map: texClone('woodWarm', [1, 1]) });
  const woodLight = toon(0xa97c4a, { map: texClone('woodLight', [1, 1]) });
  const ironMat = toon(0x4a4d55, { map: texClone('iron', [1, 1]) });
  const brassMat = toon(0x9a7a3a, { map: texClone('gold', [1, 1]) });
  const burlapMat = toon(0x9a7d4e, { map: texClone('burlap', [1, 1]) });
  const leatherMat = toon(0x6e4a2a, { map: texClone('leather', [1, 1]) });
  const stoneMat = toon(0x7d7268, { map: texClone('stone', [1, 1]) });
  const sootMat = toon(0x26221e, { map: texClone('soot', [1, 1]) });
  const tileMat = toon(0x8a4a3a, { map: texClone('roofTile', [1, 1]) });
  const barkMat = toon(0x4a3626, { map: texClone('bark', [1, 1]) });
  const waterMat = toon(0x2a6a7a, { map: texClone('water', [1, 1]) });
  waterMat.transparent = true; waterMat.opacity = 0.88;
  const blueprintMat = toon(0xd8c9a4, { map: texClone('blueprint', [1, 1]) });

  const glowSprite = (color, scale, pos, opacity = 0.85) => {
    const m = new THREE.SpriteMaterial({
      map: tex.glow, color, transparent: true, opacity,
      blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const s = new THREE.Sprite(m);
    s.position.fromArray(pos);
    s.scale.set(scale, scale, 1);
    return s;
  };

  /* ================= 1. 矩形淬火槽（铁砧旁，避开步道/围栏/水桶） ================= */
  {
    const g = group([2.75, 0, 1.9], 0.35);
    g.add(mesh(bevelBox(0.95, 0.07, 0.42, { bevel: 0.015 }), woodDark, { pos: [0, 0.075, 0] }));
    const sideLong = bevelBox(0.95, 0.3, 0.05, { bevel: 0.012 });
    const sideEnd = bevelBox(0.05, 0.3, 0.42, { bevel: 0.012 });
    g.add(mesh(sideLong, woodWarm, { pos: [0, 0.24, 0.185] }));
    g.add(mesh(sideLong.clone(), woodWarm, { pos: [0, 0.24, -0.185] }));
    g.add(mesh(sideEnd, woodWarm, { pos: [0.45, 0.24, 0] }));
    g.add(mesh(sideEnd.clone(), woodWarm, { pos: [-0.45, 0.24, 0] }));
    const post = bevelBox(0.07, 0.36, 0.07, { bevel: 0.012 });
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      g.add(mesh(post.clone(), woodDark, { pos: [sx * 0.44, 0.2, sz * 0.18] }));
    }
    const wg = new THREE.PlaneGeometry(0.86, 0.34);
    wg.rotateX(-Math.PI / 2);
    const water = mesh(wg, waterMat, { pos: [0, 0.33, 0], cast: false, receive: false, renderOrder: 3 });
    g.add(water);
    // 蒸汽两颗循环
    const steams = [];
    for (let i = 0; i < 2; i++) {
      const m = new THREE.SpriteMaterial({
        map: tex.smoke, color: 0xcfdce6, transparent: true, opacity: 0,
        depthWrite: false, toneMapped: false,
      });
      const s = new THREE.Sprite(m);
      g.add(s);
      steams.push({ s, m, T: 2.6 + i * 0.9, ph: i * 1.3, ox: rng.range(-0.25, 0.25) });
    }
    push((t) => {
      water.rotation.y = t * 0.1;
      water.position.y = 0.33 + 0.003 * Math.sin(t * 1.6);
      for (const st of steams) {
        const u = ((t + st.ph) % st.T) / st.T;
        st.s.position.set(st.ox + Math.sin(u * 5) * 0.05, 0.36 + u * 0.55, 0);
        st.m.opacity = Math.sin(Math.PI * Math.min(u, 1)) * 0.34;
        const sc = 0.22 + u * 0.3;
        st.s.scale.set(sc, sc, 1);
      }
    });
    G.add(g);
    G.add(contactShadow(2.75, 1.9, 1.15, 0.32));
  }

  /* ================= 2. 磨刀石（小屋西南空地） ================= */
  {
    const g = group([-2.45, 0, 3.5], 0.5);
    g.add(mesh(bevelBox(0.42, 0.12, 0.24, { bevel: 0.015 }), woodDark, { pos: [0, 0.06, 0] }));
    const stone = mesh(bevelBox(0.36, 0.08, 0.13, { bevel: 0.02 }), stoneMat, { pos: [0, 0.16, 0], rot: [0, 0, 0.14] });
    g.add(stone);
    const pg = new THREE.CircleGeometry(0.05, 10);
    pg.rotateX(-Math.PI / 2);
    g.add(mesh(pg, waterMat, { pos: [0.06, 0.205, 0.02], cast: false, receive: false, renderOrder: 3 }));
    G.add(g);
    G.add(contactShadow(-2.45, 3.5, 0.6, 0.3));
  }

  /* ================= 3. 矿石麻袋 ×3 + 散落矿石（炉台东侧） ================= */
  {
    const ringSet = (r0, r1, y) => {
      const rings = [];
      const prof = [[0.02, r0 * 0.55], [0.06, r0], [0.16, r1], [0.26, r1 * 0.92], [0.32, r1 * 0.5], [0.36, r0 * 0.5]];
      for (const [y0, r] of prof) {
        const ring = [];
        const n = 10;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          ring.push(new THREE.Vector3(Math.cos(a) * r, y0 + y, Math.sin(a) * r));
        }
        rings.push(ring);
      }
      return rings;
    };
    const sacks = [
      { p: [5.05, -1.35], rot: 0.4, r: [0.16, 0.24] },
      { p: [5.32, -0.72], rot: 2.2, r: [0.15, 0.22] },
      { p: [4.78, -2.02], rot: 1.1, r: [0.17, 0.25] },
    ];
    for (const s of sacks) {
      const geo = loft(ringSet(s.r[0], s.r[1], 0), { capStart: true, capEnd: true });
      const m = mesh(geo, burlapMat, { pos: [s.p[0], 0, s.p[1]], rot: [0, s.rot, 0] });
      m.scale.set(1, 0.92, 1);
      G.add(m);
      // 袋口扎绳
      const tie = new THREE.TorusGeometry(0.075, 0.016, 5, 10);
      tie.rotateX(Math.PI / 2);
      G.add(mesh(tie, leatherMat, { pos: [s.p[0], 0.33, s.p[1]], cast: false }));
      G.add(contactShadow(s.p[0], s.p[1], 0.62, 0.32));
    }
    // 发光矿石碎块
    const ores = [
      { p: [4.82, -1.02], c: [0.3, 1.9, 1.5] },
      { p: [5.12, -0.48], c: [1.8, 1.1, 0.3] },
      { p: [4.62, -1.68], c: [1.2, 0.5, 2.0] },
      { p: [5.22, -1.58], c: [0.3, 1.9, 1.5] },
    ];
    for (const o of ores) {
      const geo = new THREE.OctahedronGeometry(0.05, 0);
      geo.scale(1, 1.4, 1);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...o.c), toneMapped: false });
      G.add(mesh(geo, mat, { pos: [o.p[0], 0.05, o.p[1]], rot: [rng.range(0, 0.4), rng.range(0, 3), rng.range(0, 0.4)], cast: false }));
      G.add(glowSprite(new THREE.Color(...o.c), 0.16, [o.p[0], 0.07, o.p[1]], 0.5));
    }
  }

  /* ================= 4. 手推车（围栏内空地，辐条轮） ================= */
  {
    const g = group([3.7, 0, 2.6], -0.6);
    g.add(mesh(bevelBox(1.35, 0.07, 0.6, { bevel: 0.015 }), woodDark, { pos: [0, 0.5, 0] }));
    const rail = bevelBox(1.35, 0.2, 0.045, { bevel: 0.012 });
    g.add(mesh(rail, woodWarm, { pos: [0, 0.63, 0.28] }));
    g.add(mesh(rail.clone(), woodWarm, { pos: [0, 0.63, -0.28] }));
    g.add(mesh(bevelBox(0.045, 0.24, 0.6, { bevel: 0.012 }), woodWarm, { pos: [0.66, 0.65, 0] }));
    // 辐条轮 ×2
    for (const sz of [-1, 1]) {
      const wheel = group([ -0.42, 0.34, sz * 0.37 ]);
      const rim = new THREE.TorusGeometry(0.32, 0.04, 6, 18);
      wheel.add(mesh(rim, woodDark, {}));
      const hub = new THREE.CylinderGeometry(0.045, 0.045, 0.09, 8);
      hub.rotateX(Math.PI / 2);
      wheel.add(mesh(hub, ironMat, {}));
      for (let k = 0; k < 6; k++) {
        const sp = new THREE.CylinderGeometry(0.016, 0.016, 0.6, 5);
        sp.rotateZ((k / 6) * Math.PI);
        wheel.add(mesh(sp, woodLight, { cast: false }));
      }
      g.add(wheel);
    }
    // 车把 + 横撑 + 支腿
    for (const sz of [-1, 1]) {
      const handle = new THREE.CylinderGeometry(0.028, 0.032, 0.85, 6);
      handle.rotateZ(Math.PI / 2 - 0.35);
      g.add(mesh(handle, woodWarm, { pos: [0.98, 0.62, sz * 0.22] }));
    }
    const bar = new THREE.CylinderGeometry(0.024, 0.024, 0.5, 6);
    bar.rotateX(Math.PI / 2);
    g.add(mesh(bar, woodDark, { pos: [1.32, 0.48, 0] }));
    const leg = new THREE.CylinderGeometry(0.026, 0.03, 0.5, 6);
    leg.rotateZ(0.35);
    g.add(mesh(leg, woodDark, { pos: [-0.62, 0.25, 0.2] }));
    // 车内煤块与工具
    for (let i = 0; i < 4; i++) {
      const cg = new THREE.DodecahedronGeometry(0.06, 0);
      G.add(mesh(cg, sootMat, { pos: [3.7 + rng.range(-0.3, 0.3), 0.56, 2.6 + rng.range(-0.15, 0.15)] }));
    }
    G.add(g);
    G.add(contactShadow(3.7, 2.6, 1.5, 0.34));
  }

  /* ================= 5. 绳圈（门廊东侧地面） ================= */
  {
    const g = group([1.35, 0, 2.6]);
    for (let i = 0; i < 3; i++) {
      const r = 0.2 - i * 0.05;
      const t = new THREE.TorusGeometry(r, 0.022, 5, 14);
      t.rotateX(Math.PI / 2);
      g.add(mesh(t, burlapMat, { pos: [rng.range(-0.02, 0.02), 0.024 + i * 0.036, rng.range(-0.02, 0.02)] }));
    }
    G.add(g);
    G.add(contactShadow(1.35, 2.6, 0.5, 0.3));
  }

  /* ================= 6. 东墙悬挂：链条 + 马蹄铁；围裙 + 手套 ================= */
  {
    // 马蹄铁（弧 270°，开口朝下）
    const hs = new THREE.TorusGeometry(0.09, 0.022, 6, 14, Math.PI * 1.5);
    hs.rotateZ(-Math.PI / 4); // 缺口居中朝下
    hs.rotateY(Math.PI / 2);
    const nail = new THREE.CylinderGeometry(0.012, 0.012, 0.06, 5);
    nail.rotateZ(Math.PI / 2);
    G.add(mesh(nail, ironMat, { pos: [0.83, 1.66, -0.6], cast: false }));
    G.add(mesh(hs, ironMat, { pos: [0.87, 1.55, -0.6] }));
    // 链条悬挂：竖链 6 节 + 底部盘圈
    const link = new THREE.TorusGeometry(0.05, 0.014, 5, 10);
    for (let i = 0; i < 6; i++) {
      const l = link.clone();
      if (i % 2 === 1) l.rotateY(Math.PI / 2);
      G.add(mesh(l, ironMat, { pos: [0.87, 1.62 - i * 0.085, -1.35] }));
    }
    for (let i = 0; i < 2; i++) {
      const c = new THREE.TorusGeometry(0.09 - i * 0.03, 0.014, 5, 12);
      c.rotateX(Math.PI / 2);
      G.add(mesh(c, ironMat, { pos: [0.87, 0.03 + i * 0.03, -1.35] }));
    }
    G.add(mesh(nail.clone(), ironMat, { pos: [0.83, 1.7, -1.35], cast: false }));
    // 围裙（梯形皮革 + 颈带 + 口袋）
    const ap = group([0.87, 1.5, -2.6], Math.PI / 2);
    const body = bevelBox(0.34, 0.5, 0.025, { bevel: 0.01 });
    ap.add(mesh(body, leatherMat, { pos: [0, -0.25, 0] }));
    ap.add(mesh(bevelBox(0.2, 0.14, 0.03, { bevel: 0.008 }), leatherMat, { pos: [0, -0.22, 0.012] }));
    const strap = new THREE.TorusGeometry(0.09, 0.012, 5, 10, Math.PI);
    ap.add(mesh(strap, leatherMat, { pos: [0, 0.0, 0], rot: [0, 0, 0] }));
    G.add(ap);
    G.add(mesh(nail.clone(), ironMat, { pos: [0.83, 1.52, -2.6], cast: false }));
    // 手套一双
    for (const dz of [0, 0.11]) {
      const gl = group([0.87, 1.32, -3.1 + dz], Math.PI / 2);
      gl.add(mesh(bevelBox(0.08, 0.13, 0.02, { bevel: 0.006 }), leatherMat, { pos: [0, 0, 0] }));
      gl.add(mesh(bevelBox(0.03, 0.05, 0.018, { bevel: 0.005 }), leatherMat, { pos: [0.05, 0.01, 0], rot: [0, 0, -0.7] }));
      G.add(gl);
    }
    G.add(mesh(nail.clone(), ironMat, { pos: [0.83, 1.42, -3.05], cast: false }));
  }

  /* ================= 7. 东墙小搁板 + 炼金瓶 ×3 ================= */
  {
    const g = group([0.87, 1.02, -1.95], Math.PI / 2);
    g.add(mesh(bevelBox(0.52, 0.035, 0.17, { bevel: 0.008 }), woodDark, {}));
    for (const sx of [-1, 1]) {
      g.add(mesh(bevelBox(0.03, 0.14, 0.03, { bevel: 0.006 }), woodDark, { pos: [sx * 0.2, -0.08, 0], rot: [0, 0, sx * 0.7] }));
    }
    const prof = [
      [0.0, 0.035], [0.02, 0.05], [0.07, 0.052], [0.1, 0.032], [0.13, 0.016], [0.155, 0.018], [0.16, 0.024],
    ];
    const glassMat = new THREE.MeshStandardMaterial({ color: 0xbfd8dd, transparent: true, opacity: 0.38, roughness: 0.15, metalness: 0.0 });
    const liquids = [
      { x: -0.16, c: [0.25, 1.8, 1.1] },
      { x: 0.0, c: [1.3, 0.5, 2.0] },
      { x: 0.16, c: [0.3, 1.1, 2.0] },
    ];
    for (const L of liquids) {
      const rings = prof.map(([y, r]) => {
        const ring = [];
        const n = 9;
        for (let i = 0; i < n; i++) {
          const a = (i / n) * Math.PI * 2;
          ring.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        return ring;
      });
      const bg = group([L.x, 0.02, 0]);
      bg.add(mesh(loft(rings, { capStart: true, capEnd: true }), glassMat, { cast: false, renderOrder: 4 }));
      const liq = new THREE.CylinderGeometry(0.042, 0.045, 0.07, 9);
      bg.add(mesh(liq, new THREE.MeshBasicMaterial({ color: new THREE.Color(...L.c), toneMapped: false }), { pos: [0, 0.045, 0], cast: false }));
      bg.add(mesh(new THREE.CylinderGeometry(0.017, 0.019, 0.025, 6), burlapMat, { pos: [0, 0.165, 0], cast: false }));
      g.add(bg);
    }
    G.add(g);
  }

  /* ================= 8. 木箱 + 蜡烛滴蜡 ×2 + 羊皮纸蓝图 ================= */
  {
    const crate = group([2.3, 0, 2.95], 0.3);
    crate.add(mesh(bevelBox(0.44, 0.36, 0.44, { bevel: 0.015 }), woodDark, { pos: [0, 0.18, 0] }));
    const slat = bevelBox(0.46, 0.05, 0.05, { bevel: 0.008 });
    crate.add(mesh(slat, woodWarm, { pos: [0, 0.3, 0.21] }));
    crate.add(mesh(slat.clone(), woodWarm, { pos: [0, 0.06, 0.21] }));
    crate.add(mesh(slat.clone().rotateY(Math.PI / 2), woodWarm, { pos: [0.21, 0.3, 0] }));
    crate.add(mesh(slat.clone().rotateY(Math.PI / 2), woodWarm, { pos: [-0.21, 0.3, 0] }));
    G.add(crate);
    G.add(contactShadow(2.3, 2.95, 0.66, 0.32));
    // 蓝图平铺箱顶
    const bp = new THREE.PlaneGeometry(0.3, 0.22);
    bp.rotateX(-Math.PI / 2);
    G.add(mesh(bp, blueprintMat, { pos: [2.32, 0.365, 2.93], rot: [0, 0.42, 0], cast: false }));
    // 蜡烛 ×2：LatheGeometry 旋成烛身（束腰+口沿轮廓）+ 球体滴蜡
    const flames = [];
    const candles = [
      { p: [2.16, 0.36, 2.82], h: 0.17 },
      { p: [2.44, 0.36, 3.08], h: 0.12 },
    ];
    for (const c of candles) {
      const holder = new THREE.CylinderGeometry(0.06, 0.07, 0.025, 10);
      G.add(mesh(holder, brassMat, { pos: [c.p[0], c.p[1] + 0.012, c.p[2]] }));
      const h = c.h;
      const profile = [
        new THREE.Vector2(0.0, 0),
        new THREE.Vector2(0.038, 0),
        new THREE.Vector2(0.040, h * 0.12),
        new THREE.Vector2(0.035, h * 0.45),
        new THREE.Vector2(0.032, h * 0.75),
        new THREE.Vector2(0.036, h * 0.9),
        new THREE.Vector2(0.030, h),
        new THREE.Vector2(0.0, h),
      ];
      G.add(mesh(new THREE.LatheGeometry(profile, 9), toon(0xe8dcc0, {}), { pos: [c.p[0], c.p[1] + 0.025, c.p[2]] }));
      for (let i = 0; i < 3; i++) {
        const a = rng.range(0, Math.PI * 2);
        const dr = new THREE.SphereGeometry(0.012, 6, 5);
        dr.scale(1, 1.7, 1);
        G.add(mesh(dr, toon(0xf0e6cc, {}), {
          pos: [c.p[0] + Math.cos(a) * 0.036, c.p[1] + 0.025 + c.h * rng.range(0.3, 0.8), c.p[2] + Math.sin(a) * 0.036],
          cast: false,
        }));
      }
      const fl = glowSprite(0xffa640, 0.06, [c.p[0], c.p[1] + 0.025 + c.h + 0.03, c.p[2]], 0.95);
      const gl = glowSprite(0xff8a30, 0.16, [c.p[0], c.p[1] + 0.025 + c.h + 0.03, c.p[2]], 0.4);
      G.add(fl); G.add(gl);
      flames.push({ fl, gl, ph: rng.range(0, 6) });
    }
    push((t) => {
      for (const f of flames) {
        const s = 1 + 0.16 * Math.sin(t * 9 + f.ph) + 0.07 * Math.sin(t * 23 + f.ph * 2);
        f.fl.scale.set(0.06 * s, 0.06 * (1 + 0.25 * Math.sin(t * 11 + f.ph)), 1);
        f.gl.scale.set(0.16 * s, 0.16 * s, 1);
        f.gl.material.opacity = 0.36 + 0.1 * Math.sin(t * 7 + f.ph);
      }
    });
  }

  /* ================= 9. 半开宝箱 + 发光矿石 ================= */
  {
    const g = group([2.75, 0, 2.45], 0.5);
    g.add(mesh(bevelBox(0.56, 0.3, 0.38, { bevel: 0.015 }), woodDark, { pos: [0, 0.15, 0] }));
    // 半圆拱盖：后缘铰链翻开
    const lidPivot = group([0, 0.3, -0.19], 0);
    const lid = new THREE.CylinderGeometry(0.19, 0.19, 0.56, 10, 1, false, 0, Math.PI);
    lid.rotateZ(Math.PI / 2);
    lidPivot.add(mesh(lid, woodDark, { pos: [0, 0, 0.19] }));
    const band = new THREE.TorusGeometry(0.192, 0.014, 5, 10, Math.PI);
    band.rotateY(Math.PI / 2);
    lidPivot.add(mesh(band, ironMat, { pos: [0.16, 0, 0.19] }));
    lidPivot.add(mesh(band.clone(), ironMat, { pos: [-0.16, 0, 0.19] }));
    lidPivot.rotation.x = -1.85;
    g.add(lidPivot);
    // 箱体铁箍 + 锁
    const vb = bevelBox(0.05, 0.31, 0.4, { bevel: 0.008 });
    g.add(mesh(vb, ironMat, { pos: [0.16, 0.15, 0] }));
    g.add(mesh(vb.clone(), ironMat, { pos: [-0.16, 0.15, 0] }));
    g.add(mesh(bevelBox(0.08, 0.1, 0.03, { bevel: 0.008 }), brassMat, { pos: [0, 0.26, 0.19] }));
    // 箱内发光矿石
    const crystalCols = [[0.3, 2.0, 1.5], [1.6, 0.9, 0.25], [1.1, 0.4, 1.9]];
    const crystals = [];
    for (let i = 0; i < 3; i++) {
      const cg = new THREE.OctahedronGeometry(0.055, 0);
      cg.scale(1, 1.5, 1);
      const mat = new THREE.MeshBasicMaterial({ color: new THREE.Color(...crystalCols[i]), toneMapped: false });
      const m = mesh(cg, mat, { pos: [-0.14 + i * 0.14, 0.3, rng.range(-0.05, 0.05)], rot: [rng.range(0, 0.5), rng.range(0, 3), rng.range(0, 0.5)], cast: false });
      g.add(m);
      crystals.push(m);
    }
    const glow = glowSprite(0x59ffd8, 0.5, [0, 0.36, 0], 0.55);
    g.add(glow);
    push((t) => {
      glow.scale.set(0.5 + 0.07 * Math.sin(t * 1.8), 0.5 + 0.07 * Math.sin(t * 1.8), 1);
      glow.material.opacity = 0.45 + 0.12 * Math.sin(t * 1.8 + 1);
      for (let i = 0; i < crystals.length; i++) crystals[i].rotation.y = t * 0.35 + i * 2.1;
    });
    G.add(g);
    G.add(contactShadow(2.75, 2.45, 0.8, 0.34));
  }

  /* ================= 10. 蘑菇丛 ×2 + 发光植物 ×2 ================= */
  {
    const clusters = [
      { c: [-4.75, 3.55], n: 6, caps: [0xc46a3a, 0x8a5aa0, 0xd8cfae] },
      { c: [5.15, 1.75], n: 5, caps: [0xc46a3a, 0xa8503a, 0xd8cfae] },
    ];
    for (const cl of clusters) {
      for (let i = 0; i < cl.n; i++) {
        const a = rng.range(0, Math.PI * 2);
        const r = rng.range(0, 0.3);
        const x = cl.c[0] + Math.cos(a) * r;
        const z = cl.c[1] + Math.sin(a) * r;
        const h = rng.range(0.05, 0.11);
        const cr = rng.range(0.03, 0.06);
        G.add(mesh(new THREE.CylinderGeometry(cr * 0.4, cr * 0.55, h, 6), toon(0xe4dcc4, {}), { pos: [x, h / 2, z] }));
        const capGeo = new THREE.SphereGeometry(cr, 9, 7, 0, Math.PI * 2, 0, Math.PI / 2);
        capGeo.scale(1, 0.72, 1);
        G.add(mesh(capGeo, toon(cl.caps[i % cl.caps.length], {}), { pos: [x, h, z] }));
      }
    }
    const plants = [ [-4.55, 3.25], [5.32, 2.05] ];
    const bulbs = [];
    for (const p of plants) {
      G.add(mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.22, 5), toon(0x2a4a42, {}), { pos: [p[0], 0.11, p[1]] }));
      const bg = new THREE.SphereGeometry(0.035, 8, 6);
      const bm = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.35, 2.0, 1.55), toneMapped: false });
      const bulb = mesh(bg, bm, { pos: [p[0], 0.24, p[1]], cast: false });
      G.add(bulb);
      G.add(glowSprite(new THREE.Color(0.35, 2.0, 1.55), 0.18, [p[0], 0.25, p[1]], 0.5));
      bulbs.push(bulb);
    }
    push((t) => {
      for (let i = 0; i < bulbs.length; i++) {
        const s = 1 + 0.14 * Math.sin(t * 2.2 + i * 2.4);
        bulbs[i].scale.set(s, s, s);
      }
    });
  }

  /* ================= 11. 地面散件：铁屑 / 煤渣灰 / 刨花 / 焦木 / 碎瓦 / 散落工具 ================= */
  {
    // 铁屑（合并单 mesh，绕铁砧环带，避开水桶/淬火槽）
    const fl = [];
    const box = new THREE.BoxGeometry(0.024, 0.006, 0.012);
    const avoid = [[3.7, 0.75, 0.42], [3.15, 1.15, 0.38], [2.75, 1.9, 0.62]];
    for (let i = 0; i < 46; i++) {
      const a = rng.range(0, Math.PI * 2);
      const r = rng.range(0.5, 1.35);
      const x = 2.3 + Math.cos(a) * r;
      const z = 0.5 + Math.sin(a) * r;
      if (avoid.some(([ax, az, ar]) => (x - ax) ** 2 + (z - az) ** 2 < ar * ar)) continue;
      const g = box.clone();
      g.rotateY(rng.range(0, Math.PI));
      g.translate(x, 0.012, z);
      fl.push(g);
    }
    if (fl.length) G.add(mesh(mergeGeometries(fl), toon(0x2a2a2e, {}), { cast: false }));
    // 煤渣灰斑
    const ash = [[3.3, -0.35, 0.3], [4.15, 0.1, 0.24], [2.62, -0.62, 0.2]];
    for (const [x, z, r] of ash) {
      const cg = new THREE.CircleGeometry(r, 12);
      cg.rotateX(-Math.PI / 2);
      G.add(mesh(cg, sootMat, { pos: [x, 0.012, z], cast: false, receive: false }));
    }
    // 刨花（工作台边 + 柴堆边，合并）
    const sh = [];
    const shav = new THREE.BoxGeometry(0.07, 0.008, 0.024);
    for (let i = 0; i < 14; i++) {
      const nearBench = i < 8;
      const x = nearBench ? rng.range(-3.5, -2.8) : rng.range(4.0, 4.6);
      const z = nearBench ? rng.range(2.5, 3.1) : rng.range(-2.2, -2.75);
      const g = shav.clone();
      g.rotateY(rng.range(0, Math.PI));
      g.rotateZ(rng.range(-0.3, 0.3));
      g.translate(x, 0.01, z);
      sh.push(g);
    }
    G.add(mesh(mergeGeometries(sh), woodLight, { cast: false }));
    // 焦木两段（西南空地，一端余烬）
    for (const [x, z, ry] of [[-2.5, 3.9, 0.6], [-2.15, 4.15, -0.4]]) {
      const lg = new THREE.CylinderGeometry(0.085, 0.095, 0.85, 8);
      lg.rotateZ(Math.PI / 2);
      G.add(mesh(lg, toon(0x241d18, {}), { pos: [x, 0.085, z], rot: [0, ry, 0] }));
      G.add(glowSprite(0xff6a20, 0.14, [x + Math.cos(ry) * 0.4, 0.09, z - Math.sin(ry) * 0.4], 0.4));
    }
    // 碎瓦（西檐落瓦）
    const tiles = [
      { p: [-4.72, 0.9], rot: [0.1, 0.5, 0.06] },
      { p: [-4.55, 1.4], rot: [-0.06, 1.2, 0.1] },
      { p: [-4.92, 0.45], rot: [0.14, 2.2, -0.08] },
    ];
    for (const tl of tiles) {
      G.add(mesh(bevelBox(0.3, 0.03, 0.22, { bevel: 0.008 }), tileMat, { pos: [tl.p[0], 0.02, tl.p[1]], rot: tl.rot }));
    }
    // 散落工具：平放钳 + 小锤（门廊下）
    const tg = group([-0.55, 0.02, 1.7], 1.2);
    for (const s of [-1, 1]) {
      tg.add(mesh(bevelBox(0.5, 0.02, 0.04, { bevel: 0.006 }), ironMat, { pos: [0, 0.01, s * 0.025], rot: [0, s * 0.12, 0] }));
    }
    tg.add(mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.05, 6).rotateX(Math.PI / 2), brassMat, { pos: [0.1, 0.02, 0], cast: false }));
    G.add(tg);
    const hm = group([0.3, 0.02, 2.0], -0.7);
    const hd = new THREE.CylinderGeometry(0.016, 0.018, 0.34, 6);
    hd.rotateZ(Math.PI / 2);
    hm.add(mesh(hd, woodWarm, { pos: [0, 0.018, 0] }));
    hm.add(mesh(bevelBox(0.13, 0.055, 0.055, { bevel: 0.008 }), ironMat, { pos: [0.16, 0.028, 0] }));
    G.add(hm);
    //  loose 马蹄铁一枚（炉前地面）
    const hs2 = new THREE.TorusGeometry(0.08, 0.02, 6, 12, Math.PI * 1.5);
    hs2.rotateZ(-Math.PI * 0.75);
    hs2.rotateX(-Math.PI / 2);
    G.add(mesh(hs2, ironMat, { pos: [4.4, 0.02, 0.3], rot: [0, 0.7, 0] }));
  }

  /* ================= 12. 裸露树根（基座边缘，沿岩层垂下） ================= */
  {
    const RX = 5.95, RZ = 5.05;
    // 超椭圆 p=3 参数化（与基座轮廓同族）
    const pt = (th, s, y) => {
      const c = Math.cos(th), sn = Math.sin(th);
      const p = 3;
      const d = Math.pow(Math.pow(Math.abs(c / RX), p) + Math.pow(Math.abs(sn / RZ), p), 1 / p);
      return [c / d * s, y, sn / d * s];
    };
    // 仅保留背面/侧后两组：正面组因岩面内凹会悬空成"杂棍"，破坏轮廓
    for (const th of [3.55, 4.95]) {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(...pt(th, 1.0, -0.12)),
        new THREE.Vector3(...pt(th + 0.1, 0.95, -0.4)),
        new THREE.Vector3(...pt(th + 0.22, 0.88, -0.75)),
      ]);
      G.add(mesh(new THREE.TubeGeometry(curve, 10, 0.045, 6), barkMat, { cast: false }));
      const br = new THREE.CatmullRomCurve3([
        new THREE.Vector3(...pt(th + 0.1, 0.95, -0.4)),
        new THREE.Vector3(...pt(th + 0.28, 0.9, -0.62)),
      ]);
      G.add(mesh(new THREE.TubeGeometry(br, 6, 0.026, 5), barkMat, { cast: false }));
    }
  }
}
