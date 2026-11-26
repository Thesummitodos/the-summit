// FOTO PRINCIPAL COM IA LOCAL (sem API paga): usado por radar/insta/fotos-extras.mjs quando IA_FOTOS=1.
//   1. IA de texto (Ollama, gemma3:4b) lê a matéria: pessoa pública, buscas para o Commons e a "cena" ideal
//   2. busca no Commons com as buscas da IA intercaladas com os temas fixos (termosDeTema) e o busca_foto
//   3. CLIP olha cada candidata (miniatura de 330 px) e dá nota; ganha a maior nota que passe na régua
// Se o Ollama não estiver ligado ou qualquer coisa falhar, devolve null e o robô escolhe do jeito de sempre.
// Testado no PC na edição Nº 10 (sessão de 23-25/11, ver HISTORICO.md).
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import { pensar, OLLAMA, MODELO } from './ia.mjs';

const norm = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const UA = { 'User-Agent': 'TheSummitMontador/0.2 (thesummitbrasil.com.br)' };
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));

// o Ollama está ligado e com o modelo? (pergunta uma vez por rodada)
let pronto;
// IA_FOTOS=clip: só o CLIP (olha as fotos), sem o modelo de texto. Bem mais rápido na nuvem: a "cena" e a
// pessoa saem dos termos de busca que o robô já tem (busca_foto e temas fixos)
const SO_CLIP = () => ['clip', 'fiscal'].includes(process.env.IA_FOTOS);
export async function iaDisponivel() {
  if (pronto !== undefined) return pronto;
  if (SO_CLIP()) pronto = true;
  else try {
    const r = await fetch(`${OLLAMA}/api/tags`, { signal: AbortSignal.timeout(3000) });
    const j = await r.json();
    pronto = (j.models || []).some((m) => m.name === MODELO || m.name === `${MODELO}:latest`);
    if (!pronto) console.log(`IA das fotos: o Ollama está ligado mas sem o modelo ${MODELO}; uso a escolha de sempre.`);
  } catch {
    pronto = false;
    console.log('IA das fotos: Ollama desligado; uso a escolha de sempre.');
  }
  if (pronto) {
    try {
      await import('./clip.mjs');
    } catch (e) {
      pronto = false;
      console.log(`IA das fotos: CLIP não instalado (${e.message.slice(0, 80)}); uso a escolha de sempre.`);
    }
  }
  return pronto;
}

// frases "do que não queremos": se a foto parece mais com uma delas do que com a cena, perde pontos
const RUINS = ['a page of a document with text', 'a map', 'a line graph or chart', 'a logo', 'a bird', 'an animal in a zoo', 'a museum exhibit', 'a collage of several photos', 'an old painting', 'a black and white historical photo', 'a postage stamp'];
const cenaDeFoto = (c) => (/\b(graph|chart|diagram|ticker|screen|infographic|map)\b/i.test(c) ? '' : c);
// foto com ano antigo no nome (antes de 2015) é de outro momento
const anoAntigo = (t) => /\b(19[5-9]\d|200\d|201[0-4])\b/.test(t);
const FORA = /\b(impersonators?|lookalikes?|s[oó]sias?|wax|statue|est[aá]tua|cosplay|caricature|caricatura|mural|stamp|livro|book|cover|capa)\b/i;
const BICHO_ASSUNTO = /dolphin|shark|whale|animal|bird|dog|cat|horse|golfinh|tubar|baleia|cachorr|cavalo|gato/i;
// a parte do nome que identifica a pessoa: o último nome que não seja comum ("Lula", e não "Silva")
const COMUNS = new Set(['silva', 'santos', 'souza', 'sousa', 'oliveira', 'pereira', 'lima', 'costa', 'ferreira', 'alves', 'rodrigues', 'gomes', 'martins', 'ribeiro', 'carvalho', 'almeida', 'lopes', 'barbosa', 'filho', 'junior', 'neto', 'sobrinho', 'luiz', 'luis', 'jose', 'joao', 'maria', 'carlos', 'paulo', 'pedro', 'antonio', 'ana']);
const sobrenome = (p) => norm(p).split(/[^a-z]+/).filter((w) => w.length > 2 && !COMUNS.has(w) && !['dos', 'das', 'del', 'van', 'von'].includes(w)).at(-1) || '';
// pessoa pública: está no título/linha fina, ou tem verbete na Wikipédia de alguém público
// (o advogado que filmou os golfinhos não tem, e o homônimo dele não é ele)
const PUBLICO = /pol[ií]tic|deputad|senador|ministr|juiz|jurista|magistrad|papa|pope|presidente|president|governador|governor|prefeit|mayor|empres[aá]ri|businessman|executive|economista|economist|dirigente|diplomata|bispo|cardeal|bishop|cardinal|militar|general|rei |king|rainha|queen|sindicalista|ativista|advogad[oa] e pol/i;
const cachePessoas = {};
async function pessoaPublica(nome, m) {
  if (!nome) return false;
  if (/^pope leo xiv$/i.test(nome)) return true;
  // estar no título não basta: o professor agredido ("André Aires") está no título e não tem foto pública
  if (nome in cachePessoas) return cachePessoas[nome];
  let ok = false;
  for (const lang of ['pt', 'en']) {
    try {
      const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(nome.replace(/ /g, '_'))}`, { headers: UA, signal: AbortSignal.timeout(10000) });
      if (!r.ok) continue;
      const j = await r.json();
      if (j.type === 'standard' && PUBLICO.test(`${j.description || ''} ${(j.extract || '').slice(0, 200)}`)) {
        ok = true;
        break;
      }
    } catch {}
  }
  return (cachePessoas[nome] = ok);
}

// miniatura de 330 px pelo thumb.php do Commons (funciona mesmo quando upload.wikimedia.org bloqueia o IP)
let ultimo = 0;
async function miniatura(f, pasta) {
  const arq = join(pasta, createHash('md5').update(f.url).digest('hex').slice(0, 12) + '-p.jpg');
  if (existsSync(arq)) return arq;
  const url = `https://commons.wikimedia.org/w/thumb.php?f=${encodeURIComponent(f.titulo.replace(/^File:/, '').replace(/ /g, '_'))}&w=330`;
  for (let t = 0; t < 3; t++) {
    const espera = ultimo + 700 - Date.now();
    if (espera > 0) await pausa(espera);
    ultimo = Date.now();
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.status === 429 || r.status >= 500) {
        await pausa(Math.min(30, Number(r.headers.get('retry-after')) || 5 * (t + 1)) * 1000);
        continue;
      }
      if (!r.ok) return null;
      const dados = Buffer.from(await r.arrayBuffer());
      if (dados.length < 3000) return null;
      writeFileSync(arq, dados);
      return arq;
    } catch {}
  }
  return null;
}

