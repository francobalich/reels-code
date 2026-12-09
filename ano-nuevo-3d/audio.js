// Sonido de Año Nuevo sintetizado con Web Audio (sin archivos ni derechos de autor):
// "Auld Lang Syne" (canción tradicional escocesa, dominio público) con campanas,
// colchón de acordes y bajo, más efectos: cohetes, explosiones, corcho y brindis.

let ac = null, master, recDest, musicGain, sfxGain, noiseBuf = null;
let playing = false, timer = null, musicOn = true;
let melIdx = 0, melTime = 0, beatCount = 0, beatTime = 0;

const BEAT = 60 / 92;
const N = {
  F2: 87.31, G2: 98, A2: 110, C3: 130.81, D3: 146.83, E3: 164.81,
  G3: 196, A3: 220, B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, G4: 392, A4: 440, B4: 493.88,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568,
  E7: 2637, A7: 3520,
};
// 8 compases de 4 tiempos (32 tiempos); el último G4 es la anacrusa del loop
const MEL = (
  "C5 1.5,C5 .5,C5 1,E5 1,D5 1.5,C5 .5,D5 1,E5 1,C5 1.5,C5 .5,E5 1,G5 1,A5 3,A5 1," +
  "G5 1.5,E5 .5,E5 1,C5 1,D5 1.5,C5 .5,D5 1,E5 .5,D5 .5,C5 1.5,A4 .5,A4 1,G4 1,C5 3,G4 1"
).split(",").map((s) => { const [n, b] = s.split(" "); return [N[n], +b]; });
const CH = {
  C: { root: N.C3, fifth: N.G2, pad: [N.C4, N.E4, N.G4] },
  G: { root: N.G2, fifth: N.D3, pad: [N.B3, N.D4, N.G4] },
  F: { root: N.F2, fifth: N.C3, pad: [N.A3, N.C4, N.F4] },
};
const BARS = "C G C F C G F C".split(" ").map((c) => CH[c]);

export function initAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  master = ac.createGain(); master.gain.value = 0.85;
  master.connect(comp); comp.connect(ac.destination);
  recDest = ac.createMediaStreamDestination(); comp.connect(recDest);
  musicGain = ac.createGain(); musicGain.gain.value = musicOn ? 0.5 : 0; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = 0.85; sfxGain.connect(master);
}
export const audioReady = () => !!ac && ac.state === "running";
export const audioStream = () => (recDest ? recDest.stream : null);
export const isMusicOn = () => musicOn;

// ---- instrumentos
function env(g, t, vol, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}
function bell(t, f, dur, vol, dest, ratio = 3.5) {
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  car.frequency.value = f; mod.frequency.value = f * ratio;
  mg.gain.setValueAtTime(f * 1.6, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(dest);
  env(g, t, vol, 0.006, dur);
  car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
}
function tone(t, f, dur, vol, dest, type = "triangle", attack = 0.01) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest);
  env(g, t, vol, attack, dur);
  o.start(t); o.stop(t + dur + 0.05);
  return o;
}
function noise(t, dur, vol, dest, type = "lowpass", freq = 1000, q = 0.7) {
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = type; f.frequency.value = freq; f.Q.value = q;
  s.connect(f); f.connect(g); g.connect(dest);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.start(t, Math.random() * 1.5); s.stop(t + dur + 0.05);
  return f;
}
function panned(pan) {
  const p = ac.createStereoPanner(); p.pan.value = Math.max(-1, Math.min(1, pan)); p.connect(sfxGain); return p;
}

