// Cloudflare Pages Function: /api/cotacoes
// Busca séries oficiais do Banco Central (SGS) e as expectativas do Boletim Focus (Olinda), guarda em cache
// e, se a fonte cair, devolve o último valor conhecido marcado como atrasado. Nunca devolve número inventado.
// A lista de nomes e descrições das páginas fica em src/lib/mercado.ts (mesmos ids).
//
// Campos de cada série:
//   freq  'd' diária | 'm' mensal          var  'pct' variação % | 'pp' diferença em pontos percentuais
//   mudou true: compara com o último valor DIFERENTE (Selic, CDI: só mudam em reunião do Copom)
//   escala divide o valor (reservas em US$ milhões -> bilhões)   acum12 soma 12 meses de uma taxa mensal
//   topo  aparece na faixa de cotações do alto do site

const SERIES = {
  // Moedas
  dolar: { serie: 1, freq: 'd', var: 'pct', nome: 'Dólar', pre: 'R$ ', casas: 4, topo: true },
  euro: { serie: 21619, freq: 'd', var: 'pct', nome: 'Euro', pre: 'R$ ', casas: 4, topo: true },
  libra: { serie: 21623, freq: 'd', var: 'pct', nome: 'Libra', pre: 'R$ ', casas: 4, topo: true },
  iene: { serie: 21621, freq: 'd', var: 'pct', nome: 'Iene', pre: 'R$ ', casas: 4 },
  // Juros
  selic: { serie: 432, freq: 'd', var: 'pp', mudou: true, nome: 'Selic', suf: '% a.a.', casas: 2, topo: true },
  cdi: { serie: 4389, freq: 'd', var: 'pp', mudou: true, nome: 'CDI', suf: '% a.a.', casas: 2, topo: true },
  poupanca: { serie: 195, freq: 'd', var: 'pp', nome: 'Poupança', suf: '% a.m.', casas: 4 },
  tr: { serie: 226, freq: 'd', var: 'pp', nome: 'TR', suf: '% a.m.', casas: 4 },
  // Inflação
  ipca: { serie: 13522, freq: 'm', var: 'pp', nome: 'IPCA 12 meses', suf: '%', casas: 2, topo: true },
  ipca_mes: { serie: 433, freq: 'm', var: 'pp', nome: 'IPCA do mês', suf: '%', casas: 2 },
  ipca15: { serie: 7478, freq: 'm', var: 'pp', nome: 'IPCA-15', suf: '%', casas: 2 },
  igpm: { serie: 189, freq: 'm', var: 'pp', acum12: true, nome: 'IGP-M 12 meses', suf: '%', casas: 2, topo: true },
  igpm_mes: { serie: 189, freq: 'm', var: 'pp', nome: 'IGP-M do mês', suf: '%', casas: 2 },
  inpc: { serie: 188, freq: 'm', var: 'pp', nome: 'INPC do mês', suf: '%', casas: 2 },
  // Atividade, emprego e contas públicas
  desemprego: { serie: 24369, freq: 'm', var: 'pp', nome: 'Desemprego', suf: '%', casas: 1, topo: true },
  ibcbr: { serie: 24364, freq: 'm', var: 'pct', nome: 'IBC-Br', casas: 2 },
  pib12: { serie: 4382, freq: 'm', var: 'pct', escala: 1e6, nome: 'PIB 12 meses', pre: 'R$ ', suf: 'tri', casas: 2 },
  divida: { serie: 4513, freq: 'm', var: 'pp', nome: 'Dívida líquida', suf: '% do PIB', casas: 1 },
  reservas: { serie: 13621, freq: 'd', var: 'pct', escala: 1e3, nome: 'Reservas', pre: 'US$ ', suf: 'bi', casas: 1 },
  icbr: { serie: 27574, freq: 'm', var: 'pct', nome: 'Commodities (IC-Br)', casas: 2 },
};
const FOCUS = [
  ['IPCA', 'IPCA', '%', 2],
  ['Selic', 'Selic', '% a.a.', 2],
  ['PIB Total', 'PIB', '%', 2],
  ['Câmbio', 'Dólar', 'R$', 2],
];
// períodos do gráfico. O SGS só aceita até 10 anos por pedido nas séries diárias (por isso 3640 dias).
// 5D: busca 12 dias e fica com os 5 últimos pregões. ANO: desde 1º de janeiro.
const DIAS = { '5D': 12, '1M': 31, '6M': 183, 'ANO': 0, '1A': 366, '5A': 1827, '10A': 3640, '20A': 7305 };
const diasDoPeriodo = (p) => (p === 'ANO' ? Math.ceil((hojeSP() - Date.UTC(hojeSP().getUTCFullYear(), 0, 1)) / 864e5) + 1 : DIAS[p]);
const FRESCO = 30 * 60; // 30 min
const RESERVA = 14 * 24 * 3600; // 14 dias
const FONTE = 'Banco Central do Brasil (SGS e Boletim Focus)';

