// QUAIS NOTÍCIAS VIRAM VÍDEO. Sem IA.
//
// 16/12/2026: eram as 2 "mais hypadas" da edição, ou seja, as que MAIS veículos estavam dando.
// 23/12/2026 (pedido do Henrique, no mesmo dia em que a edição foi invertida): é o contrário. O vídeo sai das
// notícias que vêm do radar novo, nesta ordem de preferência: a do RIO (bairro, rua, operação, falta de luz),
// depois a de SERVIÇO (o que diz a lei, quem tem direito), e entre duas iguais ganha a que MENOS veículos deram,
// porque é a que não disputa atenção com a Folha e o G1. A contagem de veículos continua sendo feita: ela só
// mudou de sinal (antes somava, agora desempata ao contrário) e continua aparecendo no log.
//   1. os feeds RSS do radar (radar/fontes.json): veículos com manchete parecida nas últimas 36 horas;
//   2. o Google Notícias (busca com as palavras do título, último dia): quantos veículos diferentes aparecem.
// Nota = veículos do Google + 2 × veículos do radar + 1 se for "Seu bolso" + um pouco pela ordem da edição
// (a manchete vem primeiro). Se a internet falhar, fica a ordem da edição.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
// lido só na hora de medir: a máquina que posta (job publicar) não baixa a pasta radar/
const config = () => JSON.parse(readFileSync(join(AQUI, '..', '..', 'radar', 'fontes.json'), 'utf8'));
const fontes = () => config().fontes;
// as mesmas listas do radar (radar/fontes.json): lugar do Rio, fato concreto e frases de serviço
const escRe = (x) => x.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const montarRegex = (lista = []) =>
  new RegExp(
    lista
      .flatMap((p) => p.split('/'))
      .map((p) => `(?<![\\p{L}\\p{N}])${escRe(p.replace(/\*$/, '').toLowerCase())}${p.endsWith('*') ? '' : '(?![\\p{L}\\p{N}])'}`)
      .join('|'),
    'iu',
  );
let listas = null;
function doRadar() {
  if (listas) return listas;
  try {
    const c = config();
    listas = {
      lugar: montarRegex([...(c.rio_lugar || []), ...(c.rio_geral || [])]),
      fato: montarRegex(c.rio_fato || []),
      servico: montarRegex(c.servico_direito || []),
    };
  } catch {
    listas = { lugar: null, fato: null, servico: null };
  }
  return listas;
}
const UA = { 'user-agent': 'Mozilla/5.0 (compatible; RadarTheSummit/1.0; +https://thesummitbrasil.com.br)' };

const VAZIAS = new Set(
  ('a o as os de da do das dos e em no na nos nas um uma uns umas por para pra com sem sob sobre que se ao aos diz dizem apos após ' +
    'mais menos entre como ja já nao não ser sao são foi vai tem ter seu sua seus suas hoje pode podem fica ficam começa contra ' +
    'ate até ainda agora novo nova novos novas quer após durante depois antes cada todo toda').split(' '),
);
const semAcento = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
// palavras que contam do título (inteiras, para a busca) e raízes (6 letras, para comparar manchetes)
function palavras(titulo) {
  return [...new Set(titulo.replace(/[^\p{L}\p{N},.% ]/gu, ' ').split(/\s+/).map((w) => w.replace(/^[,.]+|[,.]+$/g, '')).filter((w) => w && !VAZIAS.has(semAcento(w)) && !VAZIAS.has(w.toLowerCase()) && (w.length >= 4 || /\d/.test(w) || /^[A-Z]{2,}$/.test(w))))];
}
const raizes = (t) => [...new Set(palavras(t).map((w) => (/\d/.test(w) ? semAcento(w) : semAcento(w).slice(0, 6))))];
function parecida(a, b) {
  const sb = new Set(b);
  const comuns = a.filter((w) => sb.has(w)).length;
  return comuns >= 3 || (comuns >= 2 && comuns / new Set([...a, ...b]).size >= 0.25);
}

