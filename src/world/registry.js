// ============================================================
// registry.js —— 全局注册表
// 碰撞体(OBB) / 动画回调 / 粒子发射点 / 灯光点 / 实例化收集器
// 各世界模块向其注册，main.js 统一消费
// ============================================================

export const registry = {
  /** 碰撞体：{cx, cz, hw, hd, rot, yMin, yMax} 旋转矩形（OBB），yMin/yMax 为世界高度范围 */
  colliders: [],
  /** 每帧动画回调：fn(t, dt) */
  animators: [],
  /** 粒子发射点 */
  emitters: {
    furnace: [],    // {pos:[x,y,z], radius}
    chimneys: [],   // {pos:[x,y,z], strength}
    torches: [],    // {pos:[x,y,z]}
    lanterns: [],   // {pos:[x,y,z]}
    candles: [],
  },
  /** 需要点光源的位置（限制数量由 lighting 模块决定） */
  lightSpots: [],
  /** 瓦片实例收集：{pos, rotY, rotX, scale, color} */
  tileInstances: [],
  /** 草簇实例收集 */
  grassInstances: [],
  /** 落叶贴地实例 */
  groundLeafInstances: [],
  /** 可交互热点（HUD 提示用） */
  hotspots: [],
};

const _sin = Math.sin, _cos = Math.cos;

/**
 * 添加旋转矩形碰撞体
 * @param {number} cx 中心 x
 * @param {number} cz 中心 z
 * @param {number} hw 半宽（本地 x）
 * @param {number} hd 半深（本地 z）
 * @param {number} rot 绕 Y 旋转弧度
 * @param {number} yMin 底部高度（默认 0）
 * @param {number} yMax 顶部高度（默认 4，玩家撞不过就无所谓）
 */
export function addCollider(cx, cz, hw, hd, rot = 0, yMin = 0, yMax = 4) {
  const c = { cx, cz, hw, hd, rot, yMin, yMax, cos: _cos(rot), sin: _sin(rot) };
  registry.colliders.push(c);
  return c;
}

/** 便捷：以建筑中心+尺寸添加碰撞体 */
export function addBoxCollider(x, z, w, d, rot = 0, yMin = 0, yMax = 4) {
  return addCollider(x, z, w / 2, d / 2, rot, yMin, yMax);
}

/**
 * 玩家(圆, 半径 r)与碰撞体集合的推挤求解：
 * 返回修正后的 [x, z]。逐碰撞体做 OBB 最近点推出。
 * 约定：本地->世界为 wx = lx*cos + lz*sin, wz = -lx*sin + lz*cos（THREE Ry(θ)）
 */
export function resolveCollisions(x, z, r, y = 1.6) {
  let px = x, pz = z;
  for (let iter = 0; iter < 3; iter++) {
    let moved = false;
    for (const c of registry.colliders) {
      if (y < c.yMin || y > c.yMax) continue;
      // 世界 -> 本地（Ry(θ) 的逆）
      const dx = px - c.cx, dz = pz - c.cz;
      const lx = dx * c.cos - dz * c.sin;
      const lz = dx * c.sin + dz * c.cos;
      // 扩展盒
      const ex = c.hw + r, ez = c.hd + r;
      if (Math.abs(lx) < ex && Math.abs(lz) < ez) {
        // 沿穿透最浅的轴推出
        const pxOut = ex - Math.abs(lx);
        const pzOut = ez - Math.abs(lz);
        let nx = lx, nz = lz;
        if (pxOut < pzOut) nx = Math.sign(lx || 1) * ex;
        else nz = Math.sign(lz || 1) * ez;
        // 本地 -> 世界
        px = c.cx + nx * c.cos + nz * c.sin;
        pz = c.cz - nx * c.sin + nz * c.cos;
        moved = true;
      }
    }
    if (!moved) break;
  }
  return [px, pz];
}

/** 本地坐标 -> 世界坐标（建筑 rotY 约定） */
export function localToWorld(lx, lz, cx, cz, rotY) {
  const c = Math.cos(rotY), s = Math.sin(rotY);
  return [cx + lx * c + lz * s, cz - lx * s + lz * c];
}

/** 注册动画回调 */
export function onAnimate(fn) {
  registry.animators.push(fn);
  return fn;
}