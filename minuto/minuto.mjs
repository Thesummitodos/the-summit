// MINUTO THE SUMMIT: jornal de 1 minuto sobre o que mexe no bolso e nos direitos de quem assiste.
// Robô do Telegram próprio (separado da revista e do radar). Uma vez por dia manda:
//   1. a lista das notícias do dia (até 5), com ✅ (te ajuda), ⚠️ (pesa pra você) ou ℹ️ (fica ligado),
//      e o que está bombando no Reddit e nas buscas do Google;
//   2. um card por notícia com a melhor foto que achou (a maior e mais ligada ao assunto), pra quem é,
//      quando, quanto, links e o crédito da foto (🟢 livre ou 🔴 com dono);
//   3. o roteiro de 1 minuto já montado, com contador de palavras e segundos;
//   4. o vídeo pronto (vertical, voz Faber em 1,5x, quadrinhos animados, reloginho, trilha lo-fi): minuto/video.mjs;
//   5. o POST PRONTO (minuto/post.mjs): 3 opções de capa, legenda para colar, 5 hashtags e um texto por card.
//   (O arquivo para o Claude só vai se "arquivoClaude": true no config.json.)
// Sem IA: palavras-chave e regras (minuto/config.json). Notícias: sites de economia, consumo e tecnologia,
// mais buscas no Google Notícias de assuntos que viralizaram e de regras novas.
//
// Uso local:  node minuto/minuto.mjs --seco          (mostra na tela e salva as fotos em minuto/saida, não envia)
//             node minuto/minuto.mjs --seco --video  (também gera o vídeo em minuto/saida)
// Vídeo (5.): voz Piper (pip install piper-tts; PIPER_VOZ = arquivo da voz Faber; PIPER_PYTHON se o python for outro),
//             Chrome (CHROME) e ffmpeg (FFMPEG ou o pacote ffmpeg-static); sem eles, sai sem vídeo.
// Variáveis:  MINUTO_TELEGRAM_TOKEN (para enviar), MINUTO_CHAT_ID (sem ela o robô procura quem mandou /start),
//             REDDIT_CLIENT_ID e REDDIT_CLIENT_SECRET (opcionais: sem elas o Reddit fica de fora)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noticias, esc, cortar, partes, hora, limpar, baixar, campo, montarRegex } from '../coluna/coluna.mjs';
import { melhorFoto } from './fotos.mjs';
import { gerarVideo, ferramentas, temExplicacao } from './video.mjs';
import { montarPost } from './post.mjs';
import { existsSync as existe } from 'node:fs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(AQUI, 'config.json'), 'utf8'));
const ARQ_ESTADO = join(AQUI, 'estado.json'); // notícias já mandadas (cache do GitHub Actions)
const SECO = process.argv.includes('--seco');
const COM_VIDEO = (!SECO || process.argv.includes('--video')) && process.env.MINUTO_VIDEO !== 'false'; // no teste local, só com --video
// pedido pelo menu (a qualquer hora): pode repetir notícia que já foi no automático
const REPETIR = process.env.MINUTO_REPETIR === 'true';
const TOKEN = process.env.MINUTO_TELEGRAM_TOKEN || '';
let CHAT = process.env.MINUTO_CHAT_ID || '';
const FUSO = 'America/Sao_Paulo';
const agora = new Date();
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
const diaBR = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: 'long' }).format(agora);

// ------------------------------------------------------------ regras (de config.json)

