/* ──────────────────────────────────────────────────────────────
   더샵 검단레이크파크 84㎡B — 3D 모델하우스 투어
   Three.js · 무빌드 정적 사이트
   ────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { ROOMS, SOLIDS, H } from './data.js';
import { createUnit, MAT } from './build.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/* ══════════════ 오류 표시 ══════════════ */
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason && e.reason.message ? e.reason.message : String(e.reason)));
function showError(msg) {
  const el = $('#errlog');
  if (!el) return;
  el.style.display = 'block';
  el.textContent = '⚠ ' + msg;
}

/* ══════════════ 기본 설정 ══════════════ */
const EYE_H = 1.55;
const PLAYER_R = 0.22;
const FOV = 68;
const DOLL = { cx: 6.05, cz: 4.85, dist: 10.4, elev: 0.88, azim: 0.14 };

const stage = $('#stage');
const canvas = $('#scene');

const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.localClippingEnabled = true;

const scene = new THREE.Scene();
scene.background = backgroundTexture();
const camera = new THREE.PerspectiveCamera(FOV, 1, 0.05, 200);

/* 위에서 자르는 클리핑 평면 (입체 평면도) */
const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 50);

function backgroundTexture() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#cfdbe6');
  grd.addColorStop(0.42, '#e2e6e4');
  grd.addColorStop(0.62, '#efeae1');
  grd.addColorStop(1, '#d9d3c7');
  g.fillStyle = grd; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/* ══════════════ 조명 ══════════════ */
const hemi = new THREE.HemisphereLight(0xfff7ea, 0x8b8478, 0.42);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xfff2dc, 1.55);
sun.position.set(2.5, 16, 26);
sun.target.position.set(6.0, 0, 4.5);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -19; sun.shadow.camera.right = 19;
sun.shadow.camera.top = 19; sun.shadow.camera.bottom = -19;
sun.shadow.camera.near = 1; sun.shadow.camera.far = 80;
sun.shadow.camera.updateProjectionMatrix();
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun); scene.add(sun.target);

const fill = new THREE.DirectionalLight(0xdce6f2, 0.3);
fill.position.set(-14, 10, -12);
scene.add(fill);

const bounce = new THREE.DirectionalLight(0xfff0e0, 0.16);
bounce.position.set(6, -6, 6);
scene.add(bounce);

/* ══════════════ 모델 구성 ══════════════ */
const unit = createUnit(clipPlane);
scene.add(unit.root);

/* 환경 반사 — 금속·유리에 밝은 실내가 비치도록 */
function envTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#f6fafd');
  grd.addColorStop(0.38, '#eae7df');
  grd.addColorStop(0.52, '#ded8cc');
  grd.addColorStop(1, '#a9a294');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  // 밝은 창문 영역
  for (const [x, y, w, h, a] of [[40, 60, 150, 90, .55], [300, 55, 120, 80, .35]]) {
    const lg = g.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w / 1.4);
    lg.addColorStop(0, `rgba(255,255,255,${a})`);
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = lg; g.fillRect(x - 40, y - 40, w + 80, h + 80);
  }
  const t = new THREE.CanvasTexture(c);
  t.mapping = THREE.EquirectangularReflectionMapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
try {
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromEquirectangular(envTexture()).texture;
  for (const m of Object.values(MAT)) {
    if (m && m.isMeshStandardMaterial) {
      m.envMapIntensity = m.metalness > 0.4 ? 0.9 : 0.18;
      m.needsUpdate = true;
    }
  }
} catch (e) { /* 환경맵 실패해도 계속 */ }

/* 공간별 천장 조명 */
const roomLights = [];
for (const r of ROOMS) {
  const [x0, z0, x1, z1] = r.rect;
  const l = new THREE.PointLight(0xfff0da, 3.2, 4.2, 2);
  l.position.set((x0 + x1) / 2, 2.32, (z0 + z1) / 2);
  scene.add(l);
  roomLights.push(l);
}
/* 주방·거실은 조금 더 밝게 */
const keyLight = new THREE.PointLight(0xfff3e2, 4.5, 6.0, 2);
keyLight.position.set(6.7, 2.35, 6.8);
scene.add(keyLight);

renderer.shadowMap.needsUpdate = true;

