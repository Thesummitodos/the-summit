// POSTS DO INSTAGRAM (versão de TESTE): deixa tudo pronto para o Matheus só copiar e postar.
//
// Lê o resumo da edição que o montador grava junto do PDF (mesmo nome, .json) e gera, sem IA:
//  - um CARROSSEL da edição: capa + até 8 notícias + slide final (seguir, salvar, compartilhar);
//  - um POST por matéria (foto + título), com selo 🚨 URGENTE quando a notícia é urgente;
//  - as LEGENDAS prontas (gancho, resumo, por que importa, números, chamada para seguir e
//    compartilhar, hashtags), uma por arquivo .txt.
// As imagens são 1080x1350 (formato retrato do feed), feitas pelo Chrome com as fontes da revista.
// A foto nunca é cortada: aparece inteira sobre uma versão desfocada dela mesma.
//
// Uso: node testes/robo/instagram.mjs ["...Edição Nº 7 (17-11-2026).json"]   (sem argumento: o mais recente)

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync, statSync, rmSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn } from 'node:child_process';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium'].find(existsSync);
const W = 1080;
const H = 1350;
const MAX_CARROSSEL = 8; // notícias no carrossel (capa + 8 + final = 10 slides)
const INSTAGRAM = '@thesummitodos';
const SITE = 'thesummitbrasil.com.br';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

// rótulo do conjunto: edição do dia ou rodada do radar (ed.radar = { turno, quando })
const rotuloEd = (ed) => (ed.radar ? `Radar · ${ed.radar.turno}` : `Edição Nº ${ed.numero}`);
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const semMd = (s = '') => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/[—–]/g, ',');
const par = (s, i) => String(s || '').split('|').map((x) => x.trim())[i] || '';
const slug = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40);
const frase1 = (s = '') => (semMd(s).match(/^.*?[.!?](\s|$)/) || [semMd(s)])[0].trim();

// ------------------------------------------------------------ o que entra

const URGENTE_RE = /\b(morre|morreu|morte de|preso|presa|prisão de|internad|atentado|ataque a|renuncia|renúncia|terremoto|explos|tiroteio|queda do avião|acidente aéreo)/i;
function urgente(m, todas) {
  const algumMarcado = todas.some((x) => x.urgente);
  if (algumMarcado) return /^sim/i.test(m.urgente || '');
  return URGENTE_RE.test(`${m.titulo} ${m.linha_fina || ''}`); // edição antiga, sem o campo: pelo assunto
}
const ehNoticia = (m) => !/editorial|coluna|convidado|briefing/i.test(m.secao || '');
const rotuloSecao = (m) => (/coluna/i.test(m.secao) ? `Coluna · ${m.autor || 'Matheus Senra'}` : /editorial/i.test(m.secao) ? 'Editorial' : /convidado/i.test(m.secao) ? 'Entrevista' : m.etiqueta || m.secao || '');

const HASHTAGS = [
  [/brasil|política|governo|senado|câmara|congresso/i, '#Política #Brasil #Congresso'],
  [/econom|mercado|dólar|bolsa|juros/i, '#Economia #Mercado #Investimentos'],
  [/direito|stf|justiça|supremo/i, '#Direito #STF #Justiça'],
  [/rio de janeiro|\brio\b/i, '#RioDeJaneiro #Rio'],
  [/mundo|internacional|eua|oriente/i, '#Mundo #Internacional'],
  [/religi|vaticano|papa|igreja/i, '#Religião #Igreja #Vaticano'],
  [/tecnolog|nvidia|intelig/i, '#Tecnologia'],
];
function hashtags(m) {
  const texto = `${m.secao} ${m.etiqueta || ''}`;
  const tags = new Set(['#TheSummit', '#Notícias']);
  for (const [re, t] of HASHTAGS) if (re.test(texto)) t.split(' ').forEach((x) => tags.add(x));
  return [...tags].slice(0, 9).join(' ');
}

// chamadas para seguir e compartilhar (variam de post para post)
const SEGUIR = [
  `👉 Siga ${INSTAGRAM} e entenda as notícias do dia sem perder tempo.`,
  `👉 Siga ${INSTAGRAM}: política, economia, religião e direito, explicados todo dia.`,
  `👉 Quer entender, e não só ler a manchete? Siga ${INSTAGRAM}.`,
];
const COMPARTILHAR = [
  '🔁 Mande para quem precisa saber disso.',
  '🔁 Compartilhe com um amigo que acompanha o assunto.',
  '🔁 Salve e compartilhe: informação boa é para circular.',
];

