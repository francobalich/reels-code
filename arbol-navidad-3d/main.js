// Árbol de Navidad 3D hecho con caracteres + gestos de mano con MediaPipe.
//   ✋ mano abierta   → fondo negro + árbol 3D
//   ☝️ índice arriba  → regalos debajo del árbol
//   ✊ puño           → "FELIZ NAVIDAD"
// Teclado: Espacio/→ avanzar · R reiniciar · H ocultar HUD · F pantalla completa

import * as sound from "./audio.js";

const MP_VERSION = "0.10.14";
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

// ---------------------------------------------------------------- utils
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const mod = (a, n) => ((a % n) + n) % n;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function easeOutBounce(x) {
  const n1 = 7.5625, d1 = 2.75;
  if (x < 1 / d1) return n1 * x * x;
  if (x < 2 / d1) return n1 * (x -= 1.5 / d1) * x + 0.75;
  if (x < 2.5 / d1) return n1 * (x -= 2.25 / d1) * x + 0.9375;
  return n1 * (x -= 2.625 / d1) * x + 0.984375;
}
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2026);
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };

// ---------------------------------------------------------------- paletas
const LV = 24;
const pal = (h, s, l0, l1) =>
  Array.from({ length: LV }, (_, i) => `hsl(${h},${s}%,${(l0 + ((l1 - l0) * i) / (LV - 1)).toFixed(1)}%)`);
const P = {
  green: pal(135, 72, 9, 56), green2: pal(150, 60, 10, 48),
  gold: pal(45, 95, 22, 72), red: pal(355, 88, 20, 62), blue: pal(215, 90, 26, 68),
  silver: pal(210, 18, 32, 92), purple: pal(285, 70, 26, 70), pink: pal(330, 85, 32, 76),
  brown: pal(25, 55, 12, 38), white: pal(205, 30, 22, 100), spark: pal(50, 100, 70, 100),
  yellow: pal(55, 85, 18, 68), lime: pal(80, 70, 16, 58), tgreen: pal(120, 60, 13, 52),
  orange: pal(25, 90, 22, 60), dash: pal(210, 10, 18, 55),
};
// caracteres "densos" al estilo del reel de referencia
const FCH = "x%&@#*vVwW^~o0=+X";
const GCH = "#%X+=*x&";
const pick = (str) => str[(rand() * str.length) | 0];
// color del follaje según altura: amarillo arriba → verde abajo, con motas rojas/naranjas
function foliagePal(t) {
  const r = rand();
  if (r < 0.05) return P.red;
  if (r < 0.09) return P.orange;
  const k = t + (rand() - 0.5) * 0.35;
  return k > 0.72 ? P.yellow : k > 0.42 ? P.lime : P.tgreen;
}
const lvl = (v) => clamp((v * (LV - 1)) | 0, 0, LV - 1);
const RAMP = ".:-=+*#%@";
const ORAMP = ".oO0@";

// ---------------------------------------------------------------- geometría
const FOL = 0, GAR = 1, LIGHT = 2, ORN = 3, TRUNK = 4, FLOOR = 5, GIFT = 6;
const R = 0.75, Y0 = -0.75, TH = 1.85, SY = Y0 + TH + 0.1;
const treeRadius = (t) => {
  const tiers = 5, tp = t * tiers, loc = tp - Math.floor(tp);
  return R * (1 - t) * (0.86 + 0.14 * (1 - loc)) + 0.015;
};
const pts = [];
const add = (o) => pts.push(o);

