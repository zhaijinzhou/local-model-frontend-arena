// ============================================================
// controls/orbit.js —— 第三人称轨道观察
// ============================================================

import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CAMERA_DEFAULTS } from '../config.js';

export function createOrbitControls(camera, domElement) {
  const controls = new OrbitControls(camera, domElement);
  controls.enableDamping = true;
  controls.dampingFactor = 0.06;
  controls.minDistance = 4;
  controls.maxDistance = 180;
  controls.maxPolarAngle = Math.PI * 0.495; // 不穿地面
  controls.target.set(...CAMERA_DEFAULTS.orbitTarget);
  controls.enabled = true;

  function reset() {
    camera.position.set(...CAMERA_DEFAULTS.orbitPos);
    controls.target.set(...CAMERA_DEFAULTS.orbitTarget);
    controls.update();
  }
  function setEnabled(on) {
    controls.enabled = on;
  }
  function update(dt) {
    if (controls.enabled) controls.update();
  }

  // 初始位置
  reset();

  return { controls, update, reset, setEnabled };
}