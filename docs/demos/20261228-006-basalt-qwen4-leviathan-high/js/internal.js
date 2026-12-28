/* ============================================================
 * internal.js — 内部机械：脊骨桁架、主传动轴、露天齿轮舱、
 * 能量铜管（自定义 shader 脉动）、铆接压力容器
 * 桁架/舱体用节点绑定（刚性段随脊柱移动），轴与管道用蒙皮
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;
  const Spine = WM.Spine;
  const Skin = WM.Skin;
  const G = WM.G;
  const Mats = WM.Mats;

  const Internal = {
    gears: [],   // { mesh, w } 每帧旋转
    build(scene, M) {
      this.gears.length = 0;
      const out = {};

      /* ---------- 1. 脊骨桁架：15 段刚性框架链 ---------- */
      // 模板：双纵梁 + 横撑 + 斜撑
      const tpl = (() => {
        const L = 0.52, W = 0.34, H = 0.42, bar = 0.045;
        const parts = [];
        const rail = (x, y) => {
          const b = B.MeshBuilder.CreateBox("rail", { width: bar, height: bar, depth: L }, scene);
          b.position.set(x, y, 0);
          parts.push(b);
        };
        rail(-W / 2, -H / 2); rail(W / 2, -H / 2); rail(-W / 2, H / 2); rail(W / 2, H / 2);
        for (let i = 0; i < 3; i++) {
          const z = U.lerp(-L / 2, L / 2, i / 2);
          const rung = B.MeshBuilder.CreateBox("rung", { width: W, height: bar, depth: bar }, scene);
          rung.position.set(0, -H / 2, z);
          parts.push(rung);
          const top = B.MeshBuilder.CreateBox("top", { width: W, height: bar, depth: bar }, scene);
          top.position.set(0, H / 2, z);
          parts.push(top);
        }
        // 斜撑（X 形，侧面）
        const diag = B.MeshBuilder.CreateBox("diag", { width: bar, height: Math.hypot(W, H), depth: bar * 0.7 }, scene);
        diag.rotation.z = Math.atan2(W, H);
        diag.position.set(0, 0, L / 4);
        parts.push(diag);
        const diag2 = diag.clone("diag2");
        diag2.rotation.z = -Math.atan2(W, H);
        diag2.position.z = -L / 4;
        parts.push(diag2);
        const m = U.mergeMeshes(parts, "trussTpl");
        m.material = M.iron;
        m.isVisible = false;
        return m;
      })();
      out.trussNodes = [];
      const segs = 15;
      for (let i = 0; i < segs; i++) {
        const u = 0.04 + i * 0.06;
        const node = new B.TransformNode("trussNode" + i, scene);
        const inst = tpl.clone("truss" + i);
        inst.isVisible = true;
        inst.parent = node;
        Skin.bindNodeAxis(node, u, { offset: { y: -0.05 }, align: true });
        out.trussNodes.push(node);
      }

      /* ---------- 2. 主传动轴（蒙皮圆管，沿脊柱） ---------- */
      {
        const nu = 60, nv = 12, r = 0.085;
        const u0 = -0.28, u1 = 0.99;
        const scratch = { p: new B.Vector3(), t: new B.Vector3(), up: new B.Vector3(), side: new B.Vector3() };
        const positions = new Float32Array(nu * nv * 3);
        const normals = new Float32Array(nu * nv * 3);
        const us = new Float32Array(nu * nv);
        const sxs = new Float32Array(nu * nv);
        const sys = new Float32Array(nu * nv);
        const indices = [];
        let k = 0;
        for (let i = 0; i < nu; i++) {
          const u = U.lerp(u0, u1, i / (nu - 1));
          const f = Spine.frame(u, scratch);
          // 半径随位置变化（尾段略粗）
          const rr = r * (1 + 0.5 * U.smoothstep(0.2, -0.2, u));
          for (let j = 0; j < nv; j++, k++) {
            const phi = (j / nv) * Math.PI * 2;
            const sx = Math.cos(phi) * rr, sy = Math.sin(phi) * rr - 0.05;
            sxs[k] = sx; sys[k] = sy; us[k] = u;
            positions[k * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
            positions[k * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
            positions[k * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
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
        const shaft = new B.Mesh("driveShaft", scene);
        shaft.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
        shaft.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
        shaft.material = M.steel;
        Skin.bindMesh(shaft, positions, indices, normals, us, sxs, sys);
        shaft.alwaysSelectAsActiveMesh = true;
        out.shaft = shaft;

        /* 轴上齿轮盘：节点绑定 + 自转 */
        const discProto = G.makeGear("shaftGearTpl", scene, {
          radius: 0.24, teeth: 14, thickness: 0.07, holeR: 0.088,
          spokes: 0, material: M.brassDark,
        });
        discProto.isVisible = false;
        for (let i = 0; i < 6; i++) {
          const u = 0.08 + i * 0.15;
          const node = new B.TransformNode("shaftGearNode" + i, scene);
          Skin.bindNodeAxis(node, u, { offset: { y: -0.05 }, align: true });
          const g = discProto.clone("shaftGear" + i);
          g.isVisible = true;
          g.parent = node;
          this.gears.push({ node, mesh: g, w: (i % 2 ? -1 : 1) * (0.8 + i * 0.12), axis: "z" });
        }
      }

      /* ---------- 3. 露天齿轮舱（背部 hatch，u≈0.46） ---------- */
      {
        const node = new B.TransformNode("hatchNode", scene);
        // 位置：右肩 quadrant（theta≈1.15rad，避开背部装甲带与侧舷板）
        Skin.bindNodeSurface(node, 0.46, 1.15, 0.04, { align: true });
        // 节点系：z=外法线(朝上)，x=切线(朝头)，y=侧向
        const frameParts = [];
        const fw = 0.92, fh = 0.62, fd = 0.24, t = 0.07;
        const mkBox = (w, h, d, x, y, z) => {
          const b = B.MeshBuilder.CreateBox("hb", { width: w, height: h, depth: d }, scene);
          b.position.set(x, y, z); frameParts.push(b); return b;
        };
        mkBox(fw, t, fd, 0, fh / 2, fd / 2 - 0.1);
        mkBox(fw, t, fd, 0, -fh / 2, fd / 2 - 0.1);
        mkBox(t, fh, fd, fw / 2, 0, fd / 2 - 0.1);
        mkBox(t, fh, fd, -fw / 2, 0, fd / 2 - 0.1);
        const frame = U.mergeMeshes(frameParts, "hatchFrame");
        frame.material = M.brassDark;
        frame.parent = node;
        // 内腔暗盒
        const tub = B.MeshBuilder.CreateBox("hatchTub", { width: fw - 0.1, height: fh - 0.1, depth: fd }, scene);
        tub.material = M.ironDark;
        tub.position.z = -fd / 2 - 0.06;
        tub.parent = node;
        // 舱内齿轮组：大齿轮 + 两小齿轮啮合，绕 z 轴转
        const gearSpecs = [
          { r: 0.21, teeth: 14, x: -0.17, y: 0.04, z: 0.0, w: 0.9, mat: M.brass },
          { r: 0.12, teeth: 8, x: 0.15, y: 0.11, z: 0.0, w: -1.6, mat: M.copper },
          { r: 0.10, teeth: 7, x: 0.19, y: -0.14, z: 0.04, w: 2.2, mat: M.steel },
        ];
        for (let i = 0; i < gearSpecs.length; i++) {
          const s = gearSpecs[i];
          const g = G.makeGear("hatchGear" + i, scene, {
            radius: s.r, teeth: s.teeth, thickness: 0.05, holeR: s.r * 0.22,
            spokes: s.r > 0.16 ? 4 : 0, material: s.mat,
          });
          g.parent = node;
          g.position.set(s.x, s.y, s.z);
          this.gears.push({ mesh: g, w: s.w, axis: "z" });
        }
        // 舱内锅炉小罐 + 压力表
        const boiler = B.MeshBuilder.CreateCylinder("hatchBoiler", { diameter: 0.18, height: 0.34, tessellation: 14 }, scene);
        boiler.material = M.copper;
        boiler.rotation.x = Math.PI / 2;
        boiler.position.set(-0.02, -0.19, -0.02);
        boiler.parent = node;
        const gauge = G.makeRing("hatchGauge", scene, 0.015, 0.06, 0.03, M.gold, 16);
        gauge.parent = node;
        gauge.position.set(0.33, 0.22, 0.08);
        gauge.rotation.x = Math.PI / 2;
        // 开合盖板（半开，斜靠）
        const lid = B.MeshBuilder.CreateBox("hatchLid", { width: fw, height: fh, depth: 0.04 }, scene);
        lid.material = M.enamelTeal;
        lid.parent = node;
        lid.position.set(0, fh / 2 + 0.05, 0.30);
        lid.rotation.x = -1.15;
        out.hatch = node;
      }

      /* ---------- 4. 能量铜管（蒙皮管 + 能量 shader） ---------- */
      {
        const pipeDefs = [
          { th: Math.PI * 0.20, rOut: 0.07, u0: -0.20, u1: 0.97, rad: 0.05 },
          { th: Math.PI * 0.80, rOut: 0.07, u0: -0.20, u1: 0.97, rad: 0.05 },
          { th: Math.PI * 1.30, rOut: 0.10, u0: 0.05, u1: 0.60, rad: 0.04 },
          { th: Math.PI * 1.70, rOut: 0.10, u0: 0.05, u1: 0.60, rad: 0.04 },
        ];
        out.pipes = [];
        const scratch = { p: new B.Vector3(), t: new B.Vector3(), up: new B.Vector3(), side: new B.Vector3() };
        for (let pi = 0; pi < pipeDefs.length; pi++) {
          const d = pipeDefs[pi];
          const nu = 70, nv = 10;
          const positions = new Float32Array(nu * nv * 3);
          const normals = new Float32Array(nu * nv * 3);
          const uvs = new Float32Array(nu * nv * 2);
          const us = new Float32Array(nu * nv);
          const sxs = new Float32Array(nu * nv);
          const sys = new Float32Array(nu * nv);
          const indices = [];
          let k = 0;
          for (let i = 0; i < nu; i++) {
            const tu = i / (nu - 1);
            const u = U.lerp(d.u0, d.u1, tu);
            const f = Spine.frame(u, scratch);
            const pr = Spine.profile(u);
            // 管道中心：贴体表 rOut 处
            const [cx, cy] = U.superXY(d.th, pr.rx, pr.ry, 2.05, 2.9);
            const ccx = cx, ccy = cy + pr.cy + d.rOut;
            // 管截面圆（垂直于脊柱）
            for (let j = 0; j < nv; j++, k++) {
              const phi = (j / nv) * Math.PI * 2;
              const sx = ccx + Math.cos(phi) * d.rad;
              const sy = ccy + Math.sin(phi) * d.rad;
              sxs[k] = sx; sys[k] = sy; us[k] = u;
              uvs[k * 2] = tu * 4; // 能量脉冲沿长度
              uvs[k * 2 + 1] = j / nv;
              positions[k * 3] = f.p.x + f.side.x * sx + f.up.x * sy;
              positions[k * 3 + 1] = f.p.y + f.side.y * sx + f.up.y * sy;
              positions[k * 3 + 2] = f.p.z + f.side.z * sx + f.up.z * sy;
            }
          }
          for (let i = 0; i < nu - 1; i++) {
            for (let j = 0; j < nv; j++) {
              const j2 = (j + 1) % nv;
              const a = i * nv + j, b = i * nv + j2, c = (i + 1) * nv + j, d2 = (i + 1) * nv + j2;
              indices.push(a, c, b, b, c, d2);
            }
          }
          B.VertexData.ComputeNormals(positions, indices, normals);
          const pipe = new B.Mesh("energyPipe" + pi, scene);
          pipe.setVerticesData(B.VertexBuffer.PositionKind, positions, true);
          pipe.setVerticesData(B.VertexBuffer.NormalKind, normals, true);
          pipe.setVerticesData(B.VertexBuffer.UVKind, uvs, true);
          pipe.material = M.energyCopper;
          Skin.bindMesh(pipe, positions, indices, normals, us, sxs, sys);
          pipe.alwaysSelectAsActiveMesh = true;
          out.pipes.push(pipe);

          /* 管卡子：节点绑定小环 */
          for (let i = 0; i < 7; i++) {
            const u = U.lerp(d.u0 + 0.05, d.u1 - 0.05, i / 6);
            const clampNode = new B.TransformNode("pipeClamp" + pi + "_" + i, scene);
            Skin.bindNodeSurface(clampNode, u, d.th, d.rOut, { align: true });
            const ring = G.makeRing("pipeClampM" + pi + "_" + i, scene, d.rad * 0.9, d.rad * 1.5, 0.05, M.brassDark, 16);
            ring.parent = clampNode;
            ring.rotation.z = -Math.PI / 2; // 环轴 Y -> 节点 X(切线=管道走向)
          }
        }
      }

      /* ---------- 5. 腹部压力容器（3 具铆接储罐） ---------- */
      {
        out.tanks = [];
        const tankDefs = [
          { u: 0.30, th: Math.PI * 1.35, r: 0.22, len: 0.8 },
          { u: 0.42, th: Math.PI * 1.5, r: 0.26, len: 1.0 },
          { u: 0.54, th: Math.PI * 1.65, r: 0.20, len: 0.7 },
        ];
        for (let i = 0; i < tankDefs.length; i++) {
          const d = tankDefs[i];
          const node = new B.TransformNode("tankNode" + i, scene);
          Skin.bindNodeSurface(node, d.u, d.th, d.r * 0.55, { align: true });
          const body = B.MeshBuilder.CreateCylinder("tank" + i, { diameter: d.r * 2, height: d.len, tessellation: 20 }, scene);
          body.material = M.copper;
          body.rotation.z = Math.PI / 2; // 横置，沿节点 x(切线)
          body.parent = node;
          body.position.y = d.r * 0.4;
          // 两端封头
          for (const s of [-1, 1]) {
            const cap = B.MeshBuilder.CreateSphere("tankCap" + i + s, { diameter: d.r * 2, slice: 0.5, segment: 12 }, scene);
            cap.material = M.copper;
            cap.parent = node;
            cap.position.set(s * d.len / 2, d.r * 0.4, 0);
            cap.rotation.z = s > 0 ? -Math.PI / 2 : Math.PI / 2;
          }
          // 铆钉箍带
          for (const s of [-0.3, 0.3]) {
            const band = G.makeRing("tankBand" + i + s, scene, d.r * 0.98, d.r * 1.12, 0.05, M.brassDark, 20);
            band.parent = node;
            band.rotation.z = Math.PI / 2;
            band.position.set(s * d.len, d.r * 0.4, 0);
          }
          // 顶部 valve
          const valve = B.MeshBuilder.CreateCylinder("tankValve" + i, { diameter: 0.06, height: 0.16, tessellation: 8 }, scene);
          valve.material = M.gold;
          valve.parent = node;
          valve.position.set(0, d.r * 1.4 + 0.1, 0);
          out.tanks.push(node);
        }
      }

      return out;
    },

    /* 每帧：齿轮旋转 */
    update(t, dt) {
      for (let i = 0; i < this.gears.length; i++) {
        const g = this.gears[i];
        if (g.node) {
          // 节点绑定齿轮：绕节点局部 z（=脊柱切向）自转
          g.mesh.rotation.z += g.w * dt;
        } else {
          g.mesh.rotation.z += g.w * dt;
        }
      }
    },
  };

  WM.Internal = Internal;
})(window);
