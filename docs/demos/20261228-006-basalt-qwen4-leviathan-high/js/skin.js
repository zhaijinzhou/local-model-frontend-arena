/* ============================================================
 * skin.js — 脊柱蒙皮绑定系统
 * 两种绑定：
 *  1) bindMesh  —— 逐顶点 (u, sx, sy) 参数，每帧重算位置与法线
 *  2) bindNode  —— TransformNode 锚定到 (u, theta, rOut)，随脊柱运动
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const Spine = WM.Spine;

  const Skin = {
    bindings: [],
    nodeBindings: [],
    _scratch: null,

    update(t) {
      const sc = this._scratch || (this._scratch = {
        p: new B.Vector3(), t: new B.Vector3(), up: new B.Vector3(), side: new B.Vector3(),
      });
      // 网格绑定
      for (let bi = 0; bi < this.bindings.length; bi++) {
        const bd = this.bindings[bi];
        const mesh = bd.mesh;
        const pos = bd.positions, us = bd.us, sxs = bd.sxs, sys = bd.sys;
        const nV = us.length;
        const flex = bd.flex;
        for (let i = 0; i < nV; i++) {
          const f = Spine.frame(us[i], sc);
          let sx = sxs[i], sy = sys[i];
          if (flex) { flex(i, us[i], sx, sy, t, outFlex); sx += outFlex.x; sy += outFlex.y; }
          pos[i * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
          pos[i * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
          pos[i * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
        }
        mesh.updateVerticesData(B.VertexBuffer.PositionKind, pos, false, false);
        if (bd.recomputeNormals !== false) {
          B.VertexData.ComputeNormals(pos, bd.indices, bd.normals);
          mesh.updateVerticesData(B.VertexBuffer.NormalKind, bd.normals, false, false);
        }
      }
      // 节点绑定
      for (let ni = 0; ni < this.nodeBindings.length; ni++) {
        const nb = this.nodeBindings[ni];
        const f = Spine.frame(nb.u, sc);
        if (nb.mode === "surface") {
          const pr = Spine.profile(nb.u);
          const a = pr.rx * (nb.rScale || 1), b = pr.ry * (nb.rScale || 1);
          const th = nb.theta;
          const [px, py] = U.superXY(th, a, b, 2.05, 2.9);
          const e = 0.004;
          const [px2, py2] = U.superXY(th + e, a, b, 2.05, 2.9);
          const [px1, py1] = U.superXY(th - e, a, b, 2.05, 2.9);
          let tx = px2 - px1, ty = py2 - py1;
          const tl = Math.hypot(tx, ty) || 1;
          const nx = ty / tl, ny = -tx / tl;
          nb.node.position.set(
            f.p.x + f.side.x * (px + nx * (nb.rOut || 0)) + f.up.x * (py + pr.cy + ny * (nb.rOut || 0)),
            f.p.y + f.side.y * (px + nx * (nb.rOut || 0)) + f.up.y * (py + pr.cy + ny * (nb.rOut || 0)),
            f.p.z + f.side.z * (px + nx * (nb.rOut || 0)) + f.up.z * (py + pr.cy + ny * (nb.rOut || 0))
          );
          if (nb.align) {
            // z 轴 = 表面外法线，x 轴 = 切线，y = 交叉
            const nz = f.side.scale(nx).add(f.up.scale(ny)).normalize();
            const nt = f.side.scale(tx / tl).add(f.up.scale(ty / tl)).normalize();
            const nyv = B.Vector3.Cross(nz, nt).normalize();
            nb.node.rotationQuaternion = U.quatFromAxes(nt, nyv, nz);
          }
        } else {
          // 轴向模式：节点位于脊柱线上偏移
          nb.node.position.copyFrom(f.p);
          if (nb.offset) nb.node.position.addInPlace(f.side.scale(nb.offset.x || 0).add(f.up.scale(nb.offset.y || 0)));
          if (nb.align) nb.node.rotationQuaternion = U.quatFromAxes(f.side, f.up, f.t);
        }
      }
    },

    /* 注册网格绑定。positions/us/sxs/sys 为 Float32Array/数组 */
    bindMesh(mesh, positions, indices, normals, us, sxs, sys, opts) {
      opts = opts || {};
      mesh.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
      if (normals) mesh.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
      if (indices && indices.length) mesh.setIndices(indices);
      this.bindings.push({
        mesh,
        positions,
        indices: indices instanceof Int32Array || indices instanceof Uint32Array ? indices : new Uint32Array(indices),
        normals: normals || new Float32Array(positions.length),
        us: us instanceof Float32Array ? us : Float32Array.from(us),
        sxs: sxs instanceof Float32Array ? sxs : Float32Array.from(sxs),
        sys: sys instanceof Float32Array ? sys : Float32Array.from(sys),
        flex: opts.flex || null,
        recomputeNormals: opts.recomputeNormals !== false,
      });
    },

    /* 注册节点绑定：surface 模式贴体表，axis 模式在脊柱线上 */
    bindNodeSurface(node, u, theta, rOut, opts) {
      opts = opts || {};
      this.nodeBindings.push({ mode: "surface", node, u, theta, rOut: rOut || 0, rScale: opts.rScale || 1, align: opts.align !== false });
      return node;
    },
    bindNodeAxis(node, u, opts) {
      opts = opts || {};
      this.nodeBindings.push({ mode: "axis", node, u, offset: opts.offset, align: opts.align !== false });
      return node;
    },
  };

  const outFlex = { x: 0, y: 0 };
  WM.Skin = Skin;
})(window);