const contar = (re, t) => (t.match(new RegExp(re.source, 'giu')) || []).length;
const TEMAS = CONFIG.temas.map((t) => ({ ...t, re: montarRegex(t.palavras) }));
const RE_TEMA = montarRegex(CONFIG.temas.flatMap((t) => t.palavras));
const RE_FORA = montarRegex(CONFIG.fora);
const RE_MUDA = montarRegex(CONFIG.mudanca);
const RE_AJUDA = montarRegex(CONFIG.ajuda);
const RE_PREJ = montarRegex(CONFIG.prejudica);
const RE_MACRO = montarRegex(CONFIG.macro);
const RE_EXTERIOR = montarRegex(CONFIG.exterior);
const RE_BRASIL = /brasil|brasileir|\bbr\b/iu;
const PUBLICOS = Object.entries(CONFIG.publicos).map(([nome, l]) => ({ nome, re: montarRegex(l) }));
const RE_NUM = /R\$\s?\d|\d+(?:,\d+)?\s?%/;
const MESES = 'janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro';
const RE_QUANDO = new RegExp(
  `a partir d[eoa]s? (?:hoje|amanhã|\\d{1,2}º?(?: de (?:${MESES}))?|(?:${MESES})|(?:segunda|terça|quarta|quinta|sexta|sábado|domingo)(?:-feira)?|\\d{4})|até (?:o dia )?\\d{1,2}º?(?: de (?:${MESES}))?|\\b\\d{1,2}º? de (?:${MESES})(?: de \\d{4})?|\\bem (?:${MESES})(?: de \\d{4})?|\\b(?:nesta|na próxima|neste|no próximo) (?:segunda|terça|quarta|quinta|sexta|sábado|domingo)(?:-feira)?|\\bamanhã\\b`,
  'iu',
);
const RE_QUANTO = /R\$\s?\d[\d.,]*(?:\s(?:mil|milhão|milhões|bilhão|bilhões|trilhão|trilhões))?|\b\d+(?:,\d+)?\s?%/u;
const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const BLOQ = new Set(CONFIG.bloqueados.map(semAcento));
const ehPreferido = (v) => CONFIG.preferidos.some((p) => semAcento(v) === semAcento(p));

