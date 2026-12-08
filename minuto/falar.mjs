// FALA DO MINUTO: prepara o texto para a voz (números, dinheiro, porcentagem, siglas por extenso) e gera o áudio
// com o Piper (voz Faber, de graça, roda no próprio computador ou no GitHub). Sem IA de texto.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const UNI = ['zero', 'um', 'dois', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez', 'onze', 'doze', 'treze', 'catorze', 'quinze', 'dezesseis', 'dezessete', 'dezoito', 'dezenove'];
const DEZ = ['', '', 'vinte', 'trinta', 'quarenta', 'cinquenta', 'sessenta', 'setenta', 'oitenta', 'noventa'];
const CEN = ['', 'cento', 'duzentos', 'trezentos', 'quatrocentos', 'quinhentos', 'seiscentos', 'setecentos', 'oitocentos', 'novecentos'];
const FEM = { um: 'uma', dois: 'duas', duzentos: 'duzentas', trezentos: 'trezentas', quatrocentos: 'quatrocentas', quinhentos: 'quinhentas', seiscentos: 'seiscentas', setecentos: 'setecentas', oitocentos: 'oitocentas', novecentos: 'novecentas' };

function ate999(n, fem) {
  if (n === 100) return 'cem';
  const c = Math.floor(n / 100);
  const r = n % 100;
  const p = [];
  if (c) p.push(CEN[c]);
  if (r) p.push(r < 20 ? UNI[r] : DEZ[Math.floor(r / 10)] + (r % 10 ? ' e ' + UNI[r % 10] : ''));
  const s = p.join(' e ');
  return fem ? s.replace(/\b(um|dois|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos)\b/g, (w) => FEM[w]) : s;
}
export function extenso(n, fem = false) {
  n = Math.round(n);
  if (n === 0) return 'zero';
  const g = [
    [Math.floor(n / 1e9) % 1000, 'bilhão', 'bilhões'],
    [Math.floor(n / 1e6) % 1000, 'milhão', 'milhões'],
    [Math.floor(n / 1e3) % 1000, 'mil', 'mil'],
  ];
  const p = [];
  for (const [v, um, varios] of g) if (v) p.push(v === 1 && um === 'mil' ? 'mil' : `${ate999(v, false)} ${v === 1 ? um : varios}`);
  const r = n % 1000;
  if (r) p.push((p.length && (r < 100 || r % 100 === 0) ? 'e ' : '') + ate999(r, fem));
  return p.join(' ');
}
const ORD_U = ['', 'primeiro', 'segundo', 'terceiro', 'quarto', 'quinto', 'sexto', 'sétimo', 'oitavo', 'nono'];
const ORD_D = ['', 'décimo', 'vigésimo', 'trigésimo'];
const ordinal = (n) => (n < 40 ? [ORD_D[Math.floor(n / 10)], ORD_U[n % 10]].filter(Boolean).join(' ') : extenso(n));
const num = (s) => Number(s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
// número decimal falado: 330,5 -> trezentos e trinta vírgula cinco
function falaNum(s, fem = false) {
  const limpo = s.replace(/\.(?=\d{3}\b)/g, '');
  const [i, d] = limpo.split(',');
  return extenso(+i, fem) + (d ? ' vírgula ' + (d.length === 1 ? UNI[+d] : d.startsWith('0') ? [...d].map((x) => UNI[+x]).join(' ') : extenso(+d)) : '');
}
// substantivos femininos comuns depois de número ("345 lojas" -> trezentas e quarenta e cinco lojas)
const ehFem = (w = '') => /(?:as|ões|ade|ades|gem|gens)$/i.test(w) && !/^(dias|problemas|sistemas|programas|temas|mapas|planetas)$/i.test(w);

export function prepararFala(texto, pronuncia = {}) {
  let t = ` ${texto} `;
  t = t.replace(/\p{Extended_Pictographic}|️/gu, ' ');
  t = t.replace(/\(([A-Z]{4}\d{1,2})\)/g, ' '); // ticker da bolsa (CEAB3)
  for (const [sigla, fala] of Object.entries(pronuncia)) t = t.replace(new RegExp(`(?<![\\p{L}\\p{N}])${sigla.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}\\p{N}])`, 'gu'), fala);
  // dinheiro
  t = t.replace(/R\$\s?(\d(?:\d|\.(?=\d))*)(?:,(\d{1,2}))?(?:\s(trilhões|trilhão|bilhões|bilhão|milhões|milhão|mil)\b)?/g, (_, i, c, esc) => {
    const v = num(i);
    if (esc) return `${extenso(v)}${c ? ' vírgula ' + extenso(+c) : ''} ${esc}${esc === 'mil' ? '' : ' de'} reais`;
    const reais = v ? `${extenso(v)} ${v === 1 ? 'real' : 'reais'}` : '';
    const cent = c && +c ? `${extenso(+c)} centavo${+c === 1 ? '' : 's'}` : '';
    return [reais, cent].filter(Boolean).join(' e ') || 'zero real';
  });
  t = t.replace(/(\d(?:\d|\.(?=\d))*(?:,\d+)?)\s?%/g, (_, n) => `${falaNum(n)} por cento`);
  t = t.replace(/\b(\d)\s?[x×]\s?(\d)\b/g, (_, a, b) => `${UNI[+a]} por ${UNI[+b]}`);
  t = t.replace(/\b(\d{1,2})h(\d{2})?\b/g, (_, h, m) => `${extenso(+h, true)} hora${+h === 1 ? '' : 's'}${m && +m ? ' e ' + extenso(+m) : ''}`);
  t = t.replace(/\b(\d{1,3})[ºª]/g, (_, n) => ordinal(+n));
  t = t.replace(/\b(\d(?:\d|\.(?=\d))*(?:,\d+)?)(\s+(?:bilhões|bilhão|milhões|milhão|mil)\b)?(\s+(?:de\s+)?([\p{L}]+))?/gu, (m, n, esc, resto, palavra) => {
    const fem = !esc && ehFem(palavra);
    return falaNum(n, fem) + (esc || '') + (resto || '');
  });
  return t.replace(/\s+/g, ' ').replace(/\s([,.;:!?])/g, '$1').trim();
}

// gera o áudio de uma fala. Devolve { pcm (Buffer 16 bits mono), taxa, dur }
export function falar(texto, { piper, voz, velocidade = 1.5, pronuncia }) {
  const fala = prepararFala(texto, pronuncia);
  const saida = execFileSync(piper, ['-m', voz, '--length-scale', (1 / velocidade).toFixed(3), '--sentence-silence', '0.06', '--output-raw'], { input: fala, maxBuffer: 64e6, stdio: ['pipe', 'pipe', 'ignore'] });
  const taxa = JSON.parse(readFileSync(voz + '.json', 'utf8')).audio.sample_rate;
  return { pcm: saida, taxa, dur: saida.length / 2 / taxa, fala };
}

export function wav(pcm, taxa) {
  const cab = Buffer.alloc(44);
  cab.write('RIFF', 0); cab.writeUInt32LE(36 + pcm.length, 4); cab.write('WAVEfmt ', 8); cab.writeUInt32LE(16, 16); cab.writeUInt16LE(1, 20); cab.writeUInt16LE(1, 22);
  cab.writeUInt32LE(taxa, 24); cab.writeUInt32LE(taxa * 2, 28); cab.writeUInt16LE(2, 32); cab.writeUInt16LE(16, 34); cab.write('data', 36); cab.writeUInt32LE(pcm.length, 40);
  return Buffer.concat([cab, pcm]);
}
