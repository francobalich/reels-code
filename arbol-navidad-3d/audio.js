// Música navideña sintetizada con Web Audio (sin archivos ni derechos de autor):
// "Jingle Bells" (James Lord Pierpont, 1857, dominio público) con campanas FM,
// bajo, acordes y cascabeles. También efectos para cada etapa.
// Todo sale por los parlantes y por un stream que se usa al grabar el video.

let ac = null, master, recDest, musicGain, sfxGain;
let playing = false, timer = null, musicOn = true;
let melIdx = 0, melTime = 0, beatCount = 0, beatTime = 0, noiseBuf = null;

const BEAT = 60 / 140;
const N = {
  F2: 87.31, G2: 98, A2: 110, C3: 130.81, D3: 146.83,
  B3: 246.94, C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, Fs4: 369.99, G4: 392, A4: 440,
  C5: 523.25, D5: 587.33, E5: 659.25, F5: 698.46, G5: 783.99, A5: 880, C6: 1046.5, E6: 1318.5, G6: 1568,
};
// estribillo: 16 compases de 4 tiempos (64 tiempos)
const MEL = (
  "E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4," +
  "F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 .5,E5 .5,E5 1,D5 1,D5 1,E5 1,D5 2,G5 2," +
  "E5 1,E5 1,E5 2,E5 1,E5 1,E5 2,E5 1,G5 1,C5 1.5,D5 .5,E5 4," +
  "F5 1,F5 1,F5 1.5,F5 .5,F5 1,E5 1,E5 1,E5 .5,E5 .5,G5 1,G5 1,F5 1,D5 1,C5 4"
).split(",").map((s) => { const [n, b] = s.split(" "); return [N[n], +b]; });
const CHORD = {
  C: { root: N.C3, fifth: N.G2, notes: [N.C4, N.E4, N.G4] },
  F: { root: N.F2, fifth: N.C3, notes: [N.F4, N.A4, N.C5] },
  D: { root: N.D3, fifth: N.A2, notes: [N.D4, N.Fs4, N.A4] },
  G: { root: N.G2, fifth: N.D3, notes: [N.B3, N.D4, N.G4] },
};
const BARS = "C C C C F C D G C C C C F C G C".split(" ").map((c) => CHORD[c]);

export function initAudio() {
  if (ac) { if (ac.state === "suspended") ac.resume(); return; }
  ac = new AudioContext();
  const comp = ac.createDynamicsCompressor();
  master = ac.createGain(); master.gain.value = 0.85;
  master.connect(comp); comp.connect(ac.destination);
  recDest = ac.createMediaStreamDestination(); comp.connect(recDest);
  musicGain = ac.createGain(); musicGain.gain.value = musicOn ? 0.55 : 0; musicGain.connect(master);
  sfxGain = ac.createGain(); sfxGain.gain.value = 0.8; sfxGain.connect(master);
}
export const audioReady = () => !!ac && ac.state === "running";
export const audioStream = () => (recDest ? recDest.stream : null);
export const isMusicOn = () => musicOn;

// ---- instrumentos
function bell(t, f, dur, vol, dest) { // campana FM
  const car = ac.createOscillator(), mod = ac.createOscillator(), mg = ac.createGain(), g = ac.createGain();
  car.frequency.value = f; mod.frequency.value = f * 3.5;
  mg.gain.setValueAtTime(f * 2, t); mg.gain.exponentialRampToValueAtTime(1, t + dur);
  mod.connect(mg); mg.connect(car.frequency); car.connect(g); g.connect(dest);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.005);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  car.start(t); mod.start(t); car.stop(t + dur + 0.05); mod.stop(t + dur + 0.05);
}
function pluck(t, f, dur, vol, dest, type = "triangle") {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.value = f; o.connect(g); g.connect(dest);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.start(t); o.stop(t + dur + 0.05);
}
function jingle(t, vol, dest) { // cascabeles: ruido filtrado
  if (!noiseBuf) {
    noiseBuf = ac.createBuffer(1, ac.sampleRate * 0.3, ac.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noiseBuf; f.type = "highpass"; f.frequency.value = 7000;
  s.connect(f); f.connect(g); g.connect(dest);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
  s.start(t); s.stop(t + 0.2);
}

// ---- secuenciador con anticipación
function schedule() {
  const ahead = ac.currentTime + 0.25;
  while (melTime < ahead) {
    const [f, b] = MEL[melIdx];
    bell(melTime, f, Math.min(1.2, b * BEAT * 1.6), 0.2, musicGain);
    melTime += b * BEAT; melIdx = (melIdx + 1) % MEL.length;
  }
  while (beatTime < ahead) {
    const ch = BARS[Math.floor(beatCount / 4) % BARS.length], beat = beatCount % 4;
    if (beat === 0) pluck(beatTime, ch.root, 0.4, 0.3, musicGain, "sine");
    if (beat === 2) pluck(beatTime, ch.fifth, 0.4, 0.24, musicGain, "sine");
    if (beat % 2 === 1) for (const n of ch.notes) pluck(beatTime, n, 0.18, 0.045, musicGain);
    jingle(beatTime, 0.07, musicGain);
    jingle(beatTime + BEAT / 2, 0.035, musicGain);
    beatTime += BEAT; beatCount++;
  }
}
export function startMusic() {
  if (!ac || playing) return;
  playing = true; melIdx = 0; beatCount = 0;
  melTime = beatTime = ac.currentTime + 0.6; // entra después del efecto del árbol
  schedule(); timer = setInterval(schedule, 50);
}
export function stopMusic() {
  if (!playing) return;
  playing = false; clearInterval(timer);
}
export function toggleMusic() {
  musicOn = !musicOn;
  if (ac) musicGain.gain.setTargetAtTime(musicOn ? 0.55 : 0, ac.currentTime, 0.08);
  return musicOn;
}

// ---- efectos
export function sfxTree() {
  if (!ac) return;
  const t = ac.currentTime, up = [N.C5, N.D5, N.E5, N.G5, N.A5, N.C6, N.E6, N.G6];
  up.forEach((f, i) => bell(t + i * 0.07, f, 1.4, 0.13, sfxGain));
  for (let i = 0; i < 6; i++) jingle(t + i * 0.09, 0.08, sfxGain);
}
export function sfxGift() {
  if (!ac) return;
  const t = ac.currentTime;
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = "sine"; o.frequency.setValueAtTime(180, t); o.frequency.exponentialRampToValueAtTime(60, t + 0.15);
  o.connect(g); g.connect(sfxGain);
  g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
  o.start(t); o.stop(t + 0.25);
  bell(t + 0.03, [N.G5, N.E5, N.C6, N.A5, N.D5][(Math.random() * 5) | 0], 0.7, 0.1, sfxGain);
}
export function sfxMessage() {
  if (!ac) return;
  const t = ac.currentTime;
  [N.C5, N.E5, N.G5, N.C6, N.E6].forEach((f, i) => bell(t + i * 0.08, f, 2.2, 0.15, sfxGain));
  for (let i = 0; i < 10; i++) jingle(t + i * 0.07, 0.09, sfxGain);
}
