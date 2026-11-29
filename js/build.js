/* ──────────────────────────────────────────────────────────────
   84㎡B 모델하우스 — 3D 빌더
   텍스처·재질·벽체·가구를 절차적으로 생성합니다.
   ────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { ROOMS, WALLS, SOLIDS, H, EXT_T, INT_T } from './data.js';

/* ══════════════ 텍스처 ══════════════ */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  return t;
}

/* 밝은 오크 원목 — 2m × 2m 타일 */
function woodTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#bd966d'; g.fillRect(0, 0, w, h);
    const cols = 5, cw = w / cols;
    for (let i = 0; i < cols; i++) {
      const l = 54 + (i % 3) * 3.2 + Math.random() * 4;
      g.fillStyle = `hsl(32, 30%, ${l}%)`;
      g.fillRect(i * cw, 0, cw, h);
      // 나뭇결
      for (let k = 0; k < 26; k++) {
        g.beginPath();
        const x0 = i * cw + Math.random() * cw;
        g.strokeStyle = `rgba(126,86,48,${0.04 + Math.random() * 0.07})`;
        g.lineWidth = 0.6 + Math.random() * 1.4;
        g.moveTo(x0, -10);
        for (let y = 0; y < h + 20; y += 40) {
          g.lineTo(x0 + Math.sin(y * 0.02 + k) * 3.2, y);
        }
        g.stroke();
      }
      // 판재 이음
      g.fillStyle = 'rgba(120,86,54,0.16)';
      g.fillRect(i * cw, 0, 1.6, h);
      // 마구리 이음(엇갈림)
      const off = (i % 2) * h * 0.5 + h * 0.25;
      g.fillStyle = 'rgba(120,86,54,0.12)';
      g.fillRect(i * cw, (off + h * 0.13) % h, cw, 1.4);
    }
  });
}

/* 무광 타일 — 1m × 1m(2×2장) */
function tileTex(base = '#e2ded6', line = 'rgba(150,144,133,0.45)') {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2000; i++) {
      g.fillStyle = `rgba(255,255,255,${Math.random() * 0.06})`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
    g.strokeStyle = line; g.lineWidth = 3;
    for (let i = 1; i <= 2; i++) {
      g.beginPath(); g.moveTo(i * w / 2, 0); g.lineTo(i * w / 2, h); g.stroke();
      g.beginPath(); g.moveTo(0, i * h / 2); g.lineTo(w, i * h / 2); g.stroke();
    }
  });
}

/* 대리석 상판 */
function marbleTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = '#f5f2ed'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) {
      g.beginPath();
      g.strokeStyle = `rgba(150,146,138,${0.05 + Math.random() * 0.12})`;
      g.lineWidth = 0.7 + Math.random() * 2.2;
      let x = Math.random() * w, y = 0;
      g.moveTo(x, y);
      while (y < h) { y += 26; x += (Math.random() - 0.5) * 48; g.lineTo(x, y); }
      g.stroke();
    }
  });
}

/* 벽지 — 아주 옅은 결 */
function wallTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = '#f4efe7'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 5000; i++) {
      g.fillStyle = `rgba(${Math.random() > 0.5 ? '255,255,255' : '205,197,185'},0.05)`;
      g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
    }
  });
}

/* ══════════════ 재질 ══════════════ */
const wood = woodTex();
const tileA = tileTex('#e4e0d8');
const tileB = tileTex('#dcd8d0', 'rgba(140,134,123,0.5)');
const marble = marbleTex();
const wallmap = wallTex();

const std = (o) => new THREE.MeshStandardMaterial(o);

export const MAT = {
  wall: std({ color: 0xf6f1e9, map: wallmap, roughness: 0.97, metalness: 0 }),
  base: std({ color: 0xfcfaf6, roughness: 0.8 }),
  ceil: std({ color: 0xfbf9f5, roughness: 1.0 }),
  door: std({ color: 0xece5d9, roughness: 0.78 }),
  frame: std({ color: 0x6e6a63, roughness: 0.55, metalness: 0.15 }),
  cab: std({ color: 0xd2c8b8, roughness: 0.7 }),
  cabDark: std({ color: 0xc3b9a9, roughness: 0.72 }),
  counter: std({ color: 0xffffff, map: marble, roughness: 0.3, metalness: 0.02 }),
  wood: std({ color: 0xb98f66, roughness: 0.55 }),
  woodDark: std({ color: 0x8a6746, roughness: 0.6 }),
  woodPale: std({ color: 0xd8c3a6, roughness: 0.62 }),
  white: std({ color: 0xf7f5f0, roughness: 0.55 }),
  stone: std({ color: 0xeae6de, roughness: 0.35 }),
  metal: std({ color: 0xb9b6b0, roughness: 0.3, metalness: 0.85 }),
  chrome: std({ color: 0xdadada, roughness: 0.15, metalness: 1.0 }),
  dark: std({ color: 0x3b3a37, roughness: 0.6 }),
  black: std({ color: 0x1c1c1b, roughness: 0.4 }),
  sofa: std({ color: 0xcbc2b3, roughness: 0.95 }),
  sofaDark: std({ color: 0xb3a897, roughness: 0.95 }),
  bedding: std({ color: 0xefe9dd, roughness: 0.95 }),
  duvet: std({ color: 0xe3dccd, roughness: 0.95 }),
  pillow: std({ color: 0xf7f3ea, roughness: 0.95 }),
  rug: std({ color: 0xcdc3b1, roughness: 1.0 }),
  rugB: std({ color: 0xc8bfae, roughness: 1.0 }),
  plant: std({ color: 0x5d7a4f, roughness: 0.9 }),
  plantB: std({ color: 0x6f8c5c, roughness: 0.9 }),
  pot: std({ color: 0xcac3b6, roughness: 0.85 }),
  glass: new THREE.MeshPhysicalMaterial({
    color: 0xdfeaec, transparent: true, opacity: 0.16, roughness: 0.06,
    metalness: 0, side: THREE.DoubleSide, depthWrite: false,
  }),
  glassShower: new THREE.MeshPhysicalMaterial({
    color: 0xd8e6e8, transparent: true, opacity: 0.22, roughness: 0.1,
    metalness: 0, side: THREE.DoubleSide, depthWrite: false,
  }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xfff4e2 }),
  lampWarm: new THREE.MeshBasicMaterial({ color: 0xffe9cc }),
  artA: std({ color: 0xd9cdb9, roughness: 0.9 }),
  artB: std({ color: 0xcfc2ac, roughness: 0.9 }),
  artC: std({ color: 0x6f7f68, roughness: 0.9 }),
  poche: std({ color: 0xd2cbc0, roughness: 0.95 }),
  shaft: std({ color: 0x9d9589, roughness: 0.92 }),
};

