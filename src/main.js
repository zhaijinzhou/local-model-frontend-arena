// ============================================================
// main.js —— 总装：渲染器 / 场景 / 相机 / 世界模块 / 实例化 /
// 光照 / 后期 / 控制 / HUD / 动画循环
// ============================================================

import * as THREE from 'three';
import { CAMERA_DEFAULTS } from './config.js';
import { merge } from './utils/geo.js';
import { createTextureLibrary } from './textures/canvas.js';
import { createMaterials } from './materials.js';
import { registry } from './world/registry.js';
import { createTerrain } from './world/terrain.js';
import { createRoad } from './world/road.js';
import { createTownBuildings } from './world/buildings.js';
import { createBlacksmith } from './world/blacksmith.js';
import { createProps } from './world/props.js';
import { createNature } from './world/nature.js';
import { createParticles } from './fx/particles.js';
import { createLighting } from './fx/lighting.js';
import { createPostFX } from './fx/postfx.js';
import { createOrbitControls } from './controls/orbit.js';
import { createFPSControls } from './controls/fps.js';
import { createHUD } from './ui/hud.js';
import { detectAdapter } from './utils/gpu.js';
import { streetFrame } from './world/street.js';
import { getLayout } from './world/layout.js';

const nextFrame = () => new Promise((r) => requestAnimationFrame(() => r()));

