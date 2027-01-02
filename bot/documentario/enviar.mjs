// Envia ao YouTube o vídeo pronto de info.json (arquivo num rascunho de release). Miniatura só se existir. Uma vez por versão.
import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { configYoutube, enviarVideo, enviarMiniatura, canal } from '../video/youtube.mjs';
const P = 'bot/documentario/', info = JSON.parse(await readFile(P + 'info.json', 'utf8')), cfg = configYoutube();
if (!cfg.pronto) throw new Error('faltam os secrets do YouTube');
console.log('canal:', (await canal(cfg))?.snippet?.title);
const v = await enviarVideo(cfg, info.arquivo, { ...info, descricao: await readFile(P + 'descricao.txt', 'utf8'), privacidade: 'public' });
console.log('VIDEO', v.url, 'privacidade:', v.privacidade);
if (existsSync(P + 'miniatura.jpg')) await enviarMiniatura(cfg, v.id, P + 'miniatura.jpg').then(() => console.log('miniatura ok'), (e) => console.log('AVISO', e.message));
