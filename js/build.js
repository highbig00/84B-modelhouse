/* ──────────────────────────────────────────────────────────────
   84㎡B 모델하우스 — 3D 빌더  (v2 · 고해상도 PBR 마감)
   텍스처·재질·벽체·창호·문·붙박이 가구를 절차적으로 생성합니다.
   모든 텍스처 UV 는 '미터' 기준이라 재질이 벽마다 늘어나지 않습니다.
   ────────────────────────────────────────────────────────────── */
import * as THREE from 'three';
import { ROOMS, WALLS, SOLIDS, H, EXT_T, INT_T } from './data.js';

/* ══════════════ 난수 (매번 같은 결과) ══════════════ */
let _seed = 0x2f6e2b1;
function rnd() { _seed = (_seed * 1664525 + 1013904223) >>> 0; return _seed / 4294967296; }
function rr(a, b) { return a + (b - a) * rnd(); }

/* ══════════════ 캔버스 텍스처 ══════════════ */
function cv(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return c;
}
/** metersW/H = 이 텍스처가 덮는 실제 크기(m) */
function tex(canvas, metersW, metersH, srgb = true) {
  const t = new THREE.CanvasTexture(canvas);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  t.repeat.set(1 / metersW, 1 / metersH);
  return t;
}

/* ── 강마루(원목) 2.4m × 2.4m ─────────────────────────────── */
function woodTextures() {
  const S = 2048, N = 12, pw = S / N;       // 판재 폭 0.2m
  const c = cv(S, S), g = c.getContext('2d');
  const bc = cv(1024, 1024), bg = bc.getContext('2d');
  const rc = cv(512, 512), rg = rc.getContext('2d');

  g.fillStyle = '#cdb193'; g.fillRect(0, 0, S, S);
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, 1024, 1024);
  rg.fillStyle = '#9a9a9a'; rg.fillRect(0, 0, 512, 512);

  for (let i = 0; i < N; i++) {
    const x0 = i * pw;
    const base = 68 + rr(-3.5, 4.5);            // L
    const hue = 33 + rr(-3, 3);
    const sat = 17 + rr(-3, 5);
    const grad = g.createLinearGradient(x0, 0, x0 + pw, 0);
    grad.addColorStop(0, `hsl(${hue},${sat}%,${base - 3}%)`);
    grad.addColorStop(0.35, `hsl(${hue},${sat}%,${base + 3}%)`);
    grad.addColorStop(0.72, `hsl(${hue},${sat}%,${base}%)`);
    grad.addColorStop(1, `hsl(${hue},${sat}%,${base - 4}%)`);
    g.fillStyle = grad;
    g.fillRect(x0, 0, pw, S);

    // 판재별 마구리 이음 (1.2m 간격 엇갈림)
    const joint = (i % 2 === 0) ? S * 0.32 : S * 0.78;
    g.fillStyle = 'rgba(104,74,44,0.30)';
    g.fillRect(x0, joint, pw, 3);

    // 나뭇결
    const lines = 42;
    for (let k = 0; k < lines; k++) {
      const gx = x0 + rr(3, pw - 3);
      const amp = rr(1.5, 5.5), freq = rr(0.004, 0.012), ph = rr(0, 6.28);
      const dark = rnd() > 0.55;
      g.beginPath();
      g.strokeStyle = dark
        ? `rgba(112,78,46,${rr(0.05, 0.13)})`
        : `rgba(228,197,158,${rr(0.05, 0.14)})`;
      g.lineWidth = rr(0.7, 2.1);
      g.moveTo(gx, -10);
      for (let y = 0; y <= S + 20; y += 24) {
        g.lineTo(gx + Math.sin(y * freq + ph) * amp, y);
      }
      g.stroke();
    }
    // 옹이
    if (i % 3 === 0) {
      const kx = x0 + rr(pw * 0.25, pw * 0.75), ky = rr(120, S - 120);
      const kr = rr(7, 15);
      const rgd = g.createRadialGradient(kx, ky, 1, kx, ky, kr * 2.6);
      rgd.addColorStop(0, 'rgba(96,62,34,0.55)');
      rgd.addColorStop(0.45, 'rgba(132,92,56,0.25)');
      rgd.addColorStop(1, 'rgba(150,110,70,0)');
      g.fillStyle = rgd;
      g.beginPath(); g.ellipse(kx, ky, kr * 2.6, kr * 1.5, 0, 0, 6.283); g.fill();
    }
    // 판재 이음새 (bevel)
    g.fillStyle = 'rgba(92,64,38,0.34)';
    g.fillRect(x0, 0, 2.4, S);
    g.fillStyle = 'rgba(255,236,210,0.16)';
    g.fillRect(x0 + 2.4, 0, 1.6, S);

    // bump / roughness (1/2 해상도)
    const bx0 = x0 / 2;
    bg.fillStyle = '#6a6a6a'; bg.fillRect(bx0, 0, pw / 2, 1024);
    bg.fillStyle = '#3c3c3c'; bg.fillRect(bx0, 0, 2, 1024);
    rg.fillStyle = `rgb(${rr(168, 214) | 0},${rr(168, 214) | 0},${rr(168, 214) | 0})`;
    rg.fillRect(x0 / 4, 0, pw / 4, 512);
  }
  // 미세 결 (전체)
  for (let k = 0; k < 2400; k++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,240,215' : '120,86,52'},${rr(0.02, 0.06)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(1, 5), rr(1, 2.5));
  }
  return {
    map: tex(c, 2.4, 2.4),
    bump: tex(bc, 2.4, 2.4, false),
    rough: tex(rc, 2.4, 2.4, false),
  };
}

/* ── 포세린 아트월 타일 (1.2m 패널) 2.4×2.4 ──────────────── */
function artWallTex() {
  const S = 1024, c = cv(S, S), g = c.getContext('2d');
  g.fillStyle = '#dcd5c7'; g.fillRect(0, 0, S, S);
  // 큰 얼룩 (라임스톤)
  for (let i = 0; i < 16; i++) {
    const x = rr(0, S), y = rr(0, S), r = rr(150, 420);
    const rgd = g.createRadialGradient(x, y, 4, x, y, r);
    rgd.addColorStop(0, rnd() > 0.5 ? 'rgba(255,250,238,0.20)' : 'rgba(186,177,160,0.16)');
    rgd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rgd; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  // 대리석풍 구름
  for (let i = 0; i < 26; i++) {
    const x = rr(0, S), y = rr(0, S), r = rr(60, 240);
    const rgd = g.createRadialGradient(x, y, 2, x, y, r);
    const dark = rnd() > 0.5;
    rgd.addColorStop(0, dark ? 'rgba(198,192,181,0.16)' : 'rgba(255,255,255,0.30)');
    rgd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rgd;
    g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  // 가는 석재 결
  for (let i = 0; i < 130; i++) {
    g.beginPath();
    g.strokeStyle = `rgba(176,170,158,${rr(0.03, 0.10)})`;
    g.lineWidth = rr(0.5, 1.3);
    const y = rr(0, S);
    g.moveTo(0, y);
    for (let x = 0; x <= S; x += 40) g.lineTo(x, y + Math.sin(x * 0.004 + i) * 6 + rr(-2, 2));
    g.stroke();
  }
  for (let i = 0; i < 2500; i++) {
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '180,174,162'},0.05)`;
    g.fillRect(rr(0, S), rr(0, S), rr(1, 3), rr(1, 2));
  }
  // 줄눈 (1.2m = 512px) — 살짝 그림자
  const grout = (x, y, w, h) => {
    g.fillStyle = 'rgba(126,119,105,0.80)';
    g.fillRect(x, y, w, h);
    g.fillStyle = 'rgba(255,255,255,0.35)';
    g.fillRect(x + w, y, 1.5, h);
  };
  grout(0, 0, S, 3.2);
  grout(0, 512, S, 3.2);
  grout(0, 0, 3.2, S);
  grout(512, 0, 3.2, S);
  return tex(c, 2.4, 2.4);
}

/* ── 벽지 (패브릭) 2m ─────────────────────────────────────── */
function wallTextures() {
  const S = 1024, c = cv(S, S), g = c.getContext('2d');
  g.fillStyle = '#f4f2ea'; g.fillRect(0, 0, S, S);
  // 미세 세로 결
  for (let i = 0; i < 3000; i++) {
    const x = rr(0, S), y = rr(0, S);
    g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '214,205,192'},${rr(0.02, 0.07)})`;
    g.fillRect(x, y, 1.4, rr(4, 18));
  }
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(206,197,183,${rr(0.02, 0.05)})`;
    g.fillRect(rr(0, S), rr(0, S), rr(2, 8), 2);
  }
  // 큰 얼룩 (미장 질감)
  for (let i = 0; i < 60; i++) {
    const x = rr(0, S), y = rr(0, S), r = rr(40, 190);
    const rgd = g.createRadialGradient(x, y, 2, x, y, r);
    rgd.addColorStop(0, rnd() > 0.5 ? 'rgba(255,255,255,0.055)' : 'rgba(214,206,192,0.05)');
    rgd.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rgd; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  const bc = cv(512, 512), bg = bc.getContext('2d');
  bg.fillStyle = '#808080'; bg.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 5000; i++) {
    bg.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '0,0,0'},0.06)`;
    bg.fillRect(rr(0, 512), rr(0, 512), 2, 2);
  }
  return { map: tex(c, 2.0, 2.0), bump: tex(bc, 2.0, 2.0, false) };
}

/* ── 욕실 벽타일 (600×1200) 1.2m × 2.4m ─────────────────── */
function wallTileTex() {
  const W = 512, Hh = 1024, c = cv(W, Hh), g = c.getContext('2d');
  g.fillStyle = '#c9c6bf'; g.fillRect(0, 0, W, Hh);
  const cols = 2, rows = 2, tw = W / cols, th = Hh / rows;
  for (let i = 0; i < cols; i++) {
    for (let j = 0; j < rows; j++) {
      const base = 76 + rr(-2, 2.5);
      const grd = g.createLinearGradient(i * tw, j * th, i * tw + tw, j * th + th);
      grd.addColorStop(0, `hsl(210,3%,${base + 2}%)`);
      grd.addColorStop(0.55, `hsl(210,3%,${base}%)`);
      grd.addColorStop(1, `hsl(210,4%,${base - 2}%)`);
      g.fillStyle = grd;
      g.fillRect(i * tw + 2, j * th + 2, tw - 4, th - 4);
      // 석재 무늬
      for (let k = 0; k < 26; k++) {
        g.beginPath();
        g.strokeStyle = `rgba(${rnd() > 0.6 ? '255,255,255' : '150,146,138'},${rr(0.03, 0.10)})`;
        g.lineWidth = rr(0.6, 2.2);
        const yy = j * th + rr(4, th - 4);
        g.moveTo(i * tw, yy);
        for (let x = i * tw; x < i * tw + tw; x += 20) g.lineTo(x, yy + Math.sin(x * 0.01 + k) * 4);
        g.stroke();
      }
    }
  }
  // 줄눈
  g.strokeStyle = 'rgba(152,148,140,0.85)'; g.lineWidth = 3;
  for (let i = 0; i <= cols; i++) { g.beginPath(); g.moveTo(i * tw, 0); g.lineTo(i * tw, Hh); g.stroke(); }
  for (let j = 0; j <= rows; j++) { g.beginPath(); g.moveTo(0, j * th); g.lineTo(W, j * th); g.stroke(); }
  return tex(c, 1.2, 2.4);
}

