// ============================================================
// utils/random.js —— 确定性随机数（mulberry32）与采样助手
// 固定种子保证场景每次加载完全一致
// ============================================================

import { SEED } from '../config.js';

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Rng {
  constructor(seed = SEED) {
    this._f = mulberry32(seed);
    this.seed = seed >>> 0;
  }
  /** [0,1) */
  next() {
    return this._f();
  }
  /** [a,b) */
  range(a, b) {
    return a + this._f() * (b - a);
  }
  /** [a,b] 整数 */
  int(a, b) {
    return Math.floor(a + this._f() * (b - a + 1));
  }
  /** 对称区间 [-a,a) */
  sym(a) {
    return (this._f() * 2 - 1) * a;
  }
  pick(arr) {
    return arr[Math.floor(this._f() * arr.length)];
  }
  chance(p) {
    return this._f() < p;
  }
  sign() {
    return this._f() < 0.5 ? -1 : 1;
  }
  /** 近似正态分布（Irwin–Hall） */
  gauss(mean = 0, std = 1) {
    let s = 0;
    for (let i = 0; i < 4; i++) s += this._f();
    return mean + ((s - 2) / 1.4142) * std * 1.7;
  }
  /** 派生子随机流 */
  spawn(offset = 1) {
    return new Rng((this.seed * 1664525 + offset * 1013904223) >>> 0);
  }
}

/** 全局主随机流（构建顺序固定 => 结果确定） */
export const rng = new Rng(SEED);

/** 简单 1D 值噪声（用于地形/风/etc.） */
export function makeNoise1D(seed = 0) {
  const r = mulberry32(seed);
  const table = new Float32Array(512);
  for (let i = 0; i < 512; i++) table[i] = r();
  return (x) => {
    const xi = Math.floor(x);
    const xf = x - xi;
    const u = xf * xf * (3 - 2 * xf);
    const a = table[xi & 511];
    const b = table[(xi + 1) & 511];
    return a + (b - a) * u;
  };
}

/** 2D 值噪声（分形叠加），返回 [0,1] */
export function makeNoise2D(seed = 0, octaves = 4) {
  const lattices = [];
  for (let o = 0; o < octaves; o++) {
    const r = mulberry32(seed + o * 7919);
    const size = 1 << (o + 3); // 8,16,32,64...
    const grid = new Float32Array(size * size);
    for (let i = 0; i < grid.length; i++) grid[i] = r();
    lattices.push({ size, grid });
  }
  const sample = (lat, x, y) => {
    const { size, grid } = lat;
    const xi = Math.floor(x), yi = Math.floor(y);
    const xf = x - xi, yf = y - yi;
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const x0 = ((xi % size) + size) % size;
    const y0 = ((yi % size) + size) % size;
    const x1 = (x0 + 1) % size;
    const y1 = (y0 + 1) % size;
    const a = grid[y0 * size + x0], b = grid[y0 * size + x1];
    const c = grid[y1 * size + x0], d = grid[y1 * size + x1];
    return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
  };
  return (x, y) => {
    let sum = 0, amp = 1, freq = 1, total = 0;
    for (let o = 0; o < octaves; o++) {
      sum += sample(lattices[o], x * freq, y * freq) * amp;
      total += amp;
      amp *= 0.5;
      freq *= 2.07;
    }
    return sum / total;
  };
}