// ------------------------------------------------------------ legendas

function legendaPost(m, k, ed, urg) {
  const linhas = [];
  const gancho = semMd(m.chamada_insta || m.titulo);
  linhas.push(urg ? `🚨 URGENTE | ${gancho}` : gancho);
  linhas.push('');
  if (m.linha_fina) linhas.push(semMd(m.linha_fina).replace(/([^.!?])$/, '$1.'), '');
  const porQue = m.em_uma_linha || frase1(m.primeiro_paragrafo);
  if (porQue && porQue !== m.linha_fina) linhas.push(`📌 Por que importa: ${semMd(porQue)}`, '');
  const nums = (m.numeros || []).slice(0, 3).filter((n) => par(n, 0) && par(n, 1));
  if (nums.length) linhas.push('📊 Em números:', ...nums.map((n) => `• ${par(n, 0)}: ${par(n, 1).replace(/^\p{Lu}(?=\p{Ll})/u, (c) => c.toLowerCase())}`), '');
  if (m.citacao) linhas.push(`💬 “${semMd(par(m.citacao, 0)).replace(/^[“"]|[”"]$/g, '')}”${par(m.citacao, 1) ? ` (${par(m.citacao, 1)})` : ''}`, '');
  if (m.fonte_txt) linhas.push(`📰 ${m.fonte_txt}`);
  linhas.push(ed.radar ? '🗞️ Amanhã, às 6h, a análise completa na edição do The Summit. Link na bio.' : `📰 Leia completo na Edição Nº ${ed.numero} do The Summit. Link na bio.`);
  linhas.push(SEGUIR[k % SEGUIR.length]);
  linhas.push(COMPARTILHAR[k % COMPARTILHAR.length]);
  linhas.push('');
  if (m.foto_legenda && /Imagem:/.test(m.foto_legenda)) linhas.push(`📷 ${m.foto_legenda.slice(m.foto_legenda.indexOf('Imagem:')).replace(/^Imagem:\s*/, 'Foto: ')}`, '');
  linhas.push(hashtags(m));
  return linhas.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

function legendaCarrossel(lista, ed) {
  const n = ['1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
  const linhas = ed.radar
    ? [`📡 Radar The Summit · ${ed.radar.turno}, ${ed.radar.quando}`, '', 'As notícias que importam agora:']
    : [`📰 Edição Nº ${ed.numero} · ${dataLonga(ed.data)}`, '', semMd(ed.capa_manchete || 'O que você precisa saber hoje.'), '', 'Nesta edição:'];
  lista.forEach(({ m, urg }, i) => linhas.push(`${n[i]} ${urg ? '🚨 ' : ''}${semMd(m.titulo)}`));
  linhas.push('', '➡️ Arraste para o lado e entenda cada uma em um minuto.', '📲 Edição completa e gratuita: link na bio.', SEGUIR[0], '🔁 Compartilhe com quem precisa ficar por dentro.', '💾 Salve para ler depois.');
  linhas.push('', '#TheSummit #Notícias #Política #Economia #Brasil #Direito #Religião');
  return linhas.join('\n');
}

function dataLonga(d) {
  const [dd, mm, aa] = (d || '').split('/');
  const dt = new Date(`${aa}-${mm}-${dd}T12:00:00-03:00`);
  return `${DIAS[dt.getDay()]}, ${+dd} de ${MESES[+mm - 1]} de ${aa}`;
}

// ------------------------------------------------------------ imagens

const FONTES = `<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=block" rel="stylesheet">`;
const CSS = `
:root { --creme:#F2EEE7; --preto:#191612; --vermelho:#B3321F; --dourado:#E2A23B; --cinza:#8C8378; }
* { box-sizing: border-box; }
html, body { margin:0; width:${W}px; height:${H}px; overflow:hidden; background:var(--preto); color:var(--creme); font-family:'PT Serif', serif; }
.foto { position:absolute; left:0; right:0; top:0; overflow:hidden; background:#000; }
.foto .fundo { position:absolute; inset:-60px; background-size:cover; background-position:center; filter:blur(38px) brightness(.55); }
.foto img { position:absolute; inset:0; margin:auto; max-width:100%; max-height:100%; display:block; }
.credito { position:absolute; right:22px; bottom:12px; font:400 17px 'PT Sans Narrow', sans-serif; color:rgba(242,238,231,.75); text-shadow:0 1px 3px #000; max-width:80%; text-align:right; }
.selo { position:absolute; left:48px; top:44px; background:var(--vermelho); color:#fff; font:700 34px 'PT Sans Narrow', sans-serif; letter-spacing:3px; padding:12px 26px 12px 22px; border-radius:6px; box-shadow:0 6px 24px rgba(0,0,0,.45); z-index:3; }
.etq { font:700 27px 'PT Sans Narrow', sans-serif; letter-spacing:4px; color:var(--dourado); text-transform:uppercase; }
.rodape { position:absolute; left:64px; right:64px; bottom:46px; display:flex; justify-content:space-between; font:400 23px 'PT Sans Narrow', sans-serif; letter-spacing:3px; color:var(--cinza); text-transform:uppercase; }
.rodape b { color:var(--creme); font-weight:700; }
h1 { margin:0; font-weight:700; letter-spacing:-.5px; }
`;
const pagina = (corpo) => `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">${FONTES}<style>${CSS}</style></head><body>${corpo}</body></html>`;
const fotoHTML = (arq, alt, credito = '') =>
  arq && existsSync(arq)
    ? `<div class="foto" style="height:${alt}px"><div class="fundo" style="background-image:url('${pathToFileURL(arq).href}')"></div><img src="${pathToFileURL(arq).href}">${credito ? `<div class="credito">${esc(credito)}</div>` : ''}</div>`
    : `<div class="foto" style="height:${alt}px;background:linear-gradient(135deg,#2a241e,#191612)"></div>`;
const creditoDe = (m) => (m.foto_legenda && /Imagem:/.test(m.foto_legenda) ? m.foto_legenda.slice(m.foto_legenda.indexOf('Imagem:')) : '');
const tamTitulo = (t, base) => (t.length <= 45 ? base : t.length <= 70 ? base * 0.86 : t.length <= 95 ? base * 0.76 : base * 0.66);

// ---------- modelo novo (pedido do Henrique, 20/11): só a foto, ocupando a imagem toda, com a frase de
// impacto por cima e um subtítulo curto embaixo explicando a notícia. Vale para o post e para o carrossel.
const curto = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 3)).replace(/[,;:]$/, '') + '...');
// frase de impacto: a chamada do Instagram (escrita pelo Claude) ou o título
const fraseImpacto = (m) => semMd(m.chamada_insta || m.titulo);
// subtítulo: explica em poucas palavras (linha fina da edição ou a 1ª frase do resumo do radar)
function subtituloDe(m) {
  const base = semMd(m.subtitulo || m.linha_fina || m.em_uma_linha || '');
  const primeira = (base.match(/^.{30,}?[.;](\s|$)/)?.[0] || base).replace(/;\s*$/, '.').trim();
  return curto(primeira, 170);
}
// ---------- MODELOS DE POST (pedido do Henrique, 20/11): só a foto e a manchete (a explicação fica na
// legenda), e cada post num layout diferente para o feed não ficar repetitivo. O tamanho da letra
// acompanha o tamanho da manchete: curta e forte = enorme; comprida = menor.
const SERIF = "'PT Serif',serif";
const SANS = "'PT Sans Narrow',sans-serif";
const tamPor = (t, grande, pequeno) => Math.round(grande - (grande - pequeno) * Math.min(1, Math.max(0, (t.length - 30) / 90)));
// palavra-chave da manchete (número, valor ou nome próprio mais comprido) para o modelo "palavra marcada"
function palavraChave(t) {
  const num = t.match(/(R\$|US\$)?\s?\d[\d.,]*\s?(%|mil|milhões|bilhões|bi|mi)?/);
  if (num && num[0].trim().length >= 2) return num[0].trim();
  const nomes = (t.match(/(?<!^)\b\p{Lu}[\p{L}]+(?:\s\p{Lu}[\p{L}]+)?/gu) || []).sort((a, b) => b.length - a.length);
  return nomes[0] || t.split(' ').sort((a, b) => b.length - a.length)[0];
}
const marcar = (t, chave) => {
  const i = chave ? t.indexOf(chave) : -1;
  return i < 0 ? esc(t) : `${esc(t.slice(0, i))}<span style="background:var(--vermelho);color:#fff;padding:0 .14em;box-decoration-break:clone;-webkit-box-decoration-break:clone">${esc(chave)}</span>${esc(t.slice(i + chave.length))}`;
};

