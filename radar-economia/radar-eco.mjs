// Radar de economia para vídeos (robô do Telegram só do Henrique, separado da The Summit e da coluna).
// Algumas vezes por dia manda as notícias de economia mais quentes e comentadas, para virar vídeo:
//   1. mensagem com dólar e Ibovespa, os assuntos mais repercutidos (quantos veículos deram, resumo,
//      links e uma ideia de abertura para o vídeo), o mais comentado no Reddit e o que está em alta no Google;
//   2. a pauta do vídeo do assunto nº 1 (como cada veículo deu a notícia);
//   3. um arquivo para o Claude escrever o roteiro do vídeo (sem custo extra: usa a sua assinatura).
// Não usa IA. Lê os mesmos sites do robô da coluna (coluna/fontes.json). Roda no GitHub Actions
// (.github/workflows/radar-economia.yml).
//
// Uso local:  node radar-economia/radar-eco.mjs --seco     (mostra na tela, não envia)
// Variáveis:  RADAR_ECO_TELEGRAM_TOKEN (obrigatória para enviar), RADAR_ECO_CHAT_ID (opcional: sem ela o
//             robô procura a última conversa em que alguém mandou /start para ele),
//             REDDIT_CLIENT_ID e REDDIT_CLIENT_SECRET (opcionais: sem elas o Reddit fica de fora)

import { readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { noticias, mercado, linkVeiculos, esc, cortar, partes, hora, RE_PAUTA, limpar, baixar, campo } from '../coluna/coluna.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(AQUI, 'config.json'), 'utf8'));
const ARQ_ESTADO = join(AQUI, 'estado.json'); // assuntos já mandados (guardado no cache do GitHub Actions)
const SECO = process.argv.includes('--seco');
const TOKEN = process.env.RADAR_ECO_TELEGRAM_TOKEN || '';
let CHAT = process.env.RADAR_ECO_CHAT_ID || '';
const FUSO = 'America/Sao_Paulo';
const agora = new Date();
const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
const diaBR = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long', day: '2-digit', month: '2-digit' }).format(agora);

// ------------------------------------------------------------ o que já foi mandado (para marcar 🆕)

const normal = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4);
function lerEstado() {
  try {
    return JSON.parse(readFileSync(ARQ_ESTADO, 'utf8'));
  } catch {
    return { enviados: [] };
  }
}
// mesmo assunto = metade ou mais das palavras do título em comum com algum título já mandado
function jaMandado(g, enviados) {
  const tk = new Set(g.itens.flatMap((i) => normal(i.titulo)));
  return enviados.some((e) => {
    const comuns = e.palavras.filter((w) => tk.has(w)).length;
    return comuns >= Math.max(3, Math.ceil(e.palavras.length * 0.5));
  });
}

// ------------------------------------------------------------ escolher os assuntos

// palavras soltas sem acento, para comparar (lista de config.json -> regex de palavra inteira; * = começo)
const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const regexDe = (lista) =>
  new RegExp(`(^|[^a-z0-9])(${lista.map((w) => semAcento(w).replace(/[.+?^${}()|[\]\\]/g, '\\$&').replace(/\*$/, '[a-z0-9]*')).join('|')})(?![a-z0-9])`);
const RE_BOLSO = regexDe(CONFIG.palavrasBolso);
const RE_SECAO_ECO = /\/(economia|mercados?|financas|minhas-financas|negocios|investimentos|money|agronegocio|carreira|impostos?|imposto-de-renda)\//i;
const textoDe = (g) => g.itens.map((i) => `${i.titulo} ${i.resumo}`).join(' ');
// é economia? palavra de economia no texto ou link da seção de economia/mercado do site
const ehEconomia = (g) => RE_PAUTA.test(textoDe(g)) || g.itens.some((i) => RE_SECAO_ECO.test(i.link));
const palavrasDe = (g) => new Set(normal(textoDe(g)).map((w) => w.slice(0, 6)));

const ehPreferido = (v) => CONFIG.preferidos.some((p) => semAcento(v) === semAcento(p));
const RE_BLOQUEADO = new RegExp(`^(${CONFIG.bloqueados.map((b) => semAcento(b).replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('|')})$`);