/* 클리핑 대상 재질 (입체 평면도에서 상단을 잘라냄) */
const CLIP_KEYS = ['wall', 'base', 'ceil', 'door', 'frame', 'glass', 'glassShower', 'poche', 'shaft', 'lamp', 'lampWarm'];

/* ══════════════ 기본 헬퍼 ══════════════ */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 24);

/** 상자: y 는 바닥 기준 */
function bx(p, w, h, d, x, y, z, m, rotY = 0) {
  const mesh = new THREE.Mesh(BOX, m);
  mesh.scale.set(w, h, d);
  mesh.position.set(x, y + h / 2, z);
  if (rotY) mesh.rotation.y = rotY;
  mesh.castShadow = true; mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}

/** 원기둥: y 는 바닥 기준 */
function cy(p, r, h, x, y, z, m, seg = 24, rTop = null) {
  const geo = (rTop === null || rTop === r) ? CYL : new THREE.CylinderGeometry(rTop, r, 1, seg);
  const mesh = new THREE.Mesh(geo, m);
  if (rTop === null || rTop === r) mesh.scale.set(r, h, r); else mesh.scale.set(1, h, 1);
  mesh.position.set(x, y + h / 2, z);
  mesh.castShadow = true; mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}

function grp(p, x, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  p.add(g);
  return g;
}

/** 바닥 사각 영역을 그대로 상자로 (x0,z0)-(x1,z1) */
function rect(p, x0, z0, x1, z1, y, h, m) {
  return bx(p, x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, m);
}

/* ══════════════ 벽체 ══════════════ */
function addWall(root, cfg, colliders) {
  const [ax, az] = cfg.a, [bx2, bz] = cfg.b;
  const t = cfg.t || INT_T;
  const dx = bx2 - ax, dz = bz - az;
  const L = Math.hypot(dx, dz);
  if (L < 0.001) return;
  const ux = dx / L, uz = dz / L;
  const nx = -uz, nz = ux;              // 벽 법선
  const rotY = Math.atan2(-uz, ux);
  const open = (cfg.open || []).slice().sort((p, q) => p.at - q.at);

  // ── 실벽 구간 ──
  let cur = 0;
  const spans = [];
  for (const o of open) {
    if (o.at > cur + 0.001) spans.push([cur, o.at]);
    cur = Math.max(cur, o.at + o.w);
  }
  if (cur < L - 0.001) spans.push([cur, L]);

  for (const [s, e] of spans) {
    const len = e - s;
    const cx0 = ax + ux * (s + len / 2), cz0 = az + uz * (s + len / 2);
    bx(root, len, H, t, cx0, 0, cz0, MAT.wall, rotY);
    // 입체 평면도에서 벽면이 뚫려 보이지 않도록 하는 상단 캡 (평소에는 벽 속에 묻혀 보이지 않음)
    bx(root, len, 0.08, t * 0.999, cx0, 1.06, cz0, MAT.poche, rotY);
    // 걸레받이 양면
    for (const sd of [-1, 1]) {
      bx(root, len, 0.085, 0.018, cx0 + nx * sd * (t / 2 + 0.009), 0, cz0 + nz * sd * (t / 2 + 0.009), MAT.base, rotY);
    }
    colliders.push({ x1: ax + ux * s, z1: az + uz * s, x2: ax + ux * e, z2: az + uz * e, t });
  }

  // ── 개구부 ──
  for (const o of open) {
    const cx0 = ax + ux * (o.at + o.w / 2), cz0 = az + uz * (o.at + o.w / 2);
    const sill = o.sill || 0, top = o.top == null ? 2.10 : o.top;

    if (sill > 0.01) {                                   // 창대 아래
      bx(root, o.w, sill, t, cx0, 0, cz0, MAT.wall, rotY);
      for (const sd of [-1, 1]) bx(root, o.w, 0.085, 0.018, cx0 + nx * sd * (t / 2 + 0.009), 0, cz0 + nz * sd * (t / 2 + 0.009), MAT.base, rotY);
      colliders.push({ x1: ax + ux * o.at, z1: az + uz * o.at, x2: ax + ux * (o.at + o.w), z2: az + uz * (o.at + o.w), t });
      // 창대석
      bx(root, o.w + 0.06, 0.03, t + 0.06, cx0, sill, cz0, MAT.stone, rotY);
    }
    if (top < H - 0.01) {                                // 상부 인방
      bx(root, o.w, H - top, t, cx0, top, cz0, MAT.wall, rotY);
    }

    if (o.type === 'win' || o.type === 'slider') {
      const hh = top - sill;
      // 창틀
      const fw = 0.055;
      bx(root, o.w, fw, t * 0.55, cx0, sill, cz0, MAT.frame, rotY);
      bx(root, o.w, fw, t * 0.55, cx0, top - fw, cz0, MAT.frame, rotY);
      for (const sd of [-1, 1]) {
        bx(root, fw, hh, t * 0.55, cx0 + ux * sd * (o.w / 2 - fw / 2), sill, cz0 + uz * sd * (o.w / 2 - fw / 2), MAT.frame, rotY);
      }
      // 유리
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), MAT.glass);
      gl.scale.set(o.w - fw * 2, hh - fw * 2, 1);
      gl.position.set(cx0, sill + hh / 2, cz0);
      gl.rotation.y = rotY;                 // 벽면과 같은 방향(벽 두께 안에 놓임)
      gl.castShadow = false; gl.receiveShadow = false;
      root.add(gl);
      // 중간 창대(큰 창)
      if (o.type === 'slider' && o.w > 2) {
        for (let k = 1; k < 3; k++) {
          bx(root, 0.05, hh, 0.07, cx0 + ux * (-o.w / 2 + (o.w / 3) * k), sill, cz0 + uz * (-o.w / 2 + (o.w / 3) * k), MAT.frame, rotY);
        }
      }
    }

    // 유리는 통행 불가 (발코니 슬라이딩은 예외)
    if ((o.type === 'win' || o.type === 'slider') && !o.pass) {
      colliders.push({ x1: ax + ux * o.at, z1: az + uz * o.at, x2: ax + ux * (o.at + o.w), z2: az + uz * (o.at + o.w), t });
    }

    if (o.type === 'door') {
      // 도어 프레임
      const fw = 0.06;
      for (const sd of [-1, 1]) bx(root, fw, top, t + 0.03, ax + ux * (o.at + (sd < 0 ? fw / 2 : o.w - fw / 2)), 0, az + uz * (o.at + (sd < 0 ? fw / 2 : o.w - fw / 2)), MAT.base, rotY);
      bx(root, o.w, fw, t + 0.03, cx0, top - fw, cz0, MAT.base, rotY);
      // 문짝
      if (!o.closed) {
        const hinge = grp(root, ax + ux * o.at, az + uz * o.at, rotY + (o.swing || 1) * 0.42 * Math.PI);
        bx(hinge, o.w - 0.05, top - 0.04, 0.045, (o.w - 0.05) / 2, 0, 0, MAT.door);
        // 손잡이
        cy(hinge, 0.018, 0.12, o.w - 0.14, 0.95, 0.045, MAT.metal, 12).rotation.x = Math.PI / 2;
        cy(hinge, 0.018, 0.12, o.w - 0.14, 0.95, -0.045, MAT.metal, 12).rotation.x = Math.PI / 2;
      } else {
        // 닫힌 문(현관)
        bx(root, o.w - 0.05, top - 0.04, 0.06, cx0, 0, cz0, MAT.door, rotY);
        cy(root, 0.02, 0.14, ax + ux * (o.at + o.w - 0.16), 1.02, az + uz * (o.at + o.w - 0.16), MAT.metal, 12).rotation.z = Math.PI / 2;
      }
    }

    if (o.type === 'open') {
      // 개구부 마감(모서리)
      for (const sd of [-1, 1]) bx(root, 0.05, top, t + 0.02, ax + ux * (o.at + (sd < 0 ? 0.025 : o.w - 0.025)), 0, az + uz * (o.at + (sd < 0 ? 0.025 : o.w - 0.025)), MAT.base, rotY);
    }
  }
}

