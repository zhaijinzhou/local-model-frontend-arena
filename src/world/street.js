// ============================================================
// world/street.js —— 街道中心曲线（全局共享）
// 布局、路面、建筑排布、道具锚点都基于该曲线采样
// ============================================================

import * as THREE from 'three';
import { STREET_POINTS, WORLD } from '../config.js';

export const streetCurve = new THREE.CatmullRomCurve3(
  STREET_POINTS.map(([x, z]) => new THREE.Vector3(x, 0, z)),
  false, 'catmullrom', 0.5,
);

export const streetLength = streetCurve.getLength();

/**
 * 取街道某参数处的位置/切线/左法线
 * @param {number} t ∈ [0,1]（弧长参数化）
 */
export function streetFrame(t) {
  const tt = Math.max(0, Math.min(1, t));
  const pos = streetCurve.getPointAt(tt);
  const tan = streetCurve.getTangentAt(tt);
  tan.y = 0;
  tan.normalize();
  const nor = new THREE.Vector3(-tan.z, 0, tan.x); // 左侧法线
  return { pos, tan, nor };
}

/** 街道半宽 */
export const halfWidth = WORLD.streetWidth / 2;