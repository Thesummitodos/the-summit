// teste rápido do CLIP com fotos do cache do montador
import { readFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { vetoresTexto, vetorImagem, parecido } from './clip.mjs';

const PASTA = 'c:/Users/henri/Desktop/the_summit/site/bot/montador/fotos-extras';
const cache = JSON.parse(readFileSync(`${PASTA}/cache.json`, 'utf8'));
const arqDe = (url) => `${PASTA}/${createHash('md5').update(url).digest('hex').slice(0, 12)}${/\.png$/i.test(url) ? '.png' : '.jpg'}`;
const fotos = new Map();
for (const lista of Object.values(cache)) for (const f of lista) if (existsSync(arqDe(f.url))) fotos.set(f.titulo, arqDe(f.url));
const escolher = (re) => [...fotos.entries()].filter(([t]) => re.test(t)).slice(0, 2);
const amostra = [...escolher(/Sarcoramphus/), ...escolher(/Pope Leo XIV/), ...escolher(/Mesa de v/), ...escolher(/catamaran|montage/i), ...escolher(/Moraes/)];
const textos = ['the Pope in white cassock at the Vatican', 'dolphins jumping in the sea near a beach', 'a Brazilian Supreme Court judge', 'a vulture bird'];
const t0 = Date.now();
const vt = await vetoresTexto(textos);
console.log(`modelo carregado em ${((Date.now() - t0) / 1000).toFixed(1)} s`);
for (const [titulo, arq] of amostra) {
  const t1 = Date.now();
  const vi = await vetorImagem(arq);
  console.log(`${titulo.slice(5, 55).padEnd(50)} ${vt.map((v) => parecido(v, vi).toFixed(3)).join('  ')}  (${Date.now() - t1} ms)`);
}
console.log('colunas:', textos.join(' | '));
