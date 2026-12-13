// Robô da coluna de economia.
// Todo dia às 18h manda no Telegram: números do mercado, sugestão de pauta para a coluna,
// as notícias de economia mais repercutidas das últimas 24 horas (com links) e a agenda econômica.
// Não usa IA (custo zero). Roda sozinho no GitHub Actions (.github/workflows/coluna.yml).
//
// Uso local:  node coluna/coluna.mjs --seco          (mostra as mensagens na tela, não envia)
//             node coluna/coluna.mjs --horas 12      (janela de notícias diferente de 24 h)
//             node coluna/coluna.mjs --pedido-edicao ARQ  (só grava o pedido da coluna em ARQ, sem Telegram;
//             usado pela edição automática, .github/workflows/diario.yml, para a coluna entrar no edital)
// Variáveis:  COLUNA_TELEGRAM_TOKEN (obrigatória para enviar), COLUNA_CHAT_ID (opcional:
//             sem ela o robô procura a última conversa em que alguém mandou /start para ele)

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CONFIG = JSON.parse(readFileSync(join(AQUI, 'fontes.json'), 'utf8'));
const args = process.argv.slice(2);
const SECO = args.includes('--seco');
const PEDIDO_EDICAO = args.includes('--pedido-edicao') ? args[args.indexOf('--pedido-edicao') + 1] : '';
const HORAS = args.includes('--horas') ? Number(args[args.indexOf('--horas') + 1]) : 24;
const TOKEN = process.env.COLUNA_TELEGRAM_TOKEN || '';
let CHAT = process.env.COLUNA_CHAT_ID || '';

const FUSO = 'America/Sao_Paulo';
const MAX_NOTICIAS = 12;
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; RoboColunaEconomia/1.0)' };

// ------------------------------------------------------------ datas

const agora = new Date();
const ymd = (d) => new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(d); // AAAA-MM-DD
const hoje = ymd(agora);
const maisDias = (s, n) => ymd(new Date(Date.parse(`${s}T12:00:00-03:00`) + n * 864e5));
const diaDaSemana = (s) => new Date(`${s}T12:00:00-03:00`).getUTCDay(); // 0 = domingo
// próximo dia útil (pula sábado e domingo; feriados não)
let proximoUtil = maisDias(hoje, 1);
while ([0, 6].includes(diaDaSemana(proximoUtil))) proximoUtil = maisDias(proximoUtil, 1);
const dataBR = (s) => s.slice(0, 10).split('-').reverse().join('/');
const nomeDia = (s) =>
  new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long' }).format(new Date(`${s}T12:00:00-03:00`));
const hora = (t) =>
  new Date(t).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');

// ------------------------------------------------------------ utilidades

const ENT = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', atilde: 'ã', otilde: 'õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', agrave: 'à', ccedil: 'ç', uuml: 'ü', ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', ordm: 'º', ordf: 'ª' };
const limpar = (t = '') =>
  String(t)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&([a-z]+);/gi, (m, n) => ENT[n.toLowerCase()] ?? m)
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const cortar = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n)).replace(/[,.;:]$/, '') + '...');
const num = (v, casas = 2) =>
  Number(v).toLocaleString('pt-BR', { minimumFractionDigits: casas, maximumFractionDigits: casas });
const sinal = (p) => `${p > 0 ? '▲' : p < 0 ? '▼' : '='} ${p > 0 ? '+' : ''}${num(p)}%`;

