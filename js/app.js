/* ──────────────────────────────────────────────────────────────
   더샵 검단레이크파크 84㎡B — 3D 모델하우스 투어  (v2)
   360° 투어 : 큐브 파노라마(사전 렌더) · 자유 보행·입체 평면도 : WebGL
   ────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { ROOMS, SOLIDS, H } from './data.js';
import { createUnit, MAT, addLights } from './build.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = Math.PI / 180;

/* ══════════════ 오류 표시 ══════════════ */
window.addEventListener('error', (e) => showError(e.message));
window.addEventListener('unhandledrejection', (e) => showError(e.reason && e.reason.message ? e.reason.message : String(e.reason)));
function showError(msg) {
  const el = $('#errlog');
  if (!el) return;
  el.style.display = 'block';
  el.textContent = '⚠ ' + msg;
}

/* ══════════════ 무대 ══════════════ */
const stage = $('#stage');
const canvas = $('#scene');
const panoEl = $('#pano');
const cube = $('#cube');
const FACE_SIZE = 1025;
const FACE_HALF = FACE_SIZE / 2;
const FACE_TR = ['', 'rotateY(-90deg)', 'rotateY(180deg)', 'rotateY(90deg)', 'rotateX(-90deg)', 'rotateX(90deg)'];

const faces = FACE_TR.map((tr) => {
  const d = document.createElement('div');
  d.className = 'face';
  d.style.transform = `${tr} translateZ(${-FACE_HALF}px)`;
  cube.appendChild(d);
  return d;
});

/* ══════════════ 렌더러 (자유 보행 · 입체 평면도) ══════════════ */
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.72;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = backgroundTexture();
scene.fog = new THREE.Fog(0xdde2d5, 40, 150);
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, 300);

