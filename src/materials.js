// ============================================================
// materials.js —— 共享 PBR 材质库
// 全部基于 MeshStandardMaterial / MeshPhysicalMaterial，
// 纹理来自程序化生成的 CanvasTexture（textures/canvas.js）
// ============================================================

import * as THREE from 'three';
import { PALETTE } from './config.js';

export function createMaterials(T) {
  const std = (o) => new THREE.MeshStandardMaterial(o);
  const phys = (o) => new THREE.MeshPhysicalMaterial(o);

  const M = {};

  // ---------- 石材 ----------
  M.stone = std({
    map: T.stone, normalMap: T.stoneNormal, normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.93, metalness: 0.0,
  });
  M.stoneDark = std({
    map: T.stone, normalMap: T.stoneNormal, color: 0x8a8478,
    roughness: 0.95, metalness: 0.0,
  });
  M.redBrick = std({
    map: T.redBrick, normalMap: T.redBrickNormal,
    roughness: 0.9, metalness: 0.0,
  });
  M.cobble = std({
    map: T.stoneSpeckle, normalMap: T.stoneSpeckleNormal, normalScale: new THREE.Vector2(0.7, 0.7),
    roughness: 0.88, metalness: 0.02,
  });
  M.foundation = std({
    map: T.stoneSpeckle, normalMap: T.stoneSpeckleNormal, color: 0x9a9488,
    roughness: 0.95,
  });

  // ---------- 灰泥 ----------
  const plaster = (color, rough = 0.92) => std({
    map: T.plaster, normalMap: T.plasterNormal, normalScale: new THREE.Vector2(0.55, 0.55),
    color, roughness: rough, metalness: 0,
  });
  M.plasterCream = plaster(PALETTE.plasterCream);
  M.plasterOchre = plaster(PALETTE.plasterOchre);
  M.plasterPink = plaster(PALETTE.plasterPink);
  M.plasterGrey = plaster(PALETTE.plasterGrey);
  M.plasterWhite = plaster(0xe4d8c0);

  // ---------- 木材 ----------
  const wood = (color, rough = 0.82) => std({
    map: T.wood, normalMap: T.woodNormal, roughnessMap: T.woodRough,
    color, roughness: rough, metalness: 0,
  });
  M.oakMid = wood(0xffffff);
  M.oakDark = wood(0x9a8878, 0.85);
  M.oakLight = wood(0xe8d8c0);
  M.oakGrey = wood(0xc8bca8, 0.9);
  M.planks = std({
    map: T.planks, normalMap: T.planksNormal,
    roughness: 0.85, metalness: 0,
  });
  M.planksDark = std({
    map: T.planks, normalMap: T.planksNormal, color: 0x9a8a78,
    roughness: 0.88,
  });
  M.woodDarkTex = std({ map: T.woodDark, roughness: 0.85 });
  M.woodRings = std({ map: T.woodRings, roughness: 0.8 });

  // ---------- 屋顶 ----------
  M.roofTileVC = std({
    map: T.tileSurface, vertexColors: true, roughness: 0.86, metalness: 0.02,
  });
  M.roofTileInst = std({
    map: T.tileSurface, roughness: 0.86, metalness: 0.02,
  });
  M.thatch = std({ map: T.thatch, roughness: 0.98, side: THREE.DoubleSide });
  M.hay = std({ map: T.hay, roughness: 0.97 });

  // ---------- 金属 ----------
  M.iron = std({
    map: T.metal, normalMap: T.metalNormal, roughnessMap: T.metalRough,
    color: 0x9a9a9e, metalness: 0.82, roughness: 0.62,
  });
  M.ironDark = std({ color: 0x33343a, metalness: 0.78, roughness: 0.55 });
  M.steel = std({
    map: T.steel, normalMap: T.steelNormal,
    color: 0xc8ccd4, metalness: 0.92, roughness: 0.32,
  });
  M.steelDark = std({ color: 0x6a6e78, metalness: 0.88, roughness: 0.42 });
  M.brass = std({ color: PALETTE.brass, metalness: 0.88, roughness: 0.38 });
  M.copper = std({ color: PALETTE.copper, metalness: 0.85, roughness: 0.42 });

  // ---------- 布料 / 皮革 ----------
  const cloth = (color, extra = {}) => std({
    map: T.cloth, normalMap: T.clothNormal, color,
    roughness: 0.94, metalness: 0, side: THREE.DoubleSide, ...extra,
  });
  M.clothBeige = cloth(0xcfc4a8);
  M.clothRed = cloth(0xb84838);
  M.clothGreen = cloth(0x5a8a48);
  M.clothBlue = cloth(0x4a6a9a);
  M.clothBrown = cloth(0x8a6a48);
  M.clothWhite = cloth(0xe8e2d0);
  M.leather = std({
    map: T.leather, normalMap: T.leatherNormal,
    roughness: 0.78, metalness: 0.04,
  });
  M.leatherDark = std({
    map: T.leather, normalMap: T.leatherNormal, color: 0x8a7a6a,
    roughness: 0.82,
  });

  // ---------- 玻璃 / 水 ----------
  M.glass = phys({
    color: 0x9ab4c8, metalness: 0, roughness: 0.08,
    transparent: true, opacity: 0.3, depthWrite: false,
    side: THREE.DoubleSide,
  });
  M.glassWarm = phys({
    color: 0xd8b878, metalness: 0, roughness: 0.15,
    transparent: true, opacity: 0.5, emissive: 0xffa040, emissiveIntensity: 0.25,
    depthWrite: false, side: THREE.DoubleSide,
  });
  M.water = phys({
    color: 0x3a4a48, metalness: 0.1, roughness: 0.06,
    transparent: true, opacity: 0.82,
  });
  M.waterDeep = phys({
    color: 0x24302e, metalness: 0.05, roughness: 0.12,
    transparent: true, opacity: 0.9,
  });

  // ---------- 自然 ----------
  M.ground = std({
    map: T.dirt, vertexColors: true, roughness: 0.98, metalness: 0,
  });
  M.dirt = std({ map: T.dirt, normalMap: T.dirtNormal, roughness: 1 });
  M.mud = std({ map: T.dirt, color: 0x8a7a68, roughness: 1 });
  M.mountain = std({ vertexColors: true, roughness: 1, flatShading: true });
  M.canopy = std({ vertexColors: true, roughness: 0.9, metalness: 0 });
  M.trunk = std({ map: T.woodDark, color: 0xb0a090, roughness: 0.95 });
  M.barkDead = std({ color: 0x6a5f52, roughness: 1 });

  const alphaMat = (map, extra = {}) => std({
    map, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.9, metalness: 0, ...extra,
  });
  M.grassDry = alphaMat(T.grassTuft);
  M.grassGreen = alphaMat(T.grassTuftGreen);
  M.flowerYellow = alphaMat(T.flowerYellow);
  M.flowerRed = alphaMat(T.flowerRed);
  M.flowerPurple = alphaMat(T.flowerPurple);
  M.leafOrange = alphaMat(T.leafOrange);
  M.leafRed = alphaMat(T.leafRed);
  M.leafGold = alphaMat(T.leafGold);

  // ---------- 旗帜 / 纸 / Banner ----------
  const banner = (map) => std({ map, alphaTest: 0.4, side: THREE.DoubleSide, roughness: 0.95 });
  M.bannerBlacksmith = banner(T.bannerBlacksmith);
  M.bannerTavern = banner(T.bannerTavern);
  M.bannerGoods = banner(T.bannerGoods);
  M.paper = std({ map: T.paper, side: THREE.DoubleSide, roughness: 0.95 });

  // ---------- 发光 / 火焰 ----------
  M.coal = std({
    color: 0x241a14, roughness: 1,
    emissive: PALETTE.coalGlow, emissiveIntensity: 1.5,
  });
  M.fireBasic = new THREE.MeshBasicMaterial({
    color: 0xff9030, transparent: true, opacity: 0.85,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
  });
  M.lanternGlow = std({
    color: 0x3a3226, emissive: 0xffb050, emissiveIntensity: 1.1,
    roughness: 0.6,
  });
  M.interiorDark = new THREE.MeshBasicMaterial({ color: 0x0c0a08, side: THREE.BackSide });

  // ---------- 特殊 ----------
  M.bloomRed = std({ color: 0xc04030, roughness: 0.7 });
  M.bloomYellow = std({ color: 0xd8b030, roughness: 0.7 });
  M.bloomWhite = std({ color: 0xe8e0d0, roughness: 0.75 });
  M.leafSolid = std({ color: 0x5a7a38, roughness: 0.9 });
  M.rope = std({ color: 0x8a7a58, roughness: 1 });
  M.straw = std({ color: 0xc8a850, roughness: 1 });
  M.bread = std({ color: 0xc08840, roughness: 0.85 });
  M.fruitRed = std({ color: 0xb83020, roughness: 0.5 });
  M.fruitYellow = std({ color: 0xd0a020, roughness: 0.5 });
  M.pottery = std({ map: T.stoneSpeckle, color: 0xb07848, roughness: 0.75 });
  M.potteryDark = std({ map: T.stoneSpeckle, color: 0x6a4830, roughness: 0.8 });
  M.oreRock = std({ map: T.stoneSpeckle, color: 0x6a5f52, roughness: 0.95 });
  M.sack = std({ map: T.cloth, color: 0xb8a880, roughness: 0.98 });

  return M;
}