/* ══════════════ 상태 ══════════════ */
const state = {
  mode: 'pano',
  room: 0,
  pano: { yaw: 0, pitch: 0, radius: 2.4, target: new THREE.Vector3(6.05, 1.1, 7) },
  walk: { yaw: 0, pitch: 0, pos: new THREE.Vector3(6, EYE_H, 8), bob: 0 },
  doll: { azim: DOLL.azim, elev: DOLL.elev, dist: DOLL.dist },
};
const keys = { f: 0, b: 0, l: 0, r: 0, run: 0 };
let tween = null;
let pointer = null;
let dragging = false;
let hovered = null;

/* ══════════════ 카메라 유틸 ══════════════ */
function dirFrom(yaw, pitch) {
  const cp = Math.cos(pitch);
  return new THREE.Vector3(Math.sin(yaw) * cp, Math.sin(pitch), -Math.cos(yaw) * cp);
}
function lookQuat(from, to) {
  const m = new THREE.Matrix4().lookAt(from, to, new THREE.Vector3(0, 1, 0));
  return new THREE.Quaternion().setFromRotationMatrix(m);
}
function roomVectors(r) {
  const eye = new THREE.Vector3(r.eye[0], r.eye[1], r.eye[2]);
  const tgt = new THREE.Vector3(r.target[0], r.target[1], r.target[2]);
  const d = eye.clone().sub(tgt);
  const radius = Math.max(0.5, d.length());
  const yaw = Math.atan2(-d.x, d.z);
  const pitch = Math.asin(clamp(-d.y / radius, -1, 1));
  return { eye, tgt, radius, yaw, pitch };
}

/* 현재 모드의 목표 카메라 자세 */
function modeCamera(mode = state.mode) {
  if (mode === 'pano') {
    const p = state.pano;
    const dir = dirFrom(p.yaw, p.pitch);
    const pos = p.target.clone().addScaledVector(dir, -p.radius);
    const r = ROOMS[state.room];
    if (!r.noClamp) {
      const [x0, z0, x1, z1] = r.rect;
      const m = Math.min(0.22, (x1 - x0) / 4, (z1 - z0) / 4);
      pos.x = clamp(pos.x, x0 + m, x1 - m);
      pos.z = clamp(pos.z, z0 + m, z1 - m);
    }
    pos.y = clamp(pos.y, 0.55, H - 0.12);
    return { pos, quat: lookQuat(pos, p.target) };
  }
  if (mode === 'walk') {
    const w = state.walk;
    const pos = w.pos.clone();
    pos.y = EYE_H + w.bob;
    return { pos, quat: lookQuat(pos, pos.clone().add(dirFrom(w.yaw, w.pitch))) };
  }
  // doll
  const d = state.doll;
  const ce = Math.cos(d.elev), se = Math.sin(d.elev);
  const pos = new THREE.Vector3(
    DOLL.cx + Math.sin(d.azim) * ce * d.dist,
    se * d.dist,
    DOLL.cz + Math.cos(d.azim) * ce * d.dist,
  );
  return { pos, quat: lookQuat(pos, new THREE.Vector3(DOLL.cx, 0.35, DOLL.cz)) };
}

function tweenTo(target, dur = 820) {
  tween = {
    start: performance.now(), dur,
    p0: camera.position.clone(), q0: camera.quaternion.clone(),
    p1: target.pos.clone(), q1: target.quat.clone(),
  };
}

/* 방 기본 시점을 상태에 반영 */
function seedRoom(i, mode) {
  const r = ROOMS[i];
  const v = roomVectors(r);
  if (mode === 'pano') {
    state.pano.target.copy(v.tgt);
    state.pano.yaw = v.yaw;
    state.pano.pitch = v.pitch;
    state.pano.radius = v.radius;
  } else if (mode === 'walk') {
    state.walk.pos.copy(v.eye);
    state.walk.yaw = v.yaw;
    state.walk.pitch = v.pitch;
    state.walk.bob = 0;
  }
}