// sorteio que muda por dia (mesma notícia, mesmo dia = mesma frase)
function sortear(lista, chave) {
  let h = 0;
  for (const c of `${hoje}-${chave}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}
const palavras = (t) => t.replace(/<[^>]+>/g, '').split(/\s+/).filter(Boolean).length;

// ------------------------------------------------------------ o que já foi mandado (não repetir no dia seguinte)

const normal = (s) => semAcento(s).replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4);
function lerEstado() {
  try {
    return JSON.parse(readFileSync(ARQ_ESTADO, 'utf8'));
  } catch {
    return { enviados: [] };
  }
}
function jaMandado(g, enviados) {
  const tk = new Set(g.itens.flatMap((i) => normal(i.titulo)));
  return enviados.some((e) => e.palavras.filter((w) => tk.has(w)).length >= Math.max(3, Math.ceil(e.palavras.length * 0.5)));
}

// ------------------------------------------------------------ escolher e classificar

function analisar(g) {
  const titulos = g.itens.map((i) => i.titulo).join(' . ');
  const texto = `${titulos} . ${g.itens.map((i) => i.resumo).join(' . ')}`;
  // tema: o que mais aparece (título vale o dobro)
  const temas = TEMAS.map((t) => ({ t, n: contar(t.re, titulos) * 2 + contar(t.re, texto) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  if (!temas.length) return null;
  const publicos = PUBLICOS.map((p) => ({ p, n: contar(p.re, titulos) * 2 + contar(p.re, texto) })).filter((x) => x.n).sort((a, b) => b.n - a.n);
  const muda = Math.min(contar(RE_MUDA, titulos) * 2 + contar(RE_MUDA, texto), 4);
  const num = RE_NUM.test(texto);
  const quandoM = titulos.match(RE_QUANDO) || texto.match(RE_QUANDO);
  const quantoM = titulos.match(RE_QUANTO) || texto.match(RE_QUANTO);
  // impacto direto na pessoa (0 a 10): mudança, número, data, público definido
  const impacto = Math.min(10, muda + (num ? 2 : 0) + (quandoM ? 2 : 0) + (publicos.length ? 2 : 0));
  // ✅ ou ⚠️: decide pelo título; se o título não diz, pelo resumo (com folga de 2, para não chutar)
  const [aT, pT] = [contar(RE_AJUDA, titulos), contar(RE_PREJ, titulos)];
  const [aR, pR] = [contar(RE_AJUDA, texto) - aT, contar(RE_PREJ, texto) - pT];
  const [ajuda, prej] = aT !== pT ? [aT, pT] : Math.abs(aR - pR) >= 2 ? [aR, pR] : [0, 0];
  return {
    tema: temas[0].t,
    publicos: publicos.slice(0, 2).map((x) => x.p.nome),
    publicoNoTitulo: publicos.length > 0 && contar(publicos[0].p.re, titulos) > 0, // o vídeo só diz "Afeta ..." quando o título fala do público
    impacto,
    lado: ajuda > prej ? 'ajuda' : prej > ajuda ? 'prejudica' : 'neutro',
    quando: quandoM ? quandoM[0] : '',
    quanto: quantoM ? quantoM[0] : '',
  };
}

function escolher(grupos, enviados) {
  const lista = [];
  for (const g of grupos) {
    g.itens = g.itens.filter((i) => !BLOQ.has(semAcento(i.veiculo || '')) && !/(^|\.)uol\.com\.br\//.test((i.link || '').replace(/^https?:\/\//, '')));
    if (!g.itens.length || /^(opini[ãa]o|coluna|editorial|artigo|an[áa]lise)\b/i.test(g.titulo)) continue;
    if (g.itens.some((i) => RE_FORA.test(i.resumo || ''))) continue;
    const a = analisar(g);
    if (!a || a.impacto < 2) continue; // sem impacto direto na pessoa: fica de fora
    if (!temExplicacao(g)) continue; // só a manchete, sem texto para explicar: fica de fora (padrão: manchete + explicação)
    const tits = g.itens.map((i) => i.titulo).join(' . ');
    // contas do governo (ajuste fiscal, PEC, emendas) só se o título falar de gente afetada
    if (RE_MACRO.test(tits) && !PUBLICOS.some((p) => p.re.test(tits))) continue;
    // outro país: só se falar do Brasil no título
    if (RE_EXTERIOR.test(g.titulo) && !RE_BRASIL.test(tits)) continue;
    if (!REPETIR && jaMandado(g, enviados)) continue;
    g.itens.sort((x, y) => ehPreferido(y.veiculo) - ehPreferido(x.veiculo));
    g.veiculos = [...new Set(g.itens.map((i) => i.veiculo))];
    const viral = g.itens.some((i) => i.viral);
    const fresco = g.ultima > agora.getTime() - 8 * 3600e3;
    Object.assign(g, a, { viral });
    g.peso = a.impacto * 3 + Math.min(g.veiculos.length, 6) * 3 + (viral ? 5 : 0) + g.veiculos.filter(ehPreferido).length * 3 + (fresco ? 2 : 0) + (a.lado !== 'neutro' ? 2 : 0);
    lista.push(g);
  }
  lista.sort((a, b) => b.peso - a.peso || b.ultima - a.ultima);
  // no máximo 'porTema' do mesmo tema, para variar
  const porTema = {};
  // mesmo assunto com outro título (duas de IOF): fica só a primeira. Compara palavras de 4+ letras e siglas (IOF, INSS)
  const chave = (t) => new Set([...normal(t), ...(t.match(/\b[A-Z]{2,5}\b/g) || []).map((x) => x.toLowerCase())]);
  const vistos = [];
  return lista
    .filter((g) => (porTema[g.tema.nome] = (porTema[g.tema.nome] || 0) + 1) <= CONFIG.porTema)
    .filter((g) => {
      const k = chave(g.titulo);
      if (vistos.some((v) => [...k].filter((w) => v.has(w)).length >= 2)) return false;
      vistos.push(k);
      return true;
    })
    .slice(0, CONFIG.quantidade);
}

// ------------------------------------------------------------ o que está bombando (Google e Reddit)

const RE_ASSUNTO = new RegExp(`${RE_TEMA.source}`, 'iu');
async function emAltaGoogle() {
  try {
    const xml = await baixar('https://trends.google.com/trending/rss?geo=BR');
    return (xml.match(/<item>[\s\S]*?<\/item>/gi) || [])
      .map((b) => ({
        termo: limpar(campo(b, 'title')),
        buscas: limpar(campo(b, 'ht:approx_traffic')),
        noticias: (b.match(/<ht:news_item_title>[\s\S]*?<\/ht:news_item_title>/gi) || []).map((n) => limpar(n)),
        link: limpar(campo(b, 'ht:news_item_url')),
      }))
      .filter((i) => RE_ASSUNTO.test(`${i.termo} ${i.noticias.join(' ')}`) && !RE_FORA.test(`${i.termo} ${i.noticias.join(' ')}`))
      .slice(0, 5);
  } catch (e) {
    console.log(`Google em alta indisponível (${e.message})`);
    return [];
  }
}

const UA_REDDIT = 'linux:minuto-the-summit:v1.0';
async function reddit() {
  const id = process.env.REDDIT_CLIENT_ID;
  const segredo = process.env.REDDIT_CLIENT_SECRET;
  if (!id || !segredo) {
    console.log('Reddit de fora: faltam os secrets REDDIT_CLIENT_ID e REDDIT_CLIENT_SECRET.');
    return [];
  }
  try {
    const rt = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: { authorization: 'Basic ' + Buffer.from(`${id}:${segredo}`).toString('base64'), 'user-agent': UA_REDDIT, 'content-type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(20000),
    });
    const tk = (await rt.json()).access_token;
    if (!tk) throw new Error(`login recusado (HTTP ${rt.status})`);
    const posts = [];
    for (const com of CONFIG.reddit.comunidades) {
      try {
        const r = await fetch(`https://oauth.reddit.com/r/${com.nome}/top?t=day&limit=50&raw_json=1`, { headers: { authorization: `Bearer ${tk}`, 'user-agent': UA_REDDIT }, signal: AbortSignal.timeout(20000) });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        for (const { data: d } of (await r.json()).data.children) {
          const t = `${d.title} ${(d.selftext || '').slice(0, 500)}`;
          if (d.stickied || d.over_18 || RE_FORA.test(d.title)) continue;
          if (!com.todasEconomia && !RE_TEMA.test(t)) continue;
          posts.push({ titulo: d.title, comunidade: com.nome, comentarios: d.num_comments, link: `https://www.reddit.com${d.permalink}` });
        }
      } catch (e) {
        console.log(`Reddit r/${com.nome} indisponível (${e.message})`);
      }
    }
    return posts.sort((a, b) => b.comentarios - a.comentarios).slice(0, CONFIG.reddit.mostrar);
  } catch (e) {
    console.log(`Reddit indisponível (${e.message})`);
    return [];
  }
}

