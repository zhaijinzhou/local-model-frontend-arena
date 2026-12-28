/* ============================================================
 * test/smoke.cjs — 无头集成冒烟测试
 * 用 Babylon NullEngine + 最小 DOM 桩在 Node 中执行：
 *   1) lib/babylon.js 加载
 *   2) js/ 全部 14 个模块按 index.html 顺序 eval
 *   3) main.js 启动的渲染循环跑若干帧（update 全链路）
 *   4) 汇总场景统计与全部 error/warn/uncaught
 * 退出码：0 = 无 ERROR/UNCAUGHT；1 = 有问题；2 = 环境失败
 * 用法：node test/smoke.cjs   （cwd 任意，内部按 __dirname 定位）
 * ============================================================ */
"use strict";
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");

/* ---------- 浏览器环境桩 ---------- */
function makeCtx(canvas) {
  const gradient = { addColorStop() {} };
  const special = {
    canvas,
    createLinearGradient: () => gradient,
    createRadialGradient: () => gradient,
    createConicGradient: () => gradient,
    createPattern: () => ({}),
    measureText: () => ({ width: 10, actualBoundingBoxAscent: 8, actualBoundingBoxDescent: 2 }),
    getImageData: (x, y, w, h) => ({
      data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)),
      width: w | 0, height: h | 0,
    }),
    createImageData: (w, h) => ({
      data: new Uint8ClampedArray(Math.max(4, (w | 0) * (h | 0) * 4)),
      width: w | 0, height: h | 0,
    }),
    getLineDash: () => [],
  };
  return new Proxy({}, {
    get(t, p) {
      if (typeof p === "symbol") return undefined;
      if (p in special) return special[p];
      if (p in t) return t[p];
      return () => undefined; /* 其余 2D 方法一律 no-op */
    },
    set(t, p, v) { t[p] = v; return true; },
  });
}

function makeCanvas(w, h) {
  w = w || 300; h = h || 150;
  const canvas = {
    width: w, height: h, clientWidth: w, clientHeight: h,
    style: {},
    addEventListener() {}, removeEventListener() {},
    dispatchEvent: () => true,
    getBoundingClientRect: () => ({ left: 0, top: 0, right: w, bottom: h, width: w, height: h, x: 0, y: 0 }),
    focus() {}, blur() {},
    setAttribute() {}, getAttribute: () => null, removeAttribute() {},
    setPointerCapture() {}, releasePointerCapture() {},
    toDataURL: () => "data:image/png;base64,",
  };
  canvas.getContext = (kind) => (kind === "2d" ? makeCtx(canvas) : null);
  return canvas;
}

const renderCanvas = makeCanvas(1280, 720);
const overlayEl = { classList: { add() {}, remove() {}, contains: () => false }, style: {} };
const errEl = { style: {}, textContent: "" };

globalThis.window = globalThis;
globalThis.self = globalThis;
globalThis.addEventListener = () => {};
globalThis.removeEventListener = () => {};
globalThis.devicePixelRatio = 1;
if (!globalThis.navigator) {
  globalThis.navigator = { userAgent: "node-smoke", maxTouchPoints: 0, platform: "node" };
}
globalThis.document = {
  createElement: (tag) => (String(tag).toLowerCase() === "canvas"
    ? makeCanvas()
    : { style: {}, addEventListener() {}, setAttribute() {} }),
  createElementNS: (ns, tag) => globalThis.document.createElement(tag),
  getElementById: (id) =>
    id === "renderCanvas" ? renderCanvas : id === "overlay" ? overlayEl : id === "err" ? errEl : null,
  querySelector: () => null,
  addEventListener() {}, removeEventListener() {},
  body: { appendChild() {}, removeChild() {}, style: {} },
  documentElement: { style: {}, clientWidth: 1280, clientHeight: 720 },
  hidden: false,
  visibilityState: "visible",
};
renderCanvas.ownerDocument = globalThis.document;
globalThis.requestAnimationFrame = (cb) => setTimeout(() => cb(Date.now()), 16);
globalThis.cancelAnimationFrame = (id) => clearTimeout(id);
globalThis.HTMLCanvasElement = function HTMLCanvasElement() {};
globalThis.HTMLElement = function HTMLElement() {};
globalThis.Image = function Image() {
  this.onload = null; this.onerror = null;
  Object.defineProperty(this, "src", {
    set() { if (this.onerror) setTimeout(() => this.onerror(new Error("stub image")), 0); },
  });
};
if (!globalThis.URL.createObjectURL) globalThis.URL.createObjectURL = () => "blob:stub";