// follaje (superficie + relleno interior para que no se vea a través)
for (let i = 0; i < 20000; i++) {
  const t = 1 - Math.sqrt(rand());
  const a = rand() * Math.PI * 2;
  const inner = i >= 16000;
  const r = treeRadius(t) * (inner ? Math.sqrt(rand()) * 0.85 : 0.82 + 0.18 * rand());
  const [nx, ny, nz] = norm(Math.cos(a), 0.55, Math.sin(a));
  add({ x: Math.cos(a) * r, y: Y0 + t * TH, z: Math.sin(a) * r, nx, ny, nz, type: FOL, h: t,
        ph: rand(), pal: foliagePal(t), ch: pick(FCH), dim: inner ? 0.35 : 1 });
}
// guirnalda dorada
for (let i = 0, N = 1800; i < N; i++) {
  const s = i / N, t = 0.04 + s * 0.86, a = s * Math.PI * 2 * 5;
  const r = treeRadius(t) + 0.03;
  const [nx, ny, nz] = norm(Math.cos(a), 0.3, Math.sin(a));
  add({ x: Math.cos(a) * r, y: Y0 + t * TH, z: Math.sin(a) * r, nx, ny, nz, type: GAR, h: t, ph: s, pal: P.gold });
}
// luces de colores
{
  const lp = [P.red, P.gold, P.blue, P.pink, P.white];
  for (let i = 0, N = 90; i < N; i++) {
    const s = i / N, t = 0.06 + s * 0.84, a = s * Math.PI * 2 * 4 + Math.PI;
    const r = treeRadius(t) + 0.035;
    const [nx, ny, nz] = norm(Math.cos(a), 0.2, Math.sin(a));
    for (let k = 0; k < 8; k++) {
      add({ x: Math.cos(a) * r + (rand() - 0.5) * 0.03, y: Y0 + t * TH + (rand() - 0.5) * 0.03,
            z: Math.sin(a) * r + (rand() - 0.5) * 0.03, nx, ny, nz, type: LIGHT, h: t, ph: (i * 0.37) % 1, pal: lp[i % lp.length] });
    }
  }
}
// bolas
{
  const op = [P.red, P.gold, P.blue, P.silver, P.purple, P.red, P.pink];
  for (let i = 0; i < 36; i++) {
    const t = 0.05 + rand() * 0.78, a = rand() * Math.PI * 2;
    const r = treeRadius(t) + 0.02;
    const cx = Math.cos(a) * r, cz = Math.sin(a) * r, cy = Y0 + t * TH - 0.02;
    const rad = 0.05 + rand() * 0.03, pl = op[i % op.length];
    for (let k = 0; k < 110; k++) {
      const u = rand() * 2 - 1, th = rand() * Math.PI * 2, sq = Math.sqrt(1 - u * u);
      const nx = sq * Math.cos(th), ny = u, nz = sq * Math.sin(th);
      add({ x: cx + nx * rad, y: cy + ny * rad, z: cz + nz * rad, nx, ny, nz, type: ORN, h: t, ph: rand(), pal: pl });
    }
  }
}
// tronco
for (let i = 0; i < 1500; i++) {
  const a = rand() * Math.PI * 2;
  add({ x: Math.cos(a) * 0.1, y: -1 + rand() * 0.27, z: Math.sin(a) * 0.1, nx: Math.cos(a), ny: 0, nz: Math.sin(a),
        type: TRUNK, h: 0, ph: rand(), pal: P.brown });
}
// piso nevado
for (let i = 0; i < 5000; i++) {
  const a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * 1.45;
  add({ x: Math.cos(a) * r, y: -1, z: Math.sin(a) * r, nx: 0, ny: 1, nz: 0, type: FLOOR, h: 0, ph: r / 1.45, pal: P.white, tw: rand() });
}
// regalos
const GIFTS = [
  { a: 4.75, r: 0.9, w: 0.32, h: 0.26, d: 0.3, pal: P.red, rib: P.gold, yaw: 0.3 },
  { a: 0.5, r: 0.95, w: 0.24, h: 0.34, d: 0.24, pal: P.blue, rib: P.silver, yaw: -0.2 },
  { a: 2.4, r: 0.92, w: 0.36, h: 0.22, d: 0.28, pal: P.gold, rib: P.red, yaw: 0.6 },
  { a: 3.6, r: 0.95, w: 0.28, h: 0.28, d: 0.28, pal: P.purple, rib: P.gold, yaw: 0.1 },
  { a: 5.7, r: 0.98, w: 0.26, h: 0.24, d: 0.3, pal: P.pink, rib: P.white, yaw: -0.4 },
];
GIFTS.forEach((g, gi) => {
  const gx = Math.cos(g.a) * g.r, gz = Math.sin(g.a) * g.r;
  const cy = Math.cos(g.yaw), sy = Math.sin(g.yaw);
  const step = 0.016, rw = 0.03, hw = g.w / 2, hd = g.d / 2;
  const push = (lx, ly, lz, nx, ny, nz, rib) => {
    add({ x: gx + lx * cy - lz * sy, y: -1 + ly, z: gz + lx * sy + lz * cy,
          nx: nx * cy - nz * sy, ny, nz: nx * sy + nz * cy, type: GIFT, h: 0, ph: rand(),
          pal: rib ? g.rib : g.pal, g: gi, rib, ch: rib ? pick("+x=") : pick(GCH) });
  };
  for (let u = -hw; u <= hw; u += step) for (let v = -hd; v <= hd; v += step)
    push(u, g.h, v, 0, 1, 0, Math.abs(u) < rw || Math.abs(v) < rw);
  for (let v = -hd; v <= hd; v += step) for (let y = 0; y <= g.h; y += step) {
    push(hw, y, v, 1, 0, 0, Math.abs(v) < rw);
    push(-hw, y, v, -1, 0, 0, Math.abs(v) < rw);
  }
  for (let u = -hw; u <= hw; u += step) for (let y = 0; y <= g.h; y += step) {
    push(u, y, hd, 0, 0, 1, Math.abs(u) < rw);
    push(u, y, -hd, 0, 0, -1, Math.abs(u) < rw);
  }
  for (const s of [-1, 1]) for (let i = 0; i < 160; i++) { // moño
    const th = rand() * Math.PI * 2;
    push(s * (0.045 + 0.04 * Math.cos(th)), g.h + 0.04 + 0.035 * Math.sin(th), (rand() - 0.5) * 0.02,
         s * Math.cos(th) * 0.6, Math.sin(th), -0.5, true);
  }
});
// estrella (billboard, siempre de frente)
const starPts = [];
for (let i = 0; i < 1600; i++) {
  const th = rand() * Math.PI * 2, seg = Math.PI / 5;
  const k = mod(th - Math.PI / 2, 2 * seg) / seg;
  const f = k < 1 ? k : 2 - k;
  const rr = 0.17 * (1 - f) + 0.07 * f;
  const rho = Math.sqrt(rand()) * rr;
  starPts.push({ x: Math.cos(th) * rho, y: Math.sin(th) * rho, ph: rho / 0.17 });
}

// ---------------------------------------------------------------- canvas
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const layer = document.createElement("canvas");
const lctx = layer.getContext("2d");
const bloom = document.createElement("canvas");
const bctx = bloom.getContext("2d");
const video = document.getElementById("cam");
const hud = document.getElementById("hud");

// Lienzo fijo 1080×1920 (9:16, formato reel). Se escala para entrar en la ventana
// sin deformarse; lo que queda afuera es el fondo de la página (no se graba).
const SW = 1080, SH = 1920, MARGIN = 56;
const CAM_WIDTH = 0.72, CAM_MAX_H = 0.3; // tamaño de la cámara: % del ancho y alto máximo del lienzo
const W = SW, H = SH;
let fontSize, cellW, cellH, cols, rows, zbuf, chars, colors, font;
let cam = { x: MARGIN, y: MARGIN, w: SW - 2 * MARGIN, h: ((SW - 2 * MARGIN) * 9) / 16 };
let regionTop = 0; // donde empieza la zona del árbol (debajo de la cámara)

