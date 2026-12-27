// ============================================================
// ui/hud.js —— HUD 绑定
// 加载遮罩进度 / 视角切换 / 昼夜 / 重置 / 光照滑块 / 雾气 / Bloom
// 快捷键：V 视角 · N 昼夜 · F 雾气
// ============================================================

export function createHUD({ onOrbit, onFPS, onDayNight, onReset, onLightScale, onFog, onBloom, onFpsClick }) {
  const $ = (id) => document.getElementById(id);
  const loading = $('loading');
  const loadbar = $('loadbar');
  const loadtext = $('loadtext');
  const btnOrbit = $('btn-orbit');
  const btnFPS = $('btn-fps');
  const btnDayNight = $('btn-daynight');
  const btnReset = $('btn-reset');
  const slLight = $('sl-light');
  const slLightVal = $('sl-light-val');
  const tgFog = $('tg-fog');
  const tGBloom = $('tg-bloom');
  const stats = $('stats');
  const crosshair = $('crosshair');
  const modeHint = $('mode-hint');
  const gpuWarn = $('gpu-warn');
  const gpuWarnAdapter = $('gpu-warn-adapter');

  let mode = 'orbit';
  let adapter = null;
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  /** 显卡适配器状态：软件渲染时给出醒目的中文警告与解决办法 */
  function setAdapter(a) {
    adapter = a;
    const soft = !!(a && a.software);
    document.documentElement.dataset.gpu = soft ? 'software' : 'hardware';
    if (gpuWarn) gpuWarn.hidden = !soft;
    if (soft && gpuWarnAdapter) gpuWarnAdapter.textContent = a.label;
    if (a) {
      console.log(`[铁匠街] WebGL 适配器：${a.renderer} → ${soft ? 'CPU 软件渲染（未使用显卡）' : 'GPU 硬件加速'}`);
    }
  }

  function setLoading(pct, text) {
    loadbar.style.width = `${Math.round(pct * 100)}%`;
    if (text) loadtext.textContent = text;
  }
  function hideLoading() {
    loading.classList.add('hidden');
    setTimeout(() => { loading.style.display = 'none'; }, 900);
  }

  function setMode(m) {
    mode = m;
    btnOrbit.classList.toggle('active', m === 'orbit');
    btnFPS.classList.toggle('active', m === 'fps');
    crosshair.style.display = m === 'fps' ? 'block' : 'none';
    modeHint.textContent = m === 'fps'
      ? '第一人称 · 点击画面锁定鼠标 · WASD 移动 · Shift 疾跑 · Esc 释放'
      : '第三人称观察模式 · 拖拽旋转场景';
    modeHint.style.opacity = '1';
    clearTimeout(setMode._t);
    setMode._t = setTimeout(() => { modeHint.style.opacity = '0.35'; }, 4200);
    if (m === 'orbit') onOrbit?.();
    else onFPS?.();
  }

  btnOrbit.addEventListener('click', () => setMode('orbit'));
  btnFPS.addEventListener('click', () => setMode('fps'));
  btnDayNight.addEventListener('click', () => onDayNight?.());
  btnReset.addEventListener('click', () => onReset?.());
  slLight.addEventListener('input', () => {
    const v = parseFloat(slLight.value);
    slLightVal.textContent = v.toFixed(1);
    onLightScale?.(v);
  });
  tgFog.addEventListener('change', () => onFog?.(tgFog.checked));
  tGBloom.addEventListener('change', () => onBloom?.(tGBloom.checked));

  // 快捷键
  window.addEventListener('keydown', (e) => {
    if (e.target instanceof HTMLInputElement) return;
    switch (e.code) {
      case 'KeyV': setMode(mode === 'orbit' ? 'fps' : 'orbit'); break;
      case 'KeyN': onDayNight?.(); break;
      case 'KeyF':
        tgFog.checked = !tgFog.checked;
        onFog?.(tgFog.checked);
        break;
    }
  });

  // FPS 模式点击画面锁定鼠标
  document.addEventListener('click', (e) => {
    if (mode === 'fps' && e.target.tagName === 'CANVAS') onFpsClick?.();
  });

  // 统计信息
  let frames = 0, acc = 0;
  function tickStats(dt, renderer) {
    frames++;
    acc += dt;
    if (acc >= 0.5) {
      const fps = Math.round(frames / acc);
      const info = renderer.info.render;
      let gpuLine = '';
      if (adapter) {
        gpuLine = adapter.software
          ? `<span class="gpu-soft">⚠ CPU 软件渲染 · ${esc(adapter.label)}</span>`
          : `<span class="gpu-hw">⚡ GPU 加速 · ${esc(adapter.label)}</span>`;
      }
      stats.innerHTML = `${fps} fps<br/>${info.calls} draws · ${(info.triangles / 1000).toFixed(0)}k tris${gpuLine ? `<br/>${gpuLine}` : ''}`;
      if (adapter) stats.title = adapter.renderer;
      frames = 0; acc = 0;
    }
  }

  return { setLoading, hideLoading, setMode, tickStats, setAdapter, getMode: () => mode };
}