/* ══════════════ 가구 ══════════════ */
function rug(p, x, z, w, d, m, rot = 0, y = 0.008) {
  const r = bx(p, w, 0.016, d, x, y, z, m, rot);
  r.castShadow = false;
  return r;
}

function bed(p, x, z, w, l, rot = 0, len = 2.05) {
  const g = grp(p, x, z, rot);
  bx(g, w + 0.09, 0.24, len, 0, 0.03, len / 2, MAT.woodPale);        // 프레임
  bx(g, w, 0.20, len - 0.10, 0, 0.26, len / 2, MAT.white);           // 매트리스
  bx(g, w + 0.02, 0.12, len - 0.62, 0, 0.44, len / 2 + 0.06, MAT.duvet); // 이불
  bx(g, w + 0.02, 0.05, 0.30, 0, 0.44, len - 0.32, MAT.bedding);     // 이불 끝단
  bx(g, w + 0.10, 0.62, 0.10, 0, 0.20, 0.01, MAT.woodPale);          // 헤드보드
  bx(g, w * 0.44, 0.13, 0.32, -w * 0.24, 0.46, 0.34, MAT.pillow);     // 베개
  bx(g, w * 0.44, 0.13, 0.32, w * 0.24, 0.46, 0.34, MAT.pillow);
  return { g, len };
}

function nightstand(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.44, 0.42, 0.40, 0, 0, 0, MAT.woodPale);
  bx(g, 0.40, 0.02, 0.36, 0, 0.42, 0, MAT.wood);
  bx(g, 0.01, 0.10, 0.02, 0, 0.26, 0.20, MAT.metal);
  // 스탠드
  cy(g, 0.06, 0.03, 0, 0.44, -0.02, MAT.metal);
  cy(g, 0.012, 0.24, 0, 0.47, -0.02, MAT.metal, 10);
  cy(g, 0.10, 0.14, 0, 0.70, -0.02, MAT.bedding, 16, 0.055);
  cy(g, 0.055, 0.02, 0, 0.69, -0.02, MAT.lamp, 16);
  return g;
}

function wardrobe(p, x, z, w, h, d, rot = 0, m = MAT.cab) {
  const g = grp(p, x, z, rot);
  bx(g, w, h, d, 0, 0, 0, m);
  bx(g, w, 0.02, d, 0, h, 0, MAT.white);
  const n = Math.max(2, Math.round(w / 0.55));
  for (let i = 1; i < n; i++) {
    bx(g, 0.012, h - 0.06, 0.012, -w / 2 + (w / n) * i, 0.03, d / 2 + 0.002, MAT.cabDark);
  }
  for (let i = 0; i < n; i++) {
    bx(g, 0.015, 0.20, 0.015, -w / 2 + (w / n) * (i + 0.5) + w / (n * 2) * 0.55, h * 0.52, d / 2 + 0.012, MAT.metal);
  }
  return g;
}

function sofa(p, x, z, len = 2.0, rot = 0) {
  const g = grp(p, x, z, rot);
  const d = 0.92;
  bx(g, len, 0.16, d, 0, 0.16, 0, MAT.sofa);                 // 시트 베이스
  bx(g, len, 0.30, d - 0.16, 0, 0.02, 0.02, MAT.sofaDark);   // 하부
  bx(g, len, 0.46, 0.20, 0, 0.32, -d / 2 + 0.10, MAT.sofa);  // 등받이
  bx(g, 0.18, 0.42, d, -len / 2 + 0.09, 0.30, 0, MAT.sofa);  // 팔걸이
  bx(g, 0.18, 0.42, d, len / 2 - 0.09, 0.30, 0, MAT.sofa);
  // 쿠션
  const n = Math.max(2, Math.round(len / 0.68));
  for (let i = 0; i < n; i++) {
    const cw = (len - 0.40) / n;
    bx(g, cw - 0.04, 0.13, d - 0.34, -len / 2 + 0.20 + cw * (i + 0.5), 0.32, 0.06, MAT.bedding);
    bx(g, cw - 0.16, 0.30, 0.12, -len / 2 + 0.20 + cw * (i + 0.5), 0.44, -0.20, MAT.pillow, 0.04);
  }
  // 다리
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.025, 0.08, sx * (len / 2 - 0.10), 0, sz * (d / 2 - 0.10), MAT.woodDark, 8);
  }
  return g;
}

function tableRound(p, x, z, r = 0.42, h = 0.40, m = MAT.wood) {
  const g = grp(p, x, z);
  cy(g, r, 0.045, 0, h, 0, m, 32);
  cy(g, 0.05, h - 0.04, 0, 0.02, 0, MAT.woodDark, 14);
  cy(g, r * 0.55, 0.02, 0, 0, 0, MAT.woodDark, 24);
  return g;
}

function chair(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.44, 0.05, 0.44, 0, 0.42, 0, MAT.woodPale);
  bx(g, 0.42, 0.42, 0.06, 0, 0.47, -0.19, MAT.woodPale);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    cy(g, 0.02, 0.42, sx * 0.18, 0, sz * 0.18, MAT.woodDark, 8);
  }
  return g;
}

function diningSet(p, x, z, w, d, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, w, 0.05, d, 0, 0.70, 0, MAT.wood);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    bx(g, 0.05, 0.70, 0.05, sx * (w / 2 - 0.10), 0, sz * (d / 2 - 0.10), MAT.woodDark);
  }
  chair(g, -w * 0.22, d / 2 + 0.18, Math.PI);
  chair(g, w * 0.22, d / 2 + 0.18, Math.PI);
  chair(g, -w * 0.22, -d / 2 - 0.18, 0);
  chair(g, w * 0.22, -d / 2 - 0.18, 0);
  // 테이블 소품
  cy(g, 0.10, 0.05, 0, 0.75, 0, MAT.stone, 20);
  cy(g, 0.16, 0.02, 0, 0.75, 0, MAT.woodPale, 20);
  return g;
}

