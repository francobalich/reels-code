// Builder Roulette: tragamonedas de un rodillo que sortea el próximo invento a construir con IA.
// 1) elige la dificultad con sus probabilidades (renormalizadas según los filtros)
// 2) elige un proyecto disponible de ese nivel y frena el rodillo justo ahí.
// El catálogo sale de data/projects.json y se guarda con sus cambios en LocalStorage.
// Teclas: Espacio/Enter sortear · C catálogo y filtros · M sonido · G grabar · H ayuda · F pantalla completa

// ---------------------------------------------------------------- utils
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const pick = (s) => s[(Math.random() * s.length) | 0];
const MONO = 'Menlo, "SF Mono", "Courier New", monospace';
const CYAN = "#5ee7ff", GOLD = "#ffc94a", DIM = "#5b7480";
function rgba(hex, a) {
  const n = parseInt(hex.slice(1), 16);
  return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
}
const slugify = (s) => s.normalize("NFKD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

// ---------------------------------------------------------------- sound (Web Audio, no files)
let ac = null, out = null, recDest = null, soundOn = true;
function initAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  out = ac.createGain(); out.gain.value = soundOn ? 0.8 : 0;
  out.connect(comp); comp.connect(ac.destination);
  recDest = ac.createMediaStreamDestination(); comp.connect(recDest);
}
function env(g, t, vol, a, d) { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + d); }
function osc(t, f, d, vol, type = "sine", f2) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
  o.connect(g); g.connect(out); env(g, t, vol, 0.004, d); o.start(t); o.stop(t + d + 0.05);
}
let noiseBuf = null;
function noise(t, d, vol, type, freq) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const x = noiseBuf.getChannelData(0); for (let i = 0; i < x.length; i++) x[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq;
  s.connect(f); f.connect(g); g.connect(out);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.start(t); s.stop(t + d + 0.05);
}
function bell(t, f, d, vol) {
  const c = ac.createOscillator(), m = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  c.frequency.value = f; m.frequency.value = f * 2.01; mg.gain.setValueAtTime(f * 1.2, t); mg.gain.exponentialRampToValueAtTime(1, t + d);
  m.connect(mg); mg.connect(c.frequency); c.connect(g); g.connect(out); env(g, t, vol, 0.005, d);
  c.start(t); m.start(t); c.stop(t + d + 0.05); m.stop(t + d + 0.05);
}
const sfx = {
  start() { if (!ac) return; const t = ac.currentTime; osc(t, 90, 0.5, 0.35, "sawtooth", 420); noise(t, 0.12, 0.35, "bandpass", 900); },
  tick() { if (!ac) return; const t = ac.currentTime; noise(t, 0.018, 0.35, "highpass", 3000); osc(t, 1800, 0.02, 0.06, "square"); },
  stop() { if (!ac) return; const t = ac.currentTime; noise(t, 0.1, 0.7, "bandpass", 1100); osc(t, 240, 0.14, 0.35, "triangle", 90); },
  reveal(lv) {
    if (!ac) return; const t = ac.currentTime + 0.1;
    [523.25, 659.25, 783.99, 1046.5, 1318.5, 1568, 2093].slice(0, 2 + lv).forEach((f, i) => bell(t + i * 0.07, f, 0.9, 0.11));
  },
  done() { if (!ac) return; const t = ac.currentTime; bell(t, 880, 0.4, 0.12); bell(t + 0.09, 1318.5, 0.6, 0.12); },
  click() { if (!ac) return; osc(ac.currentTime, 1200, 0.04, 0.08, "triangle"); },
};

// ---------------------------------------------------------------- catalog + filters (LocalStorage)
const STORE = "builder-roulette:v2";
let DATA = { difficulties: [], categories: [], projects: [] };
let projects = [];
const DEFAULT_FILTERS = { categories: null, levels: null, includeCompleted: false }; // null = all, [] = none
let filters = { ...DEFAULT_FILTERS };
const level = (n) => DATA.difficulties.find((d) => d.level === n) || { level: n, time: "", weight: 0, color: "#888888" };
const catName = (id) => DATA.categories.find((c) => c.id === id)?.name || id;

