// PAUTA DO DIA (versão de TESTE, roda só no computador; não envia nada a ninguém)
//
// Junta numa página só o que o Claude do Matheus precisa para montar a edição:
//   1. as notícias do dia por editoria, com quantos veículos deram cada uma;
//   2. o fechamento do mercado (dólar, Ibovespa, Selic, IPCA);
//   3. a agenda de amanhã no Senado e na Câmara.
// Sem IA. O resultado vai para testes/pauta-do-dia/saida/pauta-AAAA-MM-DD.md
//
// Uso:  node testes/pauta-do-dia/pauta.mjs            (notícias de hoje)
//       node testes/pauta-do-dia/pauta.mjs --horas 24 (últimas 24 horas)

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
// usa a mesma lista de fontes e de palavras do radar
const CONFIG = JSON.parse(readFileSync(join(AQUI, '..', 'fontes.json'), 'utf8'));
const FUSO = 'America/Sao_Paulo';
const POR_EDITORIA = 6;
const args = process.argv.slice(2);
const HORAS = args.includes('--horas') ? Number(args[args.indexOf('--horas') + 1]) : null;
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; PautaTheSummit/0.1-teste)' };

// ------------------------------------------------------------ datas

const agora = new Date();
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(d); // 2026-11-18
const hoje = ymd(agora);
const amanhaD = new Date(agora.getTime() + 24 * 3600e3);
const amanha = ymd(amanhaD);
const inicioDoDia = Date.parse(`${hoje}T00:00:00-03:00`);
const desde = HORAS ? agora.getTime() - HORAS * 3600e3 : inicioDoDia;
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
const dataBR = (s) => s.split('-').reverse().join('/');
const diaSemana = (d) => new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long' }).format(d);

// ------------------------------------------------------------ leitura de RSS (igual ao radar)

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', ccedil: 'ç', uuml: 'ü', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', ordm: 'º', ordf: 'ª' };
const limpar = (t = '') =>
  t
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const campo = (b, ...ns) => {
  for (const n of ns) {
    const m = b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m) return m[1];
  }
  return '';
};
const linkDe = (b) => limpar(campo(b, 'link')) || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '';