// ------------------------------------------------------------ textos

const SELO = { ajuda: '✅ Te ajuda', prejudica: '⚠️ Pesa pra você', neutro: 'ℹ️ Fica ligado' };
const quem = (g) => g.publicos[0] || 'você';
// sem público definido, tira o vocativo ("Se liga, {quem}: " -> "Se liga: ")
const abertura = (g, k) => {
  const f = sortear(CONFIG.aberturas[g.lado], `${k}-${g.titulo}`);
  return g.publicos[0] ? f.replace('{quem}', g.publicos[0]) : f.replace(/,?\s*\{quem\}/, '').replace(/\s+:/, ':');
};
const titulo = (g) => g.titulo.replace(/\s*[|–-]\s*[^|–-]{2,30}$/, '').replace(/[.!?]$/, '');
const resumoDe = (g) => {
  const r = g.itens.map((i) => i.resumo).find((r) => r && r.length > 60 && !r.startsWith(g.titulo.slice(0, 30)));
  if (!r) return '';
  // tira o rodapé automático do WordPress ("The post ... appeared first on ...") e fecha a frase
  const limpo = r.replace(/\s*(The post|O post)\b[\s\S]*$/i, '').replace(/\s*\[(…|\.\.\.)\]\s*$/, '').trim();
  const c = cortar(limpo, 230);
  return /[.!?…]$/.test(c) ? c : c + '.';
};
const linksDe = (g, max = 3) => {
  const vistos = new Map();
  for (const i of g.itens) if (!vistos.has(i.veiculo) || (vistos.get(i.veiculo).includes('news.google.com') && !i.link.includes('news.google.com'))) vistos.set(i.veiculo, i.link);
  return [...vistos].slice(0, max).map(([v, l]) => `<a href="${esc(l)}">${esc(v)}</a>`).join(' · ');
};