function backgroundTexture() {
  const c = document.createElement('canvas');
  c.width = 8; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#c4cec5');
  grd.addColorStop(0.45, '#d7dccf');
  grd.addColorStop(0.72, '#dcdccd');
  grd.addColorStop(1, '#cfcdbd');
  g.fillStyle = grd; g.fillRect(0, 0, 8, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const unit = createUnit();
scene.add(unit.root);
const lights = addLights ? addLights(scene) : null;

/* 환경 반사 — 금속·유리에 밝은 실내가 비치도록 */
function envTexture() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, '#c9d2d4'); grd.addColorStop(0.4, '#bfbcb2');
  grd.addColorStop(0.55, '#a9a496'); grd.addColorStop(1, '#6f6a60');
  g.fillStyle = grd; g.fillRect(0, 0, 512, 256);
  for (const [x, y, w, h, a] of [[40, 60, 150, 110, 0.55], [300, 55, 130, 100, 0.4]]) {
    const lg = g.createRadialGradient(x + w / 2, y + h / 2, 4, x + w / 2, y + h / 2, w / 1.4);
    lg.addColorStop(0, `rgba(255,252,245,${a * 0.8})`);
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
} catch (e) { /* 환경맵 없이 계속 */ }

/* ══════════════ 상태 ══════════════ */
const EYE_H = 1.55;
const PLAYER_R = 0.17;
const DOLL = { cx: 6.05, cz: 4.85, dist: 21.0, elev: 0.90, azim: -0.13, fov: 32 };

const state = {
  mode: 'pano',
  room: 0,
  pano: { yaw: 0, pitch: 0, fov: 67 },
  walk: { yaw: 0, pitch: 0, pos: new THREE.Vector3(6, EYE_H, 8), bob: 0 },
  doll: { azim: DOLL.azim, elev: DOLL.elev, dist: DOLL.dist },
};
const keys = { f: 0, b: 0, l: 0, r: 0, run: 0 };
let tween = null;
let pointer = null;
let dragging = false;
let hovered = null;
let paused = false;
let lastW = 0, lastH = 0;

/* ══════════════ 큐브 파노라마 ══════════════ */
let panoLoaded = null;

function roomYaw(r) {
  return Math.atan2(r.aim[0] - r.pano[0], -(r.aim[1] - r.pano[1])) / DEG;
}

function panoUrl(id, i) { return `assets/pano/${id}-${i}.webp`; }

function setPanoImages(r, cb) {
  let left = 6;
  const done = () => { if (--left === 0 && cb) cb(); };
  faces.forEach((f, i) => {
    const url = panoUrl(r.id, i);
    const img = new Image();
    img.onload = () => {
      f.style.backgroundImage = `url("${url}")`;
      done();
    };
    img.onerror = () => { f.style.backgroundImage = ''; done(); };
    img.src = url;
  });
}

function applyPano() {
  const h = stage.clientHeight || 1;
  const p = state.pano;
  const t = h * 0.5 / Math.tan(p.fov * DEG * 0.5);
  panoEl.style.perspective = `${t}px`;
  cube.style.transform = `translateZ(${t}px) rotateX(${p.pitch}deg) rotateY(${p.yaw}deg)`;
  // 얼굴 해상도(1025px)에 맞춘 배율 — 화면에 꽉 차게
  const scale = Math.max(0.6, 1);
  cube.style.setProperty('--s', scale);
}

function seedPano(i) {
  const r = ROOMS[i];
  state.pano.yaw = roomYaw(r);
  updateMarker(r.pano[0], r.pano[1], roomYaw(r) * DEG);
  state.pano.pitch = -(r.pitch || 0) / DEG * 1;
  state.pano.fov = 67;
}

function showPano(i, opts = {}) {
  const r = ROOMS[i];
  const go = () => {
    setPanoImages(r, () => {
      applyPano();
      $('#loader') && $('#loader').classList.add('out');
    });
    updateMarker(r.pano[0], r.pano[1], state.pano.yaw * DEG);
    if (opts.instant) {
      faces.forEach((f) => f.classList.add('on'));
    }
  };
  go();
}

/* ══════════════ 모드 ══════════════ */
function setMode(mode, opts = {}) {
  if (!opts.force && mode === state.mode) return;
  state.mode = mode;
  document.body.dataset.mode = mode;
  $$('.mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === mode));
  $('#walkpad').hidden = mode !== 'walk';
  panoEl.hidden = mode !== 'pano';
  canvas.style.visibility = mode === 'pano' ? 'hidden' : 'visible';

  if (mode === 'pano') {
    seedPano(state.room);
    showPano(state.room, { instant: true });
    paused = true;
    hint('드래그해 360°로 둘러보세요 · 휠로 확대');
  } else if (mode === 'walk') {
    seedWalk(state.room);
    paused = false;
    applyDoll(false);
    hint('WASD · 방향키로 이동, 드래그로 시선');
    resize();
  } else {
    paused = false;
    applyDoll(true);
    hint('공간을 눌러 들어가 보세요');
    resize();
  }
  syncUrl();
}

function applyDoll(on) {
  unit.labels.visible = on;
  unit.fixtures.visible = !on;
  unit.exterior.visible = !on;
  unit.dollbase.visible = on;
  for (const c of unit.ceilings) c.visible = !on;
  scene.fog = on ? null : new THREE.Fog(0xdde2d5, 40, 150);
  renderer.shadowMap.needsUpdate = true;
}

/* ══════════════ 카메라 ══════════════ */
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
function seedWalk(i) {
  const v = roomVectors(ROOMS[i]);
  state.walk.pos.copy(v.eye);
  state.walk.yaw = v.yaw;
  state.walk.pitch = v.pitch;
  state.walk.bob = 0;
}
function modeCamera(mode = state.mode) {
  if (mode === 'walk') {
    if (camera.fov !== 68) { camera.fov = 68; camera.updateProjectionMatrix(); }
    const w = state.walk;
    const pos = w.pos.clone();
    pos.y = EYE_H + w.bob;
    return { pos, quat: lookQuat(pos, pos.clone().add(dirFrom(w.yaw, w.pitch))) };
  }
  const d = state.doll;
  const ce = Math.cos(d.elev), se = Math.sin(d.elev);
  const pos = new THREE.Vector3(
    DOLL.cx + Math.sin(d.azim) * ce * d.dist,
    se * d.dist,
    DOLL.cz + Math.cos(d.azim) * ce * d.dist,
  );
  camera.fov = DOLL.fov;
  camera.updateProjectionMatrix();
  return { pos, quat: lookQuat(pos, new THREE.Vector3(DOLL.cx, 0.15, DOLL.cz)) };
}
function tweenTo(target, dur = 700) {
  tween = {
    start: performance.now(), dur,
    p0: camera.position.clone(), q0: camera.quaternion.clone(),
    p1: target.pos.clone(), q1: target.quat.clone(),
  };
}

/* ══════════════ 공간 이동 ══════════════ */
function goToRoom(i, opts = {}) {
  if (i < 0 || i >= ROOMS.length) return;
  state.room = i;
  updateRoomUI();
  fadeFlash();
  if (state.mode === 'doll' && !opts.stayInDoll) {
    setMode('pano', { force: true });
    return;
  }
  if (state.mode === 'pano') {
    seedPano(i);
    showPano(i);
    return;
  }
  if (!canWalk(ROOMS[i].eye[0], ROOMS[i].eye[2])) {
    setMode('pano', { force: true });
    return;
  }
  seedWalk(i);
  const target = modeCamera('walk');
  tweenTo(target, opts.dur || 520);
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
  if (!el) return;
  el.classList.add('on');
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => el.classList.remove('on'), 180);
}

/* ══════════════ 보행 ══════════════ */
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
    if (x >= x0 - 0.06 && x <= x1 + 0.06 && z >= z0 - 0.06 && z <= z1 + 0.06) return i;
  }
  return -1;
}
function updateWalk(dt) {
  const w = state.walk;
  const f = (keys.f ? 1 : 0) - (keys.b ? 1 : 0);
  const s = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
  const speed = keys.run ? 3.0 : 1.75;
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
function panoPointerDown(e) {
  pointer = { x: e.clientX, y: e.clientY, id: e.pointerId, t: performance.now(), moved: 0 };
  panoEl.setPointerCapture(e.pointerId);
  panoEl.classList.add('dragging');
}
function panoPointerMove(e) {
  if (!pointer || e.pointerId !== pointer.id) return;
  const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.moved += Math.abs(dx) + Math.abs(dy);
  const k = state.pano.fov / 340;
  state.pano.yaw += dx * k;
  state.pano.pitch = clamp(state.pano.pitch - dy * k, -83, 83);
  applyPano();
}
function panoPointerUp(e) {
  pointer = null;
  panoEl.classList.remove('dragging');
}
panoEl.addEventListener('pointerdown', panoPointerDown);
panoEl.addEventListener('pointermove', panoPointerMove);
panoEl.addEventListener('pointerup', panoPointerUp);
panoEl.addEventListener('pointercancel', panoPointerUp);
panoEl.addEventListener('wheel', (e) => {
  e.preventDefault();
  state.pano.fov = clamp(state.pano.fov + e.deltaY * 0.04, 38, 88);
  applyPano();
}, { passive: false });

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
  const dx = e.clientX - pointer.x, dy = e.clientY - pointer.y;
  pointer.x = e.clientX; pointer.y = e.clientY;
  pointer.moved += Math.abs(dx) + Math.abs(dy);
  if (state.mode === 'doll') {
    state.doll.azim -= dx * 0.005;
    state.doll.elev = clamp(state.doll.elev + dy * 0.004, 0.35, 1.36);
    return;
  }
  state.walk.yaw -= dx * 0.0042;
  state.walk.pitch = clamp(state.walk.pitch + dy * 0.0042, -1.15, 1.15);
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
  if (state.mode === 'doll') state.doll.dist = clamp(state.doll.dist + e.deltaY * 0.02, 11, 34);
}, { passive: false });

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
  if (state.mode === 'pano') {
    if (e.code === 'ArrowLeft') { state.pano.yaw -= 4; applyPano(); e.preventDefault(); return; }
    if (e.code === 'ArrowRight') { state.pano.yaw += 4; applyPano(); e.preventDefault(); return; }
    if (e.code === 'ArrowUp') { state.pano.pitch = clamp(state.pano.pitch + 3, -83, 83); applyPano(); e.preventDefault(); return; }
    if (e.code === 'ArrowDown') { state.pano.pitch = clamp(state.pano.pitch - 3, -83, 83); applyPano(); e.preventDefault(); return; }
  }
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