// peças comuns
const fotoCheia = (img, pos = 'center 28%', estilo = '') =>
  img ? `<img src="${img}" style="position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:${pos};${estilo}">` : '<div style="position:absolute;inset:0;background:linear-gradient(135deg,#2a241e,#191612)"></div>';
const selos = (urg, numero, cor = '#fff') =>
  `${numero ? `<span style="background:var(--vermelho);color:#fff;font:700 42px/1 ${SERIF};padding:12px 20px">${String(numero).padStart(2, '0')}</span>` : ''}${urg ? `<span style="background:var(--vermelho);color:${cor};font:700 30px ${SANS};letter-spacing:3px;padding:12px 22px;border-radius:6px">🚨 URGENTE</span>` : ''}`;
const marca = (cor = 'var(--creme)', sombra = true) => `<span style="font:700 32px/1 ${SERIF};color:${cor};${sombra ? 'text-shadow:0 2px 10px rgba(0,0,0,.6)' : ''}">THE SUMMIT</span>`;
const etq = (m, cor = 'var(--dourado)') => `<div style="font:700 26px ${SANS};letter-spacing:4px;text-transform:uppercase;color:${cor}">${esc(rotuloSecao(m))}</div>`;
const pe = (rodape, cor = 'rgba(242,238,231,.7)') => `<div class="rodape" style="color:${cor}"><span>${rodape}</span><span>${INSTAGRAM}</span></div>`;
const credito = (m, cor = 'rgba(242,238,231,.72)', lado = 'right', topo = 104) =>
  creditoDe(m) ? `<div style="position:absolute;${lado}:56px;top:${topo}px;font:400 16px ${SANS};color:${cor};text-shadow:0 1px 3px rgba(0,0,0,.7);max-width:60%;text-align:${lado}">${esc(creditoDe(m))}</div>` : '';
