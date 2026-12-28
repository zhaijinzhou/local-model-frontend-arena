/* ============================================================
 * 机械鲸 Machaena Cetus — utils.js
 * 数学 / 噪声 / 曲线 / 帧 / 几何构建器（全部程序化，无外部资产）
 * ============================================================ */
"use strict";
window.MW = window.MW || {};

(function () {
  const V3 = BABYLON.Vector3;
  const C3 = BABYLON.Color3;

  // ---------- 基础数学 ----------
  const U = {
    TAU: Math.PI * 2,
    DEG: Math.PI / 180,
    lerp: (a, b, t) => a + (b - a) * t,
    clamp: (x, a, b) => (x < a ? a : x > b ? b : x),
    clamp01: (x) => (x < 0 ? 0 : x > 1 ? 1 : x),
    smoothstep: (a, b, x) => { const t = U.clamp01((x - a) / (b - a)); return t * t * (3 - 2 * t); },
    mix: (a, b, t) => a + (b - a) * t,
    // 高斯凸起
    gauss: (x, mu, sig) => Math.exp(-((x - mu) * (x - mu)) / (2 * sig * sig)),
    // 可复现随机
    rng(seed) {
      let s = seed >>> 0;
      return function () {
        s = (s + 0x6D2B79F5) >>> 0;
        let t = s;
        t = Math.imul(t ^ (t >>> 15), t | 1);
        t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
    },
    // ---------- 值噪声 ----------
    hash2(x, y) {
      let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263);
      h = Math.imul(h ^ (h >>> 13), 1274126177);
      return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
    },
    noise2(x, y) {
      const xi = Math.floor(x), yi = Math.floor(y);
      const xf = x - xi, yf = y - yi;
      const u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
      const a = U.hash2(xi, yi), b = U.hash2(xi + 1, yi), c = U.hash2(xi, yi + 1), d = U.hash2(xi + 1, yi + 1);
      return U.lerp(U.lerp(a, b, u), U.lerp(c, d, u), v);
    },
    fbm2(x, y, oct = 4, lac = 2.03, gn = 2.01) {
      let a = 0.5, s = 0, f = 1, n = 0;
      for (let i = 0; i < oct; i++) { s += a * U.noise2(x * f, y * f); n += a; a *= gn; f *= lac; }
      return s / n;
    },
    // ---------- Catmull-Rom ----------
    // pts: [[x,y,z],...] 返回 f(t) t∈[0,1] 均布参数化
    catmull(pts) {
      const n = pts.length;
      const P = (i) => pts[U.clamp(i, 0, n - 1)];
      return function (t) {
        const f = U.clamp01(t) * (n - 1);
        const i = Math.min(Math.floor(f), n - 2);
        const u = f - i;
        const p0 = P(i - 1), p1 = P(i), p2 = P(i + 1), p3 = P(i + 2);
        const u2 = u * u, u3 = u2 * u;
        const out = [0, 0, 0];
        for (let k = 0; k < 3; k++) {
          out[k] = 0.5 * ((2 * p1[k]) + (-p0[k] + p2[k]) * u +
            (2 * p0[k] - 5 * p1[k] + 4 * p2[k] - p3[k]) * u2 +
            (-p0[k] + 3 * p1[k] - 3 * p2[k] + p3[k]) * u3);
        }
        return out;
      };
    },
    // 标量版（用于剖面参数随 t 变化）
    curve1(ts, vals) {
      return function (t) {
        const n = ts.length;
        const f = U.clamp01(t) * (n - 1);
        const i = Math.min(Math.floor(f), n - 2);
        const u = f - i;
        const p0 = vals[Math.max(0, i - 1)], p1 = vals[i], p2 = vals[i + 1], p3 = vals[Math.min(n - 1, i + 2)];
        const u2 = u * u, u3 = u2 * u;
        return 0.5 * ((2 * p1) + (-p0 + p2) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u2 + (-p0 + 3 * p1 - 3 * p2 + p3) * u3);
      };
    },
    // ---------- 平行传输帧 ----------
    // 输入采样点数组（Vector3[]），输出 {pos,tan,nor,bin}[]
    frames(points) {
      const n = points.length;
      const out = [];
      let N = null;
      for (let i = 0; i < n; i++) {
        const a = points[Math.max(0, i - 1)], b = points[Math.min(n - 1, i + 1)];
        const T = b.subtract(a); T.normalize();
        if (!N) {
          N = V3.Cross(T, V3.Up());
          if (N.lengthSquared() < 1e-6) N = V3.Cross(T, V3.Right());
          N.normalize();
        } else {
          // 投影去切向分量，避免扭曲
          N = N.subtract(T.scale(V3.Dot(N, T)));
          if (N.lengthSquared() < 1e-8) { N = V3.Cross(T, V3.Right()); }
          N.normalize();
        }
        const B = V3.Cross(T, N).normalize(); // 左侧方向
        out.push({ pos: points[i].clone(), tan: T, nor: N, bin: B });
      }
      return out;
    },
    // 在帧数组上按 t∈[0,1] 插值（线性插值 + 归一化）
    sampleFrames(fr, t) {
      const n = fr.length;
      const f = U.clamp01(t) * (n - 1);
      const i = Math.min(Math.floor(f), n - 2);
      const u = f - i;
      const A = fr[i], B = fr[i + 1];
      const pos = V3.Lerp(A.pos, B.pos, u);
      const nor = V3.Lerp(A.nor, B.nor, u); nor.normalize();
      const tan = V3.Lerp(A.tan, B.tan, u); tan.normalize();
      const bin = V3.Cross(tan, nor).normalize();
      return { pos, tan, nor, bin };
    },
    // 由正交基 (x,y,z) 构造四元数
    quatFromBasis(x, y, z) {
      const m = BABYLON.Matrix.FromValues(
        x.x, x.y, x.z, 0,
        y.x, y.y, y.z, 0,
        z.x, z.y, z.z, 0,
        0, 0, 0, 1);
      return BABYLON.Quaternion.FromRotationMatrix(m);
    },
    // Rodrigues 旋转：p 绕 axis（过 point）旋转 ang
    rotateAround(p, point, axis, ang, out) {
      const c = Math.cos(ang), s = Math.sin(ang);
      const v = p.subtract(point);
      const k = axis;
      // v*c + (k×v)*s + k*(k·v)*(1-c)
      const kv = V3.Cross(k, v);
      const kd = k.scale(V3.Dot(k, v));
      out.copyFromFloats(
        point.x + v.x * c + kv.x * s + kd.x * (1 - c),
        point.y + v.y * c + kv.y * s + kd.y * (1 - c),
        point.z + v.z * c + kv.z * s + kd.z * (1 - c));
      return out;
    }
  };
  MW.U = U;

  // ============================================================
  // 几何构建器 G
  //  全部输出 BABYLON.VertexData 或 Mesh；支持 per-vertex 参数记录，
  //  以便变形系统逐帧重算（见 Deform）。
  // ============================================================
  const G = {};

  // 通用：由 (nu × nv) 参数网格构建带厚度的壳体
  // fnU(i, j, out) -> 写入 outer 面位置；inner 面 = outer 沿法向 -thick
  // 返回 BABYLON.VertexData（outer+inner+rim 拓扑；遵循文件头契约：G.* 全部输出 VertexData 或 Mesh）
  // 拓扑：outer 网格 + inner 网格 + 四周 rim 壁
  G.shellFromGrid = function (nu, nv, fnU, opts) {
    opts = opts || {};
    const thick = opts.thick !== undefined ? opts.thick : 0.1;
    const bevel = opts.bevel !== undefined ? opts.bevel : 0;
    const wrapU = !!opts.wrapU;   // U 方向闭合（环带）
    const wrapV = !!opts.wrapV;   // V 方向闭合
    const cols = wrapU ? nu : nu + 1;
    const rows = wrapV ? nv : nv + 1;
    const vCount = cols * rows * 2; // outer + inner
    const pos = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const colors = new Float32Array(vCount * 4);
    const idx = [];
    const tmp = new V3(0, 0, 0);
    const tmp2 = new V3(0, 0, 0);
    const tmp3 = new V3(0, 0, 0);

    // outer 面
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        fnU(i / nu, j / nv, tmp);
        const k = (i * rows + j) * 3;
        pos[k] = tmp.x; pos[k + 1] = tmp.y; pos[k + 2] = tmp.z;
        const ku = (i * rows + j) * 2;
        uvs[ku] = i / (cols - 1); uvs[ku + 1] = j / (rows - 1);
      }
    }
    // inner 面（先占位，之后用法线推）
    // 索引：outer quads
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const i2 = (i + 1) % cols, j2 = (j + 1) % rows;
        const a = i * rows + j, b = i2 * rows + j, c = i2 * rows + j2, d = i * rows + j2;
        idx.push(a, b, d, b, c, d);
      }
    }
    // 首遍法线：只用 outer quads 计算（此时 inner 顶点未写入、rim 未连接，避免零顶点污染）
    const nrm = new Float32Array(vCount * 3);
    BABYLON.VertexData.ComputeNormals(pos, idx.slice(), nrm);
    // inner = outer - normal*thick（仅对 inner 顶点写入位置）
    const off = cols * rows;
    for (let v = 0; v < cols * rows; v++) {
      const k = v * 3;
      pos[(v + off) * 3] = pos[k] - nrm[k] * thick;
      pos[(v + off) * 3 + 1] = pos[k + 1] - nrm[k + 1] * thick;
      pos[(v + off) * 3 + 2] = pos[k + 2] - nrm[k + 2] * thick;
      // inner uv 复用
      uvs[(v + off) * 2] = uvs[v * 2]; uvs[(v + off) * 2 + 1] = uvs[v * 2 + 1];
    }
    // inner quads（反向）
    for (let i = 0; i < nu; i++) {
      for (let j = 0; j < nv; j++) {
        const i2 = (i + 1) % cols, j2 = (j + 1) % rows;
        const a = off + i * rows + j, b = off + i2 * rows + j, c = off + i2 * rows + j2, d = off + i * rows + j2;
        idx.push(a, d, b, b, d, c);
      }
    }
    // rim 壁（连接 outer 与 inner 的边界）
    function rimQuad(o1, o2) {
      // o1,o2: outer 顶点索引（顺序沿边界）
      const i1 = o1, i2 = o2;
      idx.push(i1, i1 + off, i2, i2, i1 + off, i2 + off);
    }
    // rim 绕序约定（与外皮一致，法向朝壳外）：rimQuad(o1,o2) 中 o1→o2 沿边界方向，
    // Babylon ComputeNormals 面法向 = cross(p2−p0, p1−p0)，外皮 (a,b,d) 绕序给出
    // nrm ∝ T_v×T_u；由此推得：沿 +i/−i 的边界（j=0/j=rows−1 边）o1→o2 沿 +i/−i 即正确，
    // 沿 j 的边界（i=0/i=cols−1 边）o1→o2 须沿 −j/+j 才朝外。
    // 注意分支条件：j 方向边界（j=0/j=rows−1 边）在 wrapV=false 时才存在；
    // i 方向边界（i=0/i=cols−1 边）在 wrapU=false 时才存在。
    if (!wrapV) {
      // j=0 边 与 j=rows-1 边（沿 i 方向）
      for (let i = 0; i < cols - 1; i++) {
        rimQuad(i * rows + 0, (i + 1) * rows + 0);
        rimQuad((i + 1) * rows + (rows - 1), i * rows + (rows - 1));
      }
    }
    if (!wrapU) {
      // i=0 边 与 i=cols-1 边（沿 j 方向；o1→o2 方向与沿 i 边界相反才朝外）
      for (let j = 0; j < rows - 1; j++) {
        rimQuad(0 * rows + j + 1, 0 * rows + j);
        rimQuad((cols - 1) * rows + j, (cols - 1) * rows + j + 1);
      }
    }

    // 重算法线（含 rim）
    BABYLON.VertexData.ComputeNormals(pos, idx, nrm);

    // 顶点色（可选回调；附带网格坐标 i/j 与维度，供按位置着色）
    if (opts.colorFn) {
      for (let v = 0; v < vCount; v++) {
        const kk = v >= off ? v - off : v;
        opts.colorFn(v, v >= off, colors, Math.floor(kk / rows), kk % rows, nu, nv, off);
      }
    } else {
      for (let v = 0; v < vCount; v++) { colors[v * 4] = colors[v * 4 + 1] = colors[v * 4 + 2] = 1; colors[v * 4 + 3] = 1; }
    }

    const vd = new BABYLON.VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = nrm; vd.uvs = uvs; vd.colors = colors;
    return vd;
  };

  // 管/杆：沿路径的圆管（自定义 UV：u 沿路径）
  G.tube = function (path, radiusFn, radialSeg, capStart, capEnd) {
    radialSeg = radialSeg || 8;
    capStart = capStart !== false; capEnd = capEnd !== false;
    const n = path.length;
    // 平行传输圆
    const rings = [];
    let ref = null;
    for (let i = 0; i < n; i++) {
      const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)];
      const T = b.subtract(a).normalize();
      if (!ref) {
        ref = Math.abs(T.y) < 0.9 ? V3.Up() : V3.Right();
      }
      let X = V3.Cross(ref, T); if (X.lengthSquared() < 1e-8) X = V3.Cross(V3.Right(), T); X.normalize();
      const Y = V3.Cross(T, X).normalize();
      ref = Y.clone();
      rings.push({ c: path[i], T, X, Y });
    }
    const cols = n, rows = radialSeg + 1;
    // 每个端盖 = 1 中心顶点 + (radialSeg+1) 环顶点（环含 j=radialSeg 重复缝顶点）；
    // 旧版只预留 radialSeg+1 → 环写入每盖越界 1 顶点，typed array 静默丢弃越界写
    // → 末端环最后一顶点丢失 → 端盖扇面 2 个 NaN 三角形。
    const vCount = cols * rows + (capStart ? radialSeg + 2 : 0) + (capEnd ? radialSeg + 2 : 0);
    const pos = new Float32Array(vCount * 3);
    const uvs = new Float32Array(vCount * 2);
    const idx = [];
    let vi = 0;
    const tmp = new V3(0, 0, 0);
    for (let i = 0; i < cols; i++) {
      const r = rings[i];
      const rad = typeof radiusFn === "function" ? radiusFn(i / (cols - 1)) : (typeof radiusFn === "number" ? radiusFn : 0.05);
      const rr = typeof rad === "number" ? rad : 0.05;
      for (let j = 0; j < rows; j++) {
        const a = (j / radialSeg) * U.TAU;
        tmp.copyFrom(r.c).addInPlace(r.X.scale(Math.cos(a) * rr)).addInPlace(r.Y.scale(Math.sin(a) * rr));
        pos[vi * 3] = tmp.x; pos[vi * 3 + 1] = tmp.y; pos[vi * 3 + 2] = tmp.z;
        uvs[vi * 2] = i / (cols - 1) * 6; uvs[vi * 2 + 1] = j / radialSeg;
        vi++;
      }
    }
    for (let i = 0; i < cols - 1; i++) {
      for (let j = 0; j < radialSeg; j++) {
        const a = i * rows + j, b = (i + 1) * rows + j, c = (i + 1) * rows + j + 1, d = i * rows + j + 1;
        idx.push(a, b, d, b, c, d);
      }
    }
    // 端盖
    function addCap(ri, flip) {
      const r = rings[ri];
      const rad = typeof radiusFn === "function" ? radiusFn(ri / (cols - 1)) : (typeof radiusFn === "number" ? radiusFn : 0.05);
      const rr = typeof rad === "number" ? rad : 0.05;
      const centerIdx = vi;
      tmp.copyFrom(r.c);
      pos[vi * 3] = tmp.x; pos[vi * 3 + 1] = tmp.y; pos[vi * 3 + 2] = tmp.z;
      uvs[vi * 2] = 0.5; uvs[vi * 2 + 1] = 0.5; vi++;
      const ringStart = vi;
      for (let j = 0; j <= radialSeg; j++) {
        const a = (j / radialSeg) * U.TAU;
        tmp.copyFrom(r.c).addInPlace(r.X.scale(Math.cos(a) * rr)).addInPlace(r.Y.scale(Math.sin(a) * rr));
        pos[vi * 3] = tmp.x; pos[vi * 3 + 1] = tmp.y; pos[vi * 3 + 2] = tmp.z;
        uvs[vi * 2] = 0.5 + 0.5 * Math.cos(a); uvs[vi * 2 + 1] = 0.5 + 0.5 * Math.sin(a);
        vi++;
      }
      for (let j = 0; j < radialSeg; j++) {
        if (flip) idx.push(centerIdx, ringStart + j + 1, ringStart + j);
        else idx.push(centerIdx, ringStart + j, ringStart + j + 1);
      }
    }
    // 端盖绕序（库约定 σ=−1：正确 ⟺ dot(mc, outward) < 0，mc = cross(p1−p0, p2−p0)）：
    // 扇面 (center, j, j+1) 在起始盖处 mc ∥ +T（T 沿路径指向），起始盖 outward = −T → dot < 0 → flip=false；
    // 末端盖 outward = +T 需反向 → flip=true。旧版恰反（start=true/end=false）→ 两端盖 inside-out，
    // 实测 14/14 有效端盖三角形全错（见 verify-winding.mjs T2 基线）。
    if (capStart) addCap(0, false);
    if (capEnd) addCap(cols - 1, true);

    const nrm = new Float32Array(vCount * 3);
    BABYLON.VertexData.ComputeNormals(pos, idx, nrm);
    const colors = new Float32Array(vCount * 4).fill(1);
    const vd = new BABYLON.VertexData();
    vd.positions = pos; vd.indices = idx; vd.normals = nrm; vd.uvs = uvs; vd.colors = colors;
    return vd;
  };

  // 齿轮原型（merge 后返回 Mesh 几何数据：positions/indices/normals/uvs）
  G.gearVD = function (opts) {
    const r = opts.r || 0.5, teeth = opts.teeth || 12, th = opts.thick || 0.12;
    const holeR = opts.holeR !== undefined ? opts.holeR : r * 0.22;
    const toothH = opts.toothH !== undefined ? opts.toothH : r * 0.16;
    const parts = [];
    // 轮体
    const body = BABYLON.MeshBuilder.CreateCylinder("gb", { diameter: r * 2, height: th, tessellation: Math.max(16, teeth * 2) }, null);
    parts.push(body);
    // 齿
    for (let i = 0; i < teeth; i++) {
      const a = (i / teeth) * U.TAU;
      const tooth = BABYLON.MeshBuilder.CreateBox("gt", { width: r * 0.24, height: th, depth: toothH * 1.6 }, null);
      tooth.position.set(Math.cos(a) * (r + toothH * 0.45), 0, Math.sin(a) * (r + toothH * 0.45));
      tooth.rotation.y = -a;
      parts.push(tooth);
    }
    // 轮毂
    const hub = BABYLON.MeshBuilder.CreateCylinder("gh", { diameter: holeR * 2.9, height: th * 1.7, tessellation: 16 }, null);
    parts.push(hub);
    // 辐条
    const spokes = opts.spokes !== undefined ? opts.spokes : (r > 0.3 ? 5 : 0);
    for (let i = 0; i < spokes; i++) {
      const a = (i / spokes) * Math.PI; // 半圈跨度覆盖直径
      const sp = BABYLON.MeshBuilder.CreateBox("gs", { width: r * 1.7, height: th * 0.55, depth: r * 0.13 }, null);
      sp.rotation.y = a;
      parts.push(sp);
    }
    const merged = BABYLON.Mesh.MergeMeshes(parts, true, true, undefined, false, false);
    merged.refreshBoundingInfo();
    // 提取为 VertexData 以便复用为原型
    const vd = BABYLON.VertexData.ExtractFromMesh(merged);
    merged.dispose();
    return vd;
  };

  // 由 VertexData 建 mesh 的快捷方式
  G.mesh = function (name, vd, scene, mat, updatable) {
    const m = new BABYLON.Mesh(name, scene);
    vd.applyToMesh(m, !!updatable);
    if (mat) m.material = mat;
    return m;
  };

  // 圆角矩形轮廓（2D -> Vector3(x, 0, y)），用于尾鳍/鳍平面形状
  G.roundedRectPath = function (w, h, r, seg) {
    seg = seg || 6;
    const pts = [];
    const hw = w / 2 - r, hh = h / 2 - r;
    const corners = [[hw, hh, 0], [-hw, hh, Math.PI / 2], [-hw, -hh, Math.PI], [hw, -hh, Math.PI * 1.5]];
    for (const [cx, cy, a0] of corners) {
      for (let i = 0; i <= seg; i++) {
        const a = a0 + (i / seg) * (Math.PI / 2);
        pts.push(new V3(cx + Math.cos(a) * r, 0, cy + Math.sin(a) * r));
      }
    }
    pts.push(pts[0].clone());
    return pts;
  };

  MW.G = G;
})();
