// Radar de notícias do The Summit.
// Lê os feeds RSS das fontes, separa o que é novo, junta a mesma notícia
// publicada por veículos diferentes e manda as 5 mais relevantes no Telegram.
// Não usa IA. Roda sozinho no GitHub Actions (.github/workflows/radar.yml).
//
// Uso local:  node radar/radar.mjs --seco      (mostra a mensagem na tela, não envia nem salva)
// Variáveis:  TELEGRAM_TOKEN (obrigatória para enviar), TELEGRAM_CHAT_ID (opcional)

import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(AQUI, 'fontes.json'), 'utf8'));
const ARQ_ESTADO = join(AQUI, 'estado.json');
const SECO = process.argv.includes('--seco');

// Roda 3 vezes ao dia (manhã, tarde e noite): cada rodada cobre tudo desde a anterior.
const MAX_ITENS = 10;
const JANELA_PRIMEIRA_VEZ_MIN = 6 * 60; // na primeira rodada, só o que saiu nas últimas 6 horas
const IDADE_MAX_H = 14; // nunca trata como novo algo publicado há mais de 14 horas (noite → manhã)
const FOLGA_MIN = 30; // pega também o que saiu um pouco antes da rodada anterior (feeds atrasam)
const HISTORICO_H = 36; // quanto tempo lembra do que já viu
const PESO = { primaria: 3, nacional: 2, internacional: 2, servico: 3, regional: 3 };
const FUSO = 'America/Sao_Paulo';

// ---------- utilidades ----------

const ENTIDADES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', ccedil: 'ç', uuml: 'ü', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', ordm: 'º', ordf: 'ª' };
function limpar(txt = '') {
  return txt
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENTIDADES[n.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, ' ') // tags que vieram escapadas
    .replace(/\s+/g, ' ')
    .trim();
}

function campo(bloco, ...nomes) {
  for (const n of nomes) {
    const m = bloco.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m) return m[1];
  }
  return '';
}

function link(bloco) {
  const txt = limpar(campo(bloco, 'link'));
  if (txt) return txt;
  const m = bloco.match(/<link[^>]*href="([^"]+)"/i);
  return m ? m[1] : '';
}

function lerFeed(xml, fonte) {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocos.map((b) => {
    let titulo = limpar(campo(b, 'title'));
    let nome = fonte.nome;
    if (fonte.url.includes('news.google.com')) {
      // Google Notícias põe " - Veículo" no fim do título
      titulo = titulo.replace(/\s+-\s+[^-]+$/, '');
    }
    const data = Date.parse(limpar(campo(b, 'pubDate', 'published', 'updated', 'dc:date')));
    return {
      titulo,
      resumo: limpar(campo(b, 'description', 'summary', 'content')).replace(/\s*Leia mais.*$/i, ''),
      link: link(b),
      t: Number.isFinite(data) ? data : null,
      fonte: nome,
      tipo: fonte.tipo,
      filtrar: fonte.filtrar,
    };
  });
}

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function montarRegex(lista) {
  const partes = lista.map((p) => {
    const prefixo = p.endsWith('*');
    const base = escRe(p.replace(/\*$/, '').toLowerCase());
    return `(?<![\\p{L}\\p{N}])${base}${prefixo ? '' : '(?![\\p{L}\\p{N}])'}`;
  });
  return new RegExp(partes.join('|'), 'giu');
}
const RE_PAUTA = montarRegex(CONFIG.pauta);
const RE_FORA = montarRegex(CONFIG.fora);
// fontes do Rio (23/12): não passam pelo filtro político (ele barrava "assalto na loja"), e sim pelo filtro de LUGAR.
// A lista "fora" delas é outra, porque Flamengo, Botafogo e Fluminense também são bairros daqui.
const expandir = (lista = []) => lista.flatMap((p) => p.split('/'));
const RE_RIO_LUGAR = montarRegex(expandir(CONFIG.rio_lugar));
const RE_RIO_GERAL = montarRegex(expandir(CONFIG.rio_geral));
const RE_RIO_FATO = montarRegex(expandir(CONFIG.rio_fato));
const RE_FORA_ESTADO = montarRegex(expandir(CONFIG.fora_estado));
const RE_FORA_REGIONAL = montarRegex(expandir(CONFIG.fora_regional));
const bate = (re, texto) => re.test(texto.toLowerCase()) && !(re.lastIndex = 0);
// no radar (que é alerta do dia, não a edição) a notícia do Rio só entra com lugar E fato: "assaltaram a loja em
// Madureira" entra; "show de Natal em Copacabana" não.
const noticiaDoRio = (titulo, resumo) =>
  (bate(RE_RIO_LUGAR, `${titulo} ${resumo}`) || bate(RE_RIO_GERAL, `${titulo} ${resumo}`)) &&
  bate(RE_RIO_FATO, titulo) &&
  !bate(RE_FORA_ESTADO, titulo) &&
  !bate(RE_FORA_REGIONAL, titulo);

