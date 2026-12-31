// REEL DE MASSINHA DO DIA (pedido do Henrique, 31/12/2026): manda o vídeo à Meta e põe na fila do Instagram (12h).
// node bot/massinha/postar.mjs ja DIA            -> diz "sim" se o Reel desse dia já está na fila ou no ar
// node bot/massinha/postar.mjs fila DIA pasta    -> envia pasta/massinha.mp4 com a legenda de pasta/roteiro.json
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import * as ig from '../robo/instagram-api.mjs';
import { lerFila, atualizarFila, aviso } from '../robo/instagram-fila.mjs';

const HORA = '12:00';
const [passo, dia, pasta] = process.argv.slice(2);
// a chave leva "m" depois da data: a edição do dia troca os itens "DIA/..." e não pode apagar este
const doDia = (f) => [...Object.keys(f.postados), ...f.itens.map((i) => i.chave)].some((k) => k.startsWith(`${dia}m/`));
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

async function pronto(cfg, id) {
  for (let t = 0; t < 90; t++) {
    const j = await ig.graph(cfg, id, { fields: 'status_code,status' }, 'GET');
    if (j.status_code === 'FINISHED') return id;
    if (j.status_code === 'ERROR' || j.status_code === 'EXPIRED') throw new Error(j.status || j.status_code);
    await espera(5000);
  }
  throw new Error('a Meta demorou demais para processar o vídeo');
}

if (passo === 'ja') console.log(doDia(await lerFila()) ? 'sim' : 'nao');
else if (passo === 'fila') {
  const cfg = ig.configInstagram();
  if (!cfg.pronto) throw new Error('faltam os secrets do Instagram');
  if (doDia(await lerFila())) { console.log('O Reel de hoje já está na fila ou no ar.'); process.exit(0); }
  const r = JSON.parse(readFileSync(`${pasta}/roteiro.json`, 'utf8'));
  const mp4 = `${pasta}/massinha.mp4`;
  let container;
  try {
    container = await pronto(cfg, await ig.enviarReel(cfg, mp4, r.legenda));
  } catch (e) {
    // em 31/12 a Meta recusou um vídeo bom no envio direto e aceitou o mesmo por endereço público:
    // sobe num release temporário deste repositório (público) e apaga logo depois
    console.log(`Envio direto recusado (${e.message}); tento pelo endereço público.`);
    const repo = process.env.GITHUB_REPOSITORY, tag = `massinha-temp-${dia}`;
    const gh = (...a) => execFileSync('gh', a, { stdio: 'inherit' });
    gh('release', 'create', tag, mp4, '--repo', repo, '--prerelease', '--title', tag, '--notes', 'Arquivo temporário');
    try {
      const { id } = await ig.graph(cfg, `${cfg.id}/media`, { media_type: 'REELS', video_url: `https://github.com/${repo}/releases/download/${tag}/massinha.mp4`, caption: r.legenda, share_to_feed: 'true' });
      container = await pronto(cfg, id);
    } finally {
      gh('release', 'delete', tag, '--repo', repo, '--yes', '--cleanup-tag');
    }
  }
  const marcado = new Date(`${dia}T${HORA}:00-03:00`), agora = new Date();
  const quando = (marcado > agora ? marcado : agora).toISOString();
  await atualizarFila((f) => {
    if (!doDia(f)) f.itens.push({ chave: `${dia}m/reel-massinha`, tipo: 'reel', quando, titulo: `Massinha: ${r.titulo}`, container, criado: agora.toISOString(), imagens: [] });
  });
  console.log(`Na fila: ${r.titulo}, ${quando}`);
} else if (passo === 'erro') await aviso(`⚠️ O Reel de massinha de ${dia} não ficou pronto. Veja a rodada "Reel de massinha" no GitHub.`);