$$('#walkpad button').forEach((b) => {
  const k = b.dataset.dir;
  const on = (e) => { e.preventDefault(); keys[k] = 1; b.classList.add('act'); };
  const off = () => { keys[k] = 0; b.classList.remove('act'); };
  b.addEventListener('pointerdown', on);
  b.addEventListener('pointerup', off);
  b.addEventListener('pointerleave', off);
  b.addEventListener('pointercancel', off);
});

$$('[data-act]').forEach((b) => {
  b.addEventListener('click', () => {
    const a = b.dataset.act;
    if (a === 'reset') return resetView();
    if (state.mode === 'walk') return;
    if (state.mode === 'pano') {
      state.pano.fov = clamp(state.pano.fov + (a === 'zin' ? -6 : 6), 38, 88);
      applyPano();
    } else {
      state.doll.dist = clamp(state.doll.dist + (a === 'zin' ? -2.5 : 2.5), 11, 34);
    }
  });
});

function resetView() {
  if (state.mode === 'pano') {
    seedPano(state.room);
    applyPano();
  } else if (state.mode === 'walk') {
    seedWalk(state.room);
    tweenTo(modeCamera('walk'), 480);
  } else {
    state.doll.azim = DOLL.azim; state.doll.elev = DOLL.elev; state.doll.dist = DOLL.dist;
  }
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
    f.material.emissive.setHex(f.userData.roomId === id ? 0x8a7a58 : (on ? 0x3a3324 : 0x000000));
    f.material.emissiveIntensity = f.userData.roomId === id ? 0.5 : (on ? 0.22 : 0);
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
  bg.setAttribute('fill', '#f7f5ef');
  svg.appendChild(bg);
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
    el.addEventListener('mouseenter', () => el.classList.add('hov'));
    el.addEventListener('mouseleave', () => el.classList.remove('hov'));
    const t = document.createElementNS('http://www.w3.org/2000/svg', 'title');
    t.textContent = r.name;
    el.appendChild(t);
    svg.appendChild(el);
  }
  for (const s of SOLIDS) {
    const [x0, z0, x1, z1] = s.rect;
    const el = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    el.setAttribute('x', x0); el.setAttribute('y', z0);
    el.setAttribute('width', x1 - x0); el.setAttribute('height', z1 - z0);
    el.setAttribute('fill', '#7d776c');
    el.setAttribute('rx', 0.03);
    svg.appendChild(el);
  }
  const marker = document.createElementNS('http://www.w3.org/2000/svg', 'g');
  marker.setAttribute('id', 'mmMarker');
  const cone = document.createElementNS('http://www.w3.org/2000/svg', 'path');
  cone.setAttribute('d', 'M 0 0 L -0.26 -0.52 A 0.58 0.58 0 0 1 0.26 -0.52 Z');
  cone.setAttribute('fill', 'rgba(47,74,60,0.22)');
  const dot = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
  dot.setAttribute('r', 0.17); dot.setAttribute('fill', '#2f4a3c');
  dot.setAttribute('stroke', '#fff'); dot.setAttribute('stroke-width', 0.09);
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
  const cone = m.firstChild;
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
    b.innerHTML = `<span class="thumb"><img src="assets/thumbs/${r.id}.jpg" alt="${r.name}" loading="lazy"></span>
      <span class="card-name">${r.name}</span>`;
    b.addEventListener('click', () => goToRoom(i));
    wrap.appendChild(b);
  });
  $('#roomCount').textContent = '01 / ' + String(ROOMS.length).padStart(2, '0');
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
$$('.modal').forEach((m) => m.addEventListener('click', (e) => { if (e.target === m) closeModals(); }));
$$('[data-close]').forEach((b) => b.addEventListener('click', closeModals));
$('#btnPlan').addEventListener('click', () => openModal('planModal'));
$('#btnHelp').addEventListener('click', () => openModal('helpModal'));

