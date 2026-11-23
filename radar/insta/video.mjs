// VÍDEOS DO THE SUMMIT: três modelos fixos de vídeo vertical (Reels/Stories/TikTok), montados sem IA a partir
// das notícias do radar, com a trilha padrão e a descrição pronta para postar. Modelos aprovados em 23/11.
// Roda no GitHub a cada rodada do radar (vídeo Radar + Plantão das urgentes) e no robô do PC (botões 🎬).
//
//  1. PLANTÃO  (~10 s): uma notícia, foto em movimento, manchete entrando palavra por palavra, quem noticiou.
//  2. ENTENDA  (~18 s): uma notícia em três tempos: manchete -> o que aconteceu -> quem noticiou.
//  3. RADAR    (~27 s): resumo da rodada, 5 notícias em sequência, numeradas.
//
// Como funciona: cada vídeo é uma página HTML com a animação calculada pelo tempo (quadro(t)); o Chrome
// fotografa 30 quadros por segundo e o ffmpeg junta tudo com a música num MP4 1080x1920.
// Música: usa musica.mp3 desta pasta se existir; senão trilha.m4a (feita por código, ver musica.mjs).
// Precisa de puppeteer-core (npm i --no-save --prefix radar/insta puppeteer-core@23.11.1) e do ffmpeg
// (no GitHub já vem instalado; no PC usa o ffmpeg-static se estiver instalado nesta pasta).
//
// Uso (dentro de site/):
//   node radar/insta/video.mjs --novo            -> roda o radar agora (últimas 12 h) e gera os vídeos de teste
//   node radar/insta/video.mjs                   -> usa o último radar salvo em radar/insta/saida
//   node radar/insta/video.mjs --tipo plantao    -> só um tipo (plantao | entenda | radar)

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import puppeteer from 'puppeteer-core';

const AQUI = dirname(fileURLToPath(import.meta.url));
const INSTA = AQUI;
// ffmpeg: o do sistema (GitHub) ou o ffmpeg-static (PC)
const ffmpegPath = process.env.FFMPEG || (spawnSync('ffmpeg', ['-version']).status === 0 ? 'ffmpeg' : (await import('ffmpeg-static').catch(() => ({ default: null }))).default);
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const W = 1080;
const H = 1920;
const FPS = 30;
const INSTAGRAM = '@thesummitodos';
const SITE = 'thesummitbrasil.com.br';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

// ------------------------------------------------------------ textos (sem IA)

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// o resumo do feed às vezes começa com a legenda da foto do jornal ("Ministro X em sessão Fulano/STF O presidente...")
function limparResumo(s = '') {
  let t = String(s).replace(/\s+/g, ' ').trim();
  t = t.replace(/^.{0,220}?\b\p{Lu}[\p{L}.]+(?: (?:de |da |do )?\p{Lu}[\p{L}.]+)*\s?\/\s?\p{Lu}[\p{L}.]*\s+(?=\p{Lu})/u, '');
  // sobra de crédito ou de título colada sem ponto antes da frase de verdade ("Vucci O presidente...")
  t = t.replace(/^[^.!?:;]{0,120}?[^\s.!?:;,]\s(?=(?:O|A|Os|As|Um|Uma|Nesta|Neste|Segundo|De acordo)\s\p{Ll})/u, '');
  const frase = (t.match(/^.{40,}?[.!?](\s|$)/)?.[0] || t).trim();
  return frase.length <= 230 ? frase : frase.slice(0, frase.lastIndexOf(' ', 225)).replace(/[,;:]$/, '') + '...';
}
// resumo da notícia: o do radar (subtitulo) ou, nos posts da revista, a linha fina
const resumoDe = (m) => (m.subtitulo || m.linha_fina || m.em_uma_linha || '').replace(/\*+/g, '');
const creditoDe = (m) => (m.foto_legenda && /Imagem:/.test(m.foto_legenda) ? m.foto_legenda.slice(m.foto_legenda.indexOf('Imagem:')).replace(/^Imagem:\s*/, 'Foto: ') : '');
const editoria = (m) => (m.secao || 'Brasil').toUpperCase();
const nVeic = (m) => (m.veiculos || []).length || 1;
const fonteNome = (m) => (m.fonte_txt || '').replace(/^Fonte:\s*/, '').split(',')[0].trim();
const palavras = (t) => esc(t).split(' ').map((w) => `<span class="w">${w}</span>`).join(' ');
const tamPor = (t, grande, pequeno) => Math.round(grande - (grande - pequeno) * Math.min(1, Math.max(0, (t.length - 30) / 90)));
const dataCurta = (ed) => {
  const [dd, mm] = (ed.radar?.quando || '').split(',')[0].split('/');
  return dd ? `${+dd} de ${MESES[+mm - 1]}` : '';
};

