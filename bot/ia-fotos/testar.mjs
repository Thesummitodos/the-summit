// TESTE (local): escolhe a foto principal de cada matéria com IA local e compara com a escolha atual.
//   1. IA de texto (Ollama) lê a matéria: pessoa pública, buscas para o Commons e a "cena" ideal (em inglês)
//   2. busca no Commons com as buscas da IA + as que o robô já usa (busca_foto e temas)
//   3. CLIP olha cada foto candidata e dá nota de quanto ela combina com a cena; ganha a maior nota
// Uso: node testar.mjs [edicao.txt] [saida.json do montador]   (IA_MODELO=gemma3:4b para trocar o modelo)
import { readFileSync, writeFileSync, mkdirSync, existsSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { pensar, MODELO } from './ia.mjs';
import { vetoresTexto, vetorImagem, parecido } from './clip.mjs';
import { termosDeTema, chaveNome } from '../../radar/insta/fotos-extras.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const [arqEd = join(AQUI, 'edicao-10.txt'), arqJson = join(AQUI, '../montador/saida/The Summit Edição Nº 10 (24-11-2026).json')] = process.argv.slice(2);
const PASTA = join(AQUI, 'cache');
const SAIDA = join(AQUI, 'saida');
mkdirSync(PASTA, { recursive: true });
mkdirSync(join(SAIDA, 'img'), { recursive: true });
const FOTOS_MONTADOR = join(AQUI, '../montador/fotos-extras');

// ---------- leitura da edição (mesmo formato do montador)
function lerEdicao(txt) {
  const out = [];
  for (const bloco of txt.replace(/\r/g, '').split(/^=== MATÉRIA ===\s*$/m).slice(1)) {
    const [cab, ...resto] = bloco.split(/^=== (AGENDA|EDIÇÃO) ===/m)[0].split(/^---\s*$/m);
    const m = { corpo: resto.join('---').trim() };
    for (const l of cab.split('\n')) {
      const k = l.match(/^(\w+):\s*(.*)$/);
      if (k) m[k[1]] = k[2].trim();
    }
    out.push(m);
  }
  return out;
}

// ---------- Commons (mesmas regras do buscador atual: licença livre, tamanho, sem logo/mapa/desenho)
const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'User-Agent': 'TheSummitMontador/0.2 (thesummitbrasil.com.br)' };
const LICENCA_OK = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+)/i;
const limpar = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();
const norm = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
let ultimo = 0;
// API: 1,5 s entre pedidos. Miniaturas (servidor de imagens, com cache): 0,4 s
async function pedir(url, intervalo = 1500) {
  for (let t = 0; t < 4; t++) {
    const espera = ultimo + intervalo - Date.now();
    if (espera > 0) await pausa(espera);
    ultimo = Date.now();
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) });
      if (r.status !== 429 && r.status < 500) return r;
      // o Commons pediu para esperar: espera o que ele pediu (até 2 min e pouco)
      const s = Math.min(130, Number(r.headers.get('retry-after')) || 5 * (t + 1));
      console.log(`  (Commons pediu ${s} s de pausa)`);
      await pausa(s * 1000);
    } catch {}
  }
  return null;
}
const arqCache = join(PASTA, 'buscas.json');
const cache = existsSync(arqCache) ? JSON.parse(readFileSync(arqCache, 'utf8')) : {};
async function buscar(termo) {
  if (cache[termo]) return cache[termo];
  const q = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: `${termo} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '15',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName|ObjectName|ImageDescription',
  });
  const r = await pedir(`${API}?${q}`);
  if (!r?.ok) return [];
  const j = await r.json();
  if (j.error) return [];
  cache[termo] = Object.values(j.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const i = p.imageinfo?.[0] || {};
      const md = i.extmetadata || {};
      return { titulo: p.title, url: (i.thumburl || '').split('?')[0], w: i.thumbwidth, h: i.thumbheight, mime: i.mime, licenca: limpar(md.LicenseShortName?.value), autor: limpar(md.Artist?.value).slice(0, 45), desc: limpar(md.ObjectName?.value) || p.title.replace(/^File:/, '').replace(/\.\w+$/, ''), descLonga: limpar(md.ImageDescription?.value).slice(0, 300) };
    })
    .filter((f) => f.url && /jpe?g|png/.test(f.mime) && /\.(jpe?g|png)$/i.test(f.url))
    .filter((f) => LICENCA_OK.test(f.licenca) && !/\b(nc|nd)\b/i.test(f.licenca))
    .filter((f) => f.w >= 800 && f.h / f.w > 0.45 && f.h / f.w < 1.6)
    .filter((f) => !/\b(logo\w*|map|mapa|flag|bandeira|coat of arms|brasão|diagram|chart|screenshot|seal|drawing|desenho|painting|pintura|engraving|sketch|impersonators?|lookalikes?|s[oó]sias?|wax|statue|est[aá]tua|cosplay|caricature|caricatura|mural|stamp)\b/i.test(f.titulo))
    .filter((f) => !/\b(1[0-8]\d\d|19[0-4]\d)\b/.test(f.titulo));
  writeFileSync(arqCache, JSON.stringify(cache, null, 1));
  return cache[termo];
}
// foto pelo thumb.php do próprio Commons: funciona mesmo quando o servidor de imagens (upload.wikimedia.org)
// bloqueia o IP por excesso de pedidos. 330 px basta para o CLIP; 1280 px só para a escolhida
const pelaPagina = (f, w) => `https://commons.wikimedia.org/w/thumb.php?f=${encodeURIComponent(f.titulo.replace(/^File:/, '').replace(/ /g, '_'))}&w=${w}`;
async function baixar(f, grande = false) {
  const nome = createHash('md5').update(f.url).digest('hex').slice(0, 12) + (grande ? '' : '-p') + (/\.png$/i.test(f.url) ? '.png' : '.jpg');
  const arq = join(PASTA, nome);
  if (existsSync(arq)) return arq;
  if (grande && existsSync(join(FOTOS_MONTADOR, nome))) return join(FOTOS_MONTADOR, nome); // já baixada pelo montador
  const r = await pedir(pelaPagina(f, grande ? 1280 : 330), 1500);
  if (!r?.ok) return null;
  const dados = Buffer.from(await r.arrayBuffer());
  if (dados.length < 3000) return null;
  writeFileSync(arq, dados);
  return arq;
}

// ---------- notas
// frases "do que não queremos": se a foto parece mais com uma delas do que com a cena, sai
const RUINS = ['a page of a document with text', 'a map', 'a line graph or chart', 'a logo', 'a bird', 'an animal in a zoo', 'a museum exhibit', 'a collage of several photos', 'an old painting', 'a black and white historical photo', 'a postage stamp'];
// cena que pede gráfico/tela não é foto: troca pela cena genérica do assunto
const cenaDeFoto = (c) => (/\b(graph|chart|diagram|ticker|screen|infographic|map)\b/i.test(c) ? '' : c);
// foto com ano antigo no nome (antes de 2015) é de outro momento: perde pontos (o João Paulo II de 2004)
const anoAntigo = (t) => /\b(19[5-9]\d|200\d|201[0-4])\b/.test(t);
// a parte do nome que identifica a pessoa: o último nome que não seja comum ("Lula", e não "Silva";
// "Benevides", e não "Filho"). Assim "Luiz Inácio Lula da Silva" não casa com qualquer Silva.
const COMUNS = new Set(['silva', 'santos', 'souza', 'sousa', 'oliveira', 'pereira', 'lima', 'costa', 'ferreira', 'alves', 'rodrigues', 'gomes', 'martins', 'ribeiro', 'carvalho', 'almeida', 'lopes', 'barbosa', 'filho', 'junior', 'neto', 'sobrinho', 'luiz', 'luis', 'jose', 'joao', 'maria', 'carlos', 'paulo', 'pedro', 'antonio', 'ana']);
const sobrenome = (p) => norm(p).split(/[^a-z]+/).filter((w) => w.length > 2 && !COMUNS.has(w) && !['dos', 'das', 'del', 'van', 'von'].includes(w)).at(-1) || '';
// a pessoa é pública? Se está no título ou na linha fina, é a protagonista. Se só aparece no texto,
// precisa ter verbete na Wikipédia de alguém público (político, juiz, papa...): o advogado que filmou os
// golfinhos não tem, e o homônimo dele não é ele
const PUBLICO = /pol[ií]tic|deputad|senador|ministr|juiz|jurista|magistrad|papa|pope|presidente|president|governador|governor|prefeit|mayor|empres[aá]ri|businessman|executive|economista|economist|dirigente|diplomata|bispo|cardeal|bishop|cardinal|militar|general|rei |king|rainha|queen|sindicalista|ativista|advogad[oa] e pol/i;
const cachePessoas = {};
async function pessoaPublica(nome, m) {
  if (!nome) return false;
  const s = sobrenome(nome);
  if (s && norm(`${m.titulo} ${m.linha_fina || ''}`).includes(s)) return true;
  if (nome in cachePessoas) return cachePessoas[nome];
  let ok = false;
  for (const lang of ['pt', 'en']) {
    const r = await pedir(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(nome.replace(/ /g, '_'))}`, 300);
    if (!r?.ok) continue;
    const j = await r.json();
    if (j.type === 'standard' && PUBLICO.test(`${j.description || ''} ${(j.extract || '').slice(0, 200)}`)) {
      ok = true;
      break;
    }
  }
  return (cachePessoas[nome] = ok);
}

const materias = lerEdicao(readFileSync(arqEd, 'utf8'));
const antes = existsSync(arqJson) ? JSON.parse(readFileSync(arqJson, 'utf8')).materias : [];
const vRuins = await vetoresTexto(RUINS.map((t) => `a photo of ${t}`));
const [vGente] = await vetoresTexto(['a photo of a person']);
const usadas = new Set();
const resultado = [];
const t0 = Date.now();
let tIA = 0;
let tClip = 0;
let nFotos = 0;

for (const [i, m] of materias.entries()) {
  const ia = await pensar(m);
  tIA += ia.segundos;
  // assunto que pede foto de bicho (golfinho, tubarão) não deve recusar bicho
  const ruins = RUINS.map((t, k) => ({ t, v: vRuins[k] })).filter((r) => !(/bird|animal/.test(r.t) && /dolphin|shark|whale|animal|bird|dog|cat|horse|golfinh|tubar|baleia|animal/i.test(`${ia.cena} ${m.titulo}`)));
  if (ia.pessoa && !(await pessoaPublica(ia.pessoa, m))) ia.pessoa = '';
  // buscas da IA intercaladas com os temas fixos (que já sabem, por exemplo, "Banco Central do Brasil")
  const temas = termosDeTema(m);
  const mistura = ia.buscas.flatMap((b, k) => [b, temas[k]]).concat(temas.slice(ia.buscas.length));
  const termos = [...new Set([...(ia.pessoa ? [ia.pessoa] : []), ...mistura, ...String(m.busca_foto || '').split('|').map((t) => t.trim())].filter(Boolean))].slice(0, 5);
  ia.cena = cenaDeFoto(ia.cena) || (ia.pessoa ? `a portrait photo of ${ia.pessoa}` : `a news photo about ${ia.buscas[0] || m.titulo}`);
  const [vCena] = await vetoresTexto([`a photo of ${ia.cena}`]);
  const cands = [];
  const vistas = new Set();
  for (const termo of termos)
    for (const f of (await buscar(termo)).slice(0, 4)) {
      if (vistas.has(f.url)) continue;
      vistas.add(f.url);
      cands.push({ ...f, termo });
    }
  const notas = [];
  for (const f of cands) {
    if (usadas.has(f.url) || usadas.has(chaveNome(f))) continue;
    const arq = await baixar(f);
    if (!arq) continue;
    const t1 = Date.now();
    let vi;
    try {
      vi = await vetorImagem(arq);
    } catch {
      continue;
    }
    tClip += Date.now() - t1;
    nFotos++;
    const cena = parecido(vCena, vi);
    const pior = Math.max(...ruins.map((r) => parecido(r.v, vi)));
    const texto = norm(`${f.titulo} ${f.desc} ${f.descLonga}`);
    // o CLIP não conhece todo mundo pelo rosto: o nome da pessoa na foto vale um bônus
    // ...mas só se a foto parece mesmo uma pessoa (o decreto com o nome do Moraes não vale)
    const ehGente = parecido(vGente, vi) > Math.max(parecido(vRuins[0], vi), parecido(vRuins[10], vi));
    const bonusNome = ia.pessoa && sobrenome(ia.pessoa) && texto.includes(sobrenome(ia.pessoa)) && ehGente ? 0.05 : 0;
    const nota = cena + bonusNome - (pior > cena - 0.02 ? 0.06 : 0) - (anoAntigo(f.titulo) ? 0.04 : 0) - (/\.png$/i.test(f.url) ? 0.02 : 0);
    notas.push({ ...f, arq, cena, pior, bonusNome, nota });
  }
  notas.sort((a, b) => b.nota - a.nota);
  // notícia de uma pessoa pública: se há foto com o nome dela, a escolha fica só entre essas
  // (retrato com o nome da pessoa e com cara de gente já passou na conferência: régua mais baixa)
  const boa = (n) => (n.bonusNome ? n.cena >= 0.18 : n.cena >= 0.22 && n.pior < n.cena);
  const melhor = notas.find((n) => n.bonusNome && boa(n)) || notas.find(boa) || null;
  if (melhor) {
    usadas.add(melhor.url);
    usadas.add(chaveNome(melhor));
  }
  const a = antes.find((x) => x.titulo === m.titulo);
  const copia = (arq, nome) => {
    if (!arq || !existsSync(arq)) return null;
    copyFileSync(arq, join(SAIDA, 'img', nome));
    return `img/${nome}`;
  };
  resultado.push({
    titulo: m.titulo,
    etiqueta: m.etiqueta,
    ia,
    termos,
    antes: a?.foto_arquivo ? { img: copia(a.foto_arquivo, `a${i}.jpg`), legenda: a.foto_legenda } : null,
    depois: melhor ? { img: copia((await baixar(melhor, true)) || melhor.arq, `d${i}.jpg`), legenda: `${melhor.desc} · ${melhor.autor} / Wikimedia Commons (${melhor.licenca})`, nota: melhor.cena, termo: melhor.termo } : null,
    top: notas.slice(0, 3).map((n) => `${n.cena.toFixed(3)}${n.bonusNome ? '+nome' : ''} ${n.titulo.slice(5, 60)}`),
  });
  console.log(`${String(i + 1).padStart(2)}. ${m.titulo.slice(0, 60)}\n    IA (${ia.segundos.toFixed(1)} s): pessoa="${ia.pessoa}" cena="${ia.cena}" buscas=${JSON.stringify(ia.buscas)}\n    ${melhor ? `escolhida (${melhor.cena.toFixed(3)}): ${melhor.titulo}` : 'SEM FOTO que combine'}`);
}
writeFileSync(join(SAIDA, `resultado-${MODELO.replace(/[:.]/g, '-')}.json`), JSON.stringify(resultado, null, 1));
console.log(`\nModelo ${MODELO}: ${materias.length} matérias em ${((Date.now() - t0) / 1000).toFixed(0)} s (IA ${tIA.toFixed(0)} s, CLIP ${(tClip / 1000).toFixed(0)} s para ${nFotos} fotos; o resto é busca/download no Commons).`);