// editoria "natural" de cada feed (pelo endereço)
function editoriaDoFeed(url, tipo) {
  if (/vaticannews/.test(url)) return 'religiao';
  if (/camara\.leg|senado\.leg|\/politica|\/poder\/|sections\/politica/.test(url)) return 'politica';
  if (/\/economia|\/mercado\//.test(url)) return 'economia'; // Valor e InfoMoney falam de tudo: editoria pelo assunto
  if (/\/mundo|\/rss\/g1\/mundo/.test(url) || tipo === 'internacional') return 'mundo';
  if (/rio-de-janeiro/.test(url)) return 'rio';
  if (/jota\.info/.test(url)) return 'direito';
  return 'geral';
}

async function baixar(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const inicio = new TextDecoder('latin1').decode(bytes.slice(0, 200));
  const cs = (r.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1] || inicio.match(/encoding=["']([\w-]+)["']/i)?.[1] || 'utf-8';
  try {
    return new TextDecoder(cs).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}

// ------------------------------------------------------------ palavras e agrupamento

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const montarRegex = (lista) =>
  new RegExp(
    lista
      .map((p) => `(?<![\\p{L}\\p{N}])${escRe(p.replace(/\*$/, '').toLowerCase())}${p.endsWith('*') ? '' : '(?![\\p{L}\\p{N}])'}`)
      .join('|'),
    'iu',
  );
const RE_PAUTA = montarRegex(CONFIG.pauta);
const RE_FORA = montarRegex([
  ...CONFIG.fora,
  // serviço e conteúdo que não é notícia
  'previsão do tempo', 'evangelho', 'santo do dia', 'liturgia', 'aplicativo', 'bom dia rio', 'rj1', 'rj2', 'visite o congresso', 'visita ao congresso', 'concurso*', 'simulado',
]);
// palavras de polêmica (fontes.json, pedido do Henrique em 18/12): notícia que indigna puxa comentário no Instagram
const itensPolemica = (lista = [], peso) => lista.map((p) => ({ p: p.split('/')[0].replace(/\*$/, ''), re: montarRegex(p.split('/')), peso }));
const POLEMICA = [...itensPolemica(CONFIG.polemica_forte, 4), ...itensPolemica(CONFIG.polemica, 3), ...itensPolemica(CONFIG.polemica_briga, 1)];
// devolve os itens da lista que aparecem, os temas fortes primeiro (sinônimos e "critica"/"criticou" contam 1 vez)
export function polemicaDe(texto) {
  return POLEMICA.filter((x) => x.re.test(texto));
}
const RE_DIREITO = montarRegex(['stf', 'supremo', 'stj', 'tse', 'tst', 'pgr', 'moraes', 'zanin', 'dino', 'fachin', 'barroso', 'gilmar', 'mendonça', 'fux', 'cármen', 'liminar', 'julgament*', 'ministro relator', 'habeas', 'adi', 'adpf', 'inquérito', 'denúncia', 'condena*', 'absolv*']);
const RE_RELIGIAO = montarRegex(['papa', 'leão xiv', 'vaticano', 'igreja', 'cnbb', 'bispo*', 'cardeal', 'pope', 'vatican']);
const RE_RIO = montarRegex(['rio de janeiro', 'alerj', 'prefeitura do rio', 'governo do rio', 'baixada fluminense', 'niterói', 'maré', 'cavaliere', 'eduardo paes', 'douglas ruas', 'cláudio castro']);
const RE_MUNDO = montarRegex(['trump', 'eua', 'estados unidos', 'casa branca', 'ucrânia', 'rússia', 'putin', 'china', 'xi', 'israel', 'gaza', 'irã', 'hamas', 'fed', 'europa', 'europeu', 'otan', 'onu', 'chile', 'argentina', 'milei', 'venezuela', 'taiwan', 'japão', 'alemanha', 'frança', 'reino unido']);
const RE_ECONOMIA = montarRegex(['dólar', 'ibovespa', 'bolsa*', 'selic', 'copom', 'juros', 'inflação', 'ipca', 'pib', 'balanço', 'lucro', 'petrobras', 'banco central', 'fazenda', 'haddad', 'orçamento', 'fiscal', 'imposto*', 'tribut*', 'mercado', 'ações', 'empresa*']);

const VAZIAS = new Set(
  ('a o as os de da do das dos e em no na nos nas um uma uns umas por para pra com sem sob sobre que se ao aos diz dizem apos após mais menos entre como ja já nao não ser sao são foi vai tem ter seu sua seus suas ' +
    'nesta neste hoje ontem amanha segunda terca quarta quinta sexta sabado domingo feira 2026 2025 video audio vivo veja entenda ' +
    'the of in on to for and with from after over at by is are was will says new this that its his her their').split(' '),
);
const tokens = (t) => [
  ...new Set(
    t
      .toLowerCase()
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^a-z0-9,% ]/g, ' ')
      .split(/\s+/)
      .map((w) => w.replace(/^,+|,+$/g, ''))
      .filter((w) => w && !VAZIAS.has(w) && (w.length >= 4 || /\d/.test(w))),
  ),
];
function parecidas(a, b) {
  const sb = new Set(b);
  const comuns = a.filter((w) => sb.has(w)).length;
  const j = comuns / new Set([...a, ...b]).size;
  return (comuns >= 3 && j >= 0.2) || (comuns >= 2 && j >= 0.35);
}

function editoriaDoItem(i) {
  const t = `${i.titulo} ${i.resumo}`;
  if (RE_RELIGIAO.test(t)) return 'religiao';
  if (i.tipo === 'internacional' || i.editoriaFeed === 'mundo') return 'mundo';
  if (RE_DIREITO.test(i.titulo)) return 'direito';
  if (i.editoriaFeed === 'rio' || RE_RIO.test(i.titulo)) return 'rio';
  if (i.editoriaFeed !== 'geral') return i.editoriaFeed;
  if (RE_MUNDO.test(i.titulo) && !/brasil|lula/i.test(i.titulo)) return 'mundo';
  if (RE_ECONOMIA.test(i.titulo)) return 'economia';
  return 'politica';
}

// ------------------------------------------------------------ 1. notícias

export async function noticias(janela = { desde, ate: agora.getTime() }) {
  const falhas = [];
  const listas = await Promise.all(
    CONFIG.fontes.map(async (f) => {
      try {
        const xml = await baixar(f.url);
        const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
        return blocos.map((b) => {
          let titulo = limpar(campo(b, 'title')).replace(/^(\s*(Vídeo|Áudio|Ao vivo|VÍDEOS?):\s*)+/i, '').trim();
          if (f.url.includes('news.google.com')) titulo = titulo.replace(/\s+-\s+[^-]+$/, '');
          const t = Date.parse(limpar(campo(b, 'pubDate', 'published', 'updated', 'dc:date')));
          return {
            titulo,
            resumo: limpar(campo(b, 'description', 'summary')).replace(/\s*Leia mais.*$/i, ''),
            link: linkDe(b),
            t: Number.isFinite(t) ? t : null,
            fonte: f.nome,
            tipo: f.tipo,
            filtrar: f.filtrar,
            editoriaFeed: editoriaDoFeed(f.url, f.tipo),
          };
        });
      } catch (e) {
        falhas.push(`${f.nome}: ${e.message}`);
        return [];
      }
    }),
  );
  const vistos = new Set();
  const itens = listas
    .flat()
    .filter((i) => i.titulo && i.link && i.t && i.t >= janela.desde && i.t <= janela.ate + 600e3)
    .filter((i) => !vistos.has(i.link) && vistos.add(i.link))
    .filter((i) => !/patrocinado|publieditorial|conteudo-de-marca/i.test(i.link))
    .filter((i) => !RE_FORA.test(i.titulo) && (!i.filtrar || RE_PAUTA.test(`${i.titulo} ${i.resumo}`)));
  for (const i of itens) {
    i.tokens = tokens(i.titulo);
    i.editoria = editoriaDoItem(i);
  }

  // junta a mesma notícia de veículos diferentes
  const grupos = [];
  for (const i of itens.sort((a, b) => a.t - b.t)) {
    const g = grupos.find((g) => parecidas(g.itens[0].tokens, i.tokens) || g.itens.filter((x) => parecidas(x.tokens, i.tokens)).length >= 2);
    if (g) g.itens.push(i);
    else grupos.push({ itens: [i] });
  }
  for (const g of grupos) {
    g.fontes = [...new Set(g.itens.map((i) => i.fonte))];
    g.primeiro = g.itens[0];
    // principal em português sempre que algum veículo brasileiro deu; só estrangeiro = traduzir depois (traduzir.mjs)
    g.principal = g.itens.find((i) => i.tipo === 'primaria') || g.itens.find((i) => i.tipo === 'nacional' && i.resumo) || g.itens.find((i) => i.tipo !== 'internacional') || g.primeiro;
    const votos = {};
    for (const i of g.itens) votos[i.editoria] = (votos[i.editoria] || 0) + 1;
    g.editoria = Object.entries(votos).sort((a, b) => b[1] - a[1])[0][0];
    if (votos.mundo && g.editoria !== 'religiao' && !/brasil|lula|brazil/i.test(g.itens.map((i) => i.titulo).join(' '))) g.editoria = 'mundo';
    g.pontos =
      g.fontes.length * 3 +
      (g.itens.some((i) => i.tipo === 'primaria') ? 2 : 0) +
      (g.itens.some((i) => i.tipo === 'internacional') && g.itens.some((i) => i.tipo !== 'internacional') ? 2 : 0) +
      Math.min(3, (`${g.principal.titulo} ${g.principal.resumo}`.match(new RegExp(RE_PAUTA.source, 'giu')) || []).length);
    // polêmica: preconceito/privilégio vale 4, outro tema que indigna 3, verbo de briga 1 (teto +10). Uma notícia média que indigna passa
    // na frente de uma grande e morna (ata do Copom, boletim Focus...).
    const pol = polemicaDe(`${g.itens.map((i) => i.titulo).join(' ')} ${g.principal.resumo}`);
    g.polemica = pol.map((x) => x.p);
    g.notaPolemica = Math.min(10, pol.reduce((soma, x) => soma + x.peso, 0));
    g.pontos += g.notaPolemica;
    // links: um de cada veículo, priorizando fonte oficial
    const porFonte = new Map();
    for (const i of [...g.itens].sort((a, b) => (a.tipo === 'primaria' ? -1 : 0) - (b.tipo === 'primaria' ? -1 : 0)))
      if (!porFonte.has(i.fonte)) porFonte.set(i.fonte, i);
    g.links = [...porFonte.values()].slice(0, 4);
  }
  return { grupos, falhas, total: itens.length };
}

// ------------------------------------------------------------ 2. mercado

async function json(url) {
  const r = await fetch(url, { headers: { ...UA, accept: 'application/json' }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  return r.json();
}
const sgs = async (n, q = 1) => json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/${q}?formato=json`);
async function yahoo(simbolo) {
  const j = await json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=1d&interval=1d`);
  const m = j.chart.result[0].meta;
  return { valor: m.regularMarketPrice, anterior: m.chartPreviousClose ?? m.previousClose, quando: m.regularMarketTime * 1000 };
}
const num = (v, casas = 2) => Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const variacao = (a, b) => {
  const p = ((a - b) / b) * 100;
  return `${p >= 0 ? '+' : ''}${num(p)}%`;
};

export async function mercado() {
  const linhas = [];
  const tentar = async (nome, f) => {
    try {
      linhas.push(await f());
    } catch (e) {
      linhas.push(`| ${nome} | indisponível | | ${e.message} |`);
    }
  };
  await tentar('Dólar PTAX', async () => {
    const [a, b] = await sgs(1, 2);
    return `| Dólar PTAX (venda) | R$ ${num(b.valor, 4)} | ${variacao(+b.valor, +a.valor)} sobre ${a.data} | Banco Central, ${b.data} |`;
  });
  await tentar('Dólar comercial', async () => {
    const d = await yahoo('BRL=X');
    return `| Dólar comercial | R$ ${num(d.valor, 4)} | ${variacao(d.valor, d.anterior)} | Yahoo Finanças (teste), ${hora(d.quando)} |`;
  });
  await tentar('Ibovespa', async () => {
    const d = await yahoo('^BVSP');
    return `| Ibovespa | ${num(d.valor, 0)} pontos | ${variacao(d.valor, d.anterior)} | Yahoo Finanças (teste), ${hora(d.quando)} |`;
  });
  await tentar('Selic', async () => {
    const [s] = await sgs(432);
    return `| Selic (meta) | ${num(s.valor)}% ao ano | | Banco Central |`;
  });
  await tentar('IPCA 12 meses', async () => {
    const [s] = await sgs(13522);
    return `| IPCA em 12 meses | ${num(s.valor)}% | | Banco Central, referência ${s.data.slice(3)} |`;
  });
  return linhas;
}

// ------------------------------------------------------------ 3. agenda de amanhã

export async function agendaSenado() {
  const j = await json(`https://legis.senado.leg.br/dadosabertos/plenario/agenda/dia/${amanha.replace(/-/g, '')}.json`);
  const sessoes = [].concat(j?.AgendaPlenario?.Sessoes?.Sessao || []);
  const out = [];
  for (const s of sessoes) {
    const casa = s.Casa === 'CN' ? 'Congresso' : 'Senado';
    out.push(`- **${s.Hora}, ${casa}:** ${limpar(s.TipoSessao).toLowerCase()}${s.Evento?.DescricaoEvento ? `, ${limpar(s.Evento.DescricaoEvento)}` : ''}`);
    for (const m of [].concat(s.Materias?.Materia || []).slice(0, 8)) {
      const ementa = limpar(m.Ementa || '');
      out.push(`  - ${m.DescricaoIdentificacaoMateria}: ${ementa.length > 180 ? ementa.slice(0, ementa.lastIndexOf(' ', 180)) + '...' : ementa}`);
    }
  }
  return out;
}

export async function agendaCamara() {
  const j = await json(`https://dadosabertos.camara.leg.br/api/v2/eventos?dataInicio=${amanha}&dataFim=${amanha}&itens=100&ordem=ASC&ordenarPor=dataHoraInicio`);
  const IMPORTANTES = /^(PLEN|CCJC|CFT|CMO|CAE|CPI|CPMI)/;
  const eventos = j.dados.filter(
    (e) =>
      e.orgaos.some((o) => IMPORTANTES.test(o.sigla)) ||
      /ministr[oa]|presidente do banco central|secretári[oa] da receita/i.test(e.descricao),
  );
  const out = [];
  for (const e of eventos.slice(0, 10)) {
    const org = e.orgaos.map((o) => o.sigla).join(', ');
    out.push(`- **${e.dataHoraInicio.slice(11, 16)}, ${org}:** ${e.descricaoTipo}. ${limpar(e.descricao).slice(0, 160)}`);
    if (e.orgaos.some((o) => o.sigla === 'PLEN') && /delibera/i.test(e.descricaoTipo)) {
      try {
        const p = await json(`https://dadosabertos.camara.leg.br/api/v2/eventos/${e.id}/pauta`);
        for (const it of p.dados.slice(0, 8)) {
          const pr = it.proposicao_ || it.proposicaoRelacionada_ || {};
          const id = pr.siglaTipo ? `${pr.siglaTipo} ${pr.numero}/${pr.ano}` : it.titulo;
          out.push(`  - ${id}: ${limpar(pr.ementa || it.titulo || '').slice(0, 170)}`);
        }
      } catch {}
    }
  }
  return out;
}

// ------------------------------------------------------------ montar a pauta

export { editoriaDoItem, limpar, baixar, hora, dataBR, diaSemana, amanha, amanhaD, hoje };
export const NOMES = { politica: 'Brasil e política', economia: 'Economia e mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
const cortar = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)).replace(/[,.;:]$/, '') + '...');