/* ── 바닥타일 (300×300) 1.2m ─────────────────────────────── */
function floorTileTex(base = 40, line = 0.8) {
  const S = 1024, c = cv(S, S), g = c.getContext('2d');
  g.fillStyle = '#b9b6ae'; g.fillRect(0, 0, S, S);
  const n = 4, ts = S / n;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
    g.fillStyle = `hsl(210,4%,${base + rr(-2.5, 2.5)}%)`;
    g.fillRect(i * ts + 3, j * ts + 3, ts - 6, ts - 6);
    for (let k = 0; k < 30; k++) {
      g.fillStyle = `rgba(${rnd() > 0.5 ? '255,255,255' : '90,88,82'},${rr(0.02, 0.05)})`;
      g.fillRect(i * ts + rr(6, ts - 8), j * ts + rr(6, ts - 8), rr(2, 8), rr(1, 3));
    }
  }
  g.strokeStyle = `rgba(120,118,112,${line})`; g.lineWidth = 4;
  for (let i = 0; i <= n; i++) {
    g.beginPath(); g.moveTo(i * ts, 0); g.lineTo(i * ts, S); g.stroke();
    g.beginPath(); g.moveTo(0, i * ts); g.lineTo(S, i * ts); g.stroke();
  }
  return tex(c, 1.2, 1.2);
}

/* ── 대리석 상판 1.2m ────────────────────────────────────── */
function marbleTex() {
  const S = 1024, c = cv(S, S), g = c.getContext('2d');
  g.fillStyle = '#f5f2ec'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 22; i++) {
    let x = rr(0, S), y = rr(-40, S);
    g.beginPath();
    g.strokeStyle = `rgba(${rnd() > 0.7 ? '120,118,112' : '166,164,158'},${rr(0.05, 0.16)})`;
    g.lineWidth = rr(0.8, 3.4);
    g.shadowColor = 'rgba(160,158,150,0.35)'; g.shadowBlur = 6;
    g.moveTo(x, y);
    for (let k = 0; k < 9; k++) {
      x += rr(-70, 90); y += rr(60, 130);
      g.quadraticCurveTo(x - rr(20, 60), y - 40, x, y);
    }
    g.stroke();
    g.shadowBlur = 0;
  }
  for (const [x, y, r] of [[260, 300, 200], [700, 780, 240]]) {
    const rgd = g.createRadialGradient(x, y, 2, x, y, r);
    rgd.addColorStop(0, 'rgba(214,210,202,0.20)');
    rgd.addColorStop(1, 'rgba(214,210,202,0)');
    g.fillStyle = rgd; g.beginPath(); g.arc(x, y, r, 0, 6.283); g.fill();
  }
  return tex(c, 1.2, 1.2);
}

/* ── 나뭇가지 실루엣 (외부 수목) ─────────────────────────── */
function treeTex(variant = 0) {
  const W = 1600, Hh = 1100, c = cv(W, Hh), g = c.getContext('2d');
  g.clearRect(0, 0, W, Hh);
  const leafCols = ['rgba(102,118,94,0.92)', 'rgba(124,138,112,0.9)', 'rgba(88,104,82,0.92)', 'rgba(140,150,126,0.85)'];
  const twig = 'rgba(92,86,74,';
  function branch(x, y, ang, len, w, depth) {
    if (depth > 6 || len < 8) return;
    const nx = x + Math.cos(ang) * len, ny = y - Math.sin(ang) * len;
    g.beginPath();
    g.strokeStyle = twig + (0.45 + 0.09 * (6 - depth)) + ')';
    g.lineWidth = w; g.lineCap = 'round';
    g.moveTo(x, y); g.lineTo(nx, ny); g.stroke();
    if (depth >= 4) {
      for (let i = 0; i < 4; i++) {
        const t = rr(0.15, 1);
        const lx = x + (nx - x) * t + rr(-18, 18), ly = y + (ny - y) * t + rr(-16, 16);
        g.fillStyle = leafCols[(rnd() * leafCols.length) | 0];
        g.beginPath();
        g.ellipse(lx, ly, rr(6, 13), rr(4, 8), rr(0, 3), 0, 6.283);
        g.fill();
      }
    }
    const n = 2 + (rnd() > 0.45 ? 1 : 0);
    for (let i = 0; i < n; i++) {
      const a2 = ang + rr(-0.62, 0.62) + (i - (n - 1) / 2) * 0.30;
      branch(nx, ny, a2, len * rr(0.6, 0.76), Math.max(1.2, w * 0.63), depth + 1);
    }
  }
  for (let k = 0; k < 4; k++) {
    branch(W * 0.5 + rr(-220, 220), Hh + 8, Math.PI / 2 + rr(-0.20, 0.20) + variant * 0.03, rr(200, 255), rr(12, 18), 0);
  }
  return c;
}

/* ══════════════ 텍스처 생성 ══════════════ */
const WT = woodTextures();
const AWT = artWallTex();
const WLT = wallTextures();
const WTT = wallTileTex();
const FTT = floorTileTex(40, 0.8);
const FTT2 = floorTileTex(33, 0.9);
const MRT = marbleTex();

/* ══════════════ 재질 ══════════════ */
const S = (o) => new THREE.MeshStandardMaterial(o);
const P = (o) => new THREE.MeshPhysicalMaterial(o);

export const MAT = {
  wood: S({
    map: WT.map, bumpMap: WT.bump, bumpScale: 0.02, roughnessMap: WT.rough,
    roughness: 1.0, metalness: 0, envMapIntensity: 0.28,
  }),
  wall: S({ map: WLT.map, bumpMap: WLT.bump, bumpScale: 0.012, roughness: 0.96, metalness: 0, envMapIntensity: 0.12 }),
  artWall: P({
    map: AWT, roughness: 0.34, metalness: 0.02, clearcoat: 0.35,
    clearcoatRoughness: 0.45, envMapIntensity: 0.4,
  }),
  wallTile: P({
    map: WTT, roughness: 0.30, metalness: 0.02, clearcoat: 0.45,
    clearcoatRoughness: 0.3, envMapIntensity: 0.45,
  }),
  tileFloor: P({
    map: FTT, roughness: 0.38, metalness: 0.02, clearcoat: 0.3,
    clearcoatRoughness: 0.35, envMapIntensity: 0.35,
  }),
  tileFloorBal: P({
    map: FTT2, roughness: 0.55, metalness: 0.01, envMapIntensity: 0.45,
  }),
  ceil: S({ color: 0xfdfbf7, roughness: 0.97, metalness: 0, envMapIntensity: 0.15, emissive: 0x2a2722, emissiveIntensity: 1 }),
  trim: S({ color: 0xf7f4ee, roughness: 0.55, metalness: 0, envMapIntensity: 0.3 }),
  trimShade: S({ color: 0xe6e1d7, roughness: 0.6 }),
  door: P({ color: 0xefe9de, roughness: 0.5, clearcoat: 0.2, clearcoatRoughness: 0.4, envMapIntensity: 0.4 }),
  frame: S({ color: 0xded9cf, roughness: 0.42, metalness: 0.12, envMapIntensity: 0.7 }),
  frameDark: S({ color: 0x8e8a83, roughness: 0.4, metalness: 0.3 }),
  stone: S({ color: 0xeeeae2, roughness: 0.34, metalness: 0.02, envMapIntensity: 0.6 }),
  counter: P({
    map: MRT, roughness: 0.16, metalness: 0.02, clearcoat: 1,
    clearcoatRoughness: 0.08, envMapIntensity: 0.7,
  }),
  cab: P({ color: 0xcbc4b7, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.35 }),
  cabPale: P({ color: 0xdcd6ca, roughness: 0.58, clearcoat: 0.2, clearcoatRoughness: 0.5, envMapIntensity: 0.3 }),
  cabBody: S({ color: 0x8b8172, roughness: 0.85 }),
  cabGap: S({ color: 0x2f2c27, roughness: 0.95 }),
  kick: S({ color: 0x4c4842, roughness: 0.9 }),
  steel: S({ color: 0xc3c0ba, roughness: 0.34, metalness: 0.92, envMapIntensity: 1.0 }),
  chrome: S({ color: 0xdedede, roughness: 0.1, metalness: 1.0, envMapIntensity: 1.4 }),
  blackGlass: P({ color: 0x141414, roughness: 0.1, metalness: 0.5, clearcoat: 1, envMapIntensity: 1.2 }),
  white: P({ color: 0xf8f6f1, roughness: 0.22, clearcoat: 0.5, clearcoatRoughness: 0.2, envMapIntensity: 0.7 }),
  porcelain: P({ color: 0xfbfaf7, roughness: 0.1, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.0 }),
  mirror: S({ color: 0xe6eef0, roughness: 0.02, metalness: 0.75, envMapIntensity: 1.6 }),
  dark: S({ color: 0x3a3833, roughness: 0.62 }),
  poche: S({ color: 0xded9cf, roughness: 0.95 }),
  shaft: S({ color: 0x9b9387, roughness: 0.92 }),
  lamp: new THREE.MeshBasicMaterial({ color: 0xfff4e0 }),
  lampCool: new THREE.MeshBasicMaterial({ color: 0xfffaf0 }),
  led: new THREE.MeshBasicMaterial({ color: 0xfff0d4 }),
  panel: new THREE.MeshBasicMaterial({ color: 0xfdf8ee }),
  glass: P({
    color: 0xe8f2ee, transparent: true, opacity: 0.05, roughness: 0.015,
    metalness: 0, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.55,
  }),
  glassShower: P({
    color: 0xdcebe6, transparent: true, opacity: 0.14, roughness: 0.04,
    metalness: 0.1, side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 0.9,
  }),
  mirrorGlass: S({ color: 0xd7e3e6, roughness: 0.04, metalness: 0.9, envMapIntensity: 1.8 }),
  artFrame: S({ color: 0xf4f1ea, roughness: 0.5 }),
  art1: S({ color: 0x7d8c74, roughness: 0.9 }),
  art2: S({ color: 0xc2ab8b, roughness: 0.9 }),
  art3: S({ color: 0x5f6b63, roughness: 0.9 }),
  cabUpper: P({ color: 0xe4dfd5, roughness: 0.52, clearcoat: 0.25, clearcoatRoughness: 0.45, envMapIntensity: 0.35 }),
  fabric: S({ color: 0xa9a293, roughness: 0.95 }),
  hanger: S({ color: 0x6b6560, roughness: 0.4, metalness: 0.6 }),
  pendantShade: S({ color: 0x2f2e2b, roughness: 0.5, metalness: 0.2 }),
  acWhite: S({ color: 0xf2f0ea, roughness: 0.4 }),
};

