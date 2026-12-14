// VÍDEO DE UMA NOTÍCIA (14/12/2026): monta o vídeo deitado (YouTube) e o corte em pé (Shorts/Reels, até 60 s) a
// partir do roteiro que o Claude escreveu (bot/video/ROTEIRO-VIDEO.md explica o formato). Sem IA aqui.
//   1. narra cada cena com a voz Faber (Piper, minuto/voz.py) e descobre o instante de cada palavra;
//   2. cada elemento da tela entra na palavra em que é falado ("em" no roteiro);
//   3. página HTML com render(t) (pagina.mjs); o Chrome fotografa só os quadros que mudam; o ffmpeg junta com a
//      voz e a trilha.
// Sem Piper (teste visual no PC): ESTIMAR=1 usa tempo estimado e vídeo mudo.

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { prepararFala, wav } from '../../minuto/falar.mjs';
import { pagina } from './pagina.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const requerer = createRequire(join(RAIZ, 'minuto', 'package.json')); // puppeteer-core e ffmpeg-static vêm do minuto/
const FPS = 30;
const ANTES = 0.15; // o elemento entra um pouco antes da palavra (o olho precisa de tempo)
const ENTRADA = 0.25; // a voz começa logo depois de a cena entrar
const RESPIRO = 0.5; // silêncio depois de cada fala (ritmo calmo, como nas referências)
const MIN_CENA = 3;
const MAX_SHORT = 58;

export const FECHO = {
  deitado: { fala: 'Leia a matéria completa no site do The Summit. E se inscreva no canal para não perder a próxima.', tela: { tipo: 'fecho', texto: 'Leia a matéria *completa*', apoio: 'thesummitbrasil.com.br' } },
  empe: { fala: 'Vídeo completo no canal do The Summit.', tela: { tipo: 'fecho', texto: 'Vídeo completo *no canal*', apoio: 'The Summit no YouTube' } },
};

const norm = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\*/g, '');
const palavras = (fala) => [...fala.matchAll(/\S+/g)].map((m) => ({ w: m[0], pos: m.index }));

// ------------------------------------------------------------ narração
// todas as falas de uma vez (Python + Piper). Devolve para cada uma: pcm, taxa, dur e o instante de cada palavra.
export function narrar(falas, { python, voz, velocidade = 1.3, pronuncia = {}, pasta }) {
  const dir = join(pasta, 'falas');
  mkdirSync(dir, { recursive: true });
  if (process.env.ESTIMAR === '1' || !python || !voz) {
    // estimativa: ~15 caracteres falados por segundo na velocidade 1,3
    const cps = 11.5 * velocidade, taxa = 22050;
    return falas.map((f) => {
      const ws = palavras(f);
      const dur = Math.max(1, prepararFala(f, pronuncia).length / cps);
      return { taxa, dur, pcm: Buffer.alloc(Math.round(dur * taxa) * 2), tempos: ws.map((w) => (w.pos / Math.max(1, f.length)) * dur * 0.97) };
    });
  }
  const pedido = {
    voz, velocidade, pasta: dir,
    falas: falas.map((f, i) => ({ id: `f${i}`, texto: prepararFala(f, pronuncia), marcas: palavras(f).map((w) => prepararFala(f.slice(0, w.pos), pronuncia)) })),
  };
  const r = spawnSync(python, [join(RAIZ, 'minuto', 'voz.py')], { input: JSON.stringify(pedido), maxBuffer: 256e6 });
  if (r.status !== 0) throw new Error(`voz.py: ${String(r.stderr).slice(-400)}`);
  return JSON.parse(String(r.stdout)).map((x) => ({ ...x, tempos: x.marcas, pcm: readFileSync(join(dir, `${x.id}.raw`)) }));
}

