// TRILHA DO MINUTO THE SUMMIT, feita por código (sem IA e sem direito autoral de ninguém).
// Lo-fi eletrônico pra ouvir de manhã: tranquilo, mas não arrastado. 100 BPM, com balanço (swing).
// Piano elétrico suave (acordes de jazz: Fmaj9 - Em7 - Dm9 - Cmaj9), bumbo macio, caixa abafada, chimbal com
// balanço, baixo grave arredondado, chiado de vinil e uma melodia leve na segunda metade. Som "quentinho"
// (agudos aparados e leve saturação de fita).
// Gera minuto/trilha-minuto.wav (62 s) e, se tiver ffmpeg, minuto/trilha-minuto.m4a (a que o vídeo usa).
// Para usar outra música: coloque minuto/musica.mp3 (o vídeo prefere ela).
//
// Uso: node minuto/musica.mjs

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SR = 44100;
const BPM = 100;
const BAT = 60 / BPM;
const COMP = BAT * 4;
const NCOMP = 26; // 26 compassos = 62,4 s
const SWING = 0.16; // atraso das semicolcheias do contratempo (fração da semicolcheia)
const N = Math.ceil(NCOMP * COMP * SR) + SR;
const L = new Float32Array(N);
const R = new Float32Array(N);
const freq = (n) => 440 * 2 ** ((n - 69) / 12);
// voicings no meio do teclado (MIDI)
const ACORDES = [
  [53, 57, 60, 64, 67], // Fmaj9  F A C E G
  [52, 55, 59, 62, 66], // Em7(9) E G B D F#
  [50, 53, 57, 60, 64], // Dm9    D F A C E
  [48, 52, 55, 59, 62], // Cmaj9  C E G B D
];
const BAIXO = [41, 40, 38, 36];
// partes: 0-1 só piano e vinil | 2-11 batida | 12-13 respiro (sem bumbo) | 14-23 batida + melodia | 24-25 final
const parte = (c) => (c < 2 ? 'abre' : c < 12 ? 'a' : c < 14 ? 'respiro' : c < 24 ? 'b' : 'fim');
let semente = 11;
const ruido = () => ((semente = (semente * 16807) % 2147483647) / 2147483647) * 2 - 1;
const somar = (i, v, pan = 0) => {
  if (i < 0 || i >= N) return;
  L[i] += v * (1 - Math.max(0, pan));
  R[i] += v * (1 + Math.min(0, pan));
};
// posição de uma semicolcheia com balanço
const semi = (c, s) => c * COMP + (s * BAT) / 4 + (s % 2 ? (SWING * BAT) / 4 : 0);

// piano elétrico (FM simples: brilho que some rápido, corpo que fica) com tremolo leve
function piano(t0, nota, dur, vel, pan) {
  const f = freq(nota);
  const i0 = Math.round(t0 * SR);
  const n = Math.round((dur + 0.6) * SR);
  for (let k = 0; k < n; k++) {
    const t = k / SR;
    const solta = t > dur ? Math.exp(-(t - dur) * 7) : 1;
    const env = Math.min(1, t * 300) * Math.exp(-t * 1.6) * solta;
    const ind = 1.6 * Math.exp(-t * 9);
    const mod = Math.sin(2 * Math.PI * f * t) * ind;
    const v = Math.sin(2 * Math.PI * f * t + mod) * 0.8 + Math.sin(2 * Math.PI * f * 2 * t) * 0.08 * Math.exp(-t * 4);
    const trem = 1 + 0.12 * Math.sin(2 * Math.PI * 4.2 * (t0 + t));
    somar(i0 + k, v * env * vel * trem, pan);
  }
}
// bumbo macio
function bumbo(t0, vel = 1) {
  const i0 = Math.round(t0 * SR);
  let fase = 0;
  for (let k = 0; k < 0.4 * SR; k++) {
    const t = k / SR;
    fase += (2 * Math.PI * (48 + 70 * Math.exp(-t * 35))) / SR;
    somar(i0 + k, Math.sin(fase) * Math.exp(-t * 7) * 0.75 * vel);
  }
}
// caixa abafada (corpo + ruído filtrado, sem estalo agudo)
function caixa(t0) {
  const i0 = Math.round(t0 * SR);
  let lp = 0;
  let hp = 0;
  for (let k = 0; k < 0.25 * SR; k++) {
    const t = k / SR;
    const x = ruido();
    lp += 0.25 * (x - lp); // tira o agudo
    const banda = lp - (hp += 0.02 * (lp - hp)); // tira o grave
    somar(i0 + k, (banda * 0.55 * Math.exp(-t * 16) + Math.sin(2 * Math.PI * 185 * t) * 0.18 * Math.exp(-t * 30)) * 0.55, -0.05);
  }
}
function chimbal(t0, vel, pan) {
  const i0 = Math.round(t0 * SR);
  let ant = 0;
  let lp = 0;
  for (let k = 0; k < 0.06 * SR; k++) {
    const x = ruido();
    const agudo = x - ant;
    ant = x;
    lp += 0.5 * (agudo - lp); // agudo, mas não estridente
    somar(i0 + k, lp * Math.exp((-k / SR) * 55) * 0.07 * vel, pan);
  }
}
// baixo grave arredondado (seno com um pouco de 2º harmônico)
function baixo(t0, nota, dur) {
  const f = freq(nota);
  const i0 = Math.round(t0 * SR);
  for (let k = 0; k < dur * SR; k++) {
    const t = k / SR;
    const env = Math.min(1, t * 120) * Math.min(1, (dur - t) * 40) * Math.exp(-t * 1.2);
    somar(i0 + k, (Math.sin(2 * Math.PI * f * t) + 0.15 * Math.sin(4 * Math.PI * f * t)) * env * 0.42);
  }
}
// melodia leve (tipo sininho suave) em pentatônica
function sino(t0, nota, vel = 1) {
  const f = freq(nota);
  const i0 = Math.round(t0 * SR);
  for (let k = 0; k < 0.9 * SR; k++) {
    const t = k / SR;
    const v = (Math.sin(2 * Math.PI * f * t) + 0.3 * Math.sin(2 * Math.PI * f * 3 * t) * Math.exp(-t * 6)) * Math.exp(-t * 3.2) * Math.min(1, t * 500);
    somar(i0 + k, v * 0.09 * vel, 0.25);
  }
}