// el marco de la cámara copia la proporción real del video: nunca se estira
function layoutCam() {
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
  let w = SW * CAM_WIDTH, h = (w * vh) / vw;
  const maxH = SH * CAM_MAX_H;
  if (h > maxH) { h = maxH; w = (h * vw) / vh; }
  cam = { x: (SW - w) / 2, y: MARGIN, w, h };
  regionTop = camOn ? cam.y + cam.h + MARGIN * 0.4 : 0;
  buildMessage();
}
function setupStage() {
  for (const c of [canvas, layer]) { c.width = SW; c.height = SH; }
  bloom.width = SW / 4; bloom.height = SH / 4;
  fontSize = 14; cellH = fontSize; cellW = fontSize * 0.62;
  cols = Math.ceil(W / cellW); rows = Math.ceil(H / cellH);
  zbuf = new Float32Array(cols * rows);
  chars = new Array(cols * rows).fill(null);
  colors = new Array(cols * rows).fill(null);
  font = `${fontSize}px Menlo, "SF Mono", "Courier New", monospace`;
  layoutCam();
}
function fit() {
  const s = Math.min(innerWidth / SW, innerHeight / SH);
  canvas.style.width = `${Math.floor(SW * s)}px`;
  canvas.style.height = `${Math.floor(SH * s)}px`;
}

// ---------------------------------------------------------------- mensaje ASCII
let msgCells = [];
function buildMessage() {
  const lines = ["FELIZ", "NAVIDAD"];
  const top = Math.round(regionTop / cellH) + 1, regionH = Math.round(((H - regionTop) / cellH) * 0.2);
  const k = cellH / cellW;
  const off = document.createElement("canvas");
  off.width = cols; off.height = regionH;
  const o = off.getContext("2d", { willReadFrequently: true });
  const fam = '"Arial Black", "Helvetica Neue", Impact, sans-serif';
  o.font = `900 100px ${fam}`;
  const maxW = Math.max(...lines.map((l) => o.measureText(l).width));
  const F = Math.min(regionH / (lines.length * 0.95), (cols * 0.9) / ((maxW / 100) * k * 1.06));
  o.font = `900 ${F}px ${fam}`;
  if ("letterSpacing" in o) o.letterSpacing = `${(F * 0.06).toFixed(1)}px`;
  o.fillStyle = "#fff"; o.textAlign = "center"; o.textBaseline = "middle";
  lines.forEach((line, i) => {
    o.save();
    o.translate(cols / 2, regionH / 2 + (i - (lines.length - 1) / 2) * F * 0.95);
    o.scale(k, 1);
    o.fillText(line, 0, 0);
    o.restore();
  });
  const data = o.getImageData(0, 0, cols, regionH).data;
  const filled = (c, r) => c >= 0 && r >= 0 && c < cols && r < regionH && data[(r * cols + c) * 4 + 3] > 110;
  const r2 = mulberry32(7);
  msgCells = [];
  for (let r = 0; r < regionH; r++) for (let c = 0; c < cols; c++) {
    if (!filled(c, r)) continue;
    const edge = !filled(c - 1, r) || !filled(c + 1, r) || !filled(c, r - 1) || !filled(c, r + 1);
    msgCells.push({ c, r: r + top, edge, d: (c / cols) * 0.8 + r2() * 0.35, tw: r2(), ch: "@%&#X"[(r2() * 5) | 0] });
  }
}

// ---------------------------------------------------------------- estado
let stage = 0;          // 0 cámara · 1 árbol · 2 regalos · 3 mensaje
let treeStart = 0, giftStart = 0, msgStart = 0;
let origin = { x: 0, y: 0 };
let rot = 0, layoutT = 0, starBurstDone = false;
const giftOffset = new Float32Array(GIFTS.length);
const giftLanded = new Array(GIFTS.length).fill(false);
const GIFT_ORDER = [0, 1, 2, 3, 4];

function startTree(p) {
  if (stage !== 0) return;
  stage = 1; treeStart = performance.now(); origin = p; starBurstDone = false;
  burst(p.x, p.y, 50, [P.yellow, P.lime, P.spark, P.white]);
  sound.sfxTree(); sound.startMusic();
}
function startGifts() { if (stage === 1) { stage = 2; giftStart = performance.now(); giftLanded.fill(false); } }
function startMessage() {
  if (stage !== 2) return;
  stage = 3; msgStart = performance.now();
  sound.sfxMessage();
  for (let i = 0; i < 6; i++) setTimeout(() => burst(W * (0.15 + 0.14 * i), regionTop + (H - regionTop) * 0.1, 40), i * 140);
}
function reset() { sound.stopMusic(); spinVel = 0; stage = 0; treeStart = giftStart = msgStart = 0; particles.length = 0; layoutT = 0; }
function advance() {
  if (stage === 0) startTree({ x: W / 2, y: regionTop + (H - regionTop) / 2 });
  else if (stage === 1) startGifts();
  else if (stage === 2) startMessage();
}