const sombraTxt = 'text-shadow:0 2px 16px rgba(0,0,0,.55)';

const MODELOS = {
  // 1. manchete grande no pé, foto escurecida embaixo
  classico: (c) => `${fotoCheia(c.img)}
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,13,11,.55) 0%,rgba(15,13,11,0) 20%,rgba(15,13,11,0) 45%,rgba(15,13,11,.92) 100%)"></div>
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:16px">${selos(c.urg, c.numero)}</div>${marca()}</div>
<div style="position:absolute;left:64px;right:64px;bottom:130px">${etq(c.m)}<h1 style="font-size:${tamPor(c.t, 92, 58)}px;line-height:1.06;margin-top:18px;${sombraTxt}">${esc(c.t)}</h1></div>
${pe(c.rodape)}${credito(c.m)}`,

  // 2. manchete no alto, foto livre embaixo
  topo: (c) => `${fotoCheia(c.img, 'center 60%')}
<div style="position:absolute;inset:0;background:linear-gradient(0deg,rgba(15,13,11,.55) 0%,rgba(15,13,11,0) 18%,rgba(15,13,11,0) 45%,rgba(15,13,11,.92) 100%)"></div>
<div style="position:absolute;left:64px;right:64px;top:64px"><div style="display:flex;gap:16px;margin-bottom:26px">${selos(c.urg, c.numero)}</div>${etq(c.m)}<h1 style="font-size:${tamPor(c.t, 88, 56)}px;line-height:1.06;margin-top:16px;${sombraTxt}">${esc(c.t)}</h1></div>
<div style="position:absolute;right:56px;bottom:100px">${marca()}</div>
${pe(c.rodape)}${credito(c.m, undefined, 'left', 1222)}`,

  // 3. foto em cima, faixa preta sólida embaixo com a manchete
  faixa: (c) => `${fotoCheia(c.img, 'center 35%', 'height:62%')}
<div style="position:absolute;left:0;right:0;top:62%;bottom:0;background:var(--preto);border-top:8px solid var(--vermelho)"></div>
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:16px">${selos(c.urg, c.numero)}</div>${marca()}</div>
<div style="position:absolute;left:64px;right:64px;top:calc(62% + 44px)">${etq(c.m)}<h1 style="font-size:${tamPor(c.t, 74, 50)}px;line-height:1.08;margin-top:14px">${esc(c.t)}</h1></div>
${pe(c.rodape)}${credito(c.m, undefined, 'right', 760)}`,

  // 4. caixa-alta estreita, centralizada, sobre a foto toda escurecida
  centro: (c) => `${fotoCheia(c.img, 'center 35%', 'filter:brightness(.55)')}
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:16px">${selos(c.urg, c.numero)}</div>${marca()}</div>
<div style="position:absolute;left:70px;right:70px;top:50%;transform:translateY(-50%);text-align:center">
  <div style="width:110px;height:6px;background:var(--vermelho);margin:0 auto 34px"></div>
  <h1 style="font:700 ${tamPor(c.t, 104, 66)}px/1.02 ${SANS};text-transform:uppercase;letter-spacing:1px;${sombraTxt}">${esc(c.t)}</h1>
  <div style="margin-top:34px">${etq(c.m)}</div>
</div>
${pe(c.rodape)}${credito(c.m)}`,

  // 5. cartão creme com a manchete em preto, encostado embaixo à esquerda
  cartao: (c) => `${fotoCheia(c.img)}
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,13,11,.5) 0%,rgba(15,13,11,0) 22%)"></div>
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:16px">${selos(c.urg, c.numero)}</div>${marca()}</div>
<div style="position:absolute;left:56px;right:150px;bottom:120px;background:var(--creme);color:var(--preto);padding:40px 44px 44px;border-left:12px solid var(--vermelho);box-shadow:0 18px 50px rgba(0,0,0,.35)">${etq(c.m, 'var(--vermelho)')}<h1 style="font-size:${tamPor(c.t, 70, 46)}px;line-height:1.08;margin-top:14px">${esc(c.t)}</h1></div>
<div class="rodape" style="color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.8)"><span>${c.rodape}</span><span>${INSTAGRAM}</span></div>${credito(c.m)}`,

  // 6. manchete no pé com a palavra-chave marcada em vermelho
  marcada: (c) => `${fotoCheia(c.img)}
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,13,11,.5) 0%,rgba(15,13,11,0) 22%,rgba(15,13,11,0) 40%,rgba(15,13,11,.9) 100%)"></div>
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center"><div style="display:flex;gap:16px">${selos(c.urg, c.numero)}</div>${marca()}</div>
<div style="position:absolute;left:64px;right:64px;bottom:130px">${etq(c.m)}<h1 style="font-size:${tamPor(c.t, 90, 58)}px;line-height:1.14;margin-top:18px;${sombraTxt}">${marcar(c.t, palavraChave(c.t))}</h1></div>
${pe(c.rodape)}${credito(c.m)}`,

  // 7. painel escuro à esquerda com a manchete, foto à direita
  lateral: (c) => `${fotoCheia(c.img, 'center 30%', 'left:40%;width:60%')}
<div style="position:absolute;left:0;top:0;bottom:0;width:44%;background:var(--preto);border-right:8px solid var(--vermelho)"></div>
<div style="position:absolute;left:52px;top:56px;width:calc(44% - 90px)">${marca('var(--creme)', false)}<div style="display:flex;flex-wrap:wrap;gap:12px;margin-top:26px">${selos(c.urg, c.numero)}</div></div>
<div style="position:absolute;left:52px;width:calc(44% - 90px);top:50%;transform:translateY(-45%)">${etq(c.m)}<h1 style="font-size:${tamPor(c.t, 60, 40)}px;line-height:1.1;margin-top:18px">${esc(c.t)}</h1></div>
${pe(c.rodape)}${credito(c.m)}`,

  // 8. capa de revista: moldura creme, foto no meio, manchete em preto embaixo
  capa: (c) => `<div style="position:absolute;inset:0;background:var(--creme)"></div>
<div style="position:absolute;left:44px;right:44px;top:110px;height:760px;overflow:hidden">${fotoCheia(c.img)}</div>
<div style="position:absolute;left:44px;right:44px;top:40px;display:flex;justify-content:space-between;align-items:center">${marca('var(--preto)', false)}<div style="display:flex;gap:14px">${selos(c.urg, c.numero)}</div></div>
<div style="position:absolute;left:52px;right:52px;top:900px;color:var(--preto)">${etq(c.m, 'var(--vermelho)')}<h1 style="font-size:${tamPor(c.t, 66, 44)}px;line-height:1.08;margin-top:12px">${esc(c.t)}</h1></div>
${pe(c.rodape.replace('<b>', '<b style="color:var(--preto)">'), 'rgba(25,22,18,.6)')}${credito(c.m, 'rgba(242,238,231,.85)', 'right', 830)}`,
};
// modelos em uso (o Henrique escolhe na prévia; os de fora não entram no sorteio)
const MODELOS_ATIVOS = Object.keys(MODELOS);
// escolhe o modelo do post: sorteio fixo pela manchete, sem repetir o do post anterior
let ultimoModelo = null;
function modeloPara(m, forcado) {
  if (forcado) return forcado;
  let h = 0;
  for (const ch of m.titulo) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  let nome = MODELOS_ATIVOS[h % MODELOS_ATIVOS.length];
  if (nome === ultimoModelo) nome = MODELOS_ATIVOS[(h + 1) % MODELOS_ATIVOS.length];
  ultimoModelo = nome;
  return nome;
}

