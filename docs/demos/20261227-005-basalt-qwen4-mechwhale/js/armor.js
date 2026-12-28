/* ============================================================
 * 机械鲸 Machaena Cetus — armor.js
 * 装甲板系统：背脊/侧腹矩形板 + 腹部叠瓦 + 头部护板，
 * 每板带斜切边墙、铆钉环、顶点色磨损；4 块铰链舱盖在深水（depth < -20）开启，
 * 下方露出 engine bay 内舱（内壳 / 能量导管 / 对转齿轮组 / 指示灯）。
 * 所有板与铆钉注册进 Deform 每帧形变系统：
 * 顶点以 (t, θ, rOff) 参数保存，每帧经 MW.Body.worldPoint()
 * 重算世界坐标，跟随鲸体波动与摆尾。
 * ============================================================ */
"use strict";
(function () {
  const U = MW.U;
  const G = MW.G;
  const V3 = BABYLON.Vector3;

  const Armor = {};

  /* 铰链开合角（弧度）与旋向符号 */
  const HATCH_ANG = 0.52;

  /* ---------- 深度联动舱门闸门 ----------
   * Deform.state.depth < -20（深水）→ 开；否则浅水闭合。
   * 指数阻尼过渡：open += (target-open)*(1-exp(-dt*3))，
   * dt 取相邻两帧 time 差（首帧 0，防跳变）。
   * 同帧多个 updater 重复调用：lastT 守卫保证幂等（dt=0 → open 不变）。 */
  const hatchGate = { open: 0, lastT: -1 };
  function stepHatchGate(time) {
    if (hatchGate.lastT < 0) hatchGate.lastT = time;
    const dt = Math.min(0.1, Math.max(0, time - hatchGate.lastT));
    hatchGate.lastT = time;
    const target = MW.Body.Deform.state.depth < -20 ? 1 : 0;
    hatchGate.open += (target - hatchGate.open) * (1 - Math.exp(-dt * 3));
    return hatchGate.open;
  }
  /* 调试/联动出口：core.js 每帧读取闸门开合度 */
  Armor.hatchOpen = function () { return hatchGate.open; };

  /* ---------- SDF 遮蔽（构建期一次性烘焙，rest 空间） ----------
   * sdfBody：点到鲸体隐式曲面的有符号距离（负 = 体内）。
   *   体以沿脊线的 7 个椭球并集近似：每个椭球由所在 t 的 rest 帧
   *   （位置 + 切向/法向/副切向）定义，半轴取剖面函数插值；
   *   SDF 用椭球近似式 (|p/r| - 1) * min(r)，轴向外提前剔除。
   * sdfAO：从表面点沿外法线半球撒 AO_RAYS 条射线步进，
   *   射线进入体（d < 0.03）记为遮蔽，按命中步距加权；
   *   返回 0（完全开阔）.. 1（完全围合）。 */
  const SDF_ELL = (() => {
    const prof = MW.Body.Deform.profiles;
    const fr = MW.Body.Deform.sampleRest;
    const ts = [0.05, 0.16, 0.28, 0.40, 0.52, 0.64, 0.74];
    const list = [];
    for (const t of ts) {
      const f = fr(t);
      list.push({
        cx: f.pos.x, cy: f.pos.y, cz: f.pos.z,
        tx: f.tan.x, ty: f.tan.y, tz: f.tan.z,
        nx: f.nor.x, ny: f.nor.y, nz: f.nor.z,
        bx: f.bin.x, by: f.bin.y, bz: f.bin.z,
        a: prof.fWidth(t) * 1.06, b: prof.fDorsal(t) * 0.94, c: prof.fVentral(t) * 0.94,
      });
    }
    return list;
  })();
  function sdfBody(x, y, z) {
    let best = 1e9;
    for (let i = 0; i < SDF_ELL.length; i++) {
      const e = SDF_ELL[i];
      const px = x - e.cx, py = y - e.cy, pz = z - e.cz;
      const la = px * e.tx + py * e.ty + pz * e.tz;
      if (la > e.a || la < -e.a) continue; // 椭球轴向范围恰为 ±a
      const lb = px * e.nx + py * e.ny + pz * e.nz;
      const lc = px * e.bx + py * e.by + pz * e.bz;
      const qa = la / e.a, qb = lb / e.b, qc = lc / e.c;
      const q = Math.sqrt(qa * qa + qb * qb + qc * qc);
      const mr = e.a < e.b ? (e.a < e.c ? e.a : e.c) : (e.b < e.c ? e.b : e.c);
      const d = (q - 1) * mr;
      if (d < best) best = d;
    }
    return best;
  }
  const AO_RAYS = 12, AO_STEP = 0.07, AO_STEPS = 12;
  function sdfAO(x, y, z, nx, ny, nz) {
    // 围绕 n 建正交基
    let ax, ay, az;
    if (Math.abs(nz) < 0.9) { ax = 0; ay = 0; az = 1; } else { ax = 1; ay = 0; az = 0; }
    let ux = ny * az - nz * ay, uy = nz * ax - nx * az, uz = nx * ay - ny * ax;
    const ul = Math.sqrt(ux * ux + uy * uy + uz * uz) || 1; ux /= ul; uy /= ul; uz /= ul;
    const vx = ny * uz - nz * uy, vy = nz * ux - nx * uz, vz = nx * uy - ny * ux;
    let occ = 0;
    for (let r = 0; r < AO_RAYS; r++) {
      const a = 0.20 + 1.10 * ((r * 0.6180339887) % 1); // 极角：近法线到掠射
      const b = r * 2.39996323;                         // 黄金角方位
      const sa = Math.sin(a), ca = Math.cos(a), cb = Math.cos(b), sb = Math.sin(b);
      const dx = nx * ca + (ux * cb + vx * sb) * sa;
      const dy = ny * ca + (uy * cb + vy * sb) * sa;
      const dz = nz * ca + (uz * cb + vz * sb) * sa;
      let px = x + nx * 0.02, py = y + ny * 0.02, pz = z + nz * 0.02;
      for (let s = 0; s < AO_STEPS; s++) {
        px += dx * AO_STEP; py += dy * AO_STEP; pz += dz * AO_STEP;
        const d = sdfBody(px, py, pz);
        if (d < 0.03) { occ += 1 - s / AO_STEPS; break; }
        if (d > 0.6) break;
      }
    }
    return occ / AO_RAYS;
  }

  /* ---------- 单块装甲板几何 ----------
   * 顶面（外皮）在参数域 [ins,1-ins]² 内缩，底面（内皮）取满域，
   * 四条斜切边墙连接两域边界 → 有厚度的倒角板。
   * 绕序沿用船体修正后的约定（外皮法线朝外）。 */
  function plateVD(t0, t1, th0, th1, o) {
    const P = MW.Body.worldPoint;
    const nu = o.nu || 6, nv = o.nv || 8;
    const cols = nu + 1, rows = nv + 1, off = cols * rows, vCount = off * 2;
    const pos = new Float32Array(vCount * 3);
    const nrm = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const col = new Float32Array(vCount * 4);
    const params = new Float32Array(vCount * 3); // (t, th, rOff)
    const idx = [];
    const ins = o.inset !== undefined ? o.inset : 0.10;
    const r = o.r, thick = o.thick;
    const tmp = { x: 0, y: 0, z: 0 };
    const su = o.su || (t1 - t0) * 4, sv = o.sv || Math.abs(th1 - th0) * 2.2;
    const tint = o.tint || [1, 1, 1];
    const rnd = U.rng(o.seed || 7);

    // 顶面（外皮）
    for (let i = 0; i < cols; i++) {
      const u = ins + (1 - 2 * ins) * (i / nu);
      for (let j = 0; j < rows; j++) {
        const v = ins + (1 - 2 * ins) * (j / nv);
        const t = t0 + (t1 - t0) * u, th = th0 + (th1 - th0) * v;
        // 微起伏：中央鼓起 - 中央微凹 + 低频噪声；烘焙进 rOff，
        // 每帧形变按 params 重算时起伏随板保持
        const bump = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
        const crown = 0.014 * bump;
        const sag = 0.036 * Math.pow(Math.max(0, bump - 0.25), 1.6);
        const nz = 0.0035 * (Math.sin(t * 91.7 + th * 53.3) * 0.6 + Math.sin(t * 37.1 - th * 71.9) * 0.4);
        const rr = r + crown - sag + nz;
        P(t, th, rr, 0, tmp);
        const k = (i * rows + j) * 3;
        pos[k] = tmp.x; pos[k + 1] = tmp.y; pos[k + 2] = tmp.z;
        params[k] = t; params[k + 1] = th; params[k + 2] = rr;
        const v2 = (i * rows + j) * 2;
        uvs[v2] = u * su; uvs[v2 + 1] = v * sv;
      }
    }
    // 底面（内皮）
    const ri = r - thick;
    for (let i = 0; i < cols; i++) {
      const u = i / nu;
      for (let j = 0; j < rows; j++) {
        const v = j / nv;
        const t = t0 + (t1 - t0) * u, th = th0 + (th1 - th0) * v;
        P(t, th, ri, 0, tmp);
        const k = (off + i * rows + j) * 3;
        pos[k] = tmp.x; pos[k + 1] = tmp.y; pos[k + 2] = tmp.z;
        params[k] = t; params[k + 1] = th; params[k + 2] = ri;
        const v2 = (off + i * rows + j) * 2;
        uvs[v2] = u * su; uvs[v2 + 1] = v * sv;
      }
    }
    // 外皮 quad（绕序同船体：法线朝外）
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = i * rows + j, b = (i + 1) * rows + j, c = (i + 1) * rows + (j + 1), d = i * rows + (j + 1);
      idx.push(a, b, d, b, c, d);
    }
    // 内皮 quad（反绕序）
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      const a = off + i * rows + j, b = off + (i + 1) * rows + j, c = off + (i + 1) * rows + (j + 1), d = off + i * rows + (j + 1);
      idx.push(a, d, b, b, d, c);
    }
    // 斜切边墙：顶面边界环（内缩域）→ 底面边界环（满域）
    const rim = (o1, o2) => idx.push(o1, o1 + off, o2, o2, o1 + off, o2 + off);
    for (let i = 0; i < cols - 1; i++) {
      rim(i * rows, (i + 1) * rows);                       // v=0 边
      rim((i + 1) * rows + (rows - 1), i * rows + (rows - 1)); // v=1 边（反向）
    }
    for (let j = 0; j < rows - 1; j++) {
      rim(j + 1, j);                                       // u=0 边（反向）
      rim((cols - 1) * rows + j, (cols - 1) * rows + j + 1); // u=1 边
    }
    BABYLON.VertexData.ComputeNormals(pos, idx, nrm);

    // 顶点色：顶面边缘 AO + SDF 遮蔽 + 斜切高光带 + 锈斑 + 整板色调 × 微噪声
    const wantAO = o.ao !== false;
    for (let v = 0; v < vCount; v++) {
      const isInner = v >= off;
      const k = isInner ? v - off : v;
      const i = Math.floor(k / rows), j = k % rows;
      let dEdge, ao, band = 0, occ = 0, rust = 0;
      if (isInner) {
        dEdge = Math.min(i / nu, 1 - i / nu, j / nv, 1 - j / nv);
        ao = 0.42 + 0.16 * dEdge;
      } else {
        const tu = (i / nu - ins) / (1 - 2 * ins), tv = (j / nv - ins) / (1 - 2 * ins);
        dEdge = Math.min(tu, 1 - tu, tv, 1 - tv);
        ao = 0.55 + 0.45 * U.smoothstep(0, 0.16, dEdge);
        band = 1 - U.smoothstep(0, 0.10, dEdge); // 斜切边墙高光带
        const uu = ins + (1 - 2 * ins) * (i / nu), vv = ins + (1 - 2 * ins) * (j / nv);
        const t = t0 + (t1 - t0) * uu, th = th0 + (th1 - th0) * vv;
        if (wantAO) {
          // 外法线 ≈ 脊线表面点指向顶面顶点的径向
          P(t, th, 0, 0, tmp);
          const nx = pos[v * 3] - tmp.x, ny = pos[v * 3 + 1] - tmp.y, nzz = pos[v * 3 + 2] - tmp.z;
          const nl = Math.sqrt(nx * nx + ny * ny + nzz * nzz) || 1;
          occ = sdfAO(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2], nx / nl, ny / nl, nzz / nl);
        }
        const rn = Math.sin(t * 23.7 + th * 17.3) * Math.sin(t * 9.1 - th * 31.7)
                 + 0.5 * Math.sin(t * 47.3 + th * 5.9);
        rust = U.smoothstep(0.62, 1.05, rn) * 0.85;
      }
      const jitter = 0.93 + 0.14 * rnd();
      const m = ao * jitter * (1 + 0.20 * band) * (1 - 0.50 * occ);
      let cr = tint[0] * m, cg = tint[1] * m, cb = tint[2] * m;
      if (rust > 0) {
        cr = cr * (1 - rust) + 0.40 * rust;
        cg = cg * (1 - rust) + 0.24 * rust;
        cb = cb * (1 - rust) + 0.11 * rust;
      }
      col[v * 4] = cr; col[v * 4 + 1] = cg; col[v * 4 + 2] = cb; col[v * 4 + 3] = 1;
    }

    const vd = new BABYLON.VertexData();
    vd.positions = pos; vd.normals = nrm; vd.uvs = uvs; vd.colors = col; vd.indices = idx;
    return { vd, params, nu, nv, ins, t0, t1, th0, th1, r };
  }

  /* ---------- 铆钉圆顶（合并为单 mesh） ---------- */
  function makeRivetField(plates, scene, mat) {
    const P = MW.Body.worldPoint;
    const centers = [];   // {t, th, r}
    const offs = [];      // 每个圆顶 13 顶点的局部偏移（rest 空间方向分解）
    const posAll = [];
    const idxAll = [];
    const tmp = { x: 0, y: 0, z: 0 };
    const tA = { x: 0, y: 0, z: 0 }, tB = { x: 0, y: 0, z: 0 };
    const tv = new V3(), thv = new V3(), n = new V3(), d = new V3();

    // 收集每块板顶面边界上的铆钉位置
    for (const pl of plates) {
      if (pl.hatch) continue; // 舱盖板不打铆钉：避免与门板开合扫掠轨迹干涉
      const m = pl.ins + (1 - 2 * pl.ins) * 0.16; // 铆钉线在顶面域内的边距
      const pts = [];
      const push = (u, v) => pts.push([
        pl.t0 + (pl.t1 - pl.t0) * u,
        pl.th0 + (pl.th1 - pl.th0) * v,
      ]);
      // 世界尺度估边长 → 铆钉数
      P(pl.t0 + (pl.t1 - pl.t0) * 0.5, pl.th0 + (pl.th1 - pl.th0) * m, pl.r, 0, tmp);
      const cx = tmp.x, cy = tmp.y, cz = tmp.z;
      P(pl.t1 - (pl.t1 - pl.t0) * 0.0, pl.th0 + (pl.th1 - pl.th0) * m, pl.r, 0, tB);
      const lenT = Math.hypot(tB.x - cx, tB.y - cy, tB.z - cz) || 1;
      P(pl.t0 + (pl.t1 - pl.t0) * m, pl.th0 + (pl.th1 - pl.th0) * 0.5, pl.r, 0, tB);
      const lenTh = Math.hypot(tB.x - cx, tB.y - cy, tB.z - cz) || 1;
      const nT = U.clamp(Math.round(lenT / 0.42), 2, 6);
      const nTh = U.clamp(Math.round(lenTh / 0.42), 2, 6);
      for (let i = 0; i < nT; i++) {
        const u = m + (1 - 2 * m) * (i / (nT - 1));
        push(u, m); push(u, 1 - m);
      }
      for (let j = 0; j < nTh; j++) {
        const v = m + (1 - 2 * m) * (j / (nTh - 1));
        push(m, v); push(1 - m, v);
      }
      for (const [t, th] of pts) centers.push({ t, th, r: pl.r });
    }

    // 圆顶几何：极点了 + 两环（6 边），沿局部法线（径向）凸起
    const D = centers.length, VPR = 13;
    const pos = new Float32Array(D * VPR * 3);
    const uvs = new Float32Array(D * VPR * 2);
    const col = new Float32Array(D * VPR * 4);
    const offArr = new Float32Array(D * VPR * 3);
    const rnd = U.rng(99);
    for (let di = 0; di < D; di++) {
      const c = centers[di];
      P(c.t, c.th, c.r, 0, tmp);
      // 局部切向/法向
      P(c.t + 0.02, c.th, c.r, 0, tA); tv.set(tA.x - tmp.x, tA.y - tmp.y, tA.z - tmp.z).normalize();
      P(c.t, c.th + 0.02, c.r, 0, tA); thv.set(tA.x - tmp.x, tA.y - tmp.y, tA.z - tmp.z).normalize();
      P(c.t, c.th, c.r + 0.05, 0, tA); n.set(tA.x - tmp.x, tA.y - tmp.y, tA.z - tmp.z).normalize();
      const h = 0.036, rad = 0.05;
      const base = di * VPR;
      // 顶点 0：极点
      const put = (vi, dx, dy, dz) => {
        const k = (base + vi) * 3;
        pos[k] = tmp.x + dx; pos[k + 1] = tmp.y + dy; pos[k + 2] = tmp.z + dz;
        offArr[k] = dx; offArr[k + 1] = dy; offArr[k + 2] = dz;
        uvs[(base + vi) * 2] = 0.5; uvs[(base + vi) * 2 + 1] = 0.5;
      };
      put(0, n.x * h, n.y * h, n.z * h);
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * U.TAU;
        d.copyFrom(tv).scaleInPlace(Math.cos(a) * rad * 0.7).addInPlaceFromFloats(0, 0, 0);
        d.addInPlace(thv.scale(Math.sin(a) * rad * 0.7)).addInPlace(n.scale(h * 0.45));
        put(1 + k, d.x, d.y, d.z);
        d.copyFrom(tv).scaleInPlace(Math.cos(a) * rad).addInPlace(thv.scale(Math.sin(a) * rad)).addInPlace(n.scale(0.004));
        put(7 + k, d.x, d.y, d.z);
      }
      // 面：极点-环1 三角 + 环1-环2 quad
      for (let k = 0; k < 6; k++) {
        const k1 = 1 + k, k2 = 1 + (k + 1) % 6;
        idxAll.push(base + 0, base + k2, base + k1);
        const a1 = 1 + k, a2 = 1 + (k + 1) % 6, b1 = 7 + k, b2 = 7 + (k + 1) % 6;
        idxAll.push(base + a1, base + b1, base + a2);
        idxAll.push(base + a2, base + b1, base + b2);
      }
      const shade = 0.8 + 0.4 * rnd();
      for (let k = 0; k < VPR; k++) {
        col[(base + k) * 4] = shade; col[(base + k) * 4 + 1] = shade * 0.92; col[(base + k) * 4 + 2] = shade * 0.75; col[(base + k) * 4 + 3] = 1;
      }
    }
    const nrm = new Float32Array(D * VPR * 3);
    BABYLON.VertexData.ComputeNormals(pos, idxAll, nrm);
    const vd = new BABYLON.VertexData();
    vd.positions = pos; vd.normals = nrm; vd.uvs = uvs; vd.colors = col; vd.indices = idxAll;
    const mesh = G.mesh("rivets", vd, scene, mat, true);
    mesh.isPickable = false;
    mesh.alwaysSelectAsActiveMesh = true;
    mesh.useVertexColors = true;

    // 每帧：圆顶中心跟随表面，局部偏移保持
    const tmpP = { x: 0, y: 0, z: 0 };
    MW.Body.Deform.onUpdate(function (time) {
      for (let di = 0; di < D; di++) {
        const c = centers[di];
        P(c.t, c.th, c.r, time, tmpP);
        const base = di * VPR * 3;
        for (let k = 0; k < VPR * 3; k++) pos[base + k] = (k % 3 === 0 ? tmpP.x : k % 3 === 1 ? tmpP.y : tmpP.z) + offArr[base + k];
      }
      mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
    });
    return mesh;
  }

  /* ---------- 板/铆钉/导管的每帧形变注册 ---------- */
  function registerPlate(mesh, plate, hinge) {
    const P = MW.Body.worldPoint;
    const pos = plate.vd.positions;
    const params = plate.params;
    const vCount = params.length / 3;
    const tmp = { x: 0, y: 0, z: 0 };
    const a0 = { x: 0, y: 0, z: 0 }, a1 = { x: 0, y: 0, z: 0 }, hp = { x: 0, y: 0, z: 0 };
    const axis = new V3(), pv = new V3(), rp = new V3(), q = new V3();
    if (hinge && hinge.sign === undefined) {
      // 开盖方向判定：板中心绕铰链轴分别转 ±ang，取远离体表（向外）的一侧
      const tm = (hinge.t0 + hinge.t1) * 0.5, thm = (hinge.th0 + hinge.th1) * 0.5;
      const pc = P(tm, thm, hinge.r, 0, { x: 0, y: 0, z: 0 });
      const sur = P(tm, thm, 0, 0, { x: 0, y: 0, z: 0 });
      const ox = pc.x - sur.x, oy = pc.y - sur.y, oz = pc.z - sur.z;
      const ol = Math.sqrt(ox * ox + oy * oy + oz * oz) || 1;
      const p0 = P(hinge.t0, hinge.th0, hinge.r, 0, { x: 0, y: 0, z: 0 });
      const p1 = P(hinge.t1, hinge.th0, hinge.r, 0, { x: 0, y: 0, z: 0 });
      let ax = p1.x - p0.x, ay = p1.y - p0.y, az = p1.z - p0.z;
      const al = Math.sqrt(ax * ax + ay * ay + az * az) || 1;
      ax /= al; ay /= al; az /= al;
      const vx = pc.x - p0.x, vy = pc.y - p0.y, vz = pc.z - p0.z;
      const score = (s) => {
        const ca = Math.cos(hinge.ang * s), sa = Math.sin(hinge.ang * s);
        const dv = ax * vx + ay * vy + az * vz, ic = 1 - ca;
        return ((vx * ca + (ay * vz - az * vy) * sa + ax * dv * ic) * ox +
                (vy * ca + (az * vx - ax * vz) * sa + ay * dv * ic) * oy +
                (vz * ca + (ax * vy - ay * vx) * sa + az * dv * ic) * oz) / ol;
      };
      // 默认相机在背近侧上方：axis 沿 -x，+1 会把自由边压下去；
      // -1 时背脊盖向上翻开（gull-wing）、侧带盖向外翻开，铰链 tube/撑杆进可见走廊
      hinge.sign = -1;
      void score;
    }
    MW.Body.Deform.onUpdate(function (time) {
      let ang = 0;
      if (hinge) {
        // 铰链线 = θ0 边沿 t 方向（纵边），枢轴点在该边上 → 盖沿长边翻开
        P(hinge.t0, hinge.th0, hinge.r, time, a0);
        P(hinge.t1, hinge.th0, hinge.r, time, a1);
        axis.set(a1.x - a0.x, a1.y - a0.y, a1.z - a0.z).normalize();
        P((hinge.t0 + hinge.t1) * 0.5, hinge.th0, hinge.r, time, hp);
        ang = hinge.ang * hinge.sign * stepHatchGate(time);
      }
      const ca = Math.cos(ang), sa = Math.sin(ang), ica = 1 - ca;
      for (let v = 0; v < vCount; v++) {
        const k = v * 3;
        P(params[k], params[k + 1], params[k + 2], time, tmp);
        if (hinge) {
          // Rodrigues：绕铰链轴旋转（开合）
          pv.set(tmp.x - hp.x, tmp.y - hp.y, tmp.z - hp.z);
          const dot = axis.x * pv.x + axis.y * pv.y + axis.z * pv.z;
          q.set(
            pv.x * ca + (axis.y * pv.z - axis.z * pv.y) * sa + axis.x * dot * ica,
            pv.y * ca + (axis.z * pv.x - axis.x * pv.z) * sa + axis.y * dot * ica,
            pv.z * ca + (axis.x * pv.y - axis.y * pv.x) * sa + axis.z * dot * ica
          );
          rp.set(hp.x + q.x, hp.y + q.y, hp.z + q.z);
        } else {
          rp.set(tmp.x, tmp.y, tmp.z);
        }
        pos[k] = rp.x; pos[k + 1] = rp.y; pos[k + 2] = rp.z;
      }
      mesh.updateVerticesData(BABYLON.VertexBuffer.PositionKind, pos);
      // 逐帧法线重算：形变/铰链旋转后光照与几何保持一致
      plate.vd.normals.fill(0);
      BABYLON.VertexData.ComputeNormals(pos, plate.vd.indices, plate.vd.normals);
      mesh.updateVerticesData(BABYLON.VertexBuffer.NormalKind, plate.vd.normals);
    });
  }

  /* ---------- 舱盖硬件：铰链管 / 气弹簧撑杆 / 压力表 ---------- */

  // 舱盖板顶面径向距离：与 plateVD 顶面公式（L113-123）完全一致。
  // 注意：顶面 t = t0 + (t1-t0)*u，u 已含内缩——这里直接从 (t,θ) 反解 u，勿二次映射。
  function plateTopR(pl, t, th) {
    const u = (t - pl.t0) / (pl.t1 - pl.t0);
    const v = (th - pl.th0) / (pl.th1 - pl.th0);
    const bump = Math.sin(Math.PI * u) * Math.sin(Math.PI * v);
    const crown = 0.014 * bump;
    const sag = 0.036 * Math.pow(Math.max(0, bump - 0.25), 1.6);
    const nz = 0.0035 * (Math.sin(t * 91.7 + th * 53.3) * 0.6 + Math.sin(t * 37.1 - th * 71.9) * 0.4);
    return pl.r + crown - sag + nz;
  }

  // 压力表指针初相（校准常数：刻度弧 canvas 0.75π→2.25π、中点朝上；
  // 顶盖 UV 朝向以截图为准微调）
  const NEEDLE_ANG0 = 0;

  function buildHatchHardware(scene, mats, hatchInfo, meshes) {
    const D = MW.Body.Deform;
    const P = MW.Body.worldPoint;
    // 每帧零分配 scratch
    const sA = { x: 0, y: 0, z: 0 }, sB = { x: 0, y: 0, z: 0 };
    const vAxis = new V3(), vHp = new V3(), vPv = new V3();
    const vOut = new V3(), vDir = new V3(), vX = new V3(), vZ = new V3();
    const vT = new V3(), vN = new V3(), vB = new V3();
    const UP = new V3(0, 1, 0), RIGHT = new V3(1, 0, 0);

    function add(mesh, parent, mat) {
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.material = mat;
      if (parent) mesh.parent = parent;
      meshes.push(mesh);
      return mesh;
    }

    // 舱盖旋转状态：与 registerPlate 同式（axis/hp 每帧重算，ang = hinge.ang * sign 恒定）
    function makeRotator(hinge) {
      const baseAng = hinge.ang * hinge.sign;
      // ca/sa/ica 随深度闸门每帧更新（let 闭包，point/vec 读取最新值）
      let ca = Math.cos(baseAng), sa = Math.sin(baseAng), ica = 1 - ca;
      return {
        update: function (time) {
          const ang = baseAng * stepHatchGate(time);
          ca = Math.cos(ang); sa = Math.sin(ang); ica = 1 - ca;
          P(hinge.t0, hinge.th0, hinge.r, time, sA);
          P(hinge.t1, hinge.th0, hinge.r, time, sB);
          vAxis.set(sB.x - sA.x, sB.y - sA.y, sB.z - sA.z).normalize();
          P((hinge.t0 + hinge.t1) * 0.5, hinge.th0, hinge.r, time, sA);
          vHp.set(sA.x, sA.y, sA.z);
        },
        // 点 p 绕当前 axis/hp 转 ang → out（Rodrigues，同 registerPlate L367-374）
        point: function (p, out) {
          vPv.set(p.x - vHp.x, p.y - vHp.y, p.z - vHp.z);
          const dp = vAxis.x * vPv.x + vAxis.y * vPv.y + vAxis.z * vPv.z;
          const cx = vAxis.y * vPv.z - vAxis.z * vPv.y;
          const cy = vAxis.z * vPv.x - vAxis.x * vPv.z;
          const cz = vAxis.x * vPv.y - vAxis.y * vPv.x;
          out.set(
            vHp.x + vPv.x * ca + cx * sa + vAxis.x * dp * ica,
            vHp.y + vPv.y * ca + cy * sa + vAxis.y * dp * ica,
            vHp.z + vPv.z * ca + cz * sa + vAxis.z * dp * ica
          );
        },
        // 只旋转方向向量（不带平移）→ out
        vec: function (p, out) {
          const dp = vAxis.x * p.x + vAxis.y * p.y + vAxis.z * p.z;
          const cx = vAxis.y * p.z - vAxis.z * p.y;
          const cy = vAxis.z * p.x - vAxis.x * p.z;
          const cz = vAxis.x * p.y - vAxis.y * p.x;
          out.set(
            p.x * ca + cx * sa + vAxis.x * dp * ica,
            p.y * ca + cy * sa + vAxis.y * dp * ica,
            p.z * ca + cz * sa + vAxis.z * dp * ica
          );
        }
      };
    }

    const rigs = [];
    // 舱盖硬件显隐开关：闸门闭合时板面保持干净，铰链节/撑杆仅开盖时露出（与 L367 注释意图一致）
    const hwMeshes = [];
    let hwVis = null;
    hatchInfo.forEach((hi, idx) => {
      const pl = hi.pl, hinge = hi.hinge;
      const rot = makeRotator(hinge);
      const spanT = pl.t1 - pl.t0, tm = (pl.t0 + pl.t1) * 0.5;

      // ---- 铰链管 ×3：沿铰链边（θ0+0.01）挂置，节点入 Deform.anchor 随体波 ----
      P(hinge.t0, hinge.th0, hinge.r, 0, sA);
      P(hinge.t1, hinge.th0, hinge.r, 0, sB);
      const lEdge = Math.sqrt((sB.x - sA.x) * (sB.x - sA.x) + (sB.y - sA.y) * (sB.y - sA.y) + (sB.z - sA.z) * (sB.z - sA.z));
      [0.18, 0.5, 0.82].forEach((ft, k) => {
        const node = new BABYLON.TransformNode("hingeNode_" + idx + "_" + k, scene);
        D.anchor(node, hinge.t0 + ft * spanT, hinge.th0 + 0.01, hinge.r + 0.10);
        const tube = add(BABYLON.MeshBuilder.CreateCylinder("hingeTube_" + idx + "_" + k,
          { diameter: 0.06, height: 0.12 * lEdge, tessellation: 8 }, scene), node, mats.brassAged);
        tube.rotation.z = Math.PI / 2;
        hwMeshes.push(tube);
      });

      // ---- 气弹簧撑杆 ×2：根球在裸壳（θ1+0.10），尖球在盖板顶面（θ1−0.13），尖随板转 ----
      const struts = [];
      [-0.30, 0.30].forEach((ft, k) => {
        const rT = tm + ft * spanT, rTh = hinge.th0 - 0.05;
        const eT = tm + ft * spanT, eTh = hinge.th1 - 0.13;
        const eR = plateTopR(pl, eT, eTh) + 0.10;
        const node = new BABYLON.TransformNode("strutNode_" + idx + "_" + k, scene);
        add(BABYLON.MeshBuilder.CreateSphere("strutRootBall_" + idx + "_" + k,
          { diameter: 0.05, segments: 8 }, scene), node, mats.brassDark || mats.brassAged);
        // 静置位形（time=0）标定缸径，防首帧闪烁
        rot.update(0);
        P(rT, rTh, 0.16, 0, sA);
        P(eT, eTh, eR, 0, sB);
        rot.point(sB, vOut);
        const d0 = Math.sqrt((vOut.x - sA.x) * (vOut.x - sA.x) + (vOut.y - sA.y) * (vOut.y - sA.y) + (vOut.z - sA.z) * (vOut.z - sA.z));
        const lB = 0.55 * d0;            // 缸体定长
        const s0 = 0.02 + lB - 0.035;    // 杆尾（插入缸体 0.035）
        const Lr0 = Math.max(0.02, d0 - 0.015 - s0);
        const body = add(BABYLON.MeshBuilder.CreateCylinder("strutBody_" + idx + "_" + k,
          { diameter: 0.045, height: lB, tessellation: 12 }, scene), node, mats.steelDark);
        body.position.y = 0.02 + lB / 2;
        const rod = add(BABYLON.MeshBuilder.CreateCylinder("strutRod_" + idx + "_" + k,
          { diameter: 0.022, height: 1, tessellation: 8 }, scene), node, mats.brassPolished);
        rod.scaling.y = Lr0;
        rod.position.y = s0 + Lr0 / 2;
        const tipBall = add(BABYLON.MeshBuilder.CreateSphere("strutTipBall_" + idx + "_" + k,
          { diameter: 0.05, segments: 8 }, scene), node, mats.brassDark || mats.brassAged);
        tipBall.position.y = d0;
        node.position.set(sA.x, sA.y, sA.z);
        struts.push({ node: node, rod: rod, tipBall: tipBall, rT: rT, rTh: rTh, eT: eT, eTh: eTh, eR: eR, s0: s0 });
      });

      rigs.push({ rot: rot, struts: struts });
    });

    // ---- 朝相机压力表排 ×8：座位取背脊可见带（探针实测无遮挡、避开排气管与开启舱门），
    //      表盘法线 = 船壳法线与默认相机方向各半混合，保证主视角下盘面可读 ----
    const BANK = [
      [0.34, 0.70], [0.38, 0.50], [0.42, 0.25], [0.44, 0.45],
      [0.36, -0.20], [0.44, -0.40], [0.50, -0.50], [0.56, -0.50],
    ];
    const camNode = scene.activeCamera;
    const camP = camNode ? camNode.globalPosition : new V3(-3.01, 3.29, -2.05);
    const bank = [];
    BANK.forEach((sp, i) => {
      const gT = sp[0], gTh = sp[1];
      const fr0 = D.frameAt(gT, gTh, 0, 0); // frameAt 返回共享对象，须立即转抄
      const px = fr0.pos.x, py = fr0.pos.y, pz = fr0.pos.z;
      let dx = camP.x - px, dy = camP.y - py, dz = camP.z - pz;
      const dl = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1;
      dx /= dl; dy /= dl; dz /= dl;
      let fy = fr0.nor.x * 0.5 + dx * 0.5, fz = fr0.nor.y * 0.5 + dy * 0.5, fw = fr0.nor.z * 0.5 + dz * 0.5;
      const fl = Math.sqrt(fy * fy + fz * fz + fw * fw) || 1;
      fy /= fl; fz /= fl; fw /= fl;
      // 右手基：y = 盘面法线，z = y × tan 归一，x = y × z
      let zx = fy * fr0.tan.z - fw * fr0.tan.y,
          zy = fw * fr0.tan.x - fy * fr0.tan.z,
          zw = fy * fr0.tan.y - fz * fr0.tan.x;
      const zl = Math.sqrt(zx * zx + zy * zy + zw * zw) || 1;
      zx /= zl; zy /= zl; zw /= zl;
      const xx = fy * zw - fz * zy, xy = fz * zx - fw * zw, xw = fy * zy - fz * zx;
      const gRoot = new BABYLON.TransformNode("gaugeRoot_" + i, scene);
      gRoot.position.set(px, py, pz);
      gRoot.rotationQuaternion = U.quatFromBasis(new V3(xx, xy, xw), new V3(fy, fz, fw), new V3(zx, zy, zw));
      const stemH = 0.30;
      add(BABYLON.MeshBuilder.CreateCylinder("gaugeStem_" + i,
        { diameter: 0.042, height: stemH + 0.06, tessellation: 10 }, scene), gRoot, mats.steelDark).position.y = stemH / 2 - 0.03;
      add(BABYLON.MeshBuilder.CreateCylinder("gaugeCase_" + i,
        { diameter: 0.30, height: 0.06, tessellation: 24 }, scene), gRoot, mats.brassPolished).position.y = stemH + 0.03;
      add(BABYLON.MeshBuilder.CreateCylinder("gaugeFace_" + i,
        { diameter: 0.26, height: 0.008, tessellation: 24 }, scene), gRoot, mats.gaugeFace).position.y = stemH + 0.06;
      add(BABYLON.MeshBuilder.CreateTorus("gaugeBezel_" + i,
        { diameter: 0.316, thickness: 0.024, tessellation: 24 }, scene), gRoot, mats.brassPolished).position.y = stemH + 0.06;
      const pivot = new BABYLON.TransformNode("gaugePivot_" + i, scene);
      pivot.parent = gRoot;
      pivot.position.y = stemH + 0.07;
      const needle = add(BABYLON.MeshBuilder.CreateBox("gaugeNeedle_" + i,
        { width: 0.014, height: 0.005, depth: 0.10 }, scene), pivot, mats.black);
      needle.position.z = 0.038;
      add(BABYLON.MeshBuilder.CreateCylinder("gaugeHub_" + i,
        { diameter: 0.03, height: 0.016, tessellation: 10 }, scene), gRoot, mats.brassDark || mats.brassAged).position.y = stemH + 0.068;
      bank.push({ root: gRoot, pivot: pivot, gT: gT, gTh: gTh });
    });

    // ---- 每帧更新：单回调遍历全部舱盖（updater 相位，与板形变同批、在 anchor 之前） ----
    function updateHardware(time) {
      const sr = D.state.steamRate;
      // 闸门联动显隐：闭合态隐藏铰链节与气弹簧，消除板面杂散杆感（stepHatchGate 同帧幂等）
      const hwOn = stepHatchGate(time) > 0.04;
      if (hwOn !== hwVis) {
        hwVis = hwOn;
        for (let i = 0; i < hwMeshes.length; i++) hwMeshes[i].setEnabled(hwOn);
        for (let i = 0; i < rigs.length; i++) {
          for (let k = 0; k < rigs[i].struts.length; k++) rigs[i].struts[k].node.setEnabled(hwOn);
        }
      }
      for (let i = 0; i < rigs.length; i++) {
        const rig = rigs[i];
        rig.rot.update(time);
        // 气弹簧：根随体波，尖随板转，缸体始终指向根→尖
        for (let k = 0; k < rig.struts.length; k++) {
          const st = rig.struts[k];
          P(st.rT, st.rTh, 0.16, time, sA);
          P(st.eT, st.eTh, st.eR, time, sB);
          rig.rot.point(sB, vOut);
          vDir.set(vOut.x - sA.x, vOut.y - sA.y, vOut.z - sA.z);
          const d = vDir.length();
          vDir.normalize();
          V3.CrossToRef(vDir, UP, vX);
          if (vX.lengthSquared() < 1e-8) V3.CrossToRef(vDir, RIGHT, vX);
          vX.normalize();
          V3.CrossToRef(vX, vDir, vZ);
          st.node.position.set(sA.x, sA.y, sA.z);
          st.node.rotationQuaternion = U.quatFromBasis(vX, vDir, vZ);
          const Lr = Math.max(0.02, d - 0.015 - st.s0);
          st.rod.scaling.y = Lr;
          st.rod.position.y = st.s0 + Lr / 2;
          st.tipBall.position.y = d;
        }
      }
      // 压力表排：座位随体波平移，朝向构建时定向（盘面已朝默认相机）；指针沿用旧映射
      for (let i = 0; i < bank.length; i++) {
        const g = bank[i];
        P(g.gT, g.gTh, 0, time, sA);
        g.root.position.set(sA.x, sA.y, sA.z);
        g.pivot.rotation.y = NEEDLE_ANG0 + (-2.1 + sr * 2.1) + 0.012 * Math.sin(time * 11.3 + i * 2.4) * (sr * 0.5);
      }
    }

    // 首帧标定（防闪跳），再挂入每帧回调
    updateHardware(0);
    D.onUpdate(updateHardware);
  }

  /* ---------- 布局 ---------- */
  // [t0, t1, θ 区间列表(带符号), 组名, 可选覆写]
  function layout() {
    const G = 0.016, GT = 0.055; // t 向/θ 向留缝
    const bands = (arr, g) => arr.map(([a, b]) => [a + g / 2, b - g / 2]);
    const L = [];
    // 背脊列（两侧）
    const dorsal = bands([[0.155, 0.295], [0.305, 0.445], [0.455, 0.585], [0.595, 0.70]], G);
    dorsal.forEach(([a, b], i) => {
      // 背脊两列向中线收拢，只留细缝，避免俯视出现宽条裸身带
      L.push({ t0: a, t1: b, th0: 0.02 + GT / 2, th1: 0.80 - GT / 2, hatch: (i === 1 || i === 2) ? 1 : 0 });
      L.push({ t0: a, t1: b, th0: -0.80 + GT / 2, th1: -0.02 - GT / 2, hatch: 0 });
    });
    // 中侧列（两侧）
    const flank = bands([[0.13, 0.275], [0.285, 0.43], [0.44, 0.575], [0.585, 0.69]], G);
    flank.forEach(([a, b], i) => {
      L.push({ t0: a, t1: b, th0: 0.88 + GT / 2, th1: 1.44 - GT / 2, hatch: (i === 1 || i === 2) ? 1 : 0 });
      L.push({ t0: a, t1: b, th0: -1.44 + GT / 2, th1: -0.88 - GT / 2, hatch: 0 });
    });
    // 下侧列（两侧）
    const lower = bands([[0.19, 0.355], [0.365, 0.525]], G);
    lower.forEach(([a, b], i) => {
      L.push({ t0: a, t1: b, th0: 1.56 + GT / 2, th1: 2.06 - GT / 2, hatch: 0 });
      L.push({ t0: a, t1: b, th0: -2.06 + GT / 2, th1: -1.56 - GT / 2, hatch: 0 });
    });
    // 头部护板
    L.push({ t0: 0.030, t1: 0.105, th0: 0.34, th1: 0.96 });
    L.push({ t0: 0.030, t1: 0.105, th0: -0.96, th1: -0.34 });
    L.push({ t0: 0.030, t1: 0.105, th0: 1.06, th1: 1.66 });
    L.push({ t0: 0.030, t1: 0.105, th0: -1.66, th1: -1.06 });
    // 尾部小板
    L.push({ t0: 0.705, t1: 0.785, th0: 0.26, th1: 0.62 });
    L.push({ t0: 0.705, t1: 0.785, th0: -0.62, th1: -0.26 });
    L.push({ t0: 0.705, t1: 0.785, th0: 0.88, th1: 1.22 });
    L.push({ t0: 0.705, t1: 0.785, th0: -1.22, th1: -0.88 });
    return L;
  }

  Armor.build = function (scene, opts) {
    const mats = opts.mats;
    const meshes = [];
    const rng = U.rng(4242);
    // 装甲板专用材质：亮钢蓝 + 锤纹法线（深色 enamel 在本场景光照下近黑）
    const T = MW.Mat.tex;
    const mkPlateMat = (name, alb, bi) => {
      const m = new BABYLON.PBRMaterial(name, scene);
      if (T && T.noiseFine) m.albedoTexture = T.noiseFine;
      m.albedoColor = alb;
      /* metallic 过高时深渊无 IBL 可反射，金属面会塌成近黑；
       * 降到半金属 + 较宽粗糙度，让板面吃到漫射光仍保留锤纹光泽 */
      m.metallic = 0.45; m.roughness = 0.46;
      if (T && T.plateN && T.plateN[bi]) { m.bumpTexture = T.plateN[bi]; m.bumpTexture.level = 0.32; }
      return m;
    };
    const matPlate = mkPlateMat("armorPlateMat", new BABYLON.Color3(0.90, 0.95, 1.00), 0);
    const matPlate2 = mkPlateMat("armorPlateMat2", new BABYLON.Color3(0.78, 0.86, 0.95), 1);
    const matHatch = mats.brassAged || mats.brassPolished;

    // 主体装甲板
    const hatchInfo = [];
    const plates = layout();
    plates.forEach((pl, i) => {
      const isHatch = !!pl.hatch;
      pl.r = 0.115; pl.ins = 0.11;
      const tintBase = isHatch ? [1.05, 0.98, 0.85] : [0.92 + 0.16 * rng(), 0.96 + 0.12 * rng(), 1.0 + 0.1 * rng()];
      const vd = plateVD(pl.t0, pl.t1, pl.th0, pl.th1, {
        r: 0.115, thick: 0.06, nu: 6, nv: 8, inset: 0.11,
        seed: 100 + i * 17, tint: tintBase,
        su: (pl.t1 - pl.t0) * 5, sv: Math.abs(pl.th1 - pl.th0) * 2.4,
      });
      const mat = isHatch ? matHatch : (i % 2 ? matPlate2 : matPlate);
      const mesh = G.mesh("plate_" + i, vd.vd, scene, mat, true);
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.useVertexColors = true;
      mesh.freezeWorldMatrix();
      const hinge = isHatch ? {
        t0: pl.t0, t1: pl.t1, th0: pl.th0, th1: pl.th1, r: pl.r,
        ang: HATCH_ANG,
      } : null;
      registerPlate(mesh, vd, hinge);
      if (hinge) hatchInfo.push({ pl: pl, hinge: hinge });
      meshes.push(mesh);
      pl._r = 0.115;
      if (isHatch) {
        // 舱盖下方能量导管（辉光条）
        const pipe = plateVD(pl.t0 + 0.014, pl.t1 - 0.014,
          (pl.th0 + pl.th1) * 0.5 - 0.10, (pl.th0 + pl.th1) * 0.5 + 0.10, {
            r: 0.045, thick: 0.035, nu: 8, nv: 3, inset: 0.06,
            seed: 900 + i, tint: [1, 1, 1], su: 3, sv: 1,
          });
        const pm = G.mesh("pipe_" + i, pipe.vd, scene, mats.flowA || mats.glowCore, true);
        pm.isPickable = false;
        pm.alwaysSelectAsActiveMesh = true;
        pm.freezeWorldMatrix();
        registerPlate(pm, pipe, null);
        meshes.push(pm);
      }
    });

    buildHatchHardware(scene, mats, hatchInfo, meshes);

    // 腹部叠瓦（5 行，逐行内收，尾缘外露）
    for (let k = 0; k < 5; k++) {
      const t0 = 0.155 + k * 0.092, t1 = t0 + 0.135;
      const r = 0.105 - k * 0.015;
      const vd = plateVD(t0, t1, Math.PI - 0.74, Math.PI + 0.74, {
        r: r, thick: 0.05, nu: 4, nv: 10, inset: 0.09,
        seed: 500 + k * 31,
        tint: k % 2 ? [0.85, 0.95, 1.0] : [1.0, 0.92, 0.8],
        su: 2.5, sv: 4,
      });
      const mat = matPlate;
      const mesh = G.mesh("belly_" + k, vd.vd, scene, mat, true);
      mesh.isPickable = false;
      mesh.alwaysSelectAsActiveMesh = true;
      mesh.useVertexColors = true;
      mesh.freezeWorldMatrix();
      registerPlate(mesh, vd, null);
      meshes.push(mesh);
      plates.push({ t0, t1, th0: Math.PI - 0.74, th1: Math.PI + 0.74, r, ins: 0.09 });
    }

    // 铆钉场（含叠瓦板）
    const rivets = makeRivetField(plates, scene, mats.brassDark || mats.brassAged);
    rivets.alwaysSelectAsActiveMesh = true;
    meshes.push(rivets);

    return { meshes, plateCount: plates.length, rivetMesh: rivets };
  };

  window.MW = window.MW || {};
  MW.Armor = Armor;
})();