const HASHTAGS = [
  [/brasil|política/i, '#Política #Brasil'],
  [/econom/i, '#Economia #Mercado'],
  [/direito/i, '#Direito #STF #Justiça'],
  [/rio/i, '#RioDeJaneiro'],
  [/mundo/i, '#Mundo #Internacional'],
  [/religi/i, '#Religião #Igreja'],
];
const tagsDe = (lista) => {
  const s = new Set(['#TheSummit', '#Notícias', '#Reels']);
  for (const m of lista) for (const [re, t] of HASHTAGS) if (re.test(m.secao || '')) t.split(' ').forEach((x) => s.add(x));
  return [...s].slice(0, 10).join(' ');
};

// DESCRIÇÃO pronta para colar no Reels/TikTok
export function descricao(tipo, lista, ed) {
  const m = lista[0];
  const L = [];
  const creditos = [...new Set(lista.map(creditoDe).filter(Boolean))];
  if (tipo === 'radar') {
    const n = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];
    L.push(`📡 Radar The Summit · ${ed.radar.turno}, ${dataCurta(ed)}`, '', `As ${lista.length} notícias que importam agora:`);
    lista.forEach((x, i) => L.push(`${n[i]} ${x.urgente === 'sim' ? '🚨 ' : ''}${x.titulo}`));
    L.push('', '🗞️ Amanhã, às 6h, a análise completa na edição do The Summit. Link na bio.');
  } else {
    L.push(tipo === 'plantao' && m.urgente === 'sim' ? `🚨 URGENTE | ${m.titulo}` : m.titulo, '');
    const r = limparResumo(resumoDe(m));
    if (r) L.push(`${r}`, '');
    const fonte = `${nVeic(m) > 1 ? `Noticiado por ${nVeic(m)} veículos.` : ''} ${m.fonte_txt || ''}`.replace(/\s+/g, ' ').trim();
    if (fonte) L.push(`📰 ${fonte}`);
    L.push(ed?.radar ? '🗞️ Amanhã, às 6h, a análise completa na edição do The Summit. Link na bio.' : `📰 Leia completo na Edição Nº ${ed?.numero || ''} do The Summit. Link na bio.`);
  }
  L.push(`👉 Siga ${INSTAGRAM} e entenda as notícias do dia sem perder tempo.`, '🔁 Mande para quem precisa saber disso.', '');
  if (creditos.length) L.push(`📷 ${creditos.join(' · ')}`, '');
  L.push(tagsDe(lista));
  return L.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

// ------------------------------------------------------------ páginas dos vídeos

