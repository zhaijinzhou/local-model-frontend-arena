// ============================================================
// utils/meshify.js —— 构件条目批量合并成网格组
// entries: [{g: BufferGeometry, m: 材质键}]
// 按材质键分组合并，减少 draw call
// ============================================================

import * as THREE from 'three';
import { merge } from './geo.js';

/**
 * @param {Array<{g,m}>} entries
 * @param {(key:string)=>THREE.Material|null} resolve 材质键解析器
 * @param {{castShadow?:boolean, receiveShadow?:boolean, noShadowKeys?:string[]}} opts
 * @returns {THREE.Group}
 */
export function meshify(entries, resolve, opts = {}) {
  const group = new THREE.Group();
  const noShadow = new Set(opts.noShadowKeys ?? ['glass', 'glassWarm', 'interiorDark', 'water']);
  const byKey = new Map();
  for (const e of entries) {
    if (!e || !e.g) continue;
    const mat = resolve(e.m);
    if (!mat) continue;
    if (!byKey.has(e.m)) byKey.set(e.m, { mat, geos: [] });
    byKey.get(e.m).geos.push(e.g);
  }
  for (const [key, { mat, geos }] of byKey) {
    const merged = geos.length === 1 ? geos[0] : merge(geos);
    const mesh = new THREE.Mesh(merged, mat);
    mesh.name = 'mesh_' + key;
    mesh.castShadow = opts.castShadow !== false && !noShadow.has(key);
    mesh.receiveShadow = opts.receiveShadow !== false && !noShadow.has(key);
    group.add(mesh);
  }
  return group;
}
