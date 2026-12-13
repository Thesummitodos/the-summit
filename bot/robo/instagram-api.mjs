// POSTAR NO INSTAGRAM PELA LIGAÇÃO OFICIAL DA META (Graph API), sem custo.
// Pedido do Henrique (13/12/2026): o robô publica o carrossel da revista e os stories no @thesummitodos quando
// alguém toca em 📲 Postar no Instagram no Telegram (e confirma).
//
// Precisa de dois secrets no GitHub: INSTAGRAM_TOKEN (token do app "The Summit Robô", configuração SUAT da
// "API com login unificado", não vence) e INSTAGRAM_ID (número da conta, 17841480434069689).
// A Meta não recebe arquivo: ela baixa cada imagem de um endereço público. Por isso as imagens vão antes para o
// site (public/insta/...), e só depois de a Cloudflare pôr no ar é que pedimos a publicação.

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const VERSAO = 'v23.0';
const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));

export function configInstagram() {
  const token = process.env.INSTAGRAM_TOKEN || '';
  const id = process.env.INSTAGRAM_ID || '';
  // token do login do Instagram começa com "IG"; o do login do Facebook/usuário do sistema, com "EA"
  const host = /^IG/.test(token) ? 'graph.instagram.com' : 'graph.facebook.com';
  return { token, id, host, pronto: Boolean(token && id) };
}

async function graph(cfg, caminho, params = {}, metodo = 'POST') {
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
async function aguardarPronto(cfg, idCont) {
  for (let t = 0; t < 30; t++) {
    const j = await graph(cfg, idCont, { fields: 'status_code,status' }, 'GET');
    if (j.status_code === 'FINISHED') return;
    if (j.status_code === 'ERROR' || j.status_code === 'EXPIRED') throw new Error(`Instagram não aceitou a imagem (${j.status || j.status_code})`);
    await espera(4000);
  }
  throw new Error('o Instagram demorou demais para processar as imagens');
}

async function publicar(cfg, idCont) {
  await aguardarPronto(cfg, idCont);
  const { id } = await graph(cfg, `${cfg.id}/media_publish`, { creation_id: idCont });
  const info = await graph(cfg, id, { fields: 'permalink' }, 'GET').catch(() => ({}));
  return { id, link: info.permalink || '' };
}

// carrossel: 2 a 10 imagens JPEG (endereços públicos) + legenda
export async function publicarCarrossel(cfg, urls, legenda) {
  const filhos = [];
  for (const u of urls.slice(0, 10)) filhos.push((await graph(cfg, `${cfg.id}/media`, { image_url: u, is_carousel_item: 'true' })).id);
  if (filhos.length === 1) return publicar(cfg, (await graph(cfg, `${cfg.id}/media`, { image_url: urls[0], caption: legenda })).id);
  for (const f of filhos) await aguardarPronto(cfg, f);
  const { id } = await graph(cfg, `${cfg.id}/media`, { media_type: 'CAROUSEL', children: filhos.join(','), caption: legenda.slice(0, 2200) });
  return publicar(cfg, id);
}

export async function publicarStory(cfg, url) {
  const { id } = await graph(cfg, `${cfg.id}/media`, { image_url: url, media_type: 'STORIES' });
  return publicar(cfg, id);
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

// STORIES (9:16, 1080 x 1920): cada um é uma página da revista com moldura da marca, montado em HTML,
// impresso em PDF pelo Chrome e convertido em JPEG (o mesmo caminho da revista, sem programa novo)
const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe'].find(existsSync);
export function gerarStories(pasta, slides) {
  if (!CHROME) throw new Error('não achei o Chrome para montar os stories');
  const pags = slides
    .map(
      (s) => `<section><div class="topo">THE <span>SUMMIT</span></div><div class="rot">${s.rotulo}</div><img src="${pathToFileURL(s.img).href}"><div class="pe">${s.chamada}</div></section>`,
    )
    .join('');
  const html = `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Space+Mono:wght@700&display=block" rel="stylesheet">
<style>
@page { size: 432pt 768pt; margin: 0; }
* { box-sizing: border-box; } html, body { margin: 0; padding: 0; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
section { width: 432pt; height: 768pt; overflow: hidden; break-after: page; background: #1C1613; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 14pt; }
.topo { font: 400 40pt/1 Anton, sans-serif; color: #F1F1EE; } .topo span { color: #F2C46D; }
.rot { font: 700 8pt 'Space Mono', monospace; letter-spacing: 2pt; text-transform: uppercase; background: #E0A23A; color: #15110F; padding: 4pt 10pt; }
img { display: block; width: 396pt; height: 495pt; object-fit: cover; border: 5pt solid #E0A23A; }
.pe { font: 400 19pt/1.1 Anton, sans-serif; text-transform: uppercase; color: #F1F1EE; text-align: center; padding: 0 30pt; }
</style></head><body>${pags}</body></html>`;
  const arqHtml = join(pasta, 'stories.html');
  const arqPdf = join(pasta, 'stories.pdf');
  writeFileSync(arqHtml, html);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', '--no-sandbox', '--no-pdf-header-footer', '--virtual-time-budget=15000', `--print-to-pdf=${arqPdf}`, pathToFileURL(arqHtml).href], { stdio: 'pipe' });
  execFileSync('pdftoppm', ['-jpeg', '-jpegopt', 'quality=90', '-r', '180', arqPdf, join(pasta, 'story')]);
  // pdftoppm numera story-1.jpg ou story-01.jpg conforme o total de páginas
  return slides.map((_, k) => [join(pasta, `story-${k + 1}.jpg`), join(pasta, `story-${String(k + 1).padStart(2, '0')}.jpg`)].find(existsSync));
}

export const lerArquivo = (a) => readFileSync(a);
