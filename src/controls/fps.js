// ============================================================
// controls/fps.js —— 第一人称控制
// PointerLock + WASD + Shift 疾跑 + OBB 碰撞 + 贴地 + 头部摆动
// ============================================================

import * as THREE from 'three';
import { CAMERA_DEFAULTS } from '../config.js';
import { resolveCollisions } from '../world/registry.js';

const EYE_HEIGHT = 1.7;
const WALK_SPEED = 3.4;
const SPRINT_SPEED = 6.0;
const PLAYER_RADIUS = 0.35;

export function createFPSControls(camera, domElement, { heightAt = () => 0 } = {}) {
  const state = {
    enabled: false,
    locked: false,
    yaw: CAMERA_DEFAULTS.fpsYaw,
    pitch: 0,
    pos: new THREE.Vector3(...CAMERA_DEFAULTS.fpsSpawn),
    vel: new THREE.Vector3(),
    bobPhase: 0,
    keys: {},
  };

  const euler = new THREE.Euler(0, 0, 0, 'YXZ');

  function onPointerLockChange() {
    state.locked = document.pointerLockElement === domElement;
    if (state.onLockChange) state.onLockChange(state.locked);
  }
  document.addEventListener('pointerlockchange', onPointerLockChange);

  // 未锁定指针时的回退视角：按住左键在画布上拖拽
  let dragging = false;
  function onMouseDown(e) {
    if (state.enabled && !state.locked && e.button === 0 && e.target === domElement) dragging = true;
  }
  function onMouseUp() { dragging = false; }
  document.addEventListener('mousedown', onMouseDown);
  document.addEventListener('mouseup', onMouseUp);

  function onMouseMove(e) {
    if (!state.enabled) return;
    if (!state.locked && !dragging) return;
    const sens = 0.0022;
    state.yaw -= e.movementX * sens;
    state.pitch -= e.movementY * sens;
    state.pitch = THREE.MathUtils.clamp(state.pitch, -Math.PI / 2 + 0.05, Math.PI / 2 - 0.05);
  }
  document.addEventListener('mousemove', onMouseMove);

  function onKeyDown(e) {
    state.keys[e.code] = true;
    if (e.code === 'Escape') {
      // 浏览器自动退出 pointer lock，这里同步状态
    }
  }
  function onKeyUp(e) { state.keys[e.code] = false; }
  document.addEventListener('keydown', onKeyDown);
  document.addEventListener('keyup', onKeyUp);

  function lock() {
    if (state.enabled) domElement.requestPointerLock();
  }
  function unlock() {
    if (document.pointerLockElement === domElement) document.exitPointerLock();
  }

  function setEnabled(on) {
    state.enabled = on;
    if (!on) {
      unlock();
      state.keys = {};
      state.vel.set(0, 0, 0);
    } else {
      // 进入时把相机放到玩家位置
      camera.position.copy(state.pos).setY(heightAt(state.pos.x, state.pos.z) + EYE_HEIGHT);
      applyRotation();
    }
  }

  function reset() {
    state.pos.set(...CAMERA_DEFAULTS.fpsSpawn);
    state.yaw = CAMERA_DEFAULTS.fpsYaw;
    state.pitch = 0;
    state.vel.set(0, 0, 0);
  }

  function applyRotation() {
    euler.set(state.pitch, state.yaw, 0);
    camera.quaternion.setFromEuler(euler);
  }

  function update(dt) {
    if (!state.enabled) return;
    // 输入方向（本地）
    let ix = 0, iz = 0;
    if (state.keys['KeyW'] || state.keys['ArrowUp']) iz -= 1;
    if (state.keys['KeyS'] || state.keys['ArrowDown']) iz += 1;
    if (state.keys['KeyA'] || state.keys['ArrowLeft']) ix -= 1;
    if (state.keys['KeyD'] || state.keys['ArrowRight']) ix += 1;
    const sprint = state.keys['ShiftLeft'] || state.keys['ShiftRight'];
    // 键盘转向（指针锁定不可用时的回退）
    if (state.keys['KeyQ']) state.yaw += 1.9 * dt;
    if (state.keys['KeyE']) state.yaw -= 1.9 * dt;
    const speed = sprint ? SPRINT_SPEED : WALK_SPEED;

    // 世界方向（yaw 旋转本地向量）
    const sinY = Math.sin(state.yaw), cosY = Math.cos(state.yaw);
    let wx = ix * cosY - iz * sinY;
    let wz = ix * sinY + iz * cosY;
    const len = Math.hypot(wx, wz);
    if (len > 0.001) { wx /= len; wz /= len; }

    // 平滑加减速（未锁定指针时也允许移动，便于嵌入式浏览器/无障碍输入）
    const target = speed;
    const tx = wx * target, tz = wz * target;
    const accel = state.locked ? 14 : 20;
    state.vel.x += (tx - state.vel.x) * Math.min(1, accel * dt);
    state.vel.z += (tz - state.vel.z) * Math.min(1, accel * dt);

    let nx = state.pos.x + state.vel.x * dt;
    let nz = state.pos.z + state.vel.z * dt;

    // 碰撞求解（OBB 推挤，玩家高度取眼睛附近）
    [nx, nz] = resolveCollisions(nx, nz, PLAYER_RADIUS, EYE_HEIGHT * 0.7);

    // 世界边界
    nx = THREE.MathUtils.clamp(nx, -210, 210);
    nz = THREE.MathUtils.clamp(nz, -210, 210);

    state.pos.x = nx;
    state.pos.z = nz;

    // 贴地 + 头部摆动
    const groundY = heightAt(nx, nz);
    const moveAmt = Math.hypot(state.vel.x, state.vel.z);
    state.bobPhase += dt * moveAmt * 2.1;
    const bob = Math.sin(state.bobPhase * 2) * 0.028 * Math.min(1, moveAmt / WALK_SPEED);
    camera.position.set(nx, groundY + EYE_HEIGHT + bob, nz);
    applyRotation();
  }

  return {
    state, update, lock, unlock, setEnabled, reset,
    onLockChange: null,
    dispose() {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('keyup', onKeyUp);
    },
  };
}