function palavrasDaPauta(texto) {
  const achadas = new Set((texto.toLowerCase().match(RE_PAUTA) || []).map((s) => s.trim()));
  return achadas.size;
}
const foraDaPauta = (texto) => RE_FORA.test(texto.toLowerCase()) && !(RE_FORA.lastIndex = 0);

const VAZIAS = new Set(
  ('a o as os de da do das dos e em no na nos nas um uma uns umas por para pra com sem sob sobre que se ao aos ' +
    'diz dizem apos após mais menos entre como ja já nao não ser sao são foi vai tem ter seu sua seus suas ' +
    'the of in on to for and with from after over at by is are was will says new this that its his her their').split(' '),
);
function tokens(titulo) {
  return [
    ...new Set(
      titulo
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .replace(/[^a-z0-9,% ]/g, ' ')
        .split(/\s+/)
        .map((w) => w.replace(/^,+|,+$/g, ''))
        .filter((w) => w && !VAZIAS.has(w) && (w.length >= 4 || /\d/.test(w)))
        // compara só o começo da palavra: "abdominal" = "abdominais", "internado" = "internada"
        .map((w) => (/\d/.test(w) ? w : w.slice(0, 6))),
    ),
  ];
}

function parecidas(a, b) {
  const sb = new Set(b);
  const comuns = a.filter((w) => sb.has(w)).length;
  if (comuns >= 3) return true;
  const uniao = new Set([...a, ...b]).size;
  return comuns >= 2 && comuns / uniao >= 0.3;
}

const hora = (t) =>
  new Date(t).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
const dia = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
function cortar(s, n) {
  if (s.length <= n) return s;
  return s.slice(0, s.lastIndexOf(' ', n)).replace(/[,.;:]$/, '') + '...';
}

// ---------- estado (o que já foi visto) ----------

function lerEstado() {
  if (!existsSync(ARQ_ESTADO)) return { vistos: [], ultimaRodada: null, chatId: null };
  try {
    return JSON.parse(readFileSync(ARQ_ESTADO, 'utf8'));
  } catch {
    return { vistos: [], ultimaRodada: null, chatId: null };
  }
}

// ---------- Telegram ----------

async function telegram(metodo, corpo) {
  const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/${metodo}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(corpo ?? {}),
  });
  const j = await r.json();
  if (!j.ok) throw new Error(`Telegram recusou (${metodo}): ${j.description}`);
  return j.result;
}

async function descobrirGrupo() {
  const atualizacoes = await telegram('getUpdates', { allowed_updates: ['message', 'my_chat_member', 'channel_post'] });
  const todos = atualizacoes.map((u) => (u.my_chat_member || u.message || u.channel_post)?.chat).filter(Boolean);
  console.log(`Conversas que o robô enxerga: ${todos.map((c) => `${c.type} "${c.title || c.first_name || ''}" (${c.id})`).join(', ') || 'nenhuma'}`);
  // prefere o grupo; se não houver, usa a conversa no privado com o robô
  const grupos = todos.filter((c) => ['group', 'supergroup', 'channel'].includes(c.type));
  const privados = todos.filter((c) => c.type === 'private');
  const escolhido = grupos.at(-1) || privados.at(-1);
  return escolhido ? escolhido.id : null;
}