function save() { localStorage.setItem(STORE, JSON.stringify({ projects, filters })); }
async function loadData() {
  const r = await fetch("data/projects.json", { cache: "no-store" });
  DATA = await r.json();
  let stored = null;
  try { stored = JSON.parse(localStorage.getItem(STORE) || "null"); } catch {}
  projects = stored?.projects?.length ? stored.projects : structuredClone(DATA.projects);
  if (stored?.filters) filters = { ...filters, ...stored.filters };
}
function eligible() {
  return projects.filter((p) =>
    (filters.includeCompleted || !p.completed) &&
    (!filters.categories || filters.categories.includes(p.category)) &&
    (!filters.levels || filters.levels.includes(p.difficulty)));
}
// probability per level, renormalized among the levels that still have eligible projects
function levelOdds(pool = eligible()) {
  const present = new Set(pool.map((p) => p.difficulty));
  const total = DATA.difficulties.reduce((s, d) => s + (present.has(d.level) ? d.weight : 0), 0);
  return DATA.difficulties.map((d) => ({ ...d, p: present.has(d.level) && total ? d.weight / total : 0 }));
}
function drawProject() {
  const pool = eligible();
  if (!pool.length) return null;
  const odds = levelOdds(pool).filter((o) => o.p > 0);
  let r = Math.random(), lv = odds[odds.length - 1].level;
  for (const o of odds) { if ((r -= o.p) <= 0) { lv = o.level; break; } }
  return pick(pool.filter((p) => p.difficulty === lv));
}