const FONTES = `<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=block" rel="stylesheet">`;
const CSS = `
:root { --creme:#F2EEE7; --preto:#191612; --vermelho:#B3321F; --dourado:#E2A23B; --cinza:#8C8378; }
* { box-sizing:border-box; }
html, body { margin:0; width:${W}px; height:${H}px; overflow:hidden; background:var(--preto); color:var(--creme); font-family:'PT Serif',serif; }
.a { position:absolute; }
.cheia { position:absolute; inset:0; overflow:hidden; }
.cheia img { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; object-position:center 28%; }
.sans { font-family:'PT Sans Narrow',sans-serif; }
.w { display:inline-block; }
h1 { margin:0; font-weight:700; letter-spacing:-.5px; text-shadow:0 2px 18px rgba(0,0,0,.5); }
.etq { font:700 34px 'PT Sans Narrow',sans-serif; letter-spacing:5px; color:var(--dourado); }
.cred { font:400 21px 'PT Sans Narrow',sans-serif; color:rgba(242,238,231,.7); text-shadow:0 1px 4px rgba(0,0,0,.8); text-align:right; }
.marca { font:700 46px/1 'PT Serif',serif; text-shadow:0 2px 12px rgba(0,0,0,.6); }
.selo { background:var(--vermelho); color:#fff; font:700 36px/1 'PT Sans Narrow',sans-serif; letter-spacing:5px; padding:16px 26px; display:inline-flex; align-items:center; gap:16px; }
.seg { position:absolute; top:70px; left:64px; right:64px; display:flex; gap:10px; }
.seg div { flex:1; height:7px; background:rgba(242,238,231,.3); border-radius:4px; overflow:hidden; }
.seg i { display:block; height:100%; width:0; background:var(--creme); }
.escuro { position:absolute; inset:0; background:linear-gradient(180deg,rgba(15,13,11,.72) 0%,rgba(15,13,11,.05) 20%,rgba(15,13,11,.15) 34%,rgba(15,13,11,.9) 56%,rgba(15,13,11,.97) 100%); }
`;
// cartão final, igual nos três modelos
const FIM = `
<div id="fim" class="a" style="inset:0;background:var(--creme);color:var(--preto)">
  <div class="a" style="left:80px;right:80px;top:520px;text-align:center">
    <div class="fi" style="font:700 132px/1 'PT Serif',serif;letter-spacing:-2px">THE SUMMIT</div>
    <div class="fi" style="font:italic 400 38px/1.3 'PT Serif',serif;color:var(--vermelho);margin-top:26px">Política, economia, religião e direito,<br>temas juntos e misturados.</div>
    <div class="fi" style="width:140px;height:7px;background:var(--vermelho);margin:70px auto"></div>
    <div class="fi" style="font:400 50px/1.3 'PT Serif',serif">{{CHAMADA}}</div>
    <div class="fi" style="display:inline-block;margin-top:70px;background:var(--preto);color:var(--creme);font:700 50px/1 'PT Sans Narrow',sans-serif;letter-spacing:3px;padding:30px 50px">SIGA ${INSTAGRAM}</div>
    <div class="fi sans" style="margin-top:40px;font-size:30px;letter-spacing:6px;color:#6b665e">${SITE.toUpperCase()}</div>
  </div>
</div>`;
const pagina = (corpo, cfg) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${FONTES}<style>${CSS}</style></head><body>${corpo}${FIM}
<script>window.C=${JSON.stringify(cfg)};</script><script>${MOTOR}</script></body></html>`;
const img = (m, id, estilo = '') => (m.foto_arquivo && existsSync(m.foto_arquivo) ? `<div class="cheia" id="${id}" style="${estilo}"><img src="${pathToFileURL(m.foto_arquivo).href}"></div>` : `<div class="cheia" id="${id}" style="background:linear-gradient(135deg,#3a2f26,#191612);${estilo}"><img style="display:none"></div>`);

// ---------- 1. PLANTÃO
function htmlPlantao(m) {
  const t = m.titulo;
  const veic = (m.veiculos || []).slice(0, 4).join(', ');
  const corpo = `
${img(m, 'foto')}
<div class="escuro"></div>
<div id="topo" class="a" style="left:64px;right:64px;top:150px;display:flex;justify-content:space-between;align-items:center">
  <div class="marca">THE SUMMIT</div>
  <div class="selo"><span id="ponto" style="width:18px;height:18px;border-radius:50%;background:#fff"></span>${m.urgente === 'sim' ? 'URGENTE' : 'PLANTÃO'}</div>
</div>
<div class="a cred" style="right:64px;top:236px;max-width:70%">${esc(creditoDe(m))}</div>
<div class="a" style="left:64px;right:110px;bottom:380px">
  <div id="etq" class="etq">${esc(editoria(m))}</div>
  <h1 id="h" style="font-size:${tamPor(t, 100, 68)}px;line-height:1.07;margin-top:22px">${palavras(t)}</h1>
  <div id="linha" style="height:7px;width:130px;background:var(--vermelho);margin:44px 0 30px;transform-origin:left"></div>
  <div id="fonte" class="sans" style="font-size:38px;line-height:1.35;color:rgba(242,238,231,.88)">${nVeic(m) > 1 ? `Noticiado por <b style="color:#fff">${nVeic(m)} veículos</b>: ${esc(veic)}${nVeic(m) > 4 ? '...' : ''}` : fonteNome(m) ? `Fonte: <b style="color:#fff">${esc(fonteNome(m))}</b>` : `Leia completo no <b style="color:#fff">${SITE}</b>`}</div>
</div>
<div id="barra" class="a" style="left:0;bottom:0;height:10px;width:0;background:var(--vermelho)"></div>`;
  return pagina(corpo, { tipo: 'plantao', dur: 10, nPal: t.split(' ').length });
}

// ---------- 2. ENTENDA
function htmlEntenda(m) {
  const t = m.titulo;
  const r = limparResumo(resumoDe(m)) || `${fonteNome(m)} publicou a notícia${nVeic(m) > 1 ? ` e ${nVeic(m) - 1} outros veículos repercutiram` : ''}.`;
  const nomes = (m.veiculos || [fonteNome(m)]).slice(0, 8);
  const corpo = `