/* ══════════════ 토스트 ══════════════ */
let hintTimer = null;
function hint(msg) {
  const el = $('#toast');
  if (!el) return;
  el.textContent = msg;
  el.classList.add('on');
  clearTimeout(hintTimer);
  hintTimer = setTimeout(() => el.classList.remove('on'), 2800);
}

/* ══════════════ URL ══════════════ */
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
  const idx = ROOMS.findIndex((r) => r.id === p.get('room'));
  return {
    room: idx >= 0 ? idx : 0,
    mode: ['pano', 'walk', 'doll'].includes(p.get('mode')) ? p.get('mode') : 'pano',
  };
}

/* ══════════════ 리사이즈 · 루프 ══════════════ */
function resize() {
  const r = stage.getBoundingClientRect();
  const w = Math.round(r.width), h = Math.round(r.height);
  if (!w || !h) return;
  if (w !== lastW || h !== lastH) {
    lastW = w; lastH = h;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    applyPano();
  }
}
window.addEventListener('resize', resize);
if (window.ResizeObserver) new ResizeObserver(() => { resize(); applyPano(); }).observe(stage);

const clock = new THREE.Clock();
let firstFrame = true;

function loop() {
  requestAnimationFrame(loop);
  if (paused) return;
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
  if (state.mode === 'walk') updateMarker(state.walk.pos.x, state.walk.pos.z, state.walk.yaw);
  else updateMarker(DOLL.cx, DOLL.cz, state.doll.azim);

  renderer.render(scene, camera);
  if (firstFrame) {
    firstFrame = false;
    renderer.shadowMap.needsUpdate = true;
    setTimeout(() => $('#loader') && $('#loader').classList.add('out'), 400);
  }
}