function slideFoto(m, ed, urg, { numero = 0, rodape = '', modelo = null } = {}) {
  const img = m.foto_arquivo && existsSync(m.foto_arquivo) ? pathToFileURL(m.foto_arquivo).href : null;
  const nome = modeloPara(m, modelo);
  m._modelo = nome;
  return pagina(MODELOS[nome]({ m, t: fraseImpacto(m), img, urg, numero, rodape }));
}
export { MODELOS, slideFoto, pagina, fotografarTodos };

function slidePost(m, ed, urg) {
  return slideFoto(m, ed, urg, { rodape: `<b>THE SUMMIT</b> · ${esc(rotuloEd(ed).toUpperCase())}` });
}

// faixa de números da matéria no pé do slide (preenche o espaço e dá o dado principal)
function numerosHTML(m, max) {
  const nums = (m.numeros || []).map((n) => [par(n, 0), par(n, 1)]).filter(([v, l]) => v && l && v.length <= 12).slice(0, max);
  if (!nums.length) return '';
  return `<div style="position:absolute;left:64px;right:64px;bottom:110px;display:flex;gap:28px;border-top:3px solid var(--vermelho);padding-top:22px">${nums
    .map(([v, l]) => `<div style="flex:1"><div style="font:700 46px/1 'PT Serif',serif">${esc(v)}</div><div style="font:400 21px/1.25 'PT Sans Narrow',sans-serif;letter-spacing:2px;color:var(--cinza);text-transform:uppercase;margin-top:8px">${esc(l)}</div></div>`)
    .join('')}</div>`;
}