// ---------- rodada ----------

async function main() {
  const agora = Date.now();
  const estado = lerEstado();
  const corte = agora - HISTORICO_H * 3600e3;
  const vistos = (estado.vistos || []).filter((v) => v.t >= corte);
  const jaVisto = new Set(vistos.map((v) => v.link));
  const limiteNovo = estado.ultimaRodada
    ? Math.max(estado.ultimaRodada - FOLGA_MIN * 60e3, agora - IDADE_MAX_H * 3600e3)
    : agora - JANELA_PRIMEIRA_VEZ_MIN * 60e3;

  // 1. baixar todos os feeds ao mesmo tempo
  const falhas = [];
  const listas = await Promise.all(
    CONFIG.fontes.map(async (f) => {
      try {
        const r = await fetch(f.url, {
          headers: { 'user-agent': 'Mozilla/5.0 (compatible; RadarTheSummit/1.0; +https://thesummitbrasil.com.br)' },
          signal: AbortSignal.timeout(20000),
        });
        if (!r.ok) throw new Error(`HTTP ${r.status}`);
        const bytes = new Uint8Array(await r.arrayBuffer());
        const inicio = new TextDecoder('latin1').decode(bytes.slice(0, 200));
        // algumas fontes (ex.: Folha) usam ISO-8859-1 em vez de UTF-8
        const cs =
          (r.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1] ||
          inicio.match(/encoding=["']([\w-]+)["']/i)?.[1] ||
          'utf-8';
        let txt;
        try {
          txt = new TextDecoder(cs).decode(bytes);
        } catch {
          txt = new TextDecoder('utf-8').decode(bytes);
        }
        return lerFeed(txt, f);
      } catch (e) {
        falhas.push(`${f.nome}: ${e.message}`);
        return [];
      }
    }),
  );
  const todos = listas.flat().filter((i) => i.titulo && i.link && i.t && i.t <= agora + 10 * 60e3);

  // 2. separar o que é novo e está na pauta
  const novos = [];
  const vistosAgora = new Set();
  for (const i of todos) {
    if (jaVisto.has(i.link) || vistosAgora.has(i.link)) continue;
    vistosAgora.add(i.link);
    const texto = `${i.titulo} ${i.resumo}`;
    i.tokens = tokens(i.titulo);
    i.pauta = palavrasDaPauta(texto);
    if (i.t < limiteNovo) {
      vistos.push(registro(i)); // velho: só lembrar, para reconhecer o assunto depois
      continue;
    }
    if (i.tipo === 'regional') {
      if (!noticiaDoRio(i.titulo, i.resumo)) continue;
    } else {
      if (foraDaPauta(i.titulo)) continue;
      if (i.filtrar && i.pauta === 0) continue;
    }
    novos.push(i);
  }

  // 3. juntar a mesma notícia de veículos diferentes
  const grupos = [];
  for (const i of novos.sort((a, b) => a.t - b.t)) {
    const g = grupos.find((g) => g.itens.some((x) => parecidas(x.tokens, i.tokens)));
    if (g) g.itens.push(i);
    else grupos.push({ itens: [i] });
  }

  // 4. pontuar: quantos veículos deram + fonte primária + assunto da pauta
  for (const g of grupos) {
    const fontes = new Map();
    for (const i of g.itens) fontes.set(i.fonte, Math.max(fontes.get(i.fonte) || 0, PESO[i.tipo]));
    g.fontes = [...fontes.keys()];
    g.primeiro = g.itens[0];
    g.principal = g.itens.find((i) => i.tipo === 'primaria') || g.itens.find((i) => i.tipo === 'nacional') || g.primeiro;
    const anteriores = vistos.filter((v) => parecidas(v.tokens, g.primeiro.tokens));
    g.desde = anteriores.length ? Math.min(...anteriores.map((v) => v.t)) : null;
    g.pontos =
      [...fontes.values()].reduce((s, p) => s + p, 0) +
      Math.min(3, Math.max(...g.itens.map((i) => i.pauta))) +
      (g.itens.some((i) => i.tipo === 'primaria') ? 2 : 0);
    // assunto que já circulava: só entra com fonte primária nova ou 2+ veículos novos
    g.atualizacao = g.desde !== null;
    // fonte de serviço (STJ, TST, DPU, Procon, investigativo) vale como oficial: ela é a dona da pauta própria
    g.vale = !g.atualizacao || g.itens.some((i) => i.tipo === 'primaria' || i.tipo === 'servico') || g.fontes.length >= 2;
    if (g.atualizacao) g.pontos -= 2;
  }
  const escolhidos = grupos
    .filter((g) => g.vale)
    .sort((a, b) => b.pontos - a.pontos || b.primeiro.t - a.primeiro.t)
    .slice(0, MAX_ITENS);

  // 5. montar a mensagem (o Telegram aceita até 4096 letras: divide em partes se precisar)
  const inicio = estado.ultimaRodada || limiteNovo;
  const turno = (() => {
    const h = +new Date(agora).toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false });
    return h < 12 ? 'manhã' : h < 18 ? 'tarde' : 'noite';
  })();
  const cabeca = `<b>Radar The Summit · ${turno}</b> · ${dia(agora)}, ${hora(agora)}\n<i>Novidades desde ${hora(inicio)} de ${dia(inicio)}</i>\n`;
  const partes = [cabeca];
  if (!escolhidos.length) {
    partes[0] += '\nNada novo nesta rodada. O radar está funcionando.';
  } else {
    escolhidos.forEach((g, n) => {
      const p = g.principal;
      const outras = g.fontes.filter((f) => f !== p.fonte);
      let item = `\n<b>${n + 1}. ${esc(p.titulo)}</b>\n`;
      const resumo = cortar(p.resumo.replace(p.titulo, '').trim(), 230);
      if (resumo) item += `${esc(resumo)}\n`;
      item += `${esc(g.primeiro.fonte)}, ${hora(g.primeiro.t)}`;
      if (outras.length) item += ` · também em ${esc(cortar(outras.join(', '), 160))}`;
      item += '\n';
      if (g.atualizacao) item += `<i>Atualização: o assunto circula desde ${hora(g.desde)} de ${dia(g.desde)}</i>\n`;
      item += `<a href="${esc(p.link)}">Abrir em ${esc(p.fonte)}</a>\n`;
      if (partes.at(-1).length + item.length > 3900) partes.push('');
      partes[partes.length - 1] += item;
    });
  }
  const msg = partes.join('');
  if (falhas.length) console.log('Fontes que falharam nesta rodada:\n  ' + falhas.join('\n  '));
  console.log(`Itens lidos: ${todos.length} · novos na pauta: ${novos.length} · grupos: ${grupos.length}\n`);

  if (SECO) {
    console.log(msg.replace(/<[^>]+>/g, ''));
    return;
  }

  // 6. enviar e salvar
  if (!process.env.TELEGRAM_TOKEN) {
    // ainda não configurado: não é erro, só avisa (evita e-mail de falha toda hora)
    console.log('TELEGRAM_TOKEN ainda não foi cadastrado nos Secrets do GitHub. Nada enviado.');
    return;
  }
  const procurar = process.env.DESCOBRIR === "true";
  let chatId = procurar ? null : process.env.TELEGRAM_CHAT_ID || estado.chatId;
  if (!chatId) {
    chatId = await descobrirGrupo();
    if (!chatId)
      throw new Error(
        'Não achei nenhuma conversa. Mande "/start" para o robô (no grupo ou no privado) e rode de novo.',
      );
    console.log(`Grupo encontrado: ${chatId}`);
  }
  for (const texto of partes)
    await telegram('sendMessage', { chat_id: chatId, text: texto, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  console.log('Mensagem enviada.');

  for (const i of novos) vistos.push(registro(i));
  writeFileSync(ARQ_ESTADO, JSON.stringify({ ultimaRodada: agora, chatId, vistos }));
}

function registro(i) {
  return { link: i.link, t: i.t, tokens: i.tokens ?? tokens(i.titulo) };
}

main().catch((e) => {
  console.error('ERRO:', e.message);
  process.exit(1);
});