// rodando direto (node pauta.mjs): gera o arquivo. Importado pelo robô: só empresta as funções acima
const DIRETO = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (DIRETO) {
const [{ grupos, falhas, total }, merc, sen, cam] = await Promise.all([
  noticias(),
  mercado(),
  agendaSenado().catch((e) => [`- Agenda do Senado indisponível (${e.message})`]),
  agendaCamara().catch((e) => [`- Agenda da Câmara indisponível (${e.message})`]),
]);

let md = `# Pauta do dia · ${dataBR(hoje)}\n\n`;
md += `Gerada às ${hora(agora)} (horário de Brasília), sem IA, a partir de ${CONFIG.fontes.length} feeds. `;
md += `${HORAS ? `Notícias das últimas ${HORAS} horas` : 'Notícias publicadas hoje'}: ${total} lidas, agrupadas em ${grupos.length} assuntos. `;
md += `"Deram" mostra quantos veículos publicaram o mesmo assunto: quanto mais veículos, mais importante.\n\n`;
md += `**Para o Claude:** use esta pauta como ponto de partida. As notícias já foram cruzadas entre os veículos listados; busque na web só o que faltar (detalhes, números, o outro lado) e confira cada dado em duas fontes.\n\n`;

md += `## Mercado\n\n| Indicador | Valor | Variação | Fonte e horário |\n|---|---|---|---|\n${merc.join('\n')}\n\n`;

for (const ed of ['politica', 'economia', 'direito', 'rio', 'mundo', 'religiao']) {
  const lista = grupos.filter((g) => g.editoria === ed).sort((a, b) => b.pontos - a.pontos || b.primeiro.t - a.primeiro.t).slice(0, POR_EDITORIA);
  md += `## ${NOMES[ed]}\n\n`;
  if (!lista.length) {
    md += 'Nada relevante hoje nas fontes lidas.\n\n';
    continue;
  }
  lista.forEach((g, n) => {
    const p = g.principal;
    md += `${n + 1}. **${p.titulo}**\n`;
    const resumo = cortar(p.resumo.replace(p.titulo, '').trim(), 260);
    if (resumo) md += `   ${resumo}\n`;
    md += `   Deram: ${g.fontes.join(', ')} (${g.fontes.length} ${g.fontes.length === 1 ? 'veículo' : 'veículos'}). Primeira publicação: ${hora(g.primeiro.t)}, ${g.primeiro.fonte}.\n`;
    md += `   Links: ${g.links.map((i) => `[${i.fonte}](${i.link})`).join(' · ')}\n\n`;
  });
}

md += `## Agenda de amanhã (${diaSemana(amanhaD)}, ${dataBR(amanha)})\n\n### Senado e Congresso\n\n${sen.length ? sen.join('\n') : '- Sem sessão marcada.'}\n\n### Câmara (plenário e comissões principais)\n\n${cam.length ? cam.join('\n') : '- Sem evento principal marcado.'}\n`;
if (falhas.length) md += `\n---\nFontes que não responderam nesta rodada: ${falhas.join('; ')}\n`;

const pasta = join(AQUI, 'saida');
mkdirSync(pasta, { recursive: true });
const arq = join(pasta, `pauta-${hoje}.md`);
writeFileSync(arq, md);
console.log(md);
console.log(`\n(salvo em ${arq})`);
}
