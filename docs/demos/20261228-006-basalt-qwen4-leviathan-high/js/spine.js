/* ============================================================
 * spine.js — 脊柱曲线与逐帧行波变形
 * 整条鲸鱼的运动学基础：静息姿态曲线 + 行进波 + 浮沉/俯仰
 * 所有几何体通过 (u, sx, sy) 参数绑定到脊柱框架上
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;

  const UMIN = -0.34, UMAX = 1.16;
  const N = 300; // 采样数

  /* 静息脊柱控制点：u=0 尾鳍根部，u=1 吻端。x 主轴（头在 +x），y 上 */
  const CTRL = [
    [-0.34, -10.2, 0.34, 0],
    [-0.12, -7.6, 0.06, 0],
    [0.00, -6.8, 0.00, 0],
    [0.10, -5.6, 0.05, 0],
    [0.25, -3.5, 0.18, 0],
    [0.45, -0.8, 0.28, 0],
    [0.62, 1.8, 0.15, 0],
    [0.78, 4.0, -0.12, 0],
    [0.90, 5.6, -0.38, 0],
    [1.00, 7.0, -0.62, 0],
    [1.16, 8.3, -0.85, 0],
  ];

  /* 身体半径剖面（座头鲸体型）：u -> [半宽 rx, 半高 ry, 截面中心偏移 cy] */
  const PROFILE = [
    [0.00, 0.10, 0.13, 0.00],
    [0.08, 0.20, 0.24, 0.00],
    [0.18, 0.48, 0.58, 0.02],
    [0.35, 0.98, 1.18, 0.06],
    [0.50, 1.16, 1.36, 0.08],
    [0.62, 1.08, 1.28, 0.06],
    [0.74, 0.98, 1.12, -0.02],
    [0.84, 1.02, 1.06, -0.12],
    [0.92, 0.86, 0.88, -0.18],
    [1.00, 0.30, 0.34, -0.24],
  ];

  function crPoint(u, comp) {
    // 在 CTRL 上做 Catmull-Rom
    const n = CTRL.length;
    if (u <= CTRL[0][0]) return CTRL[0][comp];
    if (u >= CTRL[n - 1][0]) return CTRL[n - 1][comp];
    let i = 0;
    while (i < n - 2 && CTRL[i + 1][0] < u) i++;
    const t = (u - CTRL[i][0]) / (CTRL[i + 1][0] - CTRL[i][0]);
    const p0 = CTRL[Math.max(0, i - 1)][comp], p1 = CTRL[i][comp],
      p2 = CTRL[i + 1][comp], p3 = Math.min(n - 1, i + 2) === i + 1 ? CTRL[i + 1][comp] : CTRL[i + 2][comp];
    return U.catmull(p0, p1, p2, p3, t);
  }

  const Spine = {
    UMIN, UMAX, N,
    // 静息数组
    restPos: [], restTan: [], restUp: [], restSide: [],
    // 变形后数组（每帧更新）
    pos: [], tan: [], up: [], side: [],
    // 运动状态（供其他模块查询）
    wavePhase: 0,

    build() {
      const pts = [];
      for (let i = 0; i < N; i++) {
        const u = UMIN + (i / (N - 1)) * (UMAX - UMIN);
        pts.push(new B.Vector3(crPoint(u, 1), crPoint(u, 2), crPoint(u, 3)));
      }
      this.restPos = pts;
      const f = U.parallelTransportFrames(pts);
      this.restTan = f.tan; this.restUp = f.up; this.restSide = f.side;
      // 初始化变形数组为静息值
      this.pos = pts.map(p => p.clone());
      this.tan = f.tan.map(v => v.clone());
      this.up = f.up.map(v => v.clone());
      this.side = f.side.map(v => v.clone());
    },

    /* 采样索引与局部参数 */
    _idx(u) {
      let t = (u - UMIN) / (UMAX - UMIN);
      t = U.clamp(t, 0, 1);
      const fi = t * (N - 1);
      const i0 = Math.min(N - 2, Math.floor(fi));
      return { i0, f: fi - i0 };
    },

    /* 行波参数：横向摆动幅度剖面（头静尾动） */
    _ampSide(u) {
      const tail = U.smoothstep(0.55, -0.30, u);
      return 0.05 + 0.60 * Math.pow(tail, 1.5);
    },

    /* 每帧更新变形脊柱 */
    update(t) {
      const k = Math.PI * 2 * 1.15;      // 空间频率：全长约 1.15 个波长
      const w = 2.1;                       // 时间频率
      this.wavePhase = w * t;
      const heave = 0.16 * Math.sin(0.55 * t);
      const pitch = 0.035 * Math.sin(0.55 * t + 1.1);
      const P = this.pos, RT = this.restTan;
      for (let i = 0; i < N; i++) {
        const u = UMIN + (i / (N - 1)) * (UMAX - UMIN);
        const rp = this.restPos[i];
        const ru = this.restUp[i], rs = this.restSide[i];
        const ph = k * u + w * t;
        const aS = this._ampSide(u);
        const aV = 0.14 * Math.pow(U.smoothstep(0.55, -0.30, u), 1.5) + 0.02;
        const lat = aS * Math.sin(ph);
        const ver = aV * Math.sin(ph + 1.25) + heave + pitch * (u - 0.42) * 13;
        P[i].set(
          rp.x + rs.x * lat + ru.x * ver,
          rp.y + rs.y * lat + ru.y * ver,
          rp.z + rs.z * lat + ru.z * ver
        );
      }
      // 重算切线（有限差分），up/side 由静息帧投影修正
      const T = this.tan, UP = this.up, SD = this.side;
      for (let i = 0; i < N; i++) {
        const a = P[Math.max(0, i - 1)], b = P[Math.min(N - 1, i + 1)];
        b.subtractToRef(a, T[i]); T[i].normalize();
        const d = B.Vector3.Dot(this.restUp[i], T[i]);
        UP[i].copyFrom(this.restUp[i]).subtractInPlace(T[i].scale(d)); UP[i].normalize();
        B.Vector3.CrossToRef(T[i], UP[i], SD[i]); SD[i].normalize();
      }
    },

    /* 插值取当前帧（写入 scratch，避免 GC） */
    frame(u, scratch) {
      const { i0, f } = this._idx(u);
      const i1 = i0 + 1;
      const s = scratch || { p: new B.Vector3(), t: new B.Vector3(), up: new B.Vector3(), side: new B.Vector3() };
      B.Vector3.LerpToRef(this.pos[i0], this.pos[i1], f, s.p);
      B.Vector3.LerpToRef(this.tan[i0], this.tan[i1], f, s.t); s.t.normalize();
      B.Vector3.LerpToRef(this.up[i0], this.up[i1], f, s.up); s.up.normalize();
      B.Vector3.LerpToRef(this.side[i0], this.side[i1], f, s.side); s.side.normalize();
      return s;
    },

    /* 表面点：u 沿脊柱，theta 环绕角（0=右舷水平, 90°=背），rOut 沿截面外法线偏移 */
    surfacePoint(u, theta, rScale, rOut, scratch) {
      const f = this.frame(u, scratch);
      const pr = Spine.profile(u);
      const a = pr.rx * rScale, b = pr.ry * rScale;
      const e = 0.004;
      const [px, py] = U.superXY(theta, a, b, 2.05, 2.9);
      const [px2, py2] = U.superXY(theta + e, a, b, 2.05, 2.9);
      const [px1, py1] = U.superXY(theta - e, a, b, 2.05, 2.9);
      let tx = px2 - px1, ty = py2 - py1;
      const tl = Math.hypot(tx, ty) || 1; tx /= tl; ty /= tl;
      const nx = ty, ny = -tx; // 外法线（截面逆时针参数化 => 取右侧法线）
      const ro = rOut || 0;
      const p = f.p
        .add(f.side.scale(px + nx * ro))
        .add(f.up.scale(py + pr.cy + ny * ro));
      return { f, p, px, py, nx, ny, tx, ty };
    },

    /* 半径剖面查询 */
    profile(u) {
      return {
        rx: U.tableInterp(PROFILE, u),
        ry: U.tableInterp(PROFILE.map(p => [p[0], p[2]]), u),
        cy: U.tableInterp(PROFILE.map(p => [p[0], p[3]]), u),
      };
    },
  };

  WM.Spine = Spine;
})(window);