${img(m, 'foto')}
${img(m, 'fotob', 'filter:blur(26px) brightness(.4);opacity:0;transform:scale(1.15)')}
<div id="esc" class="escuro"></div>
<div class="seg"><div><i id="s0"></i></div><div><i id="s1"></i></div><div><i id="s2"></i></div></div>
<div class="a" style="left:64px;right:64px;top:150px;display:flex;justify-content:space-between;align-items:center"><div class="marca">THE SUMMIT</div><div class="selo">ENTENDA</div></div>
<div id="cred" class="a cred" style="right:64px;top:236px;max-width:70%">${esc(creditoDe(m))}</div>
<div id="c1" class="a" style="left:64px;right:110px;bottom:400px">
  <div id="etq" class="etq">${esc(editoria(m))}</div>
  <h1 id="h" style="font-size:${tamPor(t, 100, 68)}px;line-height:1.07;margin-top:22px">${palavras(t)}</h1>
</div>
<div id="c2" class="a" style="left:56px;right:56px;top:560px;opacity:0;background:var(--creme);color:var(--preto);padding:60px 60px 66px;border-left:16px solid var(--vermelho);box-shadow:0 30px 80px rgba(0,0,0,.45)">
  <div class="etq" style="color:var(--vermelho)">O QUE ACONTECEU</div>
  <p id="r" style="font:400 ${r.length > 170 ? 50 : 56}px/1.32 'PT Serif',serif;margin:26px 0 0">${palavras(r)}</p>
  <div id="seg2" class="sans" style="margin-top:36px;font-size:32px;letter-spacing:2px;color:#6b665e">SEGUNDO ${esc(fonteNome(m).toUpperCase())}</div>
</div>
<div id="c3" class="a" style="left:64px;right:64px;top:520px;opacity:0">
  <div class="etq">QUEM NOTICIOU</div>
  <div style="display:flex;align-items:baseline;gap:28px;margin-top:10px"><span id="num" style="font:700 300px/1 'PT Serif',serif;color:#fff">0</span><span class="sans" style="font-size:64px;color:var(--creme)">${nVeic(m) === 1 ? 'veículo' : 'veículos'}</span></div>
  <div style="display:flex;flex-wrap:wrap;gap:18px;margin-top:40px">${nomes.map((n) => `<span class="chip sans" style="font-size:40px;padding:14px 26px;border:2px solid rgba(242,238,231,.5);border-radius:40px">${esc(n)}</span>`).join('')}</div>
  <div id="nota" style="margin-top:60px;font:italic 400 40px/1.35 'PT Serif',serif;color:var(--dourado)">Quanto mais veículos, mais importante a notícia.</div>
</div>`;
  return pagina(corpo, { tipo: 'entenda', dur: 18, nPal: t.split(' ').length, nR: r.split(' ').length, veic: nVeic(m) });
}

// ---------- 3. RADAR
function htmlRadar(lista, ed) {
  const fotos = lista.map((m, i) => img(m, `f${i}`, 'opacity:0')).join('');
  const itens = lista.map((m, i) => `
<div id="i${i}" class="a" style="left:64px;right:110px;bottom:380px;opacity:0">
  <div style="display:flex;align-items:center;gap:24px"><span style="background:var(--vermelho);color:#fff;font:700 64px/1 'PT Serif',serif;padding:14px 22px">${String(i + 1).padStart(2, '0')}</span><span class="etq">${esc(editoria(m))}${m.urgente === 'sim' ? ' · <span style="color:#ff6a55">URGENTE</span>' : ''}</span></div>
  <h1 style="font-size:${tamPor(m.titulo, 88, 62)}px;line-height:1.08;margin-top:30px">${palavras(m.titulo)}</h1>
  <div class="sans" style="margin-top:30px;font-size:36px;color:rgba(242,238,231,.85)">${nVeic(m) > 1 ? `${nVeic(m)} veículos noticiaram` : esc(fonteNome(m))}</div>
</div>
<div id="cr${i}" class="a cred" style="right:64px;top:236px;max-width:70%;opacity:0">${esc(creditoDe(m))}</div>`).join('');
  const corpo = `