/* ══════════════ 형상 헬퍼 ══════════════ */
const BOX = new THREE.BoxGeometry(1, 1, 1);
const CYL = new THREE.CylinderGeometry(1, 1, 1, 28);

/* 미터 UV 를 갖는 박스 (재질이 늘어나지 않음) */
const boxGeoCache = new Map();
function meterBox(w, h, d) {
  const key = `${w.toFixed(3)}|${h.toFixed(3)}|${d.toFixed(3)}`;
  let g = boxGeoCache.get(key);
  if (g) return g;
  g = new THREE.BoxGeometry(w, h, d);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let f = 0; f < 6; f++) {
    for (let i = 0; i < 4; i++) {
      const k = f * 4 + i;
      const x = p.getX(k), y = p.getY(k), z = p.getZ(k);
      if (f < 2) uv.setXY(k, z, y);
      else if (f < 4) uv.setXY(k, x, z);
      else uv.setXY(k, x, y);
    }
  }
  uv.needsUpdate = true;
  g.computeBoundingSphere();
  boxGeoCache.set(key, g);
  return g;
}

/** 상자: y 는 바닥 기준 */
function bx(p, w, h, d, x, y, z, m, rotY = 0) {
  const mesh = new THREE.Mesh(meterBox(w, h, d), m);
  mesh.position.set(x, y + h / 2, z);
  if (rotY) mesh.rotation.y = rotY;
  mesh.castShadow = true; mesh.receiveShadow = true;
  p.add(mesh);
  return mesh;
}
function cy(p, r, h, x, y, z, m, seg = 28, rTop = null) {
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
/** 회전 그룹: 로컬 좌표계에서 배치 후 회전 */
function sub(p, x, y, z, rotY = 0) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  p.add(g);
  return g;
}
function rect(p, x0, z0, x1, z1, y, h, m) {
  return bx(p, x1 - x0, h, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, m);
}
/** 바닥·천장용 평면 (UV = 미터) */
function planeXZ(w, d, m) {
  const g = new THREE.PlaneGeometry(w, d, 1, 1);
  const p = g.attributes.position, uv = g.attributes.uv;
  for (let i = 0; i < p.count; i++) {
    uv.setXY(i, p.getX(i) + w / 2, p.getY(i) + d / 2);
  }
  uv.needsUpdate = true;
  return new THREE.Mesh(g, m);
}

/* ══════════════ 조명 (앱·파노라마 공용) ══════════════ */
export function addLights(scene) {
  const hemi = new THREE.HemisphereLight(0xfdfcf7, 0xfff7ec, 0.9);
  const amb = new THREE.AmbientLight(0xfff4e6, 0.06);
  scene.add(amb);
  scene.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff6e8, 1.55);
  sun.position.set(10.5, 13.5, 22.0);
  sun.target.position.set(5.8, 0, 4.6);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 70;
  sun.shadow.camera.updateProjectionMatrix();
  sun.shadow.bias = -0.00035;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = 3;
  scene.add(sun); scene.add(sun.target);

  const fill = new THREE.DirectionalLight(0xe8eef6, 0.32);
  fill.position.set(-9, 9, -12);
  scene.add(fill);

  const skyFill = new THREE.DirectionalLight(0xe4eef6, 0.5);
  skyFill.position.set(2, 7, 26);
  skyFill.target.position.set(6, 1, 3);
  scene.add(skyFill); scene.add(skyFill.target);

  const bounce = new THREE.DirectionalLight(0xfff0dd, 0.4);
  bounce.position.set(4, -5, 5);
  scene.add(bounce);

  // 실내 면조명 대체 — 각 실 천장 포인트
  const roomLights = [];
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.rect;
    const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
    const area = (x1 - x0) * (z1 - z0);
    const l = new THREE.PointLight(0xffe9cc, area > 6 ? 0.85 : 0.6, 6.5, 2);
    l.position.set(cx, H - 0.16, cz);
    scene.add(l);
    roomLights.push(l);
  }
  const key = new THREE.PointLight(0xfff2de, 1.1, 9, 2);
  key.position.set(6.6, H - 0.2, 6.9);
  scene.add(key);

  return { hemi, amb, sun, fill, skyFill, bounce, roomLights, key };
}

/* ══════════════ 벽체 ══════════════ */
const BBH = 0.085;        // 걸레받이 높이
const BBT = 0.014;

function baseboard(p, len, cx, cz, t, nx, nz, rotY) {
  for (const sd of [-1, 1]) {
    bx(p, len, BBH, BBT, cx + nx * sd * (t / 2 + BBT / 2), 0, cz + nz * sd * (t / 2 + BBT / 2), MAT.trim, rotY);
    // 상단 모따기
    bx(p, len, 0.008, BBT + 0.006, cx + nx * sd * (t / 2 + BBT / 2), BBH, cz + nz * sd * (t / 2 + BBT / 2), MAT.trim, rotY);
  }
}

