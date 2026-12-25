// Año Nuevo 3D hecho con caracteres + gestos de mano con MediaPipe.
//   ✋ mano abierta        → ciudad de noche + "2026" en el cielo
//   3️⃣ 2️⃣ 1️⃣ con los dedos → cuenta regresiva gigante
//   ✊ puño                 → ¡BOOM! 2026 explota y aparece 2027 con fuegos artificiales
//   👍 pulgar arriba        → botella de champán 3D: salta el corcho y las copas brindan
//   👋 saludar              → "FELIZ AÑO NUEVO 2027"
//   👌 pellizco (en cualquier momento) → lanzás un fuego artificial
//   👎 pulgar abajo         → reiniciar · ✋↔ mano abierta moviéndose → girar la botella y las copas
// Teclado: Espacio/→ avanzar · P fuego artificial · G grabar · M música · R reiniciar · H ocultar ayuda

import * as sound from "./audio.js";

const MP_VERSION = "0.10.14";
const MP_URL = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/vision_bundle.mjs`;
const MP_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MP_VERSION}/wasm`;
const MP_MODEL =
  "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task";

// ---------------------------------------------------------------- utils
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeOutBack = (t) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); };
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(2027);
const norm = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
const pick = (str) => str[(Math.random() * str.length) | 0];

// ---------------------------------------------------------------- paletas
const LV = 24;
const pal = (h, s, l0, l1) =>
  Array.from({ length: LV }, (_, i) => `hsl(${h},${s}%,${(l0 + ((l1 - l0) * i) / (LV - 1)).toFixed(1)}%)`);
const P = {
  gold: pal(45, 95, 22, 74), champ: pal(50, 85, 30, 82), red: pal(355, 88, 25, 66), blue: pal(215, 90, 30, 72),
  cyan: pal(185, 90, 30, 72), magenta: pal(310, 85, 35, 75), green: pal(130, 75, 25, 65), purple: pal(275, 75, 35, 75),
  orange: pal(28, 92, 28, 66), white: pal(210, 30, 25, 100), spark: pal(50, 100, 70, 100), dash: pal(220, 12, 16, 55),
  bottle: pal(150, 55, 7, 42), foil: pal(44, 95, 22, 72), label: pal(40, 45, 35, 88), cork: pal(28, 50, 22, 50),
  glass: pal(195, 30, 35, 92), win: pal(46, 95, 35, 78), bldg: pal(225, 30, 10, 26),
};
const FW_PALS = [P.gold, P.red, P.cyan, P.magenta, P.green, P.purple, P.white, P.orange, P.blue];
const lvl = (v) => clamp((v * (LV - 1)) | 0, 0, LV - 1);
const RAMP = "-:=+*#%@";

// ---------------------------------------------------------------- objetos 3D (superficies de revolución)
const BGLASS = 0, LABEL = 1, FOIL = 2, CORK = 3, GLASS = 4, STEM = 5, RIM = 6, LIQUID = 7, BASE = 8;
function revolve(arr, kind, profile, y0, y1, n, rMax) {
  for (let i = 0; i < n;) {
    const y = y0 + rand() * (y1 - y0), r = profile(y);
    if (rand() > r / rMax) continue;
    i++;
    const a = rand() * Math.PI * 2, dy = 0.004;
    const dr = (profile(y + dy) - profile(y - dy)) / (2 * dy);
    const [nx, ny, nz] = norm(Math.cos(a), -dr, Math.sin(a));
    arr.push({ x: Math.cos(a) * r, y, z: Math.sin(a) * r, nx, ny, nz, kind, ph: rand(), ch: null });
  }
}
function disc(arr, kind, y, r, n, ny = 1, scale = 1) {
  for (let i = 0; i < n; i++) {
    const a = rand() * Math.PI * 2, rr = Math.sqrt(rand()) * r * scale;
    arr.push({ x: Math.cos(a) * rr, y, z: Math.sin(a) * rr, nx: 0, ny, nz: 0, kind, ph: rand(), ch: null });
  }
}
// botella de champán (altura local 0 → 1.18) + corcho
const bottleR = (y) => (y < 0.62 ? 0.2 : y < 0.82 ? 0.075 + 0.125 * (0.5 + 0.5 * Math.cos((Math.PI * (y - 0.62)) / 0.2)) : y < 1.12 ? 0.075 : 0.085);
const bottlePts = [];
revolve(bottlePts, BGLASS, bottleR, 0, 1.18, 12000, 0.2);
for (const p of bottlePts) { if (p.y > 0.9) p.kind = FOIL; else if (p.y > 0.18 && p.y < 0.46) p.kind = LABEL; }
disc(bottlePts, BGLASS, 0, 0.2, 500, -1);
const corkPts = [];
revolve(corkPts, CORK, () => 0.068, 1.18, 1.3, 500, 0.068);
disc(corkPts, CORK, 1.3, 0.068, 120);
// copa flauta (altura local 0 → 1.0) con champán adentro
const fluteR = (y) => (y < 0.012 ? 0.14 : y < 0.4 ? 0.018 : 0.03 + 0.08 * Math.sqrt(Math.min(1, (y - 0.4) / 0.6)));
function makeFlute() {
  const a = [];
  disc(a, BASE, 0.012, 0.14, 500);
  revolve(a, STEM, () => 0.018, 0.012, 0.4, 300, 0.018);
  revolve(a, GLASS, fluteR, 0.4, 1.0, 5000, 0.11);
  for (let i = 0; i < 360; i++) { const t = (i / 360) * Math.PI * 2; a.push({ x: Math.cos(t) * 0.11, y: 1, z: Math.sin(t) * 0.11, nx: Math.cos(t), ny: 0, nz: Math.sin(t), kind: RIM, ph: rand(), ch: null }); }
  for (let i = 0; i < 2600; i++) {
    const y = 0.46 + rand() * 0.36, r = fluteR(y) * 0.86 * Math.sqrt(rand()), t = rand() * Math.PI * 2;
    a.push({ x: Math.cos(t) * r, y, z: Math.sin(t) * r, nx: Math.cos(t), ny: 0.3, nz: Math.sin(t), kind: LIQUID, ph: rand(), ch: pick("o.*:o") });
  }
  disc(a, LIQUID, 0.82, fluteR(0.82) * 0.86, 400);
  for (const p of a) if (p.kind === LIQUID && !p.ch) p.ch = pick("o.~");
  return a;
}
const flutePts = makeFlute();

