// TRILHA PADRÃO dos vídeos do The Summit, feita por código (sem IA e sem direito autoral de ninguém).
// Clima de "jornal": pulso de piano elétrico, baixo, bumbo leve e chimbal, em Lá menor, 96 BPM.
// Gera musica-padrao.wav (45 s, emenda em loop); a versão usada pelos vídeos é trilha.m4a (a mesma, convertida:
// ffmpeg -i musica-padrao.wav -c:a aac -b:a 160k trilha.m4a). Para usar outra música, coloque um arquivo
// musica.mp3 nesta pasta: o gerador de vídeo prefere ele.
//
// Uso: node musica.mjs

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SR = 44100;
const BPM = 96;
const BATIDA = 60 / BPM;
const COMPASSO = BATIDA * 4;
const COMPASSOS = 18; // 18 compassos = 45 s
const N = Math.round(COMPASSOS * COMPASSO * SR);
const L = new Float32Array(N);
const R = new Float32Array(N);

const freq = (nota) => 440 * 2 ** ((nota - 69) / 12); // nota MIDI
// Am - F - C - G (cada acorde 1 compasso)
const ACORDES = [
  [57, 60, 64], // Am
  [53, 57, 60], // F
  [48, 52, 55], // C
  [55, 59, 62], // G
];

// ruído determinístico (sempre a mesma música)
let semente = 7;
const ruido = () => ((semente = (semente * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff) * 2 - 1;

function soma(ini, dur, fn, pan = 0, vol = 1) {
  const a = Math.round(ini * SR);
  const n = Math.round(dur * SR);
  const gl = vol * Math.cos((pan + 1) * Math.PI / 4);
  const gr = vol * Math.sin((pan + 1) * Math.PI / 4);
  for (let i = 0; i < n && a + i < N; i++) {
    const v = fn(i / SR);
    L[a + i] += v * gl;
    R[a + i] += v * gr;
  }
}

// piano elétrico (FM simples): ataque rápido, decai devagar
const epiano = (f) => (t) => {
  const env = Math.exp(-t * 3.2) * Math.min(1, t * 400);
  const mod = Math.sin(2 * Math.PI * f * 14 * t) * Math.exp(-t * 9) * 1.2;
  return Math.sin(2 * Math.PI * f * t + mod) * env;
};
// pad macio (camadas levemente desafinadas)
const pad = (f, dur) => (t) => {
  const env = Math.min(1, t / 0.6) * Math.min(1, (dur - t) / 0.5);
  let v = 0;
  for (const d of [-0.12, 0, 0.11]) v += Math.sin(2 * Math.PI * f * (1 + d / 100) * t) + 0.25 * Math.sin(2 * Math.PI * f * 2 * (1 + d / 100) * t);
  return (v / 3) * env;
};
const baixo = (f) => (t) => {
  const env = Math.min(1, t * 200) * Math.exp(-t * 2.2);
  return (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(4 * Math.PI * f * t)) * env;
};
const bumbo = (t) => Math.sin(2 * Math.PI * (48 + 90 * Math.exp(-t * 30)) * t) * Math.exp(-t * 9);
let hp = 0;
const chimbal = (t) => {
  const r = ruido();
  const v = r - hp;
  hp = r;
  return v * Math.exp(-t * 60);
};
const caixaSuave = (t) => (ruido() * 0.6 + Math.sin(2 * Math.PI * 190 * t) * 0.4) * Math.exp(-t * 18);

for (let c = 0; c < COMPASSOS; c++) {
  const t0 = c * COMPASSO;
  const ac = ACORDES[c % 4];
  const intro = c < 2; // 2 compassos só com pad e piano
  const fim = c >= COMPASSOS - 1;
  // pad
  for (const n of ac) soma(t0, COMPASSO + 0.3, pad(freq(n), COMPASSO + 0.3), 0, 0.05);
  // piano: colcheias em arpejo (padrão fixo, "notícia em andamento")
  const arp = [0, 1, 2, 1, 0, 2, 1, 2];
  arp.forEach((k, i) => {
    const nota = ac[k] + 12 + (i === 6 ? 12 : 0);
    soma(t0 + i * BATIDA / 2, 1.2, epiano(freq(nota)), i % 2 ? 0.35 : -0.35, 0.075);
  });
  if (intro) continue;
  // baixo: tônica no 1 e no "e" do 2, quinta no 3
  const raiz = ac[0] - 24;
  soma(t0, BATIDA * 1.4, baixo(freq(raiz)), 0, 0.22);
  soma(t0 + BATIDA * 1.5, BATIDA, baixo(freq(raiz)), 0, 0.16);
  soma(t0 + BATIDA * 2, BATIDA * 1.4, baixo(freq(raiz + 7)), 0, 0.18);
  if (fim) {
    soma(t0, 1, bumbo, 0, 0.45);
    continue;
  }
  // bateria leve
  for (let b = 0; b < 4; b++) {
    if (b === 0 || b === 2) soma(t0 + b * BATIDA, 0.5, bumbo, 0, 0.45);
    if (b === 1 || b === 3) soma(t0 + b * BATIDA, 0.3, caixaSuave, 0.1, 0.07);
    for (const s of [0, 0.5]) soma(t0 + (b + s) * BATIDA, 0.08, chimbal, 0.3, s ? 0.05 : 0.025);
  }
}

// eco curto no estéreo + normaliza + fade final
const atraso = Math.round(BATIDA * 0.75 * SR);
for (let i = N - 1; i >= atraso; i--) {
  L[i] += R[i - atraso] * 0.18;
  R[i] += L[i - atraso] * 0.18;
}
let pico = 0;
for (let i = 0; i < N; i++) pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
const ganho = 0.89 / pico;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0);
buf.writeUInt32LE(36 + N * 4, 4);
buf.write('WAVEfmt ', 8);
buf.writeUInt32LE(16, 16);
buf.writeUInt16LE(1, 20);
buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24);
buf.writeUInt32LE(SR * 4, 28);
buf.writeUInt16LE(4, 32);
buf.writeUInt16LE(16, 34);
buf.write('data', 36);
buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  const sat = (x) => Math.tanh(x * ganho * 1.1);
  buf.writeInt16LE(Math.round(sat(L[i]) * 32000), 44 + i * 4);
  buf.writeInt16LE(Math.round(sat(R[i]) * 32000), 46 + i * 4);
}
writeFileSync(join(AQUI, 'musica-padrao.wav'), buf);
console.log(`musica-padrao.wav: ${(N / SR).toFixed(1)} s`);