function plant(p, x, z, s = 1) {
  const g = grp(p, x, z);
  cy(g, 0.16 * s, 0.30 * s, 0, 0, 0, MAT.pot, 20, 0.19 * s);
  cy(g, 0.03 * s, 0.42 * s, 0, 0.28 * s, 0, MAT.woodDark, 8);
  const leaves = [[0, 0.62, 0, 0.26], [0.12, 0.78, 0.08, 0.22], [-0.10, 0.72, -0.06, 0.20], [0.05, 0.92, -0.10, 0.18]];
  for (const [lx, ly, lz, r] of leaves) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(1, 12, 10), Math.random() > 0.5 ? MAT.plant : MAT.plantB);
    m.scale.set(r * s, r * 0.85 * s, r * s);
    m.position.set(lx * s, ly * s, lz * s);
    m.castShadow = true;
    g.add(m);
  }
  return g;
}

function art(p, x, y, z, w, h, m, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, w + 0.06, h + 0.06, 0.03, 0, 0, 0, MAT.white);
  bx(g, w, h, 0.034, 0, 0.03, 0, m);
  bx(g, w * 0.44, h * 0.58, 0.037, -w * 0.22, 0.03 + h * 0.30, 0.004, MAT.artC);
  bx(g, w * 0.24, h * 0.17, 0.040, w * 0.25, 0.03 + h * 0.22, 0.008, MAT.artA);
  bx(g, w * 0.66, 0.012, 0.041, 0, 0.03 + h * 0.12, 0.004, MAT.woodDark);
  g.position.y = y;
  return g;
}

function tv(p, x, z, w, h, rot = 0, y = 1.05) {
  const g = grp(p, x, z, rot);
  bx(g, w, h, 0.05, 0, 0, 0, MAT.black);
  bx(g, w - 0.06, h - 0.06, 0.052, 0, 0.03, 0.004, MAT.dark);
  g.position.y = y;
  return g;
}

function pendant(p, x, z, drop = 1.15, r = 0.16, m = MAT.dark) {
  const g = grp(p, x, z);
  cy(g, 0.008, drop, 0, H - drop, 0, MAT.dark, 6);
  cy(g, r, 0.16, 0, H - drop - 0.16, 0, m, 22, r * 0.45);
  cy(g, r * 0.55, 0.02, 0, H - drop - 0.16, 0, MAT.lamp, 18);
  return g;
}

function ceilingLight(p, x, z) {
  const g = grp(p, x, z);
  cy(g, 0.22, 0.05, 0, H - 0.05, 0, MAT.white, 24);
  cy(g, 0.19, 0.012, 0, H - 0.062, 0, MAT.lampWarm, 24);
  return g;
}

function mirror(p, x, y, z, w, h, rot = 0) {
  const g = grp(p, x, z, rot);
  const m = new THREE.MeshStandardMaterial({ color: 0xdfe9ec, roughness: 0.04, metalness: 0.55, envMapIntensity: 1.6 });
  bx(g, w + 0.04, h + 0.04, 0.025, 0, 0, 0, MAT.white);
  bx(g, w, h, 0.03, 0, 0.02, 0.004, m);
  g.position.y = y;
  return g;
}

/* ══════════ 주방: 하나로 이어진 ㄷ자 카운터 ══════════
   북측(쿡탑·후드) → 동측(싱크·창) → 남측 팬트리(식당 쪽) 세 변이
   끊김 없이 이어지는 ㄷ자 조리대입니다. */
const K = {
  x0: 6.64, x1: 8.11, xe: 8.69,      // 북측 카운터 시작 / 동측 카운터 앞면 / 동벽 안쪽 면
  zn: 1.96, z1: 2.54, z2: 3.44, z3: 4.00,   // 북벽 / 북측 앞면 / 팬트리 앞면 / 팬트리 뒤끝
  xp: 7.10,                           // 팬트리(남측) 서단
  top: 0.90, tt: 0.045, ch: 0.80,
};

/* 하부장 몸통 + 도어 분할 */
function kBase(p, x0, z0, x1, z1, face) {
  bx(p, x1 - x0 - 0.04, 0.10, z1 - z0 - 0.04, (x0 + x1) / 2, 0, (z0 + z1) / 2, MAT.dark); // 걸레받이
  bx(p, x1 - x0, K.ch, z1 - z0, (x0 + x1) / 2, 0.10, (z0 + z1) / 2, MAT.cab);              // 몸통
  const horiz = face === 'S' || face === 'N';
  const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
  const n = Math.max(1, Math.round((a1 - a0) / 0.58));
  const step = (a1 - a0) / n;
  for (let i = 1; i < n; i++) {           // 도어 이음선
    const t = a0 + step * i;
    if (face === 'S') bx(p, 0.014, K.ch - 0.10, 0.012, t, 0.11, z1, MAT.cabDark);
    else if (face === 'N') bx(p, 0.014, K.ch - 0.10, 0.012, t, 0.11, z0, MAT.cabDark);
    else bx(p, 0.012, K.ch - 0.10, 0.014, x0, 0.11, t, MAT.cabDark);
  }
  for (let i = 0; i < n; i++) {           // 손잡이
    const t = a0 + step * (i + 0.5);
    const hl = Math.min(0.30, step * 0.52);
    if (face === 'S') bx(p, hl, 0.016, 0.022, t, 0.74, z1 + 0.010, MAT.metal);
    else if (face === 'N') bx(p, hl, 0.016, 0.022, t, 0.74, z0 - 0.010, MAT.metal);
    else bx(p, 0.022, 0.016, hl, x0 - 0.010, 0.74, t, MAT.metal);
  }
}