// ---------------------------------------------------------------- canvas fijo 9:16
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const layer = document.createElement("canvas");
const lctx = layer.getContext("2d");
const bloom = document.createElement("canvas");
const bctx = bloom.getContext("2d");
const video = document.getElementById("cam");
const hud = document.getElementById("hud");

const SW = 1080, SH = 1920, MARGIN = 56;
const CAM_WIDTH = 0.72, CAM_MAX_H = 0.3; // tamaño de la cámara: % del ancho y alto máximo del lienzo
const W = SW, H = SH;
let fontSize, cellW, cellH, cols, rows, zbuf, chars, colors, font;
let cam = { x: 0, y: MARGIN, w: SW * CAM_WIDTH, h: (SW * CAM_WIDTH * 9) / 16 };
let regionTop = 0, skyline = [], skyTopRow = 0;
let camOn = true;

function layoutCam() {
  const vw = video.videoWidth || 16, vh = video.videoHeight || 9;
  let w = SW * CAM_WIDTH, h = (w * vh) / vw;
  const maxH = SH * CAM_MAX_H;
  if (h > maxH) { h = maxH; w = (h * vw) / vh; }
  cam = { x: (SW - w) / 2, y: MARGIN, w, h };
  regionTop = camOn ? cam.y + cam.h + MARGIN * 0.4 : 0;
  bannerCache.clear();
  buildSkyline();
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

// ---------------------------------------------------------------- textos gigantes en ASCII
const bannerCache = new Map();
function banner(key, lines, topFrac, hFrac) {
  if (bannerCache.has(key)) return bannerCache.get(key);
  const RHr = (H - regionTop) / cellH;
  const top = Math.round(regionTop / cellH + RHr * topFrac), regionH = Math.max(4, Math.round(RHr * hFrac));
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
  const r2 = mulberry32(key.length * 97 + 7);
  const cells = [];
  for (let r = 0; r < regionH; r++) for (let c = 0; c < cols; c++) {
    if (!filled(c, r)) continue;
    const edge = !filled(c - 1, r) || !filled(c + 1, r) || !filled(c, r - 1) || !filled(c, r + 1);
    cells.push({ c, r: r + top, edge, d: (c / cols) * 0.8 + r2() * 0.35, tw: r2(), ch: "@%&#X$"[(r2() * 6) | 0] });
  }
  bannerCache.set(key, cells);
  return cells;
}
const SCR = "!@#$%&*+=?<>/";
function drawBanner(cells, start, now, palA, palB, speed = 1) {
  const t = ((now - start) / 1000) * speed;
  if (t < 0) return;
  for (const m of cells) {
    if (t < m.d) continue;
    const idx = m.r * cols + m.c;
    if (idx < 0 || idx >= chars.length) continue;
    let ch, color;
    if (t < m.d + 0.3) { ch = SCR[(Math.random() * SCR.length) | 0]; color = P.white[LV - 3]; }
    else {
      const stripe = Math.sin(m.c * 0.3 + m.r * 0.6 - now * 0.004) > 0;
      const glint = Math.sin(now * 0.003 + m.tw * 200) > 0.992;
      ch = glint ? "*" : m.edge ? "#" : m.ch;
      color = glint ? P.white[LV - 1] : m.edge ? P.spark[LV - 4] : stripe ? palA[LV - 3] : palB[LV - 4];
    }
    zbuf[idx] = -1; chars[idx] = ch; colors[idx] = color;
  }
}
const yearCells = (y) => banner(`y${y}`, [String(y)], 0.015, 0.16);
const digitCells = (d) => banner(`d${d}`, [String(d)], 0.2, 0.5);
const finalCells = () => banner("final", ["FELIZ AÑO", "NUEVO 2027"], 0.01, 0.22);

// ---------------------------------------------------------------- ciudad ASCII
function buildSkyline() {
  const RHr = (H - regionTop) / cellH, maxH = Math.round(RHr * 0.24);
  const r2 = mulberry32(31);
  skyline = [];
  let c = 0;
  while (c < cols) {
    const w = 5 + ((r2() * 10) | 0), h = Math.round(maxH * (0.3 + 0.7 * r2()));
    skyline.push({ c0: c, w: Math.min(w, cols - c), h, delay: r2() * 0.6, antenna: r2() < 0.25, seed: r2() * 100 });
    c += w + (r2() < 0.3 ? 1 : 0);
  }
  skyTopRow = rows - maxH - 4;
}
function drawSkyline(t, now) {
  const t3 = now * 0.001;
  for (const b of skyline) {
    const grow = easeOutCubic(clamp((t - b.delay) / 0.9, 0, 1));
    const h = Math.ceil(b.h * grow);
    if (h <= 0) continue;
    const topRow = rows - h;
    for (let r = topRow; r < rows; r++) {
      const rr = r - topRow;
      for (let c = b.c0; c < b.c0 + b.w; c++) {
        const cc = c - b.c0;
        let ch, color;
        if (rr === 0) { ch = "_"; color = P.dash[14]; }
        else if (cc === 0 || cc === b.w - 1) { ch = "|"; color = P.dash[10]; }
        else if (rr % 2 === 1 && cc % 3 !== 0) {
          const ph = Math.sin(b.seed * 13.1 + c * 7.3 + r * 3.7);
          const lit = Math.sin(t3 * 0.25 + ph * 40) > -0.55;
          ch = lit ? "#" : "."; color = lit ? P.win[lvl(0.55 + 0.4 * Math.abs(ph))] : P.bldg[8];
        } else { ch = "."; color = P.bldg[5]; }
        put(c, r, 1000, ch, color);
      }
    }
    if (b.antenna && grow >= 1) {
      const ac = b.c0 + (b.w >> 1);
      for (let k = 1; k <= 3; k++) put(ac, topRow - k, 1000, "|", P.dash[12]);
      put(ac, topRow - 4, 1000, "*", Math.sin(t3 * 3 + b.seed) > 0 ? P.red[LV - 2] : P.red[6]);
    }
  }
}

// ---------------------------------------------------------------- fuegos artificiales
const rockets = [], sparks = [], flashes = [];
let fwCount = 0;
function launchRocket(x, ty) {
  x = clamp(x ?? 80 + Math.random() * (W - 160), 60, W - 60);
  const RH = H - regionTop;
  rockets.push({ x, x0: x, y0: H - 20, ty: ty ?? regionTop + RH * (0.26 + Math.random() * 0.24),
                 t0: performance.now(), dur: 900 + Math.random() * 400, pal: FW_PALS[(Math.random() * FW_PALS.length) | 0],
                 wob: (Math.random() - 0.5) * 30, trail: [] });
  sound.sfxLaunch(x / W);
}
function explode(x, y, pal, big = false) {
  fwCount++;
  const type = big ? "sphere" : ["sphere", "ring", "willow", "double"][(Math.random() * 4) | 0];
  const n = big ? 170 : type === "ring" ? 70 : 110;
  const pal2 = FW_PALS[(Math.random() * FW_PALS.length) | 0];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.random() * 0.2;
    const sp = type === "ring" ? 330 : (big ? 520 : 380) * Math.sqrt(Math.random());
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1,
                  dec: type === "willow" ? 0.32 : 0.55 + Math.random() * 0.35,
                  g: type === "willow" ? 70 : 150, drag: type === "willow" ? 2.4 : 1.6,
                  pal: type === "willow" ? P.gold : type === "double" && i % 2 ? pal2 : pal, ch: null });
  }
  flashes.push({ x, y, life: 1, r: big ? 340 : 220 });
  sound.sfxBurst(x / W, big);
}
function updateFireworks(now, dt) {
  for (let i = rockets.length - 1; i >= 0; i--) {
    const r = rockets[i];
    const p = clamp((now - r.t0) / r.dur, 0, 1), e = easeOutCubic(p);
    const x = r.x0 + Math.sin(p * 6) * r.wob * p, y = r.y0 + (r.ty - r.y0) * e;
    r.trail.push({ x, y }); if (r.trail.length > 9) r.trail.shift();
    r.x = x; r.y = y;
    if (p >= 1) { rockets.splice(i, 1); explode(x, y, r.pal); }
  }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i];
    const k = Math.exp(-dt * s.drag);
    s.vx *= k; s.vy = s.vy * k + s.g * dt;
    s.x += s.vx * dt; s.y += s.vy * dt; s.life -= s.dec * dt;
    if (s.life <= 0 || s.y > H + 20) sparks.splice(i, 1);
  }
  if (sparks.length > 5000) sparks.splice(0, sparks.length - 5000);
  for (let i = flashes.length - 1; i >= 0; i--) { flashes[i].life -= dt * 3; if (flashes[i].life <= 0) flashes.splice(i, 1); }
}
function drawFireworks() {
  for (const r of rockets) {
    r.trail.forEach((p, i) => { lctx.fillStyle = P.orange[lvl(i / r.trail.length)]; lctx.fillText(i === r.trail.length - 1 ? "^" : ".", p.x, p.y); });
  }
  for (const s of sparks) {
    if (s.life < 0.3 && Math.random() < 0.35) continue; // chisporroteo
    lctx.fillStyle = s.pal[lvl(0.15 + s.life * 0.85)];
    lctx.fillText(s.ch || (s.life > 0.65 ? "*" : s.life > 0.35 ? "+" : "."), s.x, s.y);
  }
}