/* ══════════════ 모드 전환 ══════════════ */
function setMode(mode, opts = {}) {
  const prev = state.mode;
  if (!opts.force && mode === prev) return;

  // 현재 카메라 자세를 이전 모드 상태로 저장 (이어서 이동)
  if (prev === 'walk' && mode !== 'walk') {
    state.walk.bob = 0;
  }

  state.mode = mode;
  if (mode !== 'doll' && opts.room != null) {
    /* room 이 지정된 경우 */
  }
  if (mode === 'walk') {
    seedRoom(state.room, 'walk');
  } else if (mode === 'pano') {
    seedRoom(state.room, 'pano');
  }

  applyClip(mode === 'doll');
  unit.labels.visible = mode === 'doll';
  if (unit.exterior) unit.exterior.visible = mode !== 'doll';
  if (unit.fixtures) unit.fixtures.visible = mode !== 'doll';
  document.body.dataset.mode = mode;
  $$('.mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
  $('#walkpad').hidden = mode !== 'walk';

  const target = modeCamera(mode);
  if (opts.instant) {
    camera.position.copy(target.pos);
    camera.quaternion.copy(target.quat);
  } else {
    tweenTo(target, opts.dur || 820);
  }
  renderer.shadowMap.needsUpdate = true;
  hint(mode === 'pano' ? '드래그해 360°로 둘러보세요 · 휠로 확대'
    : mode === 'walk' ? 'WASD · 방향키로 이동, 드래그로 시선'
      : '공간을 눌러 들어가 보세요');
  syncUrl();
}

function applyClip(on) {
  clipPlane.constant = on ? 1.15 : 50;
  hemi.intensity = on ? 0.62 : 0.42;
  for (const l of roomLights) l.intensity = on ? 1.9 : 3.2;
  if (typeof keyLight !== 'undefined' && keyLight) keyLight.intensity = on ? 2.6 : 4.5;
  renderer.shadowMap.needsUpdate = true;
}

/* ══════════════ 공간 선택 ══════════════ */
function goToRoom(i, opts = {}) {
  if (i < 0 || i >= ROOMS.length) return;
  const changed = i !== state.room;
  state.room = i;
  updateRoomUI();
  if (state.mode === 'doll' && !opts.stayInDoll) {
    setMode('pano', { force: true });
    return;
  }
  if (state.mode === 'walk') {
    // 서 있는 자리가 막혀 있는 좁은 공간이면 360° 투어로 전환
    if (!canWalk(ROOMS[i].eye[0], ROOMS[i].eye[2])) {
      setMode('pano', { force: true });
      return;
    }
    seedRoom(i, 'walk');
    if (changed) fadeFlash();
    return;
  }
  seedRoom(i, 'pano');
  const target = modeCamera('pano');
  if (opts.instant) {
    camera.position.copy(target.pos);
    camera.quaternion.copy(target.quat);
  } else {
    tweenTo(target, opts.dur || 700);
  }
  syncUrl();
}

function updateRoomUI() {
  const r = ROOMS[state.room];
  $('#roomName').textContent = r.name;
  $('#roomDesc').textContent = r.desc;
  $('#roomCount').textContent = String(state.room + 1).padStart(2, '0') + ' / ' + String(ROOMS.length).padStart(2, '0');
  $$('.card').forEach((c) => c.classList.toggle('is-on', c.dataset.id === r.id));
  $$('#mmSvg rect[data-id]').forEach((el) => el.classList.toggle('is-on', el.dataset.id === r.id));
  const card = $(`.card[data-id="${r.id}"]`);
  if (card) card.scrollIntoView({ inline: 'nearest', block: 'nearest', behavior: 'smooth' });
}

let flashTimer = null;
function fadeFlash() {
  const el = $('#flash');
  el.classList.add('on');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.remove('on'), 160);
}

/* ══════════════ 이동 (자유 보행) ══════════════ */
function distToSeg(px, pz, s) {
  const dx = s.x2 - s.x1, dz = s.z2 - s.z1;
  const L2 = dx * dx + dz * dz;
  let t = L2 > 0 ? ((px - s.x1) * dx + (pz - s.z1) * dz) / L2 : 0;
  t = clamp(t, 0, 1);
  const cx = s.x1 + t * dx, cz = s.z1 + t * dz;
  return Math.hypot(px - cx, pz - cz);
}
function canWalk(x, z) {
  for (const s of unit.colliders) {
    if (distToSeg(x, z, s) < PLAYER_R + s.t / 2) return false;
  }
  for (const b of unit.blockers) {
    if (x > b[0] - PLAYER_R && x < b[2] + PLAYER_R && z > b[1] - PLAYER_R && z < b[3] + PLAYER_R) return false;
  }
  return true;
}