function kitchenCounter(p) {
  /* 하부장 3변 — 모서리에서 서로 만나 하나로 보이도록 */
  kBase(p, K.x0 + 0.02, K.zn + 0.02, K.x1, K.z1 - 0.04, 'S');   // 북
  kBase(p, K.x1 + 0.02, K.zn + 0.02, K.xe, K.z3 - 0.02, 'W');   // 동
  kBase(p, K.xp + 0.02, K.z2 + 0.02, K.x1, K.z3 - 0.04, 'N');   // 남(팬트리)

  /* 상판 — 세 변이 겹침 없이 이어지는 ㄷ자 */
  rect(p, K.x0, K.zn, K.x1, K.z1, K.top, K.tt, MAT.counter);
  rect(p, K.x1, K.zn, K.xe, K.z3, K.top, K.tt, MAT.counter);
  rect(p, K.xp - 0.02, K.z2, K.x1, K.z3, K.top, K.tt, MAT.counter);

  /* 벽면 백스플래시 (창 자리는 비움) */
  bx(p, K.x1 - K.x0, 0.50, 0.022, (K.x0 + K.x1) / 2, K.top + K.tt, K.zn + 0.011, MAT.stone);
  bx(p, K.x1 - K.x0 + 0.04, 0.03, 0.026, (K.x0 + K.x1) / 2, K.top + K.tt + 0.50, K.zn + 0.013, MAT.metal);
  for (const [z0, z1] of [[K.zn, 2.15], [3.35, K.z3]]) {
    bx(p, 0.022, 0.50, z1 - z0, K.xe - 0.013, K.top + K.tt, (z0 + z1) / 2, MAT.stone);
    bx(p, 0.026, 0.03, z1 - z0, K.xe - 0.013, K.top + K.tt + 0.50, (z0 + z1) / 2, MAT.metal);
  }
  bx(p, 0.022, 0.10, 1.20, K.xe - 0.013, K.top + K.tt, 2.75, MAT.stone);   // 창 아래 낮은 물막이

  /* 상부장 (북측 벽면) */
  const upY = 1.56, upH = 0.64, upD = 0.34;
  for (const [a, b] of [[K.x0, 7.02], [7.78, K.x1]]) {
    rect(p, a, K.zn, b, K.zn + upD, upY, upH, MAT.cab);
    bx(p, b - a, 0.05, 0.02, (a + b) / 2, upY - 0.05, K.zn + upD - 0.01, MAT.lampWarm);  // 하부 조명
    const m = Math.max(1, Math.round((b - a) / 0.45));
    for (let i = 1; i < m; i++) bx(p, 0.012, upH - 0.05, 0.012, a + (b - a) / m * i, upY, K.zn + upD, MAT.cabDark);
    bx(p, b - a, 0.028, upD + 0.02, (a + b) / 2, upY + upH, K.zn + upD / 2, MAT.white);
  }

  /* 쿡탑 + 후드 */
  const cookX = 7.40, cookZ = 2.24;
  bx(p, 0.70, 0.014, 0.50, cookX, K.top + K.tt, cookZ, MAT.black);
  for (const [dx, dz, r] of [[-0.16, -0.10, 0.095], [0.16, -0.10, 0.075], [-0.16, 0.10, 0.075], [0.16, 0.10, 0.095]]) {
    cy(p, r, 0.004, cookX + dx, K.top + K.tt + 0.014, cookZ + dz, MAT.metal, 22);
  }
  bx(p, 0.06, 0.012, 0.06, cookX, K.top + K.tt + 0.014, cookZ + 0.20, MAT.metal);      // 조작부
  bx(p, 0.86, 0.10, 0.52, cookX, 1.44, K.zn + 0.27, MAT.stone);                        // 후드 캐노피
  bx(p, 0.74, 0.06, 0.44, cookX, 1.38, K.zn + 0.26, MAT.metal);
  bx(p, 0.44, 2.55 - 1.54, 0.26, cookX, 1.54, K.zn + 0.15, MAT.stone);                 // 덕트

  /* 싱크 (동측, 창 아래) */
  const skZ = 2.86, skX = (K.x1 + K.xe) / 2;
  const skY = K.top + K.tt;
  bx(p, 0.46, 0.012, 0.68, skX, skY, skZ, MAT.metal);              // 상판 테두리
  bx(p, 0.40, 0.016, 0.62, skX, skY + 0.010, skZ, MAT.chrome);     // 림
  bx(p, 0.34, 0.020, 0.56, skX, skY + 0.014, skZ, MAT.dark);       // 볼
  bx(p, 0.30, 0.008, 0.50, skX, skY + 0.030, skZ, MAT.metal);
  cy(p, 0.030, 0.010, skX, skY + 0.030, skZ, MAT.chrome, 18);      // 배수구
  cy(p, 0.019, 0.34, K.xe - 0.10, skY, skZ, MAT.chrome, 12);       // 수전
  bx(p, 0.20, 0.022, 0.024, K.xe - 0.19, skY + 0.33, skZ, MAT.chrome);
  bx(p, 0.024, 0.10, 0.024, K.xe - 0.28, skY + 0.24, skZ, MAT.chrome);

  /* 식기세척기 자리 손잡이 라인 (동측 남단) */
  bx(p, 0.02, 0.016, 0.44, K.x1 - 0.012, 0.74, 3.66, MAT.metal);

  /* 팬트리(남측) 뒷면 마감 패널 — 식당 쪽에서 보이는 면 */
  bx(p, K.x1 - K.xp, 0.90, 0.024, (K.xp + K.x1) / 2, 0, K.z3 - 0.012, MAT.cabDark);
  for (let i = 1; i < 3; i++) {
    bx(p, 0.010, 0.74, 0.014, K.xp + (K.x1 - K.xp) * i / 3, 0.10, K.z3 - 0.020, MAT.cab);
  }
}

/* 냉장고장·키큰장 — 서측 벽면에 붙박이 수납 */
function tallCabinets(p) {
  const X0 = 5.86, X1 = 6.44, Z0 = 3.50, Z1 = 5.44, HH = 2.30;
  const fz0 = 4.26, fz1 = 4.94;                    // 냉장고 자리
  /* 좌우 키큰장 몸통 */
  for (const [z0, z1] of [[Z0, fz0], [fz1, Z1]]) {
    bx(p, X1 - X0 - 0.02, 0.10, z1 - z0 - 0.02, (X0 + X1) / 2, 0, (z0 + z1) / 2, MAT.dark);
    bx(p, X1 - X0, HH, z1 - z0, (X0 + X1) / 2, 0.10, (z0 + z1) / 2, MAT.cab);
    bx(p, X1 - X0 + 0.02, 0.03, z1 - z0 + 0.02, (X0 + X1) / 2, HH + 0.10, (z0 + z1) / 2, MAT.cabDark);
    const n = Math.max(1, Math.round((z1 - z0) / 0.44));
    for (let i = 1; i < n; i++) bx(p, 0.012, HH - 0.16, 0.012, X1 + 0.004, 0.14, z0 + (z1 - z0) / n * i, MAT.cabDark);
    for (let i = 0; i < n; i++) {
      bx(p, 0.020, 0.44, 0.016, X1 + 0.012, 1.10, z0 + (z1 - z0) / n * (i + 0.5), MAT.metal);
    }
  }
  /* 냉장고 */
  bx(p, X1 - X0 - 0.04, 1.86, fz1 - fz0 - 0.04, (X0 + X1) / 2, 0.08, (fz0 + fz1) / 2, MAT.white);
  bx(p, X1 - X0 - 0.04, 0.08, fz1 - fz0 - 0.04, (X0 + X1) / 2, 0, (fz0 + fz1) / 2, MAT.dark);
  bx(p, 0.006, 0.012, fz1 - fz0 - 0.06, X1 - 0.031, 1.20, (fz0 + fz1) / 2, MAT.cabDark);   // 도어 이음
  bx(p, 0.022, 0.46, 0.020, X1 - 0.038, 1.34, fz1 - 0.10, MAT.metal);
  bx(p, 0.022, 0.34, 0.020, X1 - 0.038, 0.42, fz1 - 0.10, MAT.metal);
  /* 냉장고 위 수납장 */
  bx(p, X1 - X0 - 0.04, HH - 1.94 + 0.10, fz1 - fz0 - 0.04, (X0 + X1) / 2, 1.94, (fz0 + fz1) / 2, MAT.cab);
  bx(p, 0.020, 0.16, 0.016, X1 - 0.02, 2.14, (fz0 + fz1) / 2, MAT.metal);
}