// ---------------------------------------------------------------- partículas y nieve
const particles = [];
const SPARK_CH = "*+.x'";
function burst(x, y, n, pals = [P.gold, P.red, P.spark, P.white, P.green]) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, v = 120 + rand() * 380;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1, dec: 0.5 + rand() * 0.6,
                     ch: SPARK_CH[(rand() * SPARK_CH.length) | 0], pal: pals[(rand() * pals.length) | 0] });
  }
}
const flakes = Array.from({ length: 260 }, () => ({ x: rand(), y: rand(), v: 0.004 + rand() * 0.012,
  sway: rand() * 6.28, ch: rand() < 0.62 ? "+" : rand() < 0.6 ? "*" : ".", b: 0.4 + rand() * 0.5 }));

// ---------------------------------------------------------------- render
const D = 7, TILT = 0.22;
const L = norm(-0.45, 0.55, -0.7);
let starScreen = null;
let statChars = 0, statRot = 0, statT = 0, showStats = true;
const LIGHT_COUNT = 90;

function put(col, row, depth, ch, color) {
  if (col < 0 || row < 0 || col >= cols || row >= rows) return;
  const idx = row * cols + col;
  if (depth >= zbuf[idx]) return;
  zbuf[idx] = depth; chars[idx] = ch; colors[idx] = color;
}

