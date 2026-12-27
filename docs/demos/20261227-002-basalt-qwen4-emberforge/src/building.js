// building.js —— 主建筑：木骨架灰泥墙 + 上翘曲面瓦屋顶 + 前棚 + 门窗招牌灯笼
import * as THREE from 'three';
import {
  lerp, smoothstep, bevelBox, mergedFrom, basisMatrix, rectBeamAlongCurve, makeChain,
} from './utils.js';
import { getTEX } from './textures.js';
import { toon, glowMat } from './materials.js';

const TAU = Math.PI * 2;

// —— 建筑常量（全局布局）——
export const BLD = {
  X0: -4.0, X1: 0.8,          // 墙体外表面 x 范围
  Z0: -3.6, Z1: 0.2,          // 墙体外表面 z 范围
  WALL_H: 2.7,
  RIDGE_Y: 4.75,
  EAVE_Y: 2.92,
  OV_X: 0.52, OV_Z: 0.62,     // 屋面板挑出
  PORCH_Z: 2.86,              // 棚子前檐 z
  DOOR_X: -1.6,
};

export function buildBuilding(app) {
  const { scene, rng } = app;
  const tex = getTEX();
  const g = new THREE.Group();
  g.name = 'building';

  const { X0, X1, Z0, Z1, WALL_H, RIDGE_Y, EAVE_Y, OV_X, OV_Z, PORCH_Z, DOOR_X } = BLD;
  const zR = (Z0 + Z1) / 2;              // 屋脊 z = -1.7
  const xMid = (X0 + X1) / 2;

  /* ================= 材质 ================= */
  const plasterTex = tex.plaster.clone();
  plasterTex.repeat.set(2.6, 1.5); plasterTex.needsUpdate = true;
  const plasterMat = toon(0xe8dcc0, { map: plasterTex, grad: null, flat: false });
  const plasterSideTex = tex.plaster.clone();
  plasterSideTex.repeat.set(2.0, 1.5); plasterSideTex.needsUpdate = true;
  const plasterSideMat = toon(0xe0d4b8, { map: plasterSideTex, grad: null, flat: false });

  const frameMat = toon(0x4a3320, { map: tex.woodDark, grad: null });
  const beamMat = toon(0x5d4028, { map: tex.woodWarm, grad: null });
  const deckMat = toon(0x6e563c, { map: tex.woodGray, grad: null });
  const doorMat = toon(0x59391f, { map: tex.woodDark, grad: null });
  const stoneBaseMat = toon(0x9a8f7c, { map: tex.stoneWarm, grad: null });
  const ironMat = toon(0x2e3138, { map: tex.iron, grad: null });
  const glassMat = new THREE.MeshBasicMaterial({ color: 0xffb46a, toneMapped: false });
  const darkMat = toon(0x14100c, { grad: null });

  /* ================= 地基石带 ================= */
  const foundTr = [];
  const fb = (w, d, x, z) => foundTr.push({
    pos: [x, 0.14, z], rot: [0, rng.range(-0.05, 0.05), 0], scale: [w, 0.3, d],
  });
  fb(X1 - X0 + 0.24, 0.3, xMid, Z1 - 0.05);
  fb(X1 - X0 + 0.24, 0.3, xMid, Z0 + 0.05);
  fb(0.3, Z1 - Z0, X0 + 0.05, zR);
  fb(0.3, Z1 - Z0, X1 - 0.05, zR);
  const foundGeo = bevelBox(1, 1, 1, { bevel: 0.05, seg: 1 });
  const foundation = new THREE.Mesh(mergedFrom(foundGeo, foundTr), stoneBaseMat);
  foundation.castShadow = true; foundation.receiveShadow = true;
  g.add(foundation);

  /* ================= 墙体（灰泥） ================= */
  const wallT = 0.16;
  const walls = [
    { w: X1 - X0, h: WALL_H, d: wallT, x: xMid, y: WALL_H / 2, z: Z1 - wallT / 2, mat: plasterMat },   // 前
    { w: X1 - X0, h: WALL_H, d: wallT, x: xMid, y: WALL_H / 2, z: Z0 + wallT / 2, mat: plasterMat },   // 后
    { w: wallT, h: WALL_H, d: Z1 - Z0 - 0.3, x: X0 + wallT / 2, y: WALL_H / 2, z: zR, mat: plasterSideMat }, // 左
    { w: wallT, h: WALL_H, d: Z1 - Z0 - 0.3, x: X1 - wallT / 2, y: WALL_H / 2, z: zR, mat: plasterSideMat }, // 右
  ];
  for (const wl of walls) {
    const geo = new THREE.BoxGeometry(wl.w, wl.h, wl.d);
    const m = new THREE.Mesh(geo, wl.mat);
    m.position.set(wl.x, wl.y, wl.z);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }

  /* ================= 木骨架（合并为单 mesh） ================= */
  const frameTr = [];
  const F = 0.17; // 框架梁截面
  // 四角立柱
  for (const [cx, cz] of [[X0 + F / 2, Z0 + F / 2], [X1 - F / 2, Z0 + F / 2], [X0 + F / 2, Z1 - F / 2], [X1 - F / 2, Z1 - F / 2]]) {
    frameTr.push({ pos: [cx, WALL_H / 2, cz], scale: [F, WALL_H, F] });
  }
  // 上下槛木（前后墙 + 左右墙）
  for (const y of [0.34, WALL_H - F / 2 - 0.02]) {
    frameTr.push({ pos: [xMid, y, Z1 - wallT - 0.01], scale: [X1 - X0 - 2 * F, F * 0.9, F * 0.8] });
    frameTr.push({ pos: [xMid, y, Z0 + wallT + 0.01], scale: [X1 - X0 - 2 * F, F * 0.9, F * 0.8] });
    frameTr.push({ pos: [X0 + wallT + 0.01, y, zR], scale: [F * 0.8, F * 0.9, Z1 - Z0 - 2 * F] });
    frameTr.push({ pos: [X1 - wallT - 0.01, y, zR], scale: [F * 0.8, F * 0.9, Z1 - Z0 - 2 * F] });
  }
  // 前墙竖筋（避开门口 |x-DOOR_X|<0.75）
  for (const sx of [-3.55, -2.75, -0.55, 0.3]) {
    frameTr.push({ pos: [sx, WALL_H / 2, Z1 - wallT - 0.01], scale: [F * 0.75, WALL_H - 0.1, F * 0.7] });
  }
  // 前墙斜撑
  const diag = (x1, y1, x2, y2, z) => {
    const len = Math.hypot(x2 - x1, y2 - y1);
    const ang = Math.atan2(y2 - y1, x2 - x1);
    frameTr.push({ pos: [(x1 + x2) / 2, (y1 + y2) / 2, z], rot: [0, 0, ang], scale: [len, F * 0.62, F * 0.6] });
  };
  diag(-3.9, 0.42, -2.85, 2.42, Z1 - wallT - 0.01);
  diag(-2.65, 2.42, -3.85, 0.42, Z1 - wallT - 0.01);
  diag(-0.45, 0.42, 0.62, 2.42, Z1 - wallT - 0.01);
  diag(0.62, 0.42, -0.45, 2.42, Z1 - wallT - 0.01);
  // 后墙竖筋 + 斜撑
  for (const sx of [-3.3, -1.7, -0.1]) {
    frameTr.push({ pos: [sx, WALL_H / 2, Z0 + wallT + 0.01], scale: [F * 0.75, WALL_H - 0.1, F * 0.7] });
  }
  diag(-3.9, 0.42, -2.9, 2.4, Z0 + wallT + 0.01);
  // 右墙（朝锻炉场）竖筋
  for (const sz of [-3.0, -1.7, -0.4]) {
    frameTr.push({ pos: [X1 - wallT - 0.01, WALL_H / 2, sz], scale: [F * 0.7, WALL_H - 0.1, F * 0.75] });
  }
  const frameGeo = bevelBox(1, 1, 1, { bevel: 0.03, seg: 1 });
  const timber = new THREE.Mesh(mergedFrom(frameGeo, frameTr), frameMat);
  timber.castShadow = true; timber.receiveShadow = true;
  g.add(timber);

  /* ================= 山墙（三角灰泥 + 木封檐） ================= */
  function gableShape(sign) {
    // sign=+1 右山墙(x=X1)，-1 左
    const s = new THREE.Shape();
    const pts = [];
    const n = 14;
    // 山墙所在 u 位置的屋面上翘系数（与 roofSurface 的 tu 一致）
    const spanX = (X1 + OV_X) - (X0 - OV_X);
    const uG = sign > 0 ? (X1 - (X0 - OV_X)) / spanX : OV_X / spanX;
    const tu = Math.min(1, smoothstep(0.84, 1.0, uG) + smoothstep(0.16, 0.0, uG));
    // 顶边严格贴合屋面曲线：v 按屋檐跨映射，并加上翘项
    const yRoof = (z) => {
      const zEdge = z < zR ? Z0 - OV_Z : Z1 + OV_Z;
      const v = Math.abs(z - zR) / Math.abs(zEdge - zR);
      return lerp(RIDGE_Y, EAVE_Y, Math.pow(v, 1.42)) + 0.3 * tu * Math.pow(v, 3.2);
    };
    for (let i = 0; i <= n; i++) {
      const z = lerp(Z0, zR, i / n); // 后坡：墙脚面 -> 屋脊
      pts.push([z, yRoof(z)]);
    }
    for (let i = 1; i <= n; i++) {
      const z = lerp(zR, Z1, i / n); // 前坡：屋脊 -> 墙脚面
      pts.push([z, yRoof(z)]);
    }
    pts.push([Z1, WALL_H - 0.12]); // 前坡面下落至墙顶
    pts.push([Z0, WALL_H - 0.12]); // 底边（closePath 回到起点，补后坡面竖边）
    s.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) s.lineTo(pts[i][0], pts[i][1]);
    s.closePath();
    return s;
  }
  for (const [gx, dir] of [[X0, -1], [X1, 1]]) {
    const shape = gableShape(dir);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.13, bevelEnabled: false, steps: 1 });
    // shape 在 (z,y) 平面；rotateY(-90°): (x,y,z)->(-z,y,x)，shape x(=z 坐标) 保持为 z
    geo.rotateY(-Math.PI / 2);
    const m = new THREE.Mesh(geo, plasterMat);
    // 板厚 0.13 沿 -x 展开：右山墙外凸 +0.11，左山墙内嵌 +0.02
    m.position.set(gx + (dir > 0 ? 0.11 : 0.02), 0, 0);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  }
  // 山墙封檐板（沿坡面曲线）
  for (const gx of [X0 - OV_X + 0.06, X1 + OV_X - 0.06]) {
    for (const side of [1, -1]) {
      const pts = [];
      for (let i = 0; i <= 8; i++) {
        const v = i / 8;
        const zEdge = side > 0 ? Z1 + OV_Z : Z0 - OV_Z;
        const z = lerp(zR, zEdge, v);
        const y = lerp(RIDGE_Y, EAVE_Y, Math.pow(v, 1.42)) + 0.30 * Math.pow(v, 3.2);
        pts.push(new THREE.Vector3(gx, y + 0.05, z));
      }
      const curve = new THREE.CatmullRomCurve3(pts);
      const geo = rectBeamAlongCurve(curve, 0.09, 0.17, 10);
      const m = new THREE.Mesh(geo, frameMat);
      m.castShadow = true;
      g.add(m);
    }
  }

  /* ================= 曲面屋顶 ================= */
  function roofSurface(u, v, side) {
    const x = lerp(X0 - OV_X, X1 + OV_X, u);
    const zEdge = side > 0 ? Z1 + OV_Z : Z0 - OV_Z;
    const z = lerp(zR, zEdge, v);
    let y = lerp(RIDGE_Y, EAVE_Y, Math.pow(v, 1.42));
    const tu = Math.min(1, smoothstep(0.84, 1.0, u) + smoothstep(0.16, 0.0, u));
    y += 0.3 * tu * Math.pow(v, 3.2);
    return new THREE.Vector3(x, y, z);
  }

  const tileGeo = new THREE.CylinderGeometry(0.088, 0.088, 0.34, 7, 1, true, 0, Math.PI);
  const tilePalette = [0x46536b, 0x3b475c, 0x52607a, 0x414d63, 0x5c6a84];
  const tileMats = tilePalette.map((c, i) => toon(c, {
    map: i === 0 ? tex.roofTile : null, grad: null, flat: false,
  }));
  const rows = 15, cols = 24;
  const groups = tilePalette.map(() => []);
  const missingTr = [], dmgTr = [];
  const _p = new THREE.Vector3(), _du = new THREE.Vector3(), _dv = new THREE.Vector3(), _n = new THREE.Vector3();
  for (const side of [1, -1]) {
    for (let i = 0; i < rows; i++) {
      const v = 0.035 + (i / (rows - 1)) * 0.955;
      for (let j = 0; j < cols; j++) {
        const u = (j + 0.5 + (i % 2) * 0.5) / cols;
        if (u > 1.02) continue;
        roofSurface(u, v, side).clone();
        _p.copy(roofSurface(u, v, side));
        _du.subVectors(roofSurface(Math.min(1, u + 0.02), v, side), roofSurface(Math.max(0, u - 0.02), v, side)).normalize();
        _dv.subVectors(roofSurface(u, Math.min(1.05, v + 0.02), side), roofSurface(u, Math.max(0, v - 0.02), side)).normalize();
        _n.crossVectors(_du, _dv).normalize();
        if (_n.z * side < 0) _n.negate();
        _p.addScaledVector(_n, 0.045);
        // §2 瓦片破损/缺失：确定性挑选少数瓦位做暗色补板或残破半瓦
        const dk = (i * 31 + j * 17 + (side > 0 ? 5 : 23)) % 151;
        if (dk < 2) {
          const pm = _p.clone().addScaledVector(_n, -0.03);
          const zm = new THREE.Vector3().crossVectors(_n, _du).normalize();
          missingTr.push({ mat: basisMatrix(pm, _n, _du, zm).multiply(new THREE.Matrix4().makeScale(0.02, 0.42, 0.32)) });
          continue;
        }
        if (dk === 7 || dk === 57) {
          const pd = _p.clone().addScaledVector(_n, -0.04);
          const zd = new THREE.Vector3().crossVectors(_n, _du).normalize();
          dmgTr.push({ mat: basisMatrix(pd, _n, _du, zd).multiply(new THREE.Matrix4().makeScale(0.5, 0.85, 0.6)) });
          continue;
        }
        const zAx = new THREE.Vector3().crossVectors(_n, _du).normalize();
        const mat4 = basisMatrix(_p, _n, _du, zAx);
        groups[(i + j) % tilePalette.length].push({ mat: mat4 });
      }
    }
  }
  groups.forEach((list, gi) => {
    if (!list.length) return;
    const merged = mergedFrom(tileGeo, list);
    const m = new THREE.Mesh(merged, tileMats[gi]);
    m.castShadow = true; m.receiveShadow = true;
    g.add(m);
  });
  if (missingTr.length) {
    const sheath = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), missingTr), darkMat);
    sheath.receiveShadow = true;
    g.add(sheath);
  }
  if (dmgTr.length) {
    const dmgTiles = new THREE.Mesh(mergedFrom(tileGeo, dmgTr), toon(0x2c3646, { grad: null, flat: false }));
    dmgTiles.castShadow = true;
    g.add(dmgTiles);
  }

  /* ---- 屋脊 ---- */
  const ridgeGeo = new THREE.CylinderGeometry(0.13, 0.13, 0.52, 8);
  const ridgeTr = [];
  const ridgeLen = (X1 + OV_X) - (X0 - OV_X);
  for (let x = X0 - OV_X + 0.26; x <= X1 + OV_X - 0.2; x += 0.5) {
    ridgeTr.push({ pos: [x, RIDGE_Y + 0.1, zR], rot: [0, 0, Math.PI / 2], scale: 1 });
  }
  const ridgeMesh = new THREE.Mesh(mergedFrom(ridgeGeo, ridgeTr), toon(0x2f3949, { grad: null, flat: false }));
  ridgeMesh.castShadow = true;
  g.add(ridgeMesh);
  // 正脊两端鸱吻（简化：翘起的双层块）
  for (const ex of [X0 - OV_X + 0.1, X1 + OV_X - 0.1]) {
    const dirn = ex < xMid ? -1 : 1;
    const c1 = new THREE.Mesh(bevelBox(0.16, 0.4, 0.24, { bevel: 0.03 }), toon(0x2f3949, { grad: null }));
    c1.position.set(ex, RIDGE_Y + 0.3, zR);
    c1.rotation.z = dirn * 0.25;
    c1.castShadow = true;
    g.add(c1);
    const c2 = new THREE.Mesh(bevelBox(0.13, 0.22, 0.18, { bevel: 0.03 }), toon(0x3a4658, { grad: null }));
    c2.position.set(ex + dirn * 0.1, RIDGE_Y + 0.55, zR);
    c2.rotation.z = dirn * 0.55;
    c2.castShadow = true;
    g.add(c2);
  }

  /* ---- 檐口封板 + 椽头 ---- */
  const eaveTr = [];
  for (const side of [1, -1]) {
    const zEdge = side > 0 ? Z1 + OV_Z : Z0 - OV_Z;
    // 檐口板（沿 x，含两端上翘采样）
    const pts = [];
    for (let i = 0; i <= 10; i++) {
      const u = i / 10;
      const p = roofSurface(u, 1.0, side);
      pts.push(new THREE.Vector3(p.x, p.y - 0.09, p.z));
    }
    const curve = new THREE.CatmullRomCurve3(pts);
    const beamGeo = rectBeamAlongCurve(curve, 0.1, 0.16, 14);
    const bm = new THREE.Mesh(beamGeo, frameMat);
    bm.castShadow = true;
    g.add(bm);
    // 椽头
    for (let x = X0 - OV_X + 0.2; x <= X1 + OV_X - 0.15; x += 0.46) {
      const u = (x - (X0 - OV_X)) / ridgeLen;
      const p = roofSurface(Math.max(0, Math.min(1, u)), 0.93, side);
      eaveTr.push({
        pos: [x, p.y - 0.16, p.z - side * 0.1],
        rot: [side * 0.16, 0, 0],
        scale: [0.07, 0.09, 0.42],
      });
    }
  }
  const eaveMesh = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.02, seg: 1 }), eaveTr), frameMat);
  eaveMesh.castShadow = true;
  g.add(eaveMesh);

  /* ================= 老虎窗（前坡） ================= */
  {
    const u = 0.615, v = 0.52;
    const p = roofSurface(u, v, 1);
    const dw = 0.78, dh = 0.82, dd = 0.95;
    const dorm = new THREE.Group();
    dorm.position.set(p.x, p.y + dh * 0.32, p.z + 0.18);
    // 主体
    const body = new THREE.Mesh(new THREE.BoxGeometry(dw, dh, dd), plasterMat);
    body.castShadow = true; body.receiveShadow = true;
    dorm.add(body);
    // 角木
    const cornerTr = [];
    for (const [cx, cz] of [[-dw / 2, dd / 2], [dw / 2, dd / 2]]) {
      cornerTr.push({ pos: [cx, 0, cz], scale: [0.09, dh, 0.09] });
    }
    const corners = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.02, seg: 1 }), cornerTr), frameMat);
    corners.castShadow = true;
    dorm.add(corners);
    // 小gable顶（两片斜板）
    for (const s of [1, -1]) {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(dw + 0.24, 0.06, dd * 0.62), toon(0x414d63, { grad: null, flat: false }));
      panel.position.set(0, dh / 2 + 0.16, s * dd * 0.24);
      panel.rotation.x = -s * 0.5;
      panel.castShadow = true;
      dorm.add(panel);
    }
    // 正面窗（朝 +z）
    const recess = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.52, 0.08), darkMat);
    recess.position.set(0, 0.06, dd / 2 - 0.01);
    dorm.add(recess);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.42), glassMat);
    glass.position.set(0, 0.06, dd / 2 + 0.035);
    dorm.add(glass);
    const muntinTr = [
      { pos: [0, 0.06, dd / 2 + 0.04], scale: [0.4, 0.035, 0.02] },
      { pos: [0, 0.06, dd / 2 + 0.04], scale: [0.035, 0.42, 0.02] },
    ];
    const munt = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), muntinTr), frameMat);
    dorm.add(munt);
    // 窗楣小雨搭
    const hood = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.045, 0.2), toon(0x3b475c, { grad: null }));
    hood.position.set(0, 0.38, dd / 2 + 0.07);
    hood.rotation.x = 0.3;
    hood.castShadow = true;
    dorm.add(hood);
    g.add(dorm);
  }

  /* ================= 烟囱 + 雨帽 ================= */
  const CHIM = { x: -3.3, z: zR };
  {
    const col = new THREE.Mesh(new THREE.BoxGeometry(0.62, 5.6, 0.62), stoneBaseMat.clone());
    col.material.map = tex.stone.clone();
    col.material.map.repeat.set(1, 3);
    col.material.map.needsUpdate = true;
    col.position.set(CHIM.x, 2.8, CHIM.z);
    col.castShadow = true; col.receiveShadow = true;
    g.add(col);
    //  outseam 石带
    const band = new THREE.Mesh(bevelBox(0.78, 0.14, 0.78, { bevel: 0.03 }), stoneBaseMat);
    band.position.set(CHIM.x, 5.05, CHIM.z);
    band.castShadow = true;
    g.add(band);
    const cap = new THREE.Mesh(bevelBox(0.74, 0.1, 0.74, { bevel: 0.03 }), toon(0x55565c, { grad: null }));
    cap.position.set(CHIM.x, 5.66, CHIM.z);
    cap.castShadow = true;
    g.add(cap);
    // 雨帽：四柱 + 四坡锥
    const postTr = [];
    for (const [px, pz] of [[-0.22, -0.22], [0.22, -0.22], [-0.22, 0.22], [0.22, 0.22]]) {
      postTr.push({ pos: [CHIM.x + px, 5.86, CHIM.z + pz], scale: [0.05, 0.34, 0.05] });
    }
    const posts = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), postTr), ironMat);
    posts.castShadow = true;
    g.add(posts);
    const roofCone = new THREE.Mesh(new THREE.ConeGeometry(0.46, 0.3, 4), ironMat);
    roofCone.position.set(CHIM.x, 6.16, CHIM.z);
    roofCone.rotation.y = Math.PI / 4;
    roofCone.castShadow = true;
    g.add(roofCone);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), ironMat);
    finial.position.set(CHIM.x, 6.36, CHIM.z);
    g.add(finial);
  }

  /* ================= 门（前墙） ================= */
  const doorG = new THREE.Group();
  doorG.position.set(DOOR_X, 0, Z1);
  {
    // 门洞暗底
    const recess = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.1, 0.14), darkMat);
    recess.position.set(0, 1.05, -0.05);
    doorG.add(recess);
    // 门板（4 竖板）
    const plankTr = [];
    for (let i = 0; i < 4; i++) {
      plankTr.push({ pos: [-0.39 + i * 0.26, 1.0, 0.035], scale: [0.245, 1.96, 0.06] });
    }
    const planks = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.015, seg: 1 }), plankTr), doorMat);
    planks.castShadow = true;
    doorG.add(planks);
    // 铁箍 + 铆钉
    const bandTr = [];
    for (const by of [0.42, 1.62]) {
      bandTr.push({ pos: [0, by, 0.075], scale: [0.98, 0.09, 0.025] });
      for (const rx of [-0.4, -0.13, 0.13, 0.4]) {
        bandTr.push({ pos: [rx, by, 0.095], scale: 0.035 });
      }
    }
    const bands = new THREE.Mesh(mergedFrom(new THREE.SphereGeometry(1, 6, 5).clone(), bandTr.slice(4)), ironMat);
    const bandMesh = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), bandTr.slice(0, 4)), ironMat);
    bands.castShadow = true; bandMesh.castShadow = true;
    doorG.add(bands, bandMesh);
    // 黑铁铰链：横带搭上门面 + 竖枢轴销（上下两道，铰链侧 -x）
    const hingeTr = [];
    for (const hy of [0.55, 1.55]) {
      hingeTr.push({ pos: [-0.34, hy, 0.1], scale: [0.26, 0.07, 0.02] });
      hingeTr.push({ pos: [-0.47, hy, 0.1], scale: [0.05, 0.16, 0.05] });
    }
    const hinges = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), hingeTr), ironMat);
    hinges.castShadow = true;
    doorG.add(hinges);
    // 门环
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.075, 0.016, 6, 16), ironMat);
    ring.position.set(0.3, 1.12, 0.1);
    ring.castShadow = true;
    doorG.add(ring);
    const boss = new THREE.Mesh(new THREE.SphereGeometry(0.035, 8, 6), ironMat);
    boss.position.set(0.3, 1.2, 0.09);
    doorG.add(boss);
    // 门框
    const trimTr = [
      { pos: [-0.62, 1.08, 0.05], scale: [0.13, 2.16, 0.14] },
      { pos: [0.62, 1.08, 0.05], scale: [0.13, 2.16, 0.14] },
      { pos: [0, 2.2, 0.05], scale: [1.38, 0.14, 0.16] },
    ];
    const trim = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.02, seg: 1 }), trimTr), beamMat);
    trim.castShadow = true;
    doorG.add(trim);
    // 门槛石
    const step = new THREE.Mesh(bevelBox(1.3, 0.14, 0.5, { bevel: 0.04 }), stoneBaseMat);
    step.position.set(0, 0.07, 0.3);
    step.receiveShadow = true; step.castShadow = true;
    doorG.add(step);
    g.add(doorG);
  }

  /* ---- 门楣符文辉光 ---- */
  const runeMat = glowMat(0x66e6ff, { map: tex.runes, opacity: 0.75, side: THREE.DoubleSide });
  const runeGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.62), runeMat);
  runeGlow.position.set(DOOR_X, 2.62, Z1 + 0.09);
  runeGlow.renderOrder = 3;
  g.add(runeGlow);

  /* ================= 窗（通用构建） ================= */
  function makeWindow(w, h, opts = {}) {
    const win = new THREE.Group();
    const recess = new THREE.Mesh(new THREE.BoxGeometry(w + 0.14, h + 0.14, 0.12), darkMat);
    recess.position.z = -0.04;
    win.add(recess);
    const glass = new THREE.Mesh(new THREE.PlaneGeometry(w, h), glassMat);
    glass.position.z = 0.03;
    win.add(glass);
    // 十字窗棂
    const muntTr = [
      { pos: [0, 0, 0.045], scale: [w, 0.04, 0.025] },
      { pos: [0, 0, 0.045], scale: [0.04, h, 0.025] },
      { pos: [0, h / 4, 0.045], scale: [w, 0.03, 0.02] },
      { pos: [0, -h / 4, 0.045], scale: [w, 0.03, 0.02] },
    ];
    const munt = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), muntTr), frameMat);
    win.add(munt);
    // 窗框
    const frTr = [
      { pos: [0, h / 2 + 0.05, 0.03], scale: [w + 0.24, 0.1, 0.1] },
      { pos: [0, -h / 2 - 0.05, 0.03], scale: [w + 0.24, 0.1, 0.1] },
      { pos: [-w / 2 - 0.07, 0, 0.03], scale: [0.1, h + 0.1, 0.1] },
      { pos: [w / 2 + 0.07, 0, 0.03], scale: [0.1, h + 0.1, 0.1] },
    ];
    const fr = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.02, seg: 1 }), frTr), beamMat);
    fr.castShadow = true;
    win.add(fr);
    // 窗台板
    const sill = new THREE.Mesh(bevelBox(w + 0.34, 0.07, 0.2, { bevel: 0.02 }), beamMat);
    sill.position.set(0, -h / 2 - 0.13, 0.07);
    sill.castShadow = true;
    win.add(sill);
    // 百叶（外开）
    if (opts.shutters !== false) {
      for (const s of [1, -1]) {
        const sh = new THREE.Mesh(bevelBox(w * 0.52, h + 0.06, 0.045, { bevel: 0.015 }), frameMat);
        sh.position.set(s * (w / 2 + 0.13 + w * 0.26), 0, 0.1);
        sh.rotation.y = -s * 0.5;
        sh.castShadow = true;
        win.add(sh);
      }
    }
    // 光晕溢出片
    const bleed = new THREE.Mesh(
      new THREE.PlaneGeometry(w * 1.7, h * 1.7),
      glowMat(0xff9a40, { map: tex.glow, opacity: 0.16, side: THREE.DoubleSide }),
    );
    bleed.position.z = 0.12;
    bleed.renderOrder = 3;
    win.add(bleed);
    return win;
  }

  // 前墙两窗
  const winF1 = makeWindow(0.78, 0.92);
  winF1.position.set(-3.15, 1.78, Z1 + 0.02);
  g.add(winF1);
  const winF2 = makeWindow(0.78, 0.92);
  winF2.position.set(-0.35, 1.78, Z1 + 0.02);
  g.add(winF2);
  // 右墙（锻炉场侧）一窗
  const winR = makeWindow(0.72, 0.86, { shutters: false });
  winR.position.set(X1 + 0.02, 1.78, -1.7);
  winR.rotation.y = Math.PI / 2;
  g.add(winR);
  // 后墙小窗
  const winB = makeWindow(0.6, 0.7, { shutters: false });
  winB.position.set(-2.6, 1.85, Z0 - 0.02);
  winB.rotation.y = Math.PI;
  g.add(winB);

  /* ---- 山墙圆窗（右山墙发光，左山墙暗） ---- */
  function roundWindow(x, dir, lit) {
    const rw = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.TorusGeometry(0.26, 0.045, 6, 18), frameMat);
    frame.castShadow = true;
    rw.add(frame);
    const pane = new THREE.Mesh(
      new THREE.CircleGeometry(0.24, 18),
      lit ? glassMat : darkMat,
    );
    pane.position.z = 0.01;
    rw.add(pane);
    const cross = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), [
      { pos: [0, 0, 0.03], scale: [0.5, 0.03, 0.02] },
      { pos: [0, 0, 0.03], scale: [0.03, 0.5, 0.02] },
    ]), frameMat);
    rw.add(cross);
    rw.position.set(x, 3.42, zR);
    rw.rotation.y = dir > 0 ? Math.PI / 2 : -Math.PI / 2;
    return rw;
  }
  g.add(roundWindow(X1 + 0.1, 1, true));
  g.add(roundWindow(X0 - 0.1, -1, false));

  /* ================= 前棚 ================= */
  const porch = new THREE.Group();
  {
    const beamY = 2.34, postZ = PORCH_Z - 0.12, ledgerZ = Z1 + 0.1;
    const postTop = beamY + 0.06;
    // 立柱
    const postXs = [-3.85, -2.55, -0.55, 0.62];
    const postTr = [], footTr = [];
    for (const px of postXs) {
      postTr.push({ pos: [px, postTop / 2, postZ], scale: [0.16, postTop, 0.16] });
      footTr.push({ pos: [px, 0.12, postZ], scale: [0.26, 0.24, 0.26] });
    }
    const posts = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.02, seg: 1 }), postTr), beamMat);
    posts.castShadow = true;
    porch.add(posts);
    const feet = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.04, seg: 1 }), footTr), stoneBaseMat);
    feet.castShadow = true; feet.receiveShadow = true;
    porch.add(feet);
    // 前梁 + 墙侧檩
    const frontBeam = new THREE.Mesh(bevelBox(X1 - X0 + 0.5, 0.2, 0.18, { bevel: 0.025 }), beamMat);
    frontBeam.position.set(xMid, beamY, postZ);
    frontBeam.castShadow = true;
    porch.add(frontBeam);
    const ledger = new THREE.Mesh(bevelBox(X1 - X0 + 0.3, 0.18, 0.16, { bevel: 0.025 }), beamMat);
    ledger.position.set(xMid, 2.66, ledgerZ);
    ledger.castShadow = true;
    porch.add(ledger);
    // 斜椽
    const rafterTr = [];
    for (let i = 0; i <= 6; i++) {
      const rx = lerp(X0 - 0.05, X1 + 0.05, i / 6);
      const a = new THREE.Vector3(rx, 2.62, ledgerZ);
      const b = new THREE.Vector3(rx, postTop - 0.02, PORCH_Z + 0.1);
      const len = a.distanceTo(b);
      const ang = Math.atan2(b.y - a.y, b.z - a.z);
      rafterTr.push({ pos: [(a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2], rot: [ang - Math.PI / 2 + Math.PI / 2, 0, 0], scale: [0.08, len, 0.12] });
    }
    // rot.x: 让梁的 Y 轴沿 a->b 方向（在 y-z 平面内）
    for (let i = 0; i < rafterTr.length; i++) {
      const r = rafterTr[i];
      r.rot = [Math.atan2(-(rafterTr[i].pos[1] - 2.62), (rafterTr[i].pos[2] - ledgerZ)) + Math.PI / 2, 0, 0];
    }
    const rafters = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.015, seg: 1 }), rafterTr), frameMat);
    rafters.castShadow = true;
    porch.add(rafters);
    // 屋面板（倾斜）
    const slopeAng = Math.atan2(2.66 - (beamY + 0.1), PORCH_Z + 0.1 - ledgerZ);
    const deckLen = Math.hypot(PORCH_Z + 0.1 - ledgerZ, 2.66 - (beamY + 0.1)) + 0.24;
    const deck = new THREE.Mesh(bevelBox(X1 - X0 + 0.44, 0.06, deckLen, { bevel: 0.02 }), deckMat);
    deck.position.set(xMid, (2.66 + beamY + 0.1) / 2 + 0.1, (ledgerZ + PORCH_Z + 0.1) / 2);
    deck.rotation.x = slopeAng;
    deck.castShadow = true; deck.receiveShadow = true;
    porch.add(deck);
    // 木瓦条（5 排合并）
    const shTr = [];
    for (let i = 0; i < 5; i++) {
      const t = i / 4;
      const z = lerp(ledgerZ - 0.06, PORCH_Z + 0.16, t);
      const y = lerp(2.72, beamY + 0.14, t) + 0.06;
      shTr.push({ pos: [xMid, y, z], rot: [slopeAng, 0, 0], scale: [X1 - X0 + 0.46, 0.045, deckLen / 4 + 0.1] });
    }
    const shingles = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.015, seg: 1 }), shTr), toon(0x4c4238, { map: tex.woodGray, grad: null }));
    shingles.castShadow = true;
    porch.add(shingles);
    // 柱间斜撑
    const braceTr = [];
    for (const px of [-3.85, 0.62]) {
      const s = px < xMid ? 1 : -1;
      braceTr.push({ pos: [px + s * 0.24, beamY - 0.24, postZ], rot: [0, 0, s * 0.78], scale: [0.5, 0.09, 0.09] });
    }
    const braces = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.015, seg: 1 }), braceTr), frameMat);
    braces.castShadow = true;
    porch.add(braces);
    // §2 梁柱节点铁箍 + 梁身箍带
    const strapTr = [];
    for (const px of [-3.85, 0.62]) {
      strapTr.push({ pos: [px, beamY - 0.04, postZ], scale: [0.2, 0.14, 0.2] });
    }
    for (const sx of [-3.1, -2.1, -1.1, -0.1]) {
      strapTr.push({ pos: [sx, beamY, postZ], scale: [0.05, 0.17, 0.17] });
    }
    const straps = new THREE.Mesh(mergedFrom(bevelBox(1, 1, 1, { bevel: 0.012, seg: 1 }), strapTr), ironMat);
    straps.castShadow = true;
    porch.add(straps);
    g.add(porch);
  }

  /* ================= 招牌（ swings ） ================= */
  const signPivot = new THREE.Group();
  {
    const sx = -2.55, sz = PORCH_Z - 0.02, topY = 2.24;
    signPivot.position.set(sx, topY, sz);
    // 吊环 + 短杆
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.5, 6), ironMat);
    rod.rotation.z = Math.PI / 2;
    rod.position.y = -0.03;
    signPivot.add(rod);
    // 链条 x2
    const chMat = ironMat;
    for (const s of [1, -1]) {
      const chain = makeChain(
        new THREE.Vector3(s * 0.2, -0.04, 0),
        new THREE.Vector3(s * 0.2, -0.34, 0),
        { links: 4, linkR: 0.032, wireR: 0.008, sag: 0.01, mat: chMat },
      );
      signPivot.add(chain);
    }
    // 板
    const board = new THREE.Mesh(bevelBox(0.78, 0.52, 0.05, { bevel: 0.02 }), toon(0xb98d55, { map: tex.woodLight, grad: null }));
    board.position.y = -0.62;
    board.castShadow = true;
    signPivot.add(board);
    // 边框
    const borderTr = [
      { pos: [0, -0.38, 0.028], scale: [0.78, 0.05, 0.02] },
      { pos: [0, -0.86, 0.028], scale: [0.78, 0.05, 0.02] },
      { pos: [-0.365, -0.62, 0.028], scale: [0.05, 0.52, 0.02] },
      { pos: [0.365, -0.62, 0.028], scale: [0.05, 0.52, 0.02] },
    ];
    const border = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), borderTr), frameMat);
    signPivot.add(border);
    // 徽记：铁锤与长剑交叉（正面 +z，浮雕式凸出）
    const emblem = new THREE.Group();
    const goldM = toon(0xd8b45c, { map: tex.gold, grad: null });
    const bladeM = toon(0xcfd6dd, { grad: null });
    // 锤：横置锤头 + 斜柄（左上-右下对角）
    const head = new THREE.Mesh(bevelBox(0.3, 0.12, 0.035, { bevel: 0.01 }), goldM);
    head.position.set(0.06, -0.5, 0.045);
    emblem.add(head);
    const handle = new THREE.Mesh(bevelBox(0.05, 0.26, 0.03, { bevel: 0.008 }), toon(0x6e4a26, { map: tex.woodWarm, grad: null }));
    handle.position.set(0.14, -0.66, 0.045);
    handle.rotation.z = 0.5;
    emblem.add(handle);
    // 长剑：剑尖右上、柄左下，与锤柄交叉成 X
    const sword = new THREE.Group();
    const blade = new THREE.Mesh(bevelBox(0.055, 0.30, 0.018, { bevel: 0.006 }), bladeM);
    blade.position.y = 0.16;
    sword.add(blade);
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.09, 4), bladeM);
    tip.position.y = 0.35;
    tip.rotation.y = Math.PI / 4;
    tip.scale.z = 0.4;
    sword.add(tip);
    const guard = new THREE.Mesh(bevelBox(0.16, 0.032, 0.026, { bevel: 0.008 }), goldM);
    guard.position.y = 0.0;
    sword.add(guard);
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.016, 0.10, 8), toon(0x5a3a20, { grad: null }));
    grip.position.y = -0.06;
    sword.add(grip);
    const pom = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), goldM);
    pom.position.y = -0.12;
    sword.add(pom);
    sword.position.set(-0.02, -0.60, 0.05);
    sword.rotation.z = -0.62;
    emblem.add(sword);
    signPivot.add(emblem);
    g.add(signPivot);
  }

  /* ================= 横幅（棚前梁右侧） ================= */
  const bannerPivot = new THREE.Group();
  {
    const bx = 0.3, bz = PORCH_Z + 0.02, topY = 2.22;
    bannerPivot.position.set(bx, topY, bz);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.74, 6), ironMat);
    rod.rotation.z = Math.PI / 2;
    bannerPivot.add(rod);
    const cloth = new THREE.Mesh(
      new THREE.PlaneGeometry(0.6, 1.06),
      toon(0xffffff, { map: tex.banner, alphaTest: 0.4, side: THREE.DoubleSide, grad: null }),
    );
    cloth.position.y = -0.56;
    cloth.castShadow = true;
    bannerPivot.add(cloth);
    g.add(bannerPivot);
  }

  /* ================= 灯笼（前棚梁下） ================= */
  const lanternLight = new THREE.PointLight(0xffa257, 14, 7.5, 2);
  const lantern = new THREE.Group();
  let halo = null;
  {
    const lx = -1.02, lz = PORCH_Z - 0.1, topY = 2.2;
    lantern.position.set(lx, topY, lz);
    const chain = makeChain(
      new THREE.Vector3(0, -0.02, 0), new THREE.Vector3(0, -0.3, 0),
      { links: 4, linkR: 0.028, wireR: 0.007, sag: 0.005, mat: ironMat },
    );
    lantern.add(chain);
    const bodyY = -0.52;
    // 顶盖
    const capG = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.1, 4), ironMat);
    capG.position.y = bodyY + 0.17;
    capG.rotation.y = Math.PI / 4;
    capG.castShadow = true;
    lantern.add(capG);
    // 玻璃体
    const glassBox = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.2, 0.15), new THREE.MeshBasicMaterial({ color: 0xffc078, toneMapped: false }));
    glassBox.position.y = bodyY;
    lantern.add(glassBox);
    // 四框柱
    const cageTr = [];
    for (const [cx, cz] of [[-0.08, -0.08], [0.08, -0.08], [-0.08, 0.08], [0.08, 0.08]]) {
      cageTr.push({ pos: [cx, bodyY, cz], scale: [0.022, 0.22, 0.022] });
    }
    const cage = new THREE.Mesh(mergedFrom(new THREE.BoxGeometry(1, 1, 1), cageTr), ironMat);
    lantern.add(cage);
    // 底 + 坠
    const bot = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.035, 0.17), ironMat);
    bot.position.y = bodyY - 0.12;
    lantern.add(bot);
    const drop = new THREE.Mesh(new THREE.SphereGeometry(0.03, 6, 5), ironMat);
    drop.position.y = bodyY - 0.17;
    lantern.add(drop);
    // 光晕片
    halo = new THREE.Mesh(new THREE.PlaneGeometry(0.85, 0.85), glowMat(0xff9a40, { map: tex.glow, opacity: 0.4, side: THREE.DoubleSide }));
    halo.position.y = bodyY;
    halo.renderOrder = 4;
    lantern.add(halo);
    lanternLight.position.set(0, bodyY, 0);
    lantern.add(lanternLight);
    g.add(lantern);
  }

  scene.add(g);

  /* ================= 动画注册 ================= */
  app.updaters.push((t) => {
    // 招牌摆动（绕梁轴）
    signPivot.rotation.x = Math.sin(t * 1.15) * 0.055 + Math.sin(t * 2.7 + 1.3) * 0.02;
    // 横幅摆
    bannerPivot.rotation.x = Math.sin(t * 0.9 + 2.1) * 0.07 + Math.sin(t * 2.2) * 0.02;
    bannerPivot.rotation.z = Math.sin(t * 0.7 + 0.6) * 0.03;
    // 符文脉动
    runeMat.opacity = 0.55 + 0.28 * Math.sin(t * 1.7) * Math.sin(t * 0.63 + 1.0);
    // 灯笼闪动
    const fl = 0.86 + 0.14 * Math.sin(t * 9.3) * Math.sin(t * 5.1 + 2.0) + 0.06 * Math.sin(t * 23.7);
    lanternLight.intensity = 14 * fl;
    if (halo) halo.material.opacity = 0.4 * fl;
  });

  /* ================= 导出锚点 ================= */
  const anchors = {
    CHIMNEY: new THREE.Vector3(CHIM.x, 6.3, CHIM.z),
    DOOR: new THREE.Vector3(DOOR_X, 0, Z1 + 0.4),
    LANTERN: new THREE.Vector3(-1.02, 1.68, PORCH_Z - 0.1),
    PORCH: { z0: Z1, z1: PORCH_Z + 0.1, x0: X0 - 0.2, x1: X1 + 0.2 },
    SIGN: signPivot,
    BANNER: bannerPivot,
  };
  return anchors;
}