// ---------------------------------------------------------------- canvas 9:16
const canvas = document.getElementById("scene");
const ctx = canvas.getContext("2d");
const layer = document.createElement("canvas"), lctx = layer.getContext("2d");
const bloom = document.createElement("canvas"), bctx = bloom.getContext("2d");
const hud = document.getElementById("hud");
const W = 1080, H = 1920;
for (const c of [canvas, layer]) { c.width = W; c.height = H; }
bloom.width = W / 4; bloom.height = H / 4;
function fit() {
  const s = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * s)}px`; canvas.style.height = `${Math.floor(H * s)}px`;
}
const REEL = { x0: 90, x1: 990, cy: 900, rowH: 250, cardH: 210 };
REEL.top = REEL.cy - REEL.rowH * 1.45; REEL.bottom = REEL.cy + REEL.rowH * 1.45;

// ---------------------------------------------------------------- ASCII title
const CELL = 14, CW = CELL * 0.62;
function asciiBanner(lines, top, height) {
  const cols = Math.ceil(W / CW), rows = Math.round(height / CELL), k = CELL / CW;
  const off = document.createElement("canvas"); off.width = cols; off.height = rows;
  const o = off.getContext("2d", { willReadFrequently: true });
  const fam = '"Arial Black", "Helvetica Neue", Impact, sans-serif';
  o.font = `900 100px ${fam}`;
  const maxW = Math.max(...lines.map((l) => o.measureText(l).width));
  const F = Math.min(rows / (lines.length * 0.95), (cols * 0.9) / ((maxW / 100) * k * 1.06));
  o.font = `900 ${F}px ${fam}`; o.fillStyle = "#fff"; o.textAlign = "center"; o.textBaseline = "middle";
  lines.forEach((l, i) => { o.save(); o.translate(cols / 2, rows / 2 + (i - (lines.length - 1) / 2) * F * 0.95); o.scale(k, 1); o.fillText(l, 0, 0); o.restore(); });
  const d = o.getImageData(0, 0, cols, rows).data;
  const on = (c, r) => c >= 0 && r >= 0 && c < cols && r < rows && d[(r * cols + c) * 4 + 3] > 110;
  const cells = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    if (!on(c, r)) continue;
    cells.push({ x: c * CW, y: top + r * CELL, c, r, edge: !on(c - 1, r) || !on(c + 1, r) || !on(c, r - 1) || !on(c, r + 1),
                 ch: pick("01#%&@"), d: (c / cols) * 0.8 + Math.random() * 0.35, tw: Math.random() });
  }
  return cells;
}
const titleCells = asciiBanner(["BUILDER", "ROULETTE"], 70, 300);

// ---------------------------------------------------------------- reel state
let phase = "loading";            // loading · idle · spinning · result · empty
let strip = [], pos = 0, spinStart = 0, spinDur = 0, result = null, resultAt = 0, markedAt = 0;
let lastTick = 0, prevPos = 0, speed = 0;
const t0 = performance.now();
const sparks = [];
const fillers = (n) => { const e = eligible(), src = e.length ? e : projects; return Array.from({ length: n }, () => pick(src)); };

// velocity profile: quick acceleration (first 12%) then long smooth deceleration
const PROFILE = (() => {
  const N = 400, a = 0.12, v = [], cum = [0];
  for (let i = 0; i <= N; i++) { const t = i / N; v.push(t < a ? Math.sin(((t / a) * Math.PI) / 2) : Math.pow(1 - (t - a) / (1 - a), 2.2)); }
  for (let i = 1; i <= N; i++) cum.push(cum[i - 1] + (v[i] + v[i - 1]) / 2);
  return cum.map((c) => c / cum[N]);
})();
const profile = (t) => { const x = clamp(t, 0, 1) * (PROFILE.length - 1), i = Math.floor(x); return lerp(PROFILE[i], PROFILE[Math.min(i + 1, PROFILE.length - 1)], x - i); };

function idleStrip() { strip = fillers(5); pos = 2; prevPos = pos; lastTick = 2; }
function spin() {
  if (phase === "spinning" || phase === "loading") return;
  initAudio();
  const target = drawProject();
  if (!target) { phase = "empty"; result = null; return; }
  const i = Math.round(pos);
  strip = [strip[i - 1] || pick(projects), strip[i] || pick(projects), ...fillers(34 + ((Math.random() * 8) | 0)), target, ...fillers(2)];
  pos = 1; prevPos = pos; lastTick = 1;
  result = target; phase = "spinning";
  spinStart = performance.now(); spinDur = 4200 + Math.random() * 800;
  sfx.start();
}
function land(now) {
  phase = "result"; resultAt = now; markedAt = 0;
  sfx.stop(); setTimeout(() => sfx.reveal(result.difficulty), 120);
  const col = level(result.difficulty).color;
  for (let i = 0; i < 70; i++) {
    const a = Math.random() * Math.PI * 2, v = 250 + Math.random() * 650;
    sparks.push({ x: W / 2 + (Math.random() - 0.5) * 700, y: REEL.cy + (Math.random() - 0.5) * 160,
                  vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: 1, ch: pick("+*·×01"), col: Math.random() < 0.7 ? col : CYAN });
  }
}
function markCompleted() {
  if (phase !== "result" || !result || result.completed) return;
  result.completed = true; save(); renderPanel();
  markedAt = performance.now(); sfx.done();
}

// ---------------------------------------------------------------- drawing helpers
function text(g, s, x, y, size, color, align = "left", weight = "") {
  g.font = `${weight} ${size}px ${MONO}`; g.textAlign = align; g.textBaseline = "middle"; g.fillStyle = color; g.fillText(s, x, y);
}
function fitText(g, s, maxW, size, minSize, weight = "bold") {
  for (let z = size; z >= minSize; z -= 2) { g.font = `${weight} ${z}px ${MONO}`; if (g.measureText(s).width <= maxW) return { z, lines: [s] }; }
  const words = s.split(" ");
  for (let z = Math.round(size * 0.85); z >= minSize; z -= 2) {
    g.font = `${weight} ${z}px ${MONO}`;
    for (let k = 1; k < words.length; k++) {
      const a = words.slice(0, k).join(" "), b = words.slice(k).join(" ");
      if (g.measureText(a).width <= maxW && g.measureText(b).width <= maxW) return { z, lines: [a, b] };
    }
  }
  return { z: minSize, lines: [s] };
}
function brackets(g, x0, y0, x1, y1, len, color, lw = 3) {
  g.strokeStyle = color; g.lineWidth = lw; g.beginPath();
  for (const [x, y, dx, dy] of [[x0, y0, 1, 1], [x1, y0, -1, 1], [x0, y1, 1, -1], [x1, y1, -1, -1]]) {
    g.moveTo(x + dx * len, y); g.lineTo(x, y); g.lineTo(x, y + dy * len);
  }
  g.stroke();
}
const buttons = [];
function button(g, id, x0, y0, x1, y1, label, color, primary, pulse = 0) {
  buttons.push({ id, x0, y0, x1, y1 });
  g.fillStyle = rgba(color, primary ? 0.1 + 0.08 * pulse : 0.04);
  g.beginPath(); g.roundRect(x0, y0, x1 - x0, y1 - y0, 14); g.fill();
  g.strokeStyle = rgba(color, primary ? 0.6 + 0.4 * pulse : 0.55); g.lineWidth = primary ? 3 : 2; g.stroke();
  brackets(g, x0 - 8, y0 - 8, x1 + 8, y1 + 8, 18, rgba(color, 0.8), 2);
  text(g, label, (x0 + x1) / 2, (y0 + y1) / 2 + 2, primary ? 46 : 34, color, "center", "bold");
}

function drawBackground(g, now) {
  const t = now / 1000;
  g.strokeStyle = "rgba(94,231,255,0.05)"; g.lineWidth = 1; g.beginPath();
  for (let x = 0; x <= W; x += 60) { g.moveTo(x, 0); g.lineTo(x, H); }
  for (let y = (t * 12) % 60; y <= H; y += 60) { g.moveTo(0, y); g.lineTo(W, y); }
  g.stroke();
  // rotating HUD rings behind the reel
  const fast = phase === "spinning" ? 5 : 1;
  [[470, 0.15, [40, 18]], [520, -0.08, [6, 14]], [560, 0.05, [120, 30, 10, 30]]].forEach(([r, sp, dash], i) => {
    g.save(); g.translate(W / 2, REEL.cy); g.rotate(t * sp * fast);
    g.setLineDash(dash); g.strokeStyle = rgba(i === 1 ? GOLD : CYAN, 0.16); g.lineWidth = i === 2 ? 6 : 2;
    g.beginPath(); g.arc(0, 0, r, 0, Math.PI * 2); g.stroke(); g.restore();
  });
  g.setLineDash([]);
  const sy = ((t * 260) % (H + 200)) - 100;
  const gr = g.createLinearGradient(0, sy - 60, 0, sy);
  gr.addColorStop(0, "rgba(94,231,255,0)"); gr.addColorStop(1, "rgba(94,231,255,0.06)");
  g.fillStyle = gr; g.fillRect(0, sy - 60, W, 60);
}

function drawTitle(g, now) {
  const t = (now - t0) / 1000;
  g.font = `${CELL}px ${MONO}`; g.textBaseline = "top"; g.textAlign = "left";
  for (const m of titleCells) {
    if (t < m.d) continue;
    let ch, color;
    if (t < m.d + 0.3) { ch = pick("01#%&*+=?"); color = "#e8fbff"; }
    else {
      const sweep = Math.sin(m.c * 0.25 - now * 0.003) > 0.6;
      const glint = Math.sin(now * 0.003 + m.tw * 200) > 0.992;
      ch = glint ? "*" : m.edge ? "#" : m.ch;
      color = glint ? "#fff" : m.edge ? (sweep ? "#fff3c4" : GOLD) : sweep ? "#bff6ff" : "#2aa6c4";
    }
    g.fillStyle = color; g.fillText(ch, m.x, m.y);
  }
  text(g, "// LAB DE INVENTOS · sorteo del próximo proyecto", W / 2, 410, 26, rgba(CYAN, 0.75), "center");
}

function drawCard(g, p, cy, focus, blur, highlight, now) {
  const x0 = REEL.x0 + 20, x1 = REEL.x1 - 20, h = REEL.cardH, y0 = cy - h / 2, y1 = cy + h / 2;
  const d = level(p.difficulty), col = d.color;
  g.globalAlpha = lerp(0.35, 1, focus);
  g.fillStyle = rgba(col, highlight ? 0.12 : 0.05);
  g.beginPath(); g.roundRect(x0, y0, x1 - x0, h, 18); g.fill();
  g.strokeStyle = rgba(col, highlight ? 0.95 : 0.5); g.lineWidth = highlight ? 4 : 2; g.stroke();
  g.fillStyle = col; g.fillRect(x0, y0 + 18, 8, h - 36);
  text(g, catName(p.category).toUpperCase(), x0 + 40, y0 + 36, 24, rgba(CYAN, 0.8), "left");
  if (p.completed) text(g, "✓ COMPLETADO", x1 - 30, y0 + 36, 24, "#7dffa8", "right", "bold");
  // name (motion blur swaps letters for streaks while spinning)
  const f = fitText(g, p.name, x1 - x0 - 90, 66, 32);
  const smear = (s) => (blur > 0.05 ? [...s].map((c) => (c !== " " && Math.random() < blur * 0.55 ? pick("|:¦!") : c)).join("") : s);
  const ny = cy + 4 - (f.lines.length - 1) * f.z * 0.58;
  f.lines.forEach((l, i) => text(g, smear(l), x0 + 40, ny + i * f.z * 1.12, f.z, highlight ? "#ffffff" : "#d8eef5", "left", "bold"));
  const by = y1 - 32;
  for (let i = 0; i < 5; i++) { g.fillStyle = i < p.difficulty ? col : rgba(col, 0.18); g.fillRect(x0 + 40 + i * 30, by - 8, 22, 16); }
  text(g, `NIVEL ${p.difficulty} · ${d.time}`, x0 + 204, by, 24, col, "left", "bold");
  g.globalAlpha = 1;
  if (highlight) brackets(g, x0 - 12, y0 - 12, x1 + 12, y1 + 12, 34, rgba(col, 0.6 + 0.4 * Math.sin(now * 0.008)), 4);
}

function drawReel(g, now) {
  const { x0, x1, top, bottom, cy, rowH } = REEL;
  g.save();
  g.beginPath(); g.rect(x0 - 40, top, x1 - x0 + 80, bottom - top); g.clip();
  const base = Math.round(pos), blur = clamp((speed - 4) / 22, 0, 1);
  let drawPos = pos;
  if (phase === "result") { const tb = (now - resultAt) / 1000; drawPos = pos + 0.12 * Math.exp(-tb * 7) * Math.sin(tb * 26); }
  for (let k = -2; k <= 2; k++) {
    const i = base + k, p = strip[i];
    if (!p) continue;
    const y = cy + (i - drawPos) * rowH;
    drawCard(g, p, y, clamp(1 - Math.abs(y - cy) / (rowH * 1.1), 0, 1), blur, phase === "result" && i === base, now);
  }
  // fade: previous and next stay partially visible
  const gr = g.createLinearGradient(0, top, 0, bottom);
  gr.addColorStop(0, "rgba(0,0,0,1)"); gr.addColorStop(0.22, "rgba(0,0,0,0.55)"); gr.addColorStop(0.36, "rgba(0,0,0,0)");
  gr.addColorStop(0.64, "rgba(0,0,0,0)"); gr.addColorStop(0.78, "rgba(0,0,0,0.55)"); gr.addColorStop(1, "rgba(0,0,0,1)");
  g.fillStyle = gr; g.fillRect(x0 - 40, top, x1 - x0 + 80, bottom - top);
  g.restore();
  const lc = phase === "result" ? level(result.difficulty).color : CYAN;
  text(g, "▶", x0 - 22, cy, 40, lc, "center");
  text(g, "◀", x1 + 22, cy, 40, lc, "center");
  g.strokeStyle = rgba(CYAN, 0.25); g.lineWidth = 1;
  g.beginPath(); g.moveTo(x0 - 40, top); g.lineTo(x1 + 40, top); g.moveTo(x0 - 40, bottom); g.lineTo(x1 + 40, bottom); g.stroke();
}

function drawControls(g, now) {
  buttons.length = 0;
  const pulse = 0.5 + 0.5 * Math.sin(now * 0.005);
  const y0 = 1330, y1 = 1450;
  if (phase === "spinning") {
    text(g, "SORTEANDO" + ".".repeat(1 + (Math.floor(now / 250) % 3)), W / 2, (y0 + y1) / 2, 44, rgba(CYAN, 0.7), "center", "bold");
  } else if (phase === "result") {
    button(g, "spin", 110, y0, 520, y1, "↻ OTRA VEZ", CYAN, false);
    if (result.completed) text(g, "✓ COMPLETADO", 765, (y0 + y1) / 2, 40, "#7dffa8", "center", "bold");
    else button(g, "done", 560, y0, 970, y1, "✓ COMPLETADO", "#7dffa8", false);
  } else if (phase === "empty") {
    text(g, "No hay proyectos elegibles", W / 2, y0 + 10, 40, GOLD, "center", "bold");
    button(g, "filters", 290, y0 + 60, 790, y1 + 60, "CAMBIAR FILTROS", GOLD, true, pulse);
  } else if (phase === "idle") {
    button(g, "spin", 290, y0, 790, y1, "▶ SORTEAR", GOLD, true, pulse);
  }
  const cursor = Math.floor(now / 500) % 2 ? "_" : " ";
  let msg = "";
  if (phase === "idle") msg = `> ¿qué invento toca construir?${cursor}`;
  else if (phase === "result") msg = markedAt ? `> completado. ¡al próximo!${cursor}` : now - resultAt > 900 ? `> a construirlo con IA${cursor}` : "";
  if (msg) text(g, msg, W / 2, 1530, 32, rgba(CYAN, 0.85), "center");
  buttons.push({ id: "mute", x0: 940, y0: 20, x1: 1070, y1: 90 });
  text(g, soundOn ? "♪ ON" : "♪ OFF", 1040, 55, 26, soundOn ? rgba(CYAN, 0.8) : DIM, "right", "bold");
}

function drawOdds(g) {
  const odds = levelOdds(), x0 = 110, x1 = 970, y = 1640, w = (x1 - x0) / 5;
  text(g, "PROBABILIDAD POR NIVEL", W / 2, 1600, 22, DIM, "center");
  odds.forEach((o, i) => {
    const bx = x0 + i * w + 10, bw = w - 20, active = o.p > 0;
    g.fillStyle = rgba(o.color, active ? 0.12 : 0.03); g.fillRect(bx, y, bw, 120);
    g.strokeStyle = rgba(o.color, active ? 0.6 : 0.15); g.lineWidth = 2; g.strokeRect(bx, y, bw, 120);
    text(g, `N${o.level}`, bx + bw / 2, y + 30, 26, active ? o.color : DIM, "center", "bold");
    text(g, active ? `${Math.round(o.p * 100)}%` : "—", bx + bw / 2, y + 72, 34, active ? "#e8fbff" : DIM, "center", "bold");
    text(g, o.time, bx + bw / 2, y + 104, 18, active ? rgba(o.color, 0.8) : DIM, "center");
  });
  const cats = !filters.categories ? "todas las categorías" : filters.categories.length ? filters.categories.map(catName).join(", ") : "ninguna categoría";
  const f = fitText(g, `${eligible().length} elegibles · ${projects.filter((p) => p.completed).length} completados · ${cats}`, 960, 22, 14, "");
  text(g, f.lines.join(" "), W / 2, 1830, f.z, DIM, "center");
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  if (phase === "spinning") {
    const t = (now - spinStart) / spinDur, end = strip.length - 3;
    pos = 1 + (end - 1) * profile(t);
    if (t >= 1) { pos = end; land(now); }
  }
  speed = Math.abs(pos - prevPos) / Math.max(dt, 0.001); prevPos = pos;
  const tick = Math.round(pos);
  if (tick !== lastTick) { lastTick = tick; if (phase === "spinning") sfx.tick(); }
  for (let i = sparks.length - 1; i >= 0; i--) {
    const s = sparks[i]; s.vx *= 0.96; s.vy = s.vy * 0.96 + 300 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt * 0.7;
    if (s.life <= 0) sparks.splice(i, 1);
  }

  lctx.clearRect(0, 0, W, H);
  drawBackground(lctx, now);
  drawTitle(lctx, now);
  if (phase !== "loading") { drawReel(lctx, now); drawControls(lctx, now); drawOdds(lctx); }
  for (const s of sparks) { lctx.globalAlpha = clamp(s.life, 0, 1); text(lctx, s.ch, s.x, s.y, 30, s.col, "center", "bold"); }
  lctx.globalAlpha = 1;

  ctx.globalCompositeOperation = "source-over";
  ctx.fillStyle = "#000"; ctx.fillRect(0, 0, W, H);
  bctx.clearRect(0, 0, bloom.width, bloom.height);
  bctx.filter = "blur(3px)"; bctx.drawImage(layer, 0, 0, bloom.width, bloom.height); bctx.filter = "none";
  ctx.globalCompositeOperation = "lighter";
  ctx.globalAlpha = 0.55; ctx.drawImage(bloom, 0, 0, W, H);
  ctx.globalAlpha = 1; ctx.drawImage(layer, 0, 0);
  ctx.globalCompositeOperation = "source-over";
  updateHud(now);
  requestAnimationFrame(frame);
}

// ---------------------------------------------------------------- side panel (catalog + filters)
const $ = (id) => document.getElementById(id);
const panel = $("panel");
const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
function togglePanel(open = panel.classList.contains("hidden")) {
  panel.classList.toggle("hidden", !open);
  $("openPanel").classList.toggle("hidden", open || hideChrome);
  if (open) renderPanel();
}
function afterFilterChange() {
  save(); renderFilters();
  if (phase === "empty" && eligible().length) phase = "idle";
  else if (phase === "idle" && !eligible().length) phase = "empty";
}
function chip(on, html, onToggle) {
  const el = document.createElement("label"); el.className = "chip" + (on ? "" : " off");
  el.innerHTML = `<input type="checkbox" ${on ? "checked" : ""}/> ${html}`;
  el.querySelector("input").onchange = (e) => onToggle(e.target.checked);
  return el;
}
// toggles one value inside a filter list where null means "all selected"
function toggleIn(key, all, value, on) {
  let sel = filters[key] ? [...filters[key]] : [...all];
  sel = on ? [...sel, value] : sel.filter((x) => x !== value);
  filters[key] = sel.length === all.length ? null : sel;
  afterFilterChange();
}
function renderFilters() {
  const catBox = $("catFilters"); catBox.innerHTML = "";
  const allCats = DATA.categories.map((c) => c.id);
  for (const c of DATA.categories) {
    const n = projects.filter((p) => p.category === c.id && (filters.includeCompleted || !p.completed)).length;
    const on = !filters.categories || filters.categories.includes(c.id);
    catBox.append(chip(on, `${esc(c.name)} <span class="muted">${n}</span>`, (v) => toggleIn("categories", allCats, c.id, v)));
  }
  const lvBox = $("levelFilters"); lvBox.innerHTML = "";
  const allLv = DATA.difficulties.map((d) => d.level), odds = levelOdds();
  for (const d of DATA.difficulties) {
    const on = !filters.levels || filters.levels.includes(d.level);
    const p = odds.find((o) => o.level === d.level).p;
    lvBox.append(chip(on, `<span class="dot" style="background:${d.color}"></span> ${d.level} · ${d.time} <span class="muted">${Math.round(p * 100)}%</span>`,
      (v) => toggleIn("levels", allLv, d.level, v)));
  }
  $("includeDone").checked = filters.includeCompleted;
  const n = eligible().length;
  $("eligibleInfo").textContent = n ? `${n} proyectos elegibles para el próximo sorteo.` : "No hay proyectos elegibles: activá más categorías o niveles.";
}
function renderList() {
  const q = slugify($("search").value), st = $("statusFilter").value;
  const list = $("list"); list.innerHTML = "";
  const rows = projects.filter((p) => (!q || slugify(p.name).includes(q)) && (st === "all" || (st === "done") === !!p.completed));
  for (const p of rows) {
    const row = document.createElement("div"); row.className = "row" + (p.completed ? " done" : "");
    row.innerHTML = `
      <input type="checkbox" title="Completado" ${p.completed ? "checked" : ""}/>
      <input type="text" aria-label="Nombre" />
      <select title="Categoría">${DATA.categories.map((c) => `<option value="${c.id}" ${c.id === p.category ? "selected" : ""}>${esc(c.name)}</option>`).join("")}</select>
      <select title="Dificultad">${DATA.difficulties.map((d) => `<option ${d.level === p.difficulty ? "selected" : ""}>${d.level}</option>`).join("")}</select>
      <button title="Eliminar">🗑</button>`;
    const [chk, name] = row.querySelectorAll("input");
    const [cat, lv] = row.querySelectorAll("select");
    name.value = p.name;
    name.style.borderLeft = `3px solid ${level(p.difficulty).color}`;
    chk.onchange = () => { p.completed = chk.checked; afterFilterChange(); renderList(); };
    name.onchange = () => { const v = name.value.trim(); if (v) { p.name = v; save(); } else name.value = p.name; };
    cat.onchange = () => { p.category = cat.value; afterFilterChange(); };
    lv.onchange = () => { p.difficulty = +lv.value; afterFilterChange(); renderList(); };
    row.querySelector("button").onclick = () => {
      if (!confirm(`¿Eliminar "${p.name}" del catálogo?`)) return;
      projects = projects.filter((x) => x !== p); afterFilterChange(); renderList();
    };
    list.append(row);
  }
  if (!rows.length) list.innerHTML = `<p class="muted">Sin resultados.</p>`;
}
function renderPanel() { if (!DATA.categories.length || panel.classList.contains("hidden")) return; renderFilters(); renderList(); }
function setupPanel() {
  $("openPanel").onclick = () => togglePanel(true);
  $("closePanel").onclick = () => togglePanel(false);
  $("includeDone").onchange = (e) => { filters.includeCompleted = e.target.checked; afterFilterChange(); };
  $("search").oninput = renderList;
  $("statusFilter").onchange = renderList;
  $("addCat").innerHTML = DATA.categories.map((c) => `<option value="${c.id}">${esc(c.name)}</option>`).join("");
  $("addLevel").innerHTML = DATA.difficulties.map((d) => `<option>${d.level}</option>`).join("");
  $("addForm").onsubmit = (e) => {
    e.preventDefault();
    const name = $("addName").value.trim(); if (!name) return;
    const base = slugify(name) || "proyecto"; let id = base, k = 2;
    while (projects.some((p) => p.id === id)) id = `${base}-${k++}`;
    projects.unshift({ id, name, category: $("addCat").value, difficulty: +$("addLevel").value, completed: false });
    $("addName").value = ""; afterFilterChange(); renderList();
  };
  $("exportJson").onclick = () => {
    const blob = new Blob([JSON.stringify({ ...DATA, projects }, null, 2)], { type: "application/json" });
    const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = "projects.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $("resetCatalog").onclick = () => {
    if (!confirm("¿Volver al catálogo original? Se pierden los cambios y los completados.")) return;
    projects = structuredClone(DATA.projects); filters = { ...DEFAULT_FILTERS };
    afterFilterChange(); renderList();
  };
}

// ---------------------------------------------------------------- help, recording, controls
let hudOn = true, hudNext = 0, rec = null, recChunks = [], recStart = 0, hideChrome = false;
function updateHud(now) {
  if (!hudOn || now < hudNext) return; hudNext = now + 200;
  hud.textContent =
    `🎰 [Espacio] sortear · [C] catálogo y filtros · [M] sonido ${soundOn ? "on" : "off"}\n` +
    `[G] grabar · [H] ocultar ayuda · [F] pantalla completa\n` +
    (rec ? `● GRABANDO ${((now - recStart) / 1000).toFixed(1)} s · [G] para terminar` : `Grabación: [G] graba el lienzo 1080×1920 con audio`);
  hud.classList.toggle("rec", !!rec);
}
function setHud(on) { hudOn = on; hud.classList.toggle("hidden", !on); }
function toggleRec() {
  if (rec) { rec.stop(); return; }
  initAudio();
  const stream = canvas.captureStream(60);
  if (recDest) for (const t of recDest.stream.getAudioTracks()) stream.addTrack(t);
  const types = ["video/mp4;codecs=avc1.640028,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm"];
  const mimeType = types.find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)) || "";
  const r = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 16_000_000 });
  recChunks = [];
  r.ondataavailable = (e) => { if (e.data.size) recChunks.push(e.data); };
  r.onstop = () => {
    const blob = new Blob(recChunks, { type: r.mimeType });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `builder-roulette-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.${r.mimeType.includes("mp4") ? "mp4" : "webm"}`;
    a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    rec = null;
  };
  r.start(250); rec = r; recStart = performance.now();
}
function setSound(on) { soundOn = on; if (out) out.gain.setTargetAtTime(on ? 0.8 : 0, ac.currentTime, 0.05); }

canvas.addEventListener("pointerdown", (e) => {
  initAudio();
  const b = canvas.getBoundingClientRect();
  const x = ((e.clientX - b.left) / b.width) * W, y = ((e.clientY - b.top) / b.height) * H;
  const hit = buttons.find((k) => x >= k.x0 && x <= k.x1 && y >= k.y0 && y <= k.y1);
  if (!hit) return;
  if (hit.id === "spin") spin();
  else if (hit.id === "done") markCompleted();
  else if (hit.id === "filters") togglePanel(true);
  else if (hit.id === "mute") { setSound(!soundOn); sfx.click(); }
});
addEventListener("keydown", (e) => {
  if (e.target.closest?.("input, select, textarea, button")) return;
  const k = e.key.toLowerCase();
  if (k === " " || k === "enter") { e.preventDefault(); if (phase === "empty") togglePanel(true); else spin(); }
  else if (k === "c") togglePanel();
  else if (k === "escape") togglePanel(false);
  else if (k === "m") setSound(!soundOn);
  else if (k === "g") toggleRec();
  else if (k === "h") setHud(!hudOn);
  else if (k === "f") { if (!document.fullscreenElement) document.documentElement.requestFullscreen?.(); else document.exitFullscreen?.(); }
});
addEventListener("resize", fit);
fit();
const params = new URLSearchParams(location.search);
if (params.get("hud") === "0") { setHud(false); hideChrome = true; $("openPanel").classList.add("hidden"); }
requestAnimationFrame(frame);
loadData().then(() => {
  setupPanel(); idleStrip();
  phase = eligible().length ? "idle" : "empty";
  if (params.has("spin")) setTimeout(spin, 600); // ?spin: sortea solo al cargar, para ensayar
}).catch((err) => { console.error(err); hud.textContent = "No se pudo cargar data/projects.json. Abrilo con un servidor local."; });
