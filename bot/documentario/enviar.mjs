// Envia o documentário pronto (arquivo num rascunho de release) ao YouTube: vídeo, miniatura e legenda. Roda uma vez por versão.
import { readFile } from 'node:fs/promises';
import { configYoutube, enviarVideo, enviarMiniatura, canal } from '../video/youtube.mjs';
const P = 'bot/documentario/', info = JSON.parse(await readFile(P + 'info.json', 'utf8')), cfg = configYoutube();
if (!cfg.pronto) throw new Error('faltam os secrets do YouTube');
const c = await canal(cfg);
console.log('canal:', c?.snippet?.title);
const v = await enviarVideo(cfg, info.arquivo, { ...info, descricao: await readFile(P + 'descricao.txt', 'utf8'), privacidade: 'public' });
console.log('VIDEO', v.url, 'privacidade:', v.privacidade);
await enviarMiniatura(cfg, v.id, P + 'miniatura.jpg').then(() => console.log('miniatura ok'), (e) => console.log('AVISO', e.message));
try {
  const t = (await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: cfg.id, client_secret: cfg.segredo, refresh_token: cfg.refresh, grant_type: 'refresh_token' }) })).json()).access_token;
  const l = 'limite-the-summit', srt = await readFile(P + 'legenda.srt', 'utf8');
  const r = await fetch('https://www.googleapis.com/upload/youtube/v3/captions?part=snippet&uploadType=multipart', { method: 'POST', headers: { authorization: `Bearer ${t}`, 'content-type': `multipart/related; boundary=${l}` }, body: `--${l}\r\ncontent-type: application/json; charset=UTF-8\r\n\r\n${JSON.stringify({ snippet: { videoId: v.id, language: 'pt-BR', name: 'Português (Brasil)', isDraft: false } })}\r\n--${l}\r\ncontent-type: text/plain; charset=UTF-8\r\n\r\n${srt}\r\n--${l}--\r\n` });
  console.log(r.ok ? 'legenda ok' : 'AVISO legenda ' + r.status + ' ' + (await r.text()).slice(0, 200));
} catch (e) { console.log('AVISO legenda', e.message); }