function addWall(root, cfg, colliders, opts = {}) {
  const [ax, az] = cfg.a, [bx2, bz] = cfg.b;
  const t = cfg.t || INT_T;
  const dx = bx2 - ax, dz = bz - az;
  const L = Math.hypot(dx, dz);
  if (L < 0.001) return;
  const ux = dx / L, uz = dz / L;
  const nx = -uz, nz = ux;
  const rotY = Math.atan2(-uz, ux);
  const open = (cfg.open || []).slice().sort((p, q) => p.at - q.at);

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
    baseboard(root, len, cx0, cz0, t, nx, nz, rotY);
    // 벽 상단 마감 (입체 평면도에서 정갈한 흰 선)
    bx(root, len, 0.018, t + 0.004, cx0, H - 0.018, cz0, MAT.trim, rotY);
    colliders.push({ x1: ax + ux * s, z1: az + uz * s, x2: ax + ux * e, z2: az + uz * e, t });
  }

  for (const o of open) {
    const cx0 = ax + ux * (o.at + o.w / 2), cz0 = az + uz * (o.at + o.w / 2);
    const sill = o.sill || 0, top = o.top == null ? 2.10 : o.top;

    if (sill > 0.01) {
      bx(root, o.w, sill, t, cx0, 0, cz0, MAT.wall, rotY);
      // 창 아래 걸레받이 (양면)
      for (const sd of [-1, 1]) {
        bx(root, o.w, BBH, BBT, cx0 + nx * sd * (t / 2 + BBT / 2), 0, cz0 + nz * sd * (t / 2 + BBT / 2), MAT.trim, rotY);
      }
      // 창대석 (대리석)
      bx(root, o.w + 0.09, 0.035, t + 0.055, cx0, sill - 0.035, cz0, MAT.stone, rotY);
      bx(root, o.w + 0.03, 0.012, t + 0.075, cx0, sill - 0.047, cz0, MAT.trim, rotY);
    }
    if (top < H - 0.01) {
      bx(root, o.w, H - top, t, cx0, top, cz0, MAT.wall, rotY);
    }

    /* ── 창호 ── */
    if (o.type === 'win' || o.type === 'slider') {
      const hh = top - sill;
      const fw = 0.048;                     // 외곽 프레임
      const sw = 0.036;                     // 새시(창짝) 프레임
      const depth = t * 0.62;
      // 개구부 안쪽 마감(창틀 안쪽 면)
      for (const sd of [-1, 1]) {
        bx(root, fw, hh, 0.02, cx0 + ux * sd * (o.w / 2 - fw / 2), sill, cz0 + uz * sd * (o.w / 2 - fw / 2), MAT.trim, rotY);
      }
      // 외곽 프레임
      bx(root, o.w, fw, depth, cx0, sill, cz0, MAT.frame, rotY);
      bx(root, o.w, fw, depth, cx0, top - fw, cz0, MAT.frame, rotY);
      for (const sd of [-1, 1]) {
        bx(root, fw, hh, depth, cx0 + ux * sd * (o.w / 2 - fw / 2), sill, cz0 + uz * sd * (o.w / 2 - fw / 2), MAT.frame, rotY);
      }
      // 새시 (유리 무게)
      const px = cx0 + nx * 0.012, pz = cz0 + nz * 0.012;
      const iw = o.w - fw * 2;
      // 슬라이딩은 3~4짝으로 분할
      const leaves = o.type === 'slider' ? (o.w > 2.6 ? 4 : 3) : (iw > 1.5 ? 2 : 1);
      const lw = iw / leaves;
      for (let i = 0; i < leaves; i++) {
        const off = -iw / 2 + lw * (i + 0.5);
        const scx = cx0 + ux * off, scz = cz0 + uz * off;
        // 짝 프레임
        bx(root, lw - 0.012, sw, 0.036, scx, sill + fw, scz + (nz * (i % 2 ? 0.02 : -0.02)), MAT.frame, rotY);
        bx(root, lw - 0.012, sw, 0.036, scx, top - fw - sw, scz + (nz * (i % 2 ? 0.02 : -0.02)), MAT.frame, rotY);
        bx(root, sw, hh - fw * 2, 0.036, scx + ux * (-lw / 2 + sw / 2), sill + fw, scz, MAT.frame, rotY);
        bx(root, sw, hh - fw * 2, 0.036, scx + ux * (lw / 2 - sw / 2), sill + fw, scz, MAT.frame, rotY);
      }
      // 유리
      const gl = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), MAT.glass);
      gl.scale.set(o.w - fw * 2, hh - fw * 2, 1);
      gl.position.set(px, sill + hh / 2, pz);
      gl.rotation.y = rotY;
      // 유리 둘레 고무 가스켓 (검은 선)
      bx(root, o.w - fw * 2, 0.012, 0.012, cx0, sill + fw - 0.006, cz0 + nz * 0.028, MAT.frameDark, rotY);
      bx(root, o.w - fw * 2, 0.012, 0.012, cx0, top - fw + 0.001, cz0 + nz * 0.028, MAT.frameDark, rotY);
      gl.castShadow = false; gl.receiveShadow = false;
      root.add(gl);
      // 유리 반사 하이라이트용 두 번째 판
      const gl2 = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), MAT.glass);
      gl2.scale.set(o.w - fw * 2, hh - fw * 2, 1);
      gl2.position.set(px + nx * 0.02, sill + hh / 2, pz + nz * 0.02);
      gl2.rotation.y = rotY;
      gl2.castShadow = false; gl2.receiveShadow = false;
      gl2.visible = false;
      root.add(gl2);
      // 손잡이
      if (o.type === 'slider') {
        const hx = cx0 + ux * (-iw / 2 + lw * leaves / 2 - 0.02);
        bx(root, 0.018, 0.22, 0.03, hx, sill + 0.95, cz0 + nz * 0.045, MAT.steel, rotY);
      }
      // 창대 마감 (실내 쪽 얇은 선)
      bx(root, o.w + 0.02, 0.012, 0.02, cx0 + nx * (t / 2 - 0.01), sill + 0.012, cz0 + nz * (t / 2 - 0.01), MAT.trim, rotY);
    }

    if ((o.type === 'win' || o.type === 'slider') && !o.pass) {
      colliders.push({ x1: ax + ux * o.at, z1: az + uz * o.at, x2: ax + ux * (o.at + o.w), z2: az + uz * (o.at + o.w), t });
    }

    /* ── 문 ── */
    if (o.type === 'door' || o.type === 'open') {
      const fw = 0.075;                      // 케이싱 폭
      const proud = 0.016;
      const headH = top;
      // 개구부 안쪽 인방(문틀)
      for (const sd of [-1, 1]) {
        const jx = ax + ux * (o.at + (sd < 0 ? fw * 0.1 : o.w - fw * 0.1));
        const jz = az + uz * (o.at + (sd < 0 ? fw * 0.1 : o.w - fw * 0.1));
        bx(root, 0.03, headH, t + 0.002, jx, 0, jz, o.type === 'open' ? MAT.trim : MAT.trim, rotY);
      }
      bx(root, o.w, 0.03, t + 0.002, cx0, headH - 0.03, cz0, MAT.trim, rotY);
      // 양면 케이싱
      for (const sd of [-1, 1]) {
        const px2 = nx * sd * (t / 2 + proud / 2), pz2 = nz * sd * (t / 2 + proud / 2);
        bx(root, fw, headH + 0.02, proud, ax + ux * (o.at - fw / 2) + px2, 0, az + uz * (o.at - fw / 2) + pz2, MAT.trim, rotY);
        bx(root, fw, headH + 0.02, proud, ax + ux * (o.at + o.w + fw / 2) + px2, 0, az + uz * (o.at + o.w + fw / 2) + pz2, MAT.trim, rotY);
        bx(root, o.w + fw * 2 + 0.02, fw + 0.03, proud, cx0 + px2, headH + 0.005, cz0 + pz2, MAT.trim, rotY);
      }
      if (o.type === 'door') {
        if (!o.closed) {
          const hinge = grp(root, ax + ux * o.at, az + uz * o.at, rotY + (o.swing || 1) * 0.47 * Math.PI);
          const dw = o.w - 0.05, dh = headH - 0.045;
          bx(hinge, dw, dh, 0.042, dw / 2, 0.006, 0, MAT.door);
          // 도어 상·하단 그림자홈
          bx(hinge, dw - 0.01, 0.008, 0.046, dw / 2, 0.0, 0, MAT.trimShade);
          // 손잡이 (양면 레버)
          for (const sd of [-1, 1]) {
            cy(hinge, 0.026, 0.012, dw - 0.075, 1.02, sd * 0.030, MAT.steel, 20).rotation.x = Math.PI / 2;
            bx(hinge, 0.115, 0.019, 0.019, dw - 0.135, 1.015, sd * 0.053, MAT.steel);
            cy(hinge, 0.010, 0.052, dw - 0.135, 1.02, sd * 0.053, MAT.steel, 12);
          }
        } else {
          bx(root, o.w - 0.045, headH - 0.04, 0.058, cx0, 0.004, cz0, MAT.door, rotY);
          // 현관 도어 마감 (양면 패널 라인)
          for (const sd of [-1, 1]) {
            bx(root, o.w - 0.17, 0.012, 0.062, cx0, 1.62, cz0 + nz * sd * 0.0, MAT.trimShade, rotY);
            cy(root, 0.022, 0.02, ax + ux * (o.at + o.w - 0.14), 1.02, az + uz * (o.at + o.w - 0.14) + nz * sd * 0.04, MAT.steel, 16).rotation.x = Math.PI / 2;
            bx(root, 0.16, 0.028, 0.026, ax + ux * (o.at + o.w - 0.22), 1.01, az + uz * (o.at + o.w - 0.22) + nz * sd * 0.055, MAT.steel, rotY);
          }
          // 문턱 (현관)
          bx(root, o.w + 0.02, 0.02, t + 0.10, cx0, 0, cz0, MAT.stone, rotY);
        }
      }
      if (o.type === 'open') {
        // 개구부 바닥 마감선
        bx(root, o.w, 0.006, t + 0.02, cx0, 0, cz0, MAT.trimShade, rotY);
      }
    }
  }
}

/* ══════════════ 붙박이 가구 ══════════════ */

/** 도어 앞판(찬넬) — 몸통 위에 간격을 두고 붙임 */
function fronts(p, x0, z0, x1, z1, face, y, h, m, gap = 0.011) {
  const horiz = face === 'S' || face === 'N';
  const a0 = horiz ? x0 : z0, a1 = horiz ? x1 : z1;
  const along = a1 - a0;
  if (along <= 0.02) return;
  const n = Math.max(1, Math.round(along / 0.55));
  const step = along / n;
  for (let i = 0; i < n; i++) {
    const c = a0 + step * (i + 0.5);
    const w = step - gap;
    if (face === 'S') bx(p, w, h, 0.019, c, y, z1 + 0.004, m);
    else if (face === 'N') bx(p, w, h, 0.019, c, y, z0 - 0.004, m);
    else if (face === 'E') bx(p, 0.019, h, w, x1 + 0.004, y, c, m);
    else bx(p, 0.019, h, w, x0 - 0.004, y, c, m);
  }
}

/* ── 주방: 하나로 이어진 ㄷ자 카운터 ─────────────────────── */
const K = {
  x0: 6.64, x1: 8.11, xe: 8.69,
  zn: 1.96, z1: 2.54, z2: 3.44, z3: 4.00,
  xp: 7.10,
  top: 0.90, tt: 0.032, ch: 0.72,
};

function kickLine(p, x0, z0, x1, z1, face) {
  const inset = 0.06;
  if (face === 'S') bx(p, x1 - x0 - 0.02, 0.10, 0.03, (x0 + x1) / 2, 0, z1 - inset, MAT.kick);
  else if (face === 'N') bx(p, x1 - x0 - 0.02, 0.10, 0.03, (x0 + x1) / 2, 0, z0 + inset, MAT.kick);
  else if (face === 'E') bx(p, 0.03, 0.10, z1 - z0 - 0.02, x1 - inset, 0, (z0 + z1) / 2, MAT.kick);
  else bx(p, 0.03, 0.10, z1 - z0 - 0.02, x0 + inset, 0, (z0 + z1) / 2, MAT.kick);
}