// ---------------------------------------------------------------- estado
let stage = 0; // 0 vacío · 1 ciudad · 2 cuenta regresiva · 3 ¡2027! · 4 brindis · 5 final
let cityStart = 0, digit = 0, digitStart = 0, boomStart = 0, toastStart = 0, finalStart = 0;
let autoFwUntil = 0, autoFwNext = 0, countdownToken = 0, rot = 0, layoutT = 0;
let corkPopped = false, clinked = false;

function startCity(p) {
  if (stage !== 0) return;
  stage = 1; cityStart = performance.now();
  burst(p.x, p.y, 50, [P.gold, P.cyan, P.spark, P.white]);
  sound.sfxCity();
}
function startDigit(d) {
  stage = 2; digit = d; digitStart = performance.now();
  sound.sfxTick(d);
  const c = digitCells(d)[0];
  if (c) burst(W / 2, (c.r + 4) * cellH, 25, [P.white, P.cyan]);
}
function boom() {
  if (stage !== 2) return;
  stage = 3; boomStart = performance.now(); digit = 0;
  // el "2026" explota en partículas con sus propios caracteres
  for (const m of yearCells(2026)) {
    const x = m.c * cellW, y = m.r * cellH, cx = W / 2, cy = yearCells(2026)[0].r * cellH + 60;
    const a = Math.atan2(y - cy, x - cx) + (Math.random() - 0.5) * 0.6, sp = 150 + Math.random() * 450;
    sparks.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp - 120, life: 1.2, dec: 0.6 + Math.random() * 0.4,
                  g: 260, drag: 1.2, pal: Math.random() < 0.5 ? P.white : P.gold, ch: m.ch });
  }
  const RH = H - regionTop;
  for (let i = 0; i < 4; i++) explode(W * (0.2 + 0.2 * i), regionTop + RH * (0.2 + Math.random() * 0.2), FW_PALS[i * 2], true);
  flashes.push({ x: W / 2, y: H / 2, life: 1, r: 1400 });
  sound.sfxBoom(); sound.startMusic(0.8);
  autoFwUntil = boomStart + 7000; autoFwNext = boomStart + 600;
}
function startToast() {
  if (stage !== 3) return;
  stage = 4; toastStart = performance.now(); corkPopped = false; clinked = false;
}
function startFinal() {
  if (stage !== 4) return;
  stage = 5; finalStart = performance.now();
  sound.sfxFinale();
  autoFwUntil = Infinity; autoFwNext = finalStart + 300;
  for (let i = 0; i < 3; i++) setTimeout(() => explode(W * (0.25 + 0.25 * i), regionTop + (H - regionTop) * 0.3, FW_PALS[i + 3], true), i * 220);
}
function reset() {
  countdownToken++; sound.stopMusic();
  stage = 0; digit = 0; spinVel = 0; layoutT = 0; autoFwUntil = 0;
  rockets.length = sparks.length = flashes.length = particles.length = 0;
}
function autoCountdown() { // respaldo con teclado
  const tok = ++countdownToken;
  startDigit(3);
  setTimeout(() => tok === countdownToken && stage === 2 && startDigit(2), 900);
  setTimeout(() => tok === countdownToken && stage === 2 && startDigit(1), 1800);
  setTimeout(() => tok === countdownToken && stage === 2 && boom(), 2700);
}
function advance() {
  if (stage === 0) startCity({ x: W / 2, y: regionTop + (H - regionTop) / 2 });
  else if (stage === 1) autoCountdown();
  else if (stage === 2) { countdownToken++; if (digit > 1) startDigit(digit - 1); else boom(); }
  else if (stage === 3) startToast();
  else if (stage === 4) startFinal();
}

