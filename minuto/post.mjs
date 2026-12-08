// POST PRONTO do Minuto The Summit, sem IA: o mesmo molde todo dia, preenchido com as notícias escolhidas.
//   capa (3 opções, até 6 palavras), legenda pronta para colar, 5 hashtags e um texto curto por card (carrossel).
// Tudo vem de frases fixas do config.json (bloco "post") + o que está nas matérias (título, público, valor, data).
// Nada é inventado: se a notícia não traz valor ou data, a frase que usaria esse dado fica de fora.

import { tituloCurto } from './video.mjs';

const NUM = ['', '1️⃣', '2️⃣', '3️⃣', '4️⃣', '5️⃣', '6️⃣'];
const NUM_TXT = ['Zero', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis'];
const SELO = { ajuda: '✅', prejudica: '⚠️', neutro: 'ℹ️' };
const SELO_TXT = { ajuda: '✅ Te ajuda', prejudica: '⚠️ Pesa no bolso', neutro: 'ℹ️ Fica ligado' };
const palavras = (t) => t.split(/\s+/).filter(Boolean).length;
const maiuscula = (s) => (s ? s[0].toUpperCase() + s.slice(1) : s);
const titulo = (g) => tituloCurto(g.titulo.replace(/\s*[|–-]\s*[^|–-]{2,30}$/, ''));

// corta em até n palavras sem deixar preposição pendurada no fim
function ate(t, n) {
  const w = t.split(/\s+/);
  if (w.length <= n) return t;
  let c = w.slice(0, n).join(' ').replace(/[,;:]$/, '');
  c = c.replace(/(\s(?:à|a|ao|o|os|as|de|do|da|dos|das|que|e|em|no|na|para|pra|com|por))+$/i, '');
  return c + '...';
}

export function montarPost(lista, cfg, { sortear, data, falado }) {
  const P = cfg.post;
  const pub = (g) => (g.publicos[0] ? P.publicoCurto[g.publicos[0]] || g.publicos[0] : '');
  const n = lista.length;
  const principal = lista[0];
  // valor só quando está no título (no resumo, solto, pode não ser o número que importa)
  const valor = (g) => (g.quanto && g.titulo.includes(g.quanto) ? g.quanto : '');

  // ---- capa: 3 opções (a primeira é sempre a do padrão)
  const capas = [];
  const pôr = (t) => t && palavras(t) <= 6 && !capas.includes(t) && capas.push(t);
  pôr(P.capaPadrao.replace('{n}', String(n)).replace('{N}', NUM_TXT[n] || String(n)).replace(/\bcoisas\b/, n === 1 ? 'coisa' : 'coisas').replace(/\bmexem\b/, n === 1 ? 'mexe' : 'mexem'));
  const p0 = pub(principal);
  const lado = sortear(P.capaLado[principal.lado], 'capa-lado');
  pôr(p0 ? lado.replace('{pub}', p0).replace('{Pub}', maiuscula(p0)) : lado.replace(/\{pub\}/, 'você').replace(/\{Pub\},?\s*/, ''));
  if (valor(principal)) pôr(sortear(P.capaValor, 'capa-valor').replace('{quanto}', valor(principal)));
  const t0 = titulo(principal);
  if (capas.length < 3 && palavras(t0) <= 6) pôr(t0);
  for (const r of P.capaReserva) if (capas.length < 3) pôr(r);

  // ---- texto por card (até 40 palavras)
  const cards = lista.map((g, k) => {
    const partes = [`${g.tema.icone} ${SELO_TXT[g.lado]}:`, `${titulo(g)}.`];
    if (g.publicos.length) partes.push(`Pra quem: ${g.publicos.join(' e ')}.`);
    if (valor(g)) partes.push(`Quanto: ${valor(g)}.`);
    if (g.quando) partes.push(`Quando: ${g.quando}.`);
    const dica = (cfg.dicas[g.tema.nome] || [])[0];
    if (dica && (g.lado === 'prejudica' || /Golpes|Consumidor/.test(g.tema.nome))) partes.push(`Dica: ${dica}.`);
    let t = '';
    for (const p of partes) if (palavras(t + ' ' + p) <= 40) t = (t + ' ' + p).trim();
    return `${k + 1}. ${t}`;
  });

  // ---- hashtags: as fixas + as dos temas e públicos do dia (5 no total)
  const tags = [...P.hashtagsFixas];
  const add = (h) => h && !tags.includes(h) && tags.push(h);
  for (const g of lista) add(P.hashtagsTema[g.tema.nome]);
  for (const g of lista) for (const p of g.publicos) add(P.hashtagsPublico[p]);
  for (const h of P.hashtagsReserva) add(h);
  const hashtags = tags.slice(0, P.quantasHashtags || 5);

  // ---- legenda pronta para colar (créditos das fotos sempre com "Imagem:")
  const fontes = [...new Set(lista.flatMap((g) => g.itens.map((i) => i.veiculo)))].slice(0, 6);
  const creditos = [...new Set(lista.filter((g) => g.foto).map((g) => (g.foto.credito ? `${g.foto.credito} (${g.foto.veiculo})` : g.foto.veiculo)))];
  const gancho = falado?.[0] || sortear(P.ganchoLegenda, 'gancho-legenda').replace('{N}', NUM_TXT[n] || String(n));
  const legenda = [
    `⏱️ Minuto The Summit | ${data}`,
    gancho,
    '',
    ...lista.map((g, k) => `${NUM[k + 1] || `${k + 1}.`} ${SELO[g.lado]} ${titulo(g)}`),
    '',
    sortear(P.chamadaLegenda, 'chamada'),
    '',
    `Fontes: ${fontes.join(', ')}.`,
    ...(creditos.length ? [`Imagem: ${creditos.join('; ')}.`] : []),
    '',
    hashtags.join(' '),
  ].join('\n');

  return { capas, cards, hashtags, legenda };
}