function renderScene(now, dt) {
  zbuf.fill(1e9); chars.fill(null);
  const tt = (now - treeStart) / 1000;
  const reveal = easeInOut(clamp((tt - 0.3) / 2.4, 0, 1)) * 1.1;
  const speed = 0.45 + 4 * Math.pow(1 - clamp(tt / 2.8, 0, 1), 2);
  rot += dt * (speed + spinVel);
  spinVel *= Math.exp(-dt * 1.8); // la inercia se va frenando
  const grow = 0.85 + 0.15 * easeOutCubic(clamp(tt / 2.6, 0, 1));

  layoutT += ((stage === 3 ? 1 : 0) - layoutT) * Math.min(1, dt * 2.2);
  const RH = H - regionTop;
  const top = regionTop + lerp(0.04, 0.25, layoutT) * RH, bottom = regionTop + 0.9 * RH;
  let scale = (bottom - top) / 2.65;
  scale = Math.min(scale, (W * 0.95) / 2.5);
  const cx = W / 2;
  const cyS = top + (bottom - top - 2.65 * scale) / 2 + 1.37 * scale;
  scale *= grow;

  // regalos: caída con rebote
  for (let i = 0; i < GIFTS.length; i++) {
    if (stage < 2) { giftOffset[i] = Infinity; continue; }
    const t = (now - giftStart) / 1000 - GIFT_ORDER[i] * 0.25;
    if (t < 0) { giftOffset[i] = Infinity; continue; }
    const p = clamp(t / 0.8, 0, 1);
    giftOffset[i] = (1 - easeOutBounce(p)) * 2.2;
  }

  const ca = Math.cos(rot), sa = Math.sin(rot), ct = Math.cos(TILT), st = Math.sin(TILT);
  const t3 = now * 0.001;
  const active = stage > 0;
  for (let i = 0; active && i < pts.length; i++) {
    const p = pts[i];
    let y = p.y;
    if (p.type === GIFT) { const o = giftOffset[p.g]; if (o === Infinity) continue; y += o; }
    else if (p.type === FLOOR) { if (p.ph > reveal * 3) continue; }
    else if (p.type !== TRUNK && p.h > reveal) continue;

    const xr = p.x * ca + p.z * sa, zr = -p.x * sa + p.z * ca;
    const yr = y * ct + zr * st, zz = -y * st + zr * ct;
    const zc = zz + D, s = (D / zc) * scale;
    const col = ((cx + xr * s) / cellW) | 0, row = ((cyS - yr * s) / cellH) | 0;
    if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
    const idx = row * cols + col;
    if (zc >= zbuf[idx]) continue;

    const nxr = p.nx * ca + p.nz * sa, nzr = -p.nx * sa + p.nz * ca;
    const nyr = p.ny * ct + nzr * st, nzz = -p.ny * st + nzr * ct;
    const b = Math.max(0, nxr * L[0] + nyr * L[1] + nzz * L[2]);
    const fog = clamp(1 - (zc - (D - 1)) * 0.25, 0.45, 1);
    let ch, color;

    // frente de crecimiento: chispas
    if (p.type !== FLOOR && p.type !== TRUNK && p.type !== GIFT && reveal < 1.08 && reveal - p.h < 0.05) {
      ch = "*"; color = P.spark[LV - 1 - ((p.ph * 6) | 0)];
    } else switch (p.type) {
      case FOL: {
        const v = (0.22 + 0.78 * b * fog) * p.dim;
        if (p.dim === 1 && rand() < 0.0015) p.ch = pick(FCH); // los caracteres "mutan" de a poco
        ch = v < 0.3 ? (v < 0.18 ? "." : "-") : v < 0.42 ? (p.ph < 0.5 ? ":" : "~") : p.ch;
        color = p.pal[lvl(v)];
        if (p.dim === 1 && Math.sin(t3 * 4 + p.ph * 900) > 0.997) { ch = "*"; color = P.spark[LV - 1]; }
        break;
      }
      case GAR: {
        const sh = 0.55 + 0.45 * Math.sin(t3 * 5 - p.ph * 60);
        const v = clamp((0.35 + 0.65 * b) * sh * fog + 0.1, 0, 1);
        ch = v > 0.7 ? "*" : v > 0.45 ? "~" : "-"; color = P.gold[lvl(v)];
        break;
      }
      case LIGHT: {
        const on = Math.sin(t3 * 3 + p.ph * 12.56) > -0.1;
        ch = on ? "O" : "o"; color = p.pal[on ? LV - 1 : 6];
        break;
      }
      case ORN: {
        const v = 0.15 + 0.85 * b * fog;
        if (b > 0.94) { ch = "*"; color = P.white[LV - 1]; }
        else { ch = ORAMP[clamp((v * 5) | 0, 0, 4)]; color = p.pal[lvl(v)]; }
        break;
      }
      case TRUNK: {
        const v = 0.2 + 0.8 * b;
        ch = v > 0.6 ? "#" : "|"; color = P.brown[lvl(v)];
        break;
      }
      case FLOOR: {
        const v = (0.35 + 0.45 * (1 - p.ph)) * fog;
        const tw = Math.sin(t3 * 2 + p.tw * 300) > 0.99;
        ch = tw ? "*" : p.tw < 0.8 ? "-" : "."; color = tw ? P.white[LV - 1] : P.dash[lvl(v)];
        break;
      }
      case GIFT: {
        const v = 0.15 + 0.85 * b * fog;
        if (rand() < 0.002) p.ch = p.rib ? pick("+x=") : pick(GCH);
        ch = p.ch; color = p.pal[lvl(v)];
        break;
      }
    }
    zbuf[idx] = zc; chars[idx] = ch; colors[idx] = color;
  }

  // aterrizaje de regalos → pequeña explosión de chispas
  if (stage >= 2) for (let i = 0; i < GIFTS.length; i++) {
    if (!giftLanded[i] && giftOffset[i] === 0) {
      giftLanded[i] = true;
      const g = GIFTS[i];
      const gx = Math.cos(g.a) * g.r, gz = Math.sin(g.a) * g.r;
      const xr = gx * ca + gz * sa, zr = -gx * sa + gz * ca;
      const yr = -1 * ct + zr * st, zz = 1 * st + zr * ct, s = (D / (zz + D)) * scale;
      burst(cx + xr * s, cyS - yr * s, 18, [g.pal, g.rib, P.spark]);
      sound.sfxGift();
    }
  }

  // estrella
  const starS = easeOutBack(clamp((tt - 2.5) / 0.6, 0, 1));
  starScreen = null;
  if (active && starS > 0) {
    const yr = SY * ct, zc = -SY * st + D, s = (D / zc) * scale;
    const scx = cx, scy = cyS - yr * s;
    const pulse = 1 + 0.07 * Math.sin(now * 0.004);
    starScreen = { x: scx, y: scy, r: s * starS };
    for (const p of starPts) {
      const px = scx + p.x * s * starS * pulse, py = scy - p.y * s * starS * pulse;
      const v = 1 - p.ph * 0.5 + 0.1 * Math.sin(now * 0.006 + p.ph * 10);
      put((px / cellW) | 0, (py / cellH) | 0, zc - 1, p.ph < 0.3 ? "@" : p.ph < 0.65 ? "#" : "*",
          p.ph < 0.3 ? P.spark[LV - 1] : P.gold[lvl(v)]);
    }
    if (!starBurstDone && starS > 0.6) { starBurstDone = true; burst(scx, scy, 70, [P.gold, P.spark, P.white]); }
  }

  // mensaje
  if (stage === 3) {
    const mt = (now - msgStart) / 1000;
    const SCR = "!@#$%&*+=?<>/";
    for (const m of msgCells) {
      if (mt < m.d) continue;
      const idx = m.r * cols + m.c;
      if (idx < 0 || idx >= chars.length) continue;
      let ch, color;
      if (mt < m.d + 0.35) { ch = SCR[(Math.random() * SCR.length) | 0]; color = P.white[LV - 3]; }
      else {
        const stripe = Math.sin(m.c * 0.35 + m.r * 0.7 - now * 0.004) > 0;
        const glint = Math.sin(now * 0.003 + m.tw * 200) > 0.992;
        ch = glint ? "*" : m.edge ? "#" : m.ch;
        color = glint ? P.white[LV - 1] : m.edge ? P.spark[LV - 4] : stripe ? P.red[LV - 3] : P.gold[LV - 4];
      }
      zbuf[idx] = -1; chars[idx] = ch; colors[idx] = color;
    }
  }

  // subtítulo tipeado bajo el árbol (como "M E R R Y  C H R I S T M A S")
  if (stage === 3) {
    const SUB = "F E L I Z   N A V I D A D";
    const mt = (now - msgStart) / 1000;
    const shown = Math.min(SUB.length, Math.floor(Math.max(0, mt - 0.6) * 14));
    const row = clamp(((cyS + 1.42 * scale) / cellH) | 0, 0, rows - 2);
    const c0 = ((cols - SUB.length) / 2) | 0;
    const tints = [P.tgreen, P.red, P.yellow];
    for (let i = 0; i < shown; i++) {
      if (SUB[i] === " ") continue;
      const idx = row * cols + c0 + i;
      const pl = tints[((i >> 1) + ((t3 * 1.5) | 0)) % 3];
      zbuf[idx] = -1; chars[idx] = SUB[i]; colors[idx] = pl[lvl(0.85 + 0.15 * Math.sin(t3 * 5 + i))];
    }
    if (shown < SUB.length && Math.sin(t3 * 18) > 0) {
      const idx = row * cols + c0 + shown; zbuf[idx] = -1; chars[idx] = "_"; colors[idx] = P.white[LV - 1];
    }
  }
  statChars = 0;
  for (let i = 0; i < chars.length; i++) if (chars[i] !== null) statChars++;
  statRot = ((rot * 180) / Math.PI) % 360; statT = tt;

  // dibujar celdas agrupadas por color
  lctx.clearRect(0, 0, W, H);
  lctx.font = font; lctx.textBaseline = "top";
  const buckets = new Map();
  for (let i = 0; i < chars.length; i++) {
    if (chars[i] === null) continue;
    let arr = buckets.get(colors[i]);
    if (!arr) buckets.set(colors[i], (arr = []));
    arr.push(i);
  }
  for (const [color, arr] of buckets) {
    lctx.fillStyle = color;
    for (const i of arr) lctx.fillText(chars[i], (i % cols) * cellW, ((i / cols) | 0) * cellH);
  }

  // nieve
  for (const f of flakes) {
    f.y += f.v * dt; if (f.y > 1.02) { f.y = -0.02; f.x = rand(); }
    const tw = 0.65 + 0.35 * Math.sin(t3 * 1.5 + f.sway * 7);
    lctx.fillStyle = P.white[lvl(f.b * tw)];
    lctx.fillText(f.ch, Math.round((f.x * W) / cellW) * cellW, Math.round((f.y * H) / cellH) * cellH);
  }
  // datos técnicos estilo terminal
  if (showStats && active) {
    lctx.fillStyle = P.dash[LV - 6];
    const x0 = cellW, yb = H - cellH * 4.5;
    lctx.fillText(`rotation ${statRot.toFixed(2)}°`, x0, yb);
    lctx.fillText(`lights   ${LIGHT_COUNT}`, x0, yb + cellH * 1.2);
    lctx.fillText(`chars    ${statChars.toLocaleString("en-US")}`, x0, yb + cellH * 2.4);
    lctx.fillStyle = P.orange[LV - 6];
    const tl = `t ${statT.toFixed(1)}`;
    lctx.fillText(tl, W - cellW * (tl.length + 1), regionTop + cellH * 0.5);
  }
}