function escolher(grupos) {
  // veículo bloqueado (ex.: UOL) some de vez, até quando vem pelo Google Notícias
  for (const g of grupos) g.itens = g.itens.filter((i) => !RE_BLOQUEADO.test(semAcento(i.veiculo || '')) && !/(^|\.)uol\.com\.br\//.test((i.link || '').replace(/^https?:\/\//, '')));
  grupos = grupos.filter((g) => g.itens.length);
  // coluna de opinião não é notícia quente: fica de fora
  const lista = grupos.filter((g) => ehEconomia(g) && !/^(opini[ãa]o|coluna|editorial|artigo)\b/i.test(g.titulo)).slice(0, 40);
  // 2ª passada: junta assuntos que os veículos deram com títulos diferentes (ex.: "ajuste fiscal" x "PEC")
  for (let a = 0; a < lista.length; a++)
    for (let b = lista.length - 1; b > a; b--) {
      const pa = palavrasDe(lista[a]);
      const pb = palavrasDe(lista[b]);
      const comuns = [...pa].filter((w) => pb.has(w)).length;
      if (comuns >= 6 && comuns / new Set([...pa, ...pb]).size >= 0.15) {
        console.log(`Juntei: "${lista[a].titulo}" + "${lista[b].titulo}"`);
        lista[a].itens.push(...lista[b].itens);
        lista.splice(b, 1);
      }
    }
  for (const g of lista) {
    // seus veículos preferidos primeiro (link e pauta)
    g.itens.sort((a, b) => ehPreferido(b.veiculo) - ehPreferido(a.veiculo));
    g.veiculos = [...new Set(g.itens.map((i) => i.veiculo))];
    g.preferidos = g.veiculos.filter(ehPreferido).length;
    g.ultima = Math.max(...g.itens.map((i) => i.t));
    g.bolso = RE_BOLSO.test(semAcento(g.itens.map((i) => i.titulo).join(' ')));
    // peso: quantos veículos deram (o principal), quantos textos, mexe no bolso (bom para vídeo), frescor
    g.peso = g.veiculos.length * 10 + g.itens.length * 2 + (g.bolso ? 6 : 0) + g.preferidos * 8 + (g.ultima > agora.getTime() - 6 * 3600e3 ? 3 : 0);
  }
  return lista.sort((a, b) => b.peso - a.peso || b.ultima - a.ultima).slice(0, CONFIG.quantidade);
}

// ------------------------------------------------------------ em alta no Google (buscas do Brasil)

async function emAltaGoogle() {
  try {
    const xml = await baixar('https://trends.google.com/trending/rss?geo=BR');
    const itens = (xml.match(/<item>[\s\S]*?<\/item>/gi) || []).map((b) => ({
      termo: limpar(campo(b, 'title')),
      buscas: limpar(campo(b, 'ht:approx_traffic')),
      noticias: (b.match(/<ht:news_item_title>[\s\S]*?<\/ht:news_item_title>/gi) || []).map((n) => limpar(n)),
      link: limpar(campo(b, 'ht:news_item_url')),
    }));
    // só o que for de economia/bolso (pelo termo ou pelas manchetes ligadas a ele)
    const re = regexDe([...CONFIG.palavrasBolso, ...CONFIG.palavrasGoogle]);
    return itens.filter((i) => re.test(semAcento(`${i.termo} ${i.noticias.join(' ')}`))).slice(0, 5);
  } catch (e) {
    console.log(`Google em alta indisponível (${e.message})`);
    return [];
  }
}

// ------------------------------------------------------------ mais comentado no Reddit (comunidades brasileiras)
// O Reddit não deixa ler sem login: precisa de um app "script" (de graça) em reddit.com/prefs/apps.

const UA_REDDIT = 'linux:radar-economia:v1.0';
async function maisComentadoReddit() {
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
    const ehEco = (t) => RE_PAUTA.test(t.toLowerCase()) || RE_BOLSO.test(semAcento(t));
    const posts = [];
    for (const com of CONFIG.reddit.comunidades) {
      try {
        const r = await fetch(`https://oauth.reddit.com/r/${com.nome}/top?t=day&limit=50&raw_json=1`, {
          headers: { authorization: `Bearer ${tk}`, 'user-agent': UA_REDDIT },
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        for (const { data: d } of (await r.json()).data.children) {
          if (d.stickied || d.over_18) continue;
          const texto = `${d.title} ${(d.selftext || '').slice(0, 500)}`;
          if (!com.todasEconomia && !ehEco(texto)) continue;
          posts.push({ titulo: d.title, comunidade: com.nome, comentarios: d.num_comments, votos: d.score, link: `https://www.reddit.com${d.permalink}` });
        }
      } catch (e) {
        console.log(`Reddit r/${com.nome} indisponível (${e.message})`);
      }
    }
    console.log(`Reddit: ${posts.length} posts de economia.`);
    return posts.sort((a, b) => b.comentarios - a.comentarios).slice(0, CONFIG.reddit.mostrar);
  } catch (e) {
    console.log(`Reddit indisponível (${e.message})`);
    return [];
  }
}

// ------------------------------------------------------------ mensagens

const foguinhos = (n) => (n >= 6 ? '🔥🔥🔥' : n >= 4 ? '🔥🔥' : n >= 2 ? '🔥' : '•');
function sortear(lista, chave) {
  let h = 0;
  for (const c of `${hoje}-${chave}`) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}
const abertura = (g, k) => sortear(CONFIG.aberturas, `${k}-${g.titulo}`).replace('{titulo}', g.titulo.replace(/[.!?]$/, ''));
const resumoDe = (g) => {
  const r = g.itens.map((i) => i.resumo).find((r) => r && r.length > 60 && !r.startsWith(g.titulo.slice(0, 30)));
  return r ? cortar(r, 260) : '';
};

function mensagemPrincipal(grupos, novos, merc, google, reddit) {
  const m = [`🔥 <b>Radar de Economia · ${hora(agora.getTime())}</b>`, `<i>${diaBR}. As notícias de economia mais quentes para os seus vídeos.</i>`, ''];
  const cot = merc.linhas.filter((l) => /Dólar|Ibovespa|Petróleo/.test(l));
  if (cot.length) m.push(...cot, '');
  if (!grupos.length) m.push('Nenhuma notícia de economia nas últimas horas.');
  grupos.forEach((g, k) => {
    const novo = novos.has(g) ? '🆕 ' : '';
    m.push(`<b>${k + 1}. ${foguinhos(g.veiculos.length)} ${novo}${esc(g.titulo)}</b>`);
    m.push(`<i>${g.veiculos.length} ${g.veiculos.length === 1 ? 'veículo' : 'veículos'}${g.bolso ? ' · 💰 mexe no bolso' : ''} · última às ${hora(g.ultima)}</i>`);
    const r = resumoDe(g);
    if (r) m.push(esc(r));
    m.push(`🎬 <i>${esc(abertura(g, k))}</i>`);
    m.push(linkVeiculos(g, 5), '');
  });
  if (reddit.length) {
    m.push('💬 <b>Mais comentado no Reddit (economia)</b>');
    for (const p of reddit) m.push(`• <a href="${esc(p.link)}">${esc(cortar(p.titulo, 120))}</a> <i>(r/${esc(p.comunidade)} · ${p.comentarios} comentários)</i>`);
    m.push('');
  }
  if (google.length) {
    m.push('🔎 <b>Em alta nas buscas do Google agora</b>');
    for (const i of google)
      m.push(`• ${i.link ? `<a href="${esc(i.link)}">${esc(i.termo)}</a>` : esc(i.termo)}${i.buscas ? ` (${esc(i.buscas)} buscas)` : ''}${i.noticias[0] ? `: ${esc(cortar(i.noticias[0], 110))}` : ''}`);
    m.push('');
  }
  m.push('<i>🔥 = quantos veículos deram o assunto · 🆕 = não estava na rodada anterior</i>');
  return m.join('\n');
}

// pauta do vídeo do assunto nº 1: como cada veículo deu, para montar o roteiro
function mensagemPauta(g) {
  const m = [`🎬 <b>Pauta do vídeo: ${esc(g.titulo)}</b>`, ''];
  const porVeiculo = new Map();
  for (const i of g.itens) if (!porVeiculo.has(i.veiculo)) porVeiculo.set(i.veiculo, i);
  for (const [v, i] of porVeiculo) {
    m.push(`<b>${esc(v)}</b>: <a href="${esc(i.link)}">${esc(i.titulo)}</a>`);
    if (i.resumo && !i.resumo.startsWith(i.titulo.slice(0, 30))) m.push(`<i>${esc(cortar(i.resumo, 220))}</i>`);
    m.push('');
  }
  m.push(`💡 <b>Estrutura sugerida (até 60 s)</b>`, ...CONFIG.estrutura.map((p, k) => `${k + 1}. ${esc(p)}`));
  return m.join('\n');
}

// arquivo para o Claude: as instruções vão dentro do próprio arquivo (não precisa criar projeto)
function pedidoClaude(grupos, merc, google, reddit) {
  const t = [CONFIG.instrucoesClaude.join('\n'), '', `=== DADOS DE ${hoje} às ${hora(agora.getTime())} ===`, ''];
  if (merc.linhas.length) t.push('MERCADO', ...merc.linhas.map((l) => '- ' + l.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&')), '');
  grupos.slice(0, 6).forEach((g, k) => {
    t.push(`ASSUNTO ${k + 1} (${g.veiculos.length} veículos: ${g.veiculos.join(', ')})`, `Título: ${g.titulo}`);
    const vistos = new Set();
    for (const i of g.itens) {
      if (vistos.has(i.veiculo)) continue;
      vistos.add(i.veiculo);
      t.push(`- ${i.veiculo}: ${i.titulo}${i.resumo ? ` | ${cortar(i.resumo, 400)}` : ''} | ${i.link}`);
    }
    t.push('');
  });
  if (reddit.length) t.push('MAIS COMENTADO NO REDDIT (o que o público está discutindo)', ...reddit.map((p) => `- r/${p.comunidade} (${p.comentarios} comentários, ${p.votos} votos): ${p.titulo} | ${p.link}`), '');
  if (google.length) t.push('EM ALTA NO GOOGLE', ...google.map((i) => `- ${i.termo} (${i.buscas || '?'} buscas): ${i.noticias.join(' / ')}`), '');
  return t.join('\n');
}

// ------------------------------------------------------------ Telegram

async function telegram(metodo, corpo) {
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo),
    signal: AbortSignal.timeout(30000),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram ${metodo}: ${j.description}`);
  return j.result;
}
async function descobrirConversa() {
  const ups = await telegram('getUpdates', { limit: 100 });
  const chats = ups.map((u) => (u.message || u.my_chat_member || {}).chat).filter(Boolean);
  if (!chats.length) throw new Error('Não achei conversa com o robô. Abra o robô no Telegram, toque em Iniciar (ou mande /start) e rode de novo.');
  const c = chats[chats.length - 1];
  console.log(`\n>>> Conversa encontrada: "${c.first_name || c.title || ''}". Salve o secret RADAR_ECO_CHAT_ID com o valor: ${c.id}\n`);
  return String(c.id);
}

// ------------------------------------------------------------ principal

async function main() {
  const [notic, merc, google, reddit] = await Promise.all([noticias(), mercado(), emAltaGoogle(), maisComentadoReddit()]);
  const estado = lerEstado();
  const corte = agora.getTime() - 36 * 3600e3;
  const enviados = (estado.enviados || []).filter((e) => e.t >= corte);
  const grupos = escolher(notic.grupos);
  const novos = new Set(grupos.filter((g) => !jaMandado(g, enviados)));

  const msgs = [mensagemPrincipal(grupos, novos, merc, google, reddit)];
  if (grupos[0]) msgs.push(mensagemPauta(grupos[0]));
  const pedido = pedidoClaude(grupos, merc, google, reddit);

  if (SECO) {
    console.log('\n' + msgs.join('\n\n────────────────────\n\n'));
    console.log(`\n────────────────────\nARQUIVO PARA O CLAUDE (${pedido.length} caracteres):\n\n${pedido.slice(0, 3000)}`);
    return;
  }
  if (!TOKEN) {
    // robô ainda não ligado: só avisa, sem marcar a rodada como falha (evita o e-mail de erro do GitHub)
    console.log('::warning::Robô do radar de economia ainda não ligado: falta o secret RADAR_ECO_TELEGRAM_TOKEN (ver radar-economia/LEIA-ME.md). Nada foi enviado.');
    return;
  }
  if (!CHAT) {
    CHAT = await descobrirConversa();
    msgs[0] += `\n\n<i>Primeira vez: salve no GitHub o secret RADAR_ECO_CHAT_ID = ${esc(CHAT)}</i>`;
  }
  for (const m of msgs)
    for (const p of partes(m)) await telegram('sendMessage', { chat_id: CHAT, text: p, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  const form = new FormData();
  form.append('chat_id', CHAT);
  form.append('caption', '🧠 Roteiro: mande este arquivo para o Claude e peça "roteiro do vídeo". Ele escreve o roteiro do assunto nº 1 (ou diga qual número quer).');
  form.append('document', new Blob([pedido], { type: 'text/plain' }), `roteiro-economia-${hoje}-${hora(agora.getTime())}.txt`);
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (!j.ok) console.log(`Aviso: não consegui mandar o arquivo do Claude (${j.description}).`);

  // lembra o que foi mandado (só os títulos, para marcar 🆕 na próxima rodada)
  for (const g of grupos) enviados.push({ t: agora.getTime(), palavras: [...new Set(normal(g.titulo))] });
  writeFileSync(ARQ_ESTADO, JSON.stringify({ enviados }));
  console.log(`Enviado: ${msgs.length} mensagens${j.ok ? ' + arquivo do Claude' : ''}, ${novos.size} assuntos novos.`);
}

main().catch((e) => {
  console.error('ERRO:', e.message);
  process.exit(1);
});