async function boot() {
  // ---------- 渲染器 ----------
  const app = document.getElementById('app');
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(2, window.devicePixelRatio));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.info.autoReset = false; // 手动 reset，统计整帧（含后处理各 pass）
  app.appendChild(renderer.domElement);

  // ---------- 场景 / 相机 ----------
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    CAMERA_DEFAULTS.fov, window.innerWidth / window.innerHeight,
    CAMERA_DEFAULTS.near, CAMERA_DEFAULTS.far,
  );
  camera.position.set(...CAMERA_DEFAULTS.orbitPos);

  // ---------- HUD（先行创建以显示进度） ----------
  let lighting = null, fpsCtl = null, orbitCtl = null, postfx = null;
  const setStage = (s) => { globalThis.__bootStage = s; };
  setStage('init');
  const hud = createHUD({
    onOrbit: () => { fpsCtl?.setEnabled(false); orbitCtl?.setEnabled(true); },
    onFPS: () => { orbitCtl?.setEnabled(false); fpsCtl?.setEnabled(true); },
    onDayNight: () => { const m = lighting?.toggleDayNight(); },
    onReset: () => {
      orbitCtl?.reset();
      fpsCtl?.reset();
    },
    onLightScale: (v) => lighting?.setLightScale(v),
    onFog: (on) => lighting?.setFogEnabled(on),
    onBloom: (on) => postfx?.setBloomEnabled(on),
    onFpsClick: () => fpsCtl?.lock(),
  });
  // 真实使用的图形适配器：硬件 GPU 还是 CPU 软件光栅器（WARP / SwiftShader）
  const gpu = detectAdapter(renderer);
  hud.setAdapter(gpu);
  hud.setLoading(0.02, '生成程序化纹理…');
  setStage('textures');
  await nextFrame();

  // ---------- 纹理 / 材质 ----------
  const T = createTextureLibrary();
  const M = createMaterials(T);
  hud.setLoading(0.14, '铺设地形与远山…');
  setStage('terrain');
  await nextFrame();

  // ---------- 世界模块 ----------
  const terrain = createTerrain(M, scene);
  hud.setLoading(0.26, '修筑街道…');
  setStage('road');
  await nextFrame();
  createRoad(M, scene);
  hud.setLoading(0.38, '建造沿街建筑…');
  setStage('buildings');
  await nextFrame();
  const town = createTownBuildings(M, scene);
  hud.setLoading(0.58, '锻造铁匠铺…');
  setStage('blacksmith');
  await nextFrame();
  const blacksmith = createBlacksmith(M, scene);
  hud.setLoading(0.70, '摆放街道道具…');
  setStage('props');
  await nextFrame();
  createProps(M, scene);
  hud.setLoading(0.78, '种植植被…');
  setStage('nature');
  await nextFrame();
  const nature = createNature(M, scene);
  hud.setLoading(0.85, '点亮灯火与炉火…');
  setStage('registry+particles');
  await nextFrame();

  // ---------- 注册表实例化（瓦片 / 草 / 落叶） ----------
  instantiateRegistry(T, M, scene);
  hud.setLoading(0.9, '唤起风与火星…');
  await nextFrame();

  // ---------- 粒子 / 光照 / 后期 ----------
  const particles = createParticles(T, M, scene, { treeSpots: nature.treeSpots });
  lighting = createLighting(scene, renderer);
  postfx = createPostFX(renderer, scene, camera);
  hud.setLoading(0.96, '准备就绪');
  await nextFrame();

  // ---------- 控制 ----------
  // FPS 出生点：街道南段中心线，面朝铁匠铺（t 递减方向）
  {
    const f0 = streetFrame(0.86);
    const f1 = streetFrame(0.78);
    CAMERA_DEFAULTS.fpsSpawn = [f0.pos.x, 1.7, f0.pos.z];
    const dx = f1.pos.x - f0.pos.x, dz = f1.pos.z - f0.pos.z;
    CAMERA_DEFAULTS.fpsYaw = Math.atan2(-dx, -dz);
  }
  orbitCtl = createOrbitControls(camera, renderer.domElement);
  fpsCtl = createFPSControls(camera, renderer.domElement, { heightAt: terrain.heightAt });
  // 开发传送：?tp=smith 直接站到铁匠铺大门前（对准门洞走廊）
  if (new URLSearchParams(location.search).get('tp') === 'smith') {
    const dp = blacksmith.userData.doorPos;
    const f = streetFrame(0.5275);
    const dx = f.pos.x - dp[0], dz = f.pos.z - dp[2];
    const L = Math.hypot(dx, dz) || 1;
    fpsCtl.state.pos.set(dp[0] - (dx / L) * 1.2, 1.7, dp[2] - (dz / L) * 1.2);
    fpsCtl.state.yaw = Math.atan2(-(blacksmith.slot.cx - dp[0]), -(blacksmith.slot.cz - dp[2]));
  }
  fpsCtl.onLockChange = (locked) => {
    // 锁定丢失时更新提示
    const hint = document.getElementById('mode-hint');
    if (hint && hud.getMode() === 'fps') {
      hint.textContent = locked
        ? '第一人称 · WASD 移动 · Shift 疾跑 · Esc 释放'
        : '第一人称 · 点击画面锁定鼠标';
      hint.style.opacity = '1';
    }
  };

  // 阴影自动更新（静态场景：只算一次，之后冻结）
  renderer.shadowMap.autoUpdate = false;
  renderer.shadowMap.needsUpdate = true;
  // 昼夜切换时刷新阴影
  const origToggle = lighting.toggleDayNight;
  lighting.toggleDayNight = () => {
    const m = origToggle();
    renderer.shadowMap.needsUpdate = true;
    return m;
  };
  // 过渡期间阴影持续刷新（nightness 变化时）
  let lastNightness = -1;

  // ---------- 循环 ----------
  const clock = new THREE.Clock();
  let elapsed = 0;

  function animate() {
    requestAnimationFrame(animate);
    const rawDt = clock.getDelta();          // 真实帧间隔：用于统计真实 fps
    const dt = Math.min(0.05, rawDt);        // 仿真步长上限：避免卡顿后动画跳变
    elapsed += dt;

    // 动画注册表（招牌摆动 / 旗帜 / 磨刀石 / 风箱 / 火焰面片…）
    for (const fn of registry.animators) fn(elapsed, dt);
    particles.update(elapsed, dt);
    lighting.update(elapsed, dt);

    // 昼夜过渡期间刷新阴影贴图
    if (Math.abs(lighting.state.nightness - lastNightness) > 0.001) {
      renderer.shadowMap.needsUpdate = true;
      lastNightness = lighting.state.nightness;
    }

    fpsCtl.update(dt);
    orbitCtl.update(dt);
    renderer.info.reset();
    postfx.render();
    hud.tickStats(rawDt, renderer);
  }
  animate();

  // ---------- resize ----------
  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
    postfx.resize(window.innerWidth, window.innerHeight);
  });

  hud.setLoading(1, '完毕');
  setTimeout(() => hud.hideLoading(), 350);

  // 调试句点
  window.__smith = { scene, camera, renderer, gpu, registry, lighting, town, blacksmith, terrain, get fps() { return fpsCtl; }, get orbit() { return orbitCtl; } };
}

