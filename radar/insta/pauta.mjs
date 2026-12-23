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
  if (tipo === 'regional') return 'rio'; // fontes do Rio (23/12): bairro, município, via, órgão daqui
  if (/vaticannews/.test(url)) return 'religiao';
  if (/camara\.leg|senado\.leg|\/politica|\/poder\/|sections\/politica/.test(url)) return 'politica';
  if (/\/economia|\/mercado\//.test(url)) return 'economia'; // Valor e InfoMoney falam de tudo: editoria pelo assunto
  if (/\/mundo|\/rss\/g1\/mundo/.test(url) || tipo === 'internacional') return 'mundo';
  if (/rio-de-janeiro/.test(url)) return 'rio';
  if (/jota\.info/.test(url)) return 'direito';
  return 'geral';
}

const espera = (ms) => new Promise((ok) => setTimeout(ok, ms));
async function baixar(url, tentativa = 1) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  // o Google Notícias recusa (429) quando várias buscas saem no mesmo segundo: espera e tenta de novo
  if ((r.status === 429 || r.status === 503) && tentativa <= 3) {
    await espera(tentativa * 4000);
    return baixar(url, tentativa + 1);
  }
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
const JANELA_SERVICO_H = 72; // horas a mais de janela para as fontes de serviço/nicho, que publicam pouco (23/12)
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
// termômetro de pauta própria (fontes.json, pedido do Henrique em 23/12): mede o "cunho UERJ" — injustiça concreta,
// com gente de verdade, numa comunidade com nome, e com serviço ao leitor. É o que o post de 15/12 tinha e os outros 70 não.
// data em português (o feed do STJ manda "Qua, dez 23 2026 10:11:00", que o Date.parse não entende e descartava o item)
const MES_PT = { jan: 'Jan', fev: 'Feb', mar: 'Mar', abr: 'Apr', mai: 'May', jun: 'Jun', jul: 'Jul', ago: 'Aug', set: 'Sep', out: 'Oct', nov: 'Nov', dez: 'Dec' };
export function dataDe(texto = '') {
  const t = Date.parse(texto);
  if (Number.isFinite(t)) return t;
  const m = texto.match(/(\d{1,2})\s+de\s+([a-zç]{3,})|([a-zç]{3,})\.?\s+(\d{1,2})\s+(\d{4})/i);
  if (!m) return null;
  const traduzido = texto
    .replace(/^\s*[a-zç]{3}[a-zç]*,\s*/i, '') // tira o dia da semana (Qua, Seg...)
    .replace(/\b([a-zç]{3})[a-zç]*\.?\b/i, (s, abrev) => MES_PT[abrev.toLowerCase()] || s);
  const t2 = Date.parse(/[+-]\d{2}:?\d{2}|z$/i.test(traduzido) ? traduzido : `${traduzido} -0300`);
  return Number.isFinite(t2) ? t2 : null;
}
const itensServico = (lista = [], cat) => itensPolemica(lista, 0).map((x) => ({ ...x, cat }));
const SERVICO = [
  ...itensServico(CONFIG.servico_direito, 'direito'),
  ...itensServico(CONFIG.servico_vitima, 'vitima'),
  ...itensServico(CONFIG.servico_comunidade, 'comunidade'),
];
export function servicoDe(texto) {
  return SERVICO.filter((x) => x.re.test(texto));
}
const RE_DIREITO = montarRegex(['stf', 'supremo', 'stj', 'tse', 'tst', 'pgr', 'moraes', 'zanin', 'dino', 'fachin', 'barroso', 'gilmar', 'mendonça', 'fux', 'cármen', 'liminar', 'julgament*', 'ministro relator', 'habeas', 'adi', 'adpf', 'inquérito', 'denúncia', 'condena*', 'absolv*']);
const RE_RELIGIAO = montarRegex(['papa', 'leão xiv', 'vaticano', 'igreja', 'cnbb', 'bispo*', 'cardeal', 'pope', 'vatican']);
const RE_RIO = montarRegex(['rio de janeiro', 'alerj', 'prefeitura do rio', 'governo do rio', 'baixada fluminense', 'niterói', 'maré', 'cavaliere', 'eduardo paes', 'douglas ruas', 'cláudio castro']);
// RADAR DO RIO (pedido do Henrique, 23/12): "alguém assaltou essa loja no Rio", "operação em tal lugar", "ruas fechadas",
// "tumulto". Notícia de bairro com nome viraliza mais que notícia nacional, porque não disputa com a Folha e o G1.
const expandir = (lista = []) => lista.flatMap((p) => p.split('/'));
const RE_RIO_LUGAR = montarRegex(expandir(CONFIG.rio_lugar)); // lugar com nome: bairro, município, via, órgão, hospital
const RE_RIO_GERAL = montarRegex(expandir(CONFIG.rio_geral)); // o Rio inteiro: menos específico, vale menos
const RE_RIO_FATO = montarRegex(expandir(CONFIG.rio_fato)); // o que aconteceu de concreto
const RE_FORA_ESTADO = montarRegex(expandir(CONFIG.fora_estado)); // Avenida Brasil em Anápolis, São Gonçalo do Amarante...
// a lista "fora" das fontes do Rio não pode usar nome de time: Flamengo, Botafogo e Fluminense também são bairros daqui
const RE_FORA_REGIONAL = montarRegex(expandir(CONFIG.fora_regional));
const doRio = (i) => {
  const t = `${i.titulo} ${i.resumo}`;
  return (RE_RIO_LUGAR.test(t) || RE_RIO_GERAL.test(t)) && !RE_FORA_ESTADO.test(i.titulo) && !RE_FORA_REGIONAL.test(i.titulo);
};
// países e gentílicos: usado só pela nota de pauta própria, para não escolher notícia de fora como serviço ao leitor
const RE_ESTRANGEIRO = montarRegex(['alemã*', 'alemanha', 'americano*', 'americana*', 'argentin*', 'britânic*', 'chines*', 'china', 'coreano*', 'espanhol*', 'eua', 'estados unidos', 'europeu*', 'europeia*', 'francês', 'francesa*', 'holandês', 'indiano*', 'israelense*', 'italian*', 'japonês', 'japonesa*', 'mexican*', 'nigerian*', 'norte-americano*', 'palestin*', 'português', 'portuguesa*', 'russo*', 'russa*', 'rússia', 'sírio*', 'síria', 'ucranian*', 'ucrânia', 'venezuelan*', 'bruxelas', 'londres', 'nova york', 'paris', 'pequim', 'washington']);
const RE_MUNDO = montarRegex(['trump', 'eua', 'estados unidos', 'casa branca', 'ucrânia', 'rússia', 'putin', 'china', 'xi', 'israel', 'gaza', 'irã', 'hamas', 'fed', 'europa', 'europeu', 'otan', 'onu', 'chile', 'argentina', 'milei', 'venezuela', 'taiwan', 'japão', 'alemanha', 'frança', 'reino unido']);
const RE_ECONOMIA = montarRegex(['dólar', 'ibovespa', 'bolsa*', 'selic', 'copom', 'juros', 'inflação', 'ipca', 'pib', 'balanço', 'lucro', 'petrobras', 'banco central', 'fazenda', 'haddad', 'orçamento', 'fiscal', 'imposto*', 'tribut*', 'mercado', 'ações', 'empresa*']);