function roomAt(x, z) {
  for (let i = 0; i < ROOMS.length; i++) {
    const [x0, z0, x1, z1] = ROOMS[i].rect;
    // 벽 안쪽만 인정
    if (x >= x0 - 0.06 && x <= x1 + 0.06 && z >= z0 - 0.06 && z <= z1 + 0.06) return i;
  }
  return -1;
}

function updateWalk(dt) {
  const w = state.walk;
  const f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0);
  const s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  const speed = keys.run ? 3.1 : 1.85;
  if (f || s) {
    const dir = dirFrom(w.yaw, 0);
    const right = new THREE.Vector3(Math.cos(w.yaw), 0, Math.sin(w.yaw));
    const move = dir.multiplyScalar(f).add(right.multiplyScalar(s));
    if (move.lengthSq() > 0) {
      move.normalize().multiplyScalar(speed * dt);
      const nx = w.pos.x + move.x, nz = w.pos.z + move.z;
      if (canWalk(nx, w.pos.z)) w.pos.x = nx;
      if (canWalk(w.pos.x, nz)) w.pos.z = nz;
      w.bob = Math.sin(performance.now() * 0.011) * 0.012;
    }
  } else {
    w.bob *= 0.9;
  }
  const r = roomAt(w.pos.x, w.pos.z);
  if (r >= 0 && r !== state.room) { state.room = r; updateRoomUI(); syncUrl(); }
}

/* ══════════════ 입력 ══════════════ */
canvas.addEventListener('pointerdown', (e) => {
  if (e.pointerType === 'mouse' && e.button !== 0) return;
  pointer = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), moved: 0 };
  dragging = true;
  canvas.setPointerCapture(e.pointerId);
  canvas.classList.add('grabbing');
});

canvas.addEventListener('pointermove', (e) => {
  if (!pointer || e.pointerId !== pointer.id) {
    if (state.mode === 'doll') hoverDoll(e);
    return;
  }
  const dx = e.clientX - pointer.x;
  const dy = e.clientY - pointer.y;
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.moved += Math.abs(dx) + Math.abs(dy);
  if (state.mode === 'doll') {
    state.doll.azim -= dx * 0.005;
    state.doll.elev = clamp(state.doll.elev + dy * 0.004, 0.35, 1.42);
    return;
  }
  const tgt = state.mode === 'walk' ? state.walk : state.pano;
  tgt.yaw -= dx * 0.0042;
  tgt.pitch = clamp(tgt.pitch + dy * 0.0042, -1.15, 1.15);
});

function endPointer(e) {
  if (!pointer) return;
  const quick = performance.now() - pointer.t < 320 && pointer.moved < 8;
  if (quick && state.mode === 'doll') pickDoll(e);
  pointer = null;
  dragging = false;
  canvas.classList.remove('grabbing');
}
canvas.addEventListener('pointerup', endPointer);
canvas.addEventListener('pointercancel', () => { pointer = null; dragging = false; canvas.classList.remove('grabbing'); });

canvas.addEventListener('wheel', (e) => {
  e.preventDefault();
  if (state.mode === 'doll') {
    state.doll.dist = clamp(state.doll.dist + e.deltaY * 0.012, 7, 26);
  } else if (state.mode === 'pano') {
    const r = ROOMS[state.room];
    const maxR = Math.max(2.2, Math.hypot(r.rect[2] - r.rect[0], r.rect[3] - r.rect[1]) * 0.8);
    state.pano.radius = clamp(state.pano.radius + e.deltaY * 0.0022, 0.7, maxR);
  }
}, { passive: false });

/* 키보드 */
const KEYMAP = {
  KeyW: 'f', ArrowUp: 'f', KeyS: 'b', ArrowDown: 'b',
  KeyA: 'l', ArrowLeft: 'l', KeyD: 'r', ArrowRight: 'r',
};
window.addEventListener('keydown', (e) => {
  if (e.target && /input|textarea/i.test(e.target.tagName)) return;
  if (e.code === 'Escape') { closeModals(); return; }
  if (e.code === 'Digit1') { setMode('pano'); return; }
  if (e.code === 'Digit2') { setMode('walk'); return; }
  if (e.code === 'Digit3') { setMode('doll'); return; }
  if (e.code === 'KeyR') { resetView(); return; }
  const k = KEYMAP[e.code];
  if (k) {
    if (state.mode !== 'walk') return;
    keys[k] = 1;
    e.preventDefault();
  }
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.run = 1;
});
window.addEventListener('keyup', (e) => {
  const k = KEYMAP[e.code];
  if (k) keys[k] = 0;
  if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') keys.run = 0;
});