/* 주방 카운터 한 줄 */
function counterRun(p, x, z, len, rot = 0, opts = {}) {
  const g = grp(p, x, z, rot);
  const d = opts.depth || 0.62, h = 0.90;
  bx(g, len, h - 0.10, d - 0.02, 0, 0.10, 0, MAT.cab);           // 하부장
  bx(g, len, 0.10, d - 0.20, 0, 0, 0, MAT.dark);                 // 걸레받이
  bx(g, len + 0.02, 0.04, d, 0, h, 0, MAT.counter);              // 상판
  // 도어 분할
  const n = Math.max(1, Math.round(len / 0.6));
  for (let i = 1; i < n; i++) {
    bx(g, 0.012, h - 0.14, 0.012, -len / 2 + (len / n) * i, 0.11, d / 2, MAT.cabDark);
  }
  for (let i = 0; i < n; i++) {
    bx(g, Math.min(0.36, len / n - 0.12), 0.016, 0.018, -len / 2 + (len / n) * (i + 0.5), h - 0.14, d / 2 + 0.006, MAT.metal);
  }
  if (opts.sink) {
    bx(g, 0.52, 0.03, 0.38, opts.sink, h + 0.03, 0, MAT.metal);
    bx(g, 0.46, 0.02, 0.32, opts.sink, h + 0.055, 0, MAT.chrome);
    cy(g, 0.018, 0.30, opts.sink, h + 0.04, -0.16, MAT.chrome, 10);
    bx(g, 0.02, 0.02, 0.16, opts.sink, h + 0.32, -0.10, MAT.chrome);
  }
  if (opts.upper) {
    bx(g, len, 0.72, 0.34, 0, 1.50, -d / 2 + 0.17, MAT.cab);
    for (let i = 1; i < n; i++) bx(g, 0.012, 0.66, 0.012, -len / 2 + (len / n) * i, 1.52, -d / 2 + 0.345, MAT.cabDark);
    bx(g, len, 0.02, 0.30, 0, 1.46, -d / 2 + 0.17, MAT.lampWarm);
  }
  return g;
}

function vanity(p, x, z, w, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, w, 0.72, 0.50, 0, 0.10, 0, MAT.cab);
  bx(g, w, 0.10, 0.44, 0, 0, 0, MAT.dark);
  bx(g, w + 0.02, 0.04, 0.54, 0, 0.82, 0, MAT.counter);
  // 세면기
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.15, 0.14, 24, 1, true), MAT.white);
  basin.position.set(0, 0.90, 0.02); basin.scale.set(1, 1, 0.72);
  g.add(basin);
  cy(g, 0.016, 0.26, 0, 0.86, -0.18, MAT.chrome, 10);
  bx(g, 0.02, 0.02, 0.12, 0, 1.10, -0.12, MAT.chrome);
  return g;
}

function toilet(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.36, 0.40, 0.18, 0, 0.10, -0.20, MAT.white);       // 탱크
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.15, 0.40, 22), MAT.white);
  bowl.position.set(0, 0.20, 0.06); bowl.scale.set(1, 1, 1.28);
  bowl.castShadow = true;
  g.add(bowl);
  bx(g, 0.40, 0.05, 0.52, 0, 0.40, 0.06, MAT.white);
  cy(g, 0.02, 0.10, 0.13, 0.50, -0.20, MAT.metal, 10);
  return g;
}

/* 붙박이 욕조 */
function bathtub(p, x0, z0, x1, z1) {
  const w = x1 - x0, d = z1 - z0, h = 0.54, t = 0.07;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  bx(p, w, 0.14, d, cx, 0, cz, MAT.white);                       // 바닥
  bx(p, w, h - 0.14, t, cx, 0.14, z0 + t / 2, MAT.white);       // 앞·뒤 벽
  bx(p, w, h - 0.14, t, cx, 0.14, z1 - t / 2, MAT.white);
  bx(p, t, h - 0.14, d - 2 * t, x0 + t / 2, 0.14, cz, MAT.white);
  bx(p, t, h - 0.14, d - 2 * t, x1 - t / 2, 0.14, cz, MAT.white);
  // 상단 대리석 테두리
  bx(p, w + 0.02, 0.045, 0.10, cx, h - 0.045, z0 + 0.05, MAT.stone);
  bx(p, w + 0.02, 0.045, 0.10, cx, h - 0.045, z1 - 0.05, MAT.stone);
  bx(p, 0.10, 0.045, d - 0.20, x0 + 0.05, h - 0.045, cz, MAT.stone);
  bx(p, 0.10, 0.045, d - 0.20, x1 - 0.05, h - 0.045, cz, MAT.stone);
  // 배수구
  cy(p, 0.035, 0.014, cx + 0.16, 0.14, cz, MAT.metal, 16);
  // 수전·샤워기
  cy(p, 0.016, 0.30, x1 - 0.15, h, cz, MAT.chrome, 10);
  bx(p, 0.16, 0.022, 0.024, x1 - 0.23, h + 0.28, cz, MAT.chrome);
  cy(p, 0.012, 0.55, x1 - 0.09, 1.55, cz - 0.30, MAT.chrome, 8);
  cy(p, 0.085, 0.03, x1 - 0.09, 2.10, cz - 0.30, MAT.chrome, 16);
}