// ---------------------------------------------------------------- partículas de interfaz (encima de la cámara)
const particles = [];
function burst(x, y, n, pals = [P.gold, P.red, P.spark, P.white]) {
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2, v = 120 + Math.random() * 380;
    particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, life: 1, dec: 0.5 + Math.random() * 0.6,
                     ch: pick("*+.x'"), pal: pals[(Math.random() * pals.length) | 0] });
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
const stars = Array.from({ length: 240 }, () => ({ x: rand(), y: rand(), sway: rand() * 6.28,
  ch: rand() < 0.62 ? "+" : rand() < 0.6 ? "*" : ".", b: 0.4 + rand() * 0.5 }));

// ---------------------------------------------------------------- render
const D = 7, TILT = 0.12;
const L = norm(-0.5, 0.5, -0.7);
let statChars = 0, showStats = true;

function put(col, row, depth, ch, color) {
  if (col < 0 || row < 0 || col >= cols || row >= rows) return;
  const idx = row * cols + col;
  if (depth >= zbuf[idx]) return;
  zbuf[idx] = depth; chars[idx] = ch; colors[idx] = color;
}

// dibuja un objeto 3D (botella o copa) con su transformación
function drawObject(pts, o, view) {
  const ca = Math.cos(o.spin), sa = Math.sin(o.spin), ct = Math.cos(o.tilt), st = Math.sin(o.tilt);
  const { cx, cyS, scale, cT, sT, t3 } = view;
  for (const p of pts) {
    if (p.kind === CORK && o.noCork) continue;
    // giro propio (eje Y) e inclinación (eje Z, desde la base)
    const xs = p.x * ca + p.z * sa, zs = -p.x * sa + p.z * ca;
    const xt = xs * ct - p.y * st, yt = xs * st + p.y * ct;
    const X = o.x + xt * o.s, Y = o.y + yt * o.s, Z = o.z + zs * o.s;
    const yr = Y * cT + Z * sT, zz = -Y * sT + Z * cT;
    const zc = zz + D, s = (D / zc) * scale;
    const col = ((cx + X * s) / cellW) | 0, row = ((cyS - yr * s) / cellH) | 0;
    if (col < 0 || row < 0 || col >= cols || row >= rows) continue;
    const idx = row * cols + col;
    if (zc >= zbuf[idx]) continue;
    // normal rotada
    const nxs = p.nx * ca + p.nz * sa, nzs = -p.nx * sa + p.nz * ca;
    const nxt = nxs * ct - p.ny * st, nyt = nxs * st + p.ny * ct;
    const nyr = nyt * cT + nzs * sT, nzz = -nyt * sT + nzs * cT;
    const b = Math.max(0, nxt * L[0] + nyr * L[1] + nzz * L[2]);
    let ch, color;
    switch (p.kind) {
      case BGLASS: {
        const v = 0.12 + 0.88 * b;
        if (b > 0.9) { ch = "/"; color = P.white[LV - 4]; } else { ch = RAMP[clamp((v * 8) | 0, 0, 7)]; color = P.bottle[lvl(v)]; }
        break;
      }
      case LABEL: { const v = 0.25 + 0.75 * b; ch = p.ph < 0.5 ? "=" : "#"; color = P.label[lvl(v)]; break; }
      case FOIL: { const v = 0.2 + 0.8 * b; ch = v > 0.7 ? "%" : v > 0.45 ? "&" : "#"; color = P.foil[lvl(v)]; break; }
      case CORK: { const v = 0.3 + 0.7 * b; ch = "#"; color = P.cork[lvl(v)]; break; }
      case GLASS: {
        if (Math.abs(nzz) > 0.42) continue; // vidrio transparente: solo se ve el contorno
        const v = 0.35 + 0.65 * b; ch = Math.abs(nxt) > 0.8 ? "|" : ":"; color = P.glass[lvl(v)];
        break;
      }
      case STEM: { ch = "|"; color = P.glass[lvl(0.5 + 0.5 * b)]; break; }
      case RIM: { ch = "="; color = P.glass[LV - 2]; break; }
      case BASE: { ch = Math.abs(nzz) > 0.5 ? "-" : "="; color = P.glass[lvl(0.4 + 0.5 * b)]; break; }
      case LIQUID: {
        const v = 0.45 + 0.35 * b + 0.2 * Math.sin(t3 * 4 + p.ph * 50);
        ch = p.ch; color = P.champ[lvl(v)];
        break;
      }
    }
    zbuf[idx] = zc; chars[idx] = ch; colors[idx] = color;
  }
}
function projectLocal(o, lx, ly, view) { // posición en pantalla de un punto local del objeto
  const ct = Math.cos(o.tilt), st = Math.sin(o.tilt);
  const X = o.x + (lx * ct - ly * st) * o.s, Y = o.y + (lx * st + ly * ct) * o.s, Z = o.z;
  const yr = Y * view.cT + Z * view.sT, zz = -Y * view.sT + Z * view.cT, s = (D / (zz + D)) * view.scale;
  return { x: view.cx + X * s, y: view.cyS - yr * s };
}

