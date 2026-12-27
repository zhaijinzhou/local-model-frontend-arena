// ============================================================
// fx/postfx.js —— 后期处理
// EffectComposer: RenderPass → UnrealBloomPass(克制) → OutputPass
// 渲染器：ACESFilmic 色调映射 + sRGB 输出
// ============================================================

import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

export function createPostFX(renderer, scene, camera) {
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.18;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const size = renderer.getSize(new THREE.Vector2());
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));

  const bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), 0.38, 0.55, 0.82);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  let bloomEnabled = true;

  function resize(w, h) {
    composer.setSize(w, h);
    bloom.setSize(w, h);
  }
  function setBloomEnabled(on) {
    bloomEnabled = on;
    bloom.enabled = on;
  }
  function setBloomStrength(s) {
    bloom.strength = THREE.MathUtils.clamp(s, 0, 1.5);
  }
  function render() {
    composer.render();
  }

  return { composer, bloom, render, resize, setBloomEnabled, setBloomStrength, isBloomEnabled: () => bloomEnabled };
}