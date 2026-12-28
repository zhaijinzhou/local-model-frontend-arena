/* ============================================================
 * armor.js — 蒸汽朋克装甲板系统（程序化生成，无外部模型）
 *  1. 背部装甲带 ×5（沿脊线顶面，骑缝分段）
 *  2. 侧舷板 ×4（左右各两档高度，超椭圆贴体）
 *  3. 颈部加强环 ×1（头体交界处的箍环）
 *  4. 腹部装甲 3×3（骑在腹褶补丁之上，径向乘子同步褶脊）
 *  5. 尾部甲板 ×2（尾柄背侧，随接缝凹槽起伏）
 *  6. 侧舷饰条 ×4（钢青色冷调Palette，与黄铜主装甲区分）
 *  7. 齿轮舱盖（背部 u=0.57：基座盘+齿轮副+能量管+双摆门）
 * 所有部件经 Skin.bindNodeSurface 绑定脊柱，随游动弯曲变形。
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const G = WM.G;
  const Spine = WM.Spine;
  const Skin = WM.Skin; /* 与 body/head/fins 等模块一致：显式取出蒙皮工具 */
  const PI = Math.PI;

  /* ---------- 与 body.js 保持一致的船壳常量 ---------- */
  /* 横向接缝（u 值）：装甲板跨缝时随凹槽下沉，避免悬空/穿模 */
  const SEAMS = [0.04, 0.15, 0.27, 0.39, 0.51, 0.63, 0.74, 0.85, 0.93];
  function seamMask(u) {
    let d = 1;
    for (let i = 0; i < SEAMS.length; i++) {
      const dd = Math.abs(u - SEAMS[i]);
      if (dd < d) d = dd;
    }
    return U.smoothstep(0.02, 0.0, d); // 1=接缝中心
  }

  /* 腹褶径向乘子（与 body.js 腹褶补丁同一公式）：
   * 域 u∈[0.50,0.985]、θ∈[1.06π,1.94π]，其余区域为 1。
   * 腹部装甲板以此 +0.028 为径向乘子，保证板底始终高于褶峰。 */
  function pleatRs(u, theta) {
    if (u < 0.50 || u > 0.985 || theta < PI * 1.06 || theta > PI * 1.94) return 1;
    const tu = (u - 0.50) / 0.485;
    const taper = U.smoothstep(0, 0.18, tu) * U.smoothstep(1, 0.82, tu);
    const ridge = Math.pow(Math.abs(Math.sin(theta * 4.6)), 0.75);
    return 1.015 + 0.055 * taper * ridge - 0.02 * seamMask(u);
  }

  const Armor = {};

  /* 模块级暂存：构建期复用，避免每块板重复分配 */
  const scratch = {
    p: new B.Vector3(), t: new B.Vector3(),
    up: new B.Vector3(), side: new B.Vector3(), n: new B.Vector3(),
  };
  /* 模块级动画状态：齿轮舱盖的活动件引用（build 时填充） */
  const anim = { gearA: null, gearB: null, doorL: null, doorR: null };

  const N_TOP = 4.6, N_BOT = 4.2; // 超椭圆指数（与 body.js 船壳一致）

  /* ---------- 通用曲面装甲板 ----------
   * cfg: { u0,u1, th0,th1,        // 脊柱参数域（u 纵向 / theta 周向）
   *        nu,nv,                 // 网格分辨率
   *        thick, lift,           // 板厚（预留参数，当前单板面不挤出）/ 边缘抬起量
   *        rivetRows, rivetScale, // 铆钉行数 / 尺寸抖动
   *        radialScale(u,theta),  // 可选：径向乘子（腹褶/接缝补偿），默认 1
   *        cool,                  // 可选：true=钢青冷调，false=黄铜（默认）
   *        rivetLift }            // 可选：铆钉相对板面的额外抬升
   * 返回绑定脊柱的 Mesh。 */
  function makePlate(node, scene, M, rivetProto, cfg) {
    const nu = cfg.nu || 16, nv = cfg.nv || 10;
    const thick = cfg.thick || 0.045, lift = cfg.lift || 0.03;
    const rsFn = cfg.radialScale || null;
    const rand = U.rng(cfg.noiseSeed || 7);
    const pos = new Float32Array(nu * nv * 3);
    const nor = new Float32Array(nu * nv * 3);
    const col = new Float32Array(nu * nv * 4);
    const us = new Float32Array(nu * nv);
    const sxs = new Float32Array(nu * nv);
    const sys = new Float32Array(nu * nv);
    const idx = [];
    let k = 0;
    for (let i = 0; i < nu; i++) {
      const tu = i / (nu - 1);
      const u = U.lerp(cfg.u0, cfg.u1, tu);
      const f = Spine.frame(u, scratch);
      const pr = Spine.profile(u);
      for (let j = 0; j < nv; j++, k++) {
        const tv = j / (nv - 1);
        const theta = U.lerp(cfg.th0, cfg.th1, tv);
        const rs = rsFn ? rsFn(u, theta) : 1;
        const [px, py] = U.superXY(theta, pr.rx * rs, pr.ry * rs, N_TOP, N_BOT);
        // 法向差分点：rs 随 theta 变化（腹褶脊线），差分须同乘各自 rs
        const rs1 = rsFn ? rsFn(u, theta - 0.012) : 1;
        const rs2 = rsFn ? rsFn(u, theta + 0.012) : 1;
        const [px1, py1] = U.superXY(theta - 0.012, pr.rx * rs1, pr.ry * rs1, N_TOP, N_BOT);
        const [px2, py2] = U.superXY(theta + 0.012, pr.rx * rs2, pr.ry * rs2, N_TOP, N_BOT);
        let dx = px2 - px1, dy = py2 - py1;
        const dl = Math.hypot(dx, dy) || 1;
        const nx = dy / dl, ny = -dx / dl; // 外法向（背离轴心）
        // 边缘抬起 + 细噪声
        const uTaper = U.smoothstep(0, 0.12, tu) * U.smoothstep(1, 0.88, tu);
        const vTaper = U.smoothstep(0, 0.22, tv) * U.smoothstep(1, 0.78, tv);
        const shape = uTaper * vTaper;
        const off = lift * (0.35 + 0.65 * shape) + (rand() - 0.5) * 0.008;
        const sx = px + nx * off, sy = py + pr.cy + ny * off;
        pos[k * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
        pos[k * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
        pos[k * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
        nor[k * 3] = f.side.x * nx + f.up.x * ny;
        nor[k * 3 + 1] = f.side.y * nx + f.up.y * ny;
        nor[k * 3 + 2] = f.side.z * nx + f.up.z * ny;
        us[k] = u; sxs[k] = sx; sys[k] = sy;
        // 顶点色：基础金属色 + 铜绿斑 + 边缘磨暗
        const patina = U.smoothstep(0.55, 0.85, rand());
        const dark = 1 - shape;
        let r0, g0, b0;
        if (cfg.cool) {
          // 钢青冷调（饰条）：偏蓝灰，铜绿斑偏青
          r0 = 0.30 + patina * 0.14 - dark * 0.10;
          g0 = 0.36 + patina * 0.15 - dark * 0.09;
          b0 = 0.46 + patina * 0.13 - dark * 0.08;
        } else {
          r0 = 0.62 + patina * 0.34 - dark * 0.18;
          g0 = 0.47 + patina * 0.26 - dark * 0.16;
          b0 = 0.20 + patina * 0.30 - dark * 0.14;
        }
        if (patina > 0.86) { r0 = 0.36; g0 = 0.62; b0 = 0.55; } // 铜绿斑
        col[k * 4] = r0; col[k * 4 + 1] = g0; col[k * 4 + 2] = b0; col[k * 4 + 3] = 1;
      }
    }
    for (let i = 0; i < nu - 1; i++) {
      for (let j = 0; j < nv - 1; j++) {
        const a = i * nv + j, b = a + 1, c = a + nv, d = c + 1;
        idx.push(a, c, b, b, c, d);
      }
    }
    const mesh = new B.Mesh(cfg.name || "armorPlate", scene);
    const vd = new B.VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = nor; vd.colors = col;
    vd.applyToMesh(mesh);
    mesh.material = M.plate;
    mesh.alwaysSelectAsActiveMesh = true;
    Skin.bindMesh(mesh, pos, idx, nor, us, sxs, sys);

    /* 板缘铆钉：rOut 按腹褶/接缝径向乘子补偿，保证钉座始终落在板面上 */
    const rows = cfg.rivetRows || 0;
    if (rows > 0) {
      // 钉座高度：铆钉所在处（tu=0.12/0.5/0.88, tv=0.10）板面抬升 ≈ lift*0.63
      // （0.35+0.65*shape，shape=uTaper*vTaper≈0.43）。取 0.62 使钉底与板面齐平
      // 或微嵌入，避免旧值 0.75 导致钉底悬空 ~0.12*lift（最大 ~0.013）。
      const rivLift = cfg.rivetLift || lift * 0.62;
      const rScale = cfg.rivetScale || 0.9;
      for (let i = 0; i < rows; i++) {
        const tu = rows === 1 ? 0.5 : 0.12 + 0.76 * (i / (rows - 1));
        const uR = U.lerp(cfg.u0, cfg.u1, tu);
        for (let s = 0; s < 2; s++) {
          const thR = s === 0
            ? cfg.th0 + 0.10 * (cfg.th1 - cfg.th0)
            : cfg.th1 - 0.10 * (cfg.th1 - cfg.th0);
          const dome = rivetProto.clone(cfg.name + "riv" + i + s);
          dome.parent = node;
          dome.rotation.x = PI / 2; // lathe 轴 Y -> 表面法向 Z
          const sc = rScale * (0.8 + ((i * 7 + s * 3) % 5) * 0.06);
          dome.scaling.setAll(sc);
          const prR = Spine.profile(uR);
          const rsR = rsFn ? rsFn(uR, thR) : 1;
          const [qx, qy] = U.superXY(thR, prR.rx, prR.ry, N_TOP, N_BOT);
          const rho = Math.hypot(qx, qy - prR.cy); // 该角度处到轴心的距离
          const rOut = (rsR - 1) * rho + rivLift;
          Skin.bindNodeSurface(dome, uR, thR, rOut, true);
        }
      }
    }
    return mesh;
  }

  /* ---------- 齿轮舱盖（背部 u=0.57，骑在背部装甲带 #2 之上） ----------
   * 结构：黄铜基座盘 + 法兰环 + 铆钉圈 + 12/10 齿齿轮副（共面啮合）
   *       + 双能量管 + 侧铰链双摆门（绕各自 Y 轴反向摆动）。
   * 返回活动件引用存入 anim，由 update() 驱动。 */
  function buildHatch(scene, M, rivetProto, node) {
    const V = (x, y, z) => new B.Vector3(x, y, z);

    // 基座盘：直径 0.62、厚 0.05，轴向 Y->Z，坐落在船壳 +0.10 处
    const disc = B.MeshBuilder.CreateCylinder("hatchDisc",
      { diameter: 0.62, height: 0.05, tessellation: 36 }, scene);
    disc.rotation.x = PI / 2;
    disc.position.z = 0.025;
    disc.material = M.brassDark;
    disc.parent = node;

    // 法兰环：套在盘缘外侧，焊缝式相交（非平行面，无 z-fighting）
    const rim = G.makeRing("hatchRim", scene, 0.30, 0.34, 0.04, M.brass, 32);
    rim.rotation.x = PI / 2;
    rim.position.z = 0.045;
    rim.parent = node;

    // 铆钉圈 ×10：半径 0.28，落在盘面上（齿轮外缘最大reach 0.254，无干涉）
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * PI * 2;
      const dome = rivetProto.clone("hatchRivet" + i);
      dome.parent = node;
      dome.position.set(0.28 * Math.cos(a), 0.28 * Math.sin(a), 0.05);
      dome.rotation.x = PI / 2;
      dome.scaling.setAll(0.4);
      dome.material = M.brass;
    }

    // 齿轮副：齿顶圆 0.16/0.10，中心距 0.2375 ≈ 节圆和（0.145+0.091）
    // 共面：厚度均 0.045，中心 z=0.0725（底面贴盘面 z=0.05）
    // 初始相位：沿中心连线（方位角 atan2(-0.12,0.205)≈-0.529 rad）A 齿顶正对
    // B 齿谷；转速比 0.9:1.08=12:10 保证齿-谷交替永不漂移。梯形齿廓齿顶与
    // B 齿侧有 ~0.004 的微量接触，此尺度下渲染正常。
    const gearA = G.makeGear("hatchGearA", scene, {
      radius: 0.16, teeth: 12, toothDepth: 0.029, thickness: 0.045,
      holeR: 0.026, spokes: 4, material: M.brass,
    });
    gearA.parent = node;
    gearA.position.set(-0.08, 0.03, 0.0725);
    gearA.rotation.z = -0.0055; // 齿 i=-1 对准中心连线（齿距 2π/12≈0.5236）
    const gearB = G.makeGear("hatchGearB", scene, {
      radius: 0.10, teeth: 10, toothDepth: 0.018, thickness: 0.045,
      holeR: 0.017, spokes: 3, material: M.copper,
    });
    gearB.parent = node;
    gearB.position.set(0.125, -0.09, 0.0725);
    gearB.rotation.z = 0.4134;  // 齿谷对准中心连线（谷距 2π/10≈0.6283）

    // 能量管 ×2：两端嵌入齿轮轮毂凸台，中部拱起（最高点 0.167 < 门底 0.1825）
    const tube1 = B.MeshBuilder.CreateTube("hatchTube1", {
      path: [V(-0.08, 0.03, 0.09), V(0.025, -0.035, 0.145), V(0.125, -0.09, 0.09)],
      radius: 0.022, tessellation: 8, cap: B.Mesh.CAP_ALL,
    }, scene);
    tube1.material = M.energyCopper;
    tube1.parent = node;
    const tube2 = B.MeshBuilder.CreateTube("hatchTube2", {
      path: [V(-0.08, 0.03, 0.09), V(0.015, -0.02, 0.122), V(0.125, -0.09, 0.09)],
      radius: 0.022, tessellation: 8, cap: B.Mesh.CAP_ALL,
    }, scene);
    tube2.material = M.energyCopper;
    tube2.parent = node;

    // 双摆门：铰链轴沿脊柱方向（节点 Y 轴），左右反号摆动，同步开合
    // 门厚 0.035、中心 z=0.20（底 0.1825），闭合时覆盖齿轮组
    const mkDoor = (side) => {
      const piv = new B.TransformNode(side < 0 ? "hatchPivL" : "hatchPivR", scene);
      piv.parent = node;
      piv.position.set(0.31 * side, 0, 0.20);
      // 铰链筒：轴线沿 Y，略长于门高
      const hinge = B.MeshBuilder.CreateCylinder(piv.name + "Hinge",
        { diameter: 0.04, height: 0.56, tessellation: 10 }, scene);
      hinge.parent = node;
      hinge.position.copyFrom(piv.position);
      hinge.material = M.steel;
      const door = B.MeshBuilder.CreateBox(piv.name + "Door",
        { width: 0.30, height: 0.52, depth: 0.035 }, scene);
      door.parent = piv;
      door.position.set(-0.15 * side, 0, 0); // 内缘朝向中缝
      door.material = M.brass;
      const knob = B.MeshBuilder.CreateSphere(piv.name + "Knob",
        { diameter: 0.05, segments: 8 }, scene);
      knob.parent = door;
      knob.position.set(0.11 * side, 0, 0.03);
      knob.material = M.gold;
      return piv;
    };
    const pivL = mkDoor(-1);
    const pivR = mkDoor(1);
    anim.gearA = gearA;
    anim.gearB = gearB;
    anim.doorL = pivL;
    anim.doorR = pivR;
  }

  Armor.build = function (scene, M) {
    const plates = [];
    const rivetProto = G.makeRivetDome("rivetProto", scene, 0.05, M.brass);
    rivetProto.isVisible = false;

    /* 1. 背部装甲带 ×5：脊线顶面（theta=pi/2），宽度按 sin(i*1.7) 变化 */
    const dorsalDefs = [[0.02, 0.24], [0.20, 0.44], [0.40, 0.64], [0.60, 0.83], [0.79, 0.96]];
    for (let i = 0; i < dorsalDefs.length; i++) {
      const [u0, u1] = dorsalDefs[i];
      const w = 0.16 + 0.05 * Math.sin(i * 1.7);
      const uC = (u0 + u1) / 2;
      const node = new B.TransformNode("dorsalNode" + i, scene);
      Skin.bindNodeSurface(node, uC, PI / 2, 0, true);
      plates.push(makePlate(node, scene, M, rivetProto, {
        name: "dorsal" + i, u0, u1, th0: PI / 2 - w / 2, th1: PI / 2 + w / 2,
        nu: 18, nv: 10, thick: 0.05, lift: 0.055 + 0.02 * Math.sin(i * 4.6),
        rivetRows: 2, rivetScale: 0.85, noiseSeed: 11 + i * 3,
      }));
    }

    /* 2. 侧舷板 ×4：左右各两档（thC=±0.16 高档 / ±0.30 低档） */
    const flankDefs = [
      { thC: 0.16, u0: 0.30, u1: 0.62, w: 0.26, lift: 0.035 },
      { thC: -0.16, u0: 0.30, u1: 0.62, w: 0.26, lift: 0.035 },
      { thC: 0.30, u0: 0.66, u1: 0.90, w: 0.20, lift: 0.03 },
      { thC: -0.30, u0: 0.66, u1: 0.90, w: 0.20, lift: 0.03 },
    ];
    for (let i = 0; i < flankDefs.length; i++) {
      const d = flankDefs[i];
      const thC = d.thC >= 0 ? d.thC * PI : (2 + d.thC) * PI; // 负值存为 2pi-val
      const uC = (d.u0 + d.u1) / 2;
      const node = new B.TransformNode("flankNode" + i, scene);
      Skin.bindNodeSurface(node, uC, thC, 0, true);
      plates.push(makePlate(node, scene, M, rivetProto, {
        name: "flank" + i, u0: d.u0, u1: d.u1,
        th0: thC - d.w * PI / 2, th1: thC + d.w * PI / 2,
        nu: 20, nv: 10, thick: 0.045, lift: d.lift,
        rivetRows: 3, rivetScale: 0.8, noiseSeed: 31 + i * 5,
      }));
    }

    /* 3. 颈部加强环：头体交界 u=0.995 的整周箍环 */
    const neckNode = new B.TransformNode("neckNode", scene);
    Skin.bindNodeSurface(neckNode, 0.995, 0, 0, true);
    plates.push(makePlate(neckNode, scene, M, rivetProto, {
      name: "neckRing", u0: 0.975, u1: 1.015, th0: 0, th1: PI * 2,
      nu: 48, nv: 12, thick: 0.06, lift: 0.02,
      rivetRows: 2, rivetScale: 0.7, noiseSeed: 77,
    }));

    /* 4. 腹部装甲 3×3：u 向三档（跨接缝 0.63/0.74/0.85 分段），
     *    theta 向三列（避开腹褶域外的喉部）；径向乘子 = 腹褶乘子 + 0.028，
     *    板底始终高于褶峰（褶峰最高 +0.055*r，板底余量 +0.028*r-厚/2）。 */
    const bellyRows = [[0.635, 0.735], [0.745, 0.845], [0.855, 0.935]];
    const bellyCols = [[1.10, 1.36], [1.385, 1.615], [1.64, 1.90]];
    let bi = 0;
    for (let r = 0; r < bellyRows.length; r++) {
      for (let c = 0; c < bellyCols.length; c++) {
        const [u0, u1] = bellyRows[r];
        const th0 = bellyCols[c][0] * PI, th1 = bellyCols[c][1] * PI;
        const uC = (u0 + u1) / 2, thC = (th0 + th1) / 2;
        const node = new B.TransformNode("bellyNode" + bi, scene);
        Skin.bindNodeSurface(node, uC, thC, 0, true);
        plates.push(makePlate(node, scene, M, rivetProto, {
          name: "belly" + bi, u0, u1, th0, th1,
          nu: 14, nv: 8, thick: 0.045, lift: 0.03,
          rivetRows: 2, rivetScale: 0.75, noiseSeed: 51 + bi * 4,
          radialScale: (u, th) => pleatRs(u, th) + 0.028,
          rivetLift: 0.02,
        }));
        bi++;
      }
    }

    /* 5. 尾部甲板 ×2：尾柄背侧（theta 1.36~1.64pi，避开 1.30/1.70pi 铜管），
     *    径向乘子随接缝凹槽下沉（缝 0.15 恰在两板分界），避免跨缝悬空。 */
    const tailDefs = [[0.05, 0.145], [0.155, 0.265]];
    for (let i = 0; i < tailDefs.length; i++) {
      const [u0, u1] = tailDefs[i];
      const uC = (u0 + u1) / 2, thC = 1.5 * PI;
      const node = new B.TransformNode("tailNode" + i, scene);
      Skin.bindNodeSurface(node, uC, thC, 0, true);
      plates.push(makePlate(node, scene, M, rivetProto, {
        name: "tail" + i, u0, u1, th0: 1.36 * PI, th1: 1.64 * PI,
        nu: 12, nv: 8, thick: 0.04, lift: 0.03,
        rivetRows: 2, rivetScale: 0.7, noiseSeed: 61 + i * 6,
        radialScale: (u) => 1.045 - 0.045 * seamMask(u),
        rivetLift: 0.02,
      }));
    }

    /* 6. 侧舷饰条 ×4：钢青冷调，右 [0.32,0.38]pi / 左 [0.62,0.68]pi 镜像；
     *    u 向两段避开肩部舱盖（u≈0.46）与侧管线（theta 0.20/0.80pi）。 */
    const stripeDefs = [
      { th0: 0.32 * PI, th1: 0.38 * PI, u0: 0.30, u1: 0.40 },
      { th0: 0.32 * PI, th1: 0.38 * PI, u0: 0.52, u1: 0.64 },
      { th0: 0.62 * PI, th1: 0.68 * PI, u0: 0.30, u1: 0.40 },
      { th0: 0.62 * PI, th1: 0.68 * PI, u0: 0.52, u1: 0.64 },
    ];
    for (let i = 0; i < stripeDefs.length; i++) {
      const d = stripeDefs[i];
      const uC = (d.u0 + d.u1) / 2, thC = (d.th0 + d.th1) / 2;
      const node = new B.TransformNode("stripeNode" + i, scene);
      Skin.bindNodeSurface(node, uC, thC, 0, true);
      plates.push(makePlate(node, scene, M, rivetProto, {
        name: "stripe" + i, u0: d.u0, u1: d.u1, th0: d.th0, th1: d.th1,
        nu: 12, nv: 6, thick: 0.04, lift: 0.03,
        rivetRows: 2, rivetScale: 0.65, noiseSeed: 71 + i * 8,
        cool: true,
        radialScale: (u) => 1.042 - 0.042 * seamMask(u),
        rivetLift: 0.02,
      }));
    }

    /* 7. 齿轮舱盖：u=0.57 背部（ dorsal 带 #2 [0.40,0.64] 之上），
     *    距最近栏杆柱 u=0.62 约 0.95 世界单位、距核心舱 u=0.52 约 1.2，无干涉。 */
    const hatchNode = new B.TransformNode("hatchNode", scene);
    Skin.bindNodeSurface(hatchNode, 0.57, PI / 2, 0.10, true);
    buildHatch(scene, M, rivetProto, hatchNode);

    return {
      plates,
      rivetProto,
      /* 每帧驱动：齿轮副反向啮合（12:10 齿数比），双摆门同步缓开合。
       * 门绕各自铰链 Y 轴反号摆动（Babylon 左手系：左门 -a / 右门 +a 均向上掀）。 */
      update(t, dt) {
        if (!anim.gearA) return;
        anim.gearA.rotation.z += 0.9 * dt;
        anim.gearB.rotation.z -= 1.08 * dt; // 0.9 * 12/10，反向啮合
        const a = 0.55 * (0.5 + 0.5 * Math.sin(t * 0.6)); // 0 ~ 0.55 rad 缓摆
        anim.doorL.rotation.y = -a;
        anim.doorR.rotation.y = a;
      },
    };
  };

  WM.Armor = Armor;
})(window);