function renderScene(now, dt) {
  zbuf.fill(1e9); chars.fill(null);
  const t3 = now * 0.001;
  const active = stage > 0;
  const RH = H - regionTop;
  rot += dt * (0.55 + spinVel);
  spinVel *= Math.exp(-dt * 1.8);

  if (active) drawSkyline((now - cityStart) / 1000, now);

  // año en el cielo
  layoutT += ((stage === 5 ? 1 : 0) - layoutT) * Math.min(1, dt * 2.2);
  if (stage >= 1 && stage <= 2) drawBanner(yearCells(2026), cityStart + 700, now, P.cyan, P.white);
  if (stage >= 3 && stage <= 4) drawBanner(yearCells(2027), boomStart + 500, now, P.gold, P.champ);
  if (stage === 5) drawBanner(finalCells(), finalStart, now, P.gold, P.magenta);
  if (stage === 2 && digit) drawBanner(digitCells(digit), digitStart, now, P.white, P.cyan, 3);

  // brindis: botella + copas
  if (stage >= 4) {
    const tt = (now - toastStart) / 1000;
    const top = regionTop + RH * lerp(0.22, 0.27, layoutT), bottom = regionTop + RH * 0.97;
    const scale = Math.min((bottom - top) / 1.5, (W * 0.95) / 2.6);
    const view = { cx: W / 2, cyS: top + 0.6 * scale, scale, cT: Math.cos(TILT), sT: Math.sin(TILT), t3 };
    const baseY = -0.85;
    // botella: aparece, salta el corcho, se corre a la izquierda
    const appear = easeOutBack(clamp(tt / 0.8, 0, 1));
    const slide = easeInOut(clamp((tt - 1.9) / 0.8, 0, 1));
    const bottle = { x: lerp(0, -0.82, slide), y: baseY, z: lerp(0, 0.35, slide), s: lerp(1.05, 0.8, slide) * appear,
                     spin: rot, tilt: 0, noCork: corkPopped };
    if (appear > 0.01) drawObject(bottlePts, bottle, view);
    if (!corkPopped && tt > 1.3) {
      corkPopped = true; sound.sfxPop();
      const neck = projectLocal(bottle, 0, 1.2, view);
      for (let i = 0; i < 140; i++) {
        const a = -Math.PI / 2 + (Math.random() - 0.5) * 0.9, sp = 300 + Math.random() * 700;
        sparks.push({ x: neck.x, y: neck.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, life: 1, dec: 0.7 + Math.random() * 0.5,
                      g: 900, drag: 0.8, pal: Math.random() < 0.6 ? P.champ : P.white, ch: pick("oO.*°") });
      }
      sparks.push({ x: neck.x, y: neck.y, vx: 60, vy: -1300, life: 1.6, dec: 0.6, g: 1100, drag: 0.2, pal: P.cork, ch: "#" });
    }
    // copas: entran desde los costados y brindan
    const tg = tt - 2.1;
    if (tg > 0) {
      const inP = easeOutCubic(clamp(tg / 0.8, 0, 1));
      const clinkP = clamp((tg - 1.0) / 0.25, 0, 1), backP = easeOutCubic(clamp((tg - 1.35) / 0.6, 0, 1));
      const dx = lerp(lerp(1.7, 0.36, inP), 0.115, clinkP * (1 - backP)) + 0.1 * backP;
      const tilt = 0.18 + 0.2 * clinkP * (1 - backP) + Math.sin(t3 * 2) * 0.02 * backP;
      const bob = Math.sin(t3 * 1.6) * 0.02 * backP;
      const gl = { x: 0.25 - dx, y: baseY + bob, z: -0.1, s: 0.95, spin: rot * 0.6, tilt: -tilt };
      const gr = { x: 0.25 + dx, y: baseY - bob, z: -0.1, s: 0.95, spin: -rot * 0.6, tilt };
      drawObject(flutePts, gl, view);
      drawObject(flutePts, gr, view);
      if (!clinked && clinkP >= 1) {
        clinked = true; sound.sfxClink();
        const a = projectLocal(gl, 0.11, 0.98, view), b = projectLocal(gr, -0.11, 0.98, view);
        const mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
        for (let i = 0; i < 60; i++) {
          const an = Math.random() * Math.PI * 2, sp = 100 + Math.random() * 350;
          sparks.push({ x: mx, y: my, vx: Math.cos(an) * sp, vy: Math.sin(an) * sp - 80, life: 1, dec: 1.1, g: 200, drag: 1.5,
                        pal: Math.random() < 0.5 ? P.spark : P.white, ch: pick("*+'") });
        }
        flashes.push({ x: mx, y: my, life: 1, r: 160 });
      }
      // burbujas que suben desde el champán
      if (inP > 0.5 && Math.random() < dt * 14) {
        for (const g of [gl, gr]) {
          const s = projectLocal(g, (Math.random() - 0.5) * 0.12, 0.5 + Math.random() * 0.3, view);
          sparks.push({ x: s.x, y: s.y, vx: (Math.random() - 0.5) * 12, vy: -50 - Math.random() * 40, life: 1, dec: 1.4,
                        g: -30, drag: 0.2, pal: P.champ, ch: pick("o.°") });
        }
      }
    }
  }

  // subtítulo tipeado al final
  if (stage === 5) {
    const SUB = "¡ S A L U D !   ·   2 0 2 7";
    const ft = (now - finalStart) / 1000;
    const shown = Math.min(SUB.length, Math.floor(Math.max(0, ft - 1.2) * 14));
    const row = skyTopRow - 1, c0 = ((cols - SUB.length) / 2) | 0;
    const tints = [P.gold, P.magenta, P.cyan];
    for (let i = 0; i < shown; i++) {
      if (SUB[i] === " ") continue;
      const idx = row * cols + c0 + i;
      zbuf[idx] = -1; chars[idx] = SUB[i]; colors[idx] = tints[((i >> 1) + ((t3 * 1.5) | 0)) % 3][lvl(0.85 + 0.15 * Math.sin(t3 * 5 + i))];
    }
  }

  statChars = 0;
  for (let i = 0; i < chars.length; i++) if (chars[i] !== null) statChars++;

  // celdas agrupadas por color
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
  // estrellas (solo en el cielo, arriba de la ciudad)
  const skyLimit = active ? skyTopRow * cellH : H;
  for (const s of stars) {
    const y = s.y * H;
    if (y > skyLimit) continue;
    const tw = 0.65 + 0.35 * Math.sin(t3 * 1.5 + s.sway * 7);
    lctx.fillStyle = P.white[lvl(s.b * tw)];
    lctx.fillText(s.ch, Math.round((s.x * W) / cellW) * cellW, Math.round(y / cellH) * cellH);
  }
  drawFireworks();
  if (showStats && active) {
    lctx.fillStyle = P.dash[LV - 6];
    const x0 = cellW, yb = camOn ? cam.y + cam.h - cellH * 3.4 : cellH; // al costado de la cámara
    lctx.fillText(`year      ${stage >= 3 ? 2027 : 2026}`, x0, yb);
    lctx.fillText(`fireworks ${fwCount}`, x0, yb + cellH * 1.2);
    lctx.fillText(`sparks    ${sparks.length.toLocaleString("en-US")}`, x0, yb + cellH * 2.4);
    lctx.fillStyle = P.orange[LV - 6];
    const tl = `t ${((now - cityStart) / 1000).toFixed(1)}`;
    lctx.fillText(tl, W - cellW * (tl.length + 1), regionTop + cellH * 0.5);
  }
}

