// main.js —— EMBERFORGE 入口：渲染器 / 相机 / 灯光 / 主循环 / HUD
// 场景搭建顺序：base → building → forge → characters → props → details
// 动画约定：所有模块把 (t)=>{} 推入 app.updaters，t 为秒（elapsedTime，纯确定性）
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { makeRng } from './utils.js';
import { SHARED_TIME, nightSkyTexture } from './materials.js';
import { getTEX } from './textures.js';
import { buildBase } from './base.js';
import { buildBuilding } from './building.js';
import { buildForge } from './forge.js';
import { buildCharacters } from './characters.js';
import { buildProps } from './props.js';
import { buildDetails } from './details.js';
import { buildWeapons } from './weapons.js';
import { buildYard } from './yard.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/* ================= 基础设施 ================= */
const app = {
  scene: new THREE.Scene(),
  rng: makeRng(20261227),
  updaters: [],
};
app.scene.background = nightSkyTexture();
app.scene.fog = new THREE.FogExp2(0x0b1226, 0.016);

const container = document.getElementById('app');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.32;
container.appendChild(renderer.domElement);

// §9 正交相机：默认 45° 斜俯视（微缩模型感），缩放走 zoom 而非 distance
const VIEW_SIZE = 13.8;                       // 竖直视锥高度（米）
function orthoFrustum() {
  const a = window.innerWidth / window.innerHeight;
  return [-VIEW_SIZE * a / 2, VIEW_SIZE * a / 2, VIEW_SIZE / 2, -VIEW_SIZE / 2];
}
const camera = new THREE.OrthographicCamera(...orthoFrustum(), 0.1, 220);
const TARGET_HOME = new THREE.Vector3(0.2, 1.3, 0.2);
// 水平分量 (0.651, 0.759) 模长≈1，垂直 26 → 仰角 45°
const CAM_HOME = new THREE.Vector3(0.2 + 0.651 * 26, 1.3 + 26, 0.2 + 0.759 * 26);
camera.position.copy(CAM_HOME);

const controls = new OrbitControls(camera, renderer.domElement);
controls.target.copy(TARGET_HOME);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.autoRotateSpeed = 0.7;
controls.minZoom = 0.55;
controls.maxZoom = 3.4;
controls.maxPolarAngle = Math.PI * 0.49;
controls.update();
app.camera = camera;
app.controls = controls;

/* ================= §9 后处理：RenderPass → UnrealBloom → OutputPass ================= */
const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(
  window.innerWidth, window.innerHeight, { type: THREE.HalfFloatType, samples: 4 }));
composer.addPass(new RenderPass(app.scene, camera));
const bloomPass = new UnrealBloomPass(
  new THREE.Vector2(window.innerWidth, window.innerHeight), 0.55, 0.38, 0.82);
composer.addPass(bloomPass);
composer.addPass(new OutputPass());

/* ================= 灯光（冷月光 + 半球环境；炉火/灯笼光在各自模块内） ================= */
  const hemi = new THREE.HemisphereLight(0x35426a, 0x1c1611, 0.72);
app.scene.add(hemi);

  const moon = new THREE.DirectionalLight(0x9db4ff, 1.5);
moon.position.set(-9, 13, 7);
moon.castShadow = true;
moon.shadow.mapSize.set(2048, 2048);
moon.shadow.camera.left = -9.5;
moon.shadow.camera.right = 9.5;
moon.shadow.camera.top = 9.5;
moon.shadow.camera.bottom = -9.5;
moon.shadow.camera.near = 2;
moon.shadow.camera.far = 42;
moon.shadow.bias = -0.0004;
moon.shadow.normalBias = 0.02;
app.scene.add(moon);
app.scene.add(moon.target);

// 微弱暖色补光（前院一侧，让阴影里不至于死黑）
  const fill = new THREE.DirectionalLight(0x40382e, 0.5);