${fotos}
<div class="escuro"></div>
<div id="intro" class="a" style="inset:0;background:var(--preto)">
  <div class="a" style="left:0;right:0;top:0;height:100%;background:radial-gradient(circle at 50% 42%,rgba(179,50,31,.35),rgba(25,22,18,0) 60%)"></div>
  <div class="a" style="left:80px;right:80px;top:600px">
    <div id="in1" class="marca" style="font-size:60px">THE SUMMIT</div>
    <div id="in2" class="sans" style="font:700 300px/0.9 'PT Sans Narrow',sans-serif;letter-spacing:6px;margin-top:20px">RADAR</div>
    <div id="in3" class="etq" style="margin-top:30px;font-size:42px">${esc(`${ed.radar.turno} · ${dataCurta(ed)}`.toUpperCase())}</div>
    <div id="in4" style="width:140px;height:8px;background:var(--vermelho);margin:56px 0;transform-origin:left"></div>
    <div id="in5" style="font:italic 400 58px/1.25 'PT Serif',serif">As ${lista.length} notícias que<br>importam agora</div>
  </div>
</div>
<div class="seg" id="segs">${lista.map((_, i) => `<div><i id="s${i}"></i></div>`).join('')}</div>
<div id="logo" class="a marca" style="left:64px;top:150px">THE SUMMIT</div>
${itens}
<div id="wipe" class="a" style="top:0;bottom:0;width:100%;left:0;background:var(--vermelho);transform:translateX(-110%)"></div>`;
  return pagina(corpo, { tipo: 'radar', dur: 2.8 + lista.length * 4.4 + 2.6, n: lista.length, nPal: lista.map((m) => m.titulo.split(' ').length) });
}

// ---------- motor da animação (roda dentro da página): quadro(t) desenha o instante t
const MOTOR = String.raw`
const E = { out: (x) => 1 - (1 - x) ** 3, io: (x) => (x < 0.5 ? 4 * x ** 3 : 1 - (-2 * x + 2) ** 3 / 2), back: (x) => 1 + 2.4 * (x - 1) ** 3 + 1.4 * (x - 1) ** 2, lin: (x) => x };
const k = (t, a, b, e = 'out') => E[e](Math.min(1, Math.max(0, (t - a) / (b - a))));
const $ = (id) => document.getElementById(id);
const S = (el, o, x = 0, y = 0, s = 1) => { if (!el) return; el.style.opacity = o; el.style.transform = 'translate(' + x + 'px,' + y + 'px) scale(' + s + ')'; };
// palavras da manchete entrando uma a uma
const palavras = (el, t, t0, passo = 0.055) => el.querySelectorAll('.w').forEach((w, i) => { const p = k(t, t0 + i * passo, t0 + i * passo + 0.45); S(w, p, 0, (1 - p) * 46); });
const zoom = (el, t, a, b, de = 1.04, ate = 1.16) => { if (el) el.querySelector('img').style.transform = 'scale(' + (de + (ate - de) * k(t, a, b, 'lin')) + ')'; };
// cartão final (últimos 2,4 s)
function fim(t, d) {
  const p = k(t, d - 2.4, d - 1.9, 'io');
  $('fim').style.clipPath = 'inset(' + (100 - p * 100) + '% 0 0 0)';
  document.querySelectorAll('#fim .fi').forEach((el, i) => { const q = k(t, d - 2.15 + i * 0.08, d - 1.6 + i * 0.08); S(el, q, 0, (1 - q) * 40); });
}
const Q = {
  plantao(t, d) {
    zoom($('foto'), t, 0, d);
    S($('topo'), k(t, 0.1, 0.6), 0, (1 - k(t, 0.1, 0.6)) * -30);
    $('ponto').style.opacity = 0.35 + 0.65 * (0.5 + 0.5 * Math.cos(t * Math.PI * 2.4));
    S($('etq'), k(t, 0.5, 1), (1 - k(t, 0.5, 1)) * -60);
    palavras($('h'), t, 0.8);
    const tl = 0.8 + C.nPal * 0.055 + 0.4;
    $('linha').style.transform = 'scaleX(' + k(t, tl, tl + 0.5) + ')';
    S($('fonte'), k(t, tl + 0.3, tl + 0.8), 0, (1 - k(t, tl + 0.3, tl + 0.8)) * 24);
    $('barra').style.width = (100 * Math.min(1, t / (d - 2.4))) + '%';
    fim(t, d);
  },
  entenda(t, d) {
    const A = 5.5, B = 11.5, F = d - 2.4;
    zoom($('foto'), t, 0, A + 1);
    const blur = k(t, A - 0.3, A + 0.4, 'io');
    $('foto').style.opacity = 1 - blur;
    $('fotob').style.opacity = blur;
    $('esc').style.opacity = 1 - blur * 0.6;
    $('cred').style.opacity = 1 - blur;
    ['s0', 's1', 's2'].forEach((id, i) => { const a = [0, A, B][i], b = [A, B, F][i]; $(id).style.width = 100 * k(t, a, b, 'lin') + '%'; });
    // tempo 1: manchete
    const sai1 = k(t, A - 0.4, A, 'io');
    S($('etq'), k(t, 0.3, 0.8) * (1 - sai1), (1 - k(t, 0.3, 0.8)) * -60);
    palavras($('h'), t, 0.6);
    $('c1').style.opacity = 1 - sai1;
    $('c1').style.transform = 'translateY(' + sai1 * -80 + 'px)';
    // tempo 2: o que aconteceu
    const e2 = k(t, A, A + 0.6), s2 = k(t, B - 0.4, B, 'io');
    S($('c2'), e2 * (1 - s2), 0, (1 - e2) * 120 + s2 * -80);
    palavras($('r'), t, A + 0.4, Math.min(0.09, 3.6 / C.nR));
    // tempo 3: quem noticiou
    const e3 = k(t, B, B + 0.6);
    S($('c3'), e3, 0, (1 - e3) * 120);
    $('num').textContent = Math.round(C.veic * k(t, B + 0.3, B + 1.6));
    document.querySelectorAll('.chip').forEach((c, i) => { const q = k(t, B + 0.8 + i * 0.12, B + 1.2 + i * 0.12, 'back'); S(c, Math.min(1, q), 0, 0, 0.6 + 0.4 * q); });
    S($('nota'), k(t, B + 2.2, B + 2.8), 0, (1 - k(t, B + 2.2, B + 2.8)) * 20);
    fim(t, d);
  },
  radar(t, d) {
    const I = 2.8, P = 4.4;
    // abertura
    S($('in1'), k(t, 0.1, 0.5), 0, (1 - k(t, 0.1, 0.5)) * 30);
    S($('in2'), k(t, 0.25, 0.8), (1 - k(t, 0.25, 0.8)) * -140);
    S($('in3'), k(t, 0.6, 1.1), 0, (1 - k(t, 0.6, 1.1)) * 30);
    $('in4').style.transform = 'scaleX(' + k(t, 0.8, 1.3) + ')';
    S($('in5'), k(t, 1, 1.5), 0, (1 - k(t, 1, 1.5)) * 30);
    const saiI = k(t, I - 0.35, I, 'io');
    $('intro').style.clipPath = 'inset(0 0 ' + saiI * 100 + '% 0)';
    S($('segs'), k(t, I - 0.2, I + 0.2));
    S($('logo'), k(t, I - 0.2, I + 0.3));
    // cortina vermelha entre as notícias
    let w = -110;
    for (let i = 1; i < C.n; i++) { const a = I + i * P - 0.3; if (t >= a && t <= a + 0.6) w = -110 + 220 * k(t, a, a + 0.6, 'io'); }
    $('wipe').style.transform = 'translateX(' + w + '%)';
    for (let i = 0; i < C.n; i++) {
      const a = I + i * P, b = a + P;
      const ativo = t >= a - 0.02 && t < b;
      const ult = i === C.n - 1;
      $('f' + i).style.opacity = ativo || (ult && t >= b) ? 1 : 0;
      zoom($('f' + i), t, a, b + 1, 1.03, 1.15);
      const el = $('i' + i);
      el.style.opacity = ativo ? 1 : 0;
      $('cr' + i).style.opacity = ativo ? 1 : 0;
      if (ativo) {
        const top = el.firstElementChild;
        S(top, k(t, a + 0.15, a + 0.6), (1 - k(t, a + 0.15, a + 0.6)) * -60);
        palavras(el.querySelector('h1'), t, a + 0.35, Math.min(0.055, 1.6 / C.nPal[i]));
        S(el.lastElementChild, k(t, a + 1.6, a + 2.1), 0, (1 - k(t, a + 1.6, a + 2.1)) * 20);
      }
      $('s' + i).style.width = 100 * k(t, a, b, 'lin') + '%';
    }
    fim(t, d);
  },
};
window.quadro = (t) => Q[C.tipo](t, C.dur);
`;

// ------------------------------------------------------------ gravação

function musica() {
  const mp3 = join(AQUI, 'musica.mp3');
  if (existsSync(mp3)) return mp3;
  const m4a = join(AQUI, 'trilha.m4a');
  if (!existsSync(m4a)) throw new Error('Falta a trilha (trilha.m4a ou musica.mp3 nesta pasta).');
  return m4a;
}

async function gravar(navegador, html, mp4) {
  const arqHtml = mp4.replace(/\.mp4$/, '.html');
  writeFileSync(arqHtml, html);
  const pag = await navegador.newPage();
  await pag.setViewport({ width: W, height: H, deviceScaleFactor: 1 });
  await pag.goto(pathToFileURL(arqHtml).href, { waitUntil: 'networkidle0', timeout: 60000 });
  await pag.evaluate(async () => {
    await document.fonts.ready;
    await Promise.all([...document.images].map((i) => (i.complete ? 0 : new Promise((ok) => { i.onload = i.onerror = ok; }))));
  });
  const dur = await pag.evaluate(() => C.dur);
  const total = Math.round(dur * FPS_);
  const ff = spawn(ffmpegPath, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-stream_loop', '-1', '-i', musica(), '-t', dur.toFixed(2),
    '-af', `volume=0.85,afade=t=in:d=0.4,afade=t=out:st=${(dur - 1.3).toFixed(2)}:d=1.3`, '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', '-shortest', mp4], { stdio: ['pipe', 'ignore', 'inherit'] });
  const terminou = new Promise((ok, falha) => ff.on('close', (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${c}`)))));
  for (let f = 0; f < total; f++) {
    await pag.evaluate((t) => window.quadro(t), f / FPS);
    const jpg = await pag.screenshot({ type: 'jpeg', quality: 92, optimizeForSpeed: true });
    if (!ff.stdin.write(jpg)) await new Promise((ok) => ff.stdin.once('drain', ok));
  }
  ff.stdin.end();
  await terminou;
  await pag.close();
  rmSync(arqHtml, { force: true });
  return { mp4, dur };
}
const FPS_ = FPS;