function mensagemLista(lista, google, posts) {
  const m = [`⏱️ <b>Minuto The Summit</b>`, `<i>${diaBR}. O que mexe no seu bolso e nos seus direitos hoje.</i>`, ''];
  if (!lista.length) m.push('Hoje não achei notícia com impacto direto. Confira o Reddit e o Google abaixo.');
  lista.forEach((g, k) => m.push(`${k + 1}. ${g.tema.icone} ${SELO[g.lado].split(' ')[0]} <b>${esc(titulo(g))}</b> <i>(impacto ${g.impacto}/10${g.viral ? ' · 🔥 viralizou' : ''})</i>`));
  if (posts.length) {
    m.push('', '💬 <b>Bombando no Reddit</b>');
    for (const p of posts) m.push(`• <a href="${esc(p.link)}">${esc(cortar(p.titulo, 110))}</a> <i>(r/${esc(p.comunidade)} · ${p.comentarios} coment.)</i>`);
  }
  if (google.length) {
    m.push('', '🔎 <b>Em alta no Google</b>');
    for (const i of google) m.push(`• ${i.link ? `<a href="${esc(i.link)}">${esc(i.termo)}</a>` : esc(i.termo)}${i.buscas ? ` (${esc(i.buscas)})` : ''}${i.noticias[0] ? `: ${esc(cortar(i.noticias[0], 90))}` : ''}`);
  }
  m.push('', '<i>✅ te ajuda · ⚠️ pesa pra você · ℹ️ fica ligado. Os cards com foto vêm a seguir.</i>');
  return m.join('\n');
}

function card(g, k, foto) {
  const m = [`${g.tema.icone} <b>${k + 1}. ${esc(titulo(g))}</b>`, ''];
  const r = resumoDe(g);
  m.push(esc(abertura(g, k)) + (r ? esc(r) : ''), '');
  m.push(`<b>${SELO[g.lado]}</b>`);
  const dados = [`👥 Pra quem: ${esc(g.publicos.join(', ') || 'todo mundo')}`];
  if (g.quando) dados.push(`🗓 Quando: ${esc(g.quando)}`);
  if (g.quanto) dados.push(`💸 Quanto: ${esc(g.quanto)}`);
  m.push(...dados, `📰 ${linksDe(g)}`);
  if (foto) {
    const cred = foto.credito ? `${foto.credito} (${foto.veiculo})` : foto.veiculo;
    m.push('', `📸 Imagem: ${esc(cred)} · ${foto.w}x${foto.h}`, foto.livre ? '🟢 Foto livre: pode usar com o crédito' : '🔴 Foto com dono: precisa de licença ou autorização para postar', `<a href="${esc(foto.url)}">Abrir a foto em alta</a>`);
  } else m.push('', '📸 Sem foto boa nos sites (procure no banco de imagens)');
  return m.join('\n');
}