/* 화면 이동 버튼 */
$$('#walkpad button').forEach((b) => {
  const k = b.dataset.dir;
  const on = (e) => { e.preventDefault(); keys[k] = 1; b.classList.add('act'); };
  const off = () => { keys[k] = 0; b.classList.remove('act'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
});

/* 줌 버튼 */
$$('[data-act]').forEach((b) => {
  b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'reset') return resetView();
    if (state.mode === 'walk') return;
    if (state.mode === 'pano') {
      state.pano.radius = clamp(state.pano.radius + (a === 'zin' ? -0.4 : 0.4), 0.7, 5);
    } else {
      state.doll.dist = clamp(state.doll.dist + (a === 'zin' ? -1.6 : 1.6), 7, 26);
    }
  });
});

function resetView() {
  seedRoom(state.room, state.mode === 'walk' ? 'walk' : 'pano');
  if (state.mode === 'doll') { state.doll.azim = DOLL.azim; state.doll.elev = DOLL.elev; state.doll.dist = DOLL.dist; }
  tweenTo(modeCamera(), 520);
  hint('기본 시점으로 돌아왔습니다');
}

/* ══════════════ 입체 평면도 피킹 ══════════════ */
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();

function setNdc(e) {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
}

function pickDoll(e) {
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects([...unit.roomFloors, ...unit.labels.children], false)[0];
  if (hit && hit.object.userData.roomId) {
    const idx = ROOMS.findIndex((r) => r.id === hit.object.userData.roomId);
    if (idx >= 0) goToRoom(idx);
  }
}

function hoverDoll(e) {
  setNdc(e);
  raycaster.setFromCamera(ndc, camera);
  const hit = raycaster.intersectObjects(unit.roomFloors, false)[0];
  const id = hit ? hit.object.userData.roomId : null;
  if (id === hovered) return;
  hovered = id;
  canvas.style.cursor = id ? 'pointer' : '';
  for (const f of unit.roomFloors) {
    const on = f.userData.roomId === id || f.userData.roomId === ROOMS[state.room].id;
    f.material.emissive.setHex(f.userData.roomId === id ? 0x6d5a3a : 0x000000);
    f.material.emissiveIntensity = f.userData.roomId === id ? 0.35 : 0;
    if (on) f.material.emissive.setHex(f.userData.roomId === id ? 0x6d5a3a : 0x2a2418);
    if (on) f.material.emissiveIntensity = f.userData.roomId === id ? 0.35 : 0.12;
  }
}

/* ══════════════ 미니맵 ══════════════ */
function buildMinimap() {
  const pad = 0.34;
  const W = 12.1, D = 9.7;
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', `${-pad} ${-pad} ${W + pad * 2} ${D + pad * 2}`);
  svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
  svg.id = 'mmSvg';

  const bg = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
  bg.setAttribute('x', -pad); bg.setAttribute('y', -pad);
  bg.setAttribute('width', W + pad * 2); bg.setAttribute('height', D + pad * 2);
  bg.setAttribute('fill', '#f6f3ee');
  svg.appendChild(bg);

  // 외곽 (테두리)
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.rect;
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    el.setAttribute('x', x0 + 0.035); el.setAttribute('y', z0 + 0.035);
    el.setAttribute('width', Math.max(0.02, x1 - x0 - 0.07));
    el.setAttribute('height', Math.max(0.02, z1 - z0 - 0.07));
    el.setAttribute('rx', 0.06);
    el.setAttribute('data-id', r.id);
    el.setAttribute('class', 'mm-room');
    el.addEventListener('click', () => goToRoom(ROOMS.findIndex((x) => x.id === r.id)));
    el.addEventListener('mouseenter', () => { el.classList.add('hov'); });
    el.addEventListener('mouseleave', () => { el.classList.remove('hov'); });
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    t.textContent = r.name;
    el.appendChild(t);
    svg.appendChild(el);
  }

  // PD·PS 샤프트 (구조 코어)
  for (const s of SOLIDS) {
    const [x0, z0, x1, z1] = s.rect;
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    el.setAttribute('x', x0); el.setAttribute('y', z0);
    el.setAttribute('width', x1 - x0); el.setAttribute('height', z1 - z0);
    el.setAttribute('fill', '#6f6a61');
    el.setAttribute('rx', 0.03);
    svg.appendChild(el);
  }

  const marker = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  marker.setAttribute('id', 'mmMarker');
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', 0.17); dot.setAttribute('fill', '#2f4a3c');
  dot.setAttribute('stroke', '#fff'); dot.setAttribute('stroke-width', 0.09);
  const cone = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  cone.setAttribute('d', 'M 0 0 L -0.26 -0.52 A 0.58 0.58 0 0 1 0.26 -0.52 Z');
  cone.setAttribute('fill', 'rgba(47,74,60,0.22)');
  cone.setAttribute('transform', 'translate(0,0)');
  marker.appendChild(cone); marker.appendChild(dot);
  svg.appendChild(marker);

  $('#mmSvg').replaceWith(svg);
  return svg;
}