const br = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
const iso = (s) => { const [d, m, a] = s.split('/'); return `${a}-${m}-${d}`; };
function hojeSP() { const d = new Date(Date.now() - 3 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }

async function aos4(lista, fn) {
  const out = new Array(lista.length);
  let i = 0;
  await Promise.all(Array.from({ length: 4 }, async () => { while (i < lista.length) { const k = i++; out[k] = await fn(lista[k]); } }));
  return out;
}

// u pode ser uma função da tentativa (0, 1, 2...): o servidor do BC às vezes "prende" um endereço respondendo
// 304 sem os dados; com outra data de início ele responde normal
async function pegarJson(u, tentativas = 4) {
  let j, erro;
  for (let t = 0; t < tentativas && !j; t++) {
    try {
      const r = await fetch(typeof u === 'function' ? u(t) : u, { headers: { Accept: 'application/json', 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'Accept-Language': 'pt-BR,pt;q=0.9' }, cf: { cacheTtl: 900 } });
      if (!r.ok) throw new Error('BCB ' + r.status);
      j = await r.json();
    } catch (e) { erro = e; if (t < tentativas - 1) await new Promise((ok) => setTimeout(ok, 600 * (t + 1))); }
  }
  if (!j) throw erro;
  return j;
}

async function buscaSerie(cfg, dias, tentativas = 4) {
  const fim = hojeSP();
  // séries mensais precisam de janela maior para ter pontos; o acumulado de 12 meses, de mais 12 meses antes
  const janela = Math.max(dias, cfg.freq === 'm' ? 400 : 0) + (cfg.acum12 ? 400 : 0);
  const ini = (t) => new Date(fim.getTime() - (janela + t) * 864e5);
  const j = await pegarJson((t) => `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${cfg.serie}/dados?formato=json&dataInicial=${br(ini(t))}&dataFinal=${br(fim)}`, tentativas);
  if (!Array.isArray(j)) throw new Error('resposta inesperada');
  const hoje = fim.toISOString().slice(0, 10);
  let pts = j.map((p) => ({ d: iso(p.data), v: parseFloat(p.valor) / (cfg.escala || 1) }))
    .filter((p) => Number.isFinite(p.v) && p.d <= hoje)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
  if (cfg.acum12) {
    // acumulado em 12 meses: (1+m1)(1+m2)...(1+m12) - 1
    const out = [];
    for (let i = 11; i < pts.length; i++) {
      let f = 1;
      for (let k = i - 11; k <= i; k++) f *= 1 + pts[k].v / 100;
      out.push({ d: pts[i].d, v: +((f - 1) * 100).toFixed(4) });
    }
    const corte = new Date(fim.getTime() - Math.max(dias, 400) * 864e5).toISOString().slice(0, 10);
    pts = out.filter((p) => p.d >= corte);
  }
  return pts;
}

function resumo(id, cfg, pts) {
  if (!pts.length) return { id, ok: false };
  const ult = pts[pts.length - 1];
  let ant = null, desde = null;
  if (cfg.mudou) { for (let i = pts.length - 2; i >= 0; i--) if (pts[i].v !== ult.v) { ant = pts[i]; desde = pts[i + 1].d; break; } }
  else { ant = pts[pts.length - 2] || null; desde = ant ? ant.d : null; }
  let variacao = null;
  const unidade = cfg.var === 'pct' ? '%' : 'p.p.';
  if (ant) variacao = cfg.var === 'pct' ? (ult.v / ant.v - 1) * 100 : ult.v - ant.v;
  // mini-gráfico: até 30 pontos mais recentes
  const passo = Math.max(1, Math.floor(pts.length / 30));
  const serie = pts.filter((_, i) => (pts.length - 1 - i) % passo === 0).slice(-30).map((p) => p.v);
  return {
    id, ok: true, nome: cfg.nome, valor: ult.v, data: ult.d, casas: cfg.casas, pre: cfg.pre || '', suf: cfg.suf || '',
    tipo: cfg.var === 'pct' ? 'moeda' : 'taxa', freq: cfg.freq, mudou: !!cfg.mudou, topo: !!cfg.topo, variacao, unidade, desde, serie,
  };
}

// Boletim Focus: mediana das projeções do mercado para este ano e o próximo, com a da semana anterior.
// O servidor do Focus (Olinda) recusa a Cloudflare (403): o GitHub busca todo dia e grava public/dados/focus.json
// (workflow focus.yml, que usa esta mesma função); aqui, se a busca direta falhar, lê esse arquivo.
export async function buscaFocus() {
  const ano = hojeSP().getUTCFullYear();
  const filtro = `(${FOCUS.map(([k]) => `Indicador eq '${k}'`).join(' or ')}) and baseCalculo eq 0 and (DataReferencia eq '${ano}' or DataReferencia eq '${ano + 1}')`;
  const u = `https://olinda.bcb.gov.br/olinda/servico/Expectativas/versao/v1/odata/ExpectativasMercadoAnuais?$top=160&$format=json&$orderby=Data%20desc&$select=Indicador,Data,DataReferencia,Mediana,numeroRespondentes&$filter=${encodeURIComponent(filtro)}`;
  const j = await pegarJson(u);
  const linhas = Array.isArray(j?.value) ? j.value : [];
  const out = [];
  for (const [k, nome, suf, casas] of FOCUS) {
    for (const a of [ano, ano + 1]) {
      const v = linhas.filter((l) => l.Indicador === k && String(l.DataReferencia) === String(a)).sort((x, y) => (x.Data < y.Data ? 1 : -1));
      if (!v.length) continue;
      // (a série tem um ponto por dia útil: "semana anterior" = 7 dias antes ou mais)
      const atual = v[0];
      const semana = new Date(Date.parse(atual.Data) - 7 * 864e5).toISOString().slice(0, 10);
      const ant = v.find((l) => l.Data <= semana);
      out.push({ indicador: nome, ano: a, mediana: atual.Mediana, anterior: ant ? ant.Mediana : null, data: atual.Data, respondentes: atual.numeroRespondentes, suf, casas });
    }
  }
  return out;
}

// ---- Cópia feita pelo GitHub (workflow cotacoes.yml) ----
// O Banco Central também passou a recusar a Cloudflare nas séries (SGS), como já fazia no Focus.
// O GitHub busca e grava public/dados/cotacoes.json (resumo de todas) e public/dados/series/<id>.json
// (até 10 anos de pontos, para os gráficos). Aqui, se a busca direta falhar, o site usa essas cópias.
export const IDS = Object.keys(SERIES);
const DIAS_RESUMO = (cfg) => (cfg.freq === 'm' ? 900 : cfg.var === 'pct' ? 45 : 400);
export async function buscaResumos() {
  return aos4(Object.entries(SERIES), async ([k, cfg]) => {
    try { return resumo(k, cfg, await buscaSerie(cfg, DIAS_RESUMO(cfg))); } catch { return { id: k, ok: false }; }
  });
}
export async function buscaHistorico(id) { return buscaSerie(SERIES[id], 3640); }
async function arquivo(context, request, caminho) {
  try {
    const r = await context.env.ASSETS.fetch(new Request(new URL(caminho, request.url)));
    return r.ok ? await r.json() : null;
  } catch { return null; }
}

async function comCache(request, chave, ctx, produzir) {
  const cache = caches.default;
  const kF = new Request(new URL(`/__cache/f/${chave}`, request.url));
  const kR = new Request(new URL(`/__cache/r/${chave}`, request.url));
  const hit = await cache.match(kF);
  if (hit) return hit.json();
  try {
    const dados = await produzir();
    // resposta incompleta (o BC falhou em alguma série): completa com a última cópia boa, marcada como atrasada
    if (dados.parcial && Array.isArray(dados.itens)) {
      const res = await cache.match(kR);
      if (res) {
        const velho = await res.json();
        const porId = new Map((velho.itens || []).filter((i) => i.ok).map((i) => [i.id, i]));
        dados.itens = dados.itens.map((i) => (i.ok || !porId.has(i.id) ? i : { ...porId.get(i.id), atrasado: true }));
        if (!dados.focus?.length && velho.focus?.length) dados.focus = velho.focus;
      }
    }
    const corpo = JSON.stringify(dados);
    const ttl = dados.parcial ? 120 : FRESCO;
    ctx.waitUntil(Promise.all([
      cache.put(kF, new Response(corpo, { headers: { 'Cache-Control': `max-age=${ttl}` } })),
      ...(dados.parcial ? [] : [cache.put(kR, new Response(corpo, { headers: { 'Cache-Control': `max-age=${RESERVA}` } }))]),
    ]));
    return dados;
  } catch (e) {
    const res = await cache.match(kR);
    if (res) { const d = await res.json(); d.atrasado = true; return d; }
    throw e;
  }
}

export async function onRequestGet(context) {
  const { request } = context;
  const p = new URL(request.url).searchParams;
  const id = p.get('id');
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'Access-Control-Allow-Origin': '*' };
  try {
    if (id) {
      const cfg = SERIES[id];
      if (!cfg) return new Response(JSON.stringify({ erro: 'série desconhecida' }), { status: 404, headers });
      const periodo = p.get('periodo') in DIAS ? p.get('periodo') : cfg.freq === 'm' ? '5A' : '1M';
      const dados = await comCache(request, `v3-${id}-${periodo}`, context, async () => {
        const dias = diasDoPeriodo(periodo);
        let pts;
        try { pts = await buscaSerie(cfg, dias, 2); } catch (e) {
          const f = await arquivo(context, request, `/dados/series/${id}.json`);
          if (!Array.isArray(f?.pontos) || !f.pontos.length) throw e;
          pts = f.pontos;
        }
        // séries mensais e o IGP-M acumulado buscam janela maior: corta no período pedido
        const corte = new Date(hojeSP().getTime() - (dias - 1) * 864e5).toISOString().slice(0, 10);
        if (periodo === '5D') pts = pts.slice(-5);
        else if (cfg.freq !== 'm') pts = pts.filter((q) => q.d >= corte);
        else { const c = pts.filter((q) => q.d >= corte); if (c.length >= 2) pts = c; }
        return { ...resumo(id, cfg, pts), pontos: pts, periodo, fonte: FONTE, atualizado: new Date().toISOString() };
      });
      return new Response(JSON.stringify(dados), { headers });
    }
    let focusErro = '';
    const dados = await comCache(request, 'v2-todos', context, async () => {
      // o BC recusando, cada série gastaria 4 tentativas (e a Cloudflare limita os pedidos por visita):
      // testa com um pedido só e, se falhar, vai direto para a cópia do GitHub
      const vivo = await buscaSerie(SERIES.dolar, 45, 1).then(() => true, () => false);
      const copia = await arquivo(context, request, '/dados/cotacoes.json');
      const [itensVivos, focus] = await Promise.all([
        vivo ? buscaResumos() : Promise.resolve(IDS.map((id) => ({ id, ok: false }))),
        (vivo ? buscaFocus() : Promise.reject(new Error('BCB recusou'))).catch(async (e) => {
          const f = await arquivo(context, request, '/dados/focus.json');
          if (Array.isArray(f?.focus) && f.focus.length) return f.focus;
          focusErro = String(e?.message || e).slice(0, 200);
          return [];
        }),
      ]);
      const daCopia = new Map((copia?.itens || []).filter((i) => i.ok).map((i) => [i.id, i]));
      const itens = itensVivos.map((i) => (i.ok || !daCopia.has(i.id) ? i : daCopia.get(i.id)));
      if (!itens.some((i) => i.ok)) throw new Error('fonte indisponível');
      const parcial = itens.some((i) => !i.ok) || !focus.length;
      return { itens, focus, ...(focusErro ? { focusErro } : {}), ...(parcial ? { parcial: true } : {}), fonte: FONTE, atualizado: new Date().toISOString() };
    });
    return new Response(JSON.stringify(dados), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ erro: 'Dados indisponíveis no momento.', itens: [] }), { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
}
