// Cloudflare Pages Function: /api/cotacoes
// Busca séries oficiais do Banco Central (SGS), guarda em cache e, se a fonte cair,
// devolve o último valor conhecido marcado como atrasado. Nunca devolve número inventado.

const SERIES = {
  dolar: { serie: 1, tipo: 'moeda', nome: 'Dólar Ptax', pre: 'R$ ', casas: 4 },
  euro: { serie: 21619, tipo: 'moeda', nome: 'Euro', pre: 'R$ ', casas: 4 },
  selic: { serie: 432, tipo: 'taxa', nome: 'Selic', suf: '% a.a.', casas: 2 },
  cdi: { serie: 4389, tipo: 'taxa', nome: 'CDI', suf: '% a.a.', casas: 2 },
  ipca: { serie: 13522, tipo: 'taxa', nome: 'IPCA 12 meses', suf: '%', casas: 2 },
};
const DIAS = { '1M': 31, '6M': 183, '1A': 366 };
const FRESCO = 30 * 60; // 30 min
const RESERVA = 14 * 24 * 3600; // 14 dias

const br = (d) => `${String(d.getUTCDate()).padStart(2, '0')}/${String(d.getUTCMonth() + 1).padStart(2, '0')}/${d.getUTCFullYear()}`;
const iso = (s) => { const [d, m, a] = s.split('/'); return `${a}-${m}-${d}`; };
function hojeSP() { const d = new Date(Date.now() - 3 * 3600e3); return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate())); }

async function buscaSerie(cfg, dias) {
  const fim = hojeSP();
  // séries mensais (IPCA) precisam de janela maior para ter pontos
  const ini = new Date(fim.getTime() - Math.max(dias, cfg.serie === 13522 ? 400 : dias) * 864e5);
  const u = `https://api.bcb.gov.br/dados/serie/bcdata.sgs.${cfg.serie}/dados?formato=json&dataInicial=${br(ini)}&dataFinal=${br(fim)}`;
  let j, erro;
  for (let t = 0; t < 3 && !j; t++) {
    try {
      const r = await fetch(u, { headers: { Accept: 'application/json' }, cf: { cacheTtl: 900 } });
      if (!r.ok) throw new Error('BCB ' + r.status);
      j = await r.json();
    } catch (e) { erro = e; if (t < 2) await new Promise((ok) => setTimeout(ok, 400 * (t + 1))); }
  }
  if (!j) throw erro;
  if (!Array.isArray(j)) throw new Error('resposta inesperada');
  const hoje = fim.toISOString().slice(0, 10);
  return j.map((p) => ({ d: iso(p.data), v: parseFloat(p.valor) }))
    .filter((p) => Number.isFinite(p.v) && p.d <= hoje)
    .sort((a, b) => (a.d < b.d ? -1 : 1));
}

function resumo(id, cfg, pts) {
  if (!pts.length) return { id, ok: false };
  const ult = pts[pts.length - 1];
  let ant = null, desde = null;
  if (cfg.tipo === 'moeda') { ant = pts[pts.length - 2] || null; desde = ant ? ant.d : null; }
  else for (let i = pts.length - 2; i >= 0; i--) if (pts[i].v !== ult.v) { ant = pts[i]; desde = pts[i + 1].d; break; }
  let variacao = null, unidade = cfg.tipo === 'moeda' ? '%' : 'p.p.';
  if (ant) variacao = cfg.tipo === 'moeda' ? (ult.v / ant.v - 1) * 100 : ult.v - ant.v;
  // mini-gráfico: até 30 pontos mais recentes (para taxas diárias, amostra simples)
  const passo = Math.max(1, Math.floor(pts.length / 30));
  const serie = pts.filter((_, i) => (pts.length - 1 - i) % passo === 0).slice(-30).map((p) => p.v);
  return { id, ok: true, nome: cfg.nome, valor: ult.v, data: ult.d, casas: cfg.casas, pre: cfg.pre || '', suf: cfg.suf || '', tipo: cfg.tipo, variacao, unidade, desde, serie };
}

async function comCache(request, chave, ctx, produzir) {
  const cache = caches.default;
  const kF = new Request(new URL(`/__cache/f/${chave}`, request.url));
  const kR = new Request(new URL(`/__cache/r/${chave}`, request.url));
  const hit = await cache.match(kF);
  if (hit) return hit.json();
  try {
    const dados = await produzir();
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
  const periodo = DIAS[p.get('periodo')] ? p.get('periodo') : '1M';
  const headers = { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=600', 'Access-Control-Allow-Origin': '*' };
  try {
    if (id) {
      const cfg = SERIES[id];
      if (!cfg) return new Response(JSON.stringify({ erro: 'série desconhecida' }), { status: 404, headers });
      const dados = await comCache(request, `${id}-${periodo}`, context, async () => {
        const pts = await buscaSerie(cfg, DIAS[periodo]);
        return { ...resumo(id, cfg, pts), pontos: pts, periodo, fonte: 'Banco Central do Brasil (SGS)', atualizado: new Date().toISOString() };
      });
      return new Response(JSON.stringify(dados), { headers });
    }
    const dados = await comCache(request, 'todos', context, async () => {
      const itens = await Promise.all(Object.entries(SERIES).map(async ([k, cfg]) => {
        try { return resumo(k, cfg, await buscaSerie(cfg, cfg.tipo === 'taxa' ? 400 : 45)); } catch { return { id: k, ok: false }; }
      }));
      if (!itens.some((i) => i.ok)) throw new Error('fonte indisponível');
      if (itens.some((i) => !i.ok)) return { itens, parcial: true, fonte: 'Banco Central do Brasil (SGS)', atualizado: new Date().toISOString() };
      return { itens, fonte: 'Banco Central do Brasil (SGS)', atualizado: new Date().toISOString() };
    });
    return new Response(JSON.stringify(dados), { headers });
  } catch (e) {
    return new Response(JSON.stringify({ erro: 'Dados indisponíveis no momento.', itens: [] }), { status: 503, headers: { ...headers, 'Cache-Control': 'no-store' } });
  }
}