const mmSvg = buildMinimap();

function updateMarker(x, z, yaw) {
  const m = $('#mmMarker');
  if (!m) return;
  m.setAttribute('transform', `translate(${x} ${z})`);
  const cone = m.lastChild;
  cone.setAttribute('transform', `rotate(${THREE.MathUtils.radToDeg(yaw)})`);
}

/* ══════════════ 공간 카드 ══════════════ */
function buildCards() {
  const wrap = $('#cards');
  wrap.innerHTML = '';
  ROOMS.forEach((r, i) => {
    const b = document.createElement('button');
    b.className = 'card';
    b.dataset.id = r.id;
    b.innerHTML = `<span class="thumb"><span class="thumb-ph"></span></span>
      <span class="card-name">${r.name}</span>`;
    b.addEventListener('click', () => goToRoom(i));
    wrap.appendChild(b);
  });
  $('#roomCount').textContent = '01 / ' + String(ROOMS.length).padStart(2, '0');
}

/* ══════════════ 썸네일 ══════════════ */
function makeThumbnails() {
  let tr;
  try {
    tr = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, alpha: false });
  } catch (e) { return; }
  tr.setSize(384, 240);
  tr.outputColorSpace = THREE.SRGBColorSpace;
  tr.toneMapping = THREE.ACESFilmicToneMapping;
  tr.toneMappingExposure = 1.12;
  tr.shadowMap.enabled = true;
  tr.shadowMap.type = THREE.PCFSoftShadowMap;

  const cam = new THREE.PerspectiveCamera(70, 384 / 240, 0.05, 120);
  const shots = [];
  let i = 0;

  const step = () => {
    if (i >= ROOMS.length) {
      tr.dispose();
      fillGallery(shots);
      return;
    }
    const r = ROOMS[i];
    cam.position.set(r.eye[0], r.eye[1], r.eye[2]);
    cam.lookAt(r.target[0], r.target[1], r.target[2]);
    cam.updateMatrixWorld();
    tr.render(scene, cam);
    let url = '';
    try { url = tr.domElement.toDataURL('image/jpeg', 0.75); } catch (e) { url = ''; }
    if (url) {
      const card = $(`.card[data-id="${r.id}"] .thumb`);
      if (card) card.style.backgroundImage = `url(${url})`;
      card && card.classList.add('has-img');
      shots.push({ id: r.id, name: r.name, url });
    }
    i++;
    requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

function fillGallery(shots) {
  const wrap = $('#gallery');
  if (!wrap || !shots.length) return;
  wrap.innerHTML = '';
  for (const s of shots) {
    const fig = document.createElement('figure');
    fig.innerHTML = `<img src="${s.url}" alt="${s.name}" loading="lazy"><figcaption>${s.name}</figcaption>`;
    wrap.appendChild(fig);
  }
  $('#galleryWrap').hidden = false;
}

/* ══════════════ 모달 ══════════════ */
function openModal(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.add('open');
  m.setAttribute('aria-hidden', 'false');
  document.body.classList.add('modal-open');
}
function closeModals() {
  $$('.modal').forEach((m) => { m.classList.remove('open'); m.setAttribute('aria-hidden', 'true'); });
  document.body.classList.remove('modal-open');
}
$$('.modal').forEach((m) => {
  m.addEventListener('click', (e) => { if (e.target === m) closeModals(); });
});
$$('[data-close]').forEach((b) => b.addEventListener('click', closeModals));
$('#btnPlan').addEventListener('click', () => openModal('planModal'));
$('#btnHelp').addEventListener('click', () => openModal('helpModal'));

/* ══════════════ 토스트 ══════════════ */
let hintTimer = null;
function hint(msg) {
  const el = $('#toast');
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('on'), 2600);
}

