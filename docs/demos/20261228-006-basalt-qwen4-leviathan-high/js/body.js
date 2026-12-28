/* ============================================================
 * body.js — 主壳体：脊柱放样 + 腹褶 + 背脊装甲基座
 * 全部 CPU 蒙皮：逐顶点存 (u, sx, sy)，由 Skin 每帧重算
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const Spine = WM.Spine;
  const Skin = WM.Skin;

  const N_TOP = 4.6, N_BOT = 4.2; // 超椭圆指数：背平腹圆

  /* 甲板横向接缝位置（u 值）——形成分段装甲的视觉节奏 */
  const SEAMS = [0.04, 0.15, 0.27, 0.39, 0.51, 0.63, 0.74, 0.85, 0.93];

  function seamMask(u) {
    let d = 1;
    for (let i = 0; i < SEAMS.length; i++) {
      const dd = Math.abs(u - SEAMS[i]);
      if (dd < d) d = dd;
    }
    return U.smoothstep(0.02, 0.0, d); // 1=接缝中心
  }

  /* 壳体径向乘子：接缝凹槽 + 细噪声 + 尾柄收束 */
  function hullRadial(u, theta) {
    let r = 1;
    r -= 0.045 * seamMask(u);
    const n = Spine._noise;
    r += (n(u * 9 + 3, theta * 2.2) - 0.5) * 0.03;
    r += (n(u * 30, theta * 6) - 0.5) * 0.012;
    return r;
  }

  const Body = {
    build(scene, M) {
      if (!Spine._noise) Spine._noise = U.makeNoise2D(4242);
      const n = Spine._noise;
      const scratch = { p: new B.Vector3(), t: new B.Vector3(), up: new B.Vector3(), side: new B.Vector3() };

      /* ---------- 1. 主壳体 ---------- */
      const nu = 150, nv = 72;
      const uMin = -0.32, uMax = 1.015;
      const positions = new Float32Array(nu * nv * 3);
      const colors = new Float32Array(nu * nv * 4);
      const normals = new Float32Array(nu * nv * 3);
      const us = new Float32Array(nu * nv);
      const sxs = new Float32Array(nu * nv);
      const sys = new Float32Array(nu * nv);
      const indices = [];
      let k = 0;
      for (let i = 0; i < nu; i++) {
        const u = U.lerp(uMin, uMax, i / (nu - 1));
        const f = Spine.frame(u, scratch);
        const pr = Spine.profile(u);
        for (let j = 0; j < nv; j++, k++) {
          const theta = (j / nv) * Math.PI * 2;
          const ru = hullRadial(u, theta);
          const [px, py] = U.superXY(theta, pr.rx * ru, pr.ry * ru, N_TOP, N_BOT);
          const sx = px, sy = py + pr.cy;
          sxs[k] = sx; sys[k] = sy; us[k] = u;
          // 静息位置
          positions[k * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
          positions[k * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
          positions[k * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
          // 顶点色：背 dark slate、侧蓝灰、腹浅灰；接缝压暗；斑驳噪声
          const upFrac = py / (pr.ry * ru + 0.001); // -1..1
          const seam = seamMask(u);
          let cr, cg, cb;
          if (upFrac > 0.25) { cr = 0.20; cg = 0.26; cb = 0.36; }        // 背
          else if (upFrac > -0.35) { cr = 0.30; cg = 0.36; cb = 0.44; }  // 侧
          else { cr = 0.52; cg = 0.55; cb = 0.56; }                      // 腹
          const mote = 0.85 + n(u * 17, theta * 3.3) * 0.3;
          const dk = 1 - seam * 0.55;
          colors[k * 4] = cr * mote * dk;
          colors[k * 4 + 1] = cg * mote * dk;
          colors[k * 4 + 2] = cb * mote * dk;
          colors[k * 4 + 3] = 1;
        }
      }
      for (let i = 0; i < nu - 1; i++) {
        for (let j = 0; j < nv; j++) {
          const j2 = (j + 1) % nv;
          const a = i * nv + j, b = i * nv + j2, c = (i + 1) * nv + j, d = (i + 1) * nv + j2;
          indices.push(a, c, b, b, c, d);
        }
      }
      B.VertexData.ComputeNormals(positions, indices, normals);
      const hull = new B.Mesh("whaleHull", scene);
      hull.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
      hull.setVerticesData(B.VertexBuffer.ColorKind, colors, true);
      hull.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
      hull.material = M.bodyBase;
      Skin.bindMesh(hull, positions, indices, normals, us, sxs, sys);
      hull.alwaysSelectAsActiveMesh = true; // 包围盒每帧失效

      /* ---------- 2. 腹褶（喉腹沟纹，纵向脊线） ---------- */
      const pu0 = 0.50, pu1 = 0.985;
      const pnu = 64, pnv = 46;
      const thA = Math.PI * 1.06, thB = Math.PI * 1.94;
      const pp = new Float32Array(pnu * pnv * 3);
      const pn = new Float32Array(pnu * pnv * 3);
      const pus = new Float32Array(pnu * pnv);
      const psx = new Float32Array(pnu * pnv);
      const psy = new Float32Array(pnu * pnv);
      const pc = new Float32Array(pnu * pnv * 4);
      const pi = [];
      k = 0;
      for (let i = 0; i < pnu; i++) {
        const tu = i / (pnu - 1);
        const u = U.lerp(pu0, pu1, tu);
        const f = Spine.frame(u, scratch);
        const pr = Spine.profile(u);
        const taper = U.smoothstep(0, 0.18, tu) * U.smoothstep(1, 0.82, tu); // 两端收口
        for (let j = 0; j < pnv; j++, k++) {
          const tv = j / (pnv - 1);
          const theta = U.lerp(thA, thB, tv);
          // 褶脊： circumferential 波纹 => 纵向脊线
          const ridge = Math.pow(Math.abs(Math.sin(theta * 4.6)), 0.75);
          const ru = 1.015 + 0.055 * taper * ridge - 0.02 * seamMask(u);
          const [px, py] = U.superXY(theta, pr.rx * ru, pr.ry * ru, 2.4, N_BOT);
          const sx = px, sy = py + pr.cy;
          psx[k] = sx; psy[k] = sy; pus[k] = u;
          pp[k * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
          pp[k * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
          pp[k * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
          const shade = 0.75 + ridge * 0.25;
          pc[k * 4] = 0.50 * shade; pc[k * 4 + 1] = 0.53 * shade; pc[k * 4 + 2] = 0.54 * shade; pc[k * 4 + 3] = 1;
        }
      }
      for (let i = 0; i < pnu - 1; i++) {
        for (let j = 0; j < pnv - 1; j++) {
          const a = i * pnv + j, b = a + 1, c = a + pnv, d = c + 1;
          pi.push(a, c, b, b, c, d);
        }
      }
      B.VertexData.ComputeNormals(pp, pi, pn);
      const belly = new B.Mesh("whaleBelly", scene);
      belly.setVerticesData(B.VertexBuffer.PositionKind, pp, true);
      belly.setVerticesData(B.VertexBuffer.ColorKind, pc, true);
      belly.setVerticesData(B.VertexBuffer.NormalKind, pn, true);
      belly.material = M.belly;
      Skin.bindMesh(belly, pp, pi, pn, pus, psx, psy);
      belly.alwaysSelectAsActiveMesh = true;

      return { hull, belly };
    },
  };

  WM.Body = Body;
})(window);