let vRuins, vGente;
// escolhe a foto principal de UMA matéria. buscar(termo) = candidatas do Commons (já filtradas por licença e
// tamanho), repetida(f) = foto já usada na edição, termosDeTema(m) = temas fixos. Devolve a candidata ou null.
// sem modelo de texto: pessoa = 1º termo que é nome de gente e aparece no título/linha fina; cena = 1º termo
function pensarSemIA(m, termosDeTema, ehPessoa) {
  const termos = [...new Set([...String(m.busca_foto || '').split('|').map((t) => t.trim()), ...termosDeTema(m)].filter(Boolean))];
  const topo = norm(`${m.titulo} ${m.linha_fina || ''}`);
  const pessoa = termos.find((t) => nomeDeGente(t, ehPessoa) && sobrenome(t) && topo.includes(sobrenome(t))) || (/le[aã]o xiv|\bpapa\b/i.test(m.titulo) ? 'Pope Leo XIV' : '');
  const outros = termos.filter((t) => t !== pessoa);
  return { pessoa, buscas: outros.slice(0, 3), cena: pessoa ? `a portrait photo of ${pessoa}` : `a news photo of ${outros[0] || m.titulo}`, segundos: 0 };
}

// nomes de gente na descrição da foto dos veículos ("O ministro Fernando Haddad durante entrevista"): só os que
// também aparecem na matéria (assim a descrição de outra foto não puxa outra pessoa)
const NOME = /\b([A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+(?:\s+(?:de|da|do|dos|das)\s+|\s+)[A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+(?:\s+[A-ZÁÉÍÓÚÂÊÔÃÕ][a-záéíóúâêôãõç]+){0,2})\b/g;
// "Governo Lula", "Equipe de Lula", "Ministro Haddad": cargo ou grupo na frente não é nome de gente
const CARGO = /^(governo|equipe|gest[aã]o|presidente|vice|ex|ministr[oa]|senador[a]?|deputad[oa]|prefeit[oa]|governador[a]?|papa|juiz[a]?|relator[a]?|l[ií]der|secret[aá]ri[oa]|diretor[a]?|chanceler|premi[eê]|rei|rainha|fam[ií]lia|caso|opera[çc][aã]o|base|aliados?|partido|plano|projeto|lei|pacote|ag[eê]ncia|tv|r[aá]dio|jornal|folha|portal|revista|banco|instituto|minist[eé]rio|secretaria|prefeitura|tribunal|supremo|c[aâ]mara|senado|congresso|assembleia|pal[aá]cio|pra[cç]a|rua|avenida|universidade|escola|hospital|pol[ií]cia|for[cç]a|ex[eé]rcito|empresa|grupo|conselho|comiss[aã]o|federa[cç][aã]o|uni[aã]o|estado|cidade|rio|s[aã]o|santa|santo|nossa|bolsa|reuters|getty)\b/i;
const nomeDeGente = (n, ehPessoa) => !CARGO.test(norm(n)) && (!ehPessoa || ehPessoa(n));
function nomesDasPistas(pistas, m, ehPessoa) {
  const texto = norm(`${m.titulo} ${m.linha_fina || ''} ${m.corpo || ''}`);
  const out = [];
  for (const p of pistas) for (const [, n] of p.matchAll(NOME)) if (nomeDeGente(n, ehPessoa) && sobrenome(n) && texto.includes(sobrenome(n)) && !out.includes(n)) out.push(n);
  return out;
}
// a foto tem no nome outra pessoa (que não é a da notícia)? "Luis Roberto Barroso 2014" numa matéria do Moraes
function outraPessoa(titulo, pessoa, ehPessoa) {
  const alvo = pessoa ? sobrenome(pessoa) : '';
  // (nome de arquivo TODO EM MAIÚSCULAS vira "Nome Próprio" para ser reconhecido)
  const limpo = String(titulo).replace(/^File:/, '').replace(/\.\w+$/, '').replace(/[_()]/g, ' ').toLowerCase().replace(/(^|[\s-])(\p{L})/gu, (_, a, c) => a + c.toUpperCase()).replace(/\b(De|Da|Do|Dos|Das)\b/g, (x) => x.toLowerCase());
  for (const [, n] of limpo.matchAll(NOME)) if (nomeDeGente(n, ehPessoa) && sobrenome(n) && sobrenome(n) !== alvo && !norm(limpo).includes(alvo || '\u0000')) return true;
  return false;
}

export async function escolherPrincipal(m, { buscar, repetida, termosDeTema, ehPessoa, pasta, referencias = [], pistas = [] }) {
  const { vetoresTexto, vetorImagem, parecido } = await import('./clip.mjs');
  const pastaMini = join(pasta, 'ia');
  mkdirSync(pastaMini, { recursive: true });
  vRuins ||= await vetoresTexto(RUINS.map((t) => `a photo of ${t}`));
  vGente ||= (await vetoresTexto(['a photo of a person']))[0];
  // fotos dos veículos que deram a notícia: nunca publicadas, só referência do que a foto deve mostrar
  const vRefs = [];
  for (const r of referencias.slice(0, 4)) {
    try {
      vRefs.push(await vetorImagem(r));
    } catch {}
  }
  const nomes = nomesDasPistas(pistas, m, ehPessoa);

  const ia = SO_CLIP() ? pensarSemIA(m, termosDeTema, ehPessoa) : await pensar(m);
  if (ia.pessoa && !(await pessoaPublica(ia.pessoa, m))) ia.pessoa = '';
  // quem aparece na foto do veículo vale mais que o palpite (é a pessoa da foto da notícia)
  const nomePublico = [];
  for (const n of nomes) if (await pessoaPublica(n, m)) nomePublico.push(n);
  if (nomePublico.length && (!ia.pessoa || !nomePublico.some((n) => sobrenome(n) === sobrenome(ia.pessoa)))) ia.pessoa = nomePublico[0];
  const temas = termosDeTema(m);
  const mistura = ia.buscas.flatMap((b, k) => [b, temas[k]]).concat(temas.slice(ia.buscas.length));
  const termos = [...new Set([...(ia.pessoa ? [ia.pessoa] : []), ...nomes.slice(0, 2), ...mistura, ...String(m.busca_foto || '').split('|').map((t) => t.trim())].filter(Boolean))].slice(0, SO_CLIP() ? 4 : 6);
  ia.cena = cenaDeFoto(ia.cena) || (ia.pessoa ? `a portrait photo of ${ia.pessoa}` : `a news photo about ${ia.buscas[0] || m.titulo}`);
  const [vCena] = await vetoresTexto([`a photo of ${ia.cena}`]);
  // assunto que pede foto de bicho (golfinho, tubarão) não recusa bicho
  const ruins = vRuins.filter((_, k) => !(/bird|animal/.test(RUINS[k]) && BICHO_ASSUNTO.test(`${ia.cena} ${m.titulo}`)));

  const cands = [];
  const vistas = new Set();
  for (const termo of termos) {
    let lista = [];
    try {
      lista = await buscar(termo);
    } catch {}
    // (busca pelo nome da pessoa traz mais candidatas: as primeiras às vezes são documentos com o nome dela)
    for (const f of lista.slice(0, termo === ia.pessoa ? 8 : 4)) {
      if (vistas.has(f.url) || FORA.test(f.titulo)) continue;
      vistas.add(f.url);
      cands.push({ ...f, termo });
    }
  }
  const notas = [];
  for (const f of cands) {
    if (repetida(f)) continue;
    const arq = await miniatura(f, pastaMini);
    if (!arq) continue;
    let vi;
    try {
      vi = await vetorImagem(arq);
    } catch {
      continue;
    }
    const cena = parecido(vCena, vi);
    const pior = Math.max(...ruins.map((v) => parecido(v, vi)));
    const texto = norm(`${f.titulo} ${f.desc} ${f.descLonga || ''}`);
    // o nome da pessoa na foto vale um bônus, mas só se a foto parece gente (o decreto com o nome do Moraes não)
    const ehGente = parecido(vGente, vi) > Math.max(parecido(vRuins[0], vi), parecido(vRuins[10], vi));
    const bonusNome = ia.pessoa && sobrenome(ia.pessoa) && texto.includes(sobrenome(ia.pessoa)) && ehGente ? 0.05 : 0;
    // parecida com a foto que os veículos usaram (mesma pessoa, lugar ou cena): imagem com imagem dá 0,5 a 0,95
    const ref = vRefs.length ? Math.max(...vRefs.map((v) => parecido(v, vi))) : 0;
    const bonusRef = Math.max(0, ref - 0.62) * 0.6;
    // foto de outra pessoa: perde bastante (juiz parecido com juiz, político parecido com político)
    const outra = !bonusNome && outraPessoa(f.titulo, ia.pessoa, ehPessoa) ? 0.08 : 0;
    const nota = cena + bonusNome + bonusRef - outra - (pior > cena - 0.02 ? 0.06 : 0) - (anoAntigo(f.titulo) ? 0.04 : 0) - (/\.png$/i.test(f.url) ? 0.02 : 0);
    notas.push({ ...f, cena, pior, bonusNome, ref, nota });
  }
  notas.sort((a, b) => b.nota - a.nota);
  // notícia de pessoa pública: se há foto com o nome dela, a escolha fica entre essas (régua mais baixa).
  // Muito parecida com a foto dos veículos (0,80 ou mais) também passa com régua mais baixa
  const boa = (n) => (n.bonusNome || n.ref >= 0.8 ? n.cena >= 0.18 && n.pior < n.cena + 0.03 : n.cena >= 0.22 && n.pior < n.cena);
  const melhores = [...notas.filter((n) => n.bonusNome && boa(n)), ...notas.filter((n) => !n.bonusNome && boa(n))];
  console.log(`IA das fotos (${ia.segundos.toFixed(1)} s, ${vRefs.length} ref.): "${m.titulo.slice(0, 55)}" pessoa="${ia.pessoa}" cena="${ia.cena}" -> ${melhores[0] ? `${melhores[0].titulo.slice(5, 70)}${melhores[0].ref ? ` (parecida ${melhores[0].ref.toFixed(2)})` : ''}` : 'nenhuma passou na régua'}`);
  // devolve a ordem toda (quem chamou tenta a 1ª, e se não conseguir baixar, a 2ª...)
  return melhores.map(({ cena, pior, bonusNome, ref, nota, ...f }) => f);
}

// FISCAL (IA_FOTOS=fiscal, em toda montagem): o CLIP só confere a foto que a escolha de sempre pegou. Se ela
// parece mais gráfico, documento, mapa, logo, pintura, selo, montagem ou foto antiga do que uma fotografia
// de verdade, é recusada e o robô passa para a próxima candidata. Leva menos de 1 s por foto.
const NAO_FOTO = ['a page of a document with text', 'a map', 'a line graph or chart', 'a logo', 'an old painting', 'a black and white historical photo', 'a postage stamp', 'a collage of several photos', 'a screenshot of a website'];
let vNaoFoto, vFoto;
export async function fiscal(arq) {
  try {
    const { vetoresTexto, vetorImagem, parecido } = await import('./clip.mjs');
    vNaoFoto ||= await vetoresTexto(NAO_FOTO.map((t) => `a photo of ${t}`));
    vFoto ||= await vetoresTexto(['a news photograph of a person', 'a news photograph of a building or a place', 'a news photograph of an event or an object']);
    const vi = await vetorImagem(arq);
    const foto = Math.max(...vFoto.map((v) => parecido(v, vi)));
    const ruim = Math.max(...vNaoFoto.map((v) => parecido(v, vi)));
    return ruim <= foto + 0.01;
  } catch {
    return true; // se o CLIP falhar, não atrapalha
  }
}
