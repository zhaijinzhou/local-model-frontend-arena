// ============================================================
// fx/lighting.js —— 全局光照 / 天空 / 雾 / 日夜状态机
//  - 夕阳方向光（唯一投影源）+ 半球补光
//  - 天空穹顶（三色渐变 ShaderMaterial）+ 夜间星星
//  - FogExp2 可调可开关
//  - registry.lightSpots → 有限数量点光源（炉火/灯笼/暖窗）+ 闪烁
//  - 模式：dusk（秋暮） <-> night（夜），参数平滑过渡
// ============================================================

import * as THREE from 'three';
import { PALETTE } from '../config.js';
import { Rng } from '../utils/random.js';
import { registry } from '../world/registry.js';

const lerp = (a, b, k) => a + (b - a) * k;
const lerpColor = (ca, cb, k, out) => out.copy(ca).lerp(cb, k);

export function createLighting(scene, renderer) {
  const rng = new Rng(0x51ce);

  // ---------- 状态 ----------
  const state = {
    mode: 'dusk',        // 'dusk' | 'night'
    nightness: 0,        // 0=dusk 1=night（过渡插值）
    targetNightness: 0,
    fogEnabled: true,
    fogDensity: 0.0065,
  };

  // ---------- 太阳（方向光，唯一阴影源） ----------
  const sun = new THREE.DirectionalLight(PALETTE.sunDusk, 2.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  const sc = sun.shadow.camera;
  sc.left = -62; sc.right = 62; sc.top = 62; sc.bottom = -62;
  sc.near = 10; sc.far = 260;
  sun.shadow.bias = -0.0004;
  sun.shadow.normalBias = 0.45;
  scene.add(sun);
  scene.add(sun.target);
  sun.target.position.set(0, 0, 0);

  // 月光（夜间启用，冷色弱光，不投影——省阴影开销）
  const moon = new THREE.DirectionalLight(PALETTE.moon, 0.0);
  moon.position.set(-40, 55, -30);
  scene.add(moon);

  // ---------- 半球光 ----------
  const hemi = new THREE.HemisphereLight(PALETTE.hemiSkyDusk, PALETTE.hemiGroundDusk, 0.62);
  scene.add(hemi);

  // 夜间环境压暗
  const hemiNight = { sky: new THREE.Color(0x1a2440), ground: new THREE.Color(0x141018), intensity: 0.3 };

  // ---------- 雾 ----------
  const fogDusk = new THREE.Color(PALETTE.fogDusk);
  const fogNight = new THREE.Color(PALETTE.fogNight);
  scene.fog = new THREE.FogExp2(PALETTE.fogDusk, state.fogDensity);

  // ---------- 天空穹顶 ----------
  const skyUniforms = {
    uTop: { value: new THREE.Color(PALETTE.skyDuskTop) },
    uMid: { value: new THREE.Color(PALETTE.skyDuskMid) },
    uBot: { value: new THREE.Color(PALETTE.skyDuskBottom) },
  };
  const skyMat = new THREE.ShaderMaterial({
    uniforms: skyUniforms,
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() {
        vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */`
      uniform vec3 uTop, uMid, uBot;
      varying vec3 vWorld;
      void main() {
        float h = normalize(vWorld).y;
        vec3 col;
        if (h > 0.0) col = mix(uMid, uTop, pow(h, 0.65));
        else col = mix(uMid, uBot, pow(-h, 0.5));
        gl_FragColor = vec4(col, 1.0);
      }
    `,
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(420, 32, 20), skyMat);
  sky.renderOrder = -1000;
  scene.add(sky);

  // ---------- 星星（夜间淡入） ----------
  const starGeo = new THREE.BufferGeometry();
  const starN = 420;
  const sp = new Float32Array(starN * 3);
  for (let i = 0; i < starN; i++) {
    // 上半球随机
    const u = rng.range(0, 1), a = rng.range(0, Math.PI * 2);
    const y = 0.12 + u * 0.88;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    sp[i * 3] = Math.cos(a) * r * 400;
    sp[i * 3 + 1] = y * 400;
    sp[i * 3 + 2] = Math.sin(a) * r * 400;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xd8e0ff, size: 1.6, sizeAttenuation: false,
    transparent: true, opacity: 0, depthWrite: false, fog: false,
  });
  const stars = new THREE.Points(starGeo, starMat);
  stars.renderOrder = -999;
  scene.add(stars);

  // ---------- 点光源（从 lightSpots 取有限集合） ----------
  const pointLights = [];
  {
    // 排序：forge > 高 intensity > 其它
    const spots = [...registry.lightSpots].sort((a, b) => {
      const fa = a.forge ? 1 : 0, fb = b.forge ? 1 : 0;
      if (fa !== fb) return fb - fa;
      return (b.intensity ?? 1) - (a.intensity ?? 1);
    });
    const MAX = 18;
    for (const s of spots.slice(0, MAX)) {
      const baseI = (s.intensity ?? 1) * 14; // 物理单位(candela)换算：旧直觉值×14
      const isForge = !!s.forge;
      const L = new THREE.PointLight(
        isForge ? 0xff7a28 : 0xffb060,
        0, // 强度由 nightness/dusk 决定
        isForge ? 11 : 7.5,
        1.8,
      );
      L.position.set(s.pos[0], s.pos[1], s.pos[2]);
      scene.add(L);
      pointLights.push({
        light: L, baseI, isForge,
        ph: rng.range(0, 6.28), sp: rng.range(5.5, 9.5),
      });
    }
  }

  // ---------- 日夜参数表 ----------
  const duskParams = {
    sunPos: new THREE.Vector3(34, 26, 60),   // 低角度东南夕阳（照亮临街面）
    sunColor: new THREE.Color(PALETTE.sunDusk),
    sunIntensity: 3.1,
    hemiSky: new THREE.Color(PALETTE.hemiSkyDusk),
    hemiGround: new THREE.Color(PALETTE.hemiGroundDusk),
    hemiIntensity: 0.85,
    skyTop: new THREE.Color(PALETTE.skyDuskTop),
    skyMid: new THREE.Color(PALETTE.skyDuskMid),
    skyBot: new THREE.Color(PALETTE.skyDuskBottom),
    fog: fogDusk,
    pointScale: 1.0,
  };
  const nightParams = {
    sunPos: new THREE.Vector3(-50, 40, -50),
    sunColor: new THREE.Color(PALETTE.moon),
    sunIntensity: 0.28,
    hemiIntensity: hemiNight.intensity,
    skyTop: new THREE.Color(PALETTE.skyNightTop),
    skyMid: new THREE.Color(PALETTE.skyNightMid),
    skyBot: new THREE.Color(PALETTE.skyNightBottom),
    fog: fogNight,
    pointScale: 1.7,
  };
  const _c1 = new THREE.Color(), _c2 = new THREE.Color();
  const _v1 = new THREE.Vector3();

  function applyParams(k) {
    // k: 0=dusk, 1=night
    _v1.lerpVectors(duskParams.sunPos, nightParams.sunPos, k);
    sun.position.copy(_v1);
    lerpColor(duskParams.sunColor, nightParams.sunColor, k, _c1);
    sun.color.copy(_c1);
    sun.intensity = lerp(duskParams.sunIntensity, nightParams.sunIntensity, k);
    hemi.intensity = lerp(duskParams.hemiIntensity, nightParams.hemiIntensity, k);
    lerpColor(duskParams.hemiSky, hemiNight.sky, k, _c1);
    hemi.color.copy(_c1);
    lerpColor(duskParams.hemiGround, hemiNight.ground, k, _c1);
    hemi.groundColor.copy(_c1);
    lerpColor(duskParams.skyTop, nightParams.skyTop, k, skyUniforms.uTop.value);
    lerpColor(duskParams.skyMid, nightParams.skyMid, k, skyUniforms.uMid.value);
    lerpColor(duskParams.skyBot, nightParams.skyBot, k, skyUniforms.uBot.value);
    lerpColor(duskParams.fog, nightParams.fog, k, _c1);
    scene.fog.color.copy(_c1);
    scene.fog.density = state.fogEnabled ? lerp(state.fogDensity, state.fogDensity * 1.35, k) : 0.00001;
    moon.intensity = lerp(0, 0.5, Math.max(0, k * 2 - 1));
    starMat.opacity = Math.max(0, k * 2 - 1) * 0.9;
    // 点光源
    const ps = lerp(duskParams.pointScale, nightParams.pointScale, k);
    for (const p of pointLights) p.light.userData.ps = ps;
  }
  applyParams(0);

  // ---------- API ----------
  function setMode(mode) {
    state.mode = mode;
    state.targetNightness = mode === 'night' ? 1 : 0;
  }
  function toggleDayNight() {
    setMode(state.mode === 'dusk' ? 'night' : 'dusk');
    return state.mode;
  }
  function setFogEnabled(on) {
    state.fogEnabled = on;
    applyParams(state.nightness);
  }
  function setFogDensity(d) {
    state.fogDensity = THREE.MathUtils.clamp(d, 0.0005, 0.02);
    applyParams(state.nightness);
  }
  function setLightScale(s) {
    // HUD 光照滑块：全局点光源缩放
    for (const p of pointLights) p.baseI = p.light.userData.baseSaved * s;
  }
  for (const p of pointLights) p.light.userData.baseSaved = p.baseI;

  function update(t, dt) {
    // 模式过渡（2.5s）
    const speed = dt / 2.5;
    if (state.nightness < state.targetNightness) {
      state.nightness = Math.min(state.targetNightness, state.nightness + speed);
    } else if (state.nightness > state.targetNightness) {
      state.nightness = Math.max(state.targetNightness, state.nightness - speed);
    }
    applyParams(state.nightness);
    // 灯火闪烁
    for (const p of pointLights) {
      const flick = p.isForge
        ? 0.82 + 0.18 * Math.sin(t * p.sp + p.ph) + 0.1 * Math.sin(t * p.sp * 2.7 + p.ph * 3)
        : 0.9 + 0.1 * Math.sin(t * p.sp * 0.6 + p.ph);
      p.light.intensity = p.baseI * (p.light.userData.ps ?? 1) * flick;
    }
  }

  return {
    sun, moon, hemi, sky, state,
    update, setMode, toggleDayNight, setFogEnabled, setFogDensity, setLightScale,
  };
}