function shower(p, x, z, w, d, rot = 0, glassSide = 'z') {
  const g = grp(p, x, z, rot);
  bx(g, w, 0.06, d, 0, 0, 0, MAT.stone);                     // 트레이
  bx(g, w - 0.06, 0.02, d - 0.06, 0, 0.06, 0, MAT.white);
  const gh = 2.0;
  if (glassSide === 'z') {
    // 남측 유리
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, gh), MAT.glassShower);
    gl.position.set(0, gh / 2 + 0.06, d / 2);
    gl.castShadow = false;
    g.add(gl);
    bx(g, w, 0.03, 0.03, 0, gh + 0.06, d / 2, MAT.chrome);
  } else {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(d, gh), MAT.glassShower);
    gl.position.set(w / 2, gh / 2 + 0.06, 0);
    gl.rotation.y = Math.PI / 2;
    gl.castShadow = false;
    g.add(gl);
  }
  // 샤워기
  cy(g, 0.015, 1.9, -w / 2 + 0.08, 0.06, -d / 2 + 0.08, MAT.chrome, 8);
  bx(g, 0.03, 0.03, 0.30, -w / 2 + 0.08, 1.92, -d / 2 + 0.20, MAT.chrome);
  cy(g, 0.09, 0.03, -w / 2 + 0.08, 1.86, -d / 2 + 0.34, MAT.chrome, 18);
  return g;
}

function washer(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.62, 0.85, 0.62, 0, 0, 0, MAT.white);
  bx(g, 0.60, 0.02, 0.60, 0, 0.85, 0, MAT.stone);
  const door = new THREE.Mesh(new THREE.CircleGeometry(0.19, 24), MAT.dark);
  door.position.set(0, 0.46, 0.315);
  g.add(door);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.20, 0.022, 8, 24), MAT.metal);
  ring.position.set(0, 0.46, 0.315);
  g.add(ring);
  bx(g, 0.50, 0.06, 0.02, 0, 0.74, 0.315, MAT.stone);
  return g;
}

function acUnit(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.86, 0.66, 0.34, 0, 0.06, 0, MAT.white);
  cy(g, 0.24, 0.02, -0.16, 0.06 + 0.34, 0.18, MAT.metal, 24);
  for (let i = 0; i < 5; i++) bx(g, 0.70, 0.012, 0.01, 0, 0.16 + i * 0.09, 0.18, MAT.stone);
  bx(g, 0.60, 0.02, 0.02, 0, 0.62, 0.18, MAT.stone);
  return g;
}

function shelfUnit(p, x, z, w, h, d, rot = 0) {
  const g = grp(p, x, z, rot);
  for (const sd of [-1, 1]) bx(g, 0.03, h, d, sd * (w / 2 - 0.015), 0, 0, MAT.cab);
  for (let i = 0; i <= 4; i++) bx(g, w, 0.03, d, 0, (h - 0.03) / 4 * i, 0, MAT.cab);
  bx(g, w, h, 0.02, 0, 0, -d / 2 + 0.01, MAT.cabDark);
  return g;
}

/* ══════════════ 공간별 가구 ══════════════ */
function furnish(root) {
  /* ══ 고정 설비·붙박이만 배치 (가구는 제외) ══ */

  /* ── 주방·식당 ── */
  kitchenCounter(root);                     // 하나로 이어진 ㄷ자 조리대
  tallCabinets(root);                       // 서측 벽면 냉장고장·키큰장

  /* ── 다용도실 ── */
  counterRun(root, 8.38, 1.00, 1.25, -Math.PI / 2, { depth: 0.55, sink: 0.34 });  // 보조 개수대(동측 창 아래)
  shelfUnit(root, 6.72, 0.22, 1.15, 1.70, 0.32, 0);                              // 수납 선반(북측)

  /* ── 현관 ── */
  bx(root, 0.60, 1.05, 0.34, 3.22, 0.06, 4.28, MAT.cab);               // 신발장
  bx(root, 0.62, 0.02, 0.36, 3.22, 1.11, 4.28, MAT.wood);
  mirror(root, 3.455, 1.10, 4.80, 0.42, 1.15, -Math.PI / 2);           // 전신 거울

  /* ── 팬트리 ── */
  shelfUnit(root, 0.32, 4.52, 0.72, 2.10, 0.34, Math.PI / 2);

  /* ── 드레스룸 (시스템 선반 + 화장대) ── */
  shelfUnit(root, 11.80, 4.30, 1.50, 2.15, 0.38, -Math.PI / 2);
  shelfUnit(root, 10.95, 3.85, 0.96, 2.15, 0.36, 0);
  cy(root, 0.015, 1.50, 10.72, 0.10, 4.35, MAT.chrome, 8).rotation.z = Math.PI / 2;
  bx(root, 0.46, 0.78, 0.72, 10.68, 0.06, 5.02, MAT.cab);              // 화장대
  bx(root, 0.50, 0.04, 0.76, 10.68, 0.84, 5.02, MAT.counter);
  bx(root, 0.34, 0.03, 0.34, 10.66, 0.88, 5.02, MAT.white);
  mirror(root, 10.44, 1.16, 5.02, 0.60, 0.74, Math.PI / 2);

  /* ── 욕실1 (욕조형) ── */
  bathtub(root, 3.63, 4.06, 4.93, 4.68);
  toilet(root, 5.10, 5.02, -Math.PI / 2);
  vanity(root, 3.86, 5.20, 0.46, Math.PI);
  mirror(root, 3.86, 1.24, 5.435, 0.42, 0.62, Math.PI);

  /* ── 욕실2 ── */
  shower(root, 9.95, 4.28, 0.66, 1.22, 0, 'z');
  toilet(root, 9.10, 4.02, 0);
  vanity(root, 9.95, 5.20, 0.64, Math.PI);
  mirror(root, 9.95, 1.24, 5.435, 0.60, 0.64, Math.PI);

  /* ── 실외기실 (설비) ── */
  acUnit(root, 11.56, 9.04, 0);

  /* ── 천장 조명 (고정 · 입체 평면도에서는 숨김) ── */
  const fx = new THREE.Group();
  fx.name = 'fixtures';
  root.add(fx);
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.rect;
    if ((x1 - x0) * (z1 - z0) < 1.0) continue;
    ceilingLight(fx, (x0 + x1) / 2, (z0 + z1) / 2);
  }
}

/* ══════════════ 라벨 스프라이트 ══════════════ */
function makeLabel(text, sub) {
  const c = document.createElement('canvas');
  const W = 512, Hh = 160;
  c.width = W; c.height = Hh;
  const g = c.getContext('2d');
  g.clearRect(0, 0, W, Hh);
  // 배경
  g.fillStyle = 'rgba(28,32,29,0.80)';
  const r = 34, x = 26, y = 30, w = W - 52, h = Hh - 60;
  g.beginPath();
  g.moveTo(x + r, y); g.lineTo(x + w - r, y); g.quadraticCurveTo(x + w, y, x + w, y + r);
  g.lineTo(x + w, y + h - r); g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  g.lineTo(x + r, y + h); g.quadraticCurveTo(x, y + h, x, y + h - r);
  g.lineTo(x, y + r); g.quadraticCurveTo(x, y, x + r, y);
  g.closePath(); g.fill();
  g.fillStyle = '#ffffff';
  g.font = '600 62px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, Hh / 2 - 2);
  if (sub) {
    g.fillStyle = 'rgba(255,255,255,0.62)';
    g.font = '400 28px "Pretendard", sans-serif';
    g.fillText(sub, W / 2, Hh / 2 + 34);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.05, 0.33, 1);
  sp.renderOrder = 999;
  return sp;
}