// TEMAS DO RIO (pedido do Henrique, 23/12): as notícias do Rio não podem ser quatro tiroteios. Uma de crime, uma de
// saneamento, uma de dinheiro público, uma de consumidor: assuntos diferentes, porque são poucas matérias por edição.
// O tema sai do TÍTULO (o resumo de alguns veículos traz as outras manchetes do dia e bagunçava a conta).
const TEMAS_RIO = [
  ['crime', /tiro|balead|assalt|roub|furt|facç|tráfic|operaç[ãa]o|apreend|pres[oa]s?|prisão|homicíd|milíci|violência|agress|feminic|execu|sequestr|invas|crime/i],
  ['saneamento', /água|esgoto|lixo|coleta|resíduo|sem luz|energia|apagão|alagament|enchente|cratera|buraco|vazament|infiltra|desabament|mau cheiro|poluiç/i],
  ['transporte', /interdit|bloquei|trânsito|pista|rua fechada|via fechada|acidente|atropel|ônibus|trem|supervia|metrô|brt|barcas|voo|engarrafa|capot|tomb|passagem de nível/i],
  ['dinheiro', /licitaç|contrato|repasse|verba|milhõe|bilhõe|orçament|dívida|desconto|folha|servidor|revog|superfatur|irregularidad|fraude|desvio|improbidad|imposto|taxa/i],
  ['consumidor', /procon|indeniz|tem direito|golpe|multa|liminar|defensoria|cobrança|consumidor|conta de luz|plano de saúde|tarifa|reajuste/i],
  ['saude', /hospital|upa|posto de saúde|médic|paciente|fila|escola|creche|aula|uerj|ufrj|uff|alun|professor|vacina|surto|dengue|remédi/i],
];
export const temaDoRio = (g) => {
  const titulo = g.itens ? g.itens.map((i) => i.titulo).join(' ') : String(g);
  return TEMAS_RIO.find(([, re]) => re.test(titulo))?.[0] || 'outros';
};
// devolve as melhores notícias do Rio com UM assunto de cada: a de maior nota em cada tema, por ordem de nota.
// Se não houver temas suficientes num dia fraco, completa com as melhores que sobraram (nunca repete notícia).
export function quatroDoRio(grupos, quantas = 4, notaMinima = 8) {
  const fila = grupos
    .filter((g) => (g.notaRio || 0) >= notaMinima)
    .sort((a, b) => b.notaRio - a.notaRio || a.fontes.length - b.fontes.length);
  const escolhidas = [];
  const temasUsados = new Set();
  for (const g of fila) {
    const tema = temaDoRio(g);
    if (temasUsados.has(tema)) continue;
    temasUsados.add(tema);
    escolhidas.push(g);
    if (escolhidas.length === quantas) return escolhidas;
  }
  for (const g of fila) {
    if (escolhidas.includes(g)) continue;
    escolhidas.push(g);
    if (escolhidas.length === quantas) break;
  }
  return escolhidas;
}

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
    CONFIG.fontes.map(async (f, n) => {
      try {
        // uma busca do Google por vez (elas são o mesmo servidor): evita o 429
        if (f.url.includes('news.google.com')) await espera(n * 1500);
        const xml = await baixar(f.url);
        const blocos = xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || [];
        return blocos.map((b) => {
          let titulo = limpar(campo(b, 'title')).replace(/^(\s*(Vídeo|Áudio|Ao vivo|VÍDEOS?):\s*)+/i, '').trim();
          if (f.url.includes('news.google.com')) titulo = titulo.replace(/\s+-\s+[^-]+$/, '');
          const t = dataDe(limpar(campo(b, 'pubDate', 'published', 'updated', 'dc:date')));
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
    // fonte de serviço (STJ, TST, Procon, investigativo) publica poucas vezes por dia, e a pauta dela não estraga em
    // 14 horas: "quem tem direito ao adicional" vale a semana inteira. Por isso ela tem uma janela maior (23/12).
    .filter((i) => i.titulo && i.link && i.t && i.t >= (i.tipo === 'servico' ? janela.desde - JANELA_SERVICO_H * 3600e3 : janela.desde) && i.t <= janela.ate + 600e3)
    .filter((i) => !vistos.has(i.link) && vistos.add(i.link))
    .filter((i) => !/patrocinado|publieditorial|conteudo-de-marca/i.test(i.link))
    // fonte do Rio não passa pelo filtro político (ele barrava "assalto na loja"): passa pelo filtro de LUGAR
    .filter((i) => (i.tipo === 'regional' ? doRio(i) : !RE_FORA.test(i.titulo) && (!i.filtrar || RE_PAUTA.test(`${i.titulo} ${i.resumo}`))));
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
    const texto = `${g.itens.map((i) => i.titulo).join(' ')} ${g.principal.resumo}`;
    const pol = polemicaDe(texto);
    g.polemica = pol.map((x) => x.p);
    g.notaPolemica = Math.min(10, pol.reduce((soma, x) => soma + x.peso, 0));
    g.pontos += g.notaPolemica;
    // pauta própria (23/12): o contrário da conta acima. Ali, quanto mais veículos deram, mais pontos — ou seja, o radar
    // escolhia justamente o que todo mundo já tinha dado. Aqui vale o inverso: pauta que ninguém deu, de fonte de nicho,
    // com serviço ao leitor e gente concreta. Foi o que fez o post da UERJ (15/12) alcançar 97 mil contas.
    const srv = servicoDe(texto);
    g.servico = srv.map((x) => x.p);
    const temFonteServico = g.itens.some((i) => i.tipo === 'servico');
    // "direito" é o que pesa: são frases específicas (quem tem direito, prazo até, nova regra, condenada a indenizar).
    // "vítima" e "comunidade" aparecem em quase todo resumo, então contam uma vez só, como tempero.
    const direito = Math.min(6, srv.filter((x) => x.cat === 'direito').length * 3);
    const vitima = srv.some((x) => x.cat === 'vitima') ? 2 : 0;
    const comunidade = srv.some((x) => x.cat === 'comunidade') ? 2 : 0;
    const exclusiva = g.fontes.length <= 2 ? 2 : g.fontes.length <= 3 ? 1 : 0; // pouca gente deu = pouca concorrência
    // pauta própria serve ao leitor brasileiro: notícia de fora não entra, por mais "direito" que o texto tenha
    // (ex.: "montadoras alemãs ampliam incentivo para demissão voluntária" casava com indenização e rescisão).
    const soLaFora =
      g.editoria === 'mundo' ||
      g.itens.every((i) => i.tipo === 'internacional') ||
      (RE_ESTRANGEIRO.test(g.principal.titulo) && !/\bbrasil|brasileir|lula\b/i.test(texto));
    // sem serviço de verdade e sem fonte de nicho, não é pauta própria: nota zero (senão qualquer notícia grande entraria)
    g.notaServico =
      !soLaFora && (direito >= 3 || temFonteServico)
        ? Math.min(10, direito + vitima + comunidade + (temFonteServico ? 3 : 0) + exclusiva)
        : 0;
    // nota do Rio (23/12): o mesmo raciocínio da pauta própria, só que no mapa. Lugar com nome (Pavuna, Leme, Linha
    // Amarela) + fato concreto (assalto, operação, rua fechada, tumulto, falta d'água) = notícia que o vizinho
    // reconhece e manda no grupo da família. "Rio de Janeiro" solto vale menos: é quase nacional.
    const tituloRio = g.itens.map((i) => i.titulo).join(' ');
    const lugares = [...new Set((tituloRio.toLowerCase().match(new RegExp(RE_RIO_LUGAR.source, 'giu')) || []).map((x) => x.trim()))];
    // o fato vale pelo TÍTULO: o resumo de alguns veículos (O Globo) vem com as outras manchetes do dia e dava
    // "tiroteio" para a notícia da superlua. No resumo o fato ainda conta, mas só como meio ponto de desempate.
    const fatos = [...new Set((tituloRio.toLowerCase().match(new RegExp(RE_RIO_FATO.source, 'giu')) || []).map((x) => x.trim()))];
    const fatoNoResumo = !fatos.length && RE_RIO_FATO.test(g.principal.resumo);
    g.rio = [...lugares.slice(0, 3), ...fatos.slice(0, 3)];
    const temLugar = lugares.length >= 2 ? 4 : lugares.length ? 3 : RE_RIO_GERAL.test(tituloRio) ? 1 : 0;
    const temFato = fatos.length >= 2 ? 4 : fatos.length ? 3 : fatoNoResumo ? 1 : 0;
    const fonteDaqui = g.itens.some((i) => i.tipo === 'regional') ? 2 : 0;
    // só vale como notícia do Rio se tem lugar E (fato concreto ou serviço ao leitor); senão é notícia nacional que
    // por acaso cita o Rio ("Lula vem ao Rio na sexta"), e essa já concorre no bloco das grandes
    g.notaRio =
      temLugar && (fatos.length || direito >= 3)
        ? Math.min(14, temLugar + temFato + vitima + comunidade + fonteDaqui + exclusiva)
        : 0;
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