/** 把 registry 收集的实例数据转成 InstancedMesh */
function instantiateRegistry(T, M, scene) {
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const v = new THREE.Vector3();
  const s = new THREE.Vector3();
  const col = new THREE.Color();

  // ---- 屋顶瓦片 ----
  {
    const tiles = registry.tileInstances;
    if (tiles.length) {
      // 瓦片几何：微弧小板
      const tileGeo = new THREE.BoxGeometry(0.42, 0.035, 0.27);
      tileGeo.translate(0, 0, 0.02);
      const inst = new THREE.InstancedMesh(tileGeo, M.roofTileInst, tiles.length);
      for (let i = 0; i < tiles.length; i++) {
        inst.setMatrixAt(i, tiles[i].m);
        inst.setColorAt(i, tiles[i].c);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.castShadow = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      scene.add(inst);
    }
  }

  // ---- 石缝杂草 ----
  {
    const grass = registry.grassInstances;
    if (grass.length) {
      // 十字面片
      const qA = new THREE.PlaneGeometry(0.5, 0.38);
      qA.translate(0, 0.19, 0);
      const qB = qA.clone();
      qB.applyMatrix4(new THREE.Matrix4().makeRotationY(Math.PI / 2));
      // 合并需要属性一致——PlaneGeometry 有 uv/normal ✓
      const grassGeo = merge([qA, qB]);
      const dry = grass.filter((g) => g.variant !== 'green');
      const green = grass.filter((g) => g.variant === 'green');
      const makeInst = (list, mat) => {
        if (!list.length) return;
        const inst = new THREE.InstancedMesh(grassGeo, mat, list.length);
        for (let i = 0; i < list.length; i++) {
          const g = list[i];
          e.set(0, g.rotY, 0);
          q.setFromEuler(e);
          v.set(g.x, g.y, g.z);
          s.setScalar(g.scale);
          m4.compose(v, q, s);
          inst.setMatrixAt(i, m4);
        }
        inst.instanceMatrix.needsUpdate = true;
        inst.frustumCulled = false;
        scene.add(inst);
      };
      makeInst(dry, M.grassDry);
      makeInst(green, M.grassGreen);
    }
  }

  // ---- 地面落叶 ----
  {
    const leaves = registry.groundLeafInstances;
    if (leaves.length) {
      const leafGeo = new THREE.PlaneGeometry(0.13, 0.11);
      leafGeo.rotateX(-Math.PI / 2);
      const inst = new THREE.InstancedMesh(leafGeo, M.leafOrange, leaves.length);
      for (let i = 0; i < leaves.length; i++) {
        const L = leaves[i];
        e.set(0, L.rotY, 0);
        q.setFromEuler(e);
        v.set(L.x, L.y, L.z);
        s.setScalar(L.scale);
        m4.compose(v, q, s);
        inst.setMatrixAt(i, m4);
        if (L.tint) col.set(L.tint); else col.setHex(0xd07828);
        inst.setColorAt(i, col);
      }
      inst.instanceMatrix.needsUpdate = true;
      if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      inst.receiveShadow = true;
      inst.frustumCulled = false;
      scene.add(inst);
    }
  }
}

boot().catch((err) => {
  console.error(err);
  const t = document.getElementById('loadtext');
  const st = (err.stack || '').split('\n').slice(1, 9).map((s) => s.trim()).join(' | ');
  if (t) t.textContent = '加载失败[' + (globalThis.__bootStage || '?') + ']: ' + err.message + ' :: ' + st;
});