// melodia: notas (MIDI) por semicolcheia de cada compasso da parte b (padrão de 2 compassos, varia no fim)
const FRASE = [
  [[0, 76], [3, 74], [6, 72], [10, 69]],
  [[0, 71], [4, 72], [8, 74], [14, 76]],
  [[0, 77], [3, 76], [6, 74], [10, 72]],
  [[0, 71], [6, 67], [8, 69]],
];

for (let c = 0; c < NCOMP; c++) {
  const p = parte(c);
  const ac = ACORDES[c % 4];
  // piano: acorde no 1, toque leve antecipado no "e" do 2 (bem lo-fi)
  const v = p === 'abre' || p === 'fim' ? 0.075 : 0.065;
  ac.forEach((n, i) => piano(c * COMP + i * 0.012, n, BAT * 2.4, v, i % 2 ? 0.2 : -0.2));
  if (p !== 'fim') ac.slice(1, 4).forEach((n, i) => piano(semi(c, 10) + i * 0.01, n, BAT * 1.2, v * 0.55, i % 2 ? -0.15 : 0.15));
  if (p === 'a' || p === 'b') {
    // bumbo: 1, o "e" do 2 (às vezes), 3 ; caixa no 2 e no 4
    bumbo(semi(c, 0));
    if (c % 2) bumbo(semi(c, 7), 0.6);
    bumbo(semi(c, 8), 0.9);
    caixa(semi(c, 4));
    caixa(semi(c, 12));
  }
  if (p !== 'abre' && p !== 'fim') for (let s = 0; s < 16; s += 2) chimbal(semi(c, s), s % 4 ? 0.6 : 1, 0.3), (s % 4 === 2) && chimbal(semi(c, s + 1), 0.35, 0.3);
  if (p === 'a' || p === 'b' || p === 'respiro') {
    // baixo: 1 (longo), "e" do 2, 3 (quinta)
    const b = BAIXO[c % 4];
    baixo(semi(c, 0), b, BAT * 1.4);
    baixo(semi(c, 6), b, BAT * 0.4);
    baixo(semi(c, 8), b + 7, BAT * 1.2);
  }
  if (p === 'b') for (const [s, n] of FRASE[(c - 14) % 4]) sino(semi(c, s), n, 0.9 + 0.1 * Math.sin(c));
}
// vinil: chiado baixinho e estalinhos
let lpv = 0;
for (let i = 0; i < N; i++) {
  lpv += 0.08 * (ruido() - lpv);
  L[i] += lpv * 0.018;
  R[i] += lpv * 0.018;
  if (ruido() > 0.99985) {
    const amp = 0.05 + Math.abs(ruido()) * 0.1;
    for (let k = 0; k < 40 && i + k < N; k++) somar(i + k, ruido() * amp * Math.exp(-k / 8), ruido() * 0.5);
  }
}
// final e acabamento: some nos últimos 3 s, agudos aparados (som "quentinho"), saturação de fita leve
const fim = NCOMP * COMP;
let pico = 0;
const lp = [0, 0];
const a = 1 - Math.exp((-2 * Math.PI * 7500) / SR);
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = t < 0.8 ? t / 0.8 : t > fim - 3 ? Math.max(0, (fim - t) / 3) : 1;
  lp[0] += a * (L[i] - lp[0]);
  lp[1] += a * (R[i] - lp[1]);
  L[i] = Math.tanh(lp[0] * 1.4) * g;
  R[i] = Math.tanh(lp[1] * 1.4) * g;
  pico = Math.max(pico, Math.abs(L[i]), Math.abs(R[i]));
}
const ganho = 0.89 / pico;
const buf = Buffer.alloc(44 + N * 4);
buf.write('RIFF', 0); buf.writeUInt32LE(36 + N * 4, 4); buf.write('WAVEfmt ', 8); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(2, 22);
buf.writeUInt32LE(SR, 24); buf.writeUInt32LE(SR * 4, 28); buf.writeUInt16LE(4, 32); buf.writeUInt16LE(16, 34); buf.write('data', 36); buf.writeUInt32LE(N * 4, 40);
for (let i = 0; i < N; i++) {
  buf.writeInt16LE(Math.round(L[i] * ganho * 32767), 44 + i * 4);
  buf.writeInt16LE(Math.round(R[i] * ganho * 32767), 46 + i * 4);
}
const arqWav = join(AQUI, 'trilha-minuto.wav');
writeFileSync(arqWav, buf);
let ff = process.env.FFMPEG || (spawnSync('ffmpeg', ['-version']).status === 0 ? 'ffmpeg' : null);
if (!ff) {
  try {
    ff = createRequire(import.meta.url)('ffmpeg-static');
  } catch {}
}
let ok = false;
if (ff) {
  try {
    execFileSync(ff, ['-y', '-loglevel', 'error', '-i', arqWav, '-c:a', 'aac', '-b:a', '160k', join(AQUI, 'trilha-minuto.m4a')]);
    ok = true;
  } catch {}
}
console.log(`Trilha: ${arqWav}${ok ? ' e trilha-minuto.m4a' : ' (sem ffmpeg: m4a não gerado)'}`);
