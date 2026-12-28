/* ============================================================
 * textures.js — 程序化纹理工厂
 * 全部纹理均由 Canvas 像素级生成，不依赖外部图片资源
 * ============================================================ */
(function (global) {
  "use strict";
  const WM = (global.WM = global.WM || {});
  const B = global.BABYLON;
  const U = WM.U;

  const T = {};

  /* 通用：创建 DynamicTexture 并用逐像素回调填充 */
  T.pixelTexture = function (name, scene, size, fn, opts) {
    opts = opts || {};
    const tex = new B.DynamicTexture(name, { width: size, height: size }, scene, !opts.noMipmap);
    const ctx = tex.getContext();
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const out = [0, 0, 0];
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        fn(x / size, y / size, out, x, y);
        const i = (y * size + x) * 4;
        d[i] = out[0]; d[i + 1] = out[1]; d[i + 2] = out[2]; d[i + 3] = out.length > 3 ? out[3] : 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    tex.update(false);
    tex.wrapU = tex.wrapV = B.Texture.WRAP_ADDRESSMODE;
    if (opts.alpha) tex.hasAlpha = true;
    return tex;
  };

  /* 高度图 -> 法线贴图（Sobel） */
  T.heightToNormal = function (name, scene, size, heightFn, strength) {
    strength = strength || 2.0;
    const h = new Float32Array(size * size);
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const o = [0, 0, 0];
        heightFn(x / size, y / size, o, x, y);
        h[y * size + x] = o[0] / 255;
      }
    return T.pixelTexture(name, scene, size, function (u, v, out, x, y) {
      const xm = (x + size - 1) % size, xp = (x + 1) % size;
      const ym = (y + size - 1) % size, yp = (y + 1) % size;
      const dx = (h[y * size + xp] - h[y * size + xm]) * strength;
      const dy = (h[yp * size + xm] - h[ym * size + xm]) * strength;
      const len = Math.sqrt(dx * dx + dy * dy + 1);
      out[0] = ((-dx / len) * 0.5 + 0.5) * 255;
      out[1] = ((dy / len) * 0.5 + 0.5) * 255; // Babylon 法线贴图 G 向上
      out[2] = ((1 / len) * 0.5 + 0.5) * 255;
    }, { noMipmap: false });
  };

  /* ---------- 具体材质纹理 ---------- */

  /* 氧化黄铜：底色 + 铜绿斑 + 划痕 + 噪点 */
  T.brass = function (scene) {
    const n = U.makeNoise2D(101);
    const size = 512;
    const albedo = T.pixelTexture("brassAlbedo", scene, size, function (u, v, out) {
      const patina = U.fbm(n, u * 6, v * 6, 4, 2.1, 0.55);
      const grain = n(u * 60, v * 60) * 0.12;
      let r = 176, g = 132, b = 62; // 黄铜基色
      // 磨损亮斑
      const wear = U.fbm(n, u * 3 + 9, v * 3 + 9, 3, 2, 0.5);
      const w = U.smoothstep(0.62, 0.8, wear) * 0.5;
      r = U.lerp(r, 224, w); g = U.lerp(g, 186, w); b = U.lerp(b, 110, w);
      // 铜绿
      const p = U.smoothstep(0.58, 0.78, patina) * 0.75;
      r = U.lerp(r, 74, p); g = U.lerp(g, 128, p); b = U.lerp(b, 104, p);
      // 暗色氧化
      const ox = U.smoothstep(0.5, 0.9, U.fbm(n, u * 11 + 40, v * 11, 3, 2, 0.5)) * 0.35;
      r = U.lerp(r, 92, ox); g = U.lerp(g, 70, ox); b = U.lerp(b, 48, ox);
      const gg = 1 + grain - 0.06;
      out[0] = U.clamp(r * gg, 0, 255); out[1] = U.clamp(g * gg, 0, 255); out[2] = U.clamp(b * gg, 0, 255);
    });
    const rough = T.pixelTexture("brassRough", scene, 256, function (u, v, out) {
      const patina = U.fbm(n, u * 6, v * 6, 4, 2.1, 0.55);
      const p = U.smoothstep(0.55, 0.8, patina);
      const g = 0.28 + p * 0.5 + n(u * 40, v * 40) * 0.15;
      out[0] = out[1] = out[2] = U.clamp(g * 255, 0, 255);
    });
    const normal = T.heightToNormal("brassNormal", scene, 512, function (u, v, out) {
      const h = U.fbm(n, u * 24, v * 24, 4, 2.2, 0.5) * 180
        + U.fbm(n, u * 90 + 7, v * 90, 2, 2, 0.5) * 40;
      out[0] = h;
    }, 1.4);
    return { albedo, rough, normal };
  },

  /* 磨砂钢铁 */
  T.steel = function (scene) {
    const n = U.makeNoise2D(202);
    const rough = T.pixelTexture("steelRough", scene, 256, function (u, v, out) {
      const streak = n(u * 4, v * 120) * 0.18; // 拉丝
      const g = 0.38 + streak + U.fbm(n, u * 16, v * 16, 3, 2, 0.5) * 0.2;
      out[0] = out[1] = out[2] = U.clamp(g * 255, 0, 255);
    });
    const normal = T.heightToNormal("steelNormal", scene, 256, function (u, v, out) {
      out[0] = U.fbm(n, u * 60, v * 60, 3, 2.2, 0.5) * 90 + n(u * 6, v * 160) * 40;
    }, 1.0);
    return { rough, normal };
  };

  /* 深蓝珐琅：细微橘皮 + 边缘磨白露金属 */
  T.enamel = function (scene) {
    const n = U.makeNoise2D(303);
    const normal = T.heightToNormal("enamelNormal", scene, 256, function (u, v, out) {
      out[0] = U.fbm(n, u * 30, v * 30, 3, 2, 0.45) * 50; // 橘皮
    }, 0.7);
    const rough = T.pixelTexture("enamelRough", scene, 256, function (u, v, out) {
      const g = 0.16 + U.fbm(n, u * 12, v * 12, 3, 2, 0.5) * 0.14;
      out[0] = out[1] = out[2] = U.clamp(g * 255, 0, 255);
    });
    return { rough, normal };
  };

  /* 符文环带（自发光贴图）：一圈古老符文 */
  T.runeBand = function (scene) {
    const tex = new B.DynamicTexture("runes", { width: 1024, height: 128 }, scene, true);
    const ctx = tex.getContext();
    ctx.fillStyle = "#000000";
    ctx.fillRect(0, 0, 1024, 128);
    const rand = U.rng(777);
    ctx.strokeStyle = "#7fffd4";
    ctx.lineWidth = 3;
    ctx.shadowColor = "#4de8c2";
    ctx.shadowBlur = 8;
    for (let i = 0; i < 24; i++) {
      const cx = 22 + i * 42, cy = 64;
      ctx.beginPath();
      // 每个符文由 3~5 条随机笔画构成
      const strokes = 3 + Math.floor(rand() * 3);
      for (let s = 0; s < strokes; s++) {
        const ax = cx + (rand() - 0.5) * 26, ay = cy + (rand() - 0.5) * 70;
        const bx = cx + (rand() - 0.5) * 26, by = cy + (rand() - 0.5) * 70;
        ctx.moveTo(ax, ay);
        if (rand() > 0.5) ctx.lineTo(bx, by);
        else ctx.quadraticCurveTo(cx + (rand() - 0.5) * 40, cy + (rand() - 0.5) * 40, bx, by);
      }
      ctx.stroke();
      // 个别符文加圆点装饰
      if (rand() > 0.6) {
        ctx.beginPath();
        ctx.arc(cx, cy - 44, 3, 0, Math.PI * 2);
        ctx.stroke();
      }
    }
    tex.update(false);
    tex.wrapU = B.Texture.WRAP_ADDRESSMODE;
    return tex;
  };

  /* 铭牌：蚀刻文字 */
  T.nameplate = function (scene, lines, w, h) {
    const tex = new B.DynamicTexture("plate", { width: w || 512, height: h || 256 }, scene, true);
    const ctx = tex.getContext();
    const W = w || 512, H = h || 256;
    const grad = ctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, "#8a6a30");
    grad.addColorStop(0.5, "#c9a45c");
    grad.addColorStop(1, "#7a5c28");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);
    // 边框铆钉线
    ctx.strokeStyle = "#5c4418";
    ctx.lineWidth = 6;
    ctx.strokeRect(14, 14, W - 28, H - 28);
    ctx.fillStyle = "#3d2c10";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    const ls = lines || ["LEVIATHAN MACHINA", "No. 042 — ATELIER OF DEEP TIDES"];
    for (let i = 0; i < ls.length; i++) {
      ctx.font = (i === 0 ? "bold 44px Georgia, serif" : "28px Georgia, serif");
      // 蚀刻效果：先亮后暗错位
      ctx.fillStyle = "rgba(255,230,170,0.55)";
      ctx.fillText(ls[i], W / 2 + 2, H / 2 + (i - (ls.length - 1) / 2) * 62 + 2);
      ctx.fillStyle = "#2e2008";
      ctx.fillText(ls[i], W / 2, H / 2 + (i - (ls.length - 1) / 2) * 62);
    }
    tex.update(false);
    return tex;
  };

  /* 蒸汽粒子：软圆斑 */
  T.steamPuff = function (scene) {
    return T.pixelTexture("steam", scene, 128, function (u, v, out) {
      const dx = u - 0.5, dy = v - 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) * 2;
      const a = Math.max(0, 1 - r);
      const soft = a * a * (3 - 2 * a);
      const n = U.makeNoise2D(9)(u * 7, v * 7);
      const alpha = soft * (0.55 + n * 0.45);
      out[0] = 200; out[1] = 215; out[2] = 225;
      out[3] = Math.floor(alpha * 255);
    }, { alpha: true });
  };

  /* 能量薄膜：脉络纹路（胸鳍膜用） */
  T.membraneVeins = function (scene) {
    const n = U.makeNoise2D(555);
    return T.pixelTexture("veins", scene, 512, function (u, v, out) {
      const warp = U.fbm(n, u * 4, v * 4, 3, 2, 0.5);
      const ridge = Math.abs(Math.sin((u * 8 + warp * 3) * Math.PI));
      const vein = U.smoothstep(0.92, 1.0, ridge);
      const fine = U.smoothstep(0.9, 1.0, Math.abs(Math.sin((v * 24 + warp * 5) * Math.PI))) * 0.5;
      const g = Math.max(vein, fine);
      out[0] = Math.floor(20 + g * 60);
      out[1] = Math.floor(60 + g * 160);
      out[2] = Math.floor(70 + g * 170);
      out[3] = 255;
    });
  };

  WM.T = T;
})(window);