function kitchenCounter(p) {
  /* 하부장 몸통 */
  rect(p, K.x0, K.zn, K.x1, K.z1 - 0.02, 0.10, K.ch, MAT.cabBody).castShadow = false;
  rect(p, K.x1, K.zn, K.xe - 0.02, K.z3, 0.10, K.ch, MAT.cabBody).castShadow = false;
  rect(p, K.xp, K.z2 + 0.02, K.x1, K.z3 - 0.02, 0.10, K.ch, MAT.cabBody).castShadow = false;
  /* 걸레받이(어두운 홈) */
  kickLine(p, K.x0, K.zn, K.x1, K.z1, 'S');
  kickLine(p, K.x1, K.zn, K.xe, K.z3, 'W');
  kickLine(p, K.xp, K.z2, K.x1, K.z3, 'N');
  /* 도어 앞판 — 찬넬 라인 */
  fronts(p, K.x0 + 0.01, K.zn, K.x1, K.z1, 'S', 0.112, K.ch - 0.012, MAT.cab);
  fronts(p, K.x1, K.zn, K.xe, K.z3, 'W', 0.112, K.ch - 0.012, MAT.cab);
  fronts(p, K.xp, K.z2, K.x1, K.z3, 'N', 0.112, K.ch - 0.012, MAT.cab);
  /* 상판 — 세 변이 끊김 없이 이어짐 + 앞전 40mm */
  for (const [a, b, c, d] of [
    [K.x0, K.zn, K.x1, K.z1],
    [K.x1, K.zn, K.xe, K.z3],
    [K.xp - 0.02, K.z2, K.x1, K.z3],
  ]) {
    rect(p, a, b, c, d, K.top, 0.028, MAT.counter);
  }
  // 상판 앞전(노출 모서리) 두께감
  bx(p, K.x1 - K.x0 + 0.02, 0.046, 0.024, (K.x0 + K.x1) / 2, K.top - 0.02, K.z1 - 0.012, MAT.counter);
  bx(p, 0.024, 0.046, K.z3 - K.zn, K.xe - 0.012, K.top - 0.02, (K.zn + K.z3) / 2, MAT.counter);
  bx(p, K.x1 - K.xp + 0.02, 0.046, 0.024, (K.xp + K.x1) / 2, K.top - 0.02, K.z2 + 0.012, MAT.counter);

  /* 백스플래시 (창 자리는 비움) */
  bx(p, K.x1 - K.x0, 0.55, 0.022, (K.x0 + K.x1) / 2, K.top + 0.028, K.zn + 0.011, MAT.stone);
  for (const [z0, z1] of [[K.zn, 2.15], [3.35, K.z3]]) {
    bx(p, 0.022, 0.55, z1 - z0, K.xe - 0.013, K.top + 0.028, (z0 + z1) / 2, MAT.stone);
  }

  /* 상부장 (북측) — 하부 LED 라인 */
  const upY = 1.50, upH = 0.72, upD = 0.35;
  for (const [a, b] of [[K.x0, 7.02], [7.80, K.x1]]) {
    rect(p, a, K.zn, b, K.zn + upD, upY, upH, MAT.cabBody).castShadow = false;
    fronts(p, a, K.zn, b, K.zn + upD, 'S', upY + 0.01, upH - 0.02, MAT.cabUpper);
    bx(p, b - a, 0.016, 0.02, (a + b) / 2, upY - 0.016, K.zn + upD - 0.03, MAT.led);
    bx(p, b - a, 0.02, upD + 0.02, (a + b) / 2, upY + upH, K.zn + upD / 2, MAT.trim);
  }
  /* 냉장고 위 수납은 tallCabinets 에서 */

  /* 쿡탑 + 후드 */
  const cookX = 7.40, cookZ = 2.24;
  bx(p, 0.72, 0.008, 0.52, cookX, K.top + 0.028, cookZ, MAT.blackGlass);
  for (const [dx, dz, r] of [[-0.17, -0.11, 0.10], [0.17, -0.11, 0.078], [-0.17, 0.11, 0.078], [0.17, 0.11, 0.10]]) {
    cy(p, r, 0.003, cookX + dx, K.top + 0.036, cookZ + dz, MAT.steel, 28);
    cy(p, r * 0.55, 0.002, cookX + dx, K.top + 0.039, cookZ + dz, MAT.dark, 20);
  }
  bx(p, 0.10, 0.008, 0.02, cookX, K.top + 0.036, cookZ + 0.21, MAT.steel);
  // 후드
  bx(p, 0.90, 0.09, 0.54, cookX, 1.45, K.zn + 0.29, MAT.steel);
  bx(p, 0.86, 0.012, 0.50, cookX, 1.44, K.zn + 0.29, MAT.trimShade);
  bx(p, 0.46, H - 1.54, 0.28, cookX, 1.54, K.zn + 0.17, MAT.steel);

  /* 싱크 (동측, 창 아래) */
  const skZ = 2.86, skX = (K.x1 + K.xe) / 2 + 0.02;
  const skY = K.top + 0.028;
  bx(p, 0.50, 0.010, 0.72, skX, skY, skZ, MAT.steel);
  bx(p, 0.44, 0.012, 0.64, skX, skY + 0.008, skZ, MAT.chrome);
  bx(p, 0.38, 0.014, 0.56, skX, skY + 0.012, skZ, MAT.dark);
  cy(p, 0.032, 0.008, skX, skY + 0.026, skZ, MAT.chrome, 20);
  // 수전
  cy(p, 0.020, 0.36, K.xe - 0.11, skY, skZ, MAT.chrome, 14);
  bx(p, 0.24, 0.022, 0.024, K.xe - 0.20, skY + 0.35, skZ, MAT.chrome);
  bx(p, 0.022, 0.11, 0.022, K.xe - 0.31, skY + 0.26, skZ, MAT.chrome);

  /* 식기세척기 도어 (동측 남단) */
  bx(p, 0.019, 0.70, 0.44, K.x1 - 0.0095, 0.115, 3.66, MAT.cabPale);
  bx(p, 0.022, 0.016, 0.30, K.x1 - 0.004, 0.79, 3.66, MAT.steel);

  /* 남측(팬트리 뒤) 마감 패널 — 식당 쪽 */
  bx(p, K.x1 - K.xp + 0.02, 0.90, 0.02, (K.xp + K.x1) / 2, 0, K.z3 - 0.01, MAT.cab);
  bx(p, K.x1 - K.xp + 0.02, 0.06, 0.028, (K.xp + K.x1) / 2, 0.0, K.z3 - 0.014, MAT.kick);
}

/* ── 냉장고장·키큰장 (서측 벽면) ─────────────────────────── */
function tallCabinets(p) {
  const X0 = 5.83, X1 = 6.43, Z0 = 3.16, Z1 = 5.44, HC = 2.42;
  const fz0 = 4.24, fz1 = 4.90;
  const D = X1 - X0;

  const unit = (z0, z1, h = HC) => {
    bx(p, D, h, z1 - z0, (X0 + X1) / 2, 0, (z0 + z1) / 2, MAT.cabBody).castShadow = false;
    fronts(p, X0, z0, X1, z1, 'E', 0.10, h - 0.115, MAT.cab);
    bx(p, D + 0.01, 0.03, z1 - z0 + 0.01, (X0 + X1) / 2, h, (z0 + z1) / 2, MAT.trim);
    bx(p, 0.03, 0.10, z1 - z0, X1 - 0.07, 0, (z0 + z1) / 2, MAT.kick);
  };
  unit(Z0, fz0 - 0.02);
  unit(fz1 + 0.02, Z1);

  /* 냉장고 개방 공간 — 후면 패널 + 상부장 */
  bx(p, 0.02, 1.95, fz1 - fz0, X0 + 0.02, 0.0, (fz0 + fz1) / 2, MAT.cabPale);
  bx(p, D, 0.02, fz1 - fz0, (X0 + X1) / 2, 0.0, (fz0 + fz1) / 2, MAT.kick);
  bx(p, D, 0.02, 0.02, (X0 + X1) / 2, 1.95, fz0, MAT.cabPale);
  bx(p, D, 0.02, 0.02, (X0 + X1) / 2, 1.95, fz1, MAT.cabPale);
  // 상부 수납장
  bx(p, D, HC - 1.97, fz1 - fz0, (X0 + X1) / 2, 1.97, (fz0 + fz1) / 2, MAT.cabBody).castShadow = false;
  fronts(p, X0, fz0, X1, fz1, 'E', 1.98, HC - 1.99, MAT.cabUpper);
  // 콘센트
  bx(p, 0.012, 0.075, 0.075, X0 + 0.09, 1.12, fz0 + 0.20, MAT.trim);
}

/* ── 다용도실 ────────────────────────────────────────────── */
function utilityRoom(p) {
  // 보조 개수대 (동측 창 아래)
  const x0 = 8.12, x1 = 8.68, z0 = 0.42, z1 = 1.62;
  bx(p, x1 - x0, 0.72, z1 - z0, (x0 + x1) / 2, 0.10, (z0 + z1) / 2, MAT.cabBody).castShadow = false;
  bx(p, 0.03, 0.10, z1 - z0, x0 + 0.03, 0, (z0 + z1) / 2, MAT.kick);
  fronts(p, x0, z0, x1, z1, 'W', 0.11, 0.60, MAT.cabPale);
  bx(p, x1 - x0 + 0.02, 0.032, z1 - z0 + 0.02, (x0 + x1) / 2, 0.82, (z0 + z1) / 2, MAT.counter);
  const sx = (x0 + x1) / 2 + 0.02, sz = 0.98;
  bx(p, 0.42, 0.012, 0.50, sx, 0.852, sz, MAT.steel);
  bx(p, 0.36, 0.012, 0.44, sx, 0.862, sz, MAT.chrome);
  cy(p, 0.018, 0.30, x1 - 0.12, 0.852, sz, MAT.chrome, 12);
  bx(p, 0.18, 0.02, 0.022, x1 - 0.20, 1.14, sz, MAT.chrome);

  // 수납 선반 (북측)
  const SX0 = 6.10, SX1 = 7.36, SZ = 0.24;
  bx(p, SX1 - SX0, 0.02, 0.36, (SX0 + SX1) / 2, 0, SZ + 0.18, MAT.cabPale);
  for (const y of [0.02, 0.46, 0.90, 1.34, 1.78]) {
    bx(p, SX1 - SX0, 0.025, 0.36, (SX0 + SX1) / 2, y, SZ + 0.18, MAT.cab);
  }
  for (const x of [SX0, SX1 - 0.02]) bx(p, 0.025, 1.80, 0.36, x + 0.01, 0, SZ + 0.18, MAT.cab);
}

/* ── 현관 ────────────────────────────────────────────────── */
function entryRoom(p) {
  // 신발장 (동측 벽)
  const x0 = 2.98, x1 = 3.50, z0 = 4.06, z1 = 4.62;
  bx(p, x1 - x0, 1.02, z1 - z0, (x0 + x1) / 2, 0.10, (z0 + z1) / 2, MAT.cabBody).castShadow = false;
  bx(p, 0.03, 0.10, z1 - z0, x0 + 0.03, 0, (z0 + z1) / 2, MAT.kick);
  fronts(p, x0, z0, x1, z1, 'W', 0.11, 0.86, MAT.cab);
  bx(p, x1 - x0 + 0.01, 0.035, z1 - z0 + 0.01, (x0 + x1) / 2, 1.02, (z0 + z1) / 2, MAT.trim);
  // 상부 수납
  bx(p, x1 - x0, 0.46, z1 - z0, (x0 + x1) / 2, 1.72, (z0 + z1) / 2, MAT.cabBody).castShadow = false;
  fronts(p, x0, z0, x1, z1, 'W', 1.73, 0.44, MAT.cab);
  // 전신거울
  mirrorPanel(p, 3.475, 1.12, 4.92, 0.42, 1.35, -Math.PI / 2);
  // 신발장 위 조명
  bx(p, 0.02, 0.02, 0.44, 3.47, 1.68, 4.34, MAT.led);
}

function mirrorPanel(p, x, y, z, w, h, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, w + 0.03, h + 0.03, 0.022, 0, y - 0.015, 0, MAT.frame);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.mirror);
  m.position.set(0, y + h / 2, 0.014);
  g.add(m);
  return g;
}

/* ── 팬트리 ──────────────────────────────────────────────── */
function pantryRoom(p) {
  const x = 0.30, z0 = 4.12, z1 = 4.62;
  bx(p, 0.34, 2.10, z1 - z0, x, 0, (z0 + z1) / 2, MAT.cabBody).castShadow = false;
  for (const y of [0.04, 0.42, 0.80, 1.18, 1.56, 1.94]) {
    bx(p, 0.34, 0.022, z1 - z0 - 0.02, x, y, (z0 + z1) / 2, MAT.cab);
  }
  bx(p, 0.02, 2.10, z1 - z0, x - 0.17, 0, (z0 + z1) / 2, MAT.cab);
  bx(p, 0.02, 0.02, 0.08, x + 0.16, 1.80, z0 + 0.25, MAT.led);
}

