// ============================================================
// utils/gpu.js —— WebGL 适配器识别
// 判断当前上下文是真·硬件 GPU，还是 SwiftShader / WARP 之类的 CPU 软件光栅器。
// 背景：THREE.js 的 powerPreference:'high-performance' 只是偏好提示；
// 若浏览器自身关闭了硬件加速，WebGL 会静默回落到软件渲染（帧率个位数）。
// ============================================================

// 软件光栅器常见的渲染器名称（不区分大小写）
const SOFTWARE_RE = /swiftshader|llvmpipe|softpipe|software\s*(rasterizer|renderer|adapter)?|basic\s+render\s+driver|microsoft\s+basic|warp\b|mesa\s+offscreen|d3d12\s+warp/i;

/** 把冗长的 ANGLE 字符串压成适合 HUD 显示的短名称 */
function friendlyName(raw, software) {
  if (!raw) return '未知适配器';
  if (/swiftshader/i.test(raw)) return 'SwiftShader（CPU 软件渲染）';
  if (/basic\s+render\s+driver|microsoft\s+basic|warp\b/i.test(raw)) return 'Microsoft Basic Render Driver（WARP 软件渲染）';
  if (/llvmpipe|softpipe|software|mesa\s+offscreen/i.test(raw)) return raw.split(/[,(]/)[0].trim() || raw;
  // 例：ANGLE (NVIDIA, NVIDIA GeForce RTX 5070 Ti (0x00002C05) Direct3D11 vs_5_0 ps_5_0, D3D11)
  const m = raw.match(/^ANGLE \([^,]+, (.+?)(?: \(0x[0-9a-f]+\))?(?: Direct3D\d*|, D3D| Vulkan| OpenGL| Metal|, SwiftShader|, OpenGLES|\))/i);
  if (m && m[1]) return m[1].trim();
  return raw.trim();
}

/**
 * 读取当前 WebGLRenderer 实际使用的适配器。
 * @param {THREE.WebGLRenderer} renderer
 * @returns {{vendor:string, renderer:string, label:string, software:boolean, debugInfo:boolean}}
 */
export function detectAdapter(renderer) {
  let vendor = '';
  let rendererName = '';
  let debugInfo = false;
  try {
    const gl = renderer.getContext();
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const uv = gl.getParameter(ext.UNMASKED_VENDOR_WEBGL);
      const ur = gl.getParameter(ext.UNMASKED_RENDERER_WEBGL);
      if (uv) vendor = String(uv);
      if (ur) { rendererName = String(ur); debugInfo = true; }
    }
    if (!rendererName) rendererName = String(gl.getParameter(gl.RENDERER) || '');
    if (!vendor) vendor = String(gl.getParameter(gl.VENDOR) || '');
  } catch (e) {
    // 上下文异常时不阻断启动，仅标记为未知
    console.warn('[铁匠街] 读取 WebGL 适配器信息失败：', e);
  }
  const software = SOFTWARE_RE.test(rendererName) || SOFTWARE_RE.test(vendor);
  return {
    vendor,
    renderer: rendererName,
    label: friendlyName(rendererName, software),
    software,
    debugInfo,
  };
}
