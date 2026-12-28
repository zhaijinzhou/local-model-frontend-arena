/* ============================================================
 * 机械鲸 — materials.js
 * 程序化纹理（DynamicTexture + Sobel 法线）+ PBR 材质库 + 自定义着色器
 * ============================================================ */
"use strict";
(function () {
  const C3 = BABYLON.Color3;
  const U = MW.U;

  // ---------- DynamicTexture 工具 ----------
  function dynTex(name, w, h, scene, mip) {
    const t = new BABYLON.DynamicTexture(name, { width: w, height: h }, scene, mip !== false);
    t.wrapU = BABYLON.Texture.WRAP_ADDRESSMODE;
    t.wrapV = BABYLON.Texture.WRAP_ADDRESSMODE;
    return t;
  }

  // 高度图 -> 切线空间法线图（Sobel）
  function heightToNormal(scene, heightTex, strength) {
    strength = strength || 2.0;
    const ctx = heightTex.getContext();
    const w = heightTex.getSize().width, h = heightTex.getSize().height;
    const src = ctx.getImageData(0, 0, w, h).data;
    const out = dynTex(heightTex.name + "_n", w, h, scene);
    const octx = out.getContext();
    const img = octx.createImageData(w, h);
    const d = img.data;
    const H = (x, y) => src[((((y + h) % h) * w) + ((x + w) % w)) * 4] / 255;
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const tl = H(x - 1, y - 1), t = H(x, y - 1), tr = H(x + 1, y - 1);
        const l = H(x - 1, y), r = H(x + 1, y);
        const bl = H(x - 1, y + 1), b = H(x, y + 1), br = H(x + 1, y + 1);
        const dx = (tr + 2 * r + br) - (tl + 2 * l + bl);
        const dy = (bl + 2 * b + br) - (tl + 2 * t + tr);
        let nx = -dx * strength, ny = -dy * strength, nz = 1;
        const len = Math.sqrt(nx * nx + ny * ny + nz * nz);
        nx /= len; ny /= len; nz /= len;
        const k = (y * w + x) * 4;
        d[k] = (nx * 0.5 + 0.5) * 255;
        d[k + 1] = (ny * 0.5 + 0.5) * 255;
        d[k + 2] = (nz * 0.5 + 0.5) * 255;
        d[k + 3] = 255;
      }
    }
    octx.putImageData(img, 0, 0);
    out.update();
    return out;
  }

  // ---------- 程序化纹理 ----------
  const Tex = {};

  // 灰度 fbm 噪点（白底乘算细节）
  Tex.noise = function (scene, name, size, base, amp, freq, seed) {
    const t = dynTex(name, size, size, scene);
    const ctx = t.getContext();
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rnd = U.rng(seed || 7);
    const offx = rnd() * 100, offy = rnd() * 100;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const n = U.fbm2(x / size * freq + offx, y / size * freq + offy, 5);
        const v = Math.max(0, Math.min(255, base + (n - 0.5) * 2 * amp));
        const k = (y * size + x) * 4;
        d[k] = d[k + 1] = d[k + 2] = v; d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    t.update();
    return t;
  };

  // 黄铜铜绿（全幅 albedo：底色 + 铜绿斑 + 划痕）
  Tex.patina = function (scene, name, size, seed) {
    const t = dynTex(name, size, size, scene);
    const ctx = t.getContext();
    const img = ctx.createImageData(size, size);
    const d = img.data;
    const rnd = U.rng(seed || 13);
    const ox = rnd() * 90, oy = rnd() * 90;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size, v = y / size;
        const blotch = U.fbm2(u * 5 + ox, v * 5 + oy, 5);
        const fine = U.fbm2(u * 23 + 31, v * 23 + 17, 3);
        // 基色 氧化黄铜
        let r = 138, g = 104, b = 48;
        const shade = 0.82 + fine * 0.36;
        r *= shade; g *= shade; b *= shade;
        // 铜绿
        const pat = U.smoothstep(0.52, 0.78, blotch) * (0.55 + 0.45 * fine);
        r = U.lerp(r, 62, pat); g = U.lerp(g, 122, pat); b = U.lerp(b, 104, pat);
        // 暗氧化
        const dk = U.smoothstep(0.62, 0.9, U.fbm2(u * 9 + 5, v * 9 + 9, 4)) * 0.4;
        r *= 1 - dk * 0.5; g *= 1 - dk * 0.45; b *= 1 - dk * 0.4;
        const k = (y * size + x) * 4;
        d[k] = r; d[k + 1] = g; d[k + 2] = b; d[k + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    // 划痕
    ctx.strokeStyle = "rgba(210,180,110,0.16)";
    const rnd2 = U.rng((seed || 13) + 1);
    for (let i = 0; i < 26; i++) {
      ctx.lineWidth = 0.6 + rnd2() * 1.1;
      ctx.beginPath();
      const x0 = rnd2() * size, y0 = rnd2() * size;
      ctx.moveTo(x0, y0);
      ctx.lineTo(x0 + (rnd2() - 0.5) * 90, y0 + (rnd2() - 0.5) * 26);
      ctx.stroke();
    }
    t.update();
    return t;
  };

  // 装甲板图案高度图：边框沟槽 + 角铆钉 + 中央蚀刻纹样 + 焊缝
  // variant: 0 卷草弧纹 / 1 横线+铆排 / 2 素板+焊缝
  Tex.plateHeight = function (scene, name, size, variant, seed) {
    const t = dynTex(name, size, size, scene);
    const ctx = t.getContext();
    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);
    const rnd = U.rng(seed || 3);
    const S = size;
    // 噪声底
    const img = ctx.getImageData(0, 0, S, S);
    const d = img.data;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const n = (U.fbm2(x / S * 14 + seed, y / S * 14, 4) - 0.5) * 26;
      const k = (y * S + x) * 4;
      d[k] += n; d[k + 1] += n; d[k + 2] += n;
    }
    ctx.putImageData(img, 0, 0);
    // 边框沟槽
    const m = S * 0.07;
    ctx.strokeStyle = "#3a3a3a";
    ctx.lineWidth = S * 0.016;
    ctx.strokeRect(m, m, S - 2 * m, S - 2 * m);
    ctx.strokeStyle = "#c8c8c8";
    ctx.lineWidth = S * 0.006;
    ctx.strokeRect(m + S * 0.022, m + S * 0.022, S - 2 * (m + S * 0.022), S - 2 * (m + S * 0.022));
    // 角部铆钉（凸起圆点）
    const rivet = (x, y, r) => {
      const g = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, r * 0.1, x, y, r);
      g.addColorStop(0, "#f2f2f2"); g.addColorStop(0.7, "#b0b0b0"); g.addColorStop(1, "#5a5a5a");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(x, y, r, 0, U.TAU); ctx.fill();
    };
    const rm = m + S * 0.055;
    const nr = 3;
    for (let i = 0; i < nr; i++) {
      const f = (i + 0.5) / nr;
      rivet(rm + f * (S - 2 * rm), rm, S * 0.016);
      rivet(rm + f * (S - 2 * rm), S - rm, S * 0.016);
      rivet(rm, rm + f * (S - 2 * rm), S * 0.016);
      rivet(S - rm, rm + f * (S - 2 * rm), S * 0.016);
    }
    // 中央纹样
    ctx.save();
    ctx.translate(S / 2, S / 2);
    if (variant === 0) {
      // 卷草弧纹
      ctx.strokeStyle = "#4a4a4a"; ctx.lineWidth = S * 0.012;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, S * (0.14 + i * 0.075), Math.PI * 0.15 + i, Math.PI * 1.2 + i);
        ctx.stroke();
      }
      ctx.strokeStyle = "#d0d0d0"; ctx.lineWidth = S * 0.005;
      for (let i = 0; i < 4; i++) {
        ctx.beginPath();
        ctx.arc(0, 0, S * (0.14 + i * 0.075) + S * 0.012, Math.PI * 0.15 + i, Math.PI * 1.2 + i);
        ctx.stroke();
      }
      // 中心花饰
      ctx.fillStyle = "#565656";
      for (let i = 0; i < 8; i++) {
        const a = i / 8 * U.TAU;
        ctx.beginPath();
        ctx.ellipse(Math.cos(a) * S * 0.06, Math.sin(a) * S * 0.06, S * 0.028, S * 0.012, a, 0, U.TAU);
        ctx.fill();
      }
    } else if (variant === 1) {
      // 横向蚀刻线 + 中部铆排
      ctx.strokeStyle = "#4c4c4c"; ctx.lineWidth = S * 0.008;
      for (let i = -2; i <= 2; i++) {
        ctx.beginPath();
        ctx.moveTo(-S * 0.32, i * S * 0.11);
        ctx.lineTo(S * 0.32, i * S * 0.11);
        ctx.stroke();
      }
      for (let i = 0; i < 5; i++) rivet(-S * 0.28 + i * S * 0.14, 0, S * 0.02);
    } else {
      // 素板 + 焊缝点 + 检修刻线
      ctx.strokeStyle = "#585858"; ctx.lineWidth = S * 0.006;
      ctx.beginPath();
      ctx.moveTo(-S * 0.3, -S * 0.18); ctx.lineTo(S * 0.18, -S * 0.18);
      ctx.moveTo(-S * 0.3, S * 0.22); ctx.lineTo(-S * 0.05, S * 0.22);
      ctx.stroke();
      // 焊缝
      ctx.strokeStyle = "#9a9a9a"; ctx.lineWidth = S * 0.02;
      ctx.setLineDash([S * 0.02, S * 0.014]);
      ctx.beginPath(); ctx.moveTo(-S * 0.34, S * 0.02); ctx.lineTo(S * 0.34, S * 0.02); ctx.stroke();
      ctx.setLineDash([]);
      // 刻字痕
      ctx.fillStyle = "#6a6a6a";
      ctx.font = `${S * 0.05}px monospace`;
      ctx.fillText("NO." + (100 + Math.floor(rnd() * 899)), -S * 0.3, S * 0.34);
    }
    ctx.restore();
    t.update();
    return t;
  };

  // 符文条带（白 glyph / 透明底）
  Tex.runes = function (scene, name, w, h, seed) {
    const t = dynTex(name, w, h, scene);
    const ctx = t.getContext();
    ctx.clearRect(0, 0, w, h);
    const rnd = U.rng(seed || 21);
    ctx.strokeStyle = "#7dfce8";
    ctx.fillStyle = "#7dfce8";
    ctx.lineWidth = Math.max(2, h * 0.06);
    ctx.lineCap = "round";
    const n = Math.floor(w / (h * 0.9));
    for (let i = 0; i < n; i++) {
      const cx = (i + 0.5) * (w / n), cy = h / 2;
      const s = h * 0.3;
      ctx.beginPath();
      const strokes = 2 + Math.floor(rnd() * 3);
      let px = cx + (rnd() - 0.5) * s, py = cy + (rnd() - 0.5) * s;
      ctx.moveTo(px, py);
      for (let k = 0; k < strokes; k++) {
        px = cx + (rnd() - 0.5) * s * 1.6; py = cy + (rnd() - 0.5) * s * 1.6;
        ctx.lineTo(px, py);
      }
      ctx.stroke();
      if (rnd() > 0.5) {
        ctx.beginPath();
        ctx.arc(cx + (rnd() - 0.5) * s, cy + (rnd() - 0.5) * s, s * 0.22, 0, U.TAU);
        ctx.stroke();
      }
    }
    t.update();
    t.hasAlpha = true;
    return t;
  };

  // 机械眼虹膜（光圈叶片 + 刻度环）
  Tex.iris = function (scene, size) {
    const t = dynTex("irisTex", size, size, scene);
    const ctx = t.getContext();
    ctx.fillStyle = "#1a1e24";
    ctx.fillRect(0, 0, size, size);
    const cx = size / 2, cy = size / 2;
    // 光圈叶片
    const blades = 9;
    for (let i = 0; i < blades; i++) {
      const a0 = i / blades * U.TAU;
      ctx.fillStyle = i % 2 ? "#2c333c" : "#232930";
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a0) * size * 0.48, cy + Math.sin(a0) * size * 0.48);
      ctx.arc(cx, cy, size * 0.48, a0, a0 + U.TAU / blades * 1.25);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = "#454e59"; ctx.lineWidth = size * 0.006;
      ctx.stroke();
    }
    // 内环刻度
    ctx.strokeStyle = "#59e8d8"; ctx.lineWidth = size * 0.012;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.2, 0, U.TAU); ctx.stroke();
    ctx.strokeStyle = "#3a424c"; ctx.lineWidth = size * 0.008;
    for (let i = 0; i < 36; i++) {
      const a = i / 36 * U.TAU;
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * size * 0.24, cy + Math.sin(a) * size * 0.24);
      ctx.lineTo(cx + Math.cos(a) * size * (i % 3 ? 0.28 : 0.31), cy + Math.sin(a) * size * (i % 3 ? 0.28 : 0.31));
      ctx.stroke();
    }
    // 中心发光孔
    const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, size * 0.16);
    g.addColorStop(0, "#bffcf2"); g.addColorStop(0.5, "#37c8b8"); g.addColorStop(1, "#0c3a38");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.16, 0, U.TAU); ctx.fill();
    t.update();
    return t;
  };

  // 铭牌
  Tex.nameplate = function (scene, w, h) {
    const t = dynTex("nameplateTex", w, h, scene);
    const ctx = t.getContext();
    // 黄铜底
    const g = ctx.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, "#a8843e"); g.addColorStop(0.5, "#8a6a30"); g.addColorStop(1, "#6e5426");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 噪点
    const img = ctx.getImageData(0, 0, w, h); const d = img.data;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const n = (U.fbm2(x / w * 30, y / h * 8, 3) - 0.5) * 30;
      const k = (y * w + x) * 4;
      d[k] += n; d[k + 1] += n * 0.8; d[k + 2] += n * 0.5;
    }
    ctx.putImageData(img, 0, 0);
    // 边框
    ctx.strokeStyle = "#4c3a18"; ctx.lineWidth = h * 0.05;
    ctx.strokeRect(h * 0.08, h * 0.08, w - h * 0.16, h - h * 0.16);
    ctx.strokeStyle = "#d8b86a"; ctx.lineWidth = h * 0.015;
    ctx.strokeRect(h * 0.13, h * 0.13, w - h * 0.26, h - h * 0.26);
    // 文字
    ctx.fillStyle = "#2e230e";
    ctx.textAlign = "center";
    ctx.font = `bold ${h * 0.3}px Georgia, "Times New Roman", serif`;
    ctx.fillText("MACHAENA CETUS", w / 2, h * 0.44);
    ctx.font = `${h * 0.16}px Georgia, serif`;
    ctx.fillText("ÆTHERWORKS  ·  Nº 001  ·  ANNO 1889", w / 2, h * 0.72);
    // 螺钉
    for (const [sx, sy] of [[h * 0.24, h * 0.24], [w - h * 0.24, h * 0.24], [h * 0.24, h - h * 0.24], [w - h * 0.24, h - h * 0.24]]) {
      ctx.fillStyle = "#54401c";
      ctx.beginPath(); ctx.arc(sx, sy, h * 0.07, 0, U.TAU); ctx.fill();
      ctx.strokeStyle = "#c8a858"; ctx.lineWidth = h * 0.02;
      ctx.beginPath(); ctx.moveTo(sx - h * 0.05, sy); ctx.lineTo(sx + h * 0.05, sy); ctx.stroke();
    }
    t.update();
    return t;
  };

  // 压力表盘
  Tex.gauge = function (scene, size) {
    const t = dynTex("gaugeTex", size, size, scene);
    const ctx = t.getContext();
    const cx = size / 2, cy = size / 2;
    ctx.fillStyle = "#0e1216"; ctx.fillRect(0, 0, size, size);
    const g = ctx.createRadialGradient(cx, cy * 0.8, size * 0.1, cx, cy, size * 0.5);
    g.addColorStop(0, "#e8e0c8"); g.addColorStop(1, "#b8ae90");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.44, 0, U.TAU); ctx.fill();
    ctx.strokeStyle = "#6e5426"; ctx.lineWidth = size * 0.03;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.45, 0, U.TAU); ctx.stroke();
    // 刻度
    ctx.strokeStyle = "#2a2416";
    for (let i = 0; i <= 24; i++) {
      const a = Math.PI * 0.75 + (i / 24) * Math.PI * 1.5;
      const r0 = size * (i % 4 ? 0.36 : 0.32), r1 = size * 0.4;
      ctx.lineWidth = size * (i % 4 ? 0.008 : 0.016);
      ctx.beginPath();
      ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
      ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
      ctx.stroke();
    }
    // 红区
    ctx.strokeStyle = "#a03828"; ctx.lineWidth = size * 0.02;
    ctx.beginPath(); ctx.arc(cx, cy, size * 0.38, Math.PI * 1.9, Math.PI * 2.25); ctx.stroke();
    ctx.fillStyle = "#3a3222";
    ctx.font = `${size * 0.09}px Georgia, serif`;
    ctx.textAlign = "center";
    ctx.fillText("ÆTHER", cx, cy + size * 0.22);
    ctx.font = `${size * 0.06}px Georgia, serif`;
    ctx.fillText("psi × 100", cx, cy + size * 0.32);
    t.update();
    return t;
  };

  // 柔光点（粒子/光斑）
  Tex.softDot = function (scene, size) {
    const t = dynTex("softDot", size, size, scene, false);
    const ctx = t.getContext();
    const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    g.addColorStop(0, "rgba(255,255,255,1)");
    g.addColorStop(0.35, "rgba(255,255,255,0.55)");
    g.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, size, size);
    t.update();
    t.hasAlpha = true;
    return t;
  };

  // 蒸汽团
  Tex.steam = function (scene, size) {
    const t = dynTex("steamTex", size, size, scene, false);
    const ctx = t.getContext();
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        const u = x / size - 0.5, v = y / size - 0.5;
        const r = Math.sqrt(u * u + v * v) * 2;
        const n = U.fbm2(x / size * 6, y / size * 6, 4);
        let a = U.clamp01(1 - r) * (0.5 + n * 0.8);
        a = Math.max(0, a - 0.15);
        const k = (y * size + x) * 4;
        d[k] = d[k + 1] = d[k + 2] = 225;
        d[k + 3] = a * 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    t.update();
    t.hasAlpha = true;
    return t;
  };

  // 鳍膜：根部深、边缘亮青 + 脉络
  Tex.membrane = function (scene, w, h) {
    const t = dynTex("membraneTex", w, h, scene);
    const ctx = t.getContext();
    const g = ctx.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, "#0a2430");
    g.addColorStop(0.55, "#124a52");
    g.addColorStop(0.85, "#2a8a8a");
    g.addColorStop(1, "#6ee8dc");
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    // 脉络
    ctx.strokeStyle = "rgba(140,255,235,0.5)";
    const rnd = U.rng(55);
    for (let i = 0; i < 14; i++) {
      ctx.lineWidth = 1 + rnd() * 2.4;
      ctx.beginPath();
      let y0 = rnd() * h;
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += w / 8) {
        y0 += (rnd() - 0.5) * h * 0.16;
        ctx.lineTo(x, U.clamp(y0, 2, h - 2));
      }
      ctx.stroke();
    }
    // 边缘亮线
    ctx.strokeStyle = "rgba(190,255,245,0.9)";
    ctx.lineWidth = w * 0.012;
    ctx.beginPath(); ctx.moveTo(w - 2, 0); ctx.lineTo(w - 2, h); ctx.stroke();
    t.update();
    return t;
  };

  // 锈斑补丁
  Tex.rust = function (scene, size) {
    const t = dynTex("rustTex", size, size, scene);
    const ctx = t.getContext();
    const img = ctx.createImageData(size, size);
    const d = img.data;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
      const n = U.fbm2(x / size * 8 + 40, y / size * 8 + 60, 5);
      const f = U.fbm2(x / size * 26, y / size * 26, 3);
      let r = 96, g = 66, b = 44;
      const pat = U.smoothstep(0.4, 0.75, n);
      r = U.lerp(r, 148, pat); g = U.lerp(g, 82, pat); b = U.lerp(b, 40, pat);
      const sp = f > 0.62 ? 1.35 : 0.85;
      const k = (y * size + x) * 4;
      d[k] = r * sp; d[k + 1] = g * sp; d[k + 2] = b * sp; d[k + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
    t.update();
    return t;
  };

  // 船体斑驳（白底乘算）
  Tex.hullMottle = function (scene, size) {
    return Tex.noise(scene, "hullMottle", size, 232, 26, 9, 99);
  };

  // ---------- 环境立方图（程序化，对称设计） ----------
  function buildEnvTexture(scene) {
    const size = 64;
    const faces = [];
    // 方向着色：深蓝渐变 + 暖光瓣 + 冷光瓣（对称设计，面序误差不影响观感）
    function faceDir(fi, u, v) {
      // u,v ∈ [-1,1]
      switch (fi) {
        case 0: return [1, -v, -u];
        case 1: return [-1, -v, u];
        case 2: return [u, 1, v];
        case 3: return [u, -1, -v];
        case 4: return [u, -v, 1];
        default: return [-u, -v, -1];
      }
    }
    for (let fi = 0; fi < 6; fi++) {
      const data = new Uint8Array(size * size * 4);
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          const u = (x + 0.5) / size * 2 - 1;
          const v = (y + 0.5) / size * 2 - 1;
          let [dx, dy, dz] = faceDir(fi, u, v);
          const il = 1 / Math.sqrt(dx * dx + dy * dy + dz * dz);
          dx *= il; dy *= il; dz *= il;
          const hgt = dy * 0.5 + 0.5;
          // 基础渐变：深海蓝
          let r = U.lerp(0.015, 0.05, hgt);
          let g = U.lerp(0.03, 0.09, hgt);
          let b = U.lerp(0.06, 0.16, hgt);
          // 暖光瓣（上方主光）
          const w = Math.max(0, dx * 0.35 + dy * 0.85 + dz * 0.2);
          const warm = Math.pow(w, 24) * 1.6;
          r += warm * 1.0; g += warm * 0.72; b += warm * 0.38;
          // 冷光瓣（侧后青色补光）
          const c = Math.max(0, dx * -0.6 + dy * 0.15 + dz * -0.75);
          const cool = Math.pow(c, 14) * 0.5;
          r += cool * 0.2; g += cool * 0.7; b += cool * 0.8;
          // 底部微光（反射地面）
          const fl = Math.max(0, -dy);
          r += fl * fl * 0.02; g += fl * fl * 0.05; b += fl * fl * 0.08;
          const k = (y * size + x) * 4;
          data[k] = Math.min(255, r * 255);
          data[k + 1] = Math.min(255, g * 255);
          data[k + 2] = Math.min(255, b * 255);
          data[k + 3] = 255;
        }
      }
      faces.push(data);
    }
    try {
      const tex = new BABYLON.RawCubeTexture(scene, faces, size,
        BABYLON.Constants.TEXTUREFORMAT_RGBA,
        BABYLON.Constants.TEXTURETYPE_UNSIGNED_INT,
        true, false, BABYLON.Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
      tex.gammaSpace = false;
      tex.name = "procEnv";
      return tex;
    } catch (e) {
      console.warn("RawCubeTexture 失败，回退", e);
      return null;
    }
  }

  // ---------- 着色器 ----------
  function defineShaders() {
    BABYLON.Effect.ShadersStore["mwEnergyVertexShader"] = [
      "precision highp float;",
      "attribute vec3 position;",
      "attribute vec2 uv;",
      "uniform mat4 worldViewProjection;",
      "varying vec2 vUv;",
      "void main(){ vUv = uv; gl_Position = worldViewProjection * vec4(position, 1.0); }"
    ].join("\n");
    BABYLON.Effect.ShadersStore["mwEnergyFragmentShader"] = [
      "precision highp float;",
      "varying vec2 vUv;",
      "uniform float time;",
      "uniform vec3 uBase;",
      "uniform vec3 uGlow;",
      "uniform float speed;",
      "uniform float density;",
      "uniform float pulse;",
      "void main(){",
      "  float f = fract(vUv.x * density - time * speed);",
      "  float band = smoothstep(0.0, 0.10, f) * smoothstep(0.46, 0.20, f);",
      "  float band2 = smoothstep(0.55, 0.62, f) * smoothstep(0.98, 0.75, f) * 0.45;",
      "  float shade = 0.5 + 0.5 * cos((vUv.y - 0.28) * 6.28318);",
      "  float flick = 0.92 + 0.08 * sin(time * 6.3 + vUv.x * 24.0);",
      "  vec3 col = uBase * (0.55 + 0.45 * shade) + uGlow * (band + band2) * pulse * flick;",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
    BABYLON.Effect.ShadersStore["mwBackdropVertexShader"] = [
      "precision highp float;",
      "attribute vec3 position;",
      "uniform mat4 worldViewProjection;",
      "varying vec3 vPos;",
      "void main(){ vPos = position; gl_Position = worldViewProjection * vec4(position, 1.0); }"
    ].join("\n");
    BABYLON.Effect.ShadersStore["mwBackdropFragmentShader"] = [
      "precision highp float;",
      "varying vec3 vPos;",
      "uniform float time;",
      "float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }",
      "float vnoise(vec2 p){",
      "  vec2 i = floor(p); vec2 f = fract(p);",
      "  vec2 u = f * f * (3.0 - 2.0 * f);",
      "  float a = hash(i), b = hash(i + vec2(1.0, 0.0));",
      "  float c = hash(i + vec2(0.0, 1.0)), d = hash(i + vec2(1.0, 1.0));",
      "  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);",
      "}",
      "float fbm(vec2 p){",
      "  float s = 0.0; float a = 0.5;",
      "  for(int i = 0; i < 4; i++){ s += a * vnoise(p); p *= 2.07; a *= 0.5; }",
      "  return s;",
      "}",
      "void main(){",
      "  vec3 d = normalize(vPos);",
      "  float h = d.y * 0.5 + 0.5;",
      "  vec3 col = mix(vec3(0.008, 0.018, 0.038), vec3(0.028, 0.062, 0.105), smoothstep(0.0, 1.0, h));",
      "  float n1 = fbm(d.xz * 2.4 + vec2(time * 0.008, d.y * 1.6));",
      "  col += vec3(0.015, 0.075, 0.085) * pow(n1, 2.6) * 0.9;",
      "  float n2 = fbm(d.xy * 3.3 - vec2(0.0, time * 0.006) + 7.0);",
      "  col += vec3(0.05, 0.028, 0.085) * pow(n2, 3.2) * 0.55;",
      "  vec2 sp = floor(d.xz * 160.0 + d.y * 55.0);",
      "  float st = hash(sp);",
      "  float star = smoothstep(0.9965, 1.0, st) * (0.6 + 0.4 * sin(time * 1.7 + st * 60.0));",
      "  col += vec3(0.55, 0.75, 1.0) * star * 0.4 * smoothstep(0.05, 0.55, h);",
      "  col *= 0.7 + 0.3 * smoothstep(-0.9, 0.3, d.y);",
      "  gl_FragColor = vec4(col, 1.0);",
      "}"
    ].join("\n");
  }

  // ---------- 材质库 ----------
  const Mat = {};

  Mat.build = function (scene) {
    defineShaders();
    const M = {};
    const T = {};

    // 纹理
    T.patina = Tex.patina(scene, "patinaTex", 512, 13);
    T.noiseFine = Tex.noise(scene, "noiseFine", 256, 236, 22, 18, 7);
    T.plateH = [
      Tex.plateHeight(scene, "plateH0", 512, 0, 3),
      Tex.plateHeight(scene, "plateH1", 512, 1, 11),
      Tex.plateHeight(scene, "plateH2", 512, 2, 29)
    ];
    T.plateN = T.plateH.map((h, i) => heightToNormal(scene, h, 2.2));
    T.runes = Tex.runes(scene, "runeTex", 512, 64, 21);
    T.iris = Tex.iris(scene, 256);
    T.nameplate = Tex.nameplate(scene, 512, 160);
    T.gauge = Tex.gauge(scene, 256);
    T.softDot = Tex.softDot(scene, 64);
    T.steam = Tex.steam(scene, 128);
    T.membrane = Tex.membrane(scene, 256, 128);
    T.rust = Tex.rust(scene, 256);
    T.hullMottle = Tex.hullMottle(scene, 512);
    Mat.tex = T;

    const pbr = (name, setup) => {
      const m = new BABYLON.PBRMaterial(name, scene);
      setup(m);
      return m;
    };

    // 氧化黄铜（主装甲/结构）
    M.brassAged = pbr("brassAged", (m) => {
      m.albedoTexture = T.patina;
      m.albedoColor = new C3(1, 1, 1);
      m.metallic = 0.88; m.roughness = 0.44;
      m.bumpTexture = T.noiseFine; m.bumpTexture.level = 0.35;
    });
    // 抛光黄铜/青铜（装饰环、透镜圈）
    M.brassPolished = pbr("brassPolished", (m) => {
      m.albedoTexture = T.noiseFine;
      m.albedoColor = new C3(0.82, 0.62, 0.26);
      m.metallic = 0.96; m.roughness = 0.22;
    });
    // 暗黄铜（铆钉/紧固件）
    M.brassDark = pbr("brassDark", (m) => {
      m.albedoColor = new C3(0.42, 0.32, 0.15);
      m.metallic = 0.9; m.roughness = 0.5;
    });
    // 蓝钢
    M.steelBlue = pbr("steelBlue", (m) => {
      m.albedoTexture = T.noiseFine;
      m.albedoColor = new C3(0.44, 0.51, 0.6);
      m.metallic = 0.85; m.roughness = 0.3;
      // 微弱湿面清漆：鳍/装甲板边缘转向光源时高光更亮
      m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.45; m.clearCoat.roughness = 0.18;
    });
    // 暗钢（结构）
    M.steelDark = pbr("steelDark", (m) => {
      m.albedoTexture = T.noiseFine;
      m.albedoColor = new C3(0.24, 0.27, 0.31);
      m.metallic = 0.78; m.roughness = 0.55;
    });
    // 铸铁（内部机构）
    M.ironDark = pbr("ironDark", (m) => {
      m.albedoColor = new C3(0.13, 0.145, 0.17);
      m.metallic = 0.68; m.roughness = 0.7;
    });
    // 深海蓝 enamel（主装甲漆面）+ 清漆
    const enamel = (name, col, rough) => pbr(name, (m) => {
      m.albedoColor = col;
      m.albedoTexture = T.noiseFine;
      m.metallic = 0.25; m.roughness = rough;
      m.clearCoat.isEnabled = true;
      m.clearCoat.intensity = 0.62;
      m.clearCoat.roughness = 0.14;
    });
    M.enamelBlue = enamel("enamelBlue", new C3(0.055, 0.19, 0.33), 0.32);
    M.enamelBlue2 = enamel("enamelBlue2", new C3(0.04, 0.15, 0.27), 0.36);
    M.enamelDeep = enamel("enamelDeep", new C3(0.035, 0.115, 0.21), 0.4);
    // 铜（管件接头）
    M.copper = pbr("copper", (m) => {
      m.albedoTexture = T.patina;
      m.albedoColor = new C3(1.05, 0.82, 0.62);
      m.metallic = 0.92; m.roughness = 0.36;
    });
    // 玻璃 lens
    M.glass = pbr("glass", (m) => {
      m.albedoColor = new C3(0.62, 0.85, 0.92);
      m.metallic = 0.0; m.roughness = 0.06;
      m.alpha = 0.22;
      m.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.backFaceCulling = false;
      m.environmentIntensity = 1.6;
    });
    // 水晶（核心悬浮晶体）
    M.crystal = pbr("crystal", (m) => {
      m.albedoColor = new C3(0.35, 0.85, 0.82);
      m.emissiveColor = new C3(0.1, 0.55, 0.52);
      m.metallic = 0.0; m.roughness = 0.12;
      m.alpha = 0.62;
      m.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.backFaceCulling = false;
    });
    // 能量发光体
    M.energy = pbr("energy", (m) => {
      m.albedoColor = new C3(0.02, 0.05, 0.05);
      m.emissiveColor = new C3(0.28, 1.5, 1.38);
      m.metallic = 0.0; m.roughness = 0.4;
    });
    M.energySoft = pbr("energySoft", (m) => {
      m.albedoColor = new C3(0.02, 0.04, 0.05);
      m.emissiveColor = new C3(0.16, 0.75, 0.72);
      m.metallic = 0.0; m.roughness = 0.5;
    });
    M.amber = pbr("amber", (m) => {
      m.albedoColor = new C3(0.1, 0.05, 0.02);
      m.emissiveColor = new C3(1.5, 0.72, 0.22);
      m.metallic = 0.0; m.roughness = 0.4;
    });
    // 鳍膜
    M.membrane = pbr("membrane", (m) => {
      m.albedoTexture = T.membrane;
      m.albedoColor = new C3(0.7, 0.9, 0.95);
      m.emissiveTexture = T.membrane;
      m.emissiveColor = new C3(0.5, 0.9, 0.88);
      m.metallic = 0.0; m.roughness = 0.45;
      m.alpha = 0.55;
      m.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.backFaceCulling = false;
      m.twoSidedLighting = true;
    });
    // 符文（alpha from albedo）
    M.rune = pbr("rune", (m) => {
      m.albedoTexture = T.runes;
      m.albedoTexture.hasAlpha = true;
      m.useAlphaFromAlbedoTexture = true;
      m.emissiveTexture = T.runes;
      m.emissiveColor = new C3(0.5, 1.6, 1.5);
      m.metallic = 0.0; m.roughness = 0.6;
      m.backFaceCulling = false;
      m.alpha = 0.98;
    });
    // 灯笼玻璃
    M.lanternGlass = pbr("lanternGlass", (m) => {
      m.albedoColor = new C3(0.9, 0.62, 0.3);
      m.emissiveColor = new C3(1.1, 0.55, 0.16);
      m.metallic = 0.0; m.roughness = 0.35;
      m.alpha = 0.5;
      m.transparencyMode = BABYLON.PBRMaterial.PBRMATERIAL_ALPHABLEND;
      m.backFaceCulling = false;
    });
    // 锈斑补丁
    M.patchRust = pbr("patchRust", (m) => {
      m.albedoTexture = T.rust;
      m.metallic = 0.55; m.roughness = 0.85;
    });
    // 铭牌
    M.nameplate = pbr("nameplateMat", (m) => {
      m.albedoTexture = T.nameplate;
      m.metallic = 0.75; m.roughness = 0.4;
    });
    // 表盘
    M.gaugeFace = pbr("gaugeFace", (m) => {
      m.albedoTexture = T.gauge;
      m.metallic = 0.1; m.roughness = 0.5;
    });
    // 船体底漆（板间可见）
    M.hullUnder = pbr("hullUnder", (m) => {
      m.albedoTexture = T.hullMottle;
      m.albedoColor = new C3(1, 1, 1);
      m.metallic = 0.55; m.roughness = 0.52;
      m.bumpTexture = T.noiseFine; m.bumpTexture.level = 0.5;
    });
    // 黑色（格栅/孔洞）
    M.black = pbr("blackMat", (m) => {
      m.albedoColor = new C3(0.02, 0.025, 0.03);
      m.metallic = 0.2; m.roughness = 0.9;
    });
    // 船体外壳（主 hull，顶点色驱动）
    M.hull = pbr("hullMat", (m) => {
      m.albedoTexture = T.hullMottle;
      m.albedoColor = new C3(1, 1, 1);
      m.metallic = 0.6; m.roughness = 0.48;
      m.bumpTexture = T.noiseFine; m.bumpTexture.level = 0.45;
    });
    // 空腔暗部
    M.cavity = pbr("cavityMat", (m) => {
      m.albedoColor = new C3(0.03, 0.04, 0.05);
      m.emissiveColor = new C3(0.012, 0.05, 0.05);
      m.metallic = 0.4; m.roughness = 0.85;
      m.backFaceCulling = false;
    });
    // 白珐琅（仪表框等小件）
    M.enamelIvory = pbr("enamelIvory", (m) => {
      m.albedoColor = new C3(0.82, 0.78, 0.66);
      m.metallic = 0.1; m.roughness = 0.35;
      m.clearCoat.isEnabled = true; m.clearCoat.intensity = 0.4;
    });
    Mat.mats = M;

    // ---------- 着色器材质 ----------
    const mkEnergy = (name, base, glow, speed, density) => {
      const sm = new BABYLON.ShaderMaterial(name, scene, { vertex: "mwEnergy", fragment: "mwEnergy" }, {
        attributes: ["position", "uv"],
        uniforms: ["worldViewProjection", "time", "uBase", "uGlow", "speed", "density", "pulse"]
      });
      sm.setColor3("uBase", base);
      sm.setColor3("uGlow", glow);
      sm.setFloat("speed", speed);
      sm.setFloat("density", density);
      sm.setFloat("pulse", 1.0);
      sm.backFaceCulling = false;
      return sm;
    };
    M.flowA = mkEnergy("flowA", new C3(0.05, 0.22, 0.24), new C3(0.3, 1.5, 1.4), 0.55, 3.0);
    M.flowB = mkEnergy("flowB", new C3(0.2, 0.14, 0.05), new C3(1.5, 0.85, 0.3), 0.4, 2.2);
    Mat.flowMats = [M.flowA, M.flowB];

    const bg = new BABYLON.ShaderMaterial("backdropMat", scene, { vertex: "mwBackdrop", fragment: "mwBackdrop" }, {
      attributes: ["position"],
      uniforms: ["worldViewProjection", "time"]
    });
    bg.backFaceCulling = false;
    bg.fogEnabled = false;
    M.backdrop = bg;

    // 环境贴图
    const env = buildEnvTexture(scene);
    if (env) {
      scene.environmentTexture = env;
      scene.environmentIntensity = 0.9;
    }
    Mat.env = env;

    // 每帧 uniform 更新
    Mat.tick = function (time) {
      M.flowA.setFloat("time", time);
      M.flowB.setFloat("time", time * 1.3 + 3.0);
      bg.setFloat("time", time);
    };

    return M;
  };

  MW.Mat = Mat;
})();