async function baixar(url, aceitar = '*/*') {
  const r = await fetch(url, { headers: { ...UA, accept: aceitar }, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  // alguns sites mandam em ISO-8859-1 (acentos viravam "D�lar")
  const bytes = new Uint8Array(await r.arrayBuffer());
  const cab = (r.headers.get('content-type') || '') + new TextDecoder('latin1').decode(bytes.slice(0, 200));
  const cs = (cab.match(/charset=["']?([\w-]+)/i) || cab.match(/encoding=["']([\w-]+)/i) || [])[1] || 'utf-8';
  try {
    return new TextDecoder(cs.toLowerCase()).decode(bytes);
  } catch {
    return new TextDecoder('utf-8').decode(bytes);
  }
}
const json = async (url) => JSON.parse(await baixar(url, 'application/json'));

const escRe = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
function montarRegex(lista) {
  const partes = lista.map((p) => {
    const prefixo = p.endsWith('*');
    const base = escRe(p.replace(/\*$/, '').toLowerCase());
    return `(?<![\\p{L}\\p{N}])${base}${prefixo ? '' : '(?![\\p{L}\\p{N}])'}`;
  });
  return new RegExp(partes.join('|'), 'iu');
}
const RE_PAUTA = montarRegex(CONFIG.pauta);
const RE_FORA = montarRegex(CONFIG.fora);

// ------------------------------------------------------------ 1. notícias

const campo = (b, ...ns) => {
  for (const n of ns) {
    const m = b.match(new RegExp(`<${n}(?:\\s[^>]*)?>([\\s\\S]*?)</${n}>`, 'i'));
    if (m) return m[1];
  }
  return '';
};
const linkDe = (b) => limpar(campo(b, 'link')) || (b.match(/<link[^>]*href="([^"]+)"/i) || [])[1] || '';

function lerFeed(xml, fonte, op = {}) {
  const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
  return blocos.map((b) => {
    let titulo = limpar(campo(b, 'title'));
    let veiculo = fonte.nome;
    if (fonte.url.includes('news.google.com')) {
      // Google Notícias: "Título - Veículo"; usa o veículo de verdade
      const m = titulo.match(/^(.*\S)\s+-\s+([^-]+)$/);
      if (m) [titulo, veiculo] = [m[1], m[2].trim()];
      veiculo = (op.apelidos || CONFIG.apelidos)?.[veiculo] || veiculo;
      if (!(op.veiculosGoogle || CONFIG.veiculosGoogle || []).includes(veiculo)) veiculo = null; // site desconhecido: fica de fora
    }
    const t = Date.parse(limpar(campo(b, 'pubDate', 'published', 'updated', 'dc:date')));
    return {
      titulo,
      resumo: limpar(campo(b, 'description', 'summary')).slice(0, 400),
      link: linkDe(b),
      t: Number.isFinite(t) ? t : null,
      veiculo,
      filtrar: fonte.filtrar,
      viral: !!fonte.viral, // (Minuto) veio da busca de assuntos que viralizaram
    };
  });
}

const VAZIAS = new Set(
  ('a o as os de da do das dos e em no na nos nas um uma uns umas por para pra com sem sob sobre que se ao aos diz dizem apos após mais menos entre como ja já nao não ser sao são foi vai tem ter seu sua seus suas ' +
    'nesta neste hoje ontem amanha amanhã segunda terca terça quarta quinta sexta sabado sábado domingo feira 2025 2026 2027 video vídeo audio vivo veja entenda saiba confira').split(' '),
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
      .filter((w) => w && !VAZIAS.has(w) && (w.length >= 4 || /\d/.test(w)))
      .map((w) => (/\d/.test(w) ? w : w.slice(0, 6))),
  ),
];
function parecidas(a, b) {
  const sb = new Set(b);
  const comuns = a.filter((w) => sb.has(w)).length;
  const j = comuns / new Set([...a, ...b]).size;
  return (comuns >= 3 && j >= 0.2) || (comuns >= 2 && j >= 0.35);
}

// op (opcional, usado pelo Minuto): { fontes, pauta, fora, horas, veiculosGoogle, apelidos } no lugar dos da coluna
async function noticias(op = {}) {
  const desde = agora.getTime() - (op.horas || HORAS) * 3600e3;
  const pauta = op.pauta || RE_PAUTA;
  const fora = op.fora || RE_FORA;
  const falhas = [];
  const listas = await Promise.all(
    (op.fontes || CONFIG.fontes).map(async (f) => {
      try {
        return lerFeed(await baixar(f.url), f, op);
      } catch (e) {
        falhas.push(`${f.nome} (${e.message})`);
        return [];
      }
    }),
  );
  const vistos = new Set();
  const itens = listas
    .flat()
    .filter((i) => i.veiculo && !/\/patrocinado\/|publieditorial|conteudo-de-marca/i.test(i.link))
    .filter((i) => i.titulo && i.link && i.t && i.t >= desde && i.t <= agora.getTime() + 3600e3)
    .filter((i) => !fora.test(i.titulo))
    .filter((i) => !i.filtrar || pauta.test(`${i.titulo} ${i.resumo}`))
    .filter((i) => !vistos.has(i.titulo.toLowerCase()) && vistos.add(i.titulo.toLowerCase()))
    .sort((a, b) => b.t - a.t);

  // junta a mesma notícia publicada por veículos diferentes
  const grupos = [];
  for (const i of itens) {
    i.tk = tokens(i.titulo);
    const g = grupos.find((g) => g.itens.some((o) => parecidas(i.tk, o.tk)));
    if (g) g.itens.push(i);
    else grupos.push({ itens: [i] });
  }
  for (const g of grupos) {
    g.veiculos = [...new Set(g.itens.map((i) => i.veiculo))];
    g.ultima = Math.max(...g.itens.map((i) => i.t));
    // peso: quantos veículos deram (o principal), quantos textos, e um pouco de frescor
    g.peso = g.veiculos.length * 10 + g.itens.length * 2 + (g.ultima > agora.getTime() - 6 * 3600e3 ? 3 : 0);
    // título que representa o grupo: o mais "informativo" (com número ou o mais longo até 140)
    g.titulo = [...g.itens].sort(
      (a, b) => /\d/.test(b.titulo) - /\d/.test(a.titulo) || Math.min(b.titulo.length, 140) - Math.min(a.titulo.length, 140),
    )[0].titulo;
  }
  grupos.sort((a, b) => b.peso - a.peso || b.ultima - a.ultima);
  console.log(`Notícias: ${itens.length} textos de economia, ${grupos.length} assuntos. Fontes com erro: ${falhas.join(', ') || 'nenhuma'}`);
  return { grupos, falhas, total: itens.length };
}

// ------------------------------------------------------------ 2. mercado

const sgs = (n, q = 1) => json(`https://api.bcb.gov.br/dados/serie/bcdata.sgs.${n}/dados/ultimos/${q}?formato=json`);
async function yahoo(simbolo) {
  const j = await json(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(simbolo)}?range=5d&interval=1d`);
  const m = j.chart.result[0].meta;
  const anterior = m.chartPreviousClose ?? m.previousClose;
  // com range=5d o "chartPreviousClose" é de 5 dias atrás; usa o penúltimo fechamento da série
  const fech = (j.chart.result[0].indicators?.quote?.[0]?.close || []).filter((x) => x != null);
  const ontem = fech.length >= 2 ? fech[fech.length - 2] : anterior;
  return { valor: m.regularMarketPrice, var: ((m.regularMarketPrice - ontem) / ontem) * 100, quando: m.regularMarketTime * 1000 };
}

async function focus() {
  // Boletim Focus: medianas do mercado para o ano atual e o próximo
  const inicio = maisDias(hoje, -21);
  const filtro = `Data ge '${inicio}' and baseCalculo eq 0 and (Indicador eq 'IPCA' or Indicador eq 'Selic' or Indicador eq 'PIB Total' or Indicador eq 'Câmbio')`;
  const url =
    'https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais' +
    `?$top=1000&$format=json&$orderby=Data%20desc&$select=Indicador,Data,DataReferencia,Mediana&$filter=${encodeURIComponent(filtro)}`;
  const linhas = (await json(url)).value;
  if (!linhas.length) throw new Error('sem dados');
  const datas = [...new Set(linhas.map((l) => l.Data))].sort().reverse();
  const ultima = datas[0];
  const semanaAntes = datas.find((d) => d <= maisDias(ultima, -7)) || datas[datas.length - 1];
  const ano = Number(hoje.slice(0, 4));
  const pegar = (ind, ref, data) => linhas.find((l) => l.Indicador === ind && String(l.DataReferencia) === String(ref) && l.Data === data)?.Mediana;
  const out = [];
  for (const [ind, nome, un] of [['IPCA', 'IPCA', '%'], ['Selic', 'Selic', '%'], ['PIB Total', 'PIB', '%'], ['Câmbio', 'Dólar', '']]) {
    const partes = [];
    for (const ref of [ano, ano + 1]) {
      const v = pegar(ind, ref, ultima);
      if (v == null) continue;
      const antes = pegar(ind, ref, semanaAntes);
      const seta = antes == null || Math.abs(v - antes) < 0.005 ? '' : v > antes ? ' ↑' : ' ↓';
      partes.push(`${ref}: ${un ? '' : 'R$ '}${num(v)}${un}${seta}`);
    }
    if (partes.length) out.push(`${nome} ${partes.join(' · ')}`);
  }
  return { linhas: out, data: ultima, semanaAntes, mudancas: mudancasFocus(linhas, ultima, semanaAntes, ano) };
}
function mudancasFocus(linhas, ultima, antes, ano) {
  const r = [];
  for (const ind of ['IPCA', 'Selic', 'PIB Total']) {
    const v = linhas.find((l) => l.Indicador === ind && String(l.DataReferencia) === String(ano + 1) && l.Data === ultima)?.Mediana;
    const a = linhas.find((l) => l.Indicador === ind && String(l.DataReferencia) === String(ano + 1) && l.Data === antes)?.Mediana;
    if (v != null && a != null && Math.abs(v - a) >= 0.05)
      r.push(`o mercado ${v > a ? 'subiu' : 'baixou'} a previsão de ${ind === 'PIB Total' ? 'PIB' : ind} para ${ano + 1} de ${num(a)}% para ${num(v)}% em uma semana (Focus)`);
  }
  return r;
}

async function mercado() {
  const linhas = [];
  const ganchos = [];
  const dados = {}; // os números em si, para o texto da coluna ({ Dólar: { valor, var }, Selic: 15, ... })
  const tentar = async (nome, f) => {
    try {
      const l = await f();
      if (l) linhas.push(l);
    } catch (e) {
      console.log(`Mercado: ${nome} indisponível (${e.message})`);
    }
  };
  const cotacao = (nome, simbolo, fmt, limiteGancho) =>
    tentar(nome, async () => {
      const d = await yahoo(simbolo);
      dados[nome] = d;
      if (Math.abs(d.var) >= limiteGancho) ganchos.push(`${nome} ${d.var > 0 ? 'subiu' : 'caiu'} ${num(Math.abs(d.var))}% hoje`);
      return `<b>${esc(nome)}:</b> ${fmt(d.valor)}  ${sinal(d.var)}`;
    });
  await cotacao('Dólar', 'BRL=X', (v) => `R$ ${num(v, 3)}`, 1);
  await cotacao('Euro', 'EURBRL=X', (v) => `R$ ${num(v, 3)}`, 1.5);
  await cotacao('Ibovespa', '^BVSP', (v) => `${num(v, 0)} pts`, 1.5);
  await cotacao('S&P 500', '^GSPC', (v) => `${num(v, 0)} pts`, 1.5);
  await cotacao('Petróleo Brent', 'BZ=F', (v) => `US$ ${num(v)}`, 3);
  await tentar('Selic', async () => {
    const [s] = await sgs(432);
    dados.Selic = Number(s.valor);
    return `<b>Selic:</b> ${num(s.valor)}% ao ano`;
  });
  await tentar('IPCA', async () => {
    const [s] = await sgs(13522);
    dados.IPCA = { valor: Number(s.valor), mes: s.data.slice(3) };
    return `<b>IPCA 12 meses:</b> ${num(s.valor)}% (até ${s.data.slice(3)})`;
  });
  let foc = null;
  await tentar('Focus', async () => {
    foc = await focus();
    ganchos.push(...foc.mudancas);
    return null;
  });
  return { linhas, foc, ganchos, dados };
}

// ------------------------------------------------------------ 3. agenda

const RE_IBGE_ECON = /ipca|inpc|pib|contas nacionais|pnad|desocupa|produ[çc][ãa]o industrial|com[ée]rcio|servi[çc]os|pre[çc]os|custos|sinapi|ind[úu]stria|levantamento sistem[áa]tico|safra|emprego|rendimento/i;

const NOMES_IBGE = [
  [/^Índice Nacional de Preços ao Consumidor Amplo 15/i, 'IPCA-15 (prévia da inflação)'],
  [/^Índice Nacional de Preços ao Consumidor Amplo/i, 'IPCA (inflação oficial)'],
  [/^Índice Nacional de Preços ao Consumidor$/i, 'INPC (inflação das famílias de renda mais baixa)'],
  [/^Sistema de Contas Nacionais Trimestrais/i, 'PIB do trimestre (Contas Nacionais)'],
  [/^Pesquisa Nacional por Amostra de Domicílios Contínua.*mensal/i, 'PNAD Contínua (desemprego)'],
  [/^Pesquisa Industrial Mensal - Produção Física - Brasil/i, 'produção industrial'],
  [/^Pesquisa Mensal de Comércio/i, 'vendas do comércio (PMC)'],
  [/^Pesquisa Mensal de Serviços/i, 'volume de serviços (PMS)'],
  [/^Índice de Preços ao Produtor/i, 'IPP (preços na porta da fábrica)'],
];
const nomeIbge = (t) => (NOMES_IBGE.find(([re]) => re.test(t)) || [, t])[1];

async function agendaIbge(ate) {
  // calendário de divulgações do IBGE (API pública)
  const br = (s) => `${s.slice(5, 7)}-${s.slice(8, 10)}-${s.slice(0, 4)}`;
  const j = await json(`https://servicodados.ibge.gov.br/api/v3/calendario/?de=${br(maisDias(hoje, 1))}&ate=${br(ate)}&qtd=100`);
  const lista = Array.isArray(j) ? j : j.items || j.itens || [];
  if (!lista.length && !Array.isArray(j)) console.log('IBGE: formato inesperado', Object.keys(j));
  const out = [];
  for (const e of lista) {
    const quando = String(e.data_divulgacao || e.dataDivulgacao || e.data || '');
    const m = quando.match(/(\d{2})\/(\d{2})\/(\d{4})(?:\s+(\d{2}):(\d{2}))?/) || quando.match(/(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?/);
    if (!m) continue;
    const dia = m[1].length === 4 ? `${m[1]}-${m[2]}-${m[3]}` : `${m[3]}-${m[2]}-${m[1]}`;
    const titulo = limpar(e.titulo || e.nome_produto || e.produto?.nome || e.nome || '');
    if (!titulo || !RE_IBGE_ECON.test(titulo)) continue;
    // a hora do calendário do IBGE nem sempre é a da divulgação (quase sempre 9h); não mostra
    out.push({ dia, hora: '', texto: `IBGE divulga ${nomeIbge(titulo)}` });
  }
  return out;
}

async function agendaCamara(dia) {
  const j = await json(`https://dadosabertos.camara.leg.br/api/v2/eventos?dataInicio=${dia}&dataFim=${dia}&itens=100&ordem=ASC&ordenarPor=dataHoraInicio`);
  const ECON = /^(CFT|CDE|CDEICS|CFFC|CMO|CAE)$/;
  return j.dados
    .filter((e) => !/cancelad/i.test(e.situacao || ''))
    .filter(
      (e) =>
        e.orgaos.some((o) => ECON.test(o.sigla)) ||
        /fazenda|banco central|haddad|galípolo|durigan|receita federal|tribut|orçament|fiscal|arcabouço|imposto|juros|economi/i.test(e.descricao),
    )
    .slice(0, 6)
    .map((e) => ({
      dia,
      hora: e.dataHoraInicio.slice(11, 16).replace(':', 'h'),
      texto: `Câmara (${e.orgaos.map((o) => o.sigla).join(', ')}): ${cortar(limpar(e.descricao), 150)}`,
    }));
}

async function agendaSenado(dia) {
  const j = await json(`https://legis.senado.leg.br/dadosabertos/comissao/agenda/${dia.replace(/-/g, '')}`);
  const reunioes = [].concat(j?.AgendaReuniao?.reunioes?.reuniao || j?.AgendaReuniao?.Reunioes?.Reuniao || []);
  const out = [];
  for (const r of reunioes) {
    const sigla = r.colegiadoCriador?.sigla || r.Colegiado?.SiglaColegiado || r.sigla || '';
    if (!/^(CAE|CMO)/.test(sigla) || /cancelad/i.test(r.situacao || r.Situacao || '')) continue;
    const hora = String(r.dataInicio || r.Hora || '').match(/(\d{2}):(\d{2})/);
    const desc = limpar(r.titulo || r.descricao || r.Titulo || r.tipo?.descricao || 'reunião');
    out.push({ dia, hora: hora ? `${hora[1]}h${hora[2]}` : '', texto: `Senado (${sigla}): ${cortar(desc, 150)}` });
  }
  if (!reunioes.length) console.log('Senado: nenhuma reunião lida (formato:', Object.keys(j || {}).join(','), ')');
  return out;
}

async function agenda() {
  const ate = maisDias(hoje, 7);
  const itens = [];
  // Copom: anúncio da Selic (datas em fontes.json)
  for (const d of CONFIG.copom || []) {
    if (d > hoje && d <= ate) {
      const inicio = maisDias(d, -1);
      if (inicio > hoje) itens.push({ dia: inicio, hora: '', texto: 'Começa a reunião do Copom (decisão da Selic sai no dia seguinte)' });
      itens.push({ dia: d, hora: '18h30', texto: '<b>Copom anuncia a Selic</b>' });
    }
  }
  for (const [d, t] of Object.entries(CONFIG.datasExtras || {})) if (d > hoje && d <= ate) itens.push({ dia: d, hora: '', texto: esc(t) });
  // Boletim Focus sai toda segunda às 8h30
  for (let d = maisDias(hoje, 1); d <= ate; d = maisDias(d, 1))
    if (diaDaSemana(d) === 1) itens.push({ dia: d, hora: '8h30', texto: 'Banco Central divulga o Boletim Focus' });

  const tentar = async (nome, f) => {
    try {
      const r = await f();
      itens.push(...r.map((i) => ({ ...i, texto: i.texto.startsWith('<b>') ? i.texto : esc(i.texto) })));
    } catch (e) {
      console.log(`Agenda: ${nome} indisponível (${e.message})`);
    }
  };
  await tentar('IBGE', () => agendaIbge(ate));
  await tentar('Câmara', () => agendaCamara(proximoUtil));
  await tentar('Senado', () => agendaSenado(proximoUtil));
  const vistos = new Set();
  return itens
    .filter((i) => !vistos.has(i.dia + i.texto) && vistos.add(i.dia + i.texto))
    .sort((a, b) => (a.dia + (a.hora || '00h00').padStart(5, '0')).localeCompare(b.dia + (b.hora || '00h00').padStart(5, '0')));
}

// ------------------------------------------------------------ montar as mensagens

function linkVeiculos(g, max = 4) {
  const porVeiculo = new Map();
  const direto = (l) => !l.includes('news.google.com');
  for (const i of g.itens)
    if (!porVeiculo.has(i.veiculo) || (direto(i.link) && !direto(porVeiculo.get(i.veiculo)))) porVeiculo.set(i.veiculo, i.link);
  return [...porVeiculo].slice(0, max).map(([v, l]) => `<a href="${esc(l)}">${esc(v)}</a>`).join(' · ');
}

function sugestao(grupos, merc, ag) {
  const linhas = ['💡 <b>SUGESTÃO DE PAUTA PARA A COLUNA</b>', ''];
  const [g1, ...resto] = grupos;
  if (g1) {
    linhas.push(`<b>${esc(g1.titulo)}</b>`);
    linhas.push(`<i>Por quê:</i> foi o assunto de economia mais repercutido nas últimas ${HORAS}h (${g1.veiculos.length} veículo${g1.veiculos.length > 1 ? 's' : ''}, ${g1.itens.length} texto${g1.itens.length > 1 ? 's' : ''}).`);
    const angulos = [];
    const vistosV = new Set();
    for (const i of g1.itens) {
      if (vistosV.has(i.veiculo) || i.titulo === g1.titulo) continue;
      vistosV.add(i.veiculo);
      angulos.push(`• ${esc(cortar(i.titulo, 140))} <i>(${esc(i.veiculo)})</i>`);
      if (angulos.length === 3) break;
    }
    if (angulos.length) linhas.push('', '<i>Como os outros abordaram:</i>', ...angulos);
    linhas.push(`<i>Ler:</i> ${linkVeiculos(g1)}`);
  }
  const outras = resto.filter((g) => g.veiculos.length >= 2).slice(0, 2);
  if (outras.length) {
    linhas.push('', '<i>Outras opções:</i>');
    outras.forEach((g, n) => linhas.push(`${n + 2}. ${esc(cortar(g.titulo, 140))} — ${linkVeiculos(g, 2)}`));
  }
  const ganchos = [...merc.ganchos];
  const amanha = ag.filter((i) => i.dia === proximoUtil && /Copom|IBGE divulga|Focus/.test(i.texto));
  for (const i of amanha.slice(0, 2)) ganchos.push(`${nomeDia(i.dia)}: ${limpar(i.texto)}`);
  if (ganchos.length) {
    linhas.push('', '<i>Ganchos do dia:</i>');
    for (const g of ganchos.slice(0, 6)) linhas.push(`• ${esc(g)}`);
  }
  return linhas.join('\n');
}

// ------------------------------------------------------------ a coluna pronta (sem IA)
// Monta o texto com os dados do dia e as frases do coluna/estilo.json (o jeito de escrever do Henrique).
// O sorteio das frases usa a data como semente: muda todo dia, mas o mesmo dia sai sempre igual.
const ESTILO = existsSync(join(AQUI, 'estilo.json')) ? JSON.parse(readFileSync(join(AQUI, 'estilo.json'), 'utf8')) : {};
function sortear(lista, chave) {
  if (!lista?.length) return '';
  let h = 0;
  for (const c of hoje + chave) h = (Math.imul(h, 31) + c.charCodeAt(0)) >>> 0;
  return lista[h % lista.length];
}
const preencher = (frase, v) => frase.replace(/\{(\w+)\}/g, (_, k) => v[k] ?? '');
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const listar = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} e ${xs.at(-1)}`);
// trecho do resumo de um veículo: até 2 frases, sem passar de ~280 letras
function trechoDe(g) {
  for (const i of g.itens) {
    const r = limpar(i.resumo || '').replace(/\s*(Leia mais|Continue lendo|Saiba mais).*$/i, '');
    if (r.length < 60 || r.toLowerCase().startsWith(i.titulo.toLowerCase().slice(0, 40))) continue;
    const frases = r.match(/[^.!?]+[.!?]+/g) || [r];
    let t = '';
    for (const f of frases) if ((t + f).length <= 280) t += f;
    if (t.length >= 60) return { fonte: comArtigo(i.veiculo), trecho: `“${t.trim().replace(/([^.!?])$/, '$1.')}”` };
  }
  return null;
}
// "a Folha", "o Estadão": veículo com artigo (para "Segundo a Folha", "da Folha")
const FEMININOS = /^(folha|exame|cnn|ag[êe]ncia|veja|isto[ée]|revista|bbc|gazeta|r[áa]dio|tv|band|record|jovem pan|istoé dinheiro|forbes|bloomberg l[íi]nea)/i;
const comArtigo = (v) => `${FEMININOS.test(v) ? 'a' : 'o'} ${v}`;
const contrair = (s) => s.replace(/\bde o /g, 'do ').replace(/\bde a /g, 'da ').replace(/\bem o /g, 'no ').replace(/\bem a /g, 'na ');
const movimento = (v) => (v > 0.05 ? `em alta de ${num(v)}%` : v < -0.05 ? `em queda de ${num(Math.abs(v))}%` : 'praticamente estável');

function redigirColuna({ notic, merc, ag }) {
  const E = ESTILO;
  const [g1, ...resto] = notic.grupos;
  const d = merc.dados || {};
  const par = [];
  const dia = `nesta ${nomeDia(hoje)}`.replace('nesta sábado', 'neste sábado').replace('nesta domingo', 'neste domingo');

  // 1. o assunto do dia
  if (g1) {
    const v = { assunto: `“${g1.titulo}”`, veiculos: g1.veiculos.length, fontes: listar(g1.veiculos.slice(0, 3)), dia };
    let p = maiuscula(preencher(sortear(E.aberturas, 'ab') || 'O assunto do dia foi {assunto}.', v));
    if (g1.veiculos.length >= 2) p += ' ' + maiuscula(preencher(sortear(E.repercussao, 'rep') || '{veiculos} veículos trataram do tema.', v));
    par.push(p);
    const t = trechoDe(g1);
    if (t) par.push(maiuscula(contrair(preencher(sortear(E.citacao, 'cit') || 'Segundo {fonte}, {trecho}', t))));
  }

  // 2. mercado
  const frasesMerc = [];
  if (d['Dólar']) frasesMerc.push(`o dólar era negociado a R$ ${num(d['Dólar'].valor, 2)}, ${movimento(d['Dólar'].var)}`);
  if (d.Ibovespa) frasesMerc.push(`o Ibovespa marcava ${num(d.Ibovespa.valor, 0)} pontos, ${movimento(d.Ibovespa.var)}`);
  if (d['Petróleo Brent'] && Math.abs(d['Petróleo Brent'].var) >= 1.5) frasesMerc.push(`o petróleo Brent estava ${movimento(d['Petróleo Brent'].var)}, a US$ ${num(d['Petróleo Brent'].valor)} o barril`);
  if (frasesMerc.length) {
    let p = `${sortear(E.ponte_mercado, 'pm') || 'No mercado,'} No fim da tarde, ${listar(frasesMerc)}.`.replace(/, No fim/, ', no fim');
    const dol = d['Dólar']?.var ?? 0;
    const ibov = d.Ibovespa?.var ?? 0;
    if (dol > 0.5 && ibov < -0.5) p += ' Dólar subindo e Bolsa caindo ao mesmo tempo é o retrato clássico de um dia de desconfiança.';
    else if (dol < -0.5 && ibov > 0.5) p += ' Dólar em queda e Bolsa em alta mostram um investidor mais disposto a correr risco.';
    par.push(p);
  }
  // juro real: Selic descontada a inflação de 12 meses
  if (d.Selic && d.IPCA?.valor != null) {
    const real = ((1 + d.Selic / 100) / (1 + d.IPCA.valor / 100) - 1) * 100;
    par.push(`Com a Selic em ${num(d.Selic)}% ao ano e a inflação acumulada em 12 meses de ${num(d.IPCA.valor)}% (dado até ${d.IPCA.mes}), o juro real fica perto de ${num(real, 1)}%, um patamar ${real >= 7 ? 'muito alto, que pesa sobre o crédito e a atividade' : real >= 4 ? 'ainda alto, que segura o consumo' : 'mais moderado'}.`);
  }

  // 3. expectativas (Boletim Focus)
  // "o mercado subiu a previsão de IPCA para 2027 de 4,96% para 5,12% em uma semana (Focus)" -> "a de IPCA subiu de 4,96% para 5,12%"
  const mud = (merc.foc?.mudancas || [])
    .map((x) => x.match(/(subiu|baixou) a previsão de (\S+) para (\d{4}) de (\S+) para (\S+)/))
    .filter(Boolean);
  if (mud.length) {
    const partes = mud.map(([, dir, ind, , de, para], k) => `${k ? 'a' : 'a previsão'} de ${ind} ${dir === 'subiu' ? 'subiu' : 'caiu'} de ${de} para ${para}`);
    par.push(`${sortear(E.ponte_focus, 'pf')} No Boletim Focus, para ${mud[0][3]}, ${listar(partes)} em uma semana.`);
  }

  // 4. outros assuntos
  const outras = resto.filter((g) => g.veiculos.length >= 2).slice(0, 2);
  if (outras.length) par.push(`${sortear(E.ponte_outras, 'po')} ${outras.length === 2 ? `Ganharam espaço também “${outras[0].titulo}” e “${outras[1].titulo}”.` : `Ganhou espaço também “${outras[0].titulo}”.`}`);

  // 5. agenda
  const prox = ag.filter((i) => /Copom|IBGE|Focus|IPCA|PIB|desemprego/i.test(limpar(i.texto))).slice(0, 3);
  // (o dia aparece uma vez só quando há mais de um evento no mesmo dia)
  if (prox.length) par.push(`${sortear(E.ponte_agenda, 'pa')} ${listar(prox.map((i, k) => `${k && prox[k - 1].dia === i.dia ? '' : `${nomeDia(i.dia)} (${dataBR(i.dia).slice(0, 5)}), `}${limpar(i.texto)}`))}.`);

  // 6. fechamento
  par.push(sortear(E.fechamentos, 'fe') || 'Seguimos de olho.');

  // vícios de linguagem: troca palavras pelas preferidas do Henrique
  let texto = par.join('\n\n');
  for (const [de, para] of Object.entries(E.vicios || {})) {
    if (de.startsWith('_')) continue;
    texto = texto.replace(new RegExp(`\\b${de}\\b`, 'gi'), (m) => (m[0] === m[0].toUpperCase() ? maiuscula(para) : para));
  }
  const titulo = g1 ? cortar(g1.titulo.replace(/\s*[-|:]\s*(veja|entenda|v[íi]deo).*$/i, ''), 130) : `A economia ${dia}`;
  return [
    '✍️ <b>SUA COLUNA PRONTA</b>',
    '<i>Rascunho montado sem IA com os dados de hoje. Confira os números e ajuste o tom antes de publicar.</i>',
    '',
    `<b>${esc(titulo)}</b>`,
    '',
    esc(texto),
    '',
    `<i>${esc(E.assinatura || '')}</i>`,
  ].join('\n');
}

// ------------------------------------------------------------ pedido para o Claude (análise aprofundada)
// Arquivo de texto que o Henrique encaminha ao projeto "Coluna de Economia" no Claude dele (assinatura, sem
// custo de API). As regras da coluna ficam nas instruções do projeto (coluna/INSTRUCOES-CLAUDE.md); aqui vão
// só os dados do dia, completos (com o resumo de cada veículo e os links).
function pedidoClaude({ notic, merc, ag }) {
  const L = [];
  L.push(`PEDIDO DA COLUNA DE ECONOMIA · ${nomeDia(hoje)}, ${dataBR(hoje)}`);
  L.push('Escreva a coluna de hoje seguindo as instruções do projeto. Use só os dados abaixo (ou busque na web e cite a fonte).');
  L.push('', '=== MERCADO (por volta das ' + hora(agora.getTime()) + ') ===');
  L.push(...merc.linhas.map((l) => limpar(l)));
  if (merc.dados?.Selic && merc.dados?.IPCA?.valor != null) {
    const real = ((1 + merc.dados.Selic / 100) / (1 + merc.dados.IPCA.valor / 100) - 1) * 100;
    L.push(`Juro real (Selic descontada a inflação de 12 meses): ${num(real, 1)}%`);
  }
  if (merc.foc?.linhas.length) {
    L.push('', `=== BOLETIM FOCUS (${dataBR(merc.foc.data)}; seta = mudança em 1 semana) ===`, ...merc.foc.linhas);
    if (merc.foc.mudancas.length) L.push('Mudanças relevantes: ' + merc.foc.mudancas.join('; '));
  }
  const fortes = merc.ganchos.filter((g) => !/Focus/.test(g)); // as do Focus já estão acima
  if (fortes.length) L.push('', '=== MOVIMENTOS FORTES HOJE ===', ...fortes.map((g) => `- ${g}`));
  L.push('', '=== NOTÍCIAS MAIS REPERCUTIDAS (da mais para a menos repercutida) ===');
  notic.grupos.slice(0, 8).forEach((g, n) => {
    L.push('', `${n + 1}. ${g.titulo}  [${g.veiculos.length} veículo${g.veiculos.length > 1 ? 's' : ''}: ${g.veiculos.join(', ')}]`);
    const vistos = new Set();
    for (const i of g.itens) {
      if (vistos.has(i.veiculo) || vistos.size >= 5) continue;
      vistos.add(i.veiculo);
      const r = limpar(i.resumo || '');
      L.push(`   - ${i.veiculo}: "${i.titulo}"${r && !r.startsWith(i.titulo.slice(0, 30)) ? ` — ${r}` : ''}`, `     ${i.link}`);
    }
  });
  const agTxt = ag.map((i) => `- ${nomeDia(i.dia)} ${dataBR(i.dia)}${i.hora ? ' ' + i.hora : ''}: ${limpar(i.texto)}`);
  if (agTxt.length) L.push('', '=== AGENDA (próximos 7 dias) ===', ...agTxt.slice(0, 25));
  return L.join('\n');
}

function mensagens({ notic, merc, ag }) {
  const titulo = `📊 <b>COLUNA DE ECONOMIA · ${nomeDia(hoje)}, ${dataBR(hoje)}</b>`;

  const m1 = [titulo, '', '<b>MERCADO</b> <i>(' + hora(agora.getTime()) + ')</i>'];
  if (merc.linhas.length) m1.push(...merc.linhas);
  else m1.push('Cotações indisponíveis agora.');
  if (merc.foc?.linhas.length) {
    m1.push('', `<b>Focus</b> <i>(previsões do mercado, ${dataBR(merc.foc.data)}; seta = mudança em 1 semana)</i>`);
    m1.push(...merc.foc.linhas.map(esc));
  }
  m1.push('', sugestao(notic.grupos, merc, ag));

  const m2 = [`📰 <b>NOTÍCIAS MAIS REPERCUTIDAS</b> <i>(últimas ${HORAS}h)</i>`, ''];
  const top = notic.grupos.slice(0, MAX_NOTICIAS);
  if (!top.length) m2.push('Nenhuma notícia de economia encontrada.');
  top.forEach((g, n) => {
    const qt = g.veiculos.length > 1 ? ` <i>(${g.veiculos.length} veículos)</i>` : '';
    m2.push(`${n + 1}. <b>${esc(cortar(g.titulo, 160))}</b>${qt}\n    ${linkVeiculos(g)}`);
  });
  if (notic.falhas.length) m2.push('', `<i>Fontes fora do ar agora: ${esc(notic.falhas.map((f) => f.split(' (')[0]).join(', '))}</i>`);

  const m3 = ['🗓 <b>AGENDA ECONÔMICA (próximos 7 dias)</b>', ''];
  if (!ag.length) m3.push('Nada encontrado nas fontes da agenda.');
  let diaAtual = '';
  for (const i of ag) {
    if (i.dia !== diaAtual) {
      diaAtual = i.dia;
      m3.push(`${m3.length > 2 ? '\n' : ''}<b>${nomeDia(i.dia)}, ${dataBR(i.dia)}</b>`);
    }
    m3.push(`• ${i.hora ? i.hora + ' · ' : ''}${i.texto}`);
  }
  return [m1.join('\n'), m2.join('\n'), m3.join('\n'), redigirColuna({ notic, merc, ag })];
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
  const chats = ups.map((u) => (u.message || u.channel_post || u.my_chat_member || {}).chat).filter(Boolean);
  if (!chats.length)
    throw new Error('Não achei conversa com o robô. Abra o robô no Telegram, toque em Iniciar (ou mande /start) e rode de novo.');
  const c = chats[chats.length - 1];
  console.log(`\n>>> Conversa encontrada: "${c.title || c.first_name || ''}". Salve o secret COLUNA_CHAT_ID com o valor: ${c.id}\n`);
  return String(c.id);
}

// divide mensagens maiores que o limite do Telegram (4096) nas quebras de linha
function partes(txt, max = 3900) {
  const out = [];
  let atual = '';
  for (const linha of txt.split('\n')) {
    if ((atual + '\n' + linha).length > max) {
      out.push(atual);
      atual = linha;
    } else atual = atual ? atual + '\n' + linha : linha;
  }
  if (atual) out.push(atual);
  return out;
}

// ------------------------------------------------------------ principal

async function main() {
  const [notic, merc, ag] = await Promise.all([noticias(), mercado(), agenda()]);
  const msgs = mensagens({ notic, merc, ag });
  const pedido = pedidoClaude({ notic, merc, ag });
  if (PEDIDO_EDICAO) {
    // edição automática: o Claude que escreve a edição lê este arquivo e escreve a coluna (coluna/INSTRUCOES-EDITAL.md)
    mkdirSync(dirname(resolve(PEDIDO_EDICAO)), { recursive: true });
    writeFileSync(PEDIDO_EDICAO, pedido.replace(/^Escreva a coluna de hoje.*$/m, 'Dados para a coluna de economia de Henrique Neves na edição do dia. Siga coluna/INSTRUCOES-EDITAL.md.') + '\n');
    console.log(`Pedido da coluna gravado em ${PEDIDO_EDICAO} (${notic.grupos.length} assuntos, ${pedido.length} caracteres).`);
    return;
  }
  if (SECO) {
    console.log('\n' + msgs.join('\n\n────────────────────\n\n'));
    console.log(`\n────────────────────\nARQUIVO PARA O CLAUDE (${pedido.length} caracteres):\n\n${pedido}`);
    return;
  }
  if (!TOKEN) throw new Error('Falta o secret COLUNA_TELEGRAM_TOKEN.');
  if (!CHAT) {
    CHAT = await descobrirConversa();
    msgs[0] += `\n\n<i>Primeira vez: salve no GitHub o secret COLUNA_CHAT_ID = ${esc(CHAT)}</i>`;
  }
  for (const m of msgs)
    for (const p of partes(m)) await telegram('sendMessage', { chat_id: CHAT, text: p, parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  // o arquivo para a análise aprofundada no Claude
  const form = new FormData();
  form.append('chat_id', CHAT);
  form.append('caption', '🧠 Análise aprofundada: encaminhe este arquivo ao projeto "Coluna de Economia" no Claude e receba a coluna com análise crítica do dia.');
  form.append('document', new Blob([pedido], { type: 'text/plain' }), `pedido-coluna-${hoje}.txt`);
  const r = await fetch(`https://api.telegram.org/bot${TOKEN}/sendDocument`, { method: 'POST', body: form, signal: AbortSignal.timeout(30000) });
  const j = await r.json();
  if (!j.ok) console.log(`Aviso: não consegui mandar o arquivo do Claude (${j.description}).`);
  console.log(`Enviado: ${msgs.length} mensagens${j.ok ? ' + arquivo do Claude' : ''}.`);
}

// usado também pelo radar de economia (radar-economia/radar-eco.mjs): só roda sozinho quando chamado direto
export { noticias, mercado, linkVeiculos, esc, cortar, partes, hora, RE_PAUTA, limpar, baixar, campo, montarRegex };
if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  main().catch((e) => {
    console.error('ERRO:', e.message);
    process.exit(1);
  });
