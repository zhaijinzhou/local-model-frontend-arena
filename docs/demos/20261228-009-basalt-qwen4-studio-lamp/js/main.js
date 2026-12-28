/* 暗色摄影棚风格产品配置器 — 极简台灯
 * 三块核心逻辑：
 *   ① buildMaterialLibrary()  材质库预实例化（5 部件 × 4 质感 = 20 个 PBRMaterial，启动时全部建好）
 *   ② scene.onPointerObservable + setPartEmissive()  拾取与“被主光多打了一点”的微光高亮绑定
 *   ③ applyFamily() + tuneFamilyParams()  切换时直接替换实例引用，并显式更新 clearCoat 等参数
 */
(() => {
  'use strict';
  const B = BABYLON;

  /* ---------- 0. 质感家族参数表 ----------
   * 家族差异集中在 metallic / roughness / clearCoat.isEnabled / clearCoat.intensity
   *（辅以 clearCoat.roughness、indexOfRefraction 与树脂的 subSurface 半透明），
   * albedoColor 按部件固定，不靠改 albedo 区分质感。 */
  const FAMILIES = [
    { key: 'ceramic', label: '哑光陶瓷', metallic: 0.0,  roughness: 0.85,
      cc: { isEnabled: false, intensity: 0.0,  roughness: 0.50, ior: 1.50 }, subSurface: false },
    { key: 'metal',   label: '拉丝金属', metallic: 1.0,  roughness: 0.32,
      cc: { isEnabled: false, intensity: 0.0,  roughness: 0.30, ior: 1.50 }, subSurface: false },
    { key: 'lacquer', label: '高光漆面', metallic: 0.05, roughness: 0.14,
      cc: { isEnabled: true,  intensity: 1.0,  roughness: 0.05, ior: 1.66 }, subSurface: false },
    { key: 'resin',   label: '半透明树脂', metallic: 0.0, roughness: 0.18,
      cc: { isEnabled: true,  intensity: 0.55, roughness: 0.10, ior: 1.42 }, subSurface: true  },
  ];
  const FAMILY_BY_KEY = Object.fromEntries(FAMILIES.map(f => [f.key, f]));

  /* 部件表：albedo 每部件一份，baseEmissive 为常驻自发光（仅灯泡有，模拟点亮） */
  const PARTS = [
    { key: 'base',  label: '底座', albedo: [0.58, 0.56, 0.53],   defaultFamily: 'metal'   },
    { key: 'stem',  label: '灯杆', albedo: [0.155, 0.15, 0.145], defaultFamily: 'ceramic' },
    { key: 'shade', label: '灯罩', albedo: [0.80, 0.76, 0.70],   defaultFamily: 'lacquer' },
    { key: 'knob',  label: '旋钮', albedo: [0.70, 0.54, 0.30],   defaultFamily: 'lacquer' },
    { key: 'bulb',  label: '灯泡', albedo: [0.95, 0.88, 0.74],   defaultFamily: 'resin',
      baseEmissive: [0.13, 0.105, 0.065] }, // 常驻点亮感，叠加 GlowLayer 微晕
  ];
  const PART_BY_KEY = Object.fromEntries(PARTS.map(p => [p.key, p]));

  /* 选中高亮：极暗暖色 emissive，叠加低强度 GlowLayer，
   * 视觉上像“被主光多打了一点点”，而不是粗暴描边 */
  const GLOW_EMISSIVE = new B.Color3(0.15, 0.08, 0.02);

  const canvas = document.getElementById('stage');
  const engine = new B.Engine(canvas, true, { stencil: true, preserveDrawingBuffer: true });
  const scene = new B.Scene(engine);
  scene.clearColor = new B.Color4(0.04, 0.035, 0.03, 1); // 极深暖灰底色

  /* ---------- 1. 相机：长焦静物压缩感 ---------- */
  const camera = new B.ArcRotateCamera('studioCam', -2.35, 1.22, 7.2,
    new B.Vector3(0, 1.05, 0), scene);
  camera.fov = 0.6;                    // 压窄 fov，长焦压缩
  camera.lowerRadiusLimit = 2.6;
  camera.upperRadiusLimit = 14;
  camera.lowerBetaLimit = 0.55;
  camera.upperBetaLimit = 1.52;        // 覆盖侧视诊断角 beta≈1.45
  camera.wheelDeltaPercentage = 0.015;
  camera.panningSensibility = 0;       // 禁平移，保持构图
  camera.attachControl(canvas, true);

  /* ---------- 2. 灯光：一盏主光 + 一盏轮廓光 + 极低环境 ---------- */
  const keyLight = new B.DirectionalLight('keyLight',
    new B.Vector3(0.5, -1, 0.42).normalize(), scene);
  keyLight.diffuse = new B.Color3(1.0, 0.93, 0.82);   // 暖白主光
  keyLight.specular = new B.Color3(1.0, 0.95, 0.86);
  keyLight.intensity = 1.2;

  const rimLight = new B.PointLight('rimLight',
    new B.Vector3(2.3, 2.5, 3.0), scene);             // 产品后侧方
  rimLight.diffuse = new B.Color3(0.45, 0.62, 1.0);   // 冷蓝轮廓光
  rimLight.specular = new B.Color3(0.55, 0.70, 1.0);
  rimLight.intensity = 0.6;
  rimLight.range = 8;                                 // 限制衰减半径，地面只留淡冷边

  const ambient = new B.HemisphericLight('ambient', new B.Vector3(0, 1, 0), scene);
  ambient.intensity = 0.15;                            // 极低强度环境
  ambient.diffuse = new B.Color3(0.42, 0.40, 0.38);
  ambient.groundColor = new B.Color3(0.02, 0.018, 0.016); // 地面色接近黑色

  /* ---------- 3. 环境反射：本地生成的暗调渐变立方图（离线可用） ----------
   * 给 PBR 金属一点可反射的“棚”，强度压得很低，只托轮廓不抢主体 */
  function buildStudioEnvironment() {
    const SIZE = 32;
    const top = [0.16, 0.15, 0.14], bottom = [0.012, 0.011, 0.010];
    const warm = [0.62, 0.50, 0.34], cool = [0.22, 0.32, 0.55];
    const norm = v => {
      const l = Math.hypot(v[0], v[1], v[2]) || 1;
      return [v[0] / l, v[1] / l, v[2] / l];
    };
    const keyDir = norm([0.55, 0.75, -0.45]);  // 主光大致方向（暖斑）
    const rimDir = norm([-0.60, 0.55, 0.62]);  // 轮廓光大致方向（冷斑）
    const dirOf = [
      (s, t) => [ 1, -t, -s], (s, t) => [-1, -t,  s],
      (s, t) => [ s,  1,  t], (s, t) => [ s, -1, -t],
      (s, t) => [ s, -t,  1], (s, t) => [-s, -t, -1],
    ];
    const faces = [];
    for (let f = 0; f < 6; f++) {
      const data = new Uint8Array(SIZE * SIZE * 4);
      for (let y = 0; y < SIZE; y++) {
        for (let x = 0; x < SIZE; x++) {
          const s = (x + 0.5) / SIZE * 2 - 1;
          const t = (y + 0.5) / SIZE * 2 - 1;
          const d = norm(dirOf[f](s, t));
          const up = (d[1] + 1) / 2; // 0=底 1=顶 的垂直渐变
          let r = bottom[0] + (top[0] - bottom[0]) * up;
          let g = bottom[1] + (top[1] - bottom[1]) * up;
          let b = bottom[2] + (top[2] - bottom[2]) * up;
          const dk = Math.max(0, d[0] * keyDir[0] + d[1] * keyDir[1] + d[2] * keyDir[2]);
          const kw = Math.pow(dk, 24) * 1.15;  // 主光柔和暖斑（金属反射的主要来源）
          const dr = Math.max(0, d[0] * rimDir[0] + d[1] * rimDir[1] + d[2] * rimDir[2]);
          const kr = Math.pow(dr, 24) * 0.7;   // 轮廓光柔和冷斑
          r += warm[0] * kw + cool[0] * kr;
          g += warm[1] * kw + cool[1] * kr;
          b += warm[2] * kw + cool[2] * kr;
          const i = (y * SIZE + x) * 4;
          data[i]     = Math.min(255, r * 255);
          data[i + 1] = Math.min(255, g * 255);
          data[i + 2] = Math.min(255, b * 255);
          data[i + 3] = 255;
        }
      }
      faces.push(data);
    }
    return new B.RawCubeTexture(scene, faces, SIZE,
      B.Constants.TEXTUREFORMAT_RGBA, B.Constants.TEXTURETYPE_UNSIGNED_BYTE,
      true, false, B.Constants.TEXTURE_TRILINEAR_SAMPLINGMODE);
  }
  scene.environmentTexture = buildStudioEnvironment();
  scene.environmentIntensity = 0.7; // 托起金属可读性，仍压住整体暗调

  /* ---------- 4. 产品几何：极简台灯（全部封闭实体，无缺面） ---------- */
  const partState = {}; // partKey -> { meshes: [], family }
  for (const p of PARTS) partState[p.key] = { meshes: [], family: p.defaultFamily };

  function buildLamp() {
    const register = (key, mesh) => {
      mesh.metadata = { partKey: key };
      partState[key].meshes.push(mesh);
      return mesh;
    };

    const base = B.MeshBuilder.CreateCylinder('lampBase',
      { diameter: 1.7, height: 0.14, tessellation: 64 }, scene);
    base.position.y = 0.07;
    register('base', base);

    const stem = B.MeshBuilder.CreateCylinder('lampStem',
      { diameter: 0.09, height: 1.62, tessellation: 32 }, scene);
    stem.position.y = 0.95;
    register('stem', stem);

    // 灯头：绕 X 轴前倾，让灯罩开口朝向相机前下方
    const head = new B.TransformNode('lampHead', scene);
    head.position.set(0, 1.70, 0);
    head.rotation.x = 0.52;

    const shade = B.MeshBuilder.CreateCylinder('lampShade',
      { diameterTop: 0.30, diameterBottom: 1.02, height: 0.60, tessellation: 64 }, scene);
    shade.parent = head;
    shade.position.set(0, 0.20, 0);
    register('shade', shade);

    const bulb = B.MeshBuilder.CreateSphere('lampBulb',
      { diameter: 0.34, segments: 24 }, scene);
    bulb.parent = head;
    bulb.position.set(0, -0.46, 0); // 悬在灯罩开口下沿，完整可见
    register('bulb', bulb);

    const knob = B.MeshBuilder.CreateCylinder('lampKnob',
      { diameter: 0.17, height: 0.13, tessellation: 32 }, scene);
    knob.rotation.x = Math.PI / 2;  // 轴向朝前（-z），凸出灯杆
    knob.position.set(0, 0.78, -0.10); // 灯杆中下段：调光旋钮，与灯泡拉开距离
    register('knob', knob);
  }
  buildLamp();

  /* ---------- 5. 材质库预实例化（核心①） ----------
   * 家族参数写入函数：创建时与切换时共用同一份真相 */
  function tuneFamilyParams(mat, fam) {
    mat.metallic = fam.metallic;
    mat.roughness = fam.roughness;
    const cc = mat.clearCoat;
    cc.isEnabled = fam.cc.isEnabled;
    cc.intensity = fam.cc.intensity;
    cc.roughness = fam.cc.roughness;
    cc.indexOfRefraction = fam.cc.ior;
    const ss = mat.subSurface;
    ss.isTranslucencyEnabled = fam.subSurface;
    if (fam.subSurface) {
      ss.translucencyIntensity = 0.9;
      ss.minimumThickness = 0.1;
      ss.maximumThickness = 1.2;
      ss.tintColor = new B.Color3(1.0, 0.92, 0.80); // 暖光透过树脂
    }
  }

  const library = {}; // library[partKey][familyKey] -> PBRMaterial
  function buildMaterialLibrary() {
    for (const part of PARTS) {
      library[part.key] = {};
      for (const fam of FAMILIES) {
        const mat = new B.PBRMaterial(part.key + '_' + fam.key, scene);
        mat.albedoColor = B.Color3.FromArray(part.albedo); // albedo 按部件固定
        const be = part.baseEmissive || [0, 0, 0];
        mat.emissiveColor = new B.Color3(be[0], be[1], be[2]);
        tuneFamilyParams(mat, fam);
        library[part.key][fam.key] = mat; // 20 个实例启动即建好，切换只换引用
      }
    }
  }
  buildMaterialLibrary();

  // 初始质感挂载
  for (const part of PARTS) {
    const mat = library[part.key][part.defaultFamily];
    for (const mesh of partState[part.key].meshes) mesh.material = mat;
  }

  /* ---------- 6. 地面：暗金属平面 + 低分辨率镜像，只留轮廓倒影 ---------- */
  function buildFloor() {
    const floor = B.MeshBuilder.CreateGround('studioFloor',
      { width: 40, height: 40 }, scene); // 推远地边，避免 V 形角入画
    const mat = new B.PBRMaterial('floorMat', scene);
    mat.albedoColor = new B.Color3(0.07, 0.064, 0.058); // 金属 workflow：F0=albedo，压暗即弱倒影
    mat.metallic = 0.8;
    mat.roughness = 0.25;
    const mirror = new B.MirrorTexture('floorMirror', 512, scene, true);
    mirror.mirrorPlane = new B.Plane(0, -1, 0, 0);
    mirror.renderList = PARTS.flatMap(p => partState[p.key].meshes); // 只反射产品
    mat.reflectionTexture = mirror;
    floor.material = mat;
    floor.isPickable = false;
    return floor;
  }
  buildFloor();

  /* ---------- 7. GlowLayer：低强度，只放大 emissive 微光 ---------- */
  const glow = new B.GlowLayer('studioGlow', scene,
    { mainTextureFixedSize: 512, blurKernelSize: 48 });
  glow.intensity = 0.3;

  /* ---------- 8. 拾取与高亮绑定（核心②） ---------- */
  let selectedKey = null;

  function baseEmissiveOf(partKey) {
    const be = PART_BY_KEY[partKey].baseEmissive || [0, 0, 0];
    return new B.Color3(be[0], be[1], be[2]);
  }
  // 高亮加在该部件的全部 4 个预实例上：切换质感时微光自动跟随，无需重挂
  function setPartEmissive(partKey, on) {
    for (const fam of FAMILIES) {
      const mat = library[partKey][fam.key];
      mat.emissiveColor = on ? GLOW_EMISSIVE.clone() : baseEmissiveOf(partKey);
    }
  }
  function selectPart(key) {
    if (selectedKey && selectedKey !== key) setPartEmissive(selectedKey, false);
    selectedKey = key;
    if (key) setPartEmissive(key, true);
    syncUI();
  }

  scene.onPointerObservable.add(pi => {
    if (pi.type !== B.PointerEventTypes.POINTERTAP) return;
    const pick = scene.pick(scene.pointerX, scene.pointerY,
      m => !!(m.metadata && m.metadata.partKey));
    if (pick && pick.hit && pick.pickedMesh) {
      const key = pick.pickedMesh.metadata.partKey;
      if (key === selectedKey) cycleFamily(key); // 再点同一部件：循环质感
      else selectPart(key);
    } else {
      selectPart(null); // 点空处/地面：取消选中
    }
  });

  /* ---------- 9. 材质切换（核心③） ----------
   * 直接替换实例引用，不 clone 不 dispose；切换时显式更新 clearCoat 参数，
   * 让轮廓光下的高光形状随质感变化：陶瓷圆而柔，拉丝金属碎而窄 */
  function applyFamily(partKey, famKey) {
    const state = partState[partKey];
    const mat = library[partKey][famKey]; // 预实例化实例，直接换引用
    for (const mesh of state.meshes) mesh.material = mat;
    tuneFamilyParams(mat, FAMILY_BY_KEY[famKey]); // 幂等地刷新 clearCoat/subSurface
    state.family = famKey;
    syncUI();
  }
  function cycleFamily(partKey) {
    const idx = FAMILIES.findIndex(f => f.key === partState[partKey].family);
    applyFamily(partKey, FAMILIES[(idx + 1) % FAMILIES.length].key);
  }

  /* ---------- 10. UI ---------- */
  const els = {
    parts: document.getElementById('partChips'),
    fams: document.getElementById('famChips'),
    status: document.getElementById('statusLine'),
  };
  const partBtns = {}, famBtns = {};
  for (const p of PARTS) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = p.label;
    b.addEventListener('click', () => {
      if (selectedKey === p.key) cycleFamily(p.key);
      else selectPart(p.key);
    });
    els.parts.appendChild(b);
    partBtns[p.key] = b;
  }
  for (const f of FAMILIES) {
    const b = document.createElement('button');
    b.className = 'chip';
    b.textContent = f.label;
    b.addEventListener('click', () => {
      const key = selectedKey || 'shade'; // 未选中时默认作用于灯罩
      if (key !== selectedKey) selectPart(key);
      applyFamily(key, f.key);
    });
    els.fams.appendChild(b);
    famBtns[f.key] = b;
  }
  function syncUI() {
    for (const p of PARTS) {
      partBtns[p.key].classList.toggle('active', p.key === selectedKey);
    }
    const cur = selectedKey ? partState[selectedKey].family : null;
    for (const f of FAMILIES) famBtns[f.key].classList.toggle('active', f.key === cur);
    els.fams.classList.toggle('dim', !selectedKey);
    els.status.textContent = selectedKey
      ? '已选：' + PART_BY_KEY[selectedKey].label + ' · ' + FAMILY_BY_KEY[partState[selectedKey].family].label
      : '未选中部件 — 点击产品开始';
  }
  syncUI();

  /* ---------- 11. 渲染循环与自适应 ---------- */
  function frameCamera() {
    const aspect = engine.getRenderWidth() / Math.max(1, engine.getRenderHeight());
    camera.radius = aspect < 0.75 ? 8.4 : 7.2; // 窄屏拉远一点保住构图
  }
  frameCamera();
  engine.runRenderLoop(() => scene.render());
  window.addEventListener('resize', () => {
    engine.resize();
    frameCamera();
  });

  // 调试/自动化钩子（只读状态 + 两个核心入口）
  window.__studioConfig = {
    scene, camera, library, partState,
    getSelected: () => selectedKey,
    getFamily: key => partState[key].family,
    selectPart, applyFamily,
  };
})();