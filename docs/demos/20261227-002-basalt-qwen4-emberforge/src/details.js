// EMBERFORGE · 场景细节：武器架 / 工作台 / 门廊悬挂横幅×2 / 串灯×3
// 所有常量均对照 building.js / props.js 实测几何核对过（前视图正交投影下不得相交）。
// 灯串A 拴绑在两根门廊柱柱面（y=1.25，knob 嵌入柱脸 0.012）；B/C 串端点嵌入鸱吻与烟囱雨帽锥体。
import * as THREE from 'three';
import { toon, glowMat } from './materials.js';
import { makeRng, contactShadow, bevelBox } from './utils.js';
import { getTEX } from './textures.js';

export function buildDetails(app) {
  const { scene } = app;
  const tex = getTEX();
  const rand = makeRng(913577);
  const g = new THREE.Group();
  g.name = 'details';

  const ironMat = toon(0x4a4640, { map: tex.iron, grad: null });
  const woodDarkMat = toon(0x8a6a48, { map: tex.woodDark, grad: null });
  const woodWarmMat = toon(0x9a7448, { map: tex.woodWarm, grad: null });
  const steelMat = toon(0x9aa2ac, { map: tex.metal, grad: null });
  const ropeMat = toon(0x8a7450, { grad: null });

  /* ================= 武器架（西墙外，朝东偏南） ================= */
  {
    const rack = new THREE.Group();
    rack.position.set(-4.72, 0, 0.62);
    rack.rotation.y = 1.85;
    // 双立柱 + 顶梁 + 中横档
    const postGeo = new THREE.BoxGeometry(0.09, 1.42, 0.09);
    for (const px of [-0.62, 0.62]) {
      const p = new THREE.Mesh(postGeo, woodDarkMat);
      p.position.set(px, 0.71, 0);
      p.castShadow = true;
      rack.add(p);
    }
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.08, 0.08), woodDarkMat);
    beam.position.set(0, 1.34, 0);
    beam.castShadow = true;
    rack.add(beam);
    const rail = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.06, 0.06), woodDarkMat);
    rail.position.set(0, 0.55, 0);
    rail.castShadow = true;
    rack.add(rail);
    // 斜撑
    for (const sx of [-1, 1]) {
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.5, 0.05), woodDarkMat);
      brace.position.set(sx * 0.44, 1.12, 0);
      brace.rotation.z = sx * 0.72;
      rack.add(brace);
    }
    // 圆盾只保留东位蓝盾；西位 (-0.32) 让给 weapons.js 的龙鳞盾（正面朝本地 +z）
    const shieldGeo = new THREE.CylinderGeometry(0.22, 0.22, 0.045, 18);
    const bossGeo = new THREE.SphereGeometry(0.055, 10, 8);
    const shieldCols = [0x8f3a32, 0x4d74ae];
    [0.32].forEach((sx, i) => {
      const sh = new THREE.Mesh(shieldGeo, toon(shieldCols[1], { map: tex.metal, grad: null }));
      sh.rotation.x = Math.PI / 2;
      sh.position.set(sx, 0.92, 0.062);
      sh.castShadow = true;
      rack.add(sh);
      const boss = new THREE.Mesh(bossGeo, steelMat);
      boss.position.set(sx, 0.92, 0.115);
      rack.add(boss);
      const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.016, 6, 20), ironMat);
      rim.position.set(sx, 0.92, 0.062);
      rack.add(rim);
      // 盾面穹顶盖：让圆盾不再是平面圆盘
      const domeGeo = new THREE.SphereGeometry(0.215, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.5);
      domeGeo.rotateX(Math.PI / 2);
      const dome = new THREE.Mesh(domeGeo, toon(shieldCols[1], { map: tex.metal, grad: null }));
      dome.scale.set(1, 1, 0.35);
      dome.position.set(sx, 0.92, 0.084);
      dome.castShadow = true;
      rack.add(dome);
    });
    // 东柱外侧挂锤
    const hammer = new THREE.Group();
    const hHead = new THREE.Mesh(bevelBox(0.15, 0.075, 0.075, { bevel: 0.012 }), steelMat);
    hammer.add(hHead);
    const hHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.024, 0.30, 8), woodWarmMat);
    hHandle.position.y = -0.17;
    hammer.add(hHandle);
    hammer.position.set(0.78, 1.06, 0);
    hammer.rotation.z = -0.12;
    rack.add(hammer);
    // 梁吊油灯：武器架夜景补光（主展示区暖光 + 轻微火苗抖动）
    const lan = new THREE.Group();
    lan.position.set(0.45, 0, 0.18);
    const lanChain = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.10, 6), ironMat);
    lanChain.position.y = 1.25;
    lan.add(lanChain);
    const lanCapTop = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.05, 8), ironMat);
    lanCapTop.position.y = 1.185;
    lan.add(lanCapTop);
    const lanCore = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.075, 0.055), glowMat(0xffc46e, { opacity: 0.85 }));
    lanCore.position.y = 1.12;
    lan.add(lanCore);
    const lanCapBot = new THREE.Mesh(new THREE.ConeGeometry(0.045, 0.04, 8), ironMat);
    lanCapBot.rotation.x = Math.PI;
    lanCapBot.position.y = 1.065;
    lan.add(lanCapBot);
    const lanHalo = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), glowMat(0xff9a40, { map: tex.glow, opacity: 0.42, side: THREE.DoubleSide }));
    lanHalo.position.y = 1.12;
    lanHalo.renderOrder = 4;
    lan.add(lanHalo);
    const lanLight = new THREE.PointLight(0xffa257, 8.5, 5.2, 2);
    lanLight.position.y = 1.12;
    lan.add(lanLight);
    rack.add(lan);
    app.updaters.push((t) => {
      const fl = 0.86 + 0.10 * Math.sin(t * 8.7) * Math.sin(t * 5.3 + 1.7) + 0.04 * Math.sin(t * 13.1 + 0.6);
      lanLight.intensity = 8.5 * fl;
      lanHalo.material.opacity = 0.42 * fl;
      lanCore.material.opacity = 0.85 * fl;
    });
    g.add(rack);
    const cs = contactShadow(-4.72, 0.62, 1.5, 0.34);
    cs.scale.set(0.8, 1.05, 1);
    g.add(cs);
  }

  /* ================= 工作台（西缘，长轴南北） ================= */
  {
    const bench = new THREE.Group();
    bench.position.set(-4.78, 0, 2.28);
    // 四腿
    const legGeo = new THREE.BoxGeometry(0.09, 0.62, 0.09);
    for (const [lx, lz] of [[-0.38, -0.64], [0.38, -0.64], [-0.38, 0.64], [0.38, 0.64]]) {
      const leg = new THREE.Mesh(legGeo, woodDarkMat);
      leg.position.set(lx, 0.31, lz);
      leg.castShadow = true;
      bench.add(leg);
    }
    // 下层置物板
    const shelf = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.05, 1.30), woodDarkMat);
    shelf.position.set(0, 0.285, 0);
    shelf.castShadow = true;
    shelf.receiveShadow = true;
    bench.add(shelf);
    // 台面板 + 压边
    const slab = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.09, 1.56), woodWarmMat);
    slab.position.set(0, 0.665, 0);
    slab.castShadow = true;
    slab.receiveShadow = true;
    bench.add(slab);
    const top = new THREE.Mesh(new THREE.BoxGeometry(0.98, 0.10, 1.62), woodDarkMat);
    top.position.set(0, 0.745, 0);
    top.castShadow = true;
    top.receiveShadow = true;
    bench.add(top);
    // 台面物件（表面 y≈0.795）
    // 铁锤
    const bh = new THREE.Group();
    const bhHead = new THREE.Mesh(bevelBox(0.17, 0.075, 0.075, { bevel: 0.012 }), steelMat);
    bhHead.position.set(0.15, 0.0375, 0);
    bh.add(bhHead);
    const bhHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.023, 0.34, 8), woodWarmMat);
    bhHandle.rotation.z = Math.PI / 2;
    bhHandle.position.set(-0.03, 0.022, 0);
    bh.add(bhHandle);
    bh.position.set(0.02, 0.795, -0.42);
    bh.rotation.y = 0.32;
    bench.add(bh);
    // 钳子（两根交叉）
    const tongs = new THREE.Group();
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.018, 0.32), ironMat);
      arm.position.set(s * 0.016, 0.009, 0);
      arm.rotation.y = s * 0.16;
      tongs.add(arm);
    }
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.02, 8, 6), steelMat);
    rivet.position.y = 0.014;
    tongs.add(rivet);
    tongs.position.set(-0.24, 0.795, -0.34);
    tongs.rotation.y = -0.4;
    bench.add(tongs);
    // 钢坯
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.52, 8), steelMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.set(0.08, 0.813, 0.30);
    rod.rotation.y = -0.18;
    rod.castShadow = true;
    bench.add(rod);
    // 磨石
    const stone = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.05, 0.09), toon(0x77706a, { map: tex.stone, grad: null }));
    stone.position.set(-0.22, 0.82, 0.40);
    stone.rotation.y = 0.15;
    stone.castShadow = true;
    bench.add(stone);
    // 置物板物件：陶罐 / 杯 / 备用钢条
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.09, 0.17, 12), toon(0x9a6a4a, { map: tex.stoneWarm, grad: null }));
    pot.position.set(0.16, 0.395, 0.42);
    pot.castShadow = true;
    bench.add(pot);
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.038, 0.09, 10), toon(0x6e5a3a, { map: tex.woodWarm, grad: null }));
    cup.position.set(-0.14, 0.355, 0.55);
    cup.castShadow = true;
    bench.add(cup);
    const spare = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 6), steelMat);
    spare.rotation.z = Math.PI / 2;
    spare.position.set(-0.04, 0.326, -0.36);
    spare.rotation.y = 0.22;
    bench.add(spare);
    // 抽屉（+z 面：凸出面板 + 铸铁横把手 + 两端圆钮）
    const drawerF = new THREE.Mesh(bevelBox(0.34, 0.16, 0.03, { bevel: 0.008 }), woodWarmMat);
    drawerF.position.set(0, 0.585, 0.815);
    drawerF.castShadow = true;
    bench.add(drawerF);
    const barH = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.16, 6), ironMat);
    barH.rotation.z = Math.PI / 2;
    barH.position.set(0, 0.585, 0.85);
    bench.add(barH);
    for (const s of [-1, 1]) {
      const knob = new THREE.Mesh(new THREE.SphereGeometry(0.016, 6, 5), ironMat);
      knob.position.set(s * 0.08, 0.585, 0.835);
      bench.add(knob);
    }
    // 台钳（台面 +x 前角：底座/固定颚/活动颚/丝杆/横手柄）
    const vise = new THREE.Group();
    vise.position.set(0.30, 0.795, 0.58);
    const vBase = new THREE.Mesh(bevelBox(0.17, 0.03, 0.14, { bevel: 0.006 }), ironMat);
    vBase.position.set(0, 0.015, 0.03);
    vise.add(vBase);
    const jawF = new THREE.Mesh(bevelBox(0.15, 0.09, 0.045, { bevel: 0.008 }), steelMat);
    jawF.position.set(0, 0.06, -0.02);
    vise.add(jawF);
    const jawM = new THREE.Mesh(bevelBox(0.15, 0.09, 0.04, { bevel: 0.008 }), steelMat);
    jawM.position.set(0, 0.06, 0.075);
    vise.add(jawM);
    const screw = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, 0.16, 8), ironMat);
    screw.rotation.x = Math.PI / 2;
    screw.position.set(0, 0.06, 0.05);
    vise.add(screw);
    const vHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, 0.15, 6), ironMat);
    vHandle.rotation.z = Math.PI / 2;
    vHandle.position.set(0, 0.06, 0.13);
    vise.add(vHandle);
    for (const s of [-1, 1]) {
      const vb = new THREE.Mesh(new THREE.SphereGeometry(0.012, 6, 5), ironMat);
      vb.position.set(s * 0.075, 0.06, 0.13);
      vise.add(vb);
    }
    bench.add(vise);
    // 侧边挂钩 ×2 + 悬挂油壶（+x 边沿）
    const hookGeo = new THREE.TorusGeometry(0.03, 0.008, 5, 10, Math.PI);
    for (const hz of [-0.15, 0.25]) {
      const hook = new THREE.Mesh(hookGeo, ironMat);
      hook.position.set(0.50, 0.66, hz);
      hook.rotation.y = Math.PI / 2;
      bench.add(hook);
    }
    const oilMat = toon(0xa8843c, { grad: null });
    const oil = new THREE.Group();
    const oilBody = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.10, 10), oilMat);
    oilBody.position.y = -0.09;
    oil.add(oilBody);
    const spout = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.09, 6), oilMat);
    spout.position.set(0.03, -0.03, 0);
    spout.rotation.z = -0.7;
    oil.add(spout);
    oil.position.set(0.50, 0.66, -0.15);
    bench.add(oil);
    // 散落铆钉与金属碎屑（台面）
    const rivetGeo = new THREE.SphereGeometry(0.008, 6, 5);
    for (const [rx, rz] of [[-0.05, 0.12], [0.18, -0.10], [-0.30, 0.22], [0.32, 0.18], [0.05, -0.55], [-0.12, -0.62]]) {
      const rv = new THREE.Mesh(rivetGeo, steelMat);
      rv.position.set(rx, 0.80, rz);
      bench.add(rv);
    }
    const shaveGeo = new THREE.BoxGeometry(0.07, 0.006, 0.018);
    for (const [sx2, sz2, sr] of [[-0.02, 0.45, 0.7], [0.22, 0.42, -0.4], [0.34, -0.25, 1.2]]) {
      const sh = new THREE.Mesh(shaveGeo, steelMat);
      sh.position.set(sx2, 0.80, sz2);
      sh.rotation.y = sr;
      sh.rotation.z = 0.25;
      bench.add(sh);
    }
    g.add(bench);
    const cs = contactShadow(-4.78, 2.28, 1.9, 0.4);
    cs.scale.set(0.56, 0.92, 1);
    g.add(cs);
  }

  /* ================= 门廊悬挂横幅 ×2（挂在梁前，布面随风摆动） ================= */
  const bannerMat = toon(0xffffff, { map: tex.banner, alphaTest: 0.4, side: THREE.DoubleSide, grad: null });
  function banner(x, phase) {
    const pivot = new THREE.Group();
    pivot.position.set(x, 2.28, 2.852);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.44, 6), ironMat);
    rod.rotation.z = Math.PI / 2;
    pivot.add(rod);
    const knobGeo = new THREE.SphereGeometry(0.03, 8, 6);
    for (const kx of [-0.22, 0.22]) {
      const knob = new THREE.Mesh(knobGeo, ironMat);
      knob.position.set(kx, 0, 0);
      pivot.add(knob);
    }
    const clothGeo = new THREE.PlaneGeometry(0.36, 0.95, 4, 8);
    const base = clothGeo.attributes.position.array.slice();
    const cloth = new THREE.Mesh(clothGeo, bannerMat);
    cloth.position.y = -0.50;
    cloth.castShadow = true;
    pivot.add(cloth);
    g.add(pivot);
    app.updaters.push((t) => {
      pivot.rotation.x = 0.035 * Math.sin(t * 1.05 + phase) + 0.012 * Math.sin(t * 2.3 + phase * 1.7);
      pivot.rotation.z = 0.018 * Math.sin(t * 0.85 + phase * 0.6);
      // 布面轻微波浪（顶点级，振幅 0.025，下摆更大）
      const pos = clothGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1];
        const v = (0.475 - by) / 0.95; // 0=顶 1=底
        pos.array[i * 3 + 2] = 0.025 * v * v * Math.sin(t * 1.4 + phase + v * 1.6) + 0.008 * v * Math.sin(t * 2.7 + bx * 9 + phase);
      }
      pos.needsUpdate = true;
      clothGeo.computeVertexNormals();
    });
  }
  banner(-3.45, 0.7);
  banner(-0.22, 2.9);

  /* ================= 串灯 ×3（门廊前一串 + 东西两串跨屋脊） ================= */
  const bulbGeo = new THREE.SphereGeometry(0.028, 10, 8);
  const capGeo = new THREE.CylinderGeometry(0.014, 0.017, 0.026, 8);
  const haloGeo = new THREE.PlaneGeometry(0.17, 0.17);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  bulbMat.color.setRGB(2.3, 1.55, 0.72); // HDR 暖白 → 越过 bloom 阈值 0.85
  const capMat = toon(0x3a3630, { grad: null });
  const haloMat = glowMat(0xffc46e, { map: tex.glow, opacity: 0.5, side: THREE.DoubleSide });

  function lightString(p0, p1, sag, count, phase) {
    const mid = new THREE.Vector3().addVectors(p0, p1).multiplyScalar(0.5);
    mid.y -= sag * 2; // 二次贝塞尔中点 = (p0+2c+p1)/4 → 中点下垂恰为 sag
    const curve = new THREE.QuadraticBezierCurve3(p0, mid, p1);
    const wire = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 28, 0.007, 5),
      toon(0x2a2620, { grad: null }),
    );
    g.add(wire);
    const bulbs = [];
    for (let i = 0; i < count; i++) {
      const u = count === 1 ? 0.5 : 0.08 + (0.84 * i) / (count - 1);
      const pt = curve.getPoint(u);
      const bg = new THREE.Group();
      bg.position.copy(pt);
      const cap = new THREE.Mesh(capGeo, capMat);
      cap.position.y = -0.016;
      bg.add(cap);
      const bulb = new THREE.Mesh(bulbGeo, bulbMat);
      bulb.position.y = -0.052;
      bg.add(bulb);
      const halo = new THREE.Mesh(haloGeo, haloMat);
      halo.position.y = -0.052;
      halo.renderOrder = 4;
      bg.add(halo);
      g.add(bg);
      bulbs.push({ group: bg, phase: phase + i * 1.37 + rand.f() * 0.6 });
    }
    // 端点小球（拴绑头）
    const knobGeo2 = new THREE.SphereGeometry(0.032, 8, 6);
    for (const ep of [p0, p1]) {
      const knob = new THREE.Mesh(knobGeo2, capMat);
      knob.position.copy(ep);
      g.add(knob);
    }
    app.updaters.push((t) => {
      for (const b of bulbs) {
        b.group.rotation.z = 0.06 * Math.sin(t * 1.3 + b.phase);
        b.group.rotation.x = 0.045 * Math.sin(t * 1.7 + b.phase * 1.3);
      }
    });
  }

  // A · 门廊柱间低挂（两端 knob 嵌入柱1/柱3 柱脸，避开横幅、招牌、灯笼与斜椽）
  lightString(
    new THREE.Vector3(-3.85, 1.25, 2.84),
    new THREE.Vector3(-0.55, 1.25, 2.84),
    0.10, 5, 0.0,
  );
  // B · 西串：烟囱雨帽 → 西鸱吻
  lightString(
    new THREE.Vector3(-3.30, 6.24, -1.70),
    new THREE.Vector3(-4.46, 5.32, -1.70),
    0.10, 7, 2.1,
  );
  // C · 东串：烟囱雨帽 → 东鸱吻（长跨屋脊）
  lightString(
    new THREE.Vector3(-3.30, 6.24, -1.70),
    new THREE.Vector3(1.26, 5.32, -1.70),
    0.18, 11, 4.2,
  );

  scene.add(g);
  return { group: g };
}