// gera os vídeos pedidos. pedidos = [{ tipo, materias: [...], nome }]
export async function gerarVideos(pedidos, ed, pasta) {
  if (!CHROME) throw new Error('Não achei o Chrome nem o Edge.');
  if (!ffmpegPath) throw new Error('Não achei o ffmpeg.');
  mkdirSync(pasta, { recursive: true });
  const feitos = [];
  let i = 0;
  // um Chrome por trabalhador (duas abas no mesmo Chrome travam: a aba de fundo não desenha)
  await Promise.all(Array.from({ length: 2 }, async () => {
    const navegador = await puppeteer.launch({ executablePath: CHROME, headless: true, protocolTimeout: 120000, args: ['--no-sandbox', '--hide-scrollbars', '--allow-file-access-from-files'] });
    try {
      while (i < pedidos.length) {
        const p = pedidos[i++];
        // cartão final: notícia do radar = "amanhã, às 6h"; matéria da revista = já está publicada
        const chamada = ed?.radar ? 'A análise completa sai<br><b>amanhã, às 6h</b>, na edição.' : `Leia completo na<br><b>Edição Nº ${esc(String(ed?.numero || ''))}</b>, link na bio.`;
        const html = (p.tipo === 'plantao' ? htmlPlantao(p.materias[0]) : p.tipo === 'entenda' ? htmlEntenda(p.materias[0]) : htmlRadar(p.materias, ed)).replace('{{CHAMADA}}', chamada);
        const mp4 = join(pasta, `${p.nome}.mp4`);
        const t0 = Date.now();
        const r = await gravar(navegador, html, mp4);
        const legenda = descricao(p.tipo, p.materias, ed);
        writeFileSync(mp4.replace(/\.mp4$/, '-descricao.txt'), legenda);
        feitos.push({ ...p, ...r, legenda });
        console.log(`  ${p.nome}.mp4 (${r.dur.toFixed(1)} s de vídeo, feito em ${((Date.now() - t0) / 1000).toFixed(0)} s)`);
      }
    } finally {
      await navegador.close();
    }
  }));
  return feitos;
}