/* ── 드레스룸 ────────────────────────────────────────────── */
function dressRoom(p) {
  // 동측 시스템 선반
  const X = 11.78;
  bx(p, 0.44, 2.24, 1.30, X, 0, 4.24, MAT.cabBody).castShadow = false;
  for (const y of [0.06, 0.44, 0.82, 1.20, 1.70, 2.18]) {
    bx(p, 0.44, 0.024, 1.30, X, y, 4.24, MAT.cabPale);
  }
  bx(p, 0.02, 2.24, 1.30, X - 0.21, 0, 4.24, MAT.cabPale);
  // 행거봉
  for (const y of [1.68, 0.86]) {
    const rod = cy(p, 0.014, 1.22, X - 0.10, y, 4.24, MAT.hanger, 10);
    rod.rotation.x = Math.PI / 2;
  }
  // 북측 선반
  bx(p, 1.26, 2.24, 0.40, 11.10, 0, 3.82, MAT.cabBody).castShadow = false;
  for (const y of [0.06, 0.52, 0.98, 1.44, 1.90]) {
    bx(p, 1.26, 0.024, 0.40, 11.10, y, 3.82, MAT.cabPale);
  }
  // 화장대 (서측 벽)
  bx(p, 0.42, 0.74, 0.78, 10.60, 0.10, 5.02, MAT.cabBody).castShadow = false;
  fronts(p, 10.39, 5.02 - 0.39, 10.81, 5.02 + 0.39, 'W', 0.11, 0.62, MAT.cab);
  bx(p, 0.46, 0.032, 0.82, 10.60, 0.84, 5.02, MAT.counter);
  bx(p, 0.34, 0.03, 0.30, 10.62, 0.872, 5.02, MAT.porcelain);
  cy(p, 0.016, 0.24, 10.50, 0.872, 5.02, MAT.chrome, 10);
  mirrorPanel(p, 10.385, 1.18, 5.02, 0.62, 0.96, Math.PI / 2);
  // 파우더 조명
  bx(p, 0.30, 0.012, 0.30, 10.60, H - 0.02, 5.02, MAT.panel);
}

/* ── 욕실 ────────────────────────────────────────────────── */
function bathRoom1(p) {
  // 벽타일 (욕실1: x3.55-5.45, z4.0-5.5, 문은 남측 x4.17-4.92)
  const t = 0.012;
  // 북측(z=4.0 안쪽면 4.11)
  addTilePanel(p, 3.67, 4.105, 5.33, 4.105, 'z', -1, 2.42);
  // 서측(x=3.55)
  addTilePanel(p, 3.615, 4.11, 3.615, 5.32, 'x', 1, 2.42);
  // 동측(x=5.45)
  addTilePanel(p, 5.385, 4.11, 5.385, 5.32, 'x', -1, 2.42);
  // 남측(z=5.5) — 문 개구부 양옆
  addTilePanel(p, 3.67, 5.435, 4.14, 5.435, 'z', 1, 2.42);
  addTilePanel(p, 4.95, 5.435, 5.32, 5.435, 'z', 1, 2.42);
  addTilePanel(p, 4.14, 5.435, 4.95, 5.435, 'z', 1, 2.42, 2.10, 2.42); // 인방 위

  // 욕조
  bathtub(p, 3.66, 4.14, 4.96, 4.76);
  // 양변기 (동측)
  toilet(p, 5.16, 4.96, -Math.PI / 2);
  // 세면대 (남측)
  vanity(p, 3.90, 5.24, 0.52, Math.PI);
  mirrorPanel(p, 3.90, 1.26, 5.435, 0.46, 0.64, Math.PI);
  // 샤워기·타월바·배수구
  cy(p, 0.012, 0.62, 5.34, 1.52, 4.30, MAT.chrome, 8);
  bx(p, 0.02, 0.03, 0.26, 5.33, 1.54, 4.42, MAT.chrome);
  bx(p, 0.02, 0.02, 0.60, 5.37, 1.18, 5.05, MAT.chrome);
  cy(p, 0.06, 0.006, 4.55, 0.006, 4.95, MAT.steel, 20);
  bx(p, 0.20, 0.006, 0.20, 4.72, 0.006, 4.34, MAT.steel);
}

function bathRoom2(p) {
  addTilePanel(p, 8.91, 3.665, 10.24, 3.665, 'z', 1, 2.42);
  addTilePanel(p, 8.865, 3.72, 8.865, 5.44, 'x', 1, 2.42);
  addTilePanel(p, 10.29, 3.72, 10.29, 5.44, 'x', -1, 2.42);
  addTilePanel(p, 8.91, 5.435, 8.94, 5.435, 'z', -1, 2.42);
  addTilePanel(p, 9.56, 5.435, 10.24, 5.435, 'z', -1, 2.42);
  addTilePanel(p, 8.94, 5.435, 9.56, 5.435, 'z', -1, 2.42, 2.10, 2.42);

  shower(p, 9.98, 4.30, 0.70, 1.24, 0, 'z');
  toilet(p, 9.05, 4.02, 0);
  vanity(p, 9.62, 5.23, 0.58, Math.PI);
  mirrorPanel(p, 9.62, 1.26, 5.435, 0.54, 0.64, Math.PI);
  bx(p, 0.02, 0.02, 0.52, 10.28, 1.16, 4.62, MAT.chrome);
  cy(p, 0.06, 0.006, 9.20, 0.006, 4.90, MAT.steel, 20);
}

/** 벽타일 패널: axis 'x' → x 고정, z0..z1 / 'z' → z 고정, x0..x1 */
function addTilePanel(p, x0, z0, x1, z1, axis, facing, y1 = 2.42, y0 = 0) {
  const h = y1 - y0;
  if (axis === 'z') {
    const w = x1 - x0;
    if (w <= 0.001 || h <= 0.001) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.wallTile);
    m.position.set((x0 + x1) / 2, y0 + h / 2, z0);
    m.rotation.y = facing > 0 ? 0 : Math.PI;
    m.receiveShadow = true;
    p.add(m);
    // UV = 미터
    const uv = m.geometry.attributes.uv, pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + w / 2, pos.getY(i) + h / 2);
    uv.needsUpdate = true;
  } else {
    const d = z1 - z0;
    if (d <= 0.001 || h <= 0.001) return;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(d, h), MAT.wallTile);
    m.position.set(x0, y0 + h / 2, (z0 + z1) / 2);
    m.rotation.y = facing > 0 ? Math.PI / 2 : -Math.PI / 2;
    m.receiveShadow = true;
    p.add(m);
    const uv = m.geometry.attributes.uv, pos = m.geometry.attributes.position;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + d / 2, pos.getY(i) + h / 2);
    uv.needsUpdate = true;
  }
}

/* ── 욕조 ────────────────────────────────────────────────── */
function bathtub(p, x0, z0, x1, z1) {
  const w = x1 - x0, d = z1 - z0, h = 0.56, t = 0.075;
  const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
  bx(p, w, 0.12, d, cx, 0, cz, MAT.porcelain);
  bx(p, w, h - 0.12, t, cx, 0.12, z0 + t / 2, MAT.porcelain);
  bx(p, w, h - 0.12, t, cx, 0.12, z1 - t / 2, MAT.porcelain);
  bx(p, t, h - 0.12, d - 2 * t, x0 + t / 2, 0.12, cz, MAT.porcelain);
  bx(p, t, h - 0.12, d - 2 * t, x1 - t / 2, 0.12, cz, MAT.porcelain);
  // 상단 테두리
  bx(p, w + 0.015, 0.04, 0.11, cx, h - 0.04, z0 + 0.055, MAT.porcelain);
  bx(p, w + 0.015, 0.04, 0.11, cx, h - 0.04, z1 - 0.055, MAT.porcelain);
  bx(p, 0.11, 0.04, d - 0.22, x0 + 0.055, h - 0.04, cz, MAT.porcelain);
  bx(p, 0.11, 0.04, d - 0.22, x1 - 0.055, h - 0.04, cz, MAT.porcelain);
  cy(p, 0.038, 0.010, cx + 0.30, 0.122, cz, MAT.steel, 20);
  // 수전
  cy(p, 0.017, 0.34, x1 - 0.16, h, cz, MAT.chrome, 12);
  bx(p, 0.17, 0.022, 0.024, x1 - 0.245, h + 0.32, cz, MAT.chrome);
  bx(p, 0.022, 0.10, 0.022, x1 - 0.325, h + 0.23, cz, MAT.chrome);
  // 샤워 레일
  cy(p, 0.012, 0.70, x1 - 0.10, 1.50, cz - 0.34, MAT.chrome, 8);
  cy(p, 0.09, 0.026, x1 - 0.10, 2.12, cz - 0.34, MAT.chrome, 20);
}

function toilet(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.38, 0.44, 0.17, 0, 0.10, -0.21, MAT.porcelain);
  bx(g, 0.40, 0.03, 0.19, 0, 0.54, -0.21, MAT.porcelain);
  const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.15, 0.40, 24), MAT.porcelain);
  bowl.position.set(0, 0.20, 0.06); bowl.scale.set(1, 1, 1.30);
  bowl.castShadow = true; g.add(bowl);
  bx(g, 0.42, 0.035, 0.54, 0, 0.40, 0.06, MAT.porcelain);
  bx(g, 0.36, 0.012, 0.46, 0, 0.435, 0.06, MAT.white);
  cy(g, 0.022, 0.09, 0.135, 0.50, -0.21, MAT.chrome, 10);
  return g;
}

function vanity(p, x, z, w, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, w, 0.68, 0.46, 0, 0.10, 0, MAT.cabBody).castShadow = false;
  fs(g, w, 0.60, 0.46, 0.11);
  bx(g, w + 0.02, 0.036, 0.50, 0, 0.80, 0, MAT.counter);
  const basin = new THREE.Mesh(new THREE.CylinderGeometry(0.20, 0.155, 0.13, 26, 1, true), MAT.porcelain);
  basin.position.set(0, 0.92, 0.02); basin.scale.set(1, 1, 0.74);
  basin.castShadow = true; g.add(basin);
  cy(g, 0.016, 0.28, 0, 0.836, -0.17, MAT.chrome, 10);
  bx(g, 0.02, 0.02, 0.13, 0, 1.10, -0.10, MAT.chrome);
  cy(g, 0.028, 0.006, 0, 0.90, 0.02, MAT.steel, 16);
  return g;
}
function fs(g, w, h, d, y) {
  // 도어 앞판 (전면 -z)
  bx(g, w - 0.03, h, 0.019, 0, y, -d / 2 + 0.0095, MAT.cab);
}