/* ══════════════ 외부 환경 ══════════════ */
function buildExterior(root) {
  const g = new THREE.Group();
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(120, 120),
    new THREE.MeshStandardMaterial({ color: 0xb6c1a4, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(6, -0.30, 5);
  ground.receiveShadow = true;
  g.add(ground);

  // 단지 조경(창 밖 수목)
  const spots = [
    [2.0, 15.0, 1.0], [5.0, 18.0, 1.3], [8.5, 14.5, 0.9], [11.0, 17.0, 1.2],
    [14.5, 12.0, 1.0], [16.0, 6.0, 1.1], [15.5, 1.0, 0.9], [13.0, -4.0, 1.0],
    [-2.0, 13.0, 1.1], [0.5, 20.0, 1.4], [18.0, 10.0, 1.3], [17.5, 15.0, 1.0],
  ];
  const trunk = new THREE.MeshStandardMaterial({ color: 0x6b5842, roughness: 1 });
  const leaf1 = new THREE.MeshStandardMaterial({ color: 0x64804f, roughness: 1 });
  const leaf2 = new THREE.MeshStandardMaterial({ color: 0x7b9560, roughness: 1 });
  for (const [x, z, s] of spots) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.12 * s, 0.16 * s, 2.2 * s, 8), trunk);
    t.position.set(x, -0.3 + 1.1 * s, z);
    g.add(t);
    for (let i = 0; i < 3; i++) {
      const r = (1.05 - i * 0.22) * s;
      const m = new THREE.Mesh(new THREE.SphereGeometry(r, 10, 8), i % 2 ? leaf2 : leaf1);
      m.position.set(x + (i - 1) * 0.35 * s, -0.3 + (2.4 + i * 0.55) * s, z + (i % 2 ? 0.2 : -0.2) * s);
      m.scale.y = 0.85;
      g.add(m);
    }
  }
  // 건물 슬래브
  bx(g, 12.6, 0.30, 10.2, 6.05, -0.30, 4.85, new THREE.MeshStandardMaterial({ color: 0xd9d4cb, roughness: 0.95 }));
  root.add(g);
  return g;
}

/* ══════════════ 조립 ══════════════ */
export function createUnit(clipPlane) {
  const root = new THREE.Group();
  const colliders = [];      // 벽 충돌 세그먼트
  const blockers = [];       // 가구 충돌 박스
  const roomFloors = [];
  const ceilings = [];
  const labels = new THREE.Group();

  /* 바닥 */
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.rect;
    const w = x1 - x0, d = z1 - z0;
    let mat;
    if (r.floor === 'tile') {
      const t = (r.id === 'balcony' || r.id === 'acroom' ? tileB : tileA).clone();
      t.needsUpdate = true;
      t.repeat.set(w, d);
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: t, roughness: 0.45, metalness: 0.02 });
    } else {
      const t = wood.clone();
      t.needsUpdate = true;
      t.repeat.set(w / 2, d / 2);
      mat = new THREE.MeshStandardMaterial({ color: 0xffffff, map: t, roughness: 0.62 });
    }
    const f = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x0 + w / 2, 0, z0 + d / 2);
    f.receiveShadow = true;
    f.userData.roomId = r.id;
    root.add(f);
    roomFloors.push(f);

    // 천장
    const c = bx(root, w, 0.06, d, x0 + w / 2, H, z0 + d / 2, MAT.ceil);
    c.castShadow = false;
    ceilings.push(c);

    // 라벨
    const sp = makeLabel(r.name, r.en);
    const [lx, lz] = r.label || [x0 + w / 2, z0 + d / 2];
    sp.position.set(lx, 1.62, lz);
    sp.userData.roomId = r.id;
    labels.add(sp);
  }
  labels.visible = false;
  root.add(labels);

  /* 벽 */
  for (const w of WALLS) addWall(root, w, colliders);

  /* 샤프트 (PD·PS 배관/설비 코어) — 바닥부터 천장까지 솔리드 */
  for (const s of SOLIDS) {
    const [x0, z0, x1, z1] = s.rect;
    bx(root, x1 - x0, H, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, MAT.shaft);
    bx(root, x1 - x0, 0.085, z1 - z0 + 0.02, (x0 + x1) / 2, 0, (z0 + z1) / 2, MAT.base);
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      colliders.push({ x1: a, z1: b, x2: c, z2: d, t: 0.02 });
    }
    blockers.push([x0, z0, x1, z1]);
  }

  /* 가구 */
  furnish(root);

  /* 가구 충돌체 — 실제로 그려지는 붙박이·설비만 */
  const furnitureBlocks = [
    [6.64, 1.96, 8.11, 2.54],    // 주방 북측 카운터(쿡탑·후드)
    [8.11, 1.96, 8.69, 4.00],    // 주방 동측 카운터(싱크)
    [7.08, 3.44, 8.11, 4.00],    // 주방 팬트리(남측)
    [5.86, 3.50, 6.44, 5.44],    // 냉장고장·키큰장
    [8.10, 0.37, 8.66, 1.63],    // 다용도실 보조 개수대
    [6.14, 0.06, 7.30, 0.38],    // 다용도실 선반
    [2.92, 4.11, 3.52, 4.45],    // 현관 신발장
    [0.15, 4.16, 0.49, 4.88],    // 팬트리 선반
    [11.61, 3.55, 11.99, 5.05],  // 드레스룸 동측 수납
    [10.47, 3.67, 11.43, 4.03],  // 드레스룸 북측 수납
    [10.45, 4.64, 10.91, 5.40],  // 드레스룸 화장대
    [3.63, 4.06, 4.93, 4.68],    // 욕실1 욕조
    [4.88, 4.62, 5.42, 5.24],    // 욕실1 양변기
    [3.61, 4.94, 4.10, 5.46],    // 욕실1 세면대
    [9.62, 3.67, 10.28, 4.89],   // 욕실2 샤워
    [8.90, 3.72, 9.30, 4.32],    // 욕실2 양변기
    [9.63, 4.96, 10.27, 5.42],   // 욕실2 세면대
    [11.13, 8.87, 11.99, 9.21],  // 실외기실
  ];
  for (const b of furnitureBlocks) blockers.push(b);

  /* 입체 평면도용 클리핑 */
  for (const k of CLIP_KEYS) {
    const m = MAT[k];
    if (m) { m.clippingPlanes = [clipPlane]; m.clipShadows = true; m.needsUpdate = true; }
  }

  const exterior = buildExterior(root);

  const fixtures = root.getObjectByName('fixtures');
  return { root, colliders, blockers, roomFloors, ceilings, labels, exterior, fixtures };
}