function slideCapa(ed, m) {
  return pagina(`
${fotoHTML(m?.foto_arquivo, H)}
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(25,22,18,.82) 0%,rgba(25,22,18,.25) 34%,rgba(25,22,18,.55) 58%,rgba(25,22,18,.97) 82%)"></div>
<div style="position:absolute;left:64px;right:64px;top:64px">
  <div style="font:700 112px/1 'PT Serif',serif;letter-spacing:-1px">THE SUMMIT</div>
  <div class="etq" style="margin-top:22px">${esc(ed.radar ? `Radar · ${ed.radar.turno} · ${ed.radar.quando}` : `Edição Nº ${ed.numero} · ${dataLonga(ed.data)}`)}</div>
</div>
<div style="position:absolute;left:64px;right:64px;bottom:150px">
  <div style="font:italic 400 40px 'PT Serif',serif;color:var(--dourado);margin-bottom:22px">${ed.radar ? 'As notícias que importam agora' : 'O que você precisa saber hoje'}</div>
  <h1 style="font-size:${tamTitulo(semMd(ed.capa_manchete || ''), 70)}px;line-height:1.12">${esc(semMd(ed.capa_manchete || ''))}</h1>
</div>
<div class="rodape"><span>${INSTAGRAM}</span><span><b>ARRASTE →</b></span></div>`);
}

// slide do CARROSSEL (formato aprovado em 20/11): foto inteira, manchete e um subtítulo curto explicando
function slideNoticia(m, n, total, urg) {
  const f = fraseImpacto(m);
  const sub = subtituloDe(m);
  const img = m.foto_arquivo && existsSync(m.foto_arquivo) ? pathToFileURL(m.foto_arquivo).href : null;
  const tam = f.length <= 50 ? 78 : f.length <= 80 ? 68 : f.length <= 110 ? 60 : 52;
  return pagina(`
${fotoCheia(img)}
<div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(15,13,11,.62) 0%,rgba(15,13,11,0) 22%,rgba(15,13,11,0) 38%,rgba(15,13,11,.78) 62%,rgba(15,13,11,.96) 100%)"></div>
<div style="position:absolute;left:56px;right:56px;top:48px;display:flex;justify-content:space-between;align-items:center;gap:20px"><div style="display:flex;align-items:center;gap:18px">${selos(urg, n)}</div>${marca()}</div>
<div style="position:absolute;left:64px;right:64px;bottom:128px">
  ${etq(m)}
  <h1 style="font-size:${tam}px;line-height:1.08;margin-top:16px;${sombraTxt}">${esc(f)}</h1>
  ${sub ? `<div style="width:90px;height:5px;background:var(--vermelho);margin:28px 0 22px"></div><p style="font:400 31px/1.38 ${SERIF};color:rgba(242,238,231,.9);margin:0">${esc(sub)}</p>` : ''}
</div>
${pe(`<b>THE SUMMIT</b> · ${n + 1}/${total}`)}${credito(m)}`);
}