/* Babylon 内部资源加载器（environmentSpecular.env 等）走 XMLHttpRequest：
 * 提供磁盘-backed 的最小桩，相对路径按项目根解析，arraybuffer/text 双模式。 */
if (!globalThis.XMLHttpRequest) {
  globalThis.XMLHttpRequest = class XMLHttpRequest {
    constructor() {
      this.readyState = 0;
      this.status = 0;
      this.response = null;
      this.responseText = "";
      this.responseType = "";
      this.withCredentials = false;
      this.timeout = 0;
      this.onload = null;
      this.onerror = null;
      this.ontimeout = null;
      this.onprogress = null;
      this.onreadystatechange = null;
      this._url = "";
      this._headers = {};
      this._listeners = {};
    }
    addEventListener(type, fn) {
      (this._listeners[type] = this._listeners[type] || []).push(fn);
    }
    removeEventListener(type, fn) {
      const a = this._listeners[type];
      if (a) this._listeners[type] = a.filter((f) => f !== fn);
    }
    _fire(type) {
      const ev = { type, target: this, currentTarget: this };
      const a = this._listeners[type];
      if (a) for (const fn of a.slice()) fn.call(this, ev);
    }
    open(_method, url) {
      this._url = String(url);
      this.readyState = 1;
      this.status = 200;
    }
    setRequestHeader(k, v) { this._headers[k] = v; }
    getAllResponseHeaders() { return ""; }
    getResponseHeader() { return null; }
    abort() { this._aborted = true; }
    send() {
      const self = this;
      setTimeout(() => {
        if (self._aborted) return;
        try {
          let p = self._url;
          if (/^file:\/\//i.test(p)) p = decodeURIComponent(p.replace(/^file:\/\/\/?/i, ""));
          else if (!/^[a-z]+:\/\//i.test(p)) p = path.resolve(ROOT, p);
          else throw new Error("scheme not supported in stub: " + self._url);
          const data = fs.readFileSync(p);
          self.status = 200;
          self.response = data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
          self.responseText = data.toString("utf8");
          self.readyState = 4;
          self._fire("load");
          if (self.onreadystatechange) self.onreadystatechange({ target: self });
          if (self.onload) self.onload({ target: self });
        } catch (e) {
          self.status = 404;
          self.response = null;
          self.responseText = "";
          self.readyState = 4;
          self._fire("error");
          if (self.onreadystatechange) self.onreadystatechange({ target: self });
          if (self.onerror) self.onerror({ target: self });
        }
      }, 0);
    }
  };
}

/* ---------- 错误收集 ---------- */
const problems = [];
const notes = [];
let reported = false;
let frames = 0;
const origLog = console.log.bind(console);
const origError = console.error.bind(console);
const origWarn = console.warn.bind(console);
console.error = (...a) => { problems.push("ERROR: " + a.map((x) => (x && x.stack) || String(x)).join(" ")); };
console.warn = (...a) => { problems.push("WARN: " + a.map((x) => (x && x.stack) || String(x)).join(" ")); };
process.on("uncaughtException", (e) => { problems.push("UNCAUGHT: " + ((e && e.stack) || e)); report(); });
process.on("unhandledRejection", (r) => { problems.push("REJECTION: " + ((r && r.stack) || r)); report(); });

/* ---------- 加载 Babylon（UMD → CJS exports，同时挂到全局） ---------- */
let B;
try {
  const mod = require(path.join(ROOT, "lib", "babylon.js"));
  B = globalThis.BABYLON || mod;
  globalThis.BABYLON = B;
} catch (e) {
  origError("FATAL: lib/babylon.js 加载失败: " + ((e && e.stack) || e));
  process.exit(2);
}
if (!B || !B.NullEngine || !B.Engine) {
  origError("FATAL: BABYLON 命名空间不完整 (NullEngine/Engine 缺失)");
  process.exit(2);
}
notes.push("babylon version: " + (B.Engine && B.Engine.Version));

/* main.js 里 new B.Engine(canvas, aa, opts)：换成 NullEngine 子类 */
B.Engine = class SmokeEngine extends B.NullEngine {
  constructor() {
    super({ renderWidth: 1280, renderHeight: 720, textureSize: 512 });
  }
};

/* ---------- 按 index.html 顺序加载项目模块 ---------- */
const order = ["util", "spine", "textures", "materials", "gear", "skin",
  "body", "head", "fins", "armor", "internal", "core", "details", "main"];
let loadOk = true;
for (const name of order) {
  const file = path.join(ROOT, "js", name + ".js");
  let src;
  try { src = fs.readFileSync(file, "utf8"); } catch (e) {
    problems.push("READ " + name + ".js: " + e.message); loadOk = false; break;
  }
  try {
    (0, eval)(src + "\n//# sourceURL=whale/js/" + name + ".js");
    origLog("  loaded js/" + name + ".js");
  } catch (e) {
    problems.push("LOAD js/" + name + ".js: " + ((e && e.stack) || e));
    loadOk = false;
    break;
  }
}
if (!loadOk || !globalThis.__whale) {
  if (!globalThis.__whale) problems.push("main.js 未完成：window.__whale 调试钩子缺失");
  report(0);
  return; /* CJS 模块顶层可 return：构建失败时不再挂接渲染循环 */
}

/* ---------- 帧计数 + 场景统计 ---------- */
const hook = globalThis.__whale;
const scene = hook.scene;
const MAX_FRAMES = 240; /* ~4 秒 @16ms，覆盖舱门/齿轮/蒸汽的周期运动 */
const origRender = scene.render.bind(scene);
scene.render = function () {
  frames++;
  if (frames > MAX_FRAMES) { report(); return; }
  return origRender();
};

function collectStats() {
  const w = globalThis.__whale;
  if (!w || !w.scene) return null;
  const sc = w.scene;
  let verts = 0, idx = 0;
  for (const m of sc.meshes) {
    try { verts += m.getTotalVertices(); idx += m.getTotalIndices(); } catch (_) { /* noop */ }
  }
  return {
    meshes: sc.meshes.length,
    activeMeshes: sc.getActiveMeshes().length,
    materials: sc.materials.length,
    textures: sc.textures.length,
    transformNodes: sc.transformNodes.length,
    lights: sc.lights.length,
    particles: sc.particleSystems ? sc.particleSystems.length : 0,
    vertices: verts,
    indices: idx,
    t: w.t(),
  };
}

function report() {
  if (reported) return;
  reported = true;
  /* 汇总用 writeSync 直写 fd，避免管道缓冲在 exit 前丢日志 */
  const lines = [];
  console.error = origError; console.warn = origWarn;
  lines.push("");
  lines.push("== smoke result ==");
  try {
    const s = collectStats();
    lines.push("frames rendered : " + frames);
    if (s) {
      lines.push("sim time t      : " + s.t.toFixed(2) + "s");
      lines.push("meshes          : " + s.meshes + " (active " + s.activeMeshes + ")");
      lines.push("vertices        : " + s.vertices.toLocaleString() + " / indices " + s.indices.toLocaleString());
      lines.push("materials       : " + s.materials);
      lines.push("textures        : " + s.textures);
      lines.push("transformNodes  : " + s.transformNodes);
      lines.push("lights          : " + s.lights);
      lines.push("particleSystems : " + s.particles);
    } else {
      lines.push("stats           : N/A（构建未完成，场景不存在）");
    }
  } catch (e) {
    lines.push("stats failed: " + ((e && e.stack) || e));
  }
  for (const n of notes) lines.push("note: " + n);
  let code;
  if (problems.length === 0) {
    lines.push("problems: NONE — build + multi-frame update clean");
    code = frames > 0 ? 0 : 1;
    if (code === 0) lines.push("SMOKE_OK");
  } else {
    lines.push("problems: " + problems.length);
    for (const p of problems.slice(0, 20)) lines.push("  " + p.replace(/\n/g, "\n  "));
    if (problems.length > 20) lines.push("  ... (" + (problems.length - 20) + " more)");
    const fatal = problems.some((p) => p.startsWith("ERROR") || p.startsWith("UNCAUGHT") || p.startsWith("LOAD") || p.startsWith("REJECTION"));
    code = fatal || frames === 0 ? 1 : 0;
  }
  try { fs.writeSync(1, lines.join("\n") + "\n"); } catch (_) { /* noop */ }
  process.exitCode = code;
  setTimeout(() => process.exit(code), 200);
}

/* 兜底：即使渲染循环没有跑起来也要收尾 */
setTimeout(report, 15000);