function shower(p, x, z, w, d, rot = 0, glassSide = 'z') {
  const g = grp(p, x, z, rot);
  bx(g, w, 0.05, d, 0, 0, 0, MAT.stone);
  bx(g, w - 0.06, 0.02, d - 0.06, 0, 0.05, 0, MAT.porcelain);
  const gh = 2.0;
  if (glassSide === 'z') {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(w, gh), MAT.glassShower);
    gl.position.set(0, gh / 2 + 0.05, d / 2);
    gl.castShadow = false; g.add(gl);
    bx(g, w, 0.028, 0.028, 0, gh + 0.05, d / 2, MAT.chrome);
    bx(g, 0.028, gh, 0.028, -w / 2, 0.05, d / 2, MAT.chrome);
    bx(g, 0.028, gh, 0.028, w / 2, 0.05, d / 2, MAT.chrome);
  } else {
    const gl = new THREE.Mesh(new THREE.PlaneGeometry(d, gh), MAT.glassShower);
    gl.position.set(w / 2, gh / 2 + 0.05, 0);
    gl.rotation.y = Math.PI / 2; gl.castShadow = false; g.add(gl);
  }
  cy(g, 0.015, 1.92, -w / 2 + 0.09, 0.05, -d / 2 + 0.10, MAT.chrome, 8);
  bx(g, 0.03, 0.03, 0.30, -w / 2 + 0.09, 1.94, -d / 2 + 0.24, MAT.chrome);
  cy(g, 0.095, 0.026, -w / 2 + 0.09, 1.88, -d / 2 + 0.38, MAT.chrome, 20);
  return g;
}

/* ── 발코니·실외기실 ─────────────────────────────────────── */
function balconyRoom(p) {
  // 바닥 배수구
  bx(p, 0.16, 0.005, 0.16, 9.10, 0.006, 9.05, MAT.steel);
  // 실외기
  acUnit(p, 11.50, 9.05, 0);
  // 건조대 레일 (천장)
  bx(p, 0.02, 0.02, 1.30, 9.00, H - 0.07, 9.50, MAT.steel);
  bx(p, 0.02, 0.02, 1.30, 9.00, H - 0.07, 9.50, MAT.steel);
}

function acUnit(p, x, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.88, 0.66, 0.34, 0, 0.08, 0, MAT.white);
  cy(g, 0.25, 0.015, -0.16, 0.08 + 0.40, -0.175, MAT.steel, 26);
  for (let i = 0; i < 7; i++) bx(g, 0.78, 0.008, 0.008, 0, 0.18 + i * 0.065, -0.176, MAT.trimShade);
  bx(g, 0.70, 0.016, 0.012, 0, 0.70, -0.177, MAT.trimShade);
  return g;
}

/* ══════════════ 마감·설비 디테일 ══════════════ */
function switchPlate(p, x, y, z, rot = 0, double = false) {
  const g = grp(p, x, z, rot);
  bx(g, double ? 0.086 : 0.086, 0.086, 0.010, 0, y, 0, MAT.trim);
  bx(g, double ? 0.055 : 0.030, 0.045, 0.004, double ? 0 : 0, y + 0.02, 0.006, MAT.trimShade);
  return g;
}
function outlet(p, x, y, z, rot = 0) {
  const g = grp(p, x, z, rot);
  bx(g, 0.086, 0.086, 0.009, 0, y, 0, MAT.trim);
  bx(g, 0.036, 0.026, 0.004, 0, y + 0.030, 0.005, MAT.trimShade);
  bx(g, 0.036, 0.026, 0.004, 0, y + 0.030, 0.005, MAT.trimShade);
  return g;
}

/** 거실 포세린 아트월 (서측 벽) */
function artWallFinish(p) {
  const x = 4.615, z0 = 5.56, z1 = 9.24;
  const w = z1 - z0, h = H;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), MAT.artWall);
  m.rotation.y = Math.PI / 2;
  m.position.set(x, h / 2, (z0 + z1) / 2);
  m.receiveShadow = true;
  p.add(m);
  const uv = m.geometry.attributes.uv, pos = m.geometry.attributes.position;
  for (let i = 0; i < pos.count; i++) uv.setXY(i, pos.getX(i) + w / 2, pos.getY(i) + h / 2);
  uv.needsUpdate = true;
}

function wallPad(p) {
  const g = grp(p, 4.628, 6.30, Math.PI / 2);
  bx(g, 0.215, 0.145, 0.018, 0, 1.44, 0, MAT.dark);
  const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.135, 0.082), new THREE.MeshBasicMaterial({ color: 0x2a4a6a }));
  scr.position.set(0, 1.512, 0.012);
  scr.rotation.y = 0;
  g.add(scr);
  const led = new THREE.Mesh(new THREE.PlaneGeometry(0.055, 0.006), MAT.led);
  led.position.set(0.05, 1.462, 0.012);
  g.add(led);
}

/* ══════════════ 천장 조명 ══════════════ */
function ceilingPanel(p, x, z, w, d, warm = 1) {
  bx(p, w + 0.05, 0.028, d + 0.05, x, H - 0.028, z, MAT.trim);
  const em = new THREE.Mesh(new THREE.PlaneGeometry(w, d), MAT.panel);
  em.rotation.x = Math.PI / 2;
  em.position.set(x, H - 0.031, z);
  p.add(em);
  // 가장자리 그림자홈
  for (const [dx, dz, ww, dd] of [[0, d / 2 + 0.012, w + 0.06, 0.012], [0, -d / 2 - 0.012, w + 0.06, 0.012],
  [w / 2 + 0.012, 0, 0.012, d + 0.06], [-w / 2 - 0.012, 0, 0.012, d + 0.06]]) {
    bx(p, ww, 0.02, dd, x + dx, H - 0.02, z + dz, MAT.trimShade);
  }
}
function downlight(p, x, z, r = 0.055) {
  cy(p, r, 0.016, x, H - 0.016, z, MAT.trim, 24);
  cy(p, r * 0.82, 0.006, x, H - 0.022, z, MAT.lamp, 24);
}
function linearLight(p, x, z, len, rot = 0) {
  bx(p, len, 0.022, 0.075, x, H - 0.022, z, MAT.trim, rot);
  const em = new THREE.Mesh(new THREE.PlaneGeometry(len - 0.02, 0.05), MAT.panel);
  em.rotation.x = Math.PI / 2; em.rotation.z = rot;
  em.position.set(x + Math.sin(rot) * 0, H - 0.024, z);
  p.add(em);
}

/* ══════════════ 가구·비품(고정) ══════════════ */
function furnish(root, fx) {
  kitchenCounter(root);
  tallCabinets(root);
  utilityRoom(root);
  entryRoom(root);
  pantryRoom(root);
  dressRoom(root);
  bathRoom1(root);
  bathRoom2(root);
  balconyRoom(root);

  artWallFinish(root);
  wallPad(root);

  /* 스위치·콘센트 */
  switchPlate(root, 2.62, 1.18, 4.06, 0);
  outlet(root, 2.70, 0.28, 4.06, 0);
  switchPlate(root, 1.60, 1.18, 4.06, 0);
  switchPlate(root, 3.70, 1.18, 4.06, 0);
  switchPlate(root, 5.62, 1.18, 4.36, -Math.PI / 2);
  outlet(root, 5.62, 0.28, 4.60, -Math.PI / 2);
  switchPlate(root, 1.62, 1.18, 6.56, 0);
  switchPlate(root, 2.58, 1.18, 6.56, 0);
  switchPlate(root, 4.50, 1.18, 6.56, 0);
  switchPlate(root, 8.74, 1.18, 6.05, Math.PI / 2);
  outlet(root, 8.74, 0.28, 6.45, Math.PI / 2);
  switchPlate(root, 10.5, 1.18, 5.44, Math.PI);
  outlet(root, 11.9, 0.28, 4.30, -Math.PI / 2);
  outlet(root, 7.90, 0.28, 4.62, Math.PI / 2);
  outlet(root, 6.10, 1.14, 2.02, Math.PI);
  outlet(root, 8.74, 1.10, 3.80, Math.PI / 2);

  /* 천장 조명 */
  ceilingPanel(fx, 6.55, 7.32, 0.94, 0.94);           // 거실
  downlight(fx, 6.85, 6.10);
  downlight(fx, 7.95, 8.55);
  ceilingPanel(fx, 7.35, 3.02, 0.46, 0.46);           // 주방
  downlight(fx, 6.30, 3.66);
  downlight(fx, 7.45, 1.60);
  linearLight(fx, 7.25, 0.95, 0.85);                  // 다용도실
  downlight(fx, 2.30, 4.75);                          // 현관
  downlight(fx, 0.72, 4.55);                          // 팬트리
  downlight(fx, 1.55, 6.08);                          // 복도
  downlight(fx, 3.30, 6.08);
  downlight(fx, 1.15, 7.95);                          // 침실3
  downlight(fx, 3.45, 7.95);                          // 침실2
  downlight(fx, 9.55, 4.55);                          // 욕실2
  downlight(fx, 4.50, 4.75);                          // 욕실1
  ceilingPanel(fx, 10.35, 7.15, 0.60, 0.60);          // 침실1
  downlight(fx, 9.70, 6.30);
  downlight(fx, 11.40, 5.10);                         // 드레스룸
  downlight(fx, 9.55, 9.20);                          // 발코니
  downlight(fx, 11.35, 9.20);                         // 실외기실
}