// POST ÚNICO: as 8 versões (uma por modelo) da mesma notícia, para o Matheus escolher a que vai postar.
// Gera sob demanda (quando ele toca no botão) e devolve os caminhos das imagens.
export async function gerarVariantes(m, ed, pastaDada) {
  const pasta = resolve(pastaDada); // caminho completo: o Chrome não entende caminho relativo
  mkdirSync(pasta, { recursive: true });
  const urg = /^sim/i.test(m.urgente || '') || (!m.urgente && URGENTE_RE.test(`${m.titulo} ${m.linha_fina || ''}`));
  const rodape = `<b>THE SUMMIT</b> · ${esc(rotuloEd(ed).toUpperCase())}`;
  const tarefas = Object.keys(MODELOS).map((nome, k) => ({ html: slideFoto({ ...m }, ed, urg, { modelo: nome, rodape }), png: join(pasta, `versao-${k + 1}-${nome}.png`) }));
  await fotografarTodos(tarefas);
  return tarefas.map((t) => t.png);
}

function slideFinal(ed) {
  const item = (emoji, txt) => `<div style="display:flex;gap:28px;align-items:center;font:400 44px/1.25 'PT Serif',serif;margin:0 0 40px"><span style="font-size:58px">${emoji}</span><span>${txt}</span></div>`;
  return pagina(`
<div style="position:absolute;inset:0;background:var(--creme);color:var(--preto)">
  <div style="position:absolute;left:80px;right:80px;top:110px">
    <div class="etq" style="color:var(--vermelho)">${esc(rotuloEd(ed))}</div>
    <h1 style="font-size:96px;line-height:1.02;margin:20px 0 70px">Gostou? Então faz assim:</h1>
    ${item('👉', `Siga <b>${INSTAGRAM}</b>`)}
    ${item('📲', 'Edição completa e gratuita no <b>link da bio</b>')}
    ${item('🔁', 'Mande para quem precisa saber')}
    ${item('💾', 'Salve para ler com calma')}
  </div>
  <div style="position:absolute;left:0;right:0;bottom:0;height:250px;background:var(--preto);color:var(--creme);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">
    <div style="font:700 64px/1 'PT Serif',serif">THE SUMMIT</div>
    <div style="font:italic 400 28px 'PT Serif',serif;color:var(--dourado)">Política, economia, religião e direito, temas juntos e misturados.</div>
    <div style="font:400 22px 'PT Sans Narrow',sans-serif;letter-spacing:4px;color:var(--cinza)">${SITE.toUpperCase()}</div>
  </div>
</div>`);
}

// tira a "foto" de cada HTML com o Chrome (4 de cada vez)
function fotografar(html, png) {
  return new Promise((ok, falha) => {
    const arqHtml = png.replace(/\.png$/, '.html');
    writeFileSync(arqHtml, html);
    const p = spawn(CHROME, ['--headless=new', '--disable-gpu', '--hide-scrollbars', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--force-device-scale-factor=1', `--window-size=${W},${H}`, '--virtual-time-budget=15000', `--screenshot=${png}`, pathToFileURL(arqHtml).href], { stdio: 'ignore' });
    p.on('close', () => {
      rmSync(arqHtml, { force: true });
      existsSync(png) ? ok(png) : falha(new Error(`o Chrome não gerou ${png}`));
    });
  });
}
async function fotografarTodos(tarefas) {
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => {
    while (i < tarefas.length) {
      const t = tarefas[i++];
      await fotografar(t.html, t.png);
    }
  }));
}

// ------------------------------------------------------------ principal