fill.position.set(6, 4, 9);
app.scene.add(fill);

/* ================= 星空 + 月亮（fog 关闭，避免被雾吞掉） ================= */
function addSky() {
  const rng = app.rng;
  const N = 460;
  const pos = new Float32Array(N * 3);
  for (let i = 0; i < N; i++) {
    // 上半球随机方向，半径 55~85
    const th = rng.f() * Math.PI * 2;
    const ph = Math.acos(rng.f() * 0.92);          // 偏上
    const r = 55 + rng.f() * 30;
    pos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    pos[i * 3 + 1] = Math.abs(r * Math.cos(ph)) * 0.85 + 6;
    pos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xcdd8ff, size: 0.26, sizeAttenuation: true,
    transparent: true, opacity: 0.85, depthWrite: false,
    fog: false, toneMapped: false,
  });
  const stars = new THREE.Points(geo, mat);
  app.scene.add(stars);
  app.updaters.push((t) => { stars.rotation.y = t * 0.004; });

  // 月亮：加法光晕 Sprite
  const tex = getTEX();
  const moonMat = new THREE.SpriteMaterial({
    map: tex.glow, color: 0xf3ead2, transparent: true, opacity: 0.9,
    blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false,
  });
  const moonSprite = new THREE.Sprite(moonMat);
  moonSprite.position.set(-24, 26, -38);
  moonSprite.scale.set(9, 9, 1);
  app.scene.add(moonSprite);
}
addSky();

/* ================= 搭建场景 ================= */
buildBase(app);
buildBuilding(app);
buildForge(app);
buildCharacters(app);
  buildProps(app);
  buildDetails(app);
  buildWeapons(app);
  buildYard(app);
app.renderer = renderer; // 调试出口：便于页面内检查渲染状态
window.__app = app; // 调试出口：便于页面内检查场景状态

/* ================= HUD 交互 ================= */
const btnRotate = document.getElementById('btn-rotate');
const btnReset = document.getElementById('btn-reset');
btnRotate.addEventListener('click', () => {
  controls.autoRotate = !controls.autoRotate;
  btnRotate.classList.toggle('active', controls.autoRotate);
});
btnReset.addEventListener('click', () => {
  btnView.classList.remove('active');
  camera.position.copy(CAM_HOME);
  controls.target.copy(TARGET_HOME);
  camera.zoom = 1;
  camera.updateProjectionMatrix();
  controls.update();
});
const btnView = document.getElementById('btn-view');
btnView.addEventListener('click', () => {
  // 正视图立面：水平直视，焦点取场景高度中心
  controls.autoRotate = false;
  btnRotate.classList.remove('active');
  controls.target.set(TARGET_HOME.x, 2.8, 0.2);
  camera.position.set(TARGET_HOME.x, 2.8, 30);
  camera.zoom = 1.35;
  camera.updateProjectionMatrix();
  controls.update();
  btnView.classList.add('active');
});
// 用户一旦手动拖拽/缩放，取消正视图高亮
controls.addEventListener('start', () => btnView.classList.remove('active'));

/* ================= 主循环 ================= */
const clock = new THREE.Clock();
let firstFrame = true;
renderer.setAnimationLoop(() => {
  const t = clock.getElapsedTime();
  SHARED_TIME.value = t;                      // 火焰/热浪着色器共享时间
  for (const fn of app.updaters) fn(t);       // 各模块动画（确定性，只依赖 t）
  controls.update();
  composer.render();
  if (firstFrame) {
    firstFrame = false;
    const loading = document.getElementById('loading');
    loading.classList.add('done');
    setTimeout(() => loading.remove(), 800);
  }
});

/* ================= 自适应 ================= */
window.addEventListener('resize', () => {
  const [l, r, tp, bt] = orthoFrustum();
  camera.left = l; camera.right = r; camera.top = tp; camera.bottom = bt;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
  composer.setSize(window.innerWidth, window.innerHeight);
});