function drawParticles(dt) {
  ctx.font = font; ctx.textBaseline = "top";
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.vy += 420 * dt; p.vx *= 0.985; p.x += p.vx * dt; p.y += p.vy * dt; p.life -= p.dec * dt;
    if (p.life <= 0 || p.y > H + 20) { particles.splice(i, 1); continue; }
    ctx.fillStyle = p.pal[lvl(p.life)];
    ctx.fillText(p.ch, p.x, p.y);
  }
}

// ---------------------------------------------------------------- cámara con marco
let showLandmarks = true, lastLm = null;
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
function roundRect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function drawCamera() {
  if (!camOn) return;
  const { x, y, w, h } = cam, r = 28;
  ctx.save();
  roundRect(x, y, w, h, r); ctx.clip();
  if (video.videoWidth) {
    ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1); // espejo
    ctx.drawImage(video, 0, 0, w, h);                       // misma proporción que el video
    ctx.restore();
  } else {
    ctx.fillStyle = "#0b100c"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = P.dash[LV - 8]; ctx.font = "30px Menlo, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("esperando cámara…", x + w / 2, y + h / 2);
    ctx.textAlign = "left";
  }
  if (showLandmarks && lastLm) {
    const px = (p) => x + (1 - p.x) * w, py = (p) => y + p.y * h;
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(124,252,154,0.9)"; ctx.shadowBlur = 14;
    ctx.strokeStyle = "rgba(124,252,154,0.9)"; ctx.lineWidth = 4;
    for (const [a, b] of BONES) { ctx.beginPath(); ctx.moveTo(px(lastLm[a]), py(lastLm[a])); ctx.lineTo(px(lastLm[b]), py(lastLm[b])); ctx.stroke(); }
    ctx.shadowColor = "rgba(255,213,74,0.9)";
    lastLm.forEach((p, i) => {
      const tip = i === 4 || i === 8 || i === 12 || i === 16 || i === 20;
      ctx.fillStyle = tip ? "#fff3b0" : "#FFD54A";
      ctx.beginPath(); ctx.arc(px(p), py(p), tip ? 9 : 5, 0, Math.PI * 2); ctx.fill();
      if (tip) { ctx.strokeStyle = "rgba(255,213,74,0.6)"; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px(p), py(p), 15, 0, Math.PI * 2); ctx.stroke(); }
    });
    ctx.shadowBlur = 0;
  }
  // gesto detectado (estilo terminal), abajo a la izquierda del marco
  if (showLandmarks && gestureName) {
    ctx.font = "22px Menlo, monospace"; ctx.textBaseline = "middle";
    const txt = `gesture: ${GESTURE_TXT[gestureName] || gestureName} ${gestureScore.toFixed(2)}`;
    const tw = ctx.measureText(txt).width + 32;
    roundRect(x + 18, y + h - 58, tw, 40, 20); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
    ctx.fillStyle = "#7CFC9A"; ctx.fillText(txt, x + 34, y + h - 37);
  }
  ctx.restore();
  // marco
  ctx.save();
  roundRect(x, y, w, h, r);
  ctx.strokeStyle = "rgba(124,252,154,0.55)"; ctx.lineWidth = 3;
  ctx.shadowColor = "rgba(124,252,154,0.6)"; ctx.shadowBlur = 18; ctx.stroke();
  ctx.restore();
  // etiqueta estilo terminal
  ctx.save();
  ctx.font = "22px Menlo, monospace"; ctx.textBaseline = "middle";
  const lw = ctx.measureText("cam_01").width + 62;
  roundRect(x + 18, y + 18, lw, 40, 20); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
  ctx.fillStyle = Math.sin(performance.now() * 0.005) > -0.3 ? "#ff5a5a" : "#5a2020";
  ctx.beginPath(); ctx.arc(x + 40, y + 38, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d6e8d6"; ctx.fillText("cam_01", x + 58, y + 39);
  ctx.restore();
}