// devolve { pasta, carrossel: { imagens, legenda }, posts: [{ imagem, legenda, titulo, urgente }] }
export async function gerarInstagram(arqJson) {
  if (!CHROME) throw new Error('Não achei o Chrome nem o Edge.');
  const dados = JSON.parse(readFileSync(arqJson, 'utf8'));
  const ed = dados.edicao;
  const todas = dados.materias;
  const pasta = join(dirname(arqJson), ed.radar ? `instagram-radar-${ed.radar.id}` : `instagram-edicao-${ed.numero}`);
  // limpa a pasta (se estiver aberta no Explorer, apaga só os arquivos de dentro)
  try { rmSync(pasta, { recursive: true, force: true }); } catch { for (const f of readdirSync(pasta)) rmSync(join(pasta, f), { force: true }); }
  mkdirSync(pasta, { recursive: true });

  const marcadas = todas.map((m) => ({ m, urg: urgente(m, todas) }));
  // carrossel: só notícias (urgentes primeiro), até 8
  const noCarrossel = marcadas.filter((x) => ehNoticia(x.m)).sort((a, b) => b.urg - a.urg).slice(0, MAX_CARROSSEL);
  // posts: todas menos o briefing (que repete o assunto principal); urgentes primeiro
  const comPost = marcadas.filter((x) => !/briefing/i.test(x.m.secao || '')).sort((a, b) => b.urg - a.urg);

  // foto da capa: a da matéria da manchete (descrição da capa_foto ou mais palavras em comum com a manchete)
  const palavras = (s) => new Set(semMd(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9$,]+/).filter((w) => w.length >= 4 || /\d/.test(w)));
  const pm = palavras(`${ed.capa_manchete || ''} ${ed.capa_destaque || ''}`);
  const comuns = (m) => [...palavras(`${m.titulo} ${m.linha_fina || ''}`)].filter((w) => pm.has(w)).length;
  const comFoto = todas.filter((m) => m.foto_arquivo);
  const manchete =
    comFoto.find((m) => ed.capa_foto && par(m.foto, 0) && ed.capa_foto.startsWith(par(m.foto, 0))) ||
    [...comFoto].sort((a, b) => comuns(b) - comuns(a) || ehNoticia(b) - ehNoticia(a))[0];
  const total = noCarrossel.length + 2;
  const tarefas = [];
  const imgsCarrossel = [];
  const addC = (html) => {
    const png = join(pasta, `carrossel-${String(imgsCarrossel.length + 1).padStart(2, '0')}.png`);
    imgsCarrossel.push(png);
    tarefas.push({ html, png });
  };
  addC(slideCapa(ed, manchete));
  noCarrossel.forEach(({ m, urg }, i) => addC(slideNoticia(m, i + 1, total, urg)));
  addC(slideFinal(ed));
  const legC = legendaCarrossel(noCarrossel, ed);
  writeFileSync(join(pasta, 'carrossel-legenda.txt'), legC);

  const posts = comPost.map(({ m, urg }, k) => {
    const base = join(pasta, `post-${String(k + 1).padStart(2, '0')}-${slug(m.titulo)}`);
    tarefas.push({ html: slidePost(m, ed, urg), png: `${base}.png` });
    const legenda = legendaPost(m, k, ed, urg);
    writeFileSync(`${base}-legenda.txt`, legenda);
    return { imagem: `${base}.png`, legenda, titulo: semMd(m.titulo), urgente: urg, materia: m };
  });

  await fotografarTodos(tarefas);
  return { pasta, ed, carrossel: { imagens: imgsCarrossel, legenda: legC }, posts };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  let arq = process.argv.slice(2).find((a) => a.endsWith('.json'));
  if (!arq) {
    const pastas = [join(AQUI, '..', 'montador', 'saida')];
    arq = pastas
      .flatMap((p) => (existsSync(p) ? readdirSync(p).filter((f) => /^The Summit .*\.json$/.test(f)).map((f) => join(p, f)) : []))
      .sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
  }
  if (!arq) throw new Error('Não achei o resumo da edição (.json). Monte a revista antes.');
  const t0 = Date.now();
  const r = await gerarInstagram(resolve(arq));
  console.log(`Instagram pronto em ${((Date.now() - t0) / 1000).toFixed(0)} s: ${r.pasta}`);
  console.log(`  carrossel: ${r.carrossel.imagens.length} slides`);
  r.posts.forEach((p) => console.log(`  post: ${p.urgente ? '🚨 ' : ''}${p.titulo.slice(0, 70)}`));
}
