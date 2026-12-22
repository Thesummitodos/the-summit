// POSTAR NO INSTAGRAM PELA LIGAÇÃO OFICIAL DA META (Graph API), sem custo.
// Pedido do Henrique (13/12/2026): tudo automático. O robô publica o carrossel do edital e os stories às 6h e
// um post por notícia ao longo do dia (bot/robo/instagram-fila.mjs). Imagens feitas por bot/montador/posts.mjs.
//
// Precisa de dois secrets no GitHub: INSTAGRAM_TOKEN (token do app "The Summit Robô", configuração SUAT da
// "API com login unificado", não vence) e INSTAGRAM_ID (número da conta, 17841480434069689).
// A Meta não recebe arquivo: ela baixa cada imagem de um endereço público. Por isso as imagens vão antes para o
// site (public/insta/...), e só depois de a Cloudflare pôr no ar é que pedimos a publicação.

const VERSAO = 'v23.0';
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function configInstagram() {
  const token = (process.env.INSTAGRAM_TOKEN || '').trim();
  const id = (process.env.INSTAGRAM_ID || '').trim();
  // token do login do Instagram começa com "IG"; o do login do Facebook/usuário do sistema, com "EA"
  const host = /^IG/.test(token) ? 'graph.instagram.com' : 'graph.facebook.com';
  return { token, id, host, pronto: Boolean(token && id) };
}

export async function graph(cfg, caminho, params = {}, metodo = 'POST') {
  const url = new URL(`https://${cfg.host}/${VERSAO}/${caminho}`);
  const corpo = new URLSearchParams({ ...params, access_token: cfg.token });
  for (let t = 0; ; t++) {
    const r = await fetch(metodo === 'GET' ? `${url}?${corpo}` : url, {
      method: metodo,
      body: metodo === 'GET' ? undefined : corpo,
      signal: AbortSignal.timeout(60000),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: e.message } }) }));
    const j = await r.json().catch(() => ({}));
    if (r.ok && !j.error) return j;
    const msg = j.error?.error_user_msg || j.error?.message || `erro ${r.status}`;
    // erro passageiro da Meta (ou da rede): tenta de novo
    if (t < 3 && (r.status === 0 || r.status >= 500 || j.error?.is_transient)) {
      await espera(5000 * (t + 1));
      continue;
    }
    // token errado/vencido: mensagem clara para o Telegram
    if (j.error?.code === 190) throw new Error('a Meta recusou o token do Instagram (INSTAGRAM_TOKEN). Gere um novo no app The Summit Robô e troque no GitHub.');
    throw new Error(`Instagram: ${msg}`);
  }
}

// a Meta processa a imagem antes de publicar: espera ficar FINISHED
async function aguardarPronto(cfg, idCont, voltas = 30) {
  for (let t = 0; t < voltas; t++) {
    const j = await graph(cfg, idCont, { fields: 'status_code,status' }, 'GET');
    if (j.status_code === 'FINISHED') return;
    if (j.status_code === 'ERROR' || j.status_code === 'EXPIRED') throw new Error(`Instagram não aceitou a imagem (${j.status || j.status_code})`);
    await espera(4000);
  }
  throw new Error('o Instagram demorou demais para processar a mídia');
}

// antes do media_publish, o aviso "vou publicar" (quem chama grava isso no Gist): se a rodada cair depois daqui,
// o post nunca é repetido. Erro no próprio media_publish leva a marca "talvez" (pode ter saído: não repetir).
async function publicar(cfg, idCont, antes, voltas) {
  await aguardarPronto(cfg, idCont, voltas);
  if (antes) await antes();
  const { id } = await graph(cfg, `${cfg.id}/media_publish`, { creation_id: idCont }).catch((e) => {
    throw Object.assign(e, { talvez: true });
  });
  const info = await graph(cfg, id, { fields: 'permalink' }, 'GET').catch(() => ({}));
  return { id, link: info.permalink || '' };
}

// carrossel: 2 a 10 imagens JPEG (endereços públicos) + legenda
export async function publicarCarrossel(cfg, urls, legenda, antes) {
  if (urls.length === 1) return publicar(cfg, (await graph(cfg, `${cfg.id}/media`, { image_url: urls[0], caption: legenda.slice(0, 2200) })).id, antes);
  const filhos = [];
  for (const u of urls.slice(0, 10)) filhos.push((await graph(cfg, `${cfg.id}/media`, { image_url: u, is_carousel_item: 'true' })).id);
  for (const f of filhos) await aguardarPronto(cfg, f);
  const { id } = await graph(cfg, `${cfg.id}/media`, { media_type: 'CAROUSEL', children: filhos.join(','), caption: legenda.slice(0, 2200) });
  return publicar(cfg, id, antes);
}

export async function publicarStory(cfg, url, antes) {
  const { id } = await graph(cfg, `${cfg.id}/media`, { image_url: url, media_type: 'STORIES' });
  return publicar(cfg, id, antes);
}

// VÍDEO POR ARQUIVO (Reels e stories em vídeo, sem pôr o vídeo no site): cria o contêiner com upload_type=resumable e
// manda os bytes para rupload.facebook.com. O contêiner vale 24 h; por isso dá para enviar de manhã e publicar à noite.
// tipo: 'REELS' ou 'STORIES'
// capa: endereço público de uma imagem (cover_url); só vale na criação do Reel, depois não dá para trocar pela API
export async function enviarVideoIg(cfg, arquivo, { tipo = 'REELS', legenda = '', capa = '' } = {}) {
  const { readFile } = await import('node:fs/promises');
  const bytes = await readFile(arquivo);
  const params = { media_type: tipo, upload_type: 'resumable' };
  if (tipo === 'REELS') Object.assign(params, { caption: legenda.slice(0, 2200), share_to_feed: 'true' });
  if (tipo === 'REELS' && capa) params.cover_url = capa;
  const c = await graph(cfg, `${cfg.id}/media`, params);
  const uri = c.uri || `https://rupload.facebook.com/ig-api-upload/${VERSAO}/${c.id}`;
  for (let t = 0; ; t++) {
    const r = await fetch(uri, {
      method: 'POST',
      headers: { authorization: `OAuth ${cfg.token}`, offset: '0', file_size: String(bytes.length), 'content-type': 'application/octet-stream' },
      body: bytes,
      signal: AbortSignal.timeout(10 * 60e3),
    }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
    if (r.ok) break;
    const msg = await r.text().catch(() => '');
    if (t < 2 && (r.status === 0 || r.status >= 500)) {
      await espera(10000 * (t + 1));
      continue;
    }
    throw new Error(`Instagram recusou o envio do vídeo (${r.status}): ${msg.slice(0, 200)}`);
  }
  return c.id;
}
export const enviarReel = (cfg, arquivo, legenda) => enviarVideoIg(cfg, arquivo, { tipo: 'REELS', legenda });

// publica um contêiner já enviado (vídeo leva alguns minutos para processar: até 10 min de espera)
export const publicarContainer = (cfg, idCont, antes) => publicar(cfg, idCont, antes, 150);

export async function publicarReel(cfg, arquivo, legenda, antes) {
  return publicarContainer(cfg, await enviarReel(cfg, arquivo, legenda), antes);
}

// espera o endereço público responder com a imagem (a Cloudflare leva 1 a 5 minutos para pôr no ar)
export async function aguardarNoAr(url, maxMin = 12) {
  const fim = Date.now() + maxMin * 60e3;
  while (Date.now() < fim) {
    const r = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(20000) }).catch(() => null);
    if (r?.ok && /image/.test(r.headers.get('content-type') || '')) return true;
    await espera(15000);
  }
  return false;
}