// ------------------------------------------------------------ escolha das notícias

// notícias boas para vídeo: com foto, em português e sem o mesmo assunto repetido com outro título
const chave = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9$]+/).filter((w) => w.length >= 4 || /\d/.test(w)));
const emIngles = (t) => !/[ãõçáéíóúâêôà]/i.test(t) && /\b(the|what|of|and|we|is|are|on|with|says|claims|after|over)\b/i.test(t);
export function paraVideo(materias) {
  const boas = [];
  for (const m of materias.filter((x) => x.foto_arquivo && existsSync(x.foto_arquivo) && !emIngles(x.titulo))) {
    const a = chave(m.titulo);
    const repetida = boas.some((o) => { const b = chave(o.titulo); const c = [...a].filter((w) => b.has(w)).length; return c >= 3 && c / Math.min(a.size, b.size) >= 0.25; });
    if (!repetida) boas.push(m);
  }
  return boas;
}
// vídeos automáticos de cada rodada: o Radar (5 notícias) e o Plantão das urgentes (até 2)
export function pedidosDaRodada(materias) {
  const boas = paraVideo(materias);
  const pedidos = [];
  if (boas.length >= 3) pedidos.push({ tipo: 'radar', materias: boas.slice(0, 5), nome: 'video-radar' });
  boas.filter((m) => m.urgente === 'sim').slice(0, 2).forEach((m, i) => pedidos.push({ tipo: 'plantao', materias: [m], nome: `video-plantao-${i + 1}` }));
  return pedidos;
}
// vídeos de uma notícia (botão 🎬 do robô): Plantão e, se tiver resumo, Entenda
export function pedidosDaNoticia(m, k = 0) {
  const p = [{ tipo: 'plantao', materias: [m], nome: `video-${k + 1}-plantao` }];
  // o Entenda termina em "quem noticiou": só para notícia do radar (matéria da revista não tem a lista de veículos)
  if ((m.veiculos || []).length && (limparResumo(resumoDe(m)).length >= 60 || m.veiculos.length >= 2)) p.push({ tipo: 'entenda', materias: [m], nome: `video-${k + 1}-entenda` });
  return p;
}

