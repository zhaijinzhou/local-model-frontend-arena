// ============================================================
// textures/canvas.js —— 程序化纹理工厂
// 全部纹理由 Canvas 2D + 值噪声程序生成，无外部图片依赖：
// 石砖 / 红砖 / 灰泥 / 木材(纵向纹理+节疤) / 金属(锈蚀划痕) /
// 布料(纤维褶皱) / 皮革(缝线) / 泥土 / 陶瓦颗粒 / 稻草 /
// 草簇 / 野花 / 秋叶 / 软粒子 / 旗帜纹章 / 纸张
// 并提供 亮度->法线 / 亮度->粗糙度 转换
// ============================================================

import * as THREE from 'three';
import { makeNoise2D, Rng } from '../utils/random.js';

/** canvas.js 内部统一用 Rng 对象（.range/.chance/.sym），保持与调用点一致 */
function mulberry32(seed) {
  return new Rng(seed);
}

// ---------- 基础工具 ----------

function canvas2d(size, h) {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = h ?? size;
  const ctx = c.getContext('2d');
  return { c, ctx };
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** 亮度调整：amt ∈ [-100,100] */
function shade(hex, amt) {
  const [r, g, b] = hexToRgb(hex);
  const f = (v) => Math.max(0, Math.min(255, Math.round(v + amt * 2.55)));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}

function rgba(hex, a) {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${a})`;
}

/** 逐像素调制 */
function modulatePixels(ctx, w, h, fn) {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  for (let i = 0; i < d.length; i += 4) {
    const p = i / 4;
    const x = p % w, y = (p / w) | 0;
    const out = fn(x, y, d[i], d[i + 1], d[i + 2]);
    if (out) { d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; }
  }
  ctx.putImageData(img, 0, 0);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** 亮度图 -> 法线贴图（Sobel） */
export function luminanceToNormal(srcCanvas, strength = 2.0) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const sctx = srcCanvas.getContext('2d');
  const src = sctx.getImageData(0, 0, w, h).data;
  const { c, ctx } = canvas2d(w, h);
  const out = ctx.createImageData(w, h);
  const lum = (x, y) => {
    const xi = ((x % w) + w) % w, yi = ((y % h) + h) % h;
    const i = (yi * w + xi) * 4;
    return (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 255;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = lum(x - 1, y - 1), t = lum(x, y - 1), tr = lum(x + 1, y - 1);
      const l = lum(x - 1, y), r = lum(x + 1, y);
      const bl = lum(x - 1, y + 1), b = lum(x, y + 1), br = lum(x + 1, y + 1);
      const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dx * strength, ny = -dy * strength, nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * w + x) * 4;
      out.data[i] = (nx * 0.5 + 0.5) * 255;
      out.data[i + 1] = (ny * 0.5 + 0.5) * 255;
      out.data[i + 2] = (nz * 0.5 + 0.5) * 255;
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

/** 亮度图 -> 粗糙度贴图（invert: 暗处更粗糙） */
export function luminanceToRoughness(srcCanvas, base = 0.55, range = 0.4, invert = true) {
  const w = srcCanvas.width, h = srcCanvas.height;
  const src = srcCanvas.getContext('2d').getImageData(0, 0, w, h).data;
  const { c, ctx } = canvas2d(w, h);
  const out = ctx.createImageData(w, h);
  for (let i = 0; i < src.length; i += 4) {
    const lum = (src[i] * 0.3 + src[i + 1] * 0.59 + src[i + 2] * 0.11) / 255;
    let v = invert ? 1 - lum : lum;
    v = base - range / 2 + v * range;
    const g = Math.max(0, Math.min(255, v * 255)) | 0;
    out.data[i] = g; out.data[i + 1] = g; out.data[i + 2] = g; out.data[i + 3] = 255;
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

// ---------- 砖石布局 ----------

function brickLayout(size, rows, seed, jitter = 1) {
  const r = mulberry32(seed);
  const rowH = size / rows;
  const bricks = [];
  for (let row = 0; row < rows; row++) {
    let x = -r.range(10, 50) * jitter;
    const y = row * rowH;
    while (x < size) {
      const bw = r.range(size / 7, size / 3) * (1 + (row % 2) * 0.08);
      const gap = r.range(2.5, 5) * jitter;
      bricks.push({
        x: x + gap / 2,
        y: y + gap / 2,
        w: bw - gap,
        h: rowH - gap,
        tint: r.range(-22, 22),
        warm: r.range(-10, 14),
      });
      x += bw;
    }
  }
  return bricks;
}

function drawBricks(ctx, bricks, size, { base, mortar, mossAmt = 0, seed = 0, bevel = true }) {
  ctx.fillStyle = mortar;
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 500, 4);
  for (const b of bricks) {
    const col = shade(base, b.tint);
    ctx.fillStyle = col;
    roundRect(ctx, b.x, b.y, b.w, b.h, Math.min(4, b.h * 0.18));
    ctx.fill();
    if (bevel) {
      // 顶亮底暗
      const grad = ctx.createLinearGradient(0, b.y, 0, b.y + b.h);
      grad.addColorStop(0, 'rgba(255,255,240,0.10)');
      grad.addColorStop(0.25, 'rgba(255,255,240,0.02)');
      grad.addColorStop(0.8, 'rgba(0,0,0,0.05)');
      grad.addColorStop(1, 'rgba(0,0,0,0.16)');
      ctx.fillStyle = grad;
      ctx.fill();
    }
  }
  // 苔藓：噪声遮罩下的绿斑
  if (mossAmt > 0) {
    const { c: mc, ctx: mctx } = canvas2d(size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const n = noise(x * 0.02, y * 0.02 + 40);
        if (n > 0.62 - mossAmt * 0.1) {
          const a = Math.min(1, (n - (0.62 - mossAmt * 0.1)) * 3) * mossAmt;
          mctx.fillStyle = `rgba(${70 + n * 40 | 0},${95 + n * 50 | 0},${40},${a})`;
          mctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.drawImage(mc, 0, 0);
  }
  // 裂缝
  const rc = mulberry32(seed + 999);
  ctx.strokeStyle = 'rgba(20,16,12,0.5)';
  for (let i = 0; i < 5; i++) {
    ctx.lineWidth = rc.range(0.6, 1.4);
    ctx.beginPath();
    let x = rc.range(0, size), y = rc.range(0, size);
    ctx.moveTo(x, y);
    for (let s = 0; s < 6; s++) {
      x += rc.range(-26, 26); y += rc.range(4, 22);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
}

// ---------- 各类纹理生成 ----------

export function stoneBricksCanvas(opts = {}) {
  const {
    size = 512, rows = 8, base = '#8a8070', mortar = '#57503f',
    moss = 0.3, seed = 1, speckle = 14,
  } = opts;
  const { c, ctx } = canvas2d(size);
  const bricks = brickLayout(size, rows, seed);
  drawBricks(ctx, bricks, size, { base, mortar, mossAmt: moss, seed });
  const noise = makeNoise2D(seed + 77, 4);
  modulatePixels(ctx, size, size, (x, y, r, g, b) => {
    const n = (noise(x * 0.06, y * 0.06) - 0.5) * speckle * 2;
    const n2 = (noise(x * 0.011 + 90, y * 0.011) - 0.5) * 16;
    return [r + n + n2, g + n + n2, b + n + n2 * 0.8];
  });
  return c;
}

export function redBricksCanvas(opts = {}) {
  return stoneBricksCanvas({
    base: '#96503a', mortar: '#5e564a', rows: 10, moss: 0.12, speckle: 10, ...opts,
  });
}

export function stoneSpeckleCanvas(opts = {}) {
  // 无规则砌缝的斑石面（石板路、基础石）
  const { size = 512, base = '#8a8272', seed = 3, speckle = 20 } = opts;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 31, 5);
  const r = mulberry32(seed + 7);
  // 大块色斑
  for (let i = 0; i < 26; i++) {
    const x = r.range(0, size), y = r.range(0, size), rad = r.range(20, 90);
    const tint = r.range(-16, 16);
    ctx.fillStyle = shade(base, tint);
    ctx.globalAlpha = 0.25;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    ctx.globalAlpha = 1;
  }
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.05, y * 0.05) - 0.5) * speckle * 2;
    const n2 = (noise(x * 0.15 + 33, y * 0.15) - 0.5) * speckle;
    return [rr + n + n2, gg + n + n2, bb + n * 0.9];
  });
  return c;
}

export function plasterCanvas(opts = {}) {
  const { size = 512, base = '#d8c8a8', seed = 5, stain = 0.5, grain = 10 } = opts;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 13, 5);
  const r = mulberry32(seed + 21);
  // 污渍（水痕、烟熏）
  for (let i = 0; i < 10 * stain + 2; i++) {
    const x = r.range(0, size), y = r.range(0, size), rad = r.range(30, 130);
    const grad = ctx.createRadialGradient(x, y, rad * 0.2, x, y, rad);
    const dark = r.chance(0.6);
    grad.addColorStop(0, dark ? 'rgba(90,70,45,0.16)' : 'rgba(255,250,235,0.10)');
    grad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = grad;
    ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  // 底部泛潮
  const bot = ctx.createLinearGradient(0, size * 0.7, 0, size);
  bot.addColorStop(0, 'rgba(70,55,35,0)');
  bot.addColorStop(1, 'rgba(70,55,35,0.22)');
  ctx.fillStyle = bot;
  ctx.fillRect(0, size * 0.7, size, size * 0.3);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.09, y * 0.09) - 0.5) * grain * 2;
    const n2 = (noise(x * 0.3 + 7, y * 0.3) - 0.5) * grain * 0.7;
    return [rr + n + n2, gg + n + n2, bb + n + n2];
  });
  // 细裂纹
  ctx.strokeStyle = 'rgba(80,60,40,0.35)';
  for (let i = 0; i < 3; i++) {
    ctx.lineWidth = r.range(0.5, 1);
    ctx.beginPath();
    let x = r.range(0, size), y = r.range(0, size);
    ctx.moveTo(x, y);
    for (let s = 0; s < 8; s++) { x += r.range(-18, 18); y += r.range(6, 26); ctx.lineTo(x, y); }
    ctx.stroke();
  }
  return c;
}

export function woodCanvas(opts = {}) {
  const {
    size = 512, base = '#6b4f30', dark = '#3d2c18', light = '#8f6c42',
    planks = 0, knots = 3, seed = 9, grainAmt = 1,
  } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 3);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);

  // 板条色差
  if (planks > 1) {
    const pw = size / planks;
    for (let p = 0; p < planks; p++) {
      ctx.fillStyle = r.chance(0.5) ? `rgba(255,240,210,${r.range(0.02, 0.07)})` : `rgba(30,18,8,${r.range(0.02, 0.08)})`;
      ctx.fillRect(p * pw, 0, pw, size);
      ctx.fillStyle = 'rgba(25,15,6,0.55)';
      ctx.fillRect(p * pw - 1, 0, 2.4, size);
    }
  }

  // 纵向纹理（波浪线）
  const lines = 110;
  for (let i = 0; i < lines; i++) {
    const x0 = r.range(0, size);
    const amp = r.range(2, 9) * grainAmt;
    const freq = r.range(0.004, 0.014);
    const phase = r.range(0, 7);
    const isLight = r.chance(0.3);
    ctx.strokeStyle = isLight ? rgba(light.startsWith('#') ? light : '#8f6c42', r.range(0.05, 0.16)) : rgba(dark.startsWith('#') ? dark : '#3d2c18', r.range(0.06, 0.22));
    ctx.lineWidth = r.range(0.6, 2.6);
    ctx.beginPath();
    for (let y = 0; y <= size; y += 6) {
      const x = x0 + Math.sin(y * freq * 6.28 + phase) * amp + Math.sin(y * freq * 17 + phase * 2) * amp * 0.4;
      if (y === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 节疤
  for (let i = 0; i < knots; i++) {
    const x = r.range(20, size - 20), y = r.range(20, size - 20);
    const rad = r.range(6, 16);
    for (let ring = 4; ring >= 1; ring--) {
      ctx.strokeStyle = rgba(dark.startsWith('#') ? dark : '#3d2c18', 0.25 + ring * 0.05);
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.ellipse(x, y, rad * ring * 0.32, rad * ring * 0.5, r.range(-0.4, 0.4), 0, 7);
      ctx.stroke();
    }
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(30,18,8,0.85)');
    grad.addColorStop(1, 'rgba(30,18,8,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  }

  const noise = makeNoise2D(seed + 55, 4);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.07, y * 0.012) - 0.5) * 12; // 横向拉伸的细噪声
    return [rr + n, gg + n * 0.9, bb + n * 0.7];
  });
  return c;
}

export function woodRingsCanvas(opts = {}) {
  // 圆木横截面年轮
  const { size = 256, base = '#7a5a36', dark = '#4a3520', seed = 12 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const cx = size / 2 + r.sym(20), cy = size / 2 + r.sym(20);
  for (let rad = size * 0.72; rad > 4; rad -= r.range(5, 13)) {
    ctx.strokeStyle = rgba(dark, r.range(0.15, 0.5));
    ctx.lineWidth = r.range(1, 2.6);
    ctx.beginPath();
    ctx.ellipse(cx, cy, rad, rad * r.range(0.92, 1.0), 0, 0, 7);
    ctx.stroke();
  }
  // 放射裂纹
  ctx.strokeStyle = rgba(dark, 0.5);
  for (let i = 0; i < 3; i++) {
    const a = r.range(0, 7);
    ctx.lineWidth = r.range(1, 2.4);
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 6, cy + Math.sin(a) * 6);
    ctx.lineTo(cx + Math.cos(a) * size, cy + Math.sin(a) * size);
    ctx.stroke();
  }
  return c;
}

export function metalCanvas(opts = {}) {
  const { size = 512, base = '#6a6c72', rust = 0.45, scratch = 0.6, seed = 15 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 2);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // 拉丝
  for (let i = 0; i < 240; i++) {
    const y = r.range(0, size);
    ctx.strokeStyle = r.chance(0.5) ? `rgba(255,255,255,${r.range(0.015, 0.05)})` : `rgba(0,0,0,${r.range(0.02, 0.06)})`;
    ctx.lineWidth = r.range(0.5, 1.6);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y + r.sym(6));
    ctx.stroke();
  }
  // 锈斑（噪声遮罩）
  const noise = makeNoise2D(seed + 88, 5);
  const rustAmt = rust;
  if (rustAmt > 0) {
    const { c: rc, ctx: rctx } = canvas2d(size);
    for (let y = 0; y < size; y += 2) {
      for (let x = 0; x < size; x += 2) {
        const n = noise(x * 0.018, y * 0.018);
        const t = 0.66 - rustAmt * 0.14;
        if (n > t) {
          const a = Math.min(1, (n - t) * 4) * (0.55 + rustAmt * 0.4);
          const tone = 0.5 + n * 0.5;
          rctx.fillStyle = `rgba(${120 + tone * 60 | 0},${52 + tone * 30 | 0},${20 + tone * 12 | 0},${a})`;
          rctx.fillRect(x, y, 2, 2);
        }
      }
    }
    ctx.drawImage(rc, 0, 0);
  }
  // 划痕
  const sc = mulberry32(seed + 300);
  for (let i = 0; i < 26 * scratch; i++) {
    const x = sc.range(0, size), y = sc.range(0, size);
    const a = sc.range(0, 7), len = sc.range(14, 70);
    ctx.strokeStyle = sc.chance(0.5) ? `rgba(230,230,235,${sc.range(0.1, 0.3)})` : `rgba(15,15,18,${sc.range(0.15, 0.4)})`;
    ctx.lineWidth = sc.range(0.5, 1.3);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  const noise2 = makeNoise2D(seed + 41, 4);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise2(x * 0.09, y * 0.09) - 0.5) * 14;
    return [rr + n, gg + n, bb + n];
  });
  return c;
}

export function clothCanvas(opts = {}) {
  const { size = 256, base = '#a83a28', seed = 18, weave = 1, wrinkle = 0.6, tear = 0 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 4);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  // 纤维 weave
  if (weave > 0) {
    const step = 3;
    for (let y = 0; y < size; y += step) {
      ctx.fillStyle = `rgba(0,0,0,${0.05 * weave})`;
      ctx.fillRect(0, y, size, 1);
    }
    for (let x = 0; x < size; x += step) {
      ctx.fillStyle = `rgba(255,255,255,${0.04 * weave})`;
      ctx.fillRect(x, 0, 1, size);
    }
  }
  // 褶皱（大尺度明暗）
  const noise = makeNoise2D(seed + 62, 4);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.014, y * 0.02) - 0.5) * 60 * wrinkle;
    const f = (noise(x * 0.11 + 5, y * 0.11) - 0.5) * 16;
    return [rr + n + f, gg + n + f, bb + n + f];
  });
  // 破损/磨白
  if (tear > 0) {
    for (let i = 0; i < 6 * tear; i++) {
      const x = r.range(0, size), y = r.range(0, size), rad = r.range(6, 24);
      const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
      grad.addColorStop(0, 'rgba(235,225,205,0.35)');
      grad.addColorStop(1, 'rgba(235,225,205,0)');
      ctx.fillStyle = grad;
      ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
    }
  }
  return c;
}

export function leatherCanvas(opts = {}) {
  const { size = 256, base = '#5a3a22', seed = 21 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 6);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 71, 5);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.05, y * 0.05) - 0.5) * 34;
    const cell = (noise(x * 0.22, y * 0.22) - 0.5) * 14; // 皮革颗粒
    return [rr + n + cell, gg + n * 0.85 + cell, bb + n * 0.7 + cell * 0.8];
  });
  // 折痕
  ctx.strokeStyle = 'rgba(25,14,6,0.4)';
  for (let i = 0; i < 14; i++) {
    ctx.lineWidth = r.range(0.5, 1.4);
    ctx.beginPath();
    let x = r.range(0, size), y = r.range(0, size);
    ctx.moveTo(x, y);
    const a = r.range(0, 7);
    for (let s = 0; s < 4; s++) {
      x += Math.cos(a + r.sym(0.8)) * r.range(8, 26);
      y += Math.sin(a + r.sym(0.8)) * r.range(8, 26);
      ctx.lineTo(x, y);
    }
    ctx.stroke();
  }
  // 边缘缝线
  ctx.strokeStyle = 'rgba(210,190,150,0.55)';
  ctx.lineWidth = 1.6;
  ctx.setLineDash([5, 5]);
  ctx.strokeRect(8, 8, size - 16, size - 16);
  ctx.setLineDash([]);
  return c;
}

export function dirtCanvas(opts = {}) {
  const { size = 512, base = '#6a5238', seed = 24, pebbles = 0.6 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 8);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 91, 5);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.03, y * 0.03) - 0.5) * 44;
    const f = (noise(x * 0.16 + 12, y * 0.16) - 0.5) * 20;
    return [rr + n + f, gg + n * 0.9 + f, bb + n * 0.7 + f * 0.8];
  });
  // 碎石
  for (let i = 0; i < 130 * pebbles; i++) {
    const x = r.range(0, size), y = r.range(0, size), rad = r.range(1.2, 4.5);
    ctx.fillStyle = shade('#9a9080', r.range(-30, 20));
    ctx.beginPath(); ctx.ellipse(x, y, rad, rad * r.range(0.6, 1), r.range(0, 3), 0, 7); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.beginPath(); ctx.ellipse(x - rad * 0.25, y - rad * 0.3, rad * 0.5, rad * 0.35, 0, 0, 7); ctx.fill();
  }
  // 深色湿斑
  for (let i = 0; i < 8; i++) {
    const x = r.range(0, size), y = r.range(0, size), rad = r.range(24, 80);
    const grad = ctx.createRadialGradient(x, y, 0, x, y, rad);
    grad.addColorStop(0, 'rgba(40,28,16,0.3)');
    grad.addColorStop(1, 'rgba(40,28,16,0)');
    ctx.fillStyle = grad;
    ctx.beginPath(); ctx.arc(x, y, rad, 0, 7); ctx.fill();
  }
  return c;
}

export function thatchCanvas(opts = {}) {
  const { size = 256, base = '#b09050', seed = 27 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 10);
  ctx.fillStyle = shade(base, -18);
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 900; i++) {
    const x = r.range(0, size), y = r.range(0, size);
    const len = r.range(8, 30), a = r.range(-0.5, 0.5) + (r.chance(0.7) ? 0 : Math.PI / 2);
    ctx.strokeStyle = shade(base, r.range(-35, 30));
    ctx.globalAlpha = r.range(0.3, 0.9);
    ctx.lineWidth = r.range(0.7, 1.8);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  return c;
}

export function grassTuftCanvas(opts = {}) {
  const { size = 128, seed = 30, dry = 0.5 } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 11);
  ctx.clearRect(0, 0, size, size);
  const greens = dry > 0.5 ? ['#8a7a40', '#a08a48', '#6a7a38', '#b09a50'] : ['#5a7a38', '#6a8a40', '#4a6a30', '#7a9a48'];
  for (let i = 0; i < 46; i++) {
    const x = r.range(size * 0.1, size * 0.9);
    const h = r.range(size * 0.35, size * 0.92);
    const lean = r.sym(size * 0.22);
    ctx.strokeStyle = r.pick(greens);
    ctx.lineWidth = r.range(1.2, 2.6);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, size);
    ctx.quadraticCurveTo(x + lean * 0.4, size - h * 0.6, x + lean, size - h);
    ctx.stroke();
  }
  return c;
}

export function flowerCanvas(opts = {}) {
  const { size = 64, seed = 33, petal = '#d8b040', center = '#8a5a20' } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 12);
  ctx.clearRect(0, 0, size, size);
  // 茎
  ctx.strokeStyle = '#5a7a38';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, size);
  ctx.quadraticCurveTo(size / 2 + r.sym(6), size * 0.6, size / 2, size * 0.34);
  ctx.stroke();
  // 叶
  ctx.fillStyle = '#5a7a38';
  ctx.beginPath();
  ctx.ellipse(size * 0.38, size * 0.66, size * 0.1, size * 0.035, -0.6, 0, 7);
  ctx.fill();
  // 花瓣
  const n = 6;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    ctx.fillStyle = petal;
    ctx.beginPath();
    ctx.ellipse(size / 2 + Math.cos(a) * size * 0.13, size * 0.3 + Math.sin(a) * size * 0.13, size * 0.085, size * 0.05, a, 0, 7);
    ctx.fill();
  }
  ctx.fillStyle = center;
  ctx.beginPath(); ctx.arc(size / 2, size * 0.3, size * 0.06, 0, 7); ctx.fill();
  return c;
}

export function leafCanvas(opts = {}) {
  const { size = 64, seed = 36, color = '#d07828' } = opts;
  const { c, ctx } = canvas2d(size);
  const r = mulberry32(seed + 13);
  ctx.clearRect(0, 0, size, size);
  const cx = size / 2, cy = size / 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(cx, size * 0.08);
  ctx.bezierCurveTo(size * 0.92, size * 0.3, size * 0.8, size * 0.72, cx, size * 0.92);
  ctx.bezierCurveTo(size * 0.2, size * 0.72, size * 0.08, size * 0.3, cx, size * 0.08);
  ctx.fill();
  // 叶脉
  ctx.strokeStyle = shade(color, -30);
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.moveTo(cx, size * 0.1); ctx.lineTo(cx, size * 0.9); ctx.stroke();
  for (let i = 1; i <= 4; i++) {
    const y = size * (0.15 + i * 0.16);
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.moveTo(cx, y);
    ctx.lineTo(cx + size * 0.22 * (1 - i * 0.16), y - size * 0.08);
    ctx.moveTo(cx, y);
    ctx.lineTo(cx - size * 0.22 * (1 - i * 0.16), y - size * 0.08);
    ctx.stroke();
  }
  // 虫洞
  if (r.chance(0.4)) {
    ctx.globalCompositeOperation = 'destination-out';
    ctx.beginPath(); ctx.arc(r.range(0.3, 0.7) * size, r.range(0.3, 0.7) * size, r.range(1.5, 3.5), 0, 7); ctx.fill();
    ctx.globalCompositeOperation = 'source-over';
  }
  return c;
}

export function softParticleCanvas(size = 64) {
  const { c, ctx } = canvas2d(size);
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.55)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function flameCanvas(size = 64) {
  const { c, ctx } = canvas2d(size);
  const grad = ctx.createRadialGradient(size / 2, size * 0.62, size * 0.05, size / 2, size * 0.55, size * 0.5);
  grad.addColorStop(0, 'rgba(255,240,180,1)');
  grad.addColorStop(0.4, 'rgba(255,150,40,0.8)');
  grad.addColorStop(1, 'rgba(255,60,10,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return c;
}

export function bannerCanvas(opts = {}) {
  const { w = 256, h = 384, base = '#8a2a18', emblem = 'hammer', seed = 39 } = opts;
  const { c, ctx } = canvas2d(w, h);
  const r = mulberry32(seed + 14);
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, w, h);
  // 布纹
  const noise = makeNoise2D(seed + 92, 4);
  modulatePixels(ctx, w, h, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.02, y * 0.03) - 0.5) * 40;
    const f = (noise(x * 0.2, y * 0.2) - 0.5) * 12;
    return [rr + n + f, gg + n + f, bb + n + f];
  });
  // 毛边下摆（三角锯齿）
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.moveTo(0, h);
  for (let x = 0; x <= w; x += w / 7) {
    ctx.lineTo(x + w / 14, h - r.range(8, 26));
    ctx.lineTo(x + w / 7, h);
  }
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.fill();
  ctx.globalCompositeOperation = 'source-over';
  // 边框
  ctx.strokeStyle = 'rgba(240,220,170,0.75)';
  ctx.lineWidth = 5;
  ctx.strokeRect(10, 10, w - 20, h - 40);
  // 纹章
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  ctx.fillStyle = '#f0e0b8';
  ctx.strokeStyle = '#f0e0b8';
  if (emblem === 'hammer') {
    ctx.fillRect(-6, -50, 12, 110); // 柄
    ctx.beginPath(); // 锤头
    ctx.moveTo(-46, -50); ctx.lineTo(46, -50); ctx.lineTo(38, -18); ctx.lineTo(-38, -18);
    ctx.closePath(); ctx.fill();
  } else if (emblem === 'mug') {
    ctx.fillRect(-38, -34, 62, 76);
    ctx.lineWidth = 10;
    ctx.beginPath(); ctx.arc(38, 0, 24, -1.2, 1.2); ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.beginPath(); ctx.ellipse(-7, -34, 31, 10, 0, 0, 7); ctx.fill(); // 泡沫
  } else if (emblem === 'sword') {
    ctx.fillRect(-5, -60, 10, 96);
    ctx.beginPath(); ctx.moveTo(-5, -60); ctx.lineTo(0, -78); ctx.lineTo(5, -60); ctx.closePath(); ctx.fill();
    ctx.fillRect(-30, 36, 60, 9);
    ctx.fillRect(-4, 45, 8, 22);
    ctx.beginPath(); ctx.arc(0, 72, 8, 0, 7); ctx.fill();
  } else if (emblem === 'wheat') {
    ctx.lineWidth = 6;
    ctx.beginPath(); ctx.moveTo(0, 60); ctx.lineTo(0, -50); ctx.stroke();
    for (let i = 0; i < 5; i++) {
      const y = -44 + i * 20;
      ctx.beginPath(); ctx.ellipse(-13, y, 12, 5, -0.7, 0, 7); ctx.fill();
      ctx.beginPath(); ctx.ellipse(13, y, 12, 5, 0.7, 0, 7); ctx.fill();
    }
  } else if (emblem === 'horseshoe') {
    ctx.lineWidth = 14;
    ctx.beginPath(); ctx.arc(0, 0, 34, Math.PI * 0.8, Math.PI * 0.2); ctx.stroke();
  }
  ctx.restore();
  return c;
}

export function paperCanvas(opts = {}) {
  const { w = 128, h = 160, seed = 42 } = opts;
  const { c, ctx } = canvas2d(w, h);
  const r = mulberry32(seed + 15);
  ctx.fillStyle = '#d8c8a0';
  ctx.fillRect(0, 0, w, h);
  const noise = makeNoise2D(seed + 93, 4);
  modulatePixels(ctx, w, h, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.05, y * 0.05) - 0.5) * 26;
    return [rr + n, gg + n * 0.9, bb + n * 0.7];
  });
  // "文字"行
  ctx.fillStyle = 'rgba(50,38,24,0.7)';
  for (let y = 18; y < h - 14; y += 11) {
    let x = 12;
    while (x < w - 14 - r.range(0, 30)) {
      const wl = r.range(4, 12);
      ctx.fillRect(x, y, wl, 2.4);
      x += wl + r.range(3, 6);
    }
  }
  // 污渍
  const grad = ctx.createRadialGradient(w * 0.8, h * 0.85, 2, w * 0.8, h * 0.85, 30);
  grad.addColorStop(0, 'rgba(110,80,40,0.3)');
  grad.addColorStop(1, 'rgba(110,80,40,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, w, h);
  return c;
}

export function tileSurfaceCanvas(opts = {}) {
  // 陶瓦表面颗粒（配合顶点色使用）
  const { size = 128, seed = 45 } = opts;
  const { c, ctx } = canvas2d(size);
  ctx.fillStyle = '#b0a898';
  ctx.fillRect(0, 0, size, size);
  const noise = makeNoise2D(seed + 94, 5);
  modulatePixels(ctx, size, size, (x, y, rr, gg, bb) => {
    const n = (noise(x * 0.12, y * 0.12) - 0.5) * 46;
    const f = (noise(x * 0.4 + 3, y * 0.4) - 0.5) * 22;
    return [rr + n + f, gg + n + f * 0.9, bb + n + f * 0.8];
  });
  return c;
}

// ---------- 纹理库 ----------

function makeTex(canvas, { srgb = false, repeat = [1, 1], aniso = 4 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = aniso;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 生成全套纹理并缓存为 THREE.CanvasTexture
 * 返回对象键名即材质库所用
 */
export function createTextureLibrary() {
  const T = {};

  // --- 石材 ---
  const stoneC = stoneBricksCanvas({ seed: 101, moss: 0.35 });
  T.stone = makeTex(stoneC, { srgb: true, repeat: [0.5, 0.5] });
  T.stoneNormal = makeTex(luminanceToNormal(stoneC, 2.2), { repeat: [0.5, 0.5] });

  const redBrickC = redBricksCanvas({ seed: 102 });
  T.redBrick = makeTex(redBrickC, { srgb: true, repeat: [0.7, 0.7] });
  T.redBrickNormal = makeTex(luminanceToNormal(redBrickC, 2.0), { repeat: [0.7, 0.7] });

  const speckleC = stoneSpeckleCanvas({ seed: 103 });
  T.stoneSpeckle = makeTex(speckleC, { srgb: true, repeat: [0.6, 0.6] });
  T.stoneSpeckleNormal = makeTex(luminanceToNormal(speckleC, 1.6), { repeat: [0.6, 0.6] });

  // --- 灰泥 ---
  const plasterC = plasterCanvas({ seed: 104 });
  T.plaster = makeTex(plasterC, { srgb: true, repeat: [0.4, 0.4] });
  T.plasterNormal = makeTex(luminanceToNormal(plasterC, 1.1), { repeat: [0.4, 0.4] });

  // --- 木材 ---
  const woodC = woodCanvas({ seed: 105, planks: 0 });
  T.wood = makeTex(woodC, { srgb: true, repeat: [0.5, 0.5] });
  T.woodNormal = makeTex(luminanceToNormal(woodC, 1.5), { repeat: [0.5, 0.5] });
  T.woodRough = makeTex(luminanceToRoughness(woodC, 0.72, 0.3), { repeat: [0.5, 0.5] });

  const plankC = woodCanvas({ seed: 106, planks: 5, base: '#75563a' });
  T.planks = makeTex(plankC, { srgb: true, repeat: [0.45, 0.45] });
  T.planksNormal = makeTex(luminanceToNormal(plankC, 1.8), { repeat: [0.45, 0.45] });

  const darkWoodC = woodCanvas({ seed: 107, base: '#4a3520', dark: '#2a1c0e', light: '#6a4c2c' });
  T.woodDark = makeTex(darkWoodC, { srgb: true, repeat: [0.5, 0.5] });

  const ringsC = woodRingsCanvas({ seed: 108 });
  T.woodRings = makeTex(ringsC, { srgb: true });

  // --- 金属 ---
  const metalC = metalCanvas({ seed: 109, rust: 0.5 });
  T.metal = makeTex(metalC, { srgb: true, repeat: [0.7, 0.7] });
  T.metalNormal = makeTex(luminanceToNormal(metalC, 1.3), { repeat: [0.7, 0.7] });
  T.metalRough = makeTex(luminanceToRoughness(metalC, 0.55, 0.45), { repeat: [0.7, 0.7] });

  const steelC = metalCanvas({ seed: 110, base: '#8a8d95', rust: 0.12, scratch: 0.8 });
  T.steel = makeTex(steelC, { srgb: true, repeat: [0.6, 0.6] });
  T.steelNormal = makeTex(luminanceToNormal(steelC, 1.0), { repeat: [0.6, 0.6] });

  // --- 布料 / 皮革 ---
  const clothC = clothCanvas({ seed: 111, base: '#c8c0b0' });
  T.cloth = makeTex(clothC, { srgb: true, repeat: [1, 1] });
  T.clothNormal = makeTex(luminanceToNormal(clothC, 0.9));

  const leatherC = leatherCanvas({ seed: 112 });
  T.leather = makeTex(leatherC, { srgb: true, repeat: [1, 1] });
  T.leatherNormal = makeTex(luminanceToNormal(leatherC, 1.4));

  // --- 自然 ---
  const dirtC = dirtCanvas({ seed: 113 });
  T.dirt = makeTex(dirtC, { srgb: true, repeat: [0.25, 0.25] });
  T.dirtNormal = makeTex(luminanceToNormal(dirtC, 1.5), { repeat: [0.25, 0.25] });

  const thatchC = thatchCanvas({ seed: 114 });
  T.thatch = makeTex(thatchC, { srgb: true, repeat: [0.6, 0.6] });

  const hayC = thatchCanvas({ seed: 115, base: '#c8a858' });
  T.hay = makeTex(hayC, { srgb: true, repeat: [0.5, 0.5] });

  const tileC = tileSurfaceCanvas({ seed: 116 });
  T.tileSurface = makeTex(tileC, { srgb: true, repeat: [1, 1] });

  // --- 透明贴片类（sRGB + alpha） ---
  T.grassTuft = makeTex(grassTuftCanvas({ seed: 117, dry: 0.55 }));
  T.grassTuft.colorSpace = THREE.SRGBColorSpace;
  T.grassTuftGreen = makeTex(grassTuftCanvas({ seed: 118, dry: 0.15 }));
  T.grassTuftGreen.colorSpace = THREE.SRGBColorSpace;

  T.flowerYellow = makeTex(flowerCanvas({ seed: 119, petal: '#e0b830' }));
  T.flowerYellow.colorSpace = THREE.SRGBColorSpace;
  T.flowerRed = makeTex(flowerCanvas({ seed: 120, petal: '#c04030', center: '#e0c060' }));
  T.flowerRed.colorSpace = THREE.SRGBColorSpace;
  T.flowerPurple = makeTex(flowerCanvas({ seed: 121, petal: '#8050a0', center: '#e0d060' }));
  T.flowerPurple.colorSpace = THREE.SRGBColorSpace;

  T.leafOrange = makeTex(leafCanvas({ seed: 122, color: '#d07828' }));
  T.leafOrange.colorSpace = THREE.SRGBColorSpace;
  T.leafRed = makeTex(leafCanvas({ seed: 123, color: '#b04020' }));
  T.leafRed.colorSpace = THREE.SRGBColorSpace;
  T.leafGold = makeTex(leafCanvas({ seed: 124, color: '#e0a830' }));
  T.leafGold.colorSpace = THREE.SRGBColorSpace;

  T.softParticle = makeTex(softParticleCanvas(64));
  T.flame = makeTex(flameCanvas(64));

  // --- 旗帜 / 纸 ---
  T.bannerBlacksmith = makeTex(bannerCanvas({ base: '#7a2a14', emblem: 'hammer', seed: 125 }));
  T.bannerBlacksmith.colorSpace = THREE.SRGBColorSpace;
  T.bannerTavern = makeTex(bannerCanvas({ base: '#2a5a30', emblem: 'mug', seed: 126 }));
  T.bannerTavern.colorSpace = THREE.SRGBColorSpace;
  T.bannerGoods = makeTex(bannerCanvas({ base: '#8a6a18', emblem: 'wheat', seed: 127 }));
  T.bannerGoods.colorSpace = THREE.SRGBColorSpace;
  T.paper = makeTex(paperCanvas({ seed: 128 }));
  T.paper.colorSpace = THREE.SRGBColorSpace;

  return T;
}

/** 复制纹理并设置新的 repeat（共享 image，开销极低） */
export function texRepeat(tex, rx, ry) {
  const t = tex.clone();
  t.repeat.set(rx, ry);
  t.needsUpdate = true;
  return t;
}