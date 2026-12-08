// TRILHA DO MINUTO THE SUMMIT, feita por código (sem IA e sem direito autoral de ninguém).
// Animada: pop eletrônico a 124 BPM em Lá menor (Am - F - C - G). Bumbo marcando o tempo, palmas no 2 e no 4,
// chimbal, baixo pulsando, acordes "respirando" com o bumbo e arpejo no refrão. Abertura curta, virada no meio.
// Gera minuto/trilha-minuto.wav (62 s) e, se tiver ffmpeg, minuto/trilha-minuto.m4a (a que o vídeo usa).
// Para usar outra música: coloque minuto/musica.mp3 (o vídeo prefere ela).
//
// Uso: node minuto/musica.mjs

import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const AQUI = dirname(fileURLToPath(import.meta.url));
const SR = 44100;
const BPM = 124;
const BAT = 60 / BPM;
const COMP = BAT * 4;
const NCOMP = 32;
const N = Math.ceil(NCOMP * COMP * SR) + SR;
const L = new Float32Array(N);
const R = new Float32Array(N);
const freq = (n) => 440 * 2 ** ((n - 69) / 12);
const ACORDES = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]; // Am F C G
const BAIXO = [45, 41, 36, 43];
// partes: 0-1 abertura | 2-15 batida | 16-17 virada (sem bumbo, subida) | 18-31 refrão com arpejo
const parte = (c) => (c < 2 ? 'abre' : c < 16 ? 'verso' : c < 18 ? 'virada' : 'refrao');
let semente = 7;
const ruido = () => ((semente = (semente * 16807) % 2147483647) / 2147483647) * 2 - 1;
const somar = (i, v, pan = 0) => {
  if (i < 0 || i >= N) return;
  L[i] += v * (1 - Math.max(0, pan));
  R[i] += v * (1 + Math.min(0, pan));
};

// bumbo: seno caindo de 150 para 45 Hz + estalo
function bumbo(t0) {
  const i0 = Math.round(t0 * SR);
  let fase = 0;
  for (let k = 0; k < 0.32 * SR; k++) {
    const t = k / SR;
    fase += (2 * Math.PI * (45 + 105 * Math.exp(-t * 28))) / SR;
    somar(i0 + k, Math.sin(fase) * Math.exp(-t * 9) * 0.95 + (k < 90 ? ruido() * 0.25 * (1 - k / 90) : 0));
  }
}
// palma: 3 rajadas de ruído agudo
function palma(t0) {
  const i0 = Math.round(t0 * SR);
  let ant = 0;
  for (let k = 0; k < 0.2 * SR; k++) {
    const t = k / SR;
    const env = [0, 0.011, 0.022].reduce((s, d) => s + (t >= d ? Math.exp(-(t - d) * (d === 0.022 ? 22 : 90)) : 0), 0);
    const x = ruido();
    const agudo = x - ant;
    ant = x;
    somar(i0 + k, agudo * env * 0.22, 0.1);
  }
}
function chimbal(t0, aberto, pan) {
  const i0 = Math.round(t0 * SR);
  let ant = 0;
  for (let k = 0; k < (aberto ? 0.16 : 0.05) * SR; k++) {
    const x = ruido();
    const agudo = x - ant;
    ant = x;
    somar(i0 + k, agudo * Math.exp((-k / SR) * (aberto ? 18 : 70)) * (aberto ? 0.09 : 0.07), pan);
  }
}
// "respiração" com o bumbo (sidechain): o resto abaixa quando o bumbo bate
const duck = (t, c) => (parte(c) === 'virada' || parte(c) === 'abre' ? 1 : 1 - 0.65 * Math.exp(-((t % BAT) / 0.09)));
// dente de serra suavizado
const serra = (f, t) => 2 * ((f * t) % 1) - 1;

