// ============================================================
// fx/particles.js —— 粒子系统
// 熔炉火星(加法混合) / 烟囱烟雾 / 空气浮尘 / 飘落秋叶
// 统一使用带 per-point size/alpha 的 ShaderMaterial Points
// ============================================================

import * as THREE from 'three';
import { RNG_SEEDS } from '../config.js';
import { Rng } from '../utils/random.js';
import { registry } from '../world/registry.js';

/** 通用点精灵着色器（size/alpha 逐点属性） */
function makePointShader({ blending, colorA, colorB }) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTex: { value: null },
      uColorA: { value: new THREE.Color(colorA) },
      uColorB: { value: new THREE.Color(colorB) },
      uPixelRatio: { value: 1 },
    },
    vertexShader: /* glsl */`
      attribute float aSize;
      attribute float aAlpha;
      attribute float aMix;
      varying float vAlpha;
      varying float vMix;
      uniform float uPixelRatio;
      void main() {
        vAlpha = aAlpha;
        vMix = aMix;
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aSize * uPixelRatio * (240.0 / max(1.0, -mv.z));
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D uTex;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      varying float vAlpha;
      varying float vMix;
      void main() {
        vec4 tex = texture2D(uTex, gl_PointCoord);
        vec3 col = mix(uColorA, uColorB, vMix);
        gl_FragColor = vec4(col, tex.a * vAlpha);
        if (gl_FragColor.a < 0.01) discard;
      }
    `,
    transparent: true,
    depthWrite: false,
    blending,
  });
}

