// POSTAR NO YOUTUBE (14/12/2026) pela YouTube Data API v3, com o refresh token gravado por bot/youtube/autorizar.mjs.
// Secrets: YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN (canal "The Summit Brasil" da conta da
// marca). Cota: o envio de vídeo tem cota própria de 100 por dia; a miniatura gasta 50 de 10.000.
// ATENÇÃO: enquanto o projeto do Google Cloud não passar pela auditoria da API do YouTube, todo vídeo enviado fica
// travado como privado. O retorno diz isso (publico: false) e quem chama não divulga o link.

import { readFile, stat } from 'node:fs/promises';

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function configYoutube() {
  const c = {
    id: (process.env.YOUTUBE_CLIENT_ID || '').trim(),
    segredo: (process.env.YOUTUBE_CLIENT_SECRET || '').trim(),
    refresh: (process.env.YOUTUBE_REFRESH_TOKEN || '').trim(),
  };
  return { ...c, pronto: Boolean(c.id && c.segredo && c.refresh) };
}

async function token(cfg) {
  if (cfg._token && cfg._vence > Date.now()) return cfg._token;
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({ client_id: cfg.id, client_secret: cfg.segredo, refresh_token: cfg.refresh, grant_type: 'refresh_token' }),
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json().catch(() => ({}));
  if (!j.access_token) {
    if (j.error === 'invalid_grant') throw new Error('o Google recusou o acesso ao YouTube (YOUTUBE_REFRESH_TOKEN vencido ou retirado). Rode de novo: node bot/youtube/autorizar.mjs');
    throw new Error(`YouTube: não consegui entrar (${j.error_description || j.error || r.status})`);
  }
  cfg._token = j.access_token;
  cfg._vence = Date.now() + (j.expires_in - 60) * 1000;
  return cfg._token;
}

async function api(cfg, caminho, { metodo = 'GET', corpo, query = {} } = {}) {
  const url = new URL(`https://www.googleapis.com/youtube/v3/${caminho}`);
  Object.entries(query).forEach(([k, v]) => url.searchParams.set(k, v));
  const r = await fetch(url, {
    method: metodo,
    headers: { authorization: `Bearer ${await token(cfg)}`, ...(corpo ? { 'content-type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
    signal: AbortSignal.timeout(60000),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(`YouTube: ${j.error?.message || r.status}`);
  return j;
}

export const canal = async (cfg) => (await api(cfg, 'channels', { query: { part: 'snippet', mine: 'true' } })).items?.[0];

// envia o arquivo (upload retomável, em uma parte; tenta de novo em erro passageiro)
// info: { titulo, descricao, tags, privacidade: 'public'|'unlisted'|'private' }
export async function enviarVideo(cfg, arquivo, info) {
  const tam = (await stat(arquivo)).size;
  const meta = {
    snippet: {
      title: info.titulo.replace(/[<>]/g, '').slice(0, 100),
      description: (info.descricao || '').replace(/[<>]/g, '').slice(0, 4900),
      tags: (info.tags || []).slice(0, 15),
      categoryId: '25', // Notícias e política
      defaultLanguage: 'pt-BR',
      defaultAudioLanguage: 'pt-BR',
    },
    status: { privacyStatus: info.privacidade || 'public', selfDeclaredMadeForKids: false, embeddable: true },
  };
  let sessao;
  for (let t = 0; ; t++) {
    const r = await fetch('https://www.googleapis.com/upload/youtube/v3/videos?uploadType=resumable&part=snippet,status&notifySubscribers=true', {
      method: 'POST',
      headers: { authorization: `Bearer ${await token(cfg)}`, 'content-type': 'application/json; charset=UTF-8', 'x-upload-content-length': String(tam), 'x-upload-content-type': 'video/mp4' },
      body: JSON.stringify(meta),
      signal: AbortSignal.timeout(60000),
    }).catch((e) => ({ ok: false, status: 0, json: async () => ({ error: { message: e.message } }) }));
    if (r.ok) {
      sessao = r.headers.get('location');
      break;
    }
    const j = await r.json().catch(() => ({}));
    if (t < 3 && (r.status === 0 || r.status >= 500)) {
      await espera(5000 * (t + 1));
      continue;
    }
    if (/quota/i.test(j.error?.message || '')) throw new Error('YouTube: acabou a cota de envios do dia');
    throw new Error(`YouTube recusou o envio: ${j.error?.message || r.status}`);
  }
  const bytes = await readFile(arquivo);
  for (let t = 0; ; t++) {
    const r = await fetch(sessao, { method: 'PUT', headers: { 'content-type': 'video/mp4', 'content-length': String(tam) }, body: bytes, signal: AbortSignal.timeout(20 * 60e3) }).catch((e) => ({
      ok: false, status: 0, json: async () => ({ error: { message: e.message } }),
    }));
    const j = await r.json().catch(() => ({}));
    if (r.ok && j.id) {
      return { id: j.id, url: `https://youtu.be/${j.id}`, publico: j.status?.privacyStatus === (info.privacidade || 'public'), privacidade: j.status?.privacyStatus };
    }
    if (t < 3 && (r.status === 0 || r.status >= 500)) {
      await espera(10000 * (t + 1));
      continue;
    }
    throw Object.assign(new Error(`YouTube: o envio do vídeo falhou (${j.error?.message || r.status})`), { talvez: r.status === 0 });
  }
}

// miniatura própria (só funciona com o canal verificado por telefone; se falhar, o YouTube escolhe um quadro)
export async function enviarMiniatura(cfg, idVideo, jpg) {
  const r = await fetch(`https://www.googleapis.com/upload/youtube/v3/thumbnails/set?videoId=${idVideo}`, {
    method: 'POST',
    headers: { authorization: `Bearer ${await token(cfg)}`, 'content-type': 'image/jpeg' },
    body: await readFile(jpg),
    signal: AbortSignal.timeout(60000),
  });
  if (!r.ok) throw new Error(`miniatura: ${(await r.json().catch(() => ({}))).error?.message || r.status}`);
}

// o vídeo já está público? (depois da auditoria, ou quando o Henrique muda no Studio)
export async function estaPublico(cfg, idVideo) {
  const j = await api(cfg, 'videos', { query: { part: 'status', id: idVideo } });
  return j.items?.[0]?.status?.privacyStatus === 'public';
}