// baixo: colcheias pulsando, nota do acorde (oitava acima no contratempo)
function baixo(c) {
  if (parte(c) === 'abre' || parte(c) === 'virada') return;
  const nota = BAIXO[c % 4];
  for (let b = 0; b < 8; b++) {
    const t0 = c * COMP + (b * BAT) / 2;
    const f = freq(nota + (b % 2 ? 12 : 0));
    const i0 = Math.round(t0 * SR);
    let lp = 0;
    for (let k = 0; k < (BAT / 2) * SR * 0.9; k++) {
      const t = k / SR;
      const fc = 300 + 1400 * Math.exp(-t * 18);
      lp += (1 - Math.exp((-2 * Math.PI * fc) / SR)) * (serra(f, t) - lp);
      somar(i0 + k, lp * 0.32 * Math.min(1, t * 400) * duck(t0 + t, c));
    }
  }
}
// acordes: três serras desafinadas, abrindo o filtro ao longo da música
function acordes(c) {
  const notas = ACORDES[c % 4];
  const t0 = c * COMP;
  const i0 = Math.round(t0 * SR);
  const brilho = parte(c) === 'abre' ? 500 + 600 * (c + 0) : parte(c) === 'virada' ? 900 + 2400 * ((c - 16) / 2) : parte(c) === 'refrao' ? 3200 : 2000;
  const lp = [0, 0];
  for (let k = 0; k < COMP * SR; k++) {
    const t = k / SR;
    let s = [0, 0];
    for (const n of notas)
      for (const [d, lado] of [[-0.12, 0], [0, 0], [0.12, 1]]) {
        const v = serra(freq(n + d), t + n * 0.01);
        s[lado === 1 ? 1 : 0] += v;
        if (d === 0) s[1] += v;
      }
    const a = 1 - Math.exp((-2 * Math.PI * brilho) / SR);
    lp[0] += a * (s[0] - lp[0]);
    lp[1] += a * (s[1] - lp[1]);
    const g = 0.035 * duck(t0 + t, c);
    L[i0 + k] += lp[0] * g;
    R[i0 + k] += lp[1] * g;
  }
}
// arpejo (refrão): semicolcheias subindo nas notas do acorde, oitava acima, timbre "pluck"
function arpejo(c) {
  if (parte(c) !== 'refrao') return;
  const notas = ACORDES[c % 4].map((n) => n + 12);
  const seq = [0, 1, 2, 1, 0, 2, 1, 2];
  for (let s = 0; s < 16; s++) {
    const t0 = c * COMP + (s * BAT) / 4;
    const f = freq(notas[seq[s % 8]] + (s >= 8 && s % 4 === 3 ? 12 : 0));
    const i0 = Math.round(t0 * SR);
    for (let k = 0; k < 0.18 * SR; k++) {
      const t = k / SR;
      const v = (Math.sign(Math.sin(2 * Math.PI * f * t)) * 0.5 + Math.sin(2 * Math.PI * f * 2 * t) * 0.5) * Math.exp(-t * 22) * 0.07;
      somar(i0 + k, v, s % 2 ? 0.35 : -0.35);
    }
  }
}
// subida de ruído antes das partes fortes
function subida(tIni, dur) {
  const i0 = Math.round(tIni * SR);
  let lp = 0;
  for (let k = 0; k < dur * SR; k++) {
    const p = k / (dur * SR);
    const fc = 300 + 7000 * p * p;
    lp += (1 - Math.exp((-2 * Math.PI * fc) / SR)) * (ruido() - lp);
    somar(i0 + k, lp * 0.25 * p * p);
  }
}

for (let c = 0; c < NCOMP; c++) {
  const p = parte(c);
  acordes(c);
  baixo(c);
  arpejo(c);
  for (let b = 0; b < 4; b++) {
    const t = c * COMP + b * BAT;
    if (p === 'verso' || p === 'refrao') bumbo(t);
    if ((p === 'verso' || p === 'refrao') && b % 2 === 1) palma(t);
    if (p !== 'abre' || c === 1) {
      chimbal(t + BAT / 2, p === 'refrao', 0.3);
      if (p !== 'virada') chimbal(t + BAT / 4, false, -0.3), chimbal(t + (3 * BAT) / 4, false, -0.3);
    }
    if (p === 'virada' && c === 17 && b >= 2) for (let r = 0; r < 4; r++) palma(t + (r * BAT) / 4); // rufo de palmas
  }
}
subida(COMP * 0.5, COMP * 1.5); // entrada
subida(16 * COMP, 2 * COMP); // virada

// final: some nos últimos 2 s; volume: pico em -1 dB com saturação leve
const fim = NCOMP * COMP;
let pico = 0;
for (let i = 0; i < N; i++) {
  const t = i / SR;
  const g = t > fim - 2 ? Math.max(0, (fim - t) / 2) : 1;
  L[i] = Math.tanh(L[i] * 1.2) * g;
  R[i] = Math.tanh(R[i] * 1.2) * g;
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
const ff = process.env.FFMPEG || 'ffmpeg';
const r = spawnSync(ff, ['-y', '-loglevel', 'error', '-i', arqWav, '-c:a', 'aac', '-b:a', '160k', join(AQUI, 'trilha-minuto.m4a')]);
console.log(`Trilha: ${arqWav}${r.status === 0 ? ' e trilha-minuto.m4a' : ' (sem ffmpeg: m4a não gerado)'}`);
