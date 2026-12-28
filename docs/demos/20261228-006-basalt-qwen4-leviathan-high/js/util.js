/* ============================================================
 * util.js — 数学与几何辅助工具
 * 机械鲸 (Leviathan Machina) 程序化建模基础库
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;

  const U = {
    clamp: (v, a, b) => (v < a ? a : v > b ? b : v),
    lerp: (a, b, t) => a + (b - a) * t,
    smoothstep: (a, b, x) => {
      const t = U.clamp((x - a) / (b - a), 0, 1);
      return t * t * (3 - 2 * t);
    },
    /* Catmull-Rom 标量插值 */
    catmull: (p0, p1, p2, p3, t) => {
      const t2 = t * t, t3 = t2 * t;
      return 0.5 * (2 * p1 + (p2 - p0) * t +
        (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
        (3 * p1 - p0 - 3 * p2 + p3) * t3);
    },
    /* 通过控制点的一维插值表：pts = [[x,y],...] 按 x 升序 */
    tableInterp(pts, x) {
      const n = pts.length;
      if (x <= pts[0][0]) return U.catmull(pts[0][1], pts[0][1], pts[1][1], pts[2][1], 0);
      if (x >= pts[n - 1][0]) return U.catmull(pts[n - 3][1], pts[n - 1][1], pts[n - 1][1], pts[n - 1][1], 0);
      let i = 0;
      while (i < n - 2 && pts[i + 1][0] < x) i++;
      const t = (x - pts[i][0]) / (pts[i + 1][0] - pts[i][0]);
      const p0 = pts[Math.max(0, i - 1)][1], p1 = pts[i][1],
        p2 = pts[i + 1][1], p3 = pts[Math.min(n - 1, i + 2)][1];
      return U.catmull(p0, p1, p2, p3, t);
    },
    /* 超椭圆截面参数化：theta 0=右侧 90°=顶部 */
    superXY: (theta, a, b, nTop, nBot) => {
      const c = Math.cos(theta), s = Math.sin(theta);
      const n = s >= 0 ? nTop : nBot;
      const e = 2 / n;
      const x = a * Math.sign(c) * Math.pow(Math.abs(c), e);
      const y = b * Math.sign(s) * Math.pow(Math.abs(s), e);
      return [x, y];
    },
    /* 平行传输帧：沿曲线计算无扭转的 (tangent, up, side) */
    parallelTransportFrames(points) {
      const n = points.length;
      const tan = [], up = [], side = [];
      for (let i = 0; i < n; i++) {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
        let t = b.subtract(a); t.normalize();
        tan.push(t);
      }
      // 初始 up：选一个不与首切线平行的参考向量并投影
      let ref = new B.Vector3(0, 1, 0);
      if (Math.abs(B.Vector3.Dot(ref, tan[0])) > 0.9) ref = new B.Vector3(0, 0, 1);
      let u = ref.subtract(tan[0].scale(B.Vector3.Dot(ref, tan[0]))).normalize();
      for (let i = 0; i < n; i++) {
        if (i > 0) {
          // 将上一帧的 up 投影到当前法平面
          const d = B.Vector3.Dot(u, tan[i]);
          u = u.subtract(tan[i].scale(d)).normalize();
        }
        up.push(u.clone());
        side.push(B.Vector3.Cross(tan[i], u).normalize());
      }
      return { tan, up, side };
    },
    /* 由基向量构造四元数（列 = x,y,z 轴）；此 Babylon 构建只有 FromXYZAxesToRef */
    _quatScratch: null,
    quatFromAxes(x, y, z) {
      if (!this._quatScratch) this._quatScratch = B.Matrix.Identity();
      B.Matrix.FromXYZAxesToRef(x, y, z, this._quatScratch);
      return B.Quaternion.FromRotationMatrix(this._quatScratch);
    },
    /* 确定性伪随机（可复现的“随机”细节） */
    rng(seed) {
      let s = seed >>> 0;
      return function () {
        s = (s * 1664525 + 1013904223) >>> 0;
        return s / 4294967296;
      };
    },
    /* 二维值噪声（程序化纹理用） */
    makeNoise2D(seed) {
      const rand = U.rng(seed);
      const P = new Float32Array(256 * 256);
      for (let i = 0; i < P.length; i++) P[i] = rand();
      const at = (x, y) => P[((y & 255) << 8) | (x & 255)];
      return function (x, y) {
        const xi = Math.floor(x), yi = Math.floor(y);
        const xf = x - xi, yf = y - yi;
        const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
        const a = at(xi, yi), b = at(xi + 1, yi), c = at(xi, yi + 1), d = at(xi + 1, yi + 1);
        return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
      };
    },
    fbm(noise, x, y, oct, lac, gain) {
      let amp = 1, freq = 1, sum = 0, norm = 0;
      for (let i = 0; i < oct; i++) {
        sum += amp * noise(x * freq, y * freq);
        norm += amp;
        amp *= gain; freq *= lac;
      }
      return sum / norm;
    },
    /* 合并一批网格并保留顶点色；返回合并结果 */
    mergeMeshes(meshes, name, disposeSource) {
      const valid = meshes.filter(m => m && m.getTotalVertices() > 0);
      if (!valid.length) return null;
      const merged = B.Mesh.MergeMeshes(valid, disposeSource !== false, undefined, false, false);
      if (merged) merged.name = name;
      return merged;
    },
    /* 由 VertexData 组创建临时网格 */
    meshFromVertexData(name, scene, vd) {
      const m = new B.Mesh(name, scene);
      vd.applyToMesh(m, true);
      return m;
    },
    /* 沿法线方向挤出带厚度的曲面补丁 */
  };

  WM.U = U;
})(window);