// ------------------------------------------------------------ teste

// fotos do JSON salvo do radar: baixa de novo pelo endereço (fica guardada em ./fotos-video)
export async function garantirFoto(m, pastaFotos = join(AQUI, 'cache-fotos')) {
  if (m.foto_arquivo && existsSync(m.foto_arquivo)) return;
  if (!m.foto_url) return;
  const pasta = pastaFotos;
  mkdirSync(pasta, { recursive: true });
  const arq = join(pasta, 'v-' + createHash('md5').update(m.foto_url).digest('hex').slice(0, 12) + '.jpg');
  if (!existsSync(arq)) {
    const r = await fetch(m.foto_url, { headers: { 'user-agent': 'TheSummitRadar/1.0' }, signal: AbortSignal.timeout(20000) });
    if (!r.ok) return;
    writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
  }
  m.foto_arquivo = arq;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  const so = args.includes('--tipo') ? args[args.indexOf('--tipo') + 1] : null;
  let ed;
  let materias;
  if (args.includes('--novo')) {
    process.env.PASTA_SAIDA = join(AQUI, 'saida', 'radar');
    const { radarInstagram } = await import(pathToFileURL(join(INSTA, 'radar-insta.mjs')).href);
    console.log('Rodando o radar (últimas 12 h)...');
    const r = await radarInstagram({ horas: 12 });
    ed = r.insta.ed;
    materias = r.noticias;
  } else {
    const pastas = [join(AQUI, 'saida', 'radar'), join(INSTA, 'saida')].filter(existsSync);
    const json = pastas.flatMap((p) => readdirSync(p).filter((f) => /^radar-.*\.json$/.test(f)).map((f) => join(p, f))).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
    if (!json) throw new Error('Não achei radar salvo. Rode com --novo.');
    ({ edicao: ed, materias } = JSON.parse(readFileSync(json, 'utf8')));
    for (const m of materias) await garantirFoto(m);
  }
  const comFoto = paraVideo(materias);
  if (comFoto.length < 3) throw new Error('Poucas notícias com foto nesta rodada.');
  // escolhas do teste: plantão = urgentes (ou as primeiras); entenda = as com resumo melhor e mais veículos
  const urg = comFoto.filter((m) => m.urgente === 'sim');
  const plantao = [...urg, ...comFoto.filter((m) => m.urgente !== 'sim')].slice(0, 2);
  const entenda = comFoto.filter((m) => !plantao.includes(m) && limparResumo(resumoDe(m)).length >= 60).sort((a, b) => nVeic(b) - nVeic(a)).slice(0, 2);
  const pedidos = [
    ...plantao.map((m, i) => ({ tipo: 'plantao', materias: [m], nome: `1-plantao-${i + 1}` })),
    ...entenda.map((m, i) => ({ tipo: 'entenda', materias: [m], nome: `2-entenda-${i + 1}` })),
    { tipo: 'radar', materias: comFoto.slice(0, 5), nome: '3-radar' },
  ].filter((p) => !so || p.tipo === so);
  const pasta = join(AQUI, 'saida', 'videos');
  try { rmSync(pasta, { recursive: true, force: true }); } catch {}
  const t0 = Date.now();
  console.log(`Gerando ${pedidos.length} vídeos...`);
  await gerarVideos(pedidos, ed, pasta);
  console.log(`Pronto em ${((Date.now() - t0) / 1000).toFixed(0)} s: ${pasta}`);
}
