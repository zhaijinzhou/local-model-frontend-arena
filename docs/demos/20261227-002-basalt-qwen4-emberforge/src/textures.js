// textures.js —— 全程序化 canvas 纹理（无任何外部图片）
// 所有纹理均为懒加载单例，统一从 TEX 导出。
import * as THREE from 'three';
import { makeRng } from './utils.js';

const TAU = Math.PI * 2;

function cnv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function ctex(canvas, { repeat = [1, 1], srgb = true, wrap = THREE.RepeatWrapping, aniso = 4 } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = wrap;
  t.repeat.set(repeat[0], repeat[1]);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = aniso;
  t.needsUpdate = true;
  return t;
}

// 随机斑点
function speckle(ctx, w, h, n, colors, rng, aMax = 0.25, rMax = 2.2) {
  for (let i = 0; i < n; i++) {
    ctx.fillStyle = colors[rng.int(colors.length)];
    ctx.globalAlpha = 0.06 + rng.f() * aMax;
    const r = 0.6 + rng.f() * rMax;
    ctx.beginPath();
    ctx.arc(rng.f() * w, rng.f() * h, r, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

// 木纹（可选 plank 分缝）
function woodCanvas({ base = '#8a5a33', dark = '#5e3a1e', light = '#ab763f', grain = '#48290f', planks = 5, seed = 7, knots = 3, streaks = 130 } = {}) {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  // 每块板色差
  const ph = 256 / planks;
  for (let i = 0; i < planks; i++) {
    ctx.fillStyle = rng.chance(0.5) ? light : dark;
    ctx.globalAlpha = 0.05 + rng.f() * 0.05;
    ctx.fillRect(0, i * ph, 256, ph);
    ctx.globalAlpha = 1;
  }
  // 木纹长丝
  for (let i = 0; i < streaks; i++) {
    const y = rng.f() * 256;
    ctx.strokeStyle = rng.chance(0.7) ? grain : light;
    ctx.globalAlpha = 0.08 + rng.f() * 0.16;
    ctx.lineWidth = 0.6 + rng.f() * 1.4;
    ctx.beginPath();
    ctx.moveTo(-10, y);
    const seg = 4;
    for (let s = 1; s <= seg; s++) {
      ctx.quadraticCurveTo(
        (s - 0.5) * (276 / seg), y + (rng.f() - 0.5) * 7,
        s * (276 / seg) - 10, y + (rng.f() - 0.5) * 4
      );
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 木节
  for (let i = 0; i < knots; i++) {
    const kx = 20 + rng.f() * 216, ky = 20 + rng.f() * 216;
    for (let r = 7; r > 1; r -= 2) {
      ctx.strokeStyle = grain;
      ctx.globalAlpha = 0.3;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.ellipse(kx, ky, r * 1.5, r, rng.f() * 0.6, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
  }
  // 板缝
  if (planks > 1) {
    for (let i = 1; i < planks; i++) {
      ctx.fillStyle = dark;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(0, i * ph - 1.5, 256, 3);
      ctx.globalAlpha = 0.25;
      ctx.fillStyle = light;
      ctx.fillRect(0, i * ph + 1.5, 256, 1.5);
      ctx.globalAlpha = 1;
    }
  }
  return c;
}

function stoneCanvas({ base = '#7d7f86', blotch = ['#6a6c73', '#8d8f96', '#5f6168', '#87837a'], seed = 21, cracks = 12, speck = 260 } = {}) {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(seed);
  ctx.fillStyle = base; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 70; i++) {
    ctx.fillStyle = blotch[rng.int(blotch.length)];
    ctx.globalAlpha = 0.12 + rng.f() * 0.22;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 6 + rng.f() * 26, 5 + rng.f() * 18, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, speck, blotch.concat(['#9a968c', '#4c4e54']), rng, 0.2, 1.6);
  // 裂纹
  ctx.lineCap = 'round';
  for (let i = 0; i < cracks; i++) {
    ctx.strokeStyle = '#3c3e44';
    ctx.globalAlpha = 0.35 + rng.f() * 0.3;
    ctx.lineWidth = 0.7 + rng.f();
    let x = rng.f() * 256, y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(x, y);
    const n = 3 + rng.int(4);
    for (let s = 0; s < n; s++) {
      x += (rng.f() - 0.5) * 46; y += (rng.f() - 0.5) * 46;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

function firebrickCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(55);
  ctx.fillStyle = '#7c3d2b'; ctx.fillRect(0, 0, 256, 256);
  const rows = 8, bh = 256 / rows;
  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * 32;
    for (let bx = -1; bx < 5; bx++) {
      const x = bx * 64 + off, y = r * bh;
      ctx.fillStyle = rng.chance(0.25) ? '#6d3323' : (rng.chance(0.5) ? '#8a4a34' : '#793a28');
      ctx.globalAlpha = 1;
      ctx.fillRect(x + 2, y + 2, 60, bh - 4);
      // 砖面斑驳
      ctx.fillStyle = rng.chance(0.4) ? '#57281c' : '#93553c';
      ctx.globalAlpha = 0.2;
      ctx.fillRect(x + 2 + rng.f() * 30, y + 2 + rng.f() * (bh - 10), 8 + rng.f() * 20, 4 + rng.f() * 6);
    }
    // 灰缝
    ctx.fillStyle = '#33201a'; ctx.globalAlpha = 0.9;
    ctx.fillRect(0, r * bh, 256, 2.5);
    ctx.globalAlpha = 1;
  }
  // 底部熏黑
  const g = ctx.createLinearGradient(0, 150, 0, 256);
  g.addColorStop(0, 'rgba(20,12,10,0)');
  g.addColorStop(1, 'rgba(20,12,10,0.55)');
  ctx.fillStyle = g; ctx.fillRect(0, 150, 256, 106);
  speckle(ctx, 256, 256, 120, ['#5c2c1e', '#9a5a40', '#2e1a12'], rng, 0.18, 1.4);
  return c;
}

function plasterCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(33);
  ctx.fillStyle = '#d9c69d'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#c9b489' : '#e6d6b2';
    ctx.globalAlpha = 0.1 + rng.f() * 0.18;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 10 + rng.f() * 34, 8 + rng.f() * 22, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, 300, ['#b7a276', '#efe2c2', '#8f7c58'], rng, 0.14, 1.2);
  // 细裂纹
  for (let i = 0; i < 7; i++) {
    ctx.strokeStyle = '#8a7654';
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 0.8;
    let x = rng.f() * 256, y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(x, y);
    for (let s = 0; s < 4; s++) { x += (rng.f() - 0.5) * 40; y += rng.f() * 26; ctx.lineTo(x, y); }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

function roofTileCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(77);
  ctx.fillStyle = '#e9e5db'; ctx.fillRect(0, 0, 256, 256);
  // 瓦垄阴影带（横向，配合几何瓦片走向）
  for (let y = 0; y < 256; y += 32) {
    const g = ctx.createLinearGradient(0, y, 0, y + 32);
    g.addColorStop(0, 'rgba(60,55,50,0.30)');
    g.addColorStop(0.35, 'rgba(60,55,50,0.0)');
    g.addColorStop(0.85, 'rgba(255,255,255,0.10)');
    g.addColorStop(1, 'rgba(60,55,50,0.22)');
    ctx.fillStyle = g; ctx.fillRect(0, y, 256, 32);
  }
  speckle(ctx, 256, 256, 200, ['#cfc9bc', '#f5f2ea', '#b8b2a4'], rng, 0.16, 1.4);
  return c;
}

function metalCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(91);
  ctx.fillStyle = '#9aa0a8'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 160; i++) {
    ctx.strokeStyle = rng.chance(0.5) ? '#b4bac2' : '#7e848c';
    ctx.globalAlpha = 0.1 + rng.f() * 0.2;
    ctx.lineWidth = 0.5 + rng.f();
    const y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + (rng.f() - 0.5) * 6); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 划痕
  for (let i = 0; i < 12; i++) {
    ctx.strokeStyle = '#5f656d';
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = 0.8;
    const x = rng.f() * 256, y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng.f() - 0.5) * 70, y + (rng.f() - 0.5) * 24); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

function ironCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(103);
  ctx.fillStyle = '#3c3f47'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 120; i++) {
    ctx.strokeStyle = rng.chance(0.6) ? '#565b64' : '#2c2f36';
    ctx.globalAlpha = 0.15 + rng.f() * 0.2;
    ctx.lineWidth = 0.6 + rng.f() * 1.2;
    const y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + (rng.f() - 0.5) * 8); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 锈斑
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#6e4630' : '#7d5236';
    ctx.globalAlpha = 0.16 + rng.f() * 0.2;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 3 + rng.f() * 12, 2 + rng.f() * 8, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, 160, ['#24262c', '#5a5f68', '#63402c'], rng, 0.2, 1.3);
  return c;
}

function goldCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(117);
  ctx.fillStyle = '#c9a23c'; ctx.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 70; i++) {
    ctx.strokeStyle = rng.chance(0.5) ? '#e6c766' : '#8f6f22';
    ctx.globalAlpha = 0.15 + rng.f() * 0.2;
    ctx.lineWidth = 0.6 + rng.f();
    const y = rng.f() * 128;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y + (rng.f() - 0.5) * 4); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

function bronzeCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(129);
  ctx.fillStyle = '#9a6b3f'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i++) {
    ctx.strokeStyle = rng.chance(0.5) ? '#b5854f' : '#77502c';
    ctx.globalAlpha = 0.15 + rng.f() * 0.2;
    ctx.lineWidth = 0.7 + rng.f();
    const y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(256, y + (rng.f() - 0.5) * 8); ctx.stroke();
  }
  // 铜绿
  for (let i = 0; i < 14; i++) {
    ctx.fillStyle = '#5f8a6a';
    ctx.globalAlpha = 0.12 + rng.f() * 0.16;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 4 + rng.f() * 14, 3 + rng.f() * 10, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function barkCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(141);
  ctx.fillStyle = '#5a4632'; ctx.fillRect(0, 0, 256, 256);
  // 纵向脊线
  for (let i = 0; i < 46; i++) {
    const x = rng.f() * 256;
    ctx.strokeStyle = rng.chance(0.55) ? '#3e2f20' : '#6f5940';
    ctx.globalAlpha = 0.25 + rng.f() * 0.35;
    ctx.lineWidth = 1 + rng.f() * 2.6;
    ctx.beginPath();
    ctx.moveTo(x, -8);
    let cx = x;
    for (let y = 0; y <= 264; y += 44) {
      cx += (rng.f() - 0.5) * 10;
      ctx.lineTo(cx, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, 130, ['#33261a', '#7a6248'], rng, 0.2, 1.5);
  return c;
}

function ringsCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(153);
  ctx.fillStyle = '#c8a06a'; ctx.fillRect(0, 0, 256, 256);
  // 年轮
  const cx = 128 + (rng.f() - 0.5) * 30, cy = 128 + (rng.f() - 0.5) * 30;
  for (let r = 118; r > 3; r -= 4 + rng.f() * 7) {
    ctx.strokeStyle = rng.chance(0.5) ? '#a87f4c' : '#b8905c';
    ctx.globalAlpha = 0.5 + rng.f() * 0.3;
    ctx.lineWidth = 1.4 + rng.f() * 2;
    ctx.beginPath();
    // 略不规则的圆
    const n = 26;
    for (let k = 0; k <= n; k++) {
      const a = (k / n) * TAU;
      const rr = r * (1 + (rng.f() - 0.5) * 0.05);
      const x = cx + Math.cos(a) * rr, y = cy + Math.sin(a) * rr;
      k === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 径向裂纹
  for (let i = 0; i < 4; i++) {
    const a = rng.f() * TAU;
    ctx.strokeStyle = '#6e4f2c';
    ctx.globalAlpha = 0.6;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 8, cy + Math.sin(a) * 8);
    ctx.lineTo(cx + Math.cos(a + (rng.f() - 0.5) * 0.2) * 120, cy + Math.sin(a + (rng.f() - 0.5) * 0.2) * 120);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 髓心
  ctx.fillStyle = '#7a5a34';
  ctx.beginPath(); ctx.arc(cx, cy, 5, 0, TAU); ctx.fill();
  return c;
}

function strataCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(165);
  const layers = [
    ['#5d4c39', 30], ['#77644a', 34], ['#4e4132', 26], ['#8a7659', 38],
    ['#57483a', 30], ['#6b5a44', 40], ['#443a2e', 28], ['#7d6a50', 30],
  ];
  let y = 0, li = 0;
  while (y < 256) {
    const [col, h] = layers[li % layers.length];
    ctx.fillStyle = col;
    ctx.globalAlpha = 1;
    // 波浪边界层
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) {
      ctx.lineTo(x, y + Math.sin(x * 0.06 + li * 2.3) * 3.5 + (rng.f() - 0.5) * 2);
    }
    ctx.lineTo(256, y + h + 8); ctx.lineTo(0, y + h + 8);
    ctx.closePath(); ctx.fill();
    y += h; li++;
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, 380, ['#3a3026', '#93805f', '#2e271e', '#a08d6a'], rng, 0.22, 1.8);
  // 嵌入碎石
  for (let i = 0; i < 18; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#9a968c' : '#6a6c73';
    ctx.globalAlpha = 0.5;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 2 + rng.f() * 5, 1.5 + rng.f() * 3.5, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function dirtCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(177);
  ctx.fillStyle = '#4c3d29'; ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#3f3222' : '#5a4931';
    ctx.globalAlpha = 0.14 + rng.f() * 0.2;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 8 + rng.f() * 30, 6 + rng.f() * 20, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 256, 256, 420, ['#33291b', '#66533a', '#2a2116', '#75603f'], rng, 0.24, 1.7);
  // 小石子
  for (let i = 0; i < 26; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#8b8779' : '#5f5b50';
    ctx.globalAlpha = 0.55;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 1.4 + rng.f() * 2.6, 1 + rng.f() * 2, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function grassCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(189);
  ctx.clearRect(0, 0, 128, 128);
  const cols = ['#3f6b2f', '#4f7f38', '#639a45', '#79b054', '#8fbf5f', '#d8c86a'];
  for (let i = 0; i < 42; i++) {
    const x0 = 6 + rng.f() * 116;
    const hgt = 34 + rng.f() * 82;
    const lean = (rng.f() - 0.5) * 34;
    const wdt = 1.6 + rng.f() * 2.6;
    ctx.fillStyle = cols[rng.int(cols.length)];
    ctx.globalAlpha = 0.85 + rng.f() * 0.15;
    ctx.beginPath();
    ctx.moveTo(x0 - wdt / 2, 128);
    ctx.quadraticCurveTo(x0 - wdt / 2 + lean * 0.4, 128 - hgt * 0.6, x0 + lean, 128 - hgt);
    ctx.quadraticCurveTo(x0 + wdt / 2 + lean * 0.4, 128 - hgt * 0.6, x0 + wdt / 2, 128);
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function mossCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(201);
  ctx.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    ctx.fillStyle = ['#3e5a2a', '#557a38', '#2e4520', '#6a9448'][rng.int(4)];
    ctx.globalAlpha = 0.5 + rng.f() * 0.5;
    const a = rng.f() * TAU, rr = rng.f() * 56;
    ctx.beginPath();
    ctx.arc(64 + Math.cos(a) * rr, 64 + Math.sin(a) * rr, 2 + rng.f() * 7, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function burlapCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(213);
  ctx.fillStyle = '#a8895c'; ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = '#8a6f47';
  ctx.globalAlpha = 0.5;
  ctx.lineWidth = 1;
  for (let i = 0; i < 128; i += 5) {
    ctx.beginPath(); ctx.moveTo(i, 0); ctx.lineTo(i + (rng.f() - 0.5) * 3, 128); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, i); ctx.lineTo(128, i + (rng.f() - 0.5) * 3); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  speckle(ctx, 128, 128, 90, ['#7d6440', '#c2a678'], rng, 0.2, 1.2);
  return c;
}

function leatherCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(225);
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(0, 0, 128, 128);
  speckle(ctx, 128, 128, 240, ['#57391f', '#7d5a3a', '#4a2f18'], rng, 0.25, 1.1);
  for (let i = 0; i < 10; i++) {
    ctx.strokeStyle = '#3f2a15';
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 0.8;
    const x = rng.f() * 128, y = rng.f() * 128;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + (rng.f() - 0.5) * 30, y + (rng.f() - 0.5) * 12); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

// 羊皮纸蓝图（工作台上的图纸）
function blueprintCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(237);
  ctx.fillStyle = '#d9c9a3'; ctx.fillRect(0, 0, 256, 256);
  // 污渍
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = '#b8a377';
    ctx.globalAlpha = 0.15 + rng.f() * 0.15;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 8 + rng.f() * 24, 6 + rng.f() * 16, rng.f() * TAU, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 铁砧侧视线稿
  ctx.strokeStyle = '#3a5a8a';
  ctx.globalAlpha = 0.75;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 150); ctx.lineTo(70, 128); ctx.lineTo(96, 118);
  ctx.lineTo(150, 116); ctx.lineTo(196, 108); ctx.lineTo(214, 116);
  ctx.lineTo(190, 126); ctx.lineTo(160, 132); ctx.lineTo(158, 150);
  ctx.closePath(); ctx.stroke();
  // 底座线 + 尺寸标注
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(48, 168); ctx.lineTo(224, 168); ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(48, 162); ctx.lineTo(48, 174);
  ctx.moveTo(224, 162); ctx.lineTo(224, 174);
  ctx.stroke();
  // 网格角标
  ctx.globalAlpha = 0.4;
  ctx.strokeRect(24, 24, 208, 208);
  ctx.globalAlpha = 0.8;
  ctx.font = '12px monospace';
  ctx.fillStyle = '#3a5a8a';
  ctx.fillText('ANVIL · MK II', 66, 52);
  ctx.fillText('1 : 4', 186, 224);
  ctx.globalAlpha = 1;
  return c;
}

// 符文（透明底 + 青色发光笔画，加法混合用）
function runeCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(249);
  ctx.clearRect(0, 0, 256, 256);
  ctx.strokeStyle = '#66e6ff';
  ctx.shadowColor = '#39c8ff';
  ctx.shadowBlur = 10;
  ctx.lineCap = 'round';
  // 环形符文带
  const glyphs = 8;
  for (let i = 0; i < glyphs; i++) {
    const a0 = (i / glyphs) * TAU + 0.1;
    const r = 96;
    const cx = 128 + Math.cos(a0) * r, cy = 128 + Math.sin(a0) * r;
    ctx.lineWidth = 3;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    // 每个符文 3~4 笔随机折线
    let x = cx + (rng.f() - 0.5) * 16, y = cy + (rng.f() - 0.5) * 16;
    ctx.moveTo(x, y);
    const strokes = 2 + rng.int(3);
    for (let s = 0; s < strokes; s++) {
      x = cx + (rng.f() - 0.5) * 22; y = cy + (rng.f() - 0.5) * 22;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 内环
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(128, 128, 66, 0, TAU); ctx.stroke();
  ctx.globalAlpha = 0.9;
  ctx.beginPath(); ctx.arc(128, 128, 118, 0, TAU); ctx.stroke();
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  return c;
}

// 煤堆：黑底 + 发光裂纹（同时作 map 与 emissiveMap）
function coalCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(261);
  ctx.fillStyle = '#171110'; ctx.fillRect(0, 0, 256, 256);
  // 煤块棱面
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rng.chance(0.5) ? '#221a18' : '#0e0a09';
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    const x = rng.f() * 256, y = rng.f() * 256, r = 6 + rng.f() * 16;
    ctx.moveTo(x + r, y);
    for (let k = 1; k <= 5; k++) {
      const a = (k / 5) * TAU + rng.f();
      ctx.lineTo(x + Math.cos(a) * r * (0.6 + rng.f() * 0.6), y + Math.sin(a) * r * (0.6 + rng.f() * 0.6));
    }
    ctx.closePath(); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // 发光裂纹
  ctx.lineCap = 'round';
  for (let i = 0; i < 16; i++) {
    const hot = rng.f();
    ctx.strokeStyle = hot > 0.7 ? '#ffc266' : (hot > 0.35 ? '#ff7a24' : '#d43a08');
    ctx.shadowColor = '#ff6a1e';
    ctx.shadowBlur = 8;
    ctx.globalAlpha = 0.75 + rng.f() * 0.25;
    ctx.lineWidth = 1 + rng.f() * 2.2;
    let x = rng.f() * 256, y = rng.f() * 256;
    ctx.beginPath(); ctx.moveTo(x, y);
    const n = 3 + rng.int(4);
    for (let s = 0; s < n; s++) {
      x += (rng.f() - 0.5) * 52; y += (rng.f() - 0.5) * 52;
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  ctx.shadowBlur = 0;
  ctx.globalAlpha = 1;
  return c;
}

function waterCanvas() {
  const [c, ctx] = cnv(256, 256);
  const rng = makeRng(273);
  ctx.fillStyle = '#274a68'; ctx.fillRect(0, 0, 256, 256);
  // 波纹
  for (let i = 0; i < 40; i++) {
    ctx.strokeStyle = rng.chance(0.6) ? '#4a7aa0' : '#6a9ac2';
    ctx.globalAlpha = 0.12 + rng.f() * 0.22;
    ctx.lineWidth = 1 + rng.f() * 2;
    const y = rng.f() * 256;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 24) {
      ctx.quadraticCurveTo(x + 12, y + (rng.f() - 0.5) * 8, x + 24, y + (rng.f() - 0.5) * 4);
    }
    ctx.stroke();
  }
  // 月光碎斑
  for (let i = 0; i < 16; i++) {
    ctx.fillStyle = '#bcd8ee';
    ctx.globalAlpha = 0.1 + rng.f() * 0.14;
    ctx.beginPath();
    ctx.ellipse(rng.f() * 256, rng.f() * 256, 3 + rng.f() * 8, 1.5 + rng.f() * 3, 0, 0, TAU);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  return c;
}

function smokeCanvas() {
  const [c, ctx] = cnv(128, 128);
  const rng = makeRng(285);
  ctx.clearRect(0, 0, 128, 128);
  // 多个偏移径向渐变叠加成团
  for (let i = 0; i < 9; i++) {
    const x = 64 + (rng.f() - 0.5) * 46, y = 64 + (rng.f() - 0.5) * 46;
    const r = 22 + rng.f() * 30;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.55, 'rgba(230,230,235,0.14)');
    g.addColorStop(1, 'rgba(220,220,228,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
  return c;
}

function glowCanvas() {
  const [c, ctx] = cnv(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,240,200,0.65)');
  g.addColorStop(1, 'rgba(255,220,160,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return c;
}

function sootCanvas() {
  const [c, ctx] = cnv(64, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(12,10,9,0.8)');
  g.addColorStop(0.5, 'rgba(16,13,11,0.35)');
  g.addColorStop(1, 'rgba(20,16,13,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 128);
  // 边缘羽化
  ctx.globalCompositeOperation = 'destination-out';
  const eg = ctx.createLinearGradient(0, 0, 64, 0);
  eg.addColorStop(0, 'rgba(0,0,0,1)');
  eg.addColorStop(0.25, 'rgba(0,0,0,0)');
  eg.addColorStop(0.75, 'rgba(0,0,0,0)');
  eg.addColorStop(1, 'rgba(0,0,0,1)');
  ctx.fillStyle = eg;
  ctx.fillRect(0, 0, 64, 128);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

// 挂布横幅（深红底 + 金色铁锤纹章）
function bannerCanvas() {
  const [c, ctx] = cnv(128, 192);
  const rng = makeRng(297);
  ctx.fillStyle = '#7a1f24'; ctx.fillRect(0, 0, 128, 192);
  // 布纹
  for (let i = 0; i < 60; i++) {
    ctx.strokeStyle = rng.chance(0.5) ? '#8d2a2f' : '#63181c';
    ctx.globalAlpha = 0.2 + rng.f() * 0.2;
    ctx.lineWidth = 1;
    const y = rng.f() * 192;
    ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(128, y + (rng.f() - 0.5) * 5); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // 金边
  ctx.strokeStyle = '#c9a23c';
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 116, 180);
  // 铁锤纹章
  ctx.fillStyle = '#e0c060';
  ctx.fillRect(44, 56, 40, 26);            // 锤头
  ctx.fillRect(60, 82, 8, 56);             // 柄
  ctx.fillStyle = '#8f6f22';
  ctx.fillRect(44, 78, 40, 4);
  // 底部燕尾
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(0, 192); ctx.lineTo(64, 158); ctx.lineTo(128, 192);
  ctx.closePath(); ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

// —— 导出单例 ——
let _TEX = null;
export function getTEX() {
  if (_TEX) return _TEX;
  _TEX = {
    woodWarm: ctex(woodCanvas({ base: '#8a5a33', dark: '#5e3a1e', light: '#ab763f', grain: '#48290f', planks: 5, seed: 7 }), { repeat: [1, 1] }),
    woodDark: ctex(woodCanvas({ base: '#5e4028', dark: '#3d2a18', light: '#77543a', grain: '#30200f', planks: 4, seed: 17, knots: 2 }), { repeat: [1, 1] }),
    woodLight: ctex(woodCanvas({ base: '#a97c4a', dark: '#7c5730', light: '#c49560', grain: '#5f421f', planks: 3, seed: 27, streaks: 90 }), { repeat: [1, 1] }),
    woodGray: ctex(woodCanvas({ base: '#6e6252', dark: '#4c4438', light: '#87796a', grain: '#3d362c', planks: 5, seed: 37 }), { repeat: [1, 1] }),
    stone: ctex(stoneCanvas({}), { repeat: [1, 1] }),
    stoneWarm: ctex(stoneCanvas({ base: '#84786a', blotch: ['#6f6456', '#96897a', '#5d5346', '#8d8172'], seed: 47 }), { repeat: [1, 1] }),
    firebrick: ctex(firebrickCanvas(), { repeat: [1, 1] }),
    plaster: ctex(plasterCanvas(), { repeat: [1, 1] }),
    roofTile: ctex(roofTileCanvas(), { repeat: [1, 1] }),
    metal: ctex(metalCanvas(), { repeat: [1, 1] }),
    iron: ctex(ironCanvas(), { repeat: [1, 1] }),
    gold: ctex(goldCanvas(), { repeat: [1, 1] }),
    bronze: ctex(bronzeCanvas(), { repeat: [1, 1] }),
    bark: ctex(barkCanvas(), { repeat: [1, 1] }),
    rings: ctex(ringsCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    strata: ctex(strataCanvas(), { repeat: [1, 1] }),
    dirt: ctex(dirtCanvas(), { repeat: [0.45, 0.45] }),
    grass: ctex(grassCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    moss: ctex(mossCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    burlap: ctex(burlapCanvas(), { repeat: [1, 1] }),
    leather: ctex(leatherCanvas(), { repeat: [1, 1] }),
    blueprint: ctex(blueprintCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    runes: ctex(runeCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    coal: ctex(coalCanvas(), { repeat: [1, 1] }),
    water: ctex(waterCanvas(), { repeat: [1, 1] }),
    smoke: ctex(smokeCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    glow: ctex(glowCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    soot: ctex(sootCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
    banner: ctex(bannerCanvas(), { repeat: [1, 1], wrap: THREE.ClampToEdgeWrapping }),
  };
  return _TEX;
}

// 需要不同 repeat 时克隆一份（避免共享纹理互相干扰）
export function texClone(key, repeat) {
  const t = getTEX()[key].clone();
  t.repeat.set(repeat[0], repeat[1]);
  t.needsUpdate = true;
  return t;
}