// materials.js —— 材质工厂：卡通渐变、火焰/热浪 GLSL、发光片
import * as THREE from 'three';

// 所有动画着色器共享同一个时间 uniform
export const SHARED_TIME = { value: 0 };

// —— 卡通渐变贴图（MeshToonMaterial 的 gradientMap）——
export function makeGradientMap(steps) {
  const data = new Uint8Array(steps.length);
  for (let i = 0; i < steps.length; i++) data[i] = steps[i];
  const t = new THREE.DataTexture(data, steps.length, 1, THREE.RedFormat);
  t.minFilter = t.magFilter = THREE.NearestFilter;
  t.generateMipmaps = false;
  t.needsUpdate = true;
  return t;
}
export const GRAD3 = makeGradientMap([96, 182, 255]);
export const GRAD4 = makeGradientMap([70, 140, 200, 255]);
export const GRAD5 = makeGradientMap([56, 110, 165, 215, 255]);

// —— 卡通材质 ——
export function toon(color, opts = {}) {
  return new THREE.MeshToonMaterial({
    color,
    gradientMap: opts.grad || GRAD3,
    map: opts.map || null,
    side: opts.side || THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveMap: opts.emissiveMap || null,
    emissiveIntensity: opts.ei ?? 1,
    alphaTest: opts.alphaTest ?? 0,
    toneMapped: opts.toneMapped !== false,
    depthWrite: opts.depthWrite !== false,
  });
}

// —— 物理材质（少量需要金属感的表面）——
export function std(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    gradientMap: undefined,
    map: opts.map || null,
    roughness: opts.rough ?? 0.85,
    metalness: opts.metal ?? 0.1,
    flatShading: opts.flat !== false,
    side: opts.side || THREE.FrontSide,
    transparent: !!opts.transparent,
    opacity: opts.opacity ?? 1,
    emissive: opts.emissive ?? 0x000000,
    emissiveMap: opts.emissiveMap || null,
    emissiveIntensity: opts.ei ?? 1,
    toneMapped: opts.toneMapped !== false,
  });
}

// —— 加法发光片（窗光、符文、灯笼芯）——
export function glowMat(color, opts = {}) {
  return new THREE.MeshBasicMaterial({
    color,
    map: opts.map || null,
    transparent: true,
    opacity: opts.opacity ?? 0.9,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: opts.side || THREE.FrontSide,
    toneMapped: false,
  });
}

// —— 火焰着色器 ——
const NOISE_GLSL = `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}
float vnoise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
float fbm(vec2 p) {
  float v = 0.0; float a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.03 + 11.7; a *= 0.5; }
  return v;
}
`;

const FLAME_VERT = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

const FLAME_FRAG = `
precision mediump float;
uniform float uTime;
uniform float uSpeed;
uniform float uScale;
uniform float uOpacity;
uniform vec3 uColA;
uniform vec3 uColB;
uniform vec3 uColC;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  float t = uTime * uSpeed;
  vec2 uv = vUv;
  float cx = abs(uv.x - 0.5) * 2.0;                       // 0 中心 -> 1 边缘
  float wobble = (fbm(vec2(uv.x * uScale * 3.0, uv.y * uScale * 2.0 - t * 2.2)) - 0.5);
  float w = 0.92 * (1.0 - uv.y * 0.70) + wobble * 0.34;   // 下宽上窄的火苗轮廓
  float body = smoothstep(w, w - 0.34, cx);
  body *= smoothstep(0.0, 0.07, uv.y);                    // 底部淡入
  body *= 1.0 - smoothstep(0.70, 1.0, uv.y) * 0.92;       // 顶部淡出
  float heat = body * (1.08 - uv.y * 0.60) + (1.0 - cx) * 0.12;
  vec3 col = mix(uColA, uColB, smoothstep(0.16, 0.55, heat));
  col = mix(col, uColC, smoothstep(0.60, 0.98, heat));
  float flick = 0.82 + 0.18 * sin(uTime * 16.0 + uv.y * 24.0 + wobble * 11.0);
  float alpha = body * uOpacity * flick;
  if (alpha < 0.012) discard;
  gl_FragColor = vec4(col * (0.85 + heat * 0.55), alpha);
}
`;

export function flameMaterial(opts = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: SHARED_TIME,
      uSpeed: { value: opts.speed ?? 1.0 },
      uScale: { value: opts.scale ?? 1.0 },
      uOpacity: { value: opts.opacity ?? 0.9 },
      uColA: { value: new THREE.Color(opts.colA ?? '#ff3b0a') },
      uColB: { value: new THREE.Color(opts.colB ?? '#ff9a2e') },
      uColC: { value: new THREE.Color(opts.colC ?? '#ffe9a0') },
    },
    vertexShader: FLAME_VERT,
    fragmentShader: FLAME_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// —— 热浪（炉口前的空气扭曲感，加法微光）——
const SHIMMER_FRAG = `
precision mediump float;
uniform float uTime;
varying vec2 vUv;
${NOISE_GLSL}
void main() {
  vec2 uv = vUv;
  float n = fbm(vec2(uv.x * 7.0, uv.y * 3.0 - uTime * 1.3));
  float streak = smoothstep(0.46, 0.78, n);
  float edge = smoothstep(0.0, 0.25, uv.x) * smoothstep(1.0, 0.75, uv.x)
             * smoothstep(0.0, 0.12, uv.y) * smoothstep(1.0, 0.55, uv.y);
  float a = streak * edge * 0.085;
  if (a < 0.004) discard;
  gl_FragColor = vec4(vec3(1.0, 0.80, 0.58), a);
}
`;

export function shimmerMaterial() {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: SHARED_TIME },
    vertexShader: FLAME_VERT,
    fragmentShader: SHIMMER_FRAG,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    side: THREE.DoubleSide,
    toneMapped: false,
  });
}

// —— 夜色背景渐变（scene.background 用）——
export function nightSkyTexture() {
  const c = document.createElement('canvas');
  c.width = 32; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#05070f');
  g.addColorStop(0.45, '#0b1226');
  g.addColorStop(0.78, '#16203c');
  g.addColorStop(1.0, '#232c4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 32, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  return t;
}