// ---------------------------------------------------------------- cámara con marco + seguimiento de dedos
let showLandmarks = true, lastLm = null, gestureName = "", gestureScore = 0, fingerN = 0;
const BONES = [[0,1],[1,2],[2,3],[3,4],[0,5],[5,6],[6,7],[7,8],[5,9],[9,10],[10,11],[11,12],
  [9,13],[13,14],[14,15],[15,16],[13,17],[17,18],[18,19],[19,20],[0,17]];
const GESTURE_TXT = { Open_Palm: "✋ open_palm", Victory: "✌️ victory", Thumb_Up: "👍 thumb_up", Thumb_Down: "👎 thumb_down",
  Closed_Fist: "✊ fist", Pointing_Up: "☝️ pointing_up", ILoveYou: "🤟 i_love_you", None: "· · ·" };
function roundRect(x, y, w, h, r) { ctx.beginPath(); if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h); }
function drawCamera() {
  if (!camOn) return;
  const { x, y, w, h } = cam, r = 28;
  ctx.save();
  roundRect(x, y, w, h, r); ctx.clip();
  if (video.videoWidth) {
    ctx.save(); ctx.translate(x + w, y); ctx.scale(-1, 1);
    ctx.drawImage(video, 0, 0, w, h);
    ctx.restore();
  } else {
    ctx.fillStyle = "#0b0c12"; ctx.fillRect(x, y, w, h);
    ctx.fillStyle = P.dash[LV - 8]; ctx.font = "30px Menlo, monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    ctx.fillText("esperando cámara…", x + w / 2, y + h / 2);
    ctx.textAlign = "left";
  }
  if (showLandmarks && lastLm) {
    const px = (p) => x + (1 - p.x) * w, py = (p) => y + p.y * h;
    ctx.lineCap = "round";
    ctx.shadowColor = "rgba(120,220,255,0.9)"; ctx.shadowBlur = 14;
    ctx.strokeStyle = "rgba(120,220,255,0.9)"; ctx.lineWidth = 4;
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
  if (showLandmarks && lastLm) {
    ctx.font = "22px Menlo, monospace"; ctx.textBaseline = "middle";
    const txt = `gesture: ${GESTURE_TXT[gestureName] || "· · ·"} ${gestureScore.toFixed(2)} · dedos: ${fingerN}`;
    const tw = ctx.measureText(txt).width + 32;
    roundRect(x + 18, y + h - 58, tw, 40, 20); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
    ctx.fillStyle = "#78dcff"; ctx.fillText(txt, x + 34, y + h - 37);
  }
  ctx.restore();
  ctx.save();
  roundRect(x, y, w, h, r);
  ctx.strokeStyle = "rgba(120,220,255,0.55)"; ctx.lineWidth = 3;
  ctx.shadowColor = "rgba(120,220,255,0.6)"; ctx.shadowBlur = 18; ctx.stroke();
  ctx.restore();
  ctx.save();
  ctx.font = "22px Menlo, monospace"; ctx.textBaseline = "middle";
  const lw = ctx.measureText("cam_01").width + 62;
  roundRect(x + 18, y + 18, lw, 40, 20); ctx.fillStyle = "rgba(0,0,0,0.55)"; ctx.fill();
  ctx.fillStyle = Math.sin(performance.now() * 0.005) > -0.3 ? "#ff5a5a" : "#5a2020";
  ctx.beginPath(); ctx.arc(x + 40, y + 38, 7, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = "#d6e8f0"; ctx.fillText("cam_01", x + 58, y + 39);
  ctx.restore();
}
function toScreen(lm) {
  if (!camOn) return { x: W / 2, y: H / 2 };
  return { x: cam.x + (1 - lm.x) * cam.w, y: cam.y + lm.y * cam.h };
}

// ---------------------------------------------------------------- loop principal
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  detect(now);
  if (now < autoFwUntil && now > autoFwNext) { launchRocket(); autoFwNext = now + 350 + Math.random() * 450; }
  updateFireworks(now, dt);

  ctx.globalCompositeOperation = "source-over"; ctx.globalAlpha = 1;
  renderScene(now, dt);
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = "lighter";
  for (const f of flashes) {
    const g = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r);
    g.addColorStop(0, `rgba(255,235,190,${(0.07 * Math.min(1, f.life)).toFixed(3)})`); g.addColorStop(1, "rgba(255,235,190,0)");
    ctx.fillStyle = g; ctx.fillRect(f.x - f.r, f.y - f.r, f.r * 2, f.r * 2);
  }
  bctx.clearRect(0, 0, bloom.width, bloom.height);
  bctx.filter = "blur(2px)";
  bctx.drawImage(layer, 0, 0, bloom.width, bloom.height);
  bctx.filter = "none";
  ctx.globalAlpha = 0.55; ctx.drawImage(bloom, 0, 0, W, H);
  ctx.globalAlpha = 1; ctx.drawImage(layer, 0, 0, W, H);
  ctx.globalCompositeOperation = "source-over";
  drawCamera();
  drawParticles(dt);
  updateHud(now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- MediaPipe + gestos
let camError = "", recognizer = null, lastVideoTime = -1, status = "Iniciando…", gestureLabel = "—", hudOn = true;
let cand = null, candSince = 0, stableG = null;
const HOLD = { open: 250, n3: 350, n2: 300, n1: 300, fist: 300, thumbup: 350, thumbdown: 500 };

function fingers(lm) {
  const d = (a, b) => Math.hypot(lm[a].x - lm[b].x, lm[a].y - lm[b].y, lm[a].z - lm[b].z);
  const ext = (tip, pipJ) => d(tip, 0) > d(pipJ, 0) * 1.1;
  const i = ext(8, 6), m = ext(12, 10), r = ext(16, 14), p = ext(20, 18);
  const th = d(4, 9) > d(3, 9) * 1.1 && d(4, 5) > d(2, 5) * 0.9; // pulgar separado de la palma
  return { i, m, r, p, th, n: i + m + r + p + th, pinch: d(4, 8) / (d(0, 9) || 1) };
}
function classify(name, f) {
  if (name === "Thumb_Up") return "thumbup";
  if (name === "Thumb_Down") return "thumbdown";
  if (name === "Closed_Fist" || f.n === 0) return "fist";
  if (name === "Open_Palm" || f.n >= 4) return "open";
  if (name === "Victory" || (f.n === 2 && f.i && f.m)) return "n2";
  if (name === "Pointing_Up" || (f.n === 1 && f.i)) return "n1";
  if (f.n === 3) return "n3";
  return null;
}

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
  return rev >= 2;
}
let spinVel = 0, prevHandX = null, pinchOn = false, lastPinch = 0;

function detect(now) {
  if (!recognizer || video.readyState < 2 || video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  let res;
  try { res = recognizer.recognizeForVideo(video, now); } catch (e) { console.warn(e); return; }
  let g = null, lm = null, f = null;
  if (res.landmarks && res.landmarks.length) {
    lm = res.landmarks[0];
    const cat = res.gestures?.[0]?.[0];
    const name = cat && cat.score > 0.5 ? cat.categoryName : "None";
    f = fingers(lm);
    g = classify(name, f);
    gestureName = cat ? cat.categoryName : ""; gestureScore = cat ? cat.score : 0; fingerN = f.n;
    gestureLabel = `${cat ? cat.categoryName : "?"} (${gestureScore.toFixed(2)}) · dedos ${f.n} · → ${g || "—"}`;
  } else { gestureLabel = "sin mano"; gestureName = ""; }
  lastLm = lm;

  // 👌 pellizco (pulgar + índice juntos, el resto de los dedos estirados) → fuego artificial
  if (f && stage >= 1) {
    const others = f.m + f.r + f.p;
    if (!pinchOn && f.pinch < 0.3 && others >= 2 && now - lastPinch > 250) {
      pinchOn = true; lastPinch = now;
      const tip = toScreen(lm[8]);
      burst(tip.x, tip.y, 16, [P.gold, P.spark, P.cyan]);
      launchRocket(40 + (1 - lm[8].x) * (W - 80));
    } else if (pinchOn && f.pinch > 0.45) pinchOn = false;
  } else pinchOn = false;

  // mano abierta: girar la botella/copas y detectar saludo
  const open = g === "open";
  if (lm && open && stage >= 1) {
    const hx = 1 - lm[9].x;
    if (prevHandX !== null) spinVel -= (hx - prevHandX) * 28;
    prevHandX = hx;
  } else prevHandX = null;
  if (stage === 4 && lm && now - toastStart > 3400 && detectWave(now, lm[9].x, open)) { waveHist.length = 0; startFinal(); }
  else if (!(stage === 4 && lm)) waveHist.length = 0;

  if (g !== cand) { cand = g; candSince = now; }
  if (cand && cand !== stableG && now - candSince >= HOLD[cand]) { stableG = cand; onGesture(cand, lm, now); }
  if (!cand && now - candSince > 400) stableG = null;
  if (fistHeld(now, g === "fist")) setHud(!hudOn); // después de onGesture: el puño del BOOM no cuenta
}
function onGesture(g, lm, now) {
  if (g === "open" && stage === 0) startCity(lm ? toScreen(lm[9]) : { x: W / 2, y: H / 2 });
  else if (g === "n3" && stage === 1) { countdownToken++; startDigit(3); }
  else if (g === "n2" && stage === 2 && digit === 3) startDigit(2);
  else if (g === "n1" && stage === 2 && digit === 2) startDigit(1);
  else if (g === "fist" && stage === 2 && digit === 1) { boom(); fistDone = true; } // ese puño no toca la ayuda
  else if (g === "thumbup" && stage === 3 && now - boomStart > 1500) startToast();
  else if (g === "thumbdown" && stage > 0) reset();
}

let hudNext = 0;
function stageText() {
  switch (stage) {
    case 0: return "Esperando ✋ mano abierta";
    case 1: return "Ciudad ✔ · mostrá 3 dedos para la cuenta regresiva";
    case 2: return `Cuenta: ${digit} · ahora ${digit > 1 ? `${digit - 1} dedo${digit - 1 > 1 ? "s" : ""}` : "✊ puño"}`;
    case 3: return "¡2027! ✔ · ahora 👍 para brindar";
    case 4: return "Brindis ✔ · ahora 👋 saludá";
    default: return "¡Feliz Año Nuevo! ✔  (👎 o R para reiniciar)";
  }
}
function updateHud(now) {
  if (now < hudNext) return; hudNext = now + 120;
  hud.textContent =
    `✋ ciudad   3·2·1 dedos → cuenta   ✊ ¡boom!   👍 brindis   👋 final   👌 fuego artificial   👎 reiniciar   ✊ 2 s: ocultar/mostrar esto\n` +
    `[Espacio] avanzar · [P] fuego · [R] reiniciar · [G] grabar · [M] música · [C] cámara · [L] dedos · [S] datos · [H] ocultar\n` +
    `Estado: ${status}\nGesto: ${gestureLabel}\nPaso: ${stageText()}\n` +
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
    link.download = `ano-nuevo-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${ext}`;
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
  sound.initAudio();
  const k = e.key.toLowerCase();
  if (k === " " || k === "arrowright" || k === "enter") { e.preventDefault(); advance(); }
  else if (k === "p") { if (stage === 0) advance(); launchRocket(); }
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
// ?etapa=N salta directo a una etapa (para ensayar): 1 ciudad · 3 ¡2027! · 4 brindis · 5 final
{
  const params = new URLSearchParams(location.search);
  if (params.get("hud") === "0") setHud(false); // ?hud=0 arranca sin el panel de ayuda
  const etapa = +params.get("etapa") || 0;
  if (etapa >= 1) startCity({ x: W / 2, y: H / 2 });
  if (etapa >= 3) { stage = 2; digit = 1; boom(); }
  if (etapa >= 4) startToast();
  if (etapa >= 5) setTimeout(startFinal, 4200);
}
(async () => {
  const camOk = await initCamera();
  try {
    await initVision();
    status = camOk ? "Listo ✔ · mostrá la mano" : camError;
  } catch (e) {
    console.error(e);
    status = "No se pudo cargar MediaPipe (¿sin internet?) · usá Espacio";
  }
})();
