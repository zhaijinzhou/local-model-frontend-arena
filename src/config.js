// ============================================================
// config.js —— 全局配置：尺寸、街道曲线、调色板、模块随机种子
// 1 Three.js 单位 = 1 米
// ============================================================

export const SEED = 20261227;

export const WORLD = {
  // 城镇街区范围（约 80 x 100 米）
  block: { x: 80, z: 100 },
  // 地面总尺寸（含远景）
  groundSize: 460,
  // 街道宽度（米）
  streetWidth: 5,
  // 建筑限高区域：街道两侧建筑退让距离
  streetSetback: 3.2,
};

// 街道中心线控制点 (x, z)：自南向北蜿蜒穿过街区
export const STREET_POINTS = [
  [-7.0, -54],
  [-4.5, -40],
  [1.5, -27],
  [5.5, -14],
  [4.0, -1],
  [-1.5, 12],
  [-5.5, 25],
  [-2.0, 38],
  [4.5, 52],
];

// 各功能模块独立随机流种子（保证可复现且互不干扰）
export const RNG_SEEDS = {
  terrain: SEED + 11,
  road: SEED + 22,
  buildings: SEED + 33,
  blacksmith: SEED + 44,
  props: SEED + 55,
  nature: SEED + 66,
  particles: SEED + 77,
  layout: SEED + 88,
};

// 主调色板（秋季黄昏基调）
export const PALETTE = {
  // 天空 / 雾
  skyDuskTop: 0x2a3550,
  skyDuskMid: 0x8a5a3a,
  skyDuskBottom: 0xe8a050,
  skyNightTop: 0x0a0e1e,
  skyNightMid: 0x141a30,
  skyNightBottom: 0x24304a,
  fogDusk: 0x9a7050,
  fogNight: 0x1a2030,

  sunDusk: 0xffa050,
  sunNoon: 0xfff2e0,
  moon: 0x8aa8d8,
  hemiSkyDusk: 0x6a7aa0,
  hemiGroundDusk: 0x5a4632,

  // 木材
  oakDark: 0x4a3520,
  oakMid: 0x6b4f30,
  oakLight: 0x8a6a42,
  woodGrey: 0x7a6a55,

  // 石材 / 灰泥
  stoneLight: 0x9a9080,
  stoneMid: 0x7a7264,
  stoneDark: 0x5a544a,
  plasterCream: 0xd8c8a8,
  plasterOchre: 0xc8a870,
  plasterPink: 0xd0b098,
  plasterGrey: 0xb8b0a0,

  // 屋顶
  roofTerracotta: 0xa85430,
  roofSlate: 0x5a6068,
  roofBrown: 0x6a4a30,
  roofDark: 0x4a4038,

  // 金属
  iron: 0x55565a,
  steel: 0x9a9da5,
  brass: 0xb08830,
  copper: 0xa05828,

  // 自然（秋季）
  grassDry: 0x8a7a40,
  grassGreen: 0x5a7a38,
  leafOrange: 0xd07828,
  leafRed: 0xb04020,
  leafGold: 0xe0a830,
  leafBrown: 0x8a5828,
  dirt: 0x6a5238,
  mud: 0x4a3a28,

  // 火焰 / 熔炉
  fireOrange: 0xff7020,
  fireYellow: 0xffc040,
  emberDeep: 0xff4008,
  coalGlow: 0xe83808,
};

// 相机默认状态
export const CAMERA_DEFAULTS = {
  fov: 62,
  near: 0.1,
  far: 900,
  orbitPos: [26, 18, 34],
  orbitTarget: [-2, 3, 2],
  fpsSpawn: [3.5, 1.7, 26], // 出生点：街道南段，朝向铁匠铺
  fpsYaw: Math.PI,          // 朝北（-z 方向为前进基准，yaw=π 面向 -z? 视实现而定）
};