const limpar = (s = '') => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<[^>]+>/g, ' ').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/\s+/g, ' ').trim();
function itens(xml) {
  return (xml.match(/<item[\s>][\s\S]*?<\/item>|<entry[\s>][\s\S]*?<\/entry>/gi) || []).map((b) => ({
    titulo: limpar(b.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1]),
    fonte: limpar(b.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1]),
    t: Date.parse(limpar(b.match(/<(?:pubDate|published|updated)[^>]*>([\s\S]*?)<\/(?:pubDate|published|updated)>/i)?.[1])),
  }));
}
async function baixar(url) {
  const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const bytes = new Uint8Array(await r.arrayBuffer());
  const cs = (r.headers.get('content-type') || '').match(/charset=([\w-]+)/i)?.[1] || new TextDecoder('latin1').decode(bytes.slice(0, 200)).match(/encoding=["']([\w-]+)["']/i)?.[1] || 'utf-8';
  try {
    return new TextDecoder(cs).decode(bytes);
  } catch {
    return new TextDecoder().decode(bytes);
  }
}

// Google Notícias: veículos diferentes que deram a notícia no último dia (tenta 4, 3 e 2 palavras do título)
async function google(titulo) {
  const ps = palavras(titulo);
  for (const k of [4, 3, 2]) {
    if (ps.length < k && k !== 2) continue;
    const q = ps.slice(0, k).join(' ');
    const xml = await baixar(`https://news.google.com/rss/search?q=${encodeURIComponent(q + ' when:1d')}&hl=pt-BR&gl=BR&ceid=BR:pt-419`);
    const fontes = new Set(itens(xml).map((i) => i.fonte || i.titulo.replace(/^.*\s-\s/, '')).filter(Boolean));
    if (fontes.size >= 3 || k === 2) return { veiculos: fontes.size, busca: q };
  }
  return { veiculos: 0, busca: '' };
}

// lista: [{ n, titulo, etiqueta }] na ordem da edição. Devolve a mesma lista com { hype, hypeInfo }.
export async function medirHype(lista) {
  const corte = Date.now() - 36 * 3600e3;
  const feeds = (
    await Promise.all(
      fontes().map((f) =>
        baixar(f.url)
          .then((x) => itens(x).map((i) => ({ ...i, fonte: f.nome })))
          .catch(() => []),
      ),
    )
  )
    .flat()
    .filter((i) => i.titulo && (!Number.isFinite(i.t) || i.t >= corte))
    .map((i) => ({ ...i, r: raizes(i.titulo) }));
  const out = [];
  for (const [idx, x] of lista.entries()) {
    const r = raizes(x.titulo);
    const radar = new Set(feeds.filter((i) => parecida(r, i.r)).map((i) => i.fonte)).size;
    const g = await google(x.titulo).catch(() => ({ veiculos: 0, busca: '(falhou)' }));
    const bolso = /seu bolso/i.test(x.etiqueta || '') ? 1 : 0;
    const ordem = Math.max(0, 3 - idx) * 0.5; // manchete +1,5; 2ª +1; 3ª +0,5
    // notícia do Rio e notícia de serviço vêm primeiro (23/12); poucos veículos agora SOMA, não tira
    const l = doRadar();
    const texto = `${x.titulo} ${x.etiqueta || ''}`;
    const rio = l.lugar && l.lugar.test(texto) && (!l.fato || l.fato.test(x.titulo)) ? 4 : /\brio\b/i.test(x.etiqueta || '') ? 3 : 0;
    const servico = l.servico && l.servico.test(texto) ? 2 : 0;
    const veiculos = g.veiculos + 2 * radar;
    const exclusiva = Math.max(0, 6 - veiculos) / 2; // ninguém deu: +3; todo mundo deu: 0
    const hype = Math.round((rio + servico + exclusiva + bolso + ordem) * 10) / 10;
    out.push({ ...x, hype, veiculos, hypeInfo: `rio ${rio}, serviço ${servico}, exclusiva ${exclusiva} (google ${g.veiculos} em "${g.busca}", radar ${radar}), bolso ${bolso}, ordem ${ordem}` });
  }
  return out;
}

// as notícias da vez: as de maior nota; empate, ganha a que MENOS veículos deram e depois a ordem da edição.
// Vídeos especiais ficam de fora.
export function daVez(lista, quantas) {
  return lista
    .filter((x) => !x.especial)
    .map((x, i) => ({ x, i }))
    .sort((a, b) => (b.x.hype ?? 0) - (a.x.hype ?? 0) || (a.x.veiculos ?? 0) - (b.x.veiculos ?? 0) || a.i - b.i)
    .slice(0, quantas)
    .map(({ x }) => x)
    .sort((a, b) => a.n - b.n);
}