/* ══════════════ 시작 ══════════════ */
function init() {
  resize();
  buildCards();
  const u = readUrl();
  state.room = u.room;
  updateRoomUI();
  seedWalk(state.room);
  if (u.mode === 'pano') {
    document.body.dataset.mode = 'pano';
    $$('.mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === 'pano'));
    $('#walkpad').hidden = true;
    panoEl.hidden = false;
    canvas.style.visibility = 'hidden';
    seedPano(state.room);
    showPano(state.room, { instant: true });
    paused = true;
  } else {
    state.mode = u.mode;
    document.body.dataset.mode = u.mode;
    $$('.mode').forEach((b) => b.classList.toggle('is-on', b.dataset.mode === u.mode));
    panoEl.hidden = true;
    if (u.mode === 'doll') applyDoll(true);
    else { seedWalk(state.room); $('#walkpad').hidden = false; }
    loop();
  }
  setTimeout(() => { $('#loader') && $('#loader').classList.add('out'); }, 6000);
}

$$('.mode').forEach((b) => b.addEventListener('click', () => setMode(b.dataset.mode)));
$('#btnPrev').addEventListener('click', () => goToRoom((state.room - 1 + ROOMS.length) % ROOMS.length));
$('#btnNext').addEventListener('click', () => goToRoom((state.room + 1) % ROOMS.length));
$('#mmToggle').addEventListener('click', () => $('#minimap').classList.toggle('fold'));

init();

window.__tour = {
  state, ROOMS, unit, camera, scene, renderer, setMode, goToRoom, applyPano,
  pause(v) { paused = !!v; },
  canWalk, roomAt,
  renderOnce() {
    tween = null; const c = modeCamera(); camera.position.copy(c.pos); camera.quaternion.copy(c.quat);
    renderer.render(scene, camera);
  },
};