function toScreen(lm) { // landmark → posición dentro del marco de la cámara
  if (!camOn) return { x: W / 2, y: H / 2 };
  return { x: cam.x + (1 - lm.x) * cam.w, y: cam.y + lm.y * cam.h };
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  detect(now);

  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  // el espacio (fondo negro + estrellas) siempre está; el árbol aparece encima
  renderScene(now, dt);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  if (starScreen) {
    const g = ctx.createRadialGradient(starScreen.x, starScreen.y, 0, starScreen.x, starScreen.y, starScreen.r * 0.9);
    g.addColorStop(0, "rgba(255,210,90,0.16)"); g.addColorStop(1, "rgba(255,210,90,0)");
    ctx.fillStyle = g; ctx.fillRect(starScreen.x - W, starScreen.y - H, W * 2, H * 2);
  }
  // bloom barato: capa reducida + desenfoque
  bctx.clearRect(0, 0, bloom.width, bloom.height);
  bctx.filter = "blur(2px)";
  bctx.drawImage(layer, 0, 0, bloom.width, bloom.height);
  bctx.filter = "none";
  ctx.globalAlpha = 0.4; ctx.drawImage(bloom, 0, 0, W, H);
  ctx.globalAlpha = 1; ctx.drawImage(layer, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  drawCamera();
  drawParticles(dt);
  updateHud(now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- MediaPipe
let camError = "", recognizer = null, lastVideoTime = -1, status = "Iniciando…", gestureLabel = "—", hudOn = true, camOn = true;
let cand = null, candSince = 0, stableG = null;
const HOLD = { open: 250, victory: 300, thumbup: 300, thumbdown: 500 };
const MAP = { Open_Palm: "open", Victory: "victory", Thumb_Up: "thumbup", Thumb_Down: "thumbdown" };
const GESTURE_TXT = { Open_Palm: "✋ open_palm", Victory: "✌️ victory", Thumb_Up: "👍 thumb_up", Thumb_Down: "👎 thumb_down",
  Closed_Fist: "✊ fist", Pointing_Up: "☝️ pointing_up", ILoveYou: "🤟 i_love_you", None: "· · ·" };
let gestureName = "", gestureScore = 0;

// ✊ puño sostenido 2 s: oculta o muestra la ayuda (una vez por puño; tolera cortes breves de detección)
const FIST_MS = 2000, FIST_GAP = 250;
let fistStart = 0, fistSeen = 0, fistDone = false;
function fistHeld(now, isFist) {
  if (now - fistSeen > FIST_GAP) { fistStart = 0; fistDone = false; }
  if (!isFist) return false;
  if (!fistStart) fistStart = now;
  fistSeen = now;
  if (fistDone) return false;
  gestureLabel += ` · ✊ ${((now - fistStart) / 1000).toFixed(1)}/2 s`;
  if (now - fistStart < FIST_MS) return false;
  return (fistDone = true);
}

// 👋 saludo: mano abierta que va y viene de lado a lado
const WAVE_THR = 0.04, waveHist = [];
function detectWave(now, x, isOpen) {
  if (!isOpen) { waveHist.length = 0; return false; }
  waveHist.push({ t: now, x });
  while (waveHist.length && now - waveHist[0].t > 1500) waveHist.shift();
  let dir = 0, ext = waveHist[0].x, rev = 0;
  for (const p of waveHist) {
    const d = p.x - ext;
    if (dir >= 0 && d < -WAVE_THR) { if (dir === 1) rev++; dir = -1; ext = p.x; }
    else if (dir <= 0 && d > WAVE_THR) { if (dir === -1) rev++; dir = 1; ext = p.x; }
    else if ((dir === 1 && p.x > ext) || (dir === -1 && p.x < ext)) ext = p.x;
  }
  return rev >= 2; // izquierda → derecha → izquierda (o al revés)
}

// girar el árbol: la mano abierta "empuja" la rotación
let spinVel = 0, prevHandX = null;

function classify(lm) { // respaldo por geometría
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y, lm[a].z - lm[b].z);
  const ext = (tip, pipJ) => d(tip, 0) > d(pipJ, 0) * 1.1;
  const i = ext(8, 6), m = ext(12, 10), r = ext(16, 14), p = ext(20, 18);
  const n = i + m + r + p;
  if (n === 4) return "open";
  if (i && m && !r && !p) return "victory";
  return null;
}

function isClosedFist(lm) { // respaldo: cuatro dedos doblados y el pulgar pegado a la palma (si no, sería 👍 o 👎)
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y, lm[a].z - lm[b].z);
  const folded = [[8, 6], [12, 10], [16, 14], [20, 18]].every(([tip, pip]) => d(tip, 0) <= d(pip, 0) * 1.1);
  return folded && !(d(4, 9) > d(3, 9) * 1.1 && d(4, 5) > d(2, 5) * 0.9);
}

function detect(now) {
  if (!recognizer || video.readyState < 2 || video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  let res;
  try { res = recognizer.recognizeForVideo(video, now); } catch (e) { console.warn(e); return; }
  let g = null, lm = null;
  if (res.landmarks && res.landmarks.length) {
    lm = res.landmarks[0];
    const cat = res.gestures?.[0]?.[0];
    if (cat && cat.score > 0.5) g = MAP[cat.categoryName] || null;
    gestureLabel = cat ? `${cat.categoryName} (${cat.score.toFixed(2)})` : "mano";
    gestureName = cat ? cat.categoryName : ""; gestureScore = cat ? cat.score : 0;
    if (!g) { g = classify(lm); if (g) gestureLabel += ` · geom: ${g}`; }
  } else { gestureLabel = "sin mano"; gestureName = ""; }
  lastLm = lm;

  // mano abierta: girar el árbol y detectar saludo
  const open = g === "open";
  if (lm && open && stage >= 1) {
    const hx = 1 - lm[9].x; // espejado: coincide con lo que ves en pantalla
    if (prevHandX !== null) spinVel -= (hx - prevHandX) * 28;
    prevHandX = hx;
  } else prevHandX = null;
  if (stage === 2 && lm && detectWave(now, lm[9].x, open)) { waveHist.length = 0; startMessage(); }
  else if (!(stage === 2 && lm)) waveHist.length = 0;

  const fist = !!lm && !g && ((gestureName === "Closed_Fist" && gestureScore > 0.5) || isClosedFist(lm));
  if (fistHeld(now, fist)) setHud(!hudOn);

  if (g !== cand) { cand = g; candSince = now; }
  if (cand && cand !== stableG && now - candSince >= HOLD[cand]) { stableG = cand; onGesture(cand, lm); }
  if (!cand && now - candSince > 400) stableG = null;
}

function onGesture(g, lm) {
  if (g === "open" && stage === 0) startTree(lm ? toScreen(lm[9]) : { x: W / 2, y: H / 2 });
  else if ((g === "victory" || g === "thumbup") && stage === 1) startGifts();
  else if (g === "thumbdown" && stage > 0) reset();
}

let hudNext = 0;
const STAGE_TXT = ["Esperando ✋ mano abierta", "Árbol ✔ · ahora ✌️ o 👍 (mano abierta = girar)", "Regalos ✔ · ahora 👋 saludá", "¡Feliz Navidad! ✔  (👎 o R para reiniciar)"];
function updateHud(now) {
  if (now < hudNext) return; hudNext = now + 120;
  hud.textContent =
    `✋ abrir mano → árbol   ✌️/👍 → regalos   👋 saludar → mensaje   👎 → reiniciar   ✋↔ girar árbol   ✊ 2 s → ocultar/mostrar esto\n` +
    `[Espacio] avanzar · [R] reiniciar · [G] grabar · [M] música · [C] cámara · [L] dedos · [S] datos · [H] ocultar\n` +
    `Estado: ${status}\nGesto: ${gestureLabel}\nPaso: ${STAGE_TXT[stage]}\n` +
    `Sonido: ${!sound.audioReady() ? "🔇 tocá una tecla o hacé clic para activarlo" : sound.isMusicOn() ? "🔊 música activada" : "🔈 música apagada (efectos sí)"}\n` +
    (rec ? `● GRABANDO ${((now - recStart) / 1000).toFixed(1)} s · [G] para terminar` : `Grabación: [G] graba el lienzo 1080×1920 con audio`);
  hud.classList.toggle("rec", !!rec);
}
function setHud(on) { hudOn = on; hud.classList.toggle("hidden", !on); }

// ---------------------------------------------------------------- grabación (video + audio)
let rec = null, recChunks = [], recStart = 0;
function toggleRec() {
  if (rec) { rec.stop(); return; }
  sound.initAudio();
  const stream = canvas.captureStream(60);
  const a = sound.audioStream();
  if (a) for (const t of a.getAudioTracks()) stream.addTrack(t);
  const types = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  const r = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16_000_000 });
  recChunks = [];
  r.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
  r.onstop = () => {
    const blob = new Blob(recChunks, { type: r.mimeType });
    const ext = r.mimeType.includes("mp4") ? "mp4" : "webm";
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `arbol-navidad-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 10000);
    rec = null;
  };
  r.start(250); rec = r; recStart = performance.now();
}

async function initCamera() {
  try {
    status = "Pidiendo permiso de cámara…";
    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: "user" }, audio: false });
    video.srcObject = stream;
    await video.play();
    return true;
  } catch (e) {
    console.warn(e);
    status = camError = "Sin cámara (" + e.name + ") · usá Espacio para avanzar";
    return false;
  }
}
async function initVision() {
  status = "Cargando MediaPipe…";
  const vision = await import(MP_URL);
  const fileset = await vision.FilesetResolver.forVisionTasks(MP_WASM);
  const opts = (delegate) => ({ baseOptions: { modelAssetPath: MP_MODEL, delegate }, runningMode: "VIDEO", numHands: 1 });
  try { recognizer = await vision.GestureRecognizer.createFromOptions(fileset, opts("GPU")); }
  catch (e) { console.warn("GPU falló, uso CPU", e); recognizer = await vision.GestureRecognizer.createFromOptions(fileset, opts("CPU")); }
}

// ---------------------------------------------------------------- arranque
addEventListener("resize", fit);
addEventListener("pointerdown", () => sound.initAudio());
addEventListener("keydown", (e) => {
  sound.initAudio(); // el navegador solo permite sonido después de una interacción
  const k = e.key.toLowerCase();
  if (k === " " || k === "arrowright" || k === "enter") { e.preventDefault(); advance(); }
  else if (k === "r") reset();
  else if (k === "h") setHud(!hudOn);
  else if (k === "s") showStats = !showStats;
  else if (k === "c") { camOn = !camOn; layoutCam(); }
  else if (k === "l") showLandmarks = !showLandmarks;
  else if (k === "m") sound.toggleMusic();
  else if (k === "g") toggleRec();
  else if (k === "f") { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
});
video.addEventListener("loadedmetadata", layoutCam);
setupStage();
fit();
setHud(true);
requestAnimationFrame(frame);
(async () => {
  const cam = await initCamera();
  try {
    await initVision();
    status = cam ? "Listo ✔ · mostrá la mano" : camError;
  } catch (e) {
    console.error(e);
    status = "No se pudo cargar MediaPipe (¿sin internet?) · usá Espacio";
  }
})();