// ------------------------------------------------------------ quando cada elemento entra
// "em" = trecho da fala em que o elemento aparece. Achou: instante da palavra. Não achou: espalha pela fala.
function quando(fala, audio, em, depoisDe = 0) {
  if (!em) return null;
  const f = norm(fala), alvo = norm(em).trim();
  let pos = f.indexOf(alvo, depoisDe);
  if (pos < 0) pos = f.indexOf(alvo);
  if (pos < 0) {
    // tenta só a primeira palavra "forte" do trecho
    const forte = alvo.split(/\s+/).find((w) => w.length >= 4);
    pos = forte ? f.indexOf(forte, depoisDe) : -1;
    if (pos < 0 && forte) pos = f.indexOf(forte);
  }
  if (pos < 0) return null;
  const ws = palavras(fala);
  let k = 0;
  for (let i = 0; i < ws.length; i++) if (ws[i].pos <= pos) k = i;
  return { t: audio.tempos[k] ?? 0, pos };
}

// preenche .at (segundos desde o começo da cena) em todos os elementos da tela
function tempos(tela, fala, audio, durCena) {
  const t = structuredClone(tela);
  const voz0 = ENTRADA;
  const fim = voz0 + audio.dur;
  const at = (x) => Math.max(0.05, voz0 + x - ANTES);
  // lista de elementos em ordem: os que têm "em" acham sua palavra; os outros ficam espalhados entre os vizinhos
  const marcar = (els, ini = 0.1, ateFrac = 0.7) => {
    let cursor = 0;
    const achados = els.map((e) => {
      const q = quando(fala, audio, e?.em, cursor);
      if (q) cursor = q.pos + 1;
      return q ? at(q.t) : null;
    });
    const n = els.length;
    for (let i = 0; i < n; i++) {
      if (achados[i] != null) continue;
      const antes = achados.slice(0, i).reverse().find((x) => x != null);
      const depoisI = achados.findIndex((x, j) => j > i && x != null);
      const a = antes ?? ini, b = depoisI >= 0 ? achados[depoisI] : Math.max(a + 0.4, voz0 + audio.dur * ateFrac);
      const gapIdx = depoisI >= 0 ? depoisI : n;
      const ultimoAntes = achados.slice(0, i).reduce((acc, x, j) => (x != null ? j : acc), -1);
      achados[i] = a + ((b - a) * (i - ultimoAntes)) / (gapIdx - ultimoAntes);
    }
    els.forEach((e, i) => e && typeof e === 'object' && (e.at = Math.min(achados[i], durCena - 1.4)));
    return achados;
  };
  switch (t.tipo) {
    case 'frase': {
      // cada palavra da tela entra quando é falada (ou espalhada até 80% da fala)
      const ws = t.texto.split(/\s+/).filter(Boolean).map((w) => ({ w, em: w.replace(/[*.,:;!?"“”]/g, '') }));
      marcar(ws, voz0, 0.8);
      t.palavras = ws;
      t.apoioAt = Math.min(fim, durCena - 1, (ws.at(-1)?.at ?? 0.5) + 0.5);
      break;
    }
    case 'numero': {
      const m = String(t.valor).match(/^(.*?)(\d[\d.]*(?:,\d+)?)(.*)$/);
      if (m) {
        t.prefixo ??= m[1];
        t.sufixo ??= m[3];
        t.v = Number(m[2].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
        t.dec = (m[2].split(',')[1] || '').length;
      } else t.v = '';
      marcar([t], voz0, 0.1);
      break;
    }
    case 'calendario':
    case 'citacao':
    case 'foto':
    case 'grafico_linha':
      marcar([t], voz0, 0.1);
      break;
    case 'versus':
      marcar([t.esquerda, t.direita], voz0, 0.5);
      break;
    case 'barras':
      marcar(t.itens, voz0 + 0.2);
      break;
    case 'pizza':
      marcar(t.fatias, voz0 + 0.2);
      break;
    case 'caminho':
      marcar(t.passos, voz0 + 0.2);
      break;
    case 'linha_do_tempo':
      marcar(t.marcos, voz0 + 0.2);
      break;
    case 'lista':
      marcar(t.itens, voz0 + 0.2);
      break;
    case 'antes_depois':
      marcar([t.antes, t.depois], voz0, 0.55);
      break;
    case 'lados': {
      const els = [t.esquerda, ...(t.esquerda.itens || []), t.direita, ...(t.direita.itens || [])].map((x) => (typeof x === 'string' ? { texto: x } : x));
      t.esquerda.itens = (t.esquerda.itens || []).map((x) => (typeof x === 'string' ? { texto: x } : x));
      t.direita.itens = (t.direita.itens || []).map((x) => (typeof x === 'string' ? { texto: x } : x));
      marcar([t.esquerda, ...t.esquerda.itens, t.direita, ...t.direita.itens], voz0, 0.8);
      void els;
      break;
    }
    case 'esquema': {
      const els = t.elementos || [];
      marcar(els, voz0, 0.6);
      const porId = Object.fromEntries(els.map((e, i) => [e.id || `e${i}`, e]));
      for (const e of els) {
        if (e.vai_para) {
          const q = quando(fala, audio, e.vai_para.em);
          e.vai_para.at = Math.min(durCena - 1.6, q ? Math.max(at(q.t), e.at + 0.8) : e.at + 1.2);
        }
        if (e.balao) {
          const q = quando(fala, audio, e.balao.em);
          e.balao.at = Math.min(durCena - 1, q ? Math.max(at(q.t), e.at + 0.4) : e.at + 0.8);
        }
      }
      (t.setas || []).forEach((sx) => {
        const q = quando(fala, audio, sx.em);
        const base = Math.max(porId[sx.de]?.at ?? 0, porId[sx.para]?.at ?? 0) + 0.4;
        sx.at = Math.min(durCena - 1.4, q ? Math.max(at(q.t), base) : base + 0.3);
      });
      break;
    }
    case 'cena':
      break;
    case 'atores': {
      marcar(t.atores, voz0);
      (t.setas || []).forEach((s) => {
        const q = quando(fala, audio, s.em);
        const base = Math.max(t.atores[s.de]?.at ?? 0, t.atores[s.para]?.at ?? 0) + 0.3;
        s.at = Math.min(durCena - 1.2, q ? Math.max(at(q.t), base) : base + 0.4);
      });
      break;
    }
  }
  // a tela nunca fica vazia: o primeiro desenho entra logo no começo da cena (os outros seguem a fala)
  const grupos = [t.elementos, t.itens, t.fatias, t.marcos, t.passos, t.atores, t.esquerda && t.direita ? [t.esquerda, t.direita] : null].filter((g) => Array.isArray(g) && g.length);
  for (const g of grupos) {
    const com = g.filter((e) => e && typeof e.at === 'number');
    if (!com.length) continue;
    const primeiro = com.reduce((a, b) => (b.at < a.at ? b : a));
    if (primeiro.at > 0.6) {
      const desloc = primeiro.at - 0.35;
      primeiro.at = 0.35;
      if (primeiro.balao?.at) primeiro.balao.at = Math.max(0.8, primeiro.balao.at - desloc);
    }
  }
  return t;
}

// ------------------------------------------------------------ fotos (só licença livre do Wikimedia Commons)
const LICENCA_OK = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+)/i;
const semTags = (x = '') => String(x).replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
const UA_FOTO = { 'user-agent': 'TheSummitVideo/1.0 (thesummitbrasil.com.br)' };
async function api(url, tent = 4) {
  for (let t = 1; ; t++) {
    const j = await fetch(url, { headers: UA_FOTO, signal: AbortSignal.timeout(30000) }).then((r) => r.json()).catch((e) => ({ error: { code: e.message } }));
    if (!j.error) return j;
    if (t >= tent) throw new Error(`Commons: ${j.error.code}`);
    await new Promise((ok) => setTimeout(ok, 4000 * t)); // "too busy": espera e tenta de novo
  }
}
const urlApi = (base, q) => {
  const u = new URL(base);
  Object.entries(q).forEach(([k, x]) => u.searchParams.set(k, x));
  return u;
};
const licOk = (i) => LICENCA_OK.test(i?.extmetadata?.LicenseShortName?.value || '') && !/\b(nc|nd)\b/i.test(i?.extmetadata?.LicenseShortName?.value || '');
async function baixar(i) {
  const r = await fetch(i.thumburl.split('?')[0], { headers: UA_FOTO, signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok || !/image/.test(r.headers.get('content-type') || '')) return null;
  const b = Buffer.from(await r.arrayBuffer());
  const autor = semTags(i.extmetadata?.Artist?.value).slice(0, 60) || 'autor desconhecido';
  return { dataUrl: `data:${r.headers.get('content-type')};base64,${b.toString('base64')}`, credito: `${autor} / Wikimedia Commons (${i.extmetadata.LicenseShortName.value})` };
}
// retrato de pessoa conhecida: a foto principal do verbete na Wikipédia (pt, depois en), se a licença for livre
async function retratoWikipedia(nome) {
  for (const wiki of ['pt', 'en']) {
    const j = await api(urlApi(`https://${wiki}.wikipedia.org/w/api.php`, { action: 'query', format: 'json', titles: nome, redirects: '1', prop: 'pageimages', piprop: 'name' }));
    const arq = Object.values(j.query?.pages || {})[0]?.pageimage;
    if (!arq) continue;
    const k = await api(urlApi('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', titles: `File:${arq}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '900', iiextmetadatafilter: 'Artist|LicenseShortName' }));
    const i = Object.values(k.query?.pages || {})[0]?.imageinfo?.[0];
    if (i?.thumburl && licOk(i)) return baixar(i);
  }
  return null;
}
export async function buscarFoto(termo, pasta, { retrato = false } = {}) {
  mkdirSync(join(pasta, 'fotos'), { recursive: true });
  const cache = join(pasta, 'fotos', (retrato ? 'r-' : '') + termo.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) + '.json');
  if (existsSync(cache)) return JSON.parse(readFileSync(cache, 'utf8'));
  let res = retrato ? await retratoWikipedia(termo) : null;
  if (!res) {
    const j = await api(urlApi('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', generator: 'search', gsrsearch: `filetype:bitmap ${retrato ? `"${termo}"` : termo}`, gsrnamespace: '6', gsrlimit: '12', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName' }));
    const cands = Object.values(j.query?.pages || {})
      .map((pg) => ({ pg, i: pg.imageinfo?.[0] }))
      .filter(({ i }) => i && i.thumburl && licOk(i) && i.width >= (retrato ? 500 : 800) && (retrato || i.width >= i.height))
      // retrato: o sobrenome tem que estar no nome do arquivo (evita foto de outra pessoa)
      .filter(({ pg }) => !retrato || norm(pg.title).includes(norm(termo.trim().split(/\s+/).pop())))
      .sort((a, b) => a.pg.index - b.pg.index);
    for (const { i } of cands) if ((res = await baixar(i))) break;
  }
  writeFileSync(cache, JSON.stringify(res || null)); // só chega aqui se a busca respondeu (erro do Commons não fica guardado)
  return res || null;
}

// ------------------------------------------------------------ linha do tempo
// itens: [{ fala, rodape, tela, audio }]; abertura: segundos sem voz no começo (só a marca)
function linha(itens, { abertura = 0, editoria = '' } = {}) {
  const cenas = [];
  let t = 0;
  const trechos = []; // [inicio_em_segundos, pcm]
  if (abertura) {
    cenas.push({ ini: 0, dur: abertura, tela: { tipo: 'abertura', editoria }, legenda: [] });
    t = abertura;
  }
  for (const it of itens) {
    const dur = Math.max(MIN_CENA, ENTRADA + it.audio.dur + RESPIRO);
    const ws = palavras(it.fala);
    cenas.push({
      ini: t, dur, rodape: it.rodape || '', capitulo: it.capitulo || '', tela: tempos(it.tela, it.fala, it.audio, dur),
      legenda: ws.map((w, k) => [w.w.replace(/[<>&]/g, ''), +(ENTRADA + (it.audio.tempos[k] ?? 0)).toFixed(3)]),
    });
    trechos.push([t + ENTRADA, it.audio.pcm]);
    t += dur;
  }
  return { cenas, total: t + 0.3, trechos, taxa: itens[0]?.audio.taxa || 22050 };
}

function mixarVoz({ total, trechos, taxa }) {
  const buf = Buffer.alloc(Math.ceil(total * taxa) * 2);
  for (const [ini, pcm] of trechos) pcm.copy(buf, Math.round(ini * taxa) * 2, 0, Math.min(pcm.length, buf.length - Math.round(ini * taxa) * 2));
  return wav(buf, taxa);
}

// ------------------------------------------------------------ ferramentas (GitHub ou PC)
export function ferramentas() {
  const ok = (cmd, arg = '--version') => spawnSync(cmd, [arg]).status === 0;
  const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/brave-browser'].find(existsSync);
  let ffmpeg = process.env.FFMPEG || (ok('ffmpeg', '-version') ? 'ffmpeg' : null);
  if (!ffmpeg) try { ffmpeg = requerer('ffmpeg-static'); } catch {}
  const python = process.env.PIPER_PYTHON || ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import piper']).status === 0) || null;
  const voz = process.env.PIPER_VOZ && existsSync(process.env.PIPER_VOZ) ? process.env.PIPER_VOZ : null;
  return { chrome, ffmpeg, python, voz };
}

// ------------------------------------------------------------ gravar
async function gravar(html, { W, H, total, wavVoz, trilha, mp4, chrome, ffmpeg, pasta }) {
  const arqHtml = join(pasta, `pagina-${W}x${H}.html`);
  writeFileSync(arqHtml, html);
  const arqVoz = join(pasta, `voz-${W}x${H}.wav`);
  writeFileSync(arqVoz, wavVoz);
  const { default: puppeteer } = await import(requerer.resolve('puppeteer-core'));
  const gpu = /brave/.test(chrome) ? ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : [];
  const nav = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', ...gpu] });
  const pg = await nav.newPage();
  const errosPg = [];
  pg.on('pageerror', (e) => errosPg.push(e.message));
  await pg.setViewport({ width: W, height: H });
  await pg.goto('file://' + arqHtml, { waitUntil: 'networkidle0', timeout: 120000 });
  await pg.evaluate(() => document.fonts.ready);
  if (!(await pg.evaluate(() => typeof window.render === 'function'))) {
    await nav.close();
    throw new Error(`a página do vídeo tem erro: ${errosPg.join(' | ').slice(0, 300) || 'render não existe'}`);
  }
  const nvenc = /nvenc/.test(ffmpeg);
  const temTrilha = trilha && existsSync(trilha);
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', arqVoz,
    ...(temTrilha ? ['-stream_loop', '-1', '-i', trilha] : []),
    '-filter_complex', `[1:a]volume=1.5,apad[voz]` + (temTrilha ? `;[2:a]volume=0.07,afade=t=in:st=0:d=1,afade=t=out:st=${(total - 2).toFixed(2)}:d=2[mus];[voz][mus]amix=inputs=2:duration=first:normalize=0[a]` : ';[voz]anull[a]'),
    '-map', '0:v', '-map', '[a]', '-t', total.toFixed(2),
    ...(nvenc ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', '23'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-threads', '2']),
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', mp4];
  const ff = spawn(ffmpeg, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, falha) => ff.on('close', (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${c}`)))));
  fim.catch(() => {});
  ff.stdin.on('error', () => {});
  const quadros = Math.ceil(total * FPS);
  let ultimo = null, animAntes = true, fotos = 0;
  for (let i = 0; i < quadros; i++) {
    const anim = await pg.evaluate((x) => window.render(x), i / FPS);
    // parado e já fotografado parado: repete o último quadro (economiza ~80% do tempo)
    if (anim || animAntes || !ultimo) {
      ultimo = await pg.screenshot({ type: 'jpeg', quality: 90 });
      fotos++;
    }
    animAntes = anim;
    if (ff.exitCode !== null) break;
    if (!ff.stdin.write(ultimo)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  try {
    await fim;
  } finally {
    await nav.close();
  }
  return { quadros, fotos };
}

// MINIATURA DO YOUTUBE (1280x720), chamativa (pedido do Henrique, 14/12): fundo escuro, frase grande e ambígua com uma
// palavra em destaque vermelho e, quando o vídeo cita uma figura conhecida, a foto dela (licença livre do Commons,
// sempre com "Imagem:"). Sem foto: o desenho principal do vídeo, grande.
export async function miniatura(roteiro, { pasta, chrome, editoria }) {
  const m = roteiro.miniatura || { texto: roteiro.youtube?.titulo || '' };
  const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let foto = null;
  for (const nome of [m.pessoa, ...(m.pessoas || [])].filter(Boolean)) {
    foto = await buscarFoto(nome, pasta, { retrato: true }).catch(() => null);
    if (foto) break;
  }
  if (!foto && m.busca) foto = await buscarFoto(m.busca, pasta).catch(() => null);
  const { icone } = await import('./icones.mjs');
  const txt = String(m.texto || '');
  const tam = txt.length > 34 ? 86 : txt.length > 22 ? 104 : 124;
  const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@700&family=PT+Serif:wght@700&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;background:#191612;font-family:'PT Sans Narrow';position:relative;overflow:hidden;color:#F2EEE7}
.foto{position:absolute;right:0;top:0;width:620px;height:720px;background-size:cover;background-position:center 20%;filter:contrast(1.08) saturate(1.05)}
.sombra{position:absolute;right:0;top:0;width:620px;height:720px;background:linear-gradient(90deg,#191612 0%,rgba(25,22,18,.7) 14%,rgba(25,22,18,0) 38%)}
.disco{position:absolute;right:50px;top:150px;width:420px;height:420px;border-radius:50%;background:#F2EEE7;display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px rgba(0,0,0,.5)}
.disco .ico{filter:drop-shadow(0 10px 12px rgba(25,22,18,.25))}
.bar{position:absolute;left:0;right:0;top:0;height:16px;background:#B3321F}
.txt{position:absolute;left:64px;top:0;bottom:0;width:${foto ? 720 : 640}px;display:flex;flex-direction:column;justify-content:center}
.ed{display:inline-block;align-self:flex-start;background:#E2A23B;color:#191612;font-size:32px;letter-spacing:3px;padding:6px 18px;text-transform:uppercase;margin-bottom:22px}
h1{font-size:${foto ? tam : Math.round(tam * 0.86)}px;line-height:.98;text-transform:uppercase;text-shadow:0 6px 18px rgba(0,0,0,.5)}
h1 em{font-style:normal;background:#B3321F;color:#F2EEE7;padding:0 12px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
p{font:700 40px/1.2 'PT Serif',serif;color:#D6CDBF;margin-top:24px}
.lg{position:absolute;left:64px;bottom:34px;font:700 34px 'PT Serif',serif;letter-spacing:6px;color:#F2EEE7}
.cred{position:absolute;right:14px;bottom:10px;font-size:15px;color:#F2EEE7;opacity:.85;text-shadow:0 1px 4px #000;max-width:600px;text-align:right}
</style></head><body>
${foto ? `<div class="foto" style="background-image:url(${foto.dataUrl})"></div><div class="sombra"></div><div class="cred">Imagem: ${esc(foto.credito)}</div>` : `<div class="disco">${icone(m.icone || 'tribunal', 300)}</div>`}
<div class="bar"></div><div class="txt">${editoria ? `<div class="ed">${esc(editoria)}</div>` : ''}<h1>${esc(txt).replace(/\*([^*]+)\*/g, '<em>$1</em>')}</h1>${m.apoio ? `<p>${esc(m.apoio)}</p>` : ''}</div><div class="lg">THE SUMMIT</div></body></html>`;
  const { default: puppeteer } = await import(requerer.resolve('puppeteer-core'));
  const nav = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const pg = await nav.newPage();
    await pg.setViewport({ width: 1280, height: 720 });
    await pg.setContent(html, { waitUntil: 'networkidle0', timeout: 60000 });
    await pg.evaluate(() => document.fonts.ready);
    const arq = join(pasta, 'miniatura.jpg');
    writeFileSync(arq, await pg.screenshot({ type: 'jpeg', quality: 92 }));
    if (foto) writeFileSync(join(pasta, 'miniatura-credito.txt'), `Imagem da miniatura: ${foto.credito}`);
    return arq;
  } finally {
    await nav.close();
  }
}

// ------------------------------------------------------------ principal
// roteiro: o JSON do Claude. Gera pasta/longo.mp4, pasta/short.mp4 e pasta/miniatura.jpg
export async function montarVideos(roteiro, { pasta, cfg = {}, editoria = '', manchete = '', so = null }) {
  mkdirSync(pasta, { recursive: true });
  const fx = ferramentas();
  if (!fx.chrome || !fx.ffmpeg) throw new Error(`faltam ferramentas: ${[!fx.chrome && 'Chrome', !fx.ffmpeg && 'ffmpeg'].filter(Boolean).join(', ')}`);
  const cenas = roteiro.cenas.filter((c) => c.fala && c.tela);
  // fotos de polaroide: baixa antes (sem foto livre, a cena vira uma frase com a legenda)
  for (const c of cenas)
    if (c.tela.tipo === 'foto') {
      const f = c.tela.busca ? await buscarFoto(c.tela.busca, pasta).catch(() => null) : null;
      if (f) Object.assign(c.tela, f);
      else c.tela = { tipo: 'frase', texto: c.tela.legenda || c.rodape || '' };
    }
  const falas = [...cenas.map((c) => c.fala), FECHO.deitado.fala, FECHO.empe.fala];
  const audios = narrar(falas, { python: fx.python, voz: fx.voz, velocidade: cfg.velocidade ?? 1.3, pronuncia: cfg.pronuncia, pasta });
  const itens = cenas.map((c, i) => ({ ...c, audio: audios[i] }));
  const fechoD = { ...FECHO.deitado, audio: audios[cenas.length] };
  const fechoE = { ...FECHO.empe, audio: audios[cenas.length + 1] };
  const trilha = cfg.trilha || join(RAIZ, 'minuto', 'trilha-minuto.m4a');
  const res = {};

  if (!so || so === 'longo') {
    const L = linha([...itens, fechoD], { abertura: 1.8, editoria });
    const html = pagina(L.cenas, { formato: 'deitado', editoria });
    const mp4 = join(pasta, 'longo.mp4');
    const g = await gravar(html, { W: 1920, H: 1080, total: L.total, wavVoz: mixarVoz(L), trilha, mp4, ...fx, pasta });
    res.longo = { mp4, dur: L.total, ...g };
    console.log(`  longo: ${L.total.toFixed(1)} s, ${g.fotos}/${g.quadros} quadros fotografados`);
  }

  if (!so || so === 'short') {
    // corte em pé: as cenas que o roteiro escolheu, até ~58 s com o fecho
    let idx = (roteiro.short?.cenas || []).filter((i) => itens[i]);
    if (!idx.length) idx = itens.map((_, i) => i);
    const sel = [];
    let soma = Math.max(MIN_CENA, ENTRADA + fechoE.audio.dur + RESPIRO);
    for (const i of idx) {
      const d = Math.max(MIN_CENA, ENTRADA + itens[i].audio.dur + RESPIRO);
      if (soma + d > MAX_SHORT) break;
      sel.push(itens[i]);
      soma += d;
    }
    if (!sel.length) throw new Error('o corte em pé não coube em 60 s (a 1ª cena do short é longa demais)');
    const L = linha([...sel, fechoE]);
    const html = pagina(L.cenas, { formato: 'empe', editoria, manchete: roteiro.short?.manchete || manchete });
    const mp4 = join(pasta, 'short.mp4');
    const g = await gravar(html, { W: 1080, H: 1920, total: L.total, wavVoz: mixarVoz(L), trilha, mp4, ...fx, pasta });
    res.short = { mp4, dur: L.total, ...g };
    console.log(`  short: ${L.total.toFixed(1)} s, ${g.fotos}/${g.quadros} quadros fotografados`);
  }

  if (!so || so === 'miniatura') res.miniatura = await miniatura(roteiro, { pasta, chrome: fx.chrome, editoria }).catch((e) => (console.log('  miniatura falhou:', e.message), null));
  writeFileSync(join(pasta, 'falado.txt'), falas.join('\n'));
  return res;
}

// teste: node bot/video/video.mjs roteiro.json pasta [longo|short|miniatura]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [arq, pasta, so] = process.argv.slice(2);
  const r = JSON.parse(readFileSync(arq, 'utf8'));
  const res = await montarVideos(r, { pasta, editoria: r.editoria || '', manchete: r.manchete || '', so });
  console.log(JSON.stringify(res, null, 1));
}