/* ══════════════ 외부 환경 ══════════════ */
function buildExterior(root) {
  const g = new THREE.Group();
  g.name = 'exterior';

  // 잔디 지면
  const gc = cv(256, 256), gg = gc.getContext('2d');
  gg.fillStyle = '#aeb9a2'; gg.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 4000; i++) {
    gg.fillStyle = `rgba(${rnd() > 0.5 ? '198,206,184' : '124,138,110'},${rr(0.05, 0.18)})`;
    gg.fillRect(rr(0, 256), rr(0, 256), rr(1, 4), rr(2, 7));
  }
  const gt = new THREE.CanvasTexture(gc);
  gt.colorSpace = THREE.SRGBColorSpace;
  gt.wrapS = gt.wrapT = THREE.RepeatWrapping; gt.repeat.set(60, 60);
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(220, 220),
    new THREE.MeshStandardMaterial({ color: 0xffffff, map: gt, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.set(6, -0.33, 6);
  ground.receiveShadow = true;
  g.add(ground);

  // 수목 실루엣
  const mkMat = (canvas, op) => {
    const t = new THREE.CanvasTexture(canvas);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    return new THREE.MeshBasicMaterial({ map: t, transparent: true, opacity: op, depthWrite: false, side: THREE.DoubleSide, fog: true });
  };
  const treeMats = [mkMat(treeTex(0), 0.97), mkMat(treeTex(1), 0.9), mkMat(treeTex(2), 0.8)];
  // 남측 생울타리 (창 밖 정원 경계)
  const hedgeC = cv(512, 256), hg = hedgeC.getContext('2d');
  hg.fillStyle = '#9fae8d'; hg.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 2600; i++) {
    hg.fillStyle = `rgba(${rnd() > 0.5 ? '186,198,168' : '108,124,96'},${rr(0.10, 0.35)})`;
    hg.beginPath();
    hg.ellipse(rr(0, 512), rr(0, 256), rr(3, 10), rr(2, 7), rr(0, 3), 0, 6.283);
    hg.fill();
  }
  const hedgeMat = new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(hedgeC), roughness: 1, color: 0xffffff });
  hedgeMat.map.colorSpace = THREE.SRGBColorSpace;
  hedgeMat.map.wrapS = hedgeMat.map.wrapT = THREE.RepeatWrapping;
  hedgeMat.map.repeat.set(6, 1);
  const hedge = new THREE.Mesh(new THREE.BoxGeometry(60, 1.55, 0.7), hedgeMat);
  hedge.position.set(6, -0.33 + 0.78, 16.5);
  hedge.receiveShadow = true;
  g.add(hedge);

  const spots = [
    // 남측 — 성긴 교목
    [3.6, 17.0, 9.5, 0, 0], [11.8, 21.0, 11.0, 0, 1], [-4.5, 26.0, 10.0, 0, 2],
    [19.0, 27.0, 12.0, 0, 1], [15.0, 32.0, 13.0, 0, 0],
    // 동측 (주방·침실1)
    [19.5, 4.2, 10.0, -Math.PI / 2, 2], [23.0, 10.5, 12.0, -Math.PI / 2, 0],
    // 서측
    [-16.0, 7.0, 11.0, Math.PI / 2, 1],
  ];
  spots.forEach(([x, z, s, rot, m], i) => {
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(s * 1.5, s), treeMats[m]);
    mesh.position.set(x, -0.33 + s / 2, z);
    mesh.rotation.y = rot;
    g.add(mesh);
  });

  // 단지 건물 슬래브
  bx(g, 12.6, 0.30, 10.2, 6.05, -0.32, 4.85, new THREE.MeshStandardMaterial({ color: 0xcfcbc1, roughness: 0.95 }));

  // 거실 창 밖 발코니 난간
  const rz = 9.62, rx0 = 5.05, rx1 = 8.45;
  for (let i = 0; i <= 4; i++) {
    const x = rx0 + (rx1 - rx0) * (i / 4);
    bx(g, 0.042, 1.06, 0.042, x, -0.02, rz, MAT.frame);
  }
  bx(g, rx1 - rx0, 0.05, 0.07, (rx0 + rx1) / 2, 1.01, rz, MAT.frame);
  bx(g, rx1 - rx0, 0.018, 0.045, (rx0 + rx1) / 2, 0.30, rz, MAT.frame);
  const railGlass = new THREE.Mesh(new THREE.PlaneGeometry(rx1 - rx0, 0.95), new THREE.MeshPhysicalMaterial({
    color: 0xdfe8e4, transparent: true, opacity: 0.18, roughness: 0.05, metalness: 0,
    side: THREE.DoubleSide, depthWrite: false,
  }));
  railGlass.position.set((rx0 + rx1) / 2, 0.50, rz);
  g.add(railGlass);

  root.add(g);
  return g;
}

/* 입체 평면도 받침 */
function buildBase(root) {
  const g = new THREE.Group();
  g.name = 'dollbase';
  const mat = new THREE.MeshStandardMaterial({ color: 0xf3f0e9, roughness: 0.95 });
  bx(g, 12.7, 0.10, 10.3, 6.05, -0.12, 4.85, mat);
  // 부드러운 접지 그림자
  const c = cv(256, 256);
  const cg = c.getContext('2d');
  const rg = cg.createRadialGradient(128, 128, 10, 128, 128, 128);
  rg.addColorStop(0, 'rgba(120,112,96,0.20)');
  rg.addColorStop(0.55, 'rgba(120,112,96,0.08)');
  rg.addColorStop(1, 'rgba(120,112,96,0)');
  cg.fillStyle = rg; cg.fillRect(0, 0, 256, 256);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(19, 16),
    new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  sh.rotation.x = -Math.PI / 2;
  sh.position.set(6.05, -0.135, 4.85);
  g.add(sh);
  root.add(g);
  return g;
}

/* ══════════════ 라벨 (입체 평면도) ══════════════ */
function makeLabel(text, sub) {
  const W = 640, Hh = 200;
  const c = cv(W, Hh), g = c.getContext('2d');
  const pad = 26, r = 46, w = W - pad * 2, h = Hh - pad * 2;
  g.shadowColor = 'rgba(40,50,44,0.18)';
  g.shadowBlur = 14; g.shadowOffsetY = 4;
  g.fillStyle = 'rgba(255,255,255,0.96)';
  g.beginPath();
  g.moveTo(pad + r, pad); g.lineTo(pad + w - r, pad); g.quadraticCurveTo(pad + w, pad, pad + w, pad + r);
  g.lineTo(pad + w, pad + h - r); g.quadraticCurveTo(pad + w, pad + h, pad + w - r, pad + h);
  g.lineTo(pad + r, pad + h); g.quadraticCurveTo(pad, pad + h, pad, pad + h - r);
  g.lineTo(pad, pad + r); g.quadraticCurveTo(pad, pad, pad + r, pad);
  g.closePath(); g.fill();
  g.shadowColor = 'transparent';
  g.fillStyle = '#2c342e';
  g.font = '600 62px "Pretendard", "Apple SD Gothic Neo", "Malgun Gothic", sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, W / 2, Hh / 2 + 2);
  if (sub) {
    g.fillStyle = 'rgba(44,52,46,0.45)';
    g.font = '400 28px "Pretendard", sans-serif';
    g.fillText(sub, W / 2, Hh / 2 + 42);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: t, transparent: true, depthTest: false, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(1.45, 0.453, 1);
  sp.renderOrder = 999;
  return sp;
}

/* ══════════════ 조립 ══════════════ */
export function createUnit() {
  const root = new THREE.Group();
  const colliders = [];
  const blockers = [];
  const roomFloors = [];
  const ceilings = [];
  const labels = new THREE.Group();

  /* 바닥 · 천장 · 라벨 */
  for (const r of ROOMS) {
    const [x0, z0, x1, z1] = r.rect;
    const w = x1 - x0, d = z1 - z0;
    const m = r.floor === 'tile'
      ? (r.id === 'balcony' || r.id === 'acroom' ? MAT.tileFloorBal : MAT.tileFloor)
      : MAT.wood;
    const f = planeXZ(w, d, m);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x0 + w / 2, 0, z0 + d / 2);
    f.receiveShadow = true;
    f.userData.roomId = r.id;
    root.add(f);
    roomFloors.push(f);

    const c = bx(root, w, 0.06, d, x0 + w / 2, H, z0 + d / 2, MAT.ceil);
    c.castShadow = false;
    ceilings.push(c);

    const sp = makeLabel(r.name, r.en);
    const [lx, lz] = r.label || [x0 + w / 2, z0 + d / 2];
    sp.position.set(lx, 1.72, lz);
    sp.userData.roomId = r.id;
    labels.add(sp);
  }
  /* 공간 정의에 없는 통로 바닥·천장 보완 (주방 ↔ 거실 연결부) */
  for (const [x0, z0, x1, z1] of [[5.75, 4.00, 8.80, 5.50]]) {
    const w = x1 - x0, d = z1 - z0;
    const f = planeXZ(w, d, MAT.wood);
    f.rotation.x = -Math.PI / 2;
    f.position.set(x0 + w / 2, 0, z0 + d / 2);
    f.receiveShadow = true;
    root.add(f);
    roomFloors.push(f);
    const c = bx(root, w, 0.06, d, x0 + w / 2, H, z0 + d / 2, MAT.ceil);
    c.castShadow = false;
    ceilings.push(c);
  }

  labels.visible = false;
  root.add(labels);

  for (const w of WALLS) addWall(root, w, colliders);

  /* 샤프트 */
  for (const s of SOLIDS) {
    const [x0, z0, x1, z1] = s.rect;
    bx(root, x1 - x0, H, z1 - z0, (x0 + x1) / 2, 0, (z0 + z1) / 2, MAT.shaft);
    bx(root, x1 - x0 + 0.02, 0.012, z1 - z0 + 0.02, (x0 + x1) / 2, 0, (z0 + z1) / 2, MAT.kick);
    for (const [a, b, c, d] of [[x0, z0, x1, z0], [x1, z0, x1, z1], [x1, z1, x0, z1], [x0, z1, x0, z0]]) {
      colliders.push({ x1: a, z1: b, x2: c, z2: d, t: 0.02 });
    }
    blockers.push([x0, z0, x1, z1]);
  }

  const fx = new THREE.Group();
  fx.name = 'fixtures';
  root.add(fx);
  furnish(root, fx);

  /* 가구 충돌체 */
  const furnitureBlocks = [
    [6.64, 1.96, 8.11, 2.54],    // 주방 북측 카운터
    [8.11, 1.96, 8.69, 4.00],    // 주방 동측 카운터
    [7.08, 3.44, 8.11, 4.00],    // 주방 남측 카운터
    [5.83, 3.16, 6.43, 5.44],    // 냉장고장·키큰장
    [8.10, 0.40, 8.68, 1.64],    // 다용도실 개수대
    [6.10, 0.05, 7.36, 0.43],    // 다용도실 선반
    [2.96, 4.02, 3.50, 4.64],    // 현관 신발장
    [0.13, 4.10, 0.47, 4.64],    // 팬트리 선반
    [11.56, 3.58, 12.00, 4.90],  // 드레스룸 동측 수납
    [10.46, 3.62, 11.74, 4.04],  // 드레스룸 북측 수납
    [10.38, 4.62, 10.82, 5.42],  // 화장대
    [3.66, 4.16, 4.94, 4.74],    // 욕실1 욕조
    [4.96, 4.74, 5.40, 5.20],    // 욕실1 양변기
    [3.66, 5.06, 4.14, 5.46],    // 욕실1 세면대
    [9.66, 3.70, 10.30, 4.88],   // 욕실2 샤워
    [8.90, 3.74, 9.22, 4.28],    // 욕실2 양변기
    [9.40, 5.06, 9.84, 5.46],    // 욕실2 세면대
    [11.05, 8.88, 11.95, 9.24],  // 실외기실
  ];
  for (const b of furnitureBlocks) blockers.push(b);

  const exterior = buildExterior(root);
  const dollbase = buildBase(root);
  dollbase.visible = false;

  return { root, colliders, blockers, roomFloors, ceilings, labels, exterior, dollbase, fixtures: fx };
}