/* ══════════════ URL 동기화 ══════════════ */
function syncUrl() {
  try {
    const u = new URL(location.href);
    u.searchParams.set('room', ROOMS[state.room].id);
    u.searchParams.set('mode', state.mode);
    history.replaceState(null, '', u.pathname + '?' + u.searchParams.toString() + u.hash);
  } catch (e) { /* 무시 */ }
}

function readUrl() {
  const p = new URLSearchParams(location.search);
  const rid = p.get('room');
  const idx = ROOMS.findIndex((r) => r.id === rid);
  return {
    room: idx >= 0 ? idx : 0,
    mode: ['pano', 'walk', 'doll'].includes(p.get('mode')) ? p.get('mode') : 'pano',
  };
}

/* ══════════════ 리사이즈 · 루프 ══════════════ */
function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  if (!w || !h || (w === lastW && h === lastH)) return;
  lastW = w; lastH = h;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
let lastW = 0, lastH = 0;
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(resize).observe(stage);

const clock = new THREE.Clock();
let firstFrame = true;
let paused = false;

function loop() {
  requestAnimationFrame(loop);
  if (paused) return;
  resize();
  const dt = Math.min(clock.getDelta(), 0.05);

  if (tween) {
    const k = clamp((performance.now() - tween.start) / tween.dur, 0, 1);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
    camera.position.lerpVectors(tween.p0, tween.p1, e);
    camera.quaternion.slerpQuaternions(tween.q0, tween.q1, e);
    if (k >= 1) tween = null;
  } else {
    if (state.mode === 'walk') updateWalk(dt);
    const c = modeCamera();
    camera.position.copy(c.pos);
    camera.quaternion.copy(c.quat);
  }

  // 미니맵 마커
  if (state.mode === 'walk') updateMarker(state.walk.pos.x, state.walk.pos.z, state.walk.yaw);
  else if (state.mode === 'pano') updateMarker(state.pano.target.x, state.pano.target.z, state.pano.yaw);
  else updateMarker(DOLL.cx, DOLL.cz, state.doll.azim);

  renderer.render(scene, camera);

  if (firstFrame) {
    firstFrame = false;
    renderer.shadowMap.needsUpdate = true;
    setTimeout(() => $('#loader').classList.add('out'), 180);
    makeThumbnails();
  }
}

/* ══════════════ 시작 ══════════════ */
function init() {
  resize();
  buildCards();
  const u = readUrl();
  state.room = u.room;
  updateRoomUI();
  seedRoom(state.room, 'pano');
  seedRoom(state.room, 'walk');
  if (u.mode !== 'pano') {
    setMode(u.mode, { instant: true, force: true });
  } else {
    const c = modeCamera('pano');
    camera.position.copy(c.pos);
    camera.quaternion.copy(c.quat);
    applyClip(false);
    document.body.dataset.mode = 'pano';
    $$('.mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === 'pano'));
    $('#walkpad').hidden = true;
  }
  loop();
  setTimeout(() => { if (!$('#loader').classList.contains('out')) $('#loader').classList.add('out'); }, 4000);
}

$$('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#btnPrev').addEventListener('click', () => goToRoom((state.room - 1 + ROOMS.length) % ROOMS.length));
$('#btnNext').addEventListener('click', () => goToRoom((state.room + 1) % ROOMS.length));
$('#mmToggle').addEventListener('click', () => $('#minimap').classList.toggle('fold'));

init();

window.__tour = {
  state, ROOMS, unit, camera, scene, renderer, setMode, goToRoom,
  pause(v) { paused = !!v; },
  canWalk,
  roomAt,
  renderOnce() { tween = null; const c = modeCamera(); camera.position.copy(c.pos); camera.quaternion.copy(c.quat); renderer.render(scene, camera); },
};