// ---- secuenciador
function schedule() {
  const ahead = ac.currentTime + 0.3;
  while (melTime < ahead) {
    const [f, b] = MEL[melIdx];
    bell(melTime, f, Math.min(1.8, b * BEAT * 1.5), 0.17, musicGain, 2);
    melTime += b * BEAT; melIdx = (melIdx + 1) % MEL.length;
  }
  while (beatTime < ahead) {
    const ch = BARS[Math.floor(beatCount / 4) % BARS.length], beat = beatCount % 4;
    if (beat === 0) {
      tone(beatTime, ch.root, BEAT * 1.8, 0.28, musicGain, "sine");
      for (const n of ch.pad) tone(beatTime, n, BEAT * 4, 0.035, musicGain, "triangle", 0.4);
    }
    if (beat === 2) tone(beatTime, ch.fifth, BEAT * 1.8, 0.22, musicGain, "sine");
    beatTime += BEAT; beatCount++;
  }
}
export function startMusic(delay = 0) {
  if (!ac || playing) return;
  playing = true; melIdx = 0; beatCount = 0;
  melTime = beatTime = ac.currentTime + 0.1 + delay;
  schedule(); timer = setInterval(schedule, 50);
}
export function stopMusic() { if (playing) { playing = false; clearInterval(timer); } }
export function toggleMusic() {
  musicOn = !musicOn;
  if (ac) musicGain.gain.setTargetAtTime(musicOn ? 0.5 : 0, ac.currentTime, 0.08);
  return musicOn;
}

// ---- efectos
export function sfxCity() {
  if (!ac) return;
  const t = ac.currentTime;
  [N.C4, N.G4, N.C5, N.E5, N.G5].forEach((f, i) => bell(t + i * 0.09, f, 1.6, 0.09, sfxGain, 2));
  const f = noise(t, 1.2, 0.12, sfxGain, "bandpass", 400, 1.2);
  f.frequency.exponentialRampToValueAtTime(3000, t + 1.1);
}
export function sfxTick(n) {
  if (!ac) return;
  const t = ac.currentTime;
  tone(t, n === 1 ? 1318.5 : 987.8, 0.35, 0.22, sfxGain, "sine", 0.005);
  tone(t, 110, 0.18, 0.3, sfxGain, "sine", 0.002);
}
export function sfxBoom() {
  if (!ac) return;
  const t = ac.currentTime;
  noise(t, 2.2, 0.9, sfxGain, "lowpass", 380);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(70, t); o.frequency.exponentialRampToValueAtTime(28, t + 1.2);
  o.connect(g); g.connect(sfxGain); env(g, t, 0.8, 0.01, 1.4); o.start(t); o.stop(t + 1.5);
  for (let i = 0; i < 40; i++) noise(t + 0.2 + Math.random() * 1.6, 0.04, 0.12 + Math.random() * 0.12, sfxGain, "highpass", 4000);
}
export function sfxLaunch(x = 0.5) {
  if (!ac) return;
  const t = ac.currentTime, out = panned((x - 0.5) * 1.4);
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(500, t); o.frequency.exponentialRampToValueAtTime(1900, t + 0.9);
  o.connect(g); g.connect(out); env(g, t, 0.05, 0.05, 1.0); o.start(t); o.stop(t + 1.05);
  noise(t, 0.9, 0.06, out, "bandpass", 2500, 2);
}
export function sfxBurst(x = 0.5, big = false) {
  if (!ac) return;
  const t = ac.currentTime, out = panned((x - 0.5) * 1.4);
  noise(t, big ? 1.4 : 0.9, big ? 0.7 : 0.45, out, "lowpass", big ? 600 : 900);
  for (let i = 0; i < (big ? 18 : 9); i++) noise(t + 0.15 + Math.random() * 0.9, 0.03, 0.08 + Math.random() * 0.08, out, "highpass", 5000);
}
export function sfxPop() {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(520, t); o.frequency.exponentialRampToValueAtTime(110, t + 0.08);
  o.connect(g); g.connect(sfxGain); env(g, t, 0.7, 0.002, 0.12); o.start(t); o.stop(t + 0.15);
  noise(t, 0.06, 0.5, sfxGain, "highpass", 1500);
  noise(t + 0.05, 1.2, 0.18, sfxGain, "highpass", 3000); // efervescencia
}
export function sfxClink() {
  if (!ac) return;
  const t = ac.currentTime;
  bell(t, N.E7, 1.6, 0.16, sfxGain, 1.41);
  bell(t + 0.012, N.A7, 1.3, 0.12, sfxGain, 1.41);
  bell(t + 0.02, 3135, 1.0, 0.08, sfxGain, 1.41);
}
export function sfxFinale() {
  if (!ac) return;
  const t = ac.currentTime;
  [N.C5, N.E5, N.G5, N.C6, N.E6, N.G6].forEach((f, i) => bell(t + i * 0.08, f, 2.4, 0.13, sfxGain, 2));
}