export function createParticles(T, M, scene, { treeSpots = [] } = {}) {
  const rng = new Rng(RNG_SEEDS.particles);
  const systems = [];
  const wind = new THREE.Vector3(0.35, 0, 0.18);

  // ---------- 通用 Points 构建 ----------
  function buildPoints(n, { material, tex }) {
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(n * 3);
    const size = new Float32Array(n);
    const alpha = new Float32Array(n);
    const mixv = new Float32Array(n);
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('aSize', new THREE.BufferAttribute(size, 1));
    geo.setAttribute('aAlpha', new THREE.BufferAttribute(alpha, 1));
    geo.setAttribute('aMix', new THREE.BufferAttribute(mixv, 1));
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 5, 0), 300);
    material.uniforms.uTex.value = tex;
    material.uniforms.uPixelRatio.value = Math.min(2, window.devicePixelRatio || 1);
    const points = new THREE.Points(geo, material);
    points.frustumCulled = false;
    scene.add(points);
    return { points, geo, pos, size, alpha, mixv };
  }

  // ========== 1. 熔炉火星 ==========
  const furnaceEmitters = registry.emitters.furnace;
  if (furnaceEmitters.length) {
    const PER = 90;
    const n = furnaceEmitters.length * PER;
    const mat = makePointShader({ blending: THREE.AdditiveBlending, colorA: 0xffd070, colorB: 0xff4a10 });
    const sys = buildPoints(n, { material: mat, tex: T.softParticle });
    const state = [];
    for (let i = 0; i < n; i++) {
      state.push({ e: i % furnaceEmitters.length, life: rng.range(0, 1.6), max: rng.range(0.8, 2.0), vx: 0, vy: 0, vz: 0 });
    }
    systems.push({
      update(t, dt) {
        for (let i = 0; i < n; i++) {
          const s = state[i];
          s.life += dt;
          if (s.life > s.max) {
            // 重生
            s.life = 0;
            s.max = rng.range(0.8, 2.0);
            const em = furnaceEmitters[s.e];
            const r = em.radius ?? 0.3;
            sys.pos[i * 3] = em.pos[0] + rng.sym(r);
            sys.pos[i * 3 + 1] = em.pos[1] + rng.sym(0.1);
            sys.pos[i * 3 + 2] = em.pos[2] + rng.sym(r);
            s.vx = rng.sym(0.25);
            s.vy = rng.range(0.7, 1.9);
            s.vz = rng.sym(0.25);
          }
          const k = s.life / s.max;
          // 上飘 + 湍流 + 微重力
          s.vy -= dt * 0.55;
          sys.pos[i * 3] += (s.vx + Math.sin(t * 7 + i) * 0.12 + wind.x * 0.25) * dt;
          sys.pos[i * 3 + 1] += s.vy * dt;
          sys.pos[i * 3 + 2] += (s.vz + Math.cos(t * 6.3 + i * 1.7) * 0.12 + wind.z * 0.25) * dt;
          sys.size[i] = 0.05 * (1.0 - k * 0.5);
          sys.alpha[i] = (1.0 - k) * (0.7 + 0.3 * Math.sin(t * 30 + i * 3));
          sys.mixv[i] = k;
        }
        sys.geo.attributes.position.needsUpdate = true;
        sys.geo.attributes.aSize.needsUpdate = true;
        sys.geo.attributes.aAlpha.needsUpdate = true;
        sys.geo.attributes.aMix.needsUpdate = true;
      },
    });
  }

  // ========== 2. 烟囱烟雾 ==========
  {
    const chimneys = registry.emitters.chimneys;
    if (chimneys.length) {
      const PER = 9;
      const n = chimneys.length * PER;
      const mat = makePointShader({ blending: THREE.NormalBlending, colorA: 0x8a8078, colorB: 0x4a4440 });
      const sys = buildPoints(n, { material: mat, tex: T.softParticle });
      const state = [];
      for (let i = 0; i < n; i++) {
        state.push({ c: i % chimneys.length, life: rng.range(0, 6), max: rng.range(4.5, 7.5), drift: rng.range(0.5, 1.2) });
      }
      systems.push({
        update(t, dt) {
          for (let i = 0; i < n; i++) {
            const s = state[i];
            s.life += dt;
            if (s.life > s.max) {
              s.life = 0;
              s.max = rng.range(4.5, 7.5);
              const em = chimneys[s.c];
              sys.pos[i * 3] = em.pos[0] + rng.sym(0.15);
              sys.pos[i * 3 + 1] = em.pos[1];
              sys.pos[i * 3 + 2] = em.pos[2] + rng.sym(0.15);
            }
            const k = s.life / s.max;
            sys.pos[i * 3] += (wind.x * s.drift + Math.sin(t * 0.8 + i * 2.1) * 0.1) * dt;
            sys.pos[i * 3 + 1] += (0.55 + k * 0.35) * dt * (chimneys[s.c].strength ?? 1);
            sys.pos[i * 3 + 2] += (wind.z * s.drift + Math.cos(t * 0.7 + i * 1.3) * 0.1) * dt;
            sys.size[i] = 0.35 + k * 2.2;
            // 淡入淡出
            sys.alpha[i] = Math.min(1, k * 6) * (1 - k) * 0.22;
            sys.mixv[i] = k * 0.8;
          }
          sys.geo.attributes.position.needsUpdate = true;
          sys.geo.attributes.aSize.needsUpdate = true;
          sys.geo.attributes.aAlpha.needsUpdate = true;
          sys.geo.attributes.aMix.needsUpdate = true;
        },
      });
    }
  }

  // ========== 3. 空气浮尘（黄昏光柱感） ==========
  {
    const n = 320;
    const mat = makePointShader({ blending: THREE.AdditiveBlending, colorA: 0xffd8a0, colorB: 0xffb060 });
    const sys = buildPoints(n, { material: mat, tex: T.softParticle });
    const base = [];
    for (let i = 0; i < n; i++) {
      base.push({
        x: rng.sym(40), y: rng.range(0.3, 7), z: rng.sym(48),
        ph: rng.range(0, 6.28), sp: rng.range(0.05, 0.22), amp: rng.range(0.2, 0.9),
      });
      sys.size[i] = rng.range(0.02, 0.06);
      sys.alpha[i] = rng.range(0.15, 0.5);
      sys.mixv[i] = rng.chance(0.5) ? 0 : 1;
    }
    systems.push({
      update(t) {
        for (let i = 0; i < n; i++) {
          const b = base[i];
          sys.pos[i * 3] = b.x + Math.sin(t * b.sp + b.ph) * b.amp;
          sys.pos[i * 3 + 1] = b.y + Math.sin(t * b.sp * 1.7 + b.ph * 2) * b.amp * 0.4;
          sys.pos[i * 3 + 2] = b.z + Math.cos(t * b.sp * 0.8 + b.ph) * b.amp;
        }
        sys.geo.attributes.position.needsUpdate = true;
      },
    });
  }

  // ========== 4. 飘落秋叶（InstancedMesh） ==========
  {
    const N = 150;
    const leafGeo = new THREE.PlaneGeometry(0.11, 0.09);
    const leafMat = M.leafGold; // alphaTest 材质
    const inst = new THREE.InstancedMesh(leafGeo, leafMat, N);
    inst.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(N * 3), 3);
    inst.frustumCulled = false;
    const leaves = [];
    const colA = new THREE.Color(0xd07828), colB = new THREE.Color(0xb04020), colC = new THREE.Color(0xe0a830);
    const tmpC = new THREE.Color();
    for (let i = 0; i < N; i++) {
      const spot = treeSpots.length ? treeSpots[rng.int(0, treeSpots.length - 1)] : [rng.sym(30), rng.sym(30)];
      leaves.push({
        x: spot[0] + rng.sym(4), y: rng.range(0.5, 8), z: spot[1] + rng.sym(4),
        fall: rng.range(0.35, 0.85), ph: rng.range(0, 6.28),
        rx: rng.range(0, 6.28), ry: rng.range(0, 6.28), rz: rng.range(0, 6.28),
        sx: rng.sym(2.2), sy: rng.sym(2.8), sz: rng.sym(1.9),
        sway: rng.range(0.3, 1.1),
      });
      tmpC.copy(i % 3 === 0 ? colA : (i % 3 === 1 ? colB : colC)).multiplyScalar(rng.range(0.8, 1.15));
      inst.setColorAt(i, tmpC);
    }
    inst.instanceColor.needsUpdate = true;
    scene.add(inst);
    const m4 = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const e = new THREE.Euler();
    const v = new THREE.Vector3();
    const s1 = new THREE.Vector3(1, 1, 1);
    systems.push({
      update(t, dt) {
        for (let i = 0; i < N; i++) {
          const L = leaves[i];
          L.y -= L.fall * dt;
          L.rx += L.sx * dt; L.ry += L.sy * dt; L.rz += L.sz * dt;
          const sx = Math.sin(t * 1.3 + L.ph) * L.sway;
          const sz = Math.cos(t * 1.1 + L.ph * 1.7) * L.sway * 0.7;
          if (L.y < 0.03) {
            // 再生到树冠高度
            const spot = treeSpots.length ? treeSpots[rng.int(0, treeSpots.length - 1)] : [L.x, L.z];
            L.x = spot[0] + rng.sym(4);
            L.z = spot[1] + rng.sym(4);
            L.y = rng.range(5, 8.5);
          }
          v.set(L.x + sx + wind.x * (L.y * 0.12), L.y, L.z + sz + wind.z * (L.y * 0.12));
          e.set(L.rx, L.ry, L.rz);
          q.setFromEuler(e);
          m4.compose(v, q, s1);
          inst.setMatrixAt(i, m4);
        }
        inst.instanceMatrix.needsUpdate = true;
      },
    });
  }

  return {
    update(t, dt) {
      for (const s of systems) s.update(t, dt);
    },
  };
}