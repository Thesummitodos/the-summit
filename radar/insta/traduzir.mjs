// TRADUÇÃO das notícias estrangeiras (Reuters, BBC, Guardian, NYT, Al Jazeera, Le Monde) para o português,
// sem gastar token: usa o tradutor gratuito do Google e, se ele falhar, o MyMemory. Se os dois falharem,
// a notícia fica de fora (nunca aparece manchete em inglês ou francês).

const cache = new Map();
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

async function google(texto) {
  const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=pt&dt=t&q=${encodeURIComponent(texto)}`;
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`Google ${r.status}`);
  const j = await r.json();
  return (j[0] || []).map((p) => p[0]).join('').trim();
}
async function mymemory(texto) {
  const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(texto.slice(0, 480))}&langpair=en|pt-BR`;
  const r = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`MyMemory ${r.status}`);
  const j = await r.json();
  const t = j.responseData?.translatedText || '';
  if (!t || /MYMEMORY WARNING|QUERY LENGTH/i.test(t)) throw new Error('MyMemory sem cota');
  return t.trim();
}

// devolve o texto em português, ou null se não conseguiu
export async function traduzir(texto = '') {
  texto = String(texto).trim();
  if (!texto) return '';
  if (cache.has(texto)) return cache.get(texto);
  let t = null;
  for (const f of [google, google, mymemory]) {
    try {
      t = await f(texto);
      if (t) break;
    } catch {
      await pausa(800);
    }
  }
  // tradutor às vezes devolve o mesmo texto (falhou em silêncio)
  if (t && t.toLowerCase() === texto.toLowerCase()) t = null;
  cache.set(texto, t);
  return t;
}

// notícia só de veículo estrangeiro: traduz título e resumo da principal. Devolve false se não deu.
const estrangeira = (i) => i.tipo === 'internacional';
export async function traduzirGrupo(g) {
  if (!estrangeira(g.principal) || g.principal.traduzida) return true;
  const titulo = await traduzir(g.principal.titulo);
  if (!titulo) return false;
  const resumo = g.principal.resumo ? await traduzir(g.principal.resumo.slice(0, 600)) : '';
  g.principal = { ...g.principal, titulo, resumo: resumo || '', original: g.principal.titulo, traduzida: true };
  return true;
}
// traduz os grupos da lista e tira os que não deu para traduzir
export async function traduzirGrupos(grupos) {
  const ok = [];
  for (const g of grupos) if (await traduzirGrupo(g)) ok.push(g);
  return ok;
}
