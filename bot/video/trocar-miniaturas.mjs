// TROCA A MINIATURA de vídeos que já estão no YouTube (padrão novo de 22/12).
// As imagens ficam em edicoes-claude/videos/AAAA-MM-DD/miniatura-N.jpg (feitas com
// `node bot/video/video.mjs miniatura noticia-N.json saida.jpg` e aprovadas pelo Henrique).
// O id do vídeo vem do Gist do robô (videos.json, chave AAAA-MM-DD/N/youtube) ou de IDS="2026-12-16/1=abcdEFGhijk,...".
// Uso (GitHub, workflow "Trocar miniaturas"): node bot/video/trocar-miniaturas.mjs 2026-12-16/1,2026-12-17/4
// TIPO=short: troca a do Short (capa em pé capa-reel-N.jpg, chave AAAA-MM-DD/N/short)
const SHORT = process.env.TIPO === 'short';
import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as yt from './youtube.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const lista = (process.argv[2] || '').split(',').map((x) => x.trim()).filter(Boolean);
if (!lista.length) throw new Error('diga quais vídeos: 2026-12-16/1,2026-12-17/4');

const manuais = Object.fromEntries((process.env.IDS || '').split(',').map((x) => x.trim().split('=')).filter((p) => p.length === 2));
let enviados = {};
if (process.env.ROBO_GIST_ID) {
  const r = await fetch(`https://api.github.com/gists/${process.env.ROBO_GIST_ID}`, { headers: { authorization: `Bearer ${process.env.ROBO_GIST_TOKEN}`, 'user-agent': 'the-summit-robo' } });
  const f = (await r.json()).files?.['videos.json'];
  if (f) enviados = JSON.parse((f.truncated ? await (await fetch(f.raw_url)).text() : f.content) || '{}');
}
const idDe = (k) => {
  if (manuais[k]) return manuais[k];
  const e = enviados[`${k}/${SHORT ? 'short' : 'youtube'}`];
  return e?.id || String(e?.url || '').match(/(?:youtu\.be\/|v=|shorts\/)([\w-]{11})/)?.[1] || null;
};

const cfg = yt.configYoutube();
if (!cfg.pronto) throw new Error('faltam os secrets do YouTube');
let falhas = 0;
for (const k of lista) {
  const [dia, n] = k.split('/');
  const jpg = join(RAIZ, 'edicoes-claude', 'videos', dia, SHORT ? `capa-reel-${n}.jpg` : `miniatura-${n}.jpg`);
  const id = idDe(k);
  if (!existsSync(jpg)) { console.log(`${k}: falta ${jpg}`); falhas++; continue; }
  if (!id) { console.log(`${k}: não achei o vídeo no registro (não foi postado pela API?). Passe IDS="${k}=<id>"`); falhas++; continue; }
  try {
    await yt.enviarMiniatura(cfg, id, jpg);
    console.log(`${k}: miniatura trocada (https://youtu.be/${id})`);
  } catch (e) {
    console.log(`${k}: ${e.message}`);
    falhas++;
  }
}
process.exit(falhas ? 1 : 0);