// roteiro de 1 minuto: gancho, a principal com mais explicação, as outras rapidinhas, fecho. Para no limite de tempo.
function roteiro(lista) {
  const limite = CONFIG.palavrasPorMinuto; // 1 minuto
  const gancho = sortear(CONFIG.gancho, 'gancho').replace(/^Cinco/, ['Zero', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco'][Math.min(lista.length, 5)] || 'Cinco');
  const fecho = sortear(CONFIG.fecho, 'fecho');
  const blocos = [];
  let total = palavras(gancho) + palavras(fecho);
  lista.forEach((g, k) => {
    let t;
    if (k === 0) {
      const r = resumoDe(g);
      const extra = [g.quando && `Quando: ${g.quando}.`, g.quanto && !r.includes(g.quanto) && `Valor: ${g.quanto}.`].filter(Boolean).join(' ');
      t = `${abertura(g, k)}${titulo(g)}. ${r ? cortar(r, 150) + ' ' : ''}${extra}`.trim();
    } else t = `${abertura(g, k)}${titulo(g)}.`;
    if (total + palavras(t) > limite && k > 0) return; // não cabe no minuto
    total += palavras(t);
    blocos.push(`<b>${k === 0 ? 'Principal' : `Rápida ${blocos.length}`}</b> (${g.tema.icone})\n${esc(t)}`);
  });
  const seg = Math.round((total / limite) * 60);
  return [`🎬 <b>Roteiro de 1 minuto</b> (~${total} palavras · ~${seg} s${seg > 62 ? ' ⚠️ passou, corte um pouco' : ''})`, '', `<b>Gancho</b>\n${esc(gancho)}`, '', ...blocos.flatMap((b) => [b, '']), `<b>Fecho</b>\n${esc(fecho)}`, '', '<i>Sem vídeo hoje: este é o texto para gravar.</i>'].join('\n');
}

// o que o vídeo fala, frase por frase (para conferir ou regravar com a sua voz)
function roteiroFalado(video) {
  const t = video.falado.join(' ');
  return [`🎬 <b>Roteiro do vídeo</b> (${palavras(t)} palavras · ${Math.round(video.dur)} s)`, '', ...video.falado.map((f) => esc(f)), '', '<i>É exatamente o que a voz fala no vídeo.</i>'].join('\n');
}

function mensagemPost(post) {
  const parte1 = [
    '📲 <b>Post pronto</b>',
    '',
    '<b>Capa</b> (escolha uma)',
    ...post.capas.map((c, i) => `${i + 1}. <code>${esc(c)}</code>`),
    '',
    '<b>Legenda</b> (toque para copiar)',
    `<pre>${esc(post.legenda)}</pre>`,
  ].join('\n');
  const parte2 = ['<b>Texto de cada card</b> (carrossel ou stories)', ...post.cards.map((c) => esc(c))].join('\n');
  // uma mensagem só se couber; senão duas (sem cortar o bloco da legenda no meio)
  return (parte1 + '\n\n' + parte2).length <= 3900 ? [parte1 + '\n\n' + parte2] : [parte1, parte2];
}

function pedidoClaude(lista, google, posts) {
  const t = [CONFIG.instrucoesClaude.join('\n'), '', `Gírias que pode usar (leves): ${CONFIG.girias.join(', ')}.`, '', `=== NOTÍCIAS DE ${hoje} ===`, ''];
  lista.forEach((g, k) => {
    t.push(`NOTÍCIA ${k + 1} · tema: ${g.tema.nome} · ${SELO[g.lado]} · pra quem: ${g.publicos.join(', ') || 'todo mundo'}${g.quando ? ` · quando: ${g.quando}` : ''}${g.quanto ? ` · quanto: ${g.quanto}` : ''}`);
    const vistos = new Set();
    for (const i of g.itens) {
      if (vistos.has(i.veiculo)) continue;
      vistos.add(i.veiculo);
      t.push(`- ${i.veiculo}: ${i.titulo}${i.resumo ? ` | ${cortar(i.resumo, 400)}` : ''} | ${i.link}`);
    }
    t.push('');
  });
  if (posts.length) t.push('BOMBANDO NO REDDIT (o que o público está discutindo, use como gancho se combinar)', ...posts.map((p) => `- r/${p.comunidade} (${p.comentarios} comentários): ${p.titulo}`), '');
  if (google.length) t.push('EM ALTA NO GOOGLE', ...google.map((i) => `- ${i.termo} (${i.buscas || '?'}): ${i.noticias.join(' / ')}`), '');
  return t.join('\n');
}

// ------------------------------------------------------------ Telegram

async function telegram(metodo, corpo) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram ${metodo}: ${j.description}`);
  return j.result;
}
async function enviarArquivo(metodo, campoArq, buf, nome, tipo, extra) {
  const form = new FormData();
  form.append('chat_id', CHAT);
  for (const [k, v] of Object.entries(extra)) form.append(k, v);
  form.append(campoArq, new Blob([buf], { type: tipo }), nome);
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
  const j = await r.json();
  if (!j.ok) throw new Error(j.description);
}
async function descobrirConversa() {
  const ups = await telegram('getUpdates', {});
  const chats = ups.map((u) => (u.message || u.my_chat_member || u.channel_post || {}).chat).filter(Boolean);
  if (!chats.length) return '';
  const c = chats[chats.length - 1];
  console.log(`\n>>> Conversa encontrada: "${c.first_name || c.title || ''}". Salve o secret MINUTO_CHAT_ID com o valor: ${c.id}\n`);
  return String(c.id);
}
const BOTAO_MENU = { keyboard: [[{ text: '📋 Menu' }]], resize_keyboard: true, is_persistent: true }; // botão fixo no rodapé (abre o menu)
const texto = (m) => telegram('sendMessage', { chat_id: CHAT, text: m, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, reply_markup: BOTAO_MENU });

// ------------------------------------------------------------ principal

async function main() {
  const op = { fontes: CONFIG.fontes, pauta: RE_TEMA, fora: RE_FORA, horas: CONFIG.horas, veiculosGoogle: CONFIG.veiculosGoogle, apelidos: CONFIG.apelidos };
  const [notic, google, posts] = await Promise.all([noticias(op), emAltaGoogle(), reddit()]);
  const estado = lerEstado();
  const enviados = (estado.enviados || []).filter((e) => e.t >= agora.getTime() - 48 * 3600e3);
  const lista = escolher(notic.grupos, enviados);
  console.log(`Escolhidas: ${lista.length}. ${lista.map((g) => `[${g.impacto}] ${g.titulo}`).join(' | ')}`);
  const fotos = [];
  for (const g of lista) fotos.push(await melhorFoto(g).catch(() => null));
  lista.forEach((g, k) => (g.foto = fotos[k]));

  // vídeo (se as ferramentas existirem nesta máquina)
  let video = null;
  if (COM_VIDEO && lista.length) {
    const fe = ferramentas();
    if (fe.faltam.length) console.log(`Vídeo de fora: falta ${fe.faltam.join(', ')}.`);
    else {
      try {
        const musica = [join(AQUI, 'musica.mp3'), join(AQUI, 'trilha-minuto.m4a')].find((a) => existe(a));
        const data = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' }).format(agora).replace('/', '.');
        video = await gerarVideo(lista, CONFIG, { pasta: join(AQUI, 'saida'), ...fe, trilha: musica, data });
      } catch (e) {
        console.log(`Aviso: vídeo não saiu (${e.message})`);
      }
    }
  }

  const lista1 = mensagemLista(lista, google, posts);
  const cards = lista.map((g, k) => card(g, k, fotos[k]));
  const rot = video ? roteiroFalado(video) : roteiro(lista);
  const pedido = CONFIG.arquivoClaude ? pedidoClaude(lista, google, posts) : '';
  // o post fala só das notícias que entraram no vídeo (sem vídeo: todas)
  const doPost = video ? video.usadas.map((i) => lista[i]) : lista;
  const dataCurta = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' }).format(agora);
  const post = lista.length ? mensagemPost(montarPost(doPost, CONFIG, { sortear, data: dataCurta, falado: video?.falado })) : [];

  if (SECO) {
    const pasta = join(AQUI, 'saida');
    mkdirSync(pasta, { recursive: true });
    fotos.forEach((f, k) => f && writeFileSync(join(pasta, `foto-${k + 1}.${f.ext}`), f.b));
    console.log(['', lista1, ...cards, rot, ...post].join('\n\n────────────────────\n\n'));
    if (pedido) console.log(`\n────────────────────\nARQUIVO PARA O CLAUDE (${pedido.length} caracteres):\n\n${pedido.slice(0, 2500)}`);
    console.log(`\nFotos salvas em ${pasta}`);
    return;
  }
  if (!TOKEN) {
    // robô ainda não ligado: só avisa, sem marcar a rodada como falha (evita o e-mail de erro do GitHub)
    console.log('::warning::Minuto The Summit ainda não ligado: falta o secret MINUTO_TELEGRAM_TOKEN (ver minuto/LEIA-ME.md). Nada foi enviado.');
    return;
  }
  if (!CHAT) {
    CHAT = await descobrirConversa();
    if (!CHAT) {
      const eu = await telegram('getMe', {}).catch(() => ({}));
      console.log(`::warning::Ninguém falou com o robô @${eu.username || '?'} ainda: abra esse robô no Telegram, toque em Iniciar e rode de novo.`);
      return;
    }
  }
  const primeira = !process.env.MINUTO_CHAT_ID ? `\n\n<i>Primeira vez: salve no GitHub o secret MINUTO_CHAT_ID = ${esc(CHAT)}</i>` : '';
  for (const p of partes(lista1 + primeira)) await texto(p);
  for (let k = 0; k < cards.length; k++) {
    const f = fotos[k];
    const plano = cards[k].replace(/<[^>]+>/g, '');
    try {
      if (f && plano.length <= 1000) await enviarArquivo('sendPhoto', 'photo', f.b, `foto-${k + 1}.${f.ext}`, `image/${f.ext === 'jpg' ? 'jpeg' : f.ext}`, { caption: cards[k], parse_mode: 'HTML' });
      else {
        if (f) await enviarArquivo('sendPhoto', 'photo', f.b, `foto-${k + 1}.${f.ext}`, `image/${f.ext === 'jpg' ? 'jpeg' : f.ext}`, {});
        for (const p of partes(cards[k])) await texto(p);
      }
    } catch (e) {
      console.log(`Aviso: card ${k + 1} sem foto (${e.message})`);
      for (const p of partes(cards[k])) await texto(p);
    }
  }
  for (const p of partes(rot)) await texto(p);
  if (video) {
    try {
      await enviarArquivo('sendVideo', 'video', readFileSync(video.mp4), `minuto-${hoje}.mp4`, 'video/mp4', { caption: `🎬 Minuto pronto: ${video.noticias} notícias em ${Math.round(video.dur)} s. É só baixar e postar: capa, legenda e hashtags vêm logo abaixo.`, supports_streaming: 'true', width: '1080', height: '1920' });
    } catch (e) {
      console.log(`Aviso: não consegui mandar o vídeo (${e.message}).`);
    }
  }
  for (const p of post) await texto(p).catch((e) => console.log(`Aviso: post pronto não foi (${e.message}).`));
  if (pedido) try {
    await enviarArquivo('sendDocument', 'document', Buffer.from(pedido), `minuto-${hoje}.txt`, 'text/plain', { caption: '🧠 Mande este arquivo pro Claude e escreva "faz o minuto". Ele devolve o roteiro no jeito informal, os textos dos cards, capa, legenda e hashtags.' });
  } catch (e) {
    console.log(`Aviso: não consegui mandar o arquivo do Claude (${e.message}).`);
  }
  for (const g of lista) enviados.push({ t: agora.getTime(), palavras: [...new Set(normal(g.titulo))] });
  writeFileSync(ARQ_ESTADO, JSON.stringify({ enviados }));
  console.log(`Enviado: ${lista.length} notícias, ${fotos.filter(Boolean).length} com foto.`);
}

main().catch((e) => {
  console.error('ERRO:', e.message);
  process.exit(1);
});
