// MONTADOR DA REVISTA (versão de TESTE, roda só no computador)
//
// Lê a edição em texto (FORMATO-EDICAO.md) e gera o PDF no layout fixo do The Summit, sem IA.
// Usa o Chrome instalado para transformar o HTML em PDF.
//
// Uso: node testes/montador/montar.mjs testes/montador/exemplo/edicao-2026-11-17.txt [--fotos fotos.json]

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join, dirname, resolve, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { buscarFotosExtras, FotosUsadas, chaveNome } from './fotos-extras.mjs';
import { readdirSync } from 'node:fs';
// hifenização em português (o Chrome sozinho não quebra as palavras no PDF)
const { hyphenateHTMLSync } = createRequire(import.meta.url)('hyphen/pt');
const QRCode = createRequire(import.meta.url)('qrcode');
const hifenizar = (h) => hyphenateHTMLSync(h, { minWordLength: 6 });

const AQUI = dirname(fileURLToPath(import.meta.url));
// raiz do site: bot/montador fica dentro do repositório do site (no GitHub e no PC)
const SITE = join(AQUI, '..', '..');
const args = process.argv.slice(2);
const arqTexto = resolve(args.find((a) => a.endsWith('.txt')) || join(AQUI, 'exemplo', 'edicao-2026-11-17.txt'));
const arqFotos = args.includes('--fotos') ? resolve(args[args.indexOf('--fotos') + 1]) : arqTexto.replace(/edicao-(.*)\.txt$/, 'fotos-$1.json');
const FOTOS = existsSync(arqFotos) ? JSON.parse(readFileSync(arqFotos, 'utf8')) : {};
const CHROME = ['C:/Program Files/Google/Chrome/Application/chrome.exe', 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe', '/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/brave-browser'].find(existsSync);

// ---------- molde novo (08/12/2026): Bodoni nos títulos, fotos em duas cores, página "O dia em 4 linhas",
// coluna resumida em uma página com QR para o texto completo no site
// fotos em vermelho e preto (duotono). DUOTONO=nao no ambiente volta às fotos coloridas
// molde Blocos (09/12): fotos coloridas por padrão; DUOTONO=sim volta ao café/vinho
const DUOTONO = process.env.DUOTONO === 'sim';
// tamanho da letra do texto corrido (molde.css: body 12pt desde o visual jovem de 10/12). O montador acha as
// linhas do texto no PDF por esse tamanho: se mudar a letra no molde, mude aqui também
const CORPO_PT = 13.5; // letra grande para ler no carrossel (10/12). Matéria apertada (.aperta) usa CORPO_APERTA
const CORPO_APERTA = 12.5;
// coluna em uma página só (o texto completo vai para o site). COLUNA_COMPLETA=sim no ambiente, ou
// "completa: sim" no bloco da coluna, mantém a coluna inteira na revista
const COLUNA_COMPLETA = process.env.COLUNA_COMPLETA === 'sim';
const LIMITE_COLUNA = 2600; // letras da coluna resumida (diminui sozinho se passar de uma página)
const RETRATO = new Map(); // coluna -> retrato do colunista (foto do cabeçalho da coluna resumida)
// mesmo endereço que o botão 🌐 cria no site (bot/robo/publicar.mjs, slugify + "coluna-")
const slugSite = (s, max = 60) => {
  let slug = String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (slug.length > max) slug = slug.slice(0, max).replace(/-[^-]*$/, '');
  return slug || 'materia';
};
const urlColuna = (m) => {
  const base = slugSite(m.titulo);
  return `https://thesummitbrasil.com.br/materia/${base.startsWith('coluna') ? base : 'coluna-' + base}`;
};
const resumida = (m) => /coluna/i.test(m.secao || '') && !COLUNA_COMPLETA && !/^sim$/i.test(m.completa || '');
// primeiros parágrafos da coluna até o limite de letras; nunca termina num intertítulo solto
function resumirColuna(corpo, limite, linhaFina = '') {
  const so = (x) => x.replace(/[*_]/g, '').toLowerCase().replace(/[^\p{L}\d]/gu, '');
  let blocos = corpo.split(/\n\s*\n/).map((b) => b.trim()).filter(Boolean);
  // 1º parágrafo igual à linha fina (o colunista costuma abrir com o subtítulo em itálico): sai
  if (blocos.length > 1 && linhaFina && so(blocos[0]).slice(0, 50) === so(linhaFina).slice(0, 50)) blocos = blocos.slice(1);
  // frase curta solta, sem ponto final ("Primeiro, o cenário de fora"): vira intertítulo
  blocos = blocos.map((b, k) => (k > 0 && !/\n/.test(b) && b.length < 70 && !/[.!?:;,”"]$/.test(b) && !/^(##|:::|-\s|\d+\.\s)/.test(b) ? `## ${b}` : b));
  const out = [];
  let total = 0;
  for (const b of blocos) {
    if (out.length && total + b.length > limite) break;
    out.push(b);
    total += b.length;
  }
  const solto = (b) => /^##/.test(b) || (b.length < 70 && !/[.!?:”"]$/.test(b));
  while (out.length > 1 && solto(out.at(-1))) out.pop();
  return { texto: out.join('\n\n'), cortou: out.length < blocos.length };
}

// ------------------------------------------------------------ leitura do texto

// códigos de acento que às vezes vêm dos sites (ex.: "&eacute;") viram a letra certa
const ACENTOS = { aacute: 'á', eacute: 'é', iacute: 'í', oacute: 'ó', uacute: 'ú', Aacute: 'Á', Eacute: 'É', Iacute: 'Í', Oacute: 'Ó', Uacute: 'Ú', atilde: 'ã', otilde: 'õ', Atilde: 'Ã', Otilde: 'Õ', acirc: 'â', ecirc: 'ê', ocirc: 'ô', Acirc: 'Â', Ecirc: 'Ê', Ocirc: 'Ô', agrave: 'à', Agrave: 'À', ccedil: 'ç', Ccedil: 'Ç', uuml: 'ü', ntilde: 'ñ', nbsp: ' ', quot: '"', apos: "'", ldquo: '“', rdquo: '”', lsquo: '‘', rsquo: '’', ndash: '–', mdash: '—', hellip: '…', ordm: 'º', ordf: 'ª', deg: '°', euro: '€' };
const tirarCodigos = (t) =>
  t.replace(/&(?:amp;)?(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, n) =>
    n[0] === '#' ? String.fromCodePoint(n[1].toLowerCase() === 'x' ? parseInt(n.slice(2), 16) : +n.slice(1)) : ACENTOS[n] ?? m);

function lerEdicao(txt) {
  const blocos = tirarCodigos(txt.replace(/\r/g, '')).split(/^=== (EDIÇÃO|MATÉRIA|AGENDA) ===\s*$/m).slice(1);
  const out = { edicao: {}, materias: [], agenda: '' };
  for (let i = 0; i < blocos.length; i += 2) {
    const tipo = blocos[i];
    const [cab, ...resto] = blocos[i + 1].split(/^---\s*$/m);
    const corpo = resto.join('---').trim();
    const campos = {};
    let lista = null;
    for (const l of cab.split('\n')) {
      if (!l.trim()) continue;
      const item = l.match(/^\s*-\s+(.*)$/);
      if (item && lista) {
        campos[lista].push(item[1].trim());
        continue;
      }
      const m = l.match(/^([a-z_]+):\s*(.*)$/);
      if (!m) continue;
      if (m[2] === '') {
        lista = m[1];
        campos[lista] = [];
      } else {
        lista = null;
        campos[m[1]] = m[2].trim();
      }
    }
    if (tipo === 'EDIÇÃO') out.edicao = campos;
    else if (tipo === 'MATÉRIA') out.materias.push({ ...campos, corpo });
    else out.agenda = corpo;
  }
  return out;
}

// ------------------------------------------------------------ texto -> HTML

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const inline = (s) =>
  esc(s)
    // palavras com hífen ("PP-MS", "el-Mandeb", "segunda-feira") não quebram no fim da linha
    .replace(/(?<![\p{L}\p{N}-])([\p{L}\p{N}()]+(?:-[\p{L}\p{N}()]+)+)/gu, '<span class="nq">$1</span>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<em>$2</em>')
    .replace(/\[([^\]]+)\]\((https?:[^)]+)\)/g, '$1')
    .replace(/(R\$|US\$|€|nº|Nº) /g, '$1 '); // "R$ 5,78" não quebra no meio da linha
const par = (s, i) => s.split('|').map((x) => x.trim())[i] || '';

function lista(linhas) {
  const ordenada = /^\d+\.\s/.test(linhas[0]);
  const itens = linhas.map((l) => `<li>${inline(l.replace(/^(-|\d+\.)\s+/, ''))}</li>`).join('');
  return ordenada ? `<ol>${itens}</ol>` : `<ul>${itens}</ul>`;
}

function quadro(titulo, linhas) {
  const html = [];
  let buf = [];
  const flush = () => {
    if (!buf.length) return;
    if (/^(-|\d+\.)\s/.test(buf[0])) html.push(lista(buf));
    else html.push(`<p>${inline(buf.join(' '))}</p>`);
    buf = [];
  };
  for (const l of linhas) {
    if (!l.trim()) flush();
    else if (/^(-|\d+\.)\s/.test(l) !== (buf.length ? /^(-|\d+\.)\s/.test(buf[0]) : /^(-|\d+\.)\s/.test(l))) {
      flush();
      buf.push(l);
    } else buf.push(l);
  }
  flush();
  return `<aside class="quadro"><h4>${esc(titulo)}</h4>${html.join('')}</aside>`;
}

// corpo da matéria: parágrafos, intertítulos (negrito no começo do parágrafo), perguntas e quadros
function corpoHTML(corpo) {
  const linhas = corpo.split('\n');
  const blocos = [];
  let buf = [];
  let intertitulo = null;
  const flush = () => {
    if (!buf.length) return;
    const t = buf.join(' ').trim();
    buf = [];
    if (!t) return;
    if (/^(-|\d+\.)\s/.test(t)) {
      blocos.push(lista(t.split(/\s(?=(?:-|\d+\.)\s)/)));
      return;
    }
    const pre = intertitulo ? `<strong>${inline(intertitulo.replace(/[.:]?$/, '.'))}</strong> ` : '';
    intertitulo = null;
    blocos.push(`<p>${pre}${inline(t)}</p>`);
  };
  for (let i = 0; i < linhas.length; i++) {
    const l = linhas[i];
    const q = l.match(/^:::quadro\s+(.*)$/);
    if (q) {
      flush();
      const dentro = [];
      while (++i < linhas.length && !/^:::\s*$/.test(linhas[i])) dentro.push(linhas[i]);
      blocos.push(quadro(q[1], dentro));
      continue;
    }
    const h = l.match(/^##\s+(.*)$/);
    if (h) {
      flush();
      if (/\?\s*$/.test(h[1])) blocos.push(`<p class="pergunta"><strong>${inline(h[1])}</strong></p>`);
      else intertitulo = h[1];
      continue;
    }
    if (!l.trim()) flush();
    else buf.push(l.trim());
  }
  flush();
  return blocos;
}

// ------------------------------------------------------------ páginas

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

// ---------- fotos: tamanho real do arquivo e posição na página de abertura

// lê largura e altura de um JPG ou PNG sem biblioteca
function dimensoes(arq) {
  try {
    const b = readFileSync(arq);
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    let i = 2;
    while (i < b.length) {
      if (b[i] !== 0xff) { i++; continue; }
      const mk = b[i + 1];
      if (mk >= 0xc0 && mk <= 0xc3) return { w: b.readUInt16BE(i + 7), h: b.readUInt16BE(i + 5) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch {}
  return null;
}
const PX = 0.75; // 1 pixel da foto = 0,75 pt (96 dpi): a foto nunca é esticada além disso
const COLUNA = 244.5; // largura de uma coluna de texto, em pt
const LARG_MEIO = 200; // largura máxima da foto "no meio", entre as colunas
const BASE = 50; // altura (no PDF) do pé da área de texto
const ALT_LEGENDA = 30; // legenda + respiro abaixo da foto

// foto principal escolhida sozinha (1ª foto do Commons) para matéria sem foto no site (edição nova, sem IA)
const PRINCIPAL = new Map(); // matéria -> { arq, legenda }
let CREDITO_CAPA = ''; // crédito da foto da capa (sai da capa e aparece no sumário)
function arquivoFoto(m) {
  const arq = FOTOS[m.titulo];
  if (arq && existsSync(join(SITE, 'public', arq))) return join(SITE, 'public', arq);
  return PRINCIPAL.get(m)?.arq || null;
}

// sorteio que muda a cada edição (semente = número e data), mas é sempre igual para a mesma edição
function sorteador(semente) {
  let s = 0;
  for (const c of String(semente)) s = (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POSICOES = {
  largura: 'largura toda, no alto',
  se: 'canto superior esquerdo',
  sd: 'canto superior direito',
  ie: 'canto inferior esquerdo',
  id: 'canto inferior direito',
  mt: 'meio, no alto',
  mm: 'meio, no centro',
  mb: 'meio, embaixo',
  sem: 'sem foto',
  cheia: 'abertura: foto na página toda',
  painel: 'abertura: painel com foto',
  metade: 'abertura: foto em meia página',
  faixa: 'abertura: foto no alto, café embaixo',
};
// aberturas em página própria (molde Blocos, 09/12): a foto ocupa a página e o texto começa na seguinte
const ABERTURAS = ['cheia', 'painel', 'metade', 'faixa'];
const ehAbertura = (t) => ABERTURAS.includes(t);

function escolherLayouts(materias, semente) {
  const rnd = sorteador(semente);
  let anterior = null;
  let aberturas = 0;
  return materias.map((m) => {
    const arq = arquivoFoto(m);
    const d = arq && dimensoes(arq);
    // sem foto certa = matéria sem foto (nunca o aviso "Foto a enviar" nem foto errada)
    if (!d) return { tipo: 'sem', d: null };
    const deitada = d.h / d.w <= 1.05;
    // matéria de notícia com foto deitada e texto longo: 1ª, 3ª, 5ª... ganham abertura em página própria
    // (alternando foto na página toda e painel vinho com a foto passando por cima), as outras a posição de sempre
    const noticia = !/coluna|editorial|convidado|briefing/i.test(m.secao || '');
    if (deitada && noticia && (m.corpo || '').length >= 800 && aberturas < ABERTURAS.length) {
      // regra do Henrique (09/12): nenhuma página igual à outra. Cada abertura usa um desenho diferente
      if (aberturas < ABERTURAS.length) {
        anterior = ABERTURAS[aberturas++];
        return { tipo: anterior, tipoOriginal: anterior, d };
      }
    }
    // matéria curta (pouco texto): só foto no alto. Foto no meio ou no pé fica mais alta que as colunas e
    // escapa da folha (o Chrome então encolhe a revista inteira; aconteceu com o gráfico do petróleo, 08/12)
    const curta = (m.corpo || '').length < 1500;
    // foto deitada pode atravessar a página; foto em pé fica numa coluna ou no meio
    const todas = curta ? (deitada ? ['largura', 'se', 'sd'] : ['se', 'sd']) : deitada ? ['largura', 'se', 'sd', 'ie', 'id', 'mt', 'mm', 'mb'] : ['se', 'sd', 'ie', 'id', 'mt', 'mm', 'mb'];
    const opcoes = todas.filter((t) => t !== anterior);
    const tipo = opcoes[Math.floor(rnd() * opcoes.length)];
    anterior = tipo;
    return { tipo, tipoOriginal: tipo, d };
  });
}

function medidas(lay) {
  const meio = lay.tipo[0] === 'm';
  let w = Math.min(meio ? LARG_MEIO : COLUNA, lay.d.w * PX);
  let h = (w * lay.d.h) / lay.d.w;
  // matéria apertada (10/12): foto menor nos níveis 4 e 5 do aperto
  const maxH = (meio ? 280 : 320) * (lay.foto || 1);
  if (h > maxH) {
    h = maxH;
    w = (h * lay.d.w) / lay.d.h;
  }
  return { w: Math.round(w), h: Math.round(h) };
}

function legendaDe(m) {
  if (!FOTOS[m.titulo] && PRINCIPAL.has(m)) return esc(PRINCIPAL.get(m).legenda);
  const [desc, cred] = [par(m.foto || '', 0), par(m.foto || '', 1)];
  return desc || cred ? `${esc(desc)}${desc && !/[.!?]$/.test(desc) ? '.' : ''} ${esc(cred || 'Imagem: a definir')}` : '';
}

// foto no alto, largura toda (dentro do cabeçalho da matéria)
function foto(m) {
  const arq = arquivoFoto(m);
  const legenda = legendaDe(m);
  return `<figure class="foto">${arq ? `<img src="${pathToFileURL(arq).href}">` : `<div class="sem-foto">Foto a enviar · ${esc(par(m.foto || '', 0) || m.titulo)}</div>`}${legenda ? `<figcaption>${legenda}</figcaption>` : ''}</figure>`;
}

// foto feita só de <span> (pode entrar no meio de um parágrafo sem quebrar o HTML)
function figura(m, w, estilo = '', maxH = 0) {
  const legenda = legendaDe(m);
  const img = maxH ? `width:auto;height:auto;max-width:${w}pt;max-height:${Math.max(60, maxH)}pt;margin:0 auto` : `width:${w}pt;margin:0 auto`;
  // foto em pé estreita: a legenda usa a largura da coluna (senão quebra em 3 linhas e o fim pula de coluna)
  const larg = !estilo && w < COLUNA ? Math.min(COLUNA, Math.max(w, 210)) : w;
  return `<span class="fig" style="width:${larg}pt;${estilo}"><img src="${pathToFileURL(arquivoFoto(m)).href}" style="${img}">${legenda ? `<span class="cap">${legenda}</span>` : ''}</span>`;
}

// painel da revista que preenche a sobra no fim da matéria (altura exata, em pt)
// desligado a pedido do Henrique (18/11): sobra no fim da página fica em branco. true = volta o painel
const PREENCHER_SOBRA = false;
// fotos extras do assunto no lugar do painel (pedido do Henrique, 18/11). false = sobra fica em branco
const FOTOS_EXTRAS = true;
const LARG_TOTAL = 2 * COLUNA + 20; // as duas colunas + o vão
const MIN_EXTRA = 150; // sobra menor que isso fica em branco (a foto ficaria pequena demais)
let EXTRAS = {}; // índice da matéria -> fotos candidatas (fotos-extras.mjs)
let estadoGlobal = null; // o estado da montagem, para as funções de foto saberem o que já está na página

// tamanho em que a foto cabe numa caixa, sem cortar, sem distorcer e sem esticar além do original
function caber(f, maxW, maxH) {
  const s = Math.min(maxW / f.w, maxH / f.h, PX);
  return { w: Math.floor(f.w * s), h: Math.floor(f.h * s) };
}
// ---------- foto extra DENTRO do texto (pedido do Henrique, 18/11): fica numa coluna da última página,
// o texto contorna e desce; a altura é ajustada volta a volta até o branco no fim ficar mínimo.
const M3 = ''; // marcador invisível: onde entra a foto extra no texto
const ALT_EX_TXT = 36; // legenda (até 2 linhas) + respiro, na foto dentro do texto
const MIN_FOTO_TXT = 110; // foto no texto menor que isso não vale a pena
// a foto que, numa coluna, chega mais perto da altura pedida (sem passar, sem esticar, sem cortar)
function escolherNoTexto(i, alt) {
  let melhor = null;
  for (const f of EXTRAS[i] || []) {
    const t = caber(f, COLUNA, alt - ALT_EX_TXT);
    if (f.retrato && t.w >= 120) return { ...f, ...t }; // coluna: o retrato do autor vem primeiro
    if (t.w >= 150 && (!melhor || t.h > melhor.h + 2)) melhor = { ...f, ...t };
  }
  return melhor;
}
// a maior altura que uma foto extra consegue ter numa coluna
function alturaMaxNoTexto(i) {
  const f = escolherNoTexto(i, 300 + ALT_EX_TXT); // no máximo ~300 pt: o resto da sobra vira arte com texto
  return f ? f.h + ALT_EX_TXT : 0;
}
function fotoNoTextoHTML(i, alt) {
  const f = escolherNoTexto(i, alt);
  if (!f) return '';
  // legenda em 8,3 pt (ver fotoExtra): a medição da sobra não a confunde com texto
  return `<span class="flt alto" style="height:${f.h + ALT_EX_TXT}pt"><span class="fig" style="width:${Math.max(f.w, 200)}pt"><img src="${pathToFileURL(f.arq).href}" style="width:${f.w}pt;height:${f.h}pt;margin:0 auto"><span class="cap" style="font-size:8.3pt">${esc(f.legenda)}</span></span></span>`;
}

// fotos lado a lado, todas com a mesma altura, ocupando a largura das duas colunas
const VAO_LINHA = 12;
function fileira(fotos, maxH) {
  const soma = fotos.reduce((s, f) => s + f.w / f.h, 0);
  let h = Math.min(maxH, (LARG_TOTAL - VAO_LINHA * (fotos.length - 1)) / soma, ...fotos.map((f) => f.h * PX));
  return fotos.map((f) => ({ ...f, w: Math.floor((h * f.w) / f.h), h: Math.floor(h) }));
}
function combinacoes(lista, k, ini = 0, atual = [], out = []) {
  if (atual.length === k) return out.push(atual), out;
  for (let j = ini; j < lista.length; j++) combinacoes(lista, k, j + 1, [...atual, lista[j]], out);
  return out;
}
// ---------- destaques tipográficos (pedido do Henrique, 20/11): menos foto, mais arte com o próprio texto.
// Os textos das artes usam 17 pt ou mais (ou 8,2 pt): a medição da sobra só olha 8,4 a 16,5 pt.
const semMd = (s = '') => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
// frases fortes do texto (sem IA): 70 a 190 letras, fora do 1º parágrafo; com número ou aspas valem mais
// uma frase termina em . ! ? seguido de espaço e maiúscula (ou fim): o ponto de "1.300" ou "22.nov" não corta
const FRASE = /\S.*?[.!?]+[”"]?(?=\s+[“"\p{Lu}]|\s*$)/gsu;
const VEICULOS =/\b(G1|Folha|Valor|CNN|Estadão|Estado de|Agência|JOTA|Reuters|Poder360|Metrópoles|Globo|UOL|InfoMoney|Bloomberg|segundo (o|a|os|as)|de acordo com|informou|afirmou ao|disse ao|não veio|pedido)\b/i;
function frasesDestaque(m) {
  const out = [];
  let secao = '';
  let k = 0;
  for (const bloco of (m.corpo || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
    const h = bloco.match(/^##\s+(.*)/);
    if (h) {
      secao = h[1];
      const resto = bloco.replace(/^##.*\n?/, '').trim();
      if (!resto) continue;
    }
    if (/^(:::|-\s|\d+\.\s)/.test(bloco) || k++ === 0) continue; // pula quadro, lista e o 1º parágrafo
    // frases do "O que muda agora" / "Por que importa" fecham a matéria: são as melhores para destaque
    const conclusao = /muda|importa|próxim|vem agora|o que fica|o que esperar/i.test(secao) ? 3 : 0;
    for (const f of semMd(bloco.replace(/^##.*\n?/, '')).match(FRASE) || []) {
      const s = f.trim();
      if (s.length < 70 || s.length > 190 || !/^[“"\p{Lu}]/u.test(s) || VEICULOS.test(s)) continue;
      if (/^(Em \d{4},|Ele |Ela |Eles |Elas |Isso |Mas |E |O texto |A medida )/.test(s)) continue; // não se sustenta sozinha
      if (m.citacao && s.includes(par(m.citacao, 0).slice(0, 30))) continue;
      if (m.em_uma_linha && s.slice(0, 40) === semMd(m.em_uma_linha).slice(0, 40)) continue;
      const nota = conclusao + (/\d/.test(s) ? 1.5 : 0) + (s.length >= 90 && s.length <= 160 ? 1 : 0) - k * 0.03;
      out.push({ s, nota });
    }
  }
  return out
    .filter((x) => !CLICHE.test(x.s) && !noQuadro(m, x.s))
    .sort((a, b) => b.nota - a.nota)
    .map((x) => x.s);
}
// frases que não servem de destaque (frase de praxe, igual em toda matéria)
const CLICHE = /revista segue acompanhando|próximas edições|ao longo do dia|veículos? (noticiaram|noticiou|deram)|entre eles/i;
// a frase já está num quadro ou lista da matéria? (destaque repetindo o quadro logo acima fica feio)
const soLetras = (s) => semMd(s).toLowerCase().replace(/[^\p{L}\d]/gu, '');
function noQuadro(m, s) {
  const listas = (m.corpo || '').split(/\n\s*\n/).filter((b) => /^(:::|-\s|\d+\.\s)/m.test(b.trim())).map(soLetras).join('|');
  return listas.includes(soLetras(s).slice(0, 50));
}
// reserva (quando nenhuma frase forte cabe): qualquer frase inteira do texto, inclusive do 1º parágrafo
function frasesReserva(m) {
  const fortes = frasesDestaque(m);
  const out = [];
  for (const bloco of (m.corpo || '').split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean)) {
    if (/^(:::|-\s|\d+\.\s)/.test(bloco)) continue;
    for (const f of semMd(bloco.replace(/^##.*\n?/, '')).match(FRASE) || []) {
      const s = f.trim().replace(/^(Na imprensa|O que muda agora|Por que importa|Contexto)\.\s*/i, '');
      if (s.length < 45 || s.length > 240 || !/^[“"\p{Lu}]/u.test(s) || CLICHE.test(s) || fortes.includes(s)) continue;
      if (/^(Ele |Ela |Eles |Elas |Isso |Mas |E )/.test(s) || noQuadro(m, s)) continue;
      if (m.citacao && s.includes(par(m.citacao, 0).slice(0, 30))) continue;
      out.push(s);
    }
  }
  return [...fortes, ...out];
}
// o "Em uma linha" que só repete o começo do texto não vira arte (o leitor acabou de ler a mesma frase)
function repeteAbertura(m, t) {
  const ini = semMd((m.corpo || '').split(/\n\s*\n/).find((p) => p.trim() && !/^(##|:::|-\s)/.test(p.trim())) || '');
  const so = (s) => s.toLowerCase().replace(/[^\p{L}\d]/gu, '');
  return t && so(ini).includes(so(t).slice(0, 60));
}
// a maior letra (entre 17 pt e "max") em que o texto cabe na caixa. PT Serif: ~0,52 em por letra no itálico,
// ~0,58 no negrito; mais uma folga de 8% porque a palavra que não cabe desce inteira para a linha de baixo
function letraQueCabe(txt, larg, alt, max = 34, min = 17, negrito = false) {
  for (let s = max; s >= min; s -= 0.5) {
    const porLinha = Math.max(1, Math.floor((larg / (s * (negrito ? 0.58 : 0.53))) * 0.92));
    const linhas = Math.ceil(txt.length / porLinha);
    if (linhas * s * 1.28 <= alt) return { s, alt: Math.ceil(linhas * s * 1.28) };
  }
  return null;
}
// sem nada que caiba: só o sinal de fim de matéria e o branco (nada de anúncio da revista no meio das matérias)
const fimVazio = (h) => `<aside class="fim-vazio" style="height:${Math.floor(h)}pt"><span>■</span></aside>`;
// número em destaque no fim de uma coluna: cifra grande em vermelho + o que ela mede
function numeroDestaque(m, larg, h) {
  for (const n of m.numeros || []) {
    const v = par(n, 0);
    const r = par(n, 1);
    if (!v || !r) continue;
    const s = Math.min(54, Math.floor(larg / (v.length * 0.6)), Math.floor((h - 50) / 1.1));
    if (s < 26) continue;
    return `<span class="n-val" style="font-size:${s}pt">${esc(v)}</span><span class="n-rot">${esc(r)}</span>`;
  }
  return '';
}
// arte no fim da matéria, na altura exata da sobra: frase em destaque + "Em uma linha" em letra grande,
// com linhas vermelhas; uma foto só se a matéria ainda não tem foto extra e sobra muito espaço
function arteFim(m, i, alt) {
  if (!alt || alt < 40) return '';
  const H = Math.floor(alt);
  const aj = estadoGlobal?.ajustes[i] || {};
  const larg = LARG_TOTAL - 40;
  const VAO = 14;
  // 1. quais peças entram (cada uma precisa caber pelo menos em 17 pt)
  const tLinha = aj.emFim && m.em_uma_linha && !repeteAbertura(m, semMd(m.em_uma_linha)) ? semMd(m.em_uma_linha) : '';
  const tFrase = frasesDestaque(m)[0] || '';
  const minLinha = tLinha ? (letraQueCabe(tLinha, larg, 1e4, 17, 17, true)?.alt || 0) + 50 : 0;
  const minFrase = tFrase ? (letraQueCabe(tFrase, larg - 40, 1e4, 17, 17)?.alt || 0) + 36 : 0;
  const usaLinha = tLinha && minLinha <= H - 8;
  // sobra muito grande: uma foto (única, de assunto diferente) e o texto fica com o resto
  let foto = '';
  let altFoto = 0;
  if (H >= 330) {
    const reserva = usaLinha ? Math.max(minLinha, 150) + VAO : tFrase ? Math.max(minFrase, 130) + VAO : 0;
    const e = escolherExtra(i, Math.min(H - 8 - reserva, 380));
    if (e) {
      const f = e.fotos[0];
      foto = `<span class="ex-fig" style="width:${Math.max(f.w, 230)}pt"><img src="${pathToFileURL(f.arq).href}" style="width:${f.w}pt;height:${f.h}pt"><span class="ex-cap">${esc(f.legenda)}</span></span>`;
      altFoto = f.h + 40 + VAO;
    }
  }
  const sobraTxt = H - 8 - altFoto;
  // frase do texto só se couber junto, e sem deixar as duas artes apertadas
  const usaFrase = tFrase && (usaLinha ? minLinha + minFrase + VAO <= sobraTxt && sobraTxt >= 240 : minFrase <= sobraTxt);
  if (!usaLinha && !usaFrase && !foto) {
    // nenhuma frase forte coube: uma frase do próprio texto em destaque; senão, só o branco com o sinal de fim
    // matéria curta (1 ou 2 parágrafos): repetir a frase que está logo acima fica estranho, a linha fina vem antes
    const curta = (m.corpo || '').split(/\n\s*\n/).filter((p) => p.trim() && !/^(##|:::|-\s)/.test(p.trim())).length <= 2;
    let fr = curta ? null : frasesReserva(m).find((s) => letraQueCabe(s, larg - 40, H - 44, 30));
    // sem frase que sirva: a linha fina (que não está no texto) vira arte de "Contexto"
    const lf = semMd(m.linha_fina || '').trim();
    const lfCabe = !fr && H >= 90 && lf.length >= 40 && !repeteAbertura(m, lf) ? letraQueCabe(lf, larg, H - 50, 30, 17, true) : null;
    if (lfCabe) return `<aside class="arte-fim" style="height:${H}pt"><div class="arte arte-linha" style="flex:1"><span class="a-rot">Contexto</span><span class="a-txt" style="font-size:${lfCabe.s}pt">${esc(lf)}</span></div></aside>`;
    if (!fr && curta) fr = frasesReserva(m).find((s) => letraQueCabe(s, larg - 40, H - 44, 30));
    if (!fr || H < 70) return fimVazio(H);
    const f = letraQueCabe(fr, larg - 40, H - 44, 30);
    return `<aside class="arte-fim" style="height:${H}pt"><div class="arte arte-frase" style="flex:1"><span class="a-aspas">“</span><span class="a-txt" style="font-size:${f.s}pt">${esc(fr)}</span></div></aside>`;
  }
  // 2. peças de texto: frase(s) do texto e o "Em uma linha". Cada peça comporta ~240 pt; se a sobra
  // for maior, entra mais uma frase (nunca uma arte esticada com buraco dentro)
  const frasesTodas = frasesDestaque(m);
  const pecas = [];
  if (usaFrase) pecas.push({ tipo: 'frase', t: tFrase });
  for (let k = 1; k < frasesTodas.length && (pecas.length + (usaLinha ? 1 : 0)) * 240 + pecas.length * VAO < sobraTxt - 200 && pecas.length < 3; k++)
    pecas.push({ tipo: 'frase', t: frasesTodas[k] });
  if (usaLinha) pecas.push({ tipo: 'linha', t: tLinha });
  const livreTxt = sobraTxt - (pecas.length - 1) * VAO;
  const max = pecas.length > 1 ? 30 : 36;
  const html = pecas.map((p) => {
    const parte = Math.floor((livreTxt * (p.tipo === 'linha' ? 1.2 : 1)) / (pecas.length + (usaLinha && pecas.length > 1 ? 0.2 : 0)));
    if (p.tipo === 'linha') {
      const f = letraQueCabe(p.t, larg, parte - 50, max, 17, true);
      return f ? `<div class="arte arte-linha" style="flex:1.2"><span class="a-rot">Na prática</span><span class="a-txt" style="font-size:${f.s}pt">${esc(p.t)}</span></div>` : '';
    }
    const f = letraQueCabe(p.t, larg - 40, parte - 36, max);
    return f ? `<div class="arte arte-frase" style="flex:1"><span class="a-aspas">“</span><span class="a-txt" style="font-size:${f.s}pt">${esc(p.t)}</span></div>` : '';
  });
  // a foto fica entre a 1ª frase e o resto
  return `<aside class="arte-fim" style="height:${H}pt">${html.slice(0, 1).join('')}${foto}${html.slice(1).join('')}</aside>`;
}

// uma foto só, na largura toda, para a sobra que a tipografia não cobre. Nunca se a matéria já tem
// foto extra no texto (pedido do Henrique: não encher a página de fotos nem repetir o assunto)
function escolherExtra(i, alt) {
  const aj = estadoGlobal?.ajustes[i];
  if (aj?.ex?.h > 0) return null;
  const cands = (EXTRAS[i] || []).filter((f) => !f.retrato);
  if (!FOTOS_EXTRAS || !cands.length || !alt || alt < MIN_EXTRA) return null;
  const opcoes = [];
  const ALT_EX = 40; // legenda da foto extra (até 2 linhas, o crédito é comprido) + respiro
  const maxH1 = alt - ALT_EX - 4;
  for (const f of cands) {
    const t = caber(f, LARG_TOTAL, maxH1);
    if (t.w >= 160) opcoes.push({ modo: 'um', fotos: [{ ...f, ...t }] });
  }
  if (!opcoes.length) return null;
  // nota: área coberta (fileira perde um pouco, para não virar sempre fileira)
  const nota = (o) => o.fotos.reduce((s, f) => s + f.w * f.h, 0) * (o.modo === 'linha' ? 0.92 : 1);
  const melhor = opcoes.sort((a, b) => nota(b) - nota(a))[0];
  melhor.alt = melhor.modo === 'linha' ? melhor.fotos[0].h : melhor.fotos.reduce((s, f) => s + f.h, 0);
  return melhor;
}
// bloco das fotos extras, com a altura exata da sobra. A legenda usa 8,3 pt (não 8,5) de propósito:
// assim a medição da sobra não a enxerga como conteúdo e a altura não fica oscilando.
// Sem foto que caiba (sobra pequena ou matéria sem foto): entra uma faixa da revista (Instagram, site...).
function fotoExtra(i, alt) {
  const e = escolherExtra(i, alt);
  if (!e) return fimVazio(alt);
  const figs = e.fotos
    .map((f) => `<span class="ex-fig" style="width:${e.modo === 'linha' ? f.w : Math.max(f.w, 230)}pt"><img src="${pathToFileURL(f.arq).href}" style="width:${f.w}pt;height:${f.h}pt"><span class="ex-cap">${esc(f.legenda)}</span></span>`)
    .join('');
  // foto limitada pela largura deixa sobra embaixo: uma faixa fina da revista completa o espaço
  // altura real da legenda (8,3 pt, linhas de 11 pt): ~3,7 pt por letra na largura da foto
  const capAlt = (f) => Math.ceil((f.legenda.length * 3.7) / Math.max(f.w, 230)) * 11 + 6;
  const usado = e.modo === 'linha' ? e.alt + Math.max(...e.fotos.map((f) => Math.min(44, Math.ceil((f.legenda.length * 3.7) / f.w) * 11) + 6)) : e.fotos.reduce((s, f) => s + f.h + capAlt(f), 0) + (e.fotos.length - 1) * 12;
  const resto = Math.floor(alt - usado - 12);
  const faixa = ''; // sem faixa da revista no meio das matérias (pedido do Henrique, 23/11)
  void resto;
  if (e.modo === 'linha') return `<aside class="extra" style="height:${Math.floor(alt)}pt"><span class="ex-linha">${figs}</span>${faixa}</aside>`;
  return `<aside class="extra" style="height:${Math.floor(alt)}pt">${figs}${faixa}</aside>`;
}

// ---------- faixas da revista: preenchem a sobra que nenhuma foto cobre (pedido do Matheus, 20/11: nenhum branco)
// Os textos usam 8,2 pt ou 17 pt para cima de propósito: a medição da sobra só olha 8,4 a 16,5 pt.
const LINKS = (() => {
  const yml = existsSync(join(SITE, 'content', 'config', 'site.yml')) ? readFileSync(join(SITE, 'content', 'config', 'site.yml'), 'utf8') : '';
  const pega = (k) => yml.match(new RegExp(`^\\s*${k}:\\s*"?([^"\\n]*)"?`, 'm'))?.[1]?.trim() || '';
  return { instagram: pega('instagram') || 'https://www.instagram.com/thesummitodos/', newsletter: pega('newsletter') || 'https://thesummitbrasil.com.br/#newsletter', site: 'https://thesummitbrasil.com.br' };
})();
const QR = {}; // link -> SVG (preenchido no começo da montagem)
async function prepararQR(extras = []) {
  for (const l of [...Object.values(LINKS), ...extras].filter(Boolean))
    QR[l] = await QRCode.toString(l, { type: 'svg', margin: 1, color: { dark: '#15110F', light: '#F1F1EE' } });
}
// QR de um link qualquer (o da coluna é feito na hora: cada coluna tem o seu endereço)
const qrLink = (link, tam) => (QR[link] ? qr(link, tam) : '');
const qr = (link, tam) => (QR[link] ? `<span class="qr" style="width:${tam}pt;height:${tam}pt">${QR[link]}</span>` : '');
const FAIXAS = [
  { t: 'Siga o The Summit no Instagram', curto: 'Siga @thesummitodos', s: '@thesummitodos · notícias e reels ao longo do dia', link: LINKS.instagram },
  { t: 'Todas as matérias em thesummitbrasil.com.br', curto: 'thesummitbrasil.com.br', s: 'Leia, pesquise e compartilhe', link: LINKS.site },
  { t: 'Receba o The Summit no seu e-mail', curto: 'Assine a newsletter', s: 'Newsletter do The Summit', link: LINKS.newsletter },
  { t: 'Gostou? Mande esta edição para um amigo', curto: 'Compartilhe a edição', s: 'The Summit · política, economia, religião e direito', link: LINKS.site },
];
function faixaCasa(alt, k = 0) {
  if (!alt || alt < 40) return '';
  const h = Math.floor(alt);
  if (h >= 170) return blocoCasa(h);
  const f = FAIXAS[k % FAIXAS.length];
  const tam = Math.min(h - 16, 96);
  return `<aside class="casa faixa" style="height:${h}pt"><span class="c-txt"><span class="c-t">${esc(f.t)}</span>${h >= 62 ? `<span class="c-s">${esc(f.s)}</span>` : ''}</span>${tam >= 34 ? qr(f.link, tam) : ''}</aside>`;
}
// fim da coluna mais curta: uma frase do texto em destaque (letra grande, linhas vermelhas);
// se nenhuma couber, um cartão estreito da revista
function fimDeColuna(m, i, alt) {
  const h = Math.floor(alt);
  const frases = frasesDestaque(m);
  const fr = frases[1] || (!estadoGlobal?.ajustes[i]?.preenche ? frases[0] : null); // não repete a frase do fim
  const usadaNoFim = estadoGlobal?.ajustes[i]?.preenche ? frases[0] : null;
  const opcoes = [fr, ...frasesReserva(m).filter((s) => s !== usadaNoFim && s !== fr)].filter(Boolean);
  const achou = h >= 70 && opcoes.map((s) => ({ s, c: letraQueCabe(s, COLUNA - 8, h - 34, 24) })).find((o) => o.c);
  if (achou) return `<aside class="col-fim arte arte-col" style="height:${h}pt"><span class="a-txt" style="font-size:${achou.c.s}pt">${esc(achou.s)}</span></aside>`;
  // nenhuma frase cabe: fica em branco. (Número em destaque desligado: os rótulos dos números ainda saem
  // fracos do redator; ligar quando melhorarem trocando a linha abaixo por numeroDestaque(m, COLUNA - 16, h).)
  return `<aside class="col-fim" style="height:${h}pt"></aside>`;
}

// bloco grande (sobra alta sem foto, e o fechamento depois das Fontes)
function blocoCasa(h) {
  const grande = h >= 330;
  const tam = Math.max(46, Math.min(grande ? 120 : 84, Math.floor((h - 120) / 1.4)));
  const canais = [
    { link: LINKS.instagram, r: 'Instagram @thesummitodos' },
    { link: LINKS.site, r: 'thesummitbrasil.com.br' },
    { link: LINKS.newsletter, r: 'Newsletter' },
  ].filter((c) => QR[c.link]);
  return `<aside class="casa bloco${grande ? ' grande' : ''}" style="height:${h}pt">
    <span class="c-marca">THE <span>SUMMIT</span></span>
    <span class="c-lema">Política, economia, religião e direito, temas juntos e misturados.</span>
    ${h >= 230 ? `<span class="c-qrs">${canais.map((c) => `<span class="c-qr">${qr(c.link, tam)}<span class="c-s">${c.r}</span></span>`).join('')}</span>` : ''}
    ${h >= 200 ? '<span class="c-s">Salve e compartilhe · até a próxima edição</span>' : ''}
  </aside>`;
}

function painelPreenche(alt) {
  if (!alt || alt < 50) return '';
  const grande = alt >= 200;
  const medio = alt >= 110;
  return `<aside class="preenche${grande ? ' grande' : medio ? ' medio' : ''}" style="height:${Math.floor(alt)}pt">
    ${medio ? '<div class="p-marca">THE SUMMIT</div>' : ''}
    <div class="p-lema">Política, economia, religião e direito, temas juntos e misturados.</div>
    ${medio ? '<div class="p-canais">INSTAGRAM @THESUMMITODOS · THESUMMITBRASIL.COM.BR</div>' : ''}
    ${grande ? '<div class="p-canais">RECEBA O THE SUMMIT NO SEU E-MAIL: ASSINE A NEWSLETTER EM THESUMMITBRASIL.COM.BR</div>' : ''}
  </aside>`;
}

// marcadores invisíveis: onde entra o elemento da 1ª coluna e o da 2ª coluna
const M1 = '';
const M2 = '';
// acha o trecho no texto original comparando só as letras (o PDF às vezes "come" espaços
// em linha justificada) e põe o marcador antes da primeira palavra do trecho
function inserirMarca(corpo, trecho, marca) {
  if (!trecho) return corpo;
  // ignora espaço, negrito, "#" e pontuação de intertítulo (o PDF mostra "O que muda agora." com ponto)
  const alvo = trecho.replace(/[\s*#.:]/g, '').slice(0, 28);
  if (alvo.length < 10) return corpo;
  let compacto = '';
  const mapa = [];
  for (let i = 0; i < corpo.length; i++) {
    if (/[\s*#.:]/.test(corpo[i])) continue;
    compacto += corpo[i];
    mapa.push(i);
  }
  let idx = compacto.indexOf(alvo, 15);
  // precisa começar no início de uma palavra
  while (idx >= 0 && mapa[idx] > 0 && /[\p{L}\p{N}]/u.test(corpo[mapa[idx] - 1])) idx = compacto.indexOf(alvo, idx + 1);
  if (idx < 0) return corpo;
  const pos = mapa[idx];
  return corpo.slice(0, pos) + marca + corpo.slice(pos);
}

function paginaMateria(m, i, estado) {
  const secao = (m.secao || '').toLowerCase();
  const ehColuna = /coluna/.test(secao);
  const etiqueta = ehColuna ? `Coluna · ${m.autor || 'Matheus Senra'}` : m.etiqueta;
  const numeros = (m.numeros || []).slice(0, 4);
  const lay = estado.layouts[i];
  const aj = estado.ajustes[i] || {};
  const curta = ehColuna && resumida(m);
  const corpoBase = curta ? m.corpoResumo ?? m.corpo ?? '' : m.corpo || '';
  const comExtra = aj.ex?.marca && aj.ex.h > 0 ? inserirMarca(corpoBase, aj.ex.marca, M3) : corpoBase;
  if (aj.ex) aj.ex.achou = comExtra.includes(M3);
  let texto = inserirMarca(inserirMarca(comExtra, aj.m1, M1), aj.m2, M2);
  const blocos = corpoHTML(texto);
  if (m.citacao) {
    // posição da citação: 40% do texto; muda de lugar se deixar buraco no pé de uma coluna (ver ajustar)
    const pos = Math.min(blocos.length - 1, Math.max(2, Math.round(blocos.length * 0.4) + (aj.olho?.desloc || 0)));
    const autor = par(m.citacao, 1);
    blocos.splice(pos, 0, `<blockquote class="olho"><p>“${inline(par(m.citacao, 0))}”</p>${autor ? `<cite>${esc(autor)}</cite>` : ''}</blockquote>`);
  }
  // com sobra no fim, o "Em uma linha" sai do quadrinho e vira a arte do fim (arteFim)
  if (m.em_uma_linha && !aj.emFim) blocos.push(`<aside class="quadro pratica"><h4>Na prática</h4><p>${inline(m.em_uma_linha)}</p></aside>`);
  // coluna resumida: o fim manda para o texto completo no site (QR com o endereço da coluna)
  if (curta && m.cortou) blocos.push(`<aside class="continua">${qrLink(urlColuna(m), 58)}<span class="ct-txt"><span class="ct-t">Continue lendo no site</span><span class="ct-u">${esc(urlColuna(m).replace('https://', ''))}</span></span></aside>`);
  // coluna da direita mais curta na última página: foto ou faixa da largura de uma coluna no fim dela
  if (aj.col?.h >= 30 && !m.compacta) {
    const ultimo = blocos.length - 1;
    // sobra pequena e a coluna termina num quadro: o próprio quadro cresce até o pé (texto centralizado)
    if (aj.col.h < 80 && blocos[ultimo].startsWith('<aside class="quadro">'))
      blocos[ultimo] = blocos[ultimo].replace('<aside class="quadro">', `<aside class="quadro" style="padding-top:${12 + Math.floor(aj.col.h / 2)}pt;padding-bottom:${6 + Math.floor(aj.col.h / 2)}pt">`);
    else blocos.push(fimDeColuna(m, i, aj.col.h));
  }
  let corpo = blocos.map((b) => (/^<(blockquote|aside)/.test(b) ? b : hifenizar(b))).join('\n');
  corpo = corpo.replace('<p>', '<p class="abre">'); // capitular no primeiro parágrafo

  let fotoTopo = '';
  let antes = '';
  let e1 = '';
  let e2 = '';
  const t = lay.tipo;
  if (ehAbertura(t)) fotoTopo = '';
  else if (t === 'largura' || t === 'sem') fotoTopo = arquivoFoto(m) ? foto(m) : '';
  else {
    const { w, h } = medidas(lay);
    if (t[0] !== 'm') {
      // foto num canto: ocupa uma coluna; no alto ou no pé
      // no pé: o espaço vai da linha marcada até o fim da coluna, e a foto encosta no pé
      const altPe = t === 'ie' ? aj.alt1 : aj.alt2;
      const flt = `<span class="flt ${t[0] === 'i' ? 'pe' : 'alto'}"${t[0] === 'i' && altPe ? ` style="height:${altPe}pt"` : ''}>${figura(m, w, '', t[0] === 'i' && altPe ? altPe - ALT_LEGENDA : 0)}</span>`;
      if (t === 'se') antes = flt;
      else if (t === 'sd' || t === 'id') e2 = flt;
      else e1 = flt;
    } else {
      // foto no meio: um "buraco" em cada coluna; a foto fica dentro do buraco da 1ª coluna
      // e passa por cima do vão até a 2ª coluna (centralizada entre as duas)
      const lado = Math.round(w / 2 - 10 + 9);
      const alt1 = t === 'mb' && aj.alt1 ? aj.alt1 : h + ALT_LEGENDA;
      const alt2 = t === 'mb' && aj.alt2 ? Math.min(aj.alt2, alt1) : alt1;
      const b1 = `<span class="buraco b1${t === 'mb' ? ' pe' : ''}" style="width:${lado}pt;height:${alt1}pt">${figura(m, w, 'margin-left:9pt', t === 'mb' && aj.alt1 ? alt1 - ALT_LEGENDA : 0)}</span>`;
      const b2 = `<span class="buraco b2" style="width:${lado}pt;height:${alt2}pt"></span>`;
      if (t === 'mt') antes = b1;
      else e1 = b1;
      e2 = b2;
    }
  }
  // se não achou no texto a linha marcada, a foto vai para o alto da 1ª coluna (nunca some)
  const faltou = (aj.m1 && e1 && !corpo.includes(M1)) || (aj.m2 && e2 && !corpo.includes(M2));
  if (faltou && arquivoFoto(m)) {
    const { w } = medidas(lay);
    antes = `<span class="flt alto">${figura(m, Math.min(w, COLUNA))}</span>`;
    e1 = '';
    e2 = '';
    estado.avisos?.add(`${m.titulo.slice(0, 40)}: posição "${POSICOES[t]}" não encaixou, foto foi para o canto superior esquerdo [${aj.m1 || ""} | ${aj.m2 || ""}]`);
  }
  corpo = corpo.replace(M1, aj.m1 ? e1 : '').replace(M2, aj.m2 ? e2 : '').split(M1).join('').split(M2).join('');
  corpo = corpo.replace(M3, aj.ex?.h > 0 ? fotoNoTextoHTML(i, aj.ex.h) : '').split(M3).join('');
  const selo = ehColuna && m.revisada !== 'sim' ? '<div class="selo">Rascunho · para revisão do autor</div>' : '';
  const retrato = curta && RETRATO.get(m);
  const cabecalho = curta
    ? `<header class="col-cab">
    ${retrato ? `<div class="col-retrato"><img src="${pathToFileURL(retrato.arq).href}"><span class="col-cred">${esc(m.autor || 'Matheus Senra')}. Imagem: reprodução</span></div>` : ''}
    <div class="col-tit">
      <div class="etiqueta">${esc(etiqueta || '')}</div>
      <h1>${inline(m.titulo)}</h1>
      <p class="linha-fina">${inline(m.linha_fina || '')}</p>
      ${selo}
    </div>
  </header>`
    : `<header>
    <div class="etiqueta">${esc(etiqueta || '')}</div>
    <h1>${inline(m.titulo)}</h1>
    <p class="linha-fina">${inline(m.linha_fina || '')}</p>
    ${selo}
    ${numeros.length ? `<div class="numeros">${numeros.map((n) => `<div><b>${esc(par(n, 0))}</b><span>${esc(par(n, 1))}</span></div>`).join('')}</div>` : ''}
    ${fotoTopo}
  </header>`;
  if (ehAbertura(t)) {
    const leg = legendaDe(m);
    const tiles = numeros.length ? `<div class="numeros">${numeros.map((n) => `<div><b>${esc(par(n, 0))}</b><span>${esc(par(n, 1))}</span></div>`).join('')}</div>` : '';
    const abertura = `
<section class="abertura ${t}">
  <div class="ab-foto"><img src="${pathToFileURL(arquivoFoto(m)).href}"></div>
  ${t === 'painel' ? '<div class="ab-painel"></div>' : ''}
  <div class="ab-tit">
    <div class="etiqueta">${esc(etiqueta || '')}</div>
    <h1>${inline(m.titulo)}</h1>
    ${t === 'painel' ? '' : `<p class="linha-fina">${inline(m.linha_fina || '')}</p>`}
  </div>
  ${t === 'painel' ? `<div class="ab-pe">${leg ? `<div class="ab-cred">${leg}</div>` : ''}<p class="linha-fina">${inline(m.linha_fina || '')}</p>${tiles}</div>` : leg ? `<div class="ab-cred">${leg}</div>` : ''}
</section>`;
    return `${abertura}
<section class="materia continua-ab v${ABERTURAS.indexOf(t)}${ehColuna ? ' coluna' : ''}">
  ${t !== 'painel' && tiles ? `<header class="so-numeros">${tiles}</header>` : ''}
  <div class="corpo">${antes}${corpo}</div>
  ${m.compacta ? '' : arteFim(m, i, aj.preenche)}
</section>`;
  }
  // cabeçalho com desenho diferente em cada matéria (nenhuma página igual): vinho, café, âmbar,
  // só tipografia (sem foto) e fio lateral, em rodízio
  const variante = estado.layouts.slice(0, i).filter((l) => !ehAbertura(l.tipo)).length % 5;
  return `
<section class="materia v${variante}${m.aperta ? ' aperta' : ''}${ehColuna ? ' coluna' : ''}${curta ? ' resumida' : ''}">
  ${cabecalho}
  <div class="corpo">${antes}${corpo}</div>
  ${m.compacta ? '' : arteFim(m, i, aj.preenche)}
</section>`;
}

function capa(e, materias) {
  const [d, mes, a] = (e.data || '').split('/');
  const dt = new Date(`${a}-${mes}-${d}T12:00:00-03:00`);
  const dia = DIAS[dt.getDay()] || '';
  const dataLonga = `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${+d} de ${MESES[+mes - 1]} de ${a}`;
  // foto da capa: a da matéria descrita em capa_foto; senão, a 1ª matéria (fora editorial e coluna) que tenha foto
  // (coluna, editorial e retrato de colunista nunca vão para a capa)
  const comFoto = (m) => arquivoFoto(m) && !/editorial|coluna|convidado/i.test(m.secao || '') && !PRINCIPAL.get(m)?.retrato;
  const manchete =
    materias.find((m) => e.capa_foto && comFoto(m) && par(m.foto || '', 0) && e.capa_foto.startsWith(par(m.foto || '', 0))) ||
    materias.find((m) => comFoto(m));
  const img = manchete ? pathToFileURL(arquivoFoto(manchete)).href : null;
  if (manchete && !FOTOS[manchete.titulo] && PRINCIPAL.has(manchete)) e = { ...e, capa_foto: `Foto | ${PRINCIPAL.get(manchete).legenda.replace(/^.*?Imagem:/, 'Imagem:')}` };
  // capa limpa, sem crédito da foto (pedido do Henrique, 23/11): o crédito vai para o sumário
  CREDITO_CAPA = img ? par(e.capa_foto || '', 1).replace(/^Imagem:\s*/i, '') : '';
  return `
<section class="capa">
  <div class="capa-foto">${img ? `<img src="${img}">` : ''}</div>
  <div class="capa-topo"><span>Edição Nº ${esc(e.numero)} · ${esc(dataLonga)}</span><span>Política · Economia · Religião · Direito</span></div>
  <div class="capa-marca">THE <span>SUMMIT</span></div>
  <div class="capa-fio"></div>
  <div class="capa-pe">
    <div class="capa-manchete">
      ${e.capa_destaque ? `<div class="destaque">${esc(e.capa_destaque)}</div>` : ''}
      <div class="frase">${inline(e.capa_manchete || '')}</div>
    </div>
    <div class="chamadas">${(e.chamadas || []).slice(0, 4).map((c) => `<div><span>${esc(par(c, 0))}</span><b>${inline(par(c, 1).replace(/\.{3}$|…$/, ''))}</b></div>`).join('')}</div>
  </div>
</section>`;
}

// título curto: até o ";" (ou ":" depois de um começo comprido), como as chamadas da capa
const tituloCurto = (t = '') => {
  const a = t.split(';')[0].trim();
  return a.includes(':') && a.split(':')[0].length >= 22 ? a.split(':')[0].trim() : a;
};
// as notícias da página "O dia em N linhas": a da manchete, as das chamadas da capa e, se faltar, as primeiras
function linhasDoDia(e, materias, n) {
  const fora = (m) => /editorial|coluna|convidado/i.test(m.secao || '');
  const so = (s) => semMd(s).toLowerCase().replace(/[^\p{L}\d]/gu, '');
  const achar = (txt) => {
    const alvo = so(String(txt || '').replace(/\.{3}$|…$/, '')).slice(0, 40);
    return alvo.length >= 12 ? materias.find((m) => !fora(m) && so(m.titulo).startsWith(alvo)) : null;
  };
  const escolhidas = [];
  const por = (m) => m && !escolhidas.includes(m) && escolhidas.length < n && escolhidas.push(m);
  por(achar(e.capa_manchete));
  for (const c of e.chamadas || []) por(achar(par(c, 1)));
  for (const m of materias) if (!fora(m)) por(m);
  return escolhidas.sort((a, b) => materias.indexOf(a) - materias.indexOf(b)).map((m) => {
    const t = tituloCurto(m.titulo);
    // a linha de baixo: o "Em uma linha" ou a linha fina, se for curta e não repetir o título
    const cand = [m.em_uma_linha, m.linha_fina].map((x) => semMd(x || '').trim()).find((x) => x && x.length <= 170 && !CLICHE.test(x) && !so(t).includes(so(x).slice(0, 30)) && !so(x).startsWith(so(t).slice(0, 30)));
    return { m, t, linha: cand || '' };
  });
}
function sumario(e, materias, paginas) {
  const nivel = estadoGlobal?.sumCompacto || 0;
  // edição grande (índice comprido): menos linhas no alto para a página 2 caber numa folha só
  const linhasIndice = materias.length + new Set(materias.map((m) => m.secao)).size + 3;
  const base = linhasIndice > 34 ? 2 : linhasIndice > 26 ? 3 : 4;
  const linhas = linhasDoDia(e, materias, Math.max(2, base - nivel));
  const secaoDe = (m) => (/editorial/i.test(m.secao) ? 'Opinião' : /briefing|convidado/i.test(m.secao) ? 'Principal' : /coluna/i.test(m.secao) ? 'Coluna' : m.secao || '');
  // índice: cada seção é um grupo, em duas colunas
  const grupos = [];
  let secaoAnterior = null;
  materias.forEach((m, i) => {
    const s = secaoDe(m);
    if (s !== secaoAnterior) grupos.push([`<div class="sum-secao">${esc(s)}</div>`]);
    secaoAnterior = s;
    const rotulo = /editorial/i.test(m.secao) ? `Editorial · ${m.titulo}` : /briefing/i.test(m.secao) ? `Briefing · ${m.titulo.split(',')[0]}` : /coluna/i.test(m.secao) ? `${m.autor || 'Matheus Senra'} · ${tituloCurto(m.titulo)}` : tituloCurto(m.titulo);
    grupos.at(-1).push(`<div class="sum-item"><span>${inline(rotulo)}</span><b>${paginas[i] ?? 0}</b></div>`);
  });
  grupos.push([
    `<div class="sum-secao">Serviço</div>`,
    `<div class="sum-item"><span>Agenda de amanhã</span><b>${paginas.agenda ?? 0}</b></div>`,
    `<div class="sum-item"><span>Fontes</span><b>${paginas.fontes ?? 0}</b></div>`,
  ]);
  const credito = CREDITO_CAPA && !/a definir|reprodu/i.test(CREDITO_CAPA) ? ` Foto da capa: ${esc(CREDITO_CAPA)}.` : '';
  return `
<section class="servico sum-pag dia-pag${nivel ? ' compacto' : ''}">
  <div class="dia-topo">
    <h1 class="dia-titulo">O dia em ${linhas.length}&nbsp;linhas</h1>
    <p class="dia-sub">Edição Nº ${esc(e.numero)} · ${esc(e.data)}<br>As notícias de ${esc(e.dia_coberto || 'ontem')}, explicadas.</p>
  </div>
  <ol class="dia-lista">${linhas
    .map(
      (l, k) => `<li><span class="dia-n">${k + 1}</span><span class="dia-txt"><span class="dia-sec">${esc(secaoDe(l.m))} · p. ${paginas[materias.indexOf(l.m)] ?? 0}</span><b>${inline(l.t)}</b>${l.linha ? `<span class="dia-linha">${inline(l.linha)}</span>` : ''}</span></li>`,
    )
    .join('')}</ol>
  <div class="indice">
    <div class="ind-tit">Nesta edição</div>
    <div class="sumario">${grupos.map((g) => `<div class="sum-grupo">${g.join('\n')}</div>`).join('\n')}</div>
  </div>
  ${credito ? `<p class="dia-cred">${credito.trim()}</p>` : ''}
</section>`;
}

function paginaFontes(materias) {
  const grupos = materias
    .filter((m) => (m.fontes || []).length)
    .map(
      (m) =>
        `<div class="fonte-grupo"><div class="fonte-rotulo">${esc(/coluna/i.test(m.secao) ? `Coluna · ${m.autor || 'Matheus Senra'}` : m.etiqueta)}</div>${m.fontes.map((f) => `<p>${inline(f)}</p>`).join('')}</div>`,
    );
  // vem logo depois da agenda, na mesma página (sem quebra), para não sobrar meia página em branco
  return `
<div class="fontes">
  <div class="etiqueta">Serviço</div>
  <h1>Fontes</h1>
  <p class="linha-fina">Todos os números, nomes e datas desta edição foram conferidos em pelo menos duas fontes.</p>
  <div class="fontes-colunas">${grupos.join('\n')}</div>
</div>`;
}

// agenda + fontes + fechamento da revista na sobra do fim (antes da contracapa)
function paginaAgenda(agenda, materias, preenche) {
  return `
<section class="servico agenda">
  <div class="etiqueta">Serviço</div>
  <h1>Agenda de amanhã</h1>
  <p class="linha-fina">O que acompanhar.</p>
  <div class="corpo">${corpoHTML(agenda).join('\n')}</div>
  ${paginaFontes(materias)}
  ${preenche >= 170 ? blocoCasa(preenche) : faixaCasa(preenche, 3)}
</section>`;
}

// ÚLTIMA PÁGINA = ARTE DA SEMANA (pedido do Henrique, 09/12): arte abstrata gerada por computador (arte.mjs),
// uma por semana, 4 por mês. Quem juntar as 4 do mês (cada uma tem um código) troca por uma caneca com a preferida.
const { arteDaSemana } = await import(pathToFileURL(join(AQUI, 'arte.mjs')).href);
function paginaArte(e) {
  const arte = arteDaSemana(e.data);
  return `
<section class="contracapa arte-semana">
  <div class="as-arte">${arte.svg}</div>
  <div class="as-pe">
    <div class="as-n"><b>${arte.n}</b><span>/4</span></div>
    <div class="as-txt">
      <div class="as-rot">ARTE DA SEMANA · ${arte.mes.toUpperCase()} ${arte.ano} · CÓDIGO ${arte.codigo}</div>
      <div class="as-t">Colete as 4 artes de ${arte.mes} e ganhe uma recompensa do The Summit.</div>
      <div class="as-s">Salve esta página. Uma arte nova por semana, só na revista.</div>
    </div>
    <div class="as-marca">THE <span>SUMMIT</span></div>
  </div>
</section>`;
}

// ------------------------------------------------------------ montagem

// ------------------------------------------------------------ REVISTA NO FORMATO DO CELULAR (4:5)
// Pedido do Henrique (10/12/2026): o carrossel do Instagram é a própria revista, página por página, então a
// revista passa a ter o tamanho de um post (4:5), letra grande e notícia bem resumida. Por notícia, 2 páginas:
// abertura (foto, título, linha fina) e resumo (texto de 90 a 120 palavras, os 4 números e "Na prática").
// O texto do resumo vem do campo "resumo:" da matéria; sem ele, as primeiras frases do texto (até ~110 palavras).
// O texto completo continua indo para o site. FORMATO=a4 no ambiente volta à revista A4 antiga.
const CELULAR = (process.env.FORMATO || 'celular') !== 'a4';
const MAX_NOTICIAS = Number(process.env.MAX_NOTICIAS || 6);
const ehOpiniao = (m) => /coluna|editorial|convidado/i.test(m.secao || '');
const palavrasDe = (s) => semMd(s).split(/\s+/).filter(Boolean).length;
const frasesDe = (s) => semMd(s).replace(/\s+/g, ' ').trim().match(FRASE) || [semMd(s).trim()];
// resumo em 1 ou 2 parágrafos: "resumo:" da matéria (" // " separa parágrafos) ou as primeiras frases do texto
function resumoDe(m, limite = 115) {
  if (m.resumo) {
    const partes = m.resumo.split(/\s+\/\/\s+/).map((s) => s.trim()).filter(Boolean);
    if (partes.length > 1) return partes;
    // um parágrafo só e comprido: quebra na frase mais perto do meio
    const fr = frasesDe(partes[0] || '');
    if (palavrasDe(partes[0] || '') < 60 || fr.length < 3) return partes;
    let soma = 0;
    const meio = palavrasDe(partes[0]) / 2;
    const k = fr.findIndex((f) => (soma += palavrasDe(f)) >= meio);
    return [fr.slice(0, k + 1).join(' '), fr.slice(k + 1).join(' ')].filter(Boolean);
  }
  m.resumoAuto = true;
  const pars = [];
  let total = 0;
  let parou = false;
  const linhas = (m.corpo || '').split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !/^(##|:::|-\s|\d+\.\s)/.test(b));
  for (const b of linhas) {
    const out = [];
    for (const f of frasesDe(b)) {
      const n = palavrasDe(f);
      if (total && total + n > limite) { parou = true; break; }
      out.push(f);
      total += n;
    }
    if (out.length) pars.push(out.join(' '));
    if (parou) break;
  }
  return pars.slice(0, 3);
}

function dataLongaDe(e) {
  const [d, mes, a] = (e.data || '').split('/');
  const dia = DIAS[new Date(`${a}-${mes}-${d}T12:00:00-03:00`).getDay()] || '';
  return `${dia.charAt(0).toUpperCase()}${dia.slice(1)}, ${+d} de ${MESES[+mes - 1]} de ${a}`;
}
const imgTag = (arq) => (arq ? `<img src="${pathToFileURL(arq).href}">` : '');

function capaCel(e, materias, nNoticias) {
  const comFoto = (m) => arquivoFoto(m) && !ehOpiniao(m) && !PRINCIPAL.get(m)?.retrato;
  const manchete = materias.find((m) => e.capa_foto && comFoto(m) && par(m.foto || '', 0) && e.capa_foto.startsWith(par(m.foto || '', 0))) || materias.find(comFoto);
  CREDITO_CAPA = manchete ? semMd(legendaDe(manchete).replace(/<[^>]+>/g, '')).replace(/^.*?Imagem:\s*/, '') : '';
  return `
<section class="sl capa">
  <div class="c-topo"><span>Edição Nº ${esc(e.numero)}</span><span>${esc(dataLongaDe(e))}</span></div>
  <div class="c-marca">THE <span>SUMMIT</span></div>
  <div class="c-fio"></div>
  <div class="c-foto">${manchete ? imgTag(arquivoFoto(manchete)) : ''}</div>
  <div class="c-pe"><div class="fit">
    ${e.capa_destaque ? `<div class="c-dest">${esc(e.capa_destaque)}</div>` : ''}
    <div class="c-frase">${inline(e.capa_manchete || '')}</div>
  </div></div>
  <div class="c-chama"><span>Seu bolso · Seus direitos</span><b>${nNoticias} notícias →</b></div>
</section>`;
}

function diaCel(e, materias, pags) {
  const linhas = linhasDoDia(e, materias, 4);
  return `
<section class="sl dia">
  <div class="d-cab"><div class="marca">THE <span>SUMMIT</span></div><span class="cred">EDIÇÃO Nº ${esc(e.numero)} · ${esc(e.data)}</span></div>
  <h1>O dia em <span>${linhas.length}</span> linhas</h1>
  <div class="d-sub">As notícias de ${esc(e.dia_coberto || 'ontem')}, explicadas</div>
  <div class="fit">${linhas
    .map(
      (l, k) => `<div class="d-item"><span class="d-n">${k + 1}</span><span class="d-txt"><span class="d-sec">${esc(l.m.etiqueta || l.m.secao || '')} · p. ${pags[materias.indexOf(l.m)] ?? ''}</span><span class="d-tit">${inline(l.t)}</span>${l.linha ? `<span class="d-lin" data-opc="${4 - k}">${inline(l.linha)}</span>` : ''}</span></div>`,
    )
    .join('')}</div>
  ${CREDITO_CAPA && !/a definir|reprodu/i.test(CREDITO_CAPA) ? `<div class="cred d-cred">Foto da capa: ${esc(CREDITO_CAPA)}</div>` : ''}
  <span class="n-pag">2</span>
</section>`;
}

function noticiaCel(m, k, pag) {
  const v = k % 4;
  const arq = arquivoFoto(m);
  const leg = semMd(legendaDe(m).replace(/<[^>]+>/g, ''));
  const numeros = (m.numeros || []).slice(0, 4);
  const resumo = resumoDe(m);
  const abertura = `
<section class="sl ab v${v}${arq ? '' : ' sem-foto'}">
  <div class="a-foto">${imgTag(arq)}<div class="a-selo marca">THE <span>SUMMIT</span></div></div>
  <div class="a-tit"><div class="fit">
    <span class="etq">${esc(m.etiqueta || m.secao || '')}</span>
    <h1>${inline(m.titulo)}</h1>
    ${m.linha_fina ? `<p class="a-fina" data-opc="1">${inline(m.linha_fina)}</p>` : ''}
  </div></div>
  ${arq && leg ? `<div class="cred a-cred">${esc(leg)}</div>` : ''}
  <span class="n-pag">${pag}</span>
</section>`;
  const resumoHTML = `
<section class="sl rs v${v}">
  <div class="r-cab"><div class="marca">THE <span>SUMMIT</span></div><span class="etq">${esc(m.etiqueta || m.secao || '')}</span></div>
  <div class="fit">
    <h2>${inline(tituloCurto(m.titulo))}</h2>
    <div class="r-txt cortavel">${resumo.map((p) => `<p>${inline(p)}</p>`).join('')}</div>
    ${numeros.length ? `<div class="r-num" data-opc="2">${numeros.map((n) => `<div><b>${esc(par(n, 0))}</b><span>${esc(par(n, 1))}</span></div>`).join('')}</div>` : ''}
    ${m.em_uma_linha ? `<div class="r-pra" data-opc="1"><i>Na prática</i>${inline(m.em_uma_linha)}</div>` : ''}
  </div>
  <span class="rodape">Texto completo em thesummitbrasil.com.br</span>
  <span class="n-pag">${pag + 1}</span>
</section>`;
  return abertura + resumoHTML;
}

function colunaCel(m, pag) {
  const ehColuna = /coluna/i.test(m.secao || '');
  const retrato = RETRATO.get(m) || (PRINCIPAL.get(m)?.retrato ? PRINCIPAL.get(m) : null);
  const { texto } = resumirColuna(m.corpo || '', 1100, m.linha_fina);
  const pars = corpoHTML(texto).filter((b) => b.startsWith('<p'));
  const url = urlColuna(m);
  const selo = ehColuna && m.revisada !== 'sim' ? '<div class="selo">Rascunho · para revisão do autor</div>' : '';
  return `
<section class="sl col">
  <div class="k-cab">
    ${retrato ? `<div class="k-ret">${imgTag(retrato.arq)}</div>` : ''}
    <div class="k-tit"><span class="etq">${esc(ehColuna ? `Coluna · ${m.autor || 'Matheus Senra'}` : m.secao || 'Opinião')}</span><h1>${inline(m.titulo)}</h1>${selo}</div>
  </div>
  <div class="k-corpo">
    <div class="fit">
      ${m.linha_fina ? `<p class="k-fina" data-opc="1">${inline(m.linha_fina)}</p>` : ''}
      <div class="k-txt cortavel">${pars.join('')}</div>
    </div>
    <div class="k-site">${QR[url] ? `<span class="qr" style="width:46pt;height:46pt">${QR[url]}</span>` : ''}<div><b>Continue lendo no site</b><span>${esc(url.replace('https://', ''))}</span></div></div>
  </div>
  <span class="n-pag">${pag}</span>
</section>`;
}

function servicoCel(agenda, materias) {
  const fontes = materias
    .filter((m) => (m.fontes || []).length)
    .map((m) => `<div class="f-grupo"><div class="f-rot">${esc(/coluna/i.test(m.secao || '') ? `Coluna · ${m.autor || 'Matheus Senra'}` : m.etiqueta || m.secao || '')}</div>${m.fontes.map((f) => `<p>${inline(f)}</p>`).join('')}</div>`)
    .join('');
  return `
<section class="serv agenda">
  ${agenda.trim() ? `<span class="etq">Serviço</span><h1>Agenda de amanhã</h1><p class="s-fina">O que acompanhar.</p><div class="ag-lista">${corpoHTML(agenda).join('\n')}</div>` : ''}
  <div class="fontes"><h1>Fontes</h1><p class="s-fina">Números, nomes e datas conferidos em pelo menos duas fontes.</p>${fontes}</div>
</section>`;
}

function arteCel(e) {
  const arte = arteDaSemana(e.data);
  return `
<section class="sl arte">
  <div class="as-arte">${arte.svg}</div>
  <div class="as-pe">
    <div class="as-n">${arte.n}<span>/4</span></div>
    <div class="as-txt">
      <div class="as-rot">ARTE DA SEMANA · ${arte.mes.toUpperCase()} ${arte.ano} · CÓDIGO ${arte.codigo}</div>
      <div class="as-t">Colete as 4 artes de ${arte.mes} e ganhe uma recompensa</div>
      <div class="as-s">Salve esta página. Uma arte nova por semana, só na revista.</div>
    </div>
  </div>
</section>`;
}

// script que roda dentro da página (no Chrome) antes de imprimir: encaixa o texto em cada caixa .fit
const AJUSTE = `<script>
(async () => {
  try { await document.fonts.ready; } catch (e) {}
  const passa = (el) => el.scrollHeight > el.clientHeight + 1;
  for (const box of document.querySelectorAll('.fit')) {
    const base = parseFloat(getComputedStyle(box).fontSize);
    let k = 1;
    while (passa(box) && k > 0.81) { k -= 0.02; box.style.fontSize = (base * k).toFixed(2) + 'px'; }
    const opc = [...box.querySelectorAll('[data-opc]')].sort((a, b) => a.dataset.opc - b.dataset.opc);
    for (const o of opc) {
      if (!passa(box)) break;
      o.remove();
      box.dataset.tirou = ((box.dataset.tirou || '') + ' ' + o.className).trim();
    }
    const txt = box.querySelector('.cortavel');
    let cortou = false;
    while (txt && passa(box) && txt.lastElementChild) {
      const p = txt.lastElementChild;
      const frases = p.innerHTML.split(/(?<=[.!?])\\s+(?=[A-ZÀ-Ú“"])/);
      if (frases.length > 1 && txt.children.length === 1) p.innerHTML = frases.slice(0, -1).join(' ');
      else p.remove();
      cortou = true;
    }
    if (cortou) box.dataset.cortou = '1';
  }
  document.body.dataset.pronto = '1';
})();
</script>`;

const CSS_CEL = readFileSync(join(AQUI, 'molde-celular.css'), 'utf8');
async function montarCelular(ed, saida) {
  const { edicao: e, agenda } = ed;
  // notícias além do limite ficam só no site (a revista do celular fica curta)
  let nNot = 0;
  ed.materias = ed.materias.filter((m) => {
    if (ehOpiniao(m)) return true;
    if (++nNot <= MAX_NOTICIAS) return true;
    TIRADAS.push(m.titulo);
    return false;
  });
  const materias = ed.materias;
  await prepararQR(materias.filter(ehOpiniao).map(urlColuna));
  const pags = {};
  let p = 3;
  materias.forEach((m, i) => {
    pags[i] = p;
    p += ehOpiniao(m) ? 1 : 2;
  });
  pags.agenda = p;
  pags.fontes = p;
  const noticias = materias.filter((m) => !ehOpiniao(m));
  const [d, mes, a] = (e.data || '').split('/');
  const cab = `EDIÇÃO Nº ${e.numero} · ${+d} DE ${(MESES[+mes - 1] || '').toUpperCase()} DE ${a}`;
  let k = 0;
  const conteudo = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Nunito:ital,wght@0,400;0,600;0,700;0,800;1,400;1,700&family=Space+Mono:ital,wght@0,400;0,700;1,400&display=block" rel="stylesheet">
<style>${CSS_CEL.replace('__CABECALHO__', cab)}</style></head><body>
${capaCel(e, materias, noticias.length)}
${diaCel(e, materias, pags)}
${materias.map((m, i) => (ehOpiniao(m) ? colunaCel(m, pags[i]) : noticiaCel(m, k++, pags[i]))).join('\n')}
${servicoCel(agenda || '', materias)}
${arteCel(e)}
</body></html>`;
  // 1ª passada: o Chrome roda o ajuste e devolve a página pronta; 2ª: imprime o PDF dela (sem o script)
  const arqHtml = saida.replace(/\.pdf$/, '.html');
  writeFileSync(arqHtml, conteudo.replace('</body>', `${AJUSTE}</body>`));
  const sandbox = process.platform === 'linux' ? ['--no-sandbox'] : [];
  let pronto = '';
  try {
    pronto = execFileSync(CHROME, ['--headless=new', '--disable-gpu', ...sandbox, '--run-all-compositor-stages-before-draw', '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(arqHtml).href], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 * 1024 * 1024 }).toString();
  } catch {}
  if (!/data-pronto="1"/.test(pronto)) {
    console.log('Aviso: o ajuste do texto nas páginas não rodou; confira se alguma página cortou texto.');
    pronto = conteudo;
  }
  const final = `<!doctype html>\n${pronto.replace(/<script>[\s\S]*?<\/script>/g, '')}`;
  // avisos do ajuste: texto cortado ou peça tirada para caber
  const titulos = [...final.matchAll(/<section class="sl ([^"]*)"[\s\S]*?(?=<section |<\/body>)/g)];
  for (const [bloco, cls] of titulos) {
    const tit = semMd((bloco.match(/<h[12][^>]*>([\s\S]*?)<\/h[12]>/)?.[1] || cls).replace(/<[^>]+>/g, '')).slice(0, 45);
    if (/data-cortou="1"/.test(bloco)) console.log(`Aviso: "${tit}": o texto não coube e as últimas frases ficaram só no site. Encurte o resumo.`);
    const tirou = bloco.match(/data-tirou="([^"]*)"/)?.[1];
    if (tirou && /r-num/.test(tirou)) console.log(`Aviso: "${tit}": os números saíram da página para o texto caber.`);
  }
  const auto = noticias.filter((m) => m.resumoAuto).length;
  if (auto) console.log(`Aviso: ${auto} ${auto === 1 ? 'notícia veio' : 'notícias vieram'} sem "resumo:"; usei as primeiras frases do texto.`);
  writeFileSync(arqHtml, final);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', ...sandbox, '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw', '--virtual-time-budget=20000', `--print-to-pdf=${saida}`, pathToFileURL(arqHtml).href], { stdio: 'pipe' });
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(saida)), verbosity: 0 }).promise;
  return { pags, total: doc.numPages };
}

const CSS = readFileSync(join(AQUI, 'molde.css'), 'utf8');
function html(ed, estado) {
  const { edicao: e, materias, agenda } = ed;
  const [d, mes, a] = (e.data || '').split('/');
  const cab = `Edição Nº ${e.numero} · ${+d} de ${MESES[+mes - 1]} de ${a}`;
  // duotono (Jornal claro, 09/12): café nas sombras, vinho nos meios-tons, rosado nas luzes (filtro SVG aplicado pelo molde)
  const duo = `<svg width="0" height="0" style="position:absolute"><filter id="duo" color-interpolation-filters="sRGB"><feColorMatrix type="matrix" values="0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0.299 0.587 0.114 0 0 0 0 0 1 0"/><feComponentTransfer><feFuncR type="table" tableValues="0.110 0.369 0.941"/><feFuncG type="table" tableValues="0.086 0.141 0.839"/><feFuncB type="table" tableValues="0.075 0.106 0.816"/></feComponentTransfer></filter></svg>`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=Anton&family=Nunito:ital,wght@0,400;0,600;0,700;0,800;1,400;1,700&family=Instrument+Serif:ital@0;1&family=Space+Mono:ital,wght@0,400;0,700;1,400&family=Bodoni+Moda:opsz,wght@6..96,400..800&family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&display=block" rel="stylesheet">
<style>${CSS.replace('__CABECALHO__', cab)}</style></head><body${DUOTONO ? ' class="duo"' : ''}>
${DUOTONO ? duo : ''}
${capa(e, materias)}
${sumario(e, materias, estado.pags)}
${materias.map((m, i) => paginaMateria(m, i, estado)).join('\n')}
${paginaAgenda(agenda, materias, estado.preencheAgenda)}
${paginaArte(e)}
</body></html>`;
}

function gerarPDF(conteudo, saida) {
  const arqHtml = saida.replace(/\.pdf$/, '.html');
  writeFileSync(arqHtml, conteudo);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', ...(process.platform === 'linux' ? ['--no-sandbox'] : []), '--no-pdf-header-footer', '--run-all-compositor-stages-before-draw', '--virtual-time-budget=20000', `--print-to-pdf=${saida}`, pathToFileURL(arqHtml).href], { stdio: 'pipe' });
}

// ---------- leitura do PDF montado: onde caiu cada linha de texto

const pdfjs = await import(pathToFileURL(createRequire(import.meta.url).resolve('pdfjs-dist/legacy/build/pdf.mjs')).href);
async function medir(pdf, ed) {
  const doc = await pdfjs.getDocument({ data: new Uint8Array(readFileSync(pdf)), verbosity: 0 }).promise;
  const paginas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const tc = await (await doc.getPage(n)).getTextContent();
    const itens = tc.items
      .filter((i) => i.str.trim())
      .map((i) => ({ x: i.transform[4], y: i.transform[5], sz: Math.hypot(i.transform[2], i.transform[3]), s: i.str, w: i.width }));
    // linhas do texto corrido (corpo 11pt), por coluna, de cima para baixo
    const linhas = [[], []];
    for (const it of itens.filter((i) => Math.abs(i.sz - CORPO_PT) < 0.2 || Math.abs(i.sz - CORPO_APERTA) < 0.2).sort((a, b) => b.y - a.y || a.x - b.x)) {
      const col = it.x < 297 ? 0 : 1;
      const l = linhas[col].find((l) => Math.abs(l.y - it.y) < 1.5);
      if (l) {
        const espaco = it.x - l.x2 > 1.2 && !/s$/.test(l.t) && !/^s/.test(it.s);
        l.t += (espaco ? ' ' : '') + it.s;
        l.x2 = it.x + it.w;
      } else linhas[col].push({ y: it.y, t: it.s, x2: it.x + it.w });
    }
    // ponto mais baixo com conteúdo (texto, quadros, legendas), sem contar cabeçalho, rodapé e o painel de preenchimento
    const conteudo = itens.filter((i) => i.y > 40 && i.y < 800 && i.sz >= 8.4 && i.sz <= 16.5);
    const legendas = itens.filter((i) => i.sz > 8 && i.sz < 9 && i.y > 40 && i.y < 800);
    const baixo = (l) => (l.length ? Math.min(...l.map((i) => i.y)) : null);
    paginas.push({
      linhas,
      legendas,
      // ponto mais baixo com conteúdo em cada coluna (para achar coluna que terminou antes do pé)
      colBaixo: [baixo(conteudo.filter((i) => i.x < 297)), baixo(conteudo.filter((i) => i.x >= 297))],
      // texto de quadro e de citação (14 pt): a foto no meio não pode ficar ao lado de nenhum dos dois
      quadros: itens.filter((i) => Math.abs(i.sz - 12) < 0.2 || Math.abs(i.sz - 10.5) < 0.3 || Math.abs(i.sz - 10) < 0.2 || Math.abs(i.sz - 14) < 0.3).map((i) => ({ x: i.x, y: i.y })),
      itens14: itens.filter((i) => Math.abs(i.sz - 14) < 0.3).map((i) => i.s).join(' ').replace(/­/g, '').replace(/\s+/g, ' '), // texto em 14 pt (citação)
      // em minúsculas: os títulos saem em maiúsculas no molde Jornal claro (09/12), a busca ignora isso
      grandes: itens.filter((i) => i.sz >= 24).map((i) => i.s).join(' ').replace(/\s+/g, ' ').toLowerCase(),
      maisBaixo: conteudo.length ? Math.min(...conteudo.map((i) => i.y)) : null,
      temTexto: itens.some((i) => i.y > 40 && i.y < 800),
    });
  }
  const norm = (s) => s.replace(/[*_]/g, '').replace(/\s+/g, ' ').slice(0, 18).toLowerCase();
  const pags = {};
  let desde = 2;
  ed.materias.forEach((m, i) => {
    const k = paginas.findIndex((p, n) => n >= desde && p.grandes.includes(norm(m.titulo)));
    if (k >= 0) {
      pags[i] = k + 1;
      desde = k + 1;
    }
  });
  pags.agenda = paginas.findIndex((p, n) => n >= desde && p.grandes.includes('agenda de amanhã')) + 1;
  pags.fontes = paginas.findIndex((p, n) => n >= desde && /\bfontes\b/.test(p.grandes)) + 1;
  return { paginas, pags };
}

const limparTxt = (s) => s.replace(/­/g, '').replace(/\s+/g, ' ').trim();
// texto para achar uma linha no original: se a linha começa no meio de uma palavra hifenizada, volta ao começo dela
function trechoDa(linhas, k, ultimaAnterior = '') {
  const l = limparTxt(linhas[k].t);
  const ant = k > 0 ? limparTxt(linhas[k - 1].t) : limparTxt(ultimaAnterior);
  const frag = ant.match(/([\p{L}\p{N}]+)-$/u);
  const palavras = l.split(' ');
  if (frag) palavras[0] = frag[1] + palavras[0];
  return palavras.slice(0, 5).join(' ');
}
const topo = (l) => l.y + CORPO_PT; // topo aproximado da linha (tamanho da letra acima da base)
const achavel = (l) => limparTxt(l.t).split(' ').length >= 3;

// a última linha da coluna em que ainda cabe um elemento de altura "alt" até o pé da página
function linhaDoPe(linhas, alt) {
  let k = -1;
  linhas.forEach((l, i) => {
    if (i > 0 && achavel(l) && topo(l) - BASE >= alt + 8 && !/[a-zà-ú]-$/i.test(limparTxt(linhas[i - 1].t))) k = i;
  });
  return k;
}

function ajustar(estado, medida, ed) {
  const { paginas, pags } = medida;
  let mudou = false;
  ed.materias.forEach((m, i) => {
    const lay = estado.layouts[i];
    const aj = (estado.ajustes[i] ||= {});
    const p0 = pags[i] && paginas[pags[i] - 1];
    if (!p0 || lay.tipo === 'largura' || lay.tipo === 'sem' || ehAbertura(lay.tipo)) return;
    const [c1, c2] = p0.linhas;
    const { h } = medidas(lay);
    const altFoto = h + ALT_LEGENDA;
    const t = lay.tipo;
    const recuar = (novo) => {
      lay.tipo = novo; // não coube: troca por uma posição no alto
      delete aj.m1;
      delete aj.m2;
      delete aj.quadroOk;
      mudou = true;
    };
    // foto no meio (entre as colunas) ao lado de um quadro: o fundo do quadro passaria por baixo da foto.
    // Confere depois de a foto entrar e, se encostar num quadro, troca por uma posição sem esse risco.
    if (t[0] === 'm' && aj.m2 && (t === 'mt' || aj.m1) && !aj.quadroOk) {
      const topoCorpo = Math.max(...c1.map((l) => l.y), ...c2.map((l) => l.y), 0) + CORPO_PT;
      const topoB = t === 'mt' ? topoCorpo : aj.topo1;
      const baseB = topoB - (t === 'mb' && aj.alt1 ? aj.alt1 : altFoto) - 6;
      if (topoB && p0.quadros.some((q) => q.y < topoB + 6 && q.y > baseB)) {
        estado.avisos?.add(`${m.titulo.slice(0, 40)}: foto no meio encostava num quadro ou citação, foi para o canto superior`);
        return recuar(t === 'mt' ? 'se' : 'mt');
      }
      aj.quadroOk = true;
    }
    // fotos no pé já colocadas: confere pela legenda se caíram na coluna certa e encostadas no pé.
    // Ajuste fino de 4 em 4 pt: se a foto pulou de coluna, diminui; se sobrou linha embaixo dela, aumenta.
    if ((t === 'ie' && aj.m1) || (t === 'id' && aj.m2) || (t === 'mb' && aj.m1 && aj.m2)) {
      const inicio = limparTxt(par(m.foto || '', 0)).slice(0, 8);
      const leg = p0.legendas.filter((l) => inicio && limparTxt(l.s).startsWith(inicio));
      const naColuna = leg.filter((l) => (t === 'ie' ? l.x < 297 : t === 'id' ? l.x >= 297 : true));
      const chave = t === 'id' ? 'alt2' : 'alt1';
      if (aj.tentativas >= 99) return; // já conferida: não mexe mais
      if ((aj.tentativas || 0) >= 10) return recuar(t === 'id' ? 'sd' : t === 'ie' ? 'se' : 'mt'); // não acertou: troca por uma posição no alto
      aj.tentativas = (aj.tentativas || 0) + 1;
      if (!naColuna.length || Math.min(...naColuna.map((l) => l.y)) > BASE + 60) {
        aj.tetoAlt = aj[chave];
        aj[chave] -= 4;
        if (t === 'mb') aj.alt2 = Math.min(aj.alt2, aj.alt1);
        mudou = true;
        return;
      }
      if (t !== 'mb') {
        const yLeg = Math.min(...naColuna.map((l) => l.y));
        const linhasCol = (t === 'ie' ? c1 : c2).filter((l) => l.y < yLeg - 2);
        if (linhasCol.length && aj[chave] + 4 < (aj.tetoAlt ?? Infinity)) {
          aj[chave] += 4;
          mudou = true;
          return;
        }
        // não dá para crescer e ainda sobra linha embaixo: a foto começa uma linha mais abaixo
        if (linhasCol.length && (aj.desloc || 0) < 2 && aj.cand?.[(aj.desloc || 0) + 1]) {
          aj.desloc = (aj.desloc || 0) + 1;
          aj[t === 'id' ? 'm2' : 'm1'] = aj.cand[aj.desloc];
          delete aj.tetoAlt;
          aj.tentativas = 0;
          mudou = true;
          return;
        }
      }
      aj.tentativas = 99; // no lugar certo: não mexe mais
    }
    // 1ª coluna: canto inferior esquerdo, meio no centro, meio embaixo
    if (!aj.m1 && (t === 'ie' || t === 'mb')) {
      const k = linhaDoPe(c1, altFoto);
      if (k < 0) return recuar(t === 'ie' ? 'se' : 'mt');
      aj.m1 = trechoDa(c1, k);
      aj.cand = [k, k + 1, k + 2].filter((j) => c1[j]).map((j) => trechoDa(c1, j));
      aj.topo1 = topo(c1[k]);
      aj.alt1 = Math.floor(topo(c1[k]) - BASE - 14); // do topo da linha até o pé da coluna
      mudou = true;
      return;
    }
    if (!aj.m1 && t === 'mm') {
      const alvo = (topo(c1[0] || { y: 700 }) + BASE + altFoto) / 2; // foto centralizada na altura livre
      let k = -1;
      let melhor = 1e9;
      c1.forEach((l, j) => {
        if (j > 0 && achavel(l) && topo(l) - BASE >= altFoto + 8 && Math.abs(topo(l) - alvo) < melhor) (melhor = Math.abs(topo(l) - alvo)), (k = j);
      });
      if (k < 0) return recuar('mt');
      aj.m1 = trechoDa(c1, k);
      aj.topo1 = topo(c1[k]);
      mudou = true;
      return;
    }
    // 2ª coluna
    if (!aj.m2) {
      if (t === 'sd' || t === 'mt') {
        if (!c2.length) return recuar('se');
        aj.m2 = trechoDa(c2, 0, c1.at(-1)?.t || '');
        mudou = true;
      } else if (t === 'id') {
        const k = linhaDoPe(c2, altFoto);
        if (k < 0) return recuar('sd');
        aj.m2 = trechoDa(c2, k);
        aj.cand = [k, k + 1, k + 2].filter((j) => c2[j]).map((j) => trechoDa(c2, j));
        aj.alt2 = Math.floor(topo(c2[k]) - BASE - 14);
        mudou = true;
      } else if (t === 'mm' || t === 'mb') {
        // o buraco da 2ª coluna fica na mesma altura do buraco da 1ª: acha o vão na 1ª coluna
        const topoBuraco = aj.topo1; // medido quando o buraco da 1ª coluna foi marcado
        if (!topoBuraco) return;
        let k = -1;
        let melhor = 1e9;
        c2.forEach((l, j) => {
          if (j > 0 && achavel(l) && Math.abs(topo(l) - topoBuraco) < melhor) (melhor = Math.abs(topo(l) - topoBuraco)), (k = j);
        });
        if (k < 0) return recuar('mt');
        aj.m2 = trechoDa(c2, k);
        aj.alt2 = Math.floor(topo(c2[k]) - BASE - 14);
        mudou = true;
      }
    }
  });
  if (mudou) return true;

  // com as fotos no lugar: mede a sobra no fim de cada matéria e preenche
  // (sempre ligada desde 20/11: o Matheus não quer nenhum branco; o que não vira foto vira faixa da revista)
  const sobra = (ini, fim, atual) => {
    let ult = fim;
    while (ult > ini && !paginas[ult - 1]?.maisBaixo) ult--;
    const pg = paginas[ult - 1];
    if (!pg?.maisBaixo) return 0;
    if (ult < fim && atual) return { teto: Math.max(0, atual - 30) }; // o painel passou para outra página: diminui e não cresce mais
    const livre = pg.maisBaixo - 5 - BASE - 14 - 16; // folga para a margem de baixo dos quadros
    return livre >= 40 ? Math.floor(livre) : 0;
  };
  // foto extra dentro do texto: coloca, mede o branco que sobrou e aumenta ou diminui a foto
  const fotoNoTexto = (i, aj, ini, fim) => {
    const ex = (aj.ex ||= { voltas: 0 });
    // matéria apertada para caber no limite de páginas: sem foto extra no texto (ela empurrava o texto)
    if (ed.materias[i]?.compacta) {
      const tinha = ex.h > 0;
      Object.assign(ex, { h: 0, feito: true });
      return tinha;
    }
    let ult = fim;
    while (ult > ini && !paginas[ult - 1]?.maisBaixo) ult--;
    const pg = paginas[ult - 1];
    const livre = pg?.maisBaixo ? Math.floor(pg.maisBaixo - BASE - 8) : 0; // branco real até o pé
    const paginasDaMateria = fim - ini;
    if (!ex.marca) {
      const maxH = alturaMaxNoTexto(i);
      // só numa página que não é a de abertura (lá já está a foto principal)
      // sobra pequena fica para a arte com texto (não precisa de foto)
      if (livre < 120 || ult === ini || maxH < MIN_FOTO_TXT) return (ex.feito = true), false;
      // coluna sorteada pela matéria (variedade); precisa ter linhas para marcar
      const ordem = i % 2 ? [1, 0] : [0, 1];
      for (const c of ordem) {
        const col = pg.linhas[c];
        const k = col.findIndex((l, j) => j >= 1 && j <= 4 && achavel(l) && !/[a-zà-ú]-$/i.test(limparTxt(col[j - 1].t)));
        if (k >= 0) {
          ex.marca = trechoDa(col, k);
          break;
        }
      }
      if (!ex.marca) return (ex.feito = true), false;
      ex.paginas = paginasDaMateria;
      ex.teto = maxH;
      // numa coluna, a foto empurra o texto que se divide pelas duas colunas: precisa de ~2x o branco
      ex.h = Math.max(MIN_FOTO_TXT, Math.min(maxH, 2 * livre));
      return true;
    }
    ex.voltas++;
    if (!ex.achou) {
      estado.avisos.add(`${ed.materias[i].titulo.slice(0, 40)}: não achei no texto onde pôr a foto extra`);
      ex.h = 0;
      return (ex.feito = true), true;
    }
    if (paginasDaMateria > ex.paginas) {
      // passou para outra página: diminui e não cresce mais que isso
      ex.teto = ex.h - 10;
      ex.h = ex.h - Math.max(20, Math.floor(ex.h * 0.15));
      if (ex.h < MIN_FOTO_TXT) {
        ex.h = 0;
        ex.feito = true;
      }
      return true;
    }
    if (ex.voltas >= 10 || livre <= 14 || ex.h + 6 > ex.teto) return (ex.feito = true), false;
    ex.h = Math.min(ex.teto, ex.h + Math.max(6, Math.floor(livre * 1.6)));
    return true;
  };

  ed.materias.forEach((m, i) => {
    const ini = pags[i];
    const fim = (pags[i + 1] || pags.agenda) - 1;
    if (!ini || !fim) return;
    const aj = (estado.ajustes[i] ||= {});
    let ultPag = fim;
    while (ultPag > ini && !paginas[ultPag - 1]?.maisBaixo) ultPag--;
    // citação que deixou buraco no pé de uma coluna no meio da matéria (ela não se divide e pula
    // para a coluna seguinte): experimenta outras posições e fica com a que deixa menos buraco
    if (m.citacao && !aj.olho?.feito) {
      const o = (aj.olho ||= { desloc: 0, tent: {} });
      let buraco = 0;
      for (let p = ini; p < ultPag; p++)
        for (const yb of paginas[p - 1].colBaixo) if (yb != null && yb - BASE > 40) buraco += yb - BASE;
      o.tent[o.desloc] = buraco;
      // só empurra a citação para DEPOIS, e só se ela já está fora da página de abertura:
      // assim o texto da abertura não muda e a foto principal continua no lugar certo
      const ini12 = limparTxt(par(m.citacao, 0)).replace(/^[“"]/, '').slice(0, 12);
      let pagOlho = -1;
      for (let p = ini; p <= fim && pagOlho < 0; p++) if (paginas[p - 1].itens14.includes(ini12)) pagOlho = p;
      const ordem = [0, 1, 2, 3];
      const prox = pagOlho > ini ? ordem.find((d) => !(d in o.tent)) : undefined;
      if (buraco === 0 || prox === undefined) {
        const melhor = buraco === 0 ? o.desloc : ordem.reduce((a, b) => ((o.tent[b] ?? 1e9) < (o.tent[a] ?? 1e9) ? b : a));
        o.feito = true;
        if (melhor !== o.desloc) {
          o.desloc = melhor;
          mudou = true;
          return;
        }
      } else {
        o.desloc = prox;
        mudou = true;
        return;
      }
    }
    if (FOTOS_EXTRAS && EXTRAS[i]?.length && !aj.ex?.feito) {
      if (fotoNoTexto(i, aj, ini, fim)) {
        mudou = true;
        return; // a foto do fim só é medida depois que a foto no texto se acomodar
      }
    }
    let novo = sobra(ini, fim, aj.preenche);
    if (typeof novo === 'object') {
      aj.teto = novo.teto;
      novo = novo.teto;
    }
    if (aj.teto !== undefined) novo = Math.min(novo, aj.teto);
    if (novo < 40) novo = 0;
    if (Math.abs((aj.preenche || 0) - novo) > 3) {
      aj.preenche = novo;
      mudou = true;
      return;
    }
    // sobra boa no fim: o "Em uma linha" vira a arte do fim, em letra grande (sai do quadrinho)
    if (!aj.emFim && m.em_uma_linha && aj.preenche >= 90) {
      aj.emFim = true;
      mudou = true;
      return;
    }
    // última página: a coluna da esquerda vai até o pé e a da direita termina antes (quadro no fim)
    const c = aj.col;
    if (c && !c.feito) {
      if (fim - ini > c.paginas) {
        // passou para outra página: diminui
        c.h -= 14;
        if (c.h < 30 || ++c.voltas > 5) (c.h = 0), (c.feito = true);
        mudou = true;
      } else c.feito = true;
      return;
    }
    if (!c) {
      const pgU = paginas[ultPag - 1];
      let [ye, yd] = pgU?.colBaixo || [];
      // caso inverso: a coluna da direita só tem a foto do texto (legenda de 8,3 pt não é medida) e o
      // texto acaba na esquerda, mais curta: a base da direita é o pé da foto (topo da página + altura)
      if (ye != null && !pgU.linhas[1].length && aj.ex?.h > 0) {
        const pePhoto = 842 - 62 - aj.ex.h;
        if (ye > pePhoto) [ye, yd] = [pePhoto, ye];
      }
      // página cheia (sem faixa no pé): a coluna mais curta pode ir até o pé; senão, até onde a outra termina
      const ref = aj.preenche ? ye : Math.min(ye ?? 1e9, BASE + 12);
      if (ye != null && yd != null && yd - ref - 22 >= 30) {
        aj.col = { h: Math.floor(yd - ref - 22), paginas: fim - ini, voltas: 0 };
        mudou = true;
      }
    }
  });
  if (pags.agenda) {
    let novo = sobra(pags.agenda, paginas.length - 1, estado.preencheAgenda); // até a página antes da contracapa
    if (typeof novo === 'object') estado.tetoAgenda = novo.teto;
    if (typeof novo === 'object') novo = novo.teto;
    if (estado.tetoAgenda !== undefined) novo = Math.min(novo, estado.tetoAgenda);
    if (Math.abs((estado.preencheAgenda || 0) - novo) > 3) {
      estado.preencheAgenda = novo;
      mudou = true;
    }
  }
  return mudou;
}

// termos de busca de foto para matéria que não trouxe busca_foto: pelo assunto e pela seção
const TEMAS = [
  [/\brio de janeiro\b|\bno rio\b|\bo rio\b|carioca|\bmaré\b|baixada/i, 'Rio de Janeiro cityscape'],
  [/escola|educa[çc]|aluno/i, 'Escola pública Brasil sala de aula'],
  [/automa|tecnolog|intelig[eê]ncia artificial|\bIA\b|algoritmo|digital/i, 'Data center servers'],
  [/senado/i, 'Plenário do Senado Federal'],
  [/câmara dos deputados|deputad/i, 'Câmara dos Deputados plenário'],
  [/\bstf\b|supremo/i, 'Supremo Tribunal Federal'],
  [/dólar|câmbio/i, 'Dólar americano notas'],
  [/juros|selic|banco central|infla[çc]/i, 'Banco Central do Brasil'],
  [/bolsa|ibovespa|a[çc]ões/i, 'B3 bolsa de valores São Paulo'],
  [/papa|vaticano|igreja|católic/i, 'Basílica de São Pedro'],
  [/planalto|presidente lula|governo federal/i, 'Palácio do Planalto'],
  [/congresso/i, 'Congresso Nacional Brasília'],
  [/polícia|seguran[çc]a pública|opera[çc]ão policial/i, 'Polícia Militar Brasil viatura'],
];
const POR_SECAO = [
  [/rio/i, 'Rio de Janeiro cityscape'],
  [/econom/i, 'Banco Central do Brasil'],
  [/mundo/i, 'United Nations General Assembly hall'],
  [/religi/i, 'Basílica de São Pedro'],
  [/direito/i, 'Supremo Tribunal Federal'],
  [/.*/, 'Congresso Nacional Brasília'],
];
function termosDoAssunto(m) {
  const texto = `${m.titulo} ${m.linha_fina || ''} ${(m.corpo || '').slice(0, 1500)}`;
  const achados = TEMAS.filter(([re]) => re.test(texto)).map(([, t]) => t).slice(0, 3);
  const secao = POR_SECAO.find(([re]) => re.test(m.secao || ''))[1];
  return [...new Set([...achados, secao])];
}

if (!CHROME) throw new Error('Não achei o Chrome nem o Edge.');
const ed = lerEdicao(readFileSync(arqTexto, 'utf8'));
const pasta = join(AQUI, 'saida');
mkdirSync(pasta, { recursive: true });
const [dd, mm, aa] = ed.edicao.data.split('/');
const saida = join(pasta, `The Summit Edição Nº ${ed.edicao.numero} (${dd}-${mm}-${aa}).pdf`);
const semente = args.includes('--semente') ? args[args.indexOf('--semente') + 1] : `${ed.edicao.numero}-${ed.edicao.data}`;

// coluna resumida: só os primeiros parágrafos entram na revista; o QR leva ao texto completo no site
ed.materias.forEach((m) => {
  if (!resumida(m)) return;
  m.limite = LIMITE_COLUNA;
  Object.assign(m, (({ texto, cortou }) => ({ corpoResumo: texto, cortou }))(resumirColuna(m.corpo || '', m.limite, m.linha_fina)));
});
await prepararQR(ed.materias.filter(resumida).map(urlColuna));
if (FOTOS_EXTRAS) {
  // matéria sem busca_foto (coluna colada pelo Matheus, entrevista): termos tirados do assunto
  ed.materias.forEach((m) => {
    if (!m.busca_foto) m.busca_foto = termosDoAssunto(m).join(' | ');
  });
  // fotos que já vieram do site contam como usadas (nenhuma foto do Commons pode repetir ou parecer com elas)
  const pastaFotos = join(AQUI, 'fotos-extras');
  const usadas = new FotosUsadas(pastaFotos);
  // SEM REPETIR FOTO DE EDIÇÃO ANTERIOR (pedido do Henrique, 30/11): foto usada nos últimos 30 dias não volta
  // (a capa da Nº 15 saiu igual à da Nº 14). Vale a mesma foto em outro tamanho (impressão digital) e a mesma
  // série do Commons. Duas fontes: o histórico de todas as montagens (historico-fotos.json, guardado na memória
  // do robô no Gist, inclusive edições que não foram para o site) e as fotos publicadas no site
  // (public/uploads/AAAA-MM-DD). A própria edição não conta (montar de novo pode repetir as dela).
  const dataEd = `${aa}-${mm}-${dd}`;
  const diasAntes = (n) => new Date(Date.parse(dataEd) - n * 864e5).toISOString().slice(0, 10);
  const arqHist = join(pastaFotos, 'historico-fotos.json');
  let hist = [];
  try { hist = existsSync(arqHist) ? JSON.parse(readFileSync(arqHist, 'utf8')) : []; } catch {}
  let nAntigas = 0;
  for (const h of hist) {
    if (h.data === dataEd || h.data < diasAntes(30)) continue;
    if (h.url) usadas.urls.add(h.url);
    if (h.nome && h.nome.length >= 6) usadas.nomes.add(h.nome);
    if (h.hash) usadas.hashes.push(h.hash);
    nAntigas++;
  }
  const dirUp = join(SITE, 'public', 'uploads');
  if (existsSync(dirUp)) {
    for (const d of readdirSync(dirUp).filter((x) => /^\d{4}-\d{2}-\d{2}$/.test(x) && x !== dataEd && x >= diasAntes(30))) {
      for (const f of readdirSync(join(dirUp, d)).filter((x) => /\.(jpe?g|png)$/i.test(x))) {
        const h = usadas.hash(join(dirUp, d, f));
        if (h) { usadas.hashes.push(h); nAntigas++; }
      }
    }
  }
  console.log(`Fotos de edições anteriores (30 dias) bloqueadas: ${nAntigas}.`);
  const pular = new Set();
  ed.materias.forEach((m, i) => {
    const arq = FOTOS[m.titulo] && join(SITE, 'public', FOTOS[m.titulo]);
    if (arq && existsSync(arq)) {
      usadas.usar({ arq });
      pular.add(i);
    }
  });
  EXTRAS = await buscarFotosExtras(ed.materias, pastaFotos, { usadas, pular });
  // coluna: o retrato do colunista (o do site, em uploads/autores/nome-do-autor.jpg) é a foto da coluna
  const slugAutor = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  ed.materias.forEach((m, i) => {
    if (!/coluna/i.test(m.secao || '') || FOTOS[m.titulo]) return;
    const autor = m.autor || 'Matheus Senra';
    const retrato = ['jpg', 'jpeg', 'png'].map((x) => join(SITE, 'public', 'uploads', 'autores', `${slugAutor(autor)}.${x}`)).find(existsSync);
    const dR = retrato && dimensoes(retrato);
    if (!dR) return;
    const r = { arq: retrato, w: dR.w, h: dR.h, retrato: true, legenda: /matheus/i.test(autor) ? 'Matheus Senra, fundador e editor do The Summit.' : `${autor}, colunista do The Summit.` };
    RETRATO.set(m, r);
    // coluna resumida: o retrato vai no cabeçalho e a página não leva outras fotos (só texto, arte e o QR)
    if (resumida(m)) {
      EXTRAS[i] = [];
      return;
    }
    // sem outra foto, o retrato é a foto principal da coluna; senão entra dentro do texto
    if (!EXTRAS[i]?.length) PRINCIPAL.set(m, r);
    else EXTRAS[i].unshift(r);
  });
  // matéria sem foto no site: a 1ª candidata vira a foto principal e sai da lista de extras
  ed.materias.forEach((m, i) => {
    if (resumida(m)) EXTRAS[i] = [];
    if (FOTOS[m.titulo] || !EXTRAS[i]?.length) return;
    PRINCIPAL.set(m, EXTRAS[i].shift());
  });
  if (process.env.DEBUG_FOTOS) console.log("antes do filtro:", Object.values(EXTRAS).map((l) => l.length).join(","));
  // sem foto repetida (pedido do Henrique: 3 fotos do Planalto não, basta uma): fica no máximo uma
  // candidata por assunto, e nenhuma parecida com a foto principal de qualquer matéria nem com as já escolhidas
  const GEN = new Set(['imagem', 'wikimedia', 'commons', 'brasil', 'brazil', 'federal', 'nacional', 'foto', 'cropped', 'file']);
  const palavras = (s = '') => new Set(s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z]+/).filter((w) => w.length >= 5 && !GEN.has(w)));
  const parecida = (a, b) => [...a].filter((w) => b.has(w)).length >= 2;
  // compara só a descrição da foto (sem o crédito: "Agência Senado" aparece em quase todas)
  const descDe = (s = '') => s.split(/Imagem:/)[0];
  const vistas = ed.materias.map((m) => palavras(FOTOS[m.titulo] ? descDe(legendaDe(m)) : PRINCIPAL.get(m)?.desc || descDe(PRINCIPAL.get(m)?.legenda)));
  ed.materias.forEach((m, i) => {
    if (!EXTRAS[i]) return;
    const termoPrincipal = PRINCIPAL.get(m)?.termo;
    const termos = new Set();
    EXTRAS[i] = EXTRAS[i].filter((f) => {
      if (f.retrato) return true;
      const p = palavras(f.desc || descDe(f.legenda));
      if (f.termo && (f.termo === termoPrincipal || termos.has(f.termo))) return false;
      if (vistas.some((v) => parecida(p, v))) return false;
      termos.add(f.termo);
      vistas.push(p);
      return true;
    });
  });
  console.log(`Fotos extras: ${Object.values(EXTRAS).reduce((s, l) => s + l.length, 0)} candidatas para ${Object.keys(EXTRAS).length} matérias.`);
  // grava as fotos desta edição no histórico (a montagem nova da mesma edição substitui a anterior)
  const novas = [];
  const anotar = (f) => {
    if (!f || f.retrato) return;
    novas.push({ data: dataEd, url: f.url || '', nome: f.titulo ? chaveNome(f) : '', hash: f.arq ? usadas.hash(f.arq) : null });
  };
  ed.materias.forEach((m, i) => {
    anotar(PRINCIPAL.get(m));
    (EXTRAS[i] || []).forEach(anotar);
    if (FOTOS[m.titulo]) anotar({ arq: join(SITE, 'public', FOTOS[m.titulo]) });
  });
  writeFileSync(arqHist, JSON.stringify([...hist.filter((h) => h.data !== dataEd && h.data >= diasAntes(45)), ...novas.filter((n) => n.hash || n.url)]));
  usadas.salvar();
}
console.log(`Montando ${ed.materias.length} matérias (sorteio: ${semente})...`);
const MAX_PAGINAS = Number(process.env.MAX_PAGINAS || 8);
const TIRADAS = [];
if (CELULAR) {
  console.log(`Montando ${ed.materias.length} matérias no formato do celular (4:5)...`);
  const r = await montarCelular(ed, saida);
  if (TIRADAS.length) console.log(`Aviso: a revista leva até ${MAX_NOTICIAS} notícias; ficaram só no site: ${TIRADAS.map((t) => `"${t.slice(0, 50)}"`).join(', ')}.`);
  try {
    const arte = arteDaSemana(ed.edicao.data);
    writeFileSync(saida.replace(/\.pdf$/, ` · arte da semana ${arte.codigo}.svg`), arte.svg.replace('width="100%" height="100%"', 'width="2160" height="2700"'));
  } catch {}
  console.log(`PDF pronto em 1 volta: ${saida} (${r.total} páginas)`);
  gravarResumo(r.pags, r.total);
  ed.materias.forEach((m, i) => console.log(`  pág. ${String(r.pags[i]).padStart(2)}  ${ehOpiniao(m) ? 'opinião (1 pág.)' : 'notícia (2 págs.)'}  ${m.titulo.slice(0, 50)}`));
  process.exit(0);
}
const estado = { pags: {}, ajustes: [], layouts: escolherLayouts(ed.materias, semente), preencheAgenda: 0, avisos: new Set() };
estadoGlobal = estado;
// monta, mede onde caiu cada linha, ajusta fotos, sobras e sumário, e monta de novo até estabilizar
let medida;
let voltas = 0;
for (voltas = 1; voltas <= 40; voltas++) {
  estado.avisos.clear();
  gerarPDF(html(ed, estado), saida);
  medida = await medir(saida, ed);
  const antes = JSON.stringify(estado.ajustes);
  const mudouLayout = ajustar(estado, medida, ed);
  if (process.env.DEBUG) estado.ajustes.forEach((a, i) => { const b = JSON.parse(antes)[i]; if (JSON.stringify(a) !== JSON.stringify(b)) console.log(`  volta ${voltas} · matéria ${i}:`, JSON.stringify(b), '->', JSON.stringify(a)); });
  // sumário passou de uma página (a 1ª matéria não começou na pág. 3): usa a versão compacta
  // (1ª vez: letra menor; se ainda passar: sumário em duas colunas)
  // (ou o Chrome encolheu a revista: a página 2 alta demais faz isso em vez de passar para a página 3)
  const encolheu = !medida.paginas.some((p) => p.linhas[0].length || p.linhas[1].length);
  if ((medida.pags[0] > 3 || encolheu) && (estado.sumCompacto || 0) < 2) {
    estado.sumCompacto = (estado.sumCompacto || 0) + 1;
    estado.pags = medida.pags;
    continue;
  }
  // coluna resumida que passou de uma página: tira um pedaço do texto e monta de novo
  let encurtou = false;
  ed.materias.forEach((m, i) => {
    if (!resumida(m) || !medida.pags[i]) return;
    const prox = medida.pags[i + 1] || medida.pags.agenda;
    if (prox && prox - medida.pags[i] > 1 && m.limite > 900) {
      m.limite -= 400;
      Object.assign(m, (({ texto, cortou }) => ({ corpoResumo: texto, cortou }))(resumirColuna(m.corpo || '', m.limite, m.linha_fina)));
      delete estado.ajustes[i];
      encurtou = true;
    }
  });
  if (encurtou) {
    estado.pags = medida.pags;
    continue;
  }
  // NO MÁXIMO 8 PÁGINAS (pedido do Henrique, 09/12; MAX_PAGINAS no ambiente muda). Passou: 1º tira matérias
  // (primeiro o Briefing, depois as últimas; nunca a 1ª nem as colunas, e ficam pelo menos 4), depois desfaz as
  // aberturas em página própria, da última para a primeira. O site continua recebendo a edição inteira.
  // 0º, SEMPRE (pedido do Henrique, 10/12: nada de página com uma frase e o resto em branco), mesmo dentro do
  // limite de páginas: matéria que passou poucas linhas para a página seguinte (sobra grande no fim) é apertada
  {
    const spill = ed.materias.findIndex((m, i) => {
      const fim = (medida.pags[i + 1] || medida.pags.agenda) - 1;
      return (m.compacta || 0) < 5 && medida.pags[i] && fim > medida.pags[i] && !ehAbertura(estado.layouts[i].tipo) && (estado.ajustes[i]?.preenche || 0) >= 300;
    });
    if (spill >= 0) {
      // em etapas: 1) foto numa coluna (metade do tamanho); 2) sem a citação em caixa; 3) letra 1 pt menor
      const m = ed.materias[spill];
      m.compacta = (m.compacta || 0) + 1;
      if (m.compacta === 1 && !['se', 'sd', 'sem'].includes(estado.layouts[spill].tipo)) estado.layouts[spill] = { ...estado.layouts[spill], tipo: 'se', tipoOriginal: 'se' };
      else if (m.compacta <= 2) (m.compacta = 2), (m.citacao = '');
      else if (m.compacta === 3) m.aperta = true;
      // 4) foto pela metade e sem os números; 5) foto bem pequena e sem o quadro "Na prática"
      else if (m.compacta === 4) (estado.layouts[spill] = { ...estado.layouts[spill], foto: 0.55 }), (m.numeros = []);
      else (estado.layouts[spill] = { ...estado.layouts[spill], foto: 0.35 }), (m.em_uma_linha = '');
      delete estado.ajustes[spill];
      estado.pags = {};
      continue;
    }
  }
  if (medida.paginas.length > MAX_PAGINAS) {
    // 1º: aberturas além da primeira (cada uma custa uma página)
    const abs = estado.layouts.map((l, i) => (ehAbertura(l.tipo) ? i : -1)).filter((i) => i >= 0);
    if (abs.length > 1) {
      const k = abs.at(-1);
      estado.layouts[k] = { ...estado.layouts[k], tipo: 'largura', tipoOriginal: 'largura' };
      delete estado.ajustes[k];
      estado.pags = {};
      continue;
    }
    // 2º (10/12): desfaz também a 1ª abertura antes de tirar matéria (notícia vale mais que a foto grande)
    const k = estado.layouts.map((l) => ehAbertura(l.tipo)).lastIndexOf(true);
    if (k >= 0) {
      estado.layouts[k] = { ...estado.layouts[k], tipo: 'largura', tipoOriginal: 'largura' };
      delete estado.ajustes[k];
      estado.pags = {};
      continue;
    }
    const noticias = ed.materias.map((m, i) => i).filter((i) => i > 0 && !/coluna/i.test(ed.materias[i].secao || ''));
    const j = noticias.length > 2 ? (noticias.find((i) => /briefing|editorial/i.test(ed.materias[i].secao || '')) ?? noticias.at(-1)) : undefined;
    if (j !== undefined) {
      TIRADAS.push(ed.materias[j].titulo);
      ed.materias.splice(j, 1);
      estado.layouts.splice(j, 1);
      estado.ajustes.splice(j, 1);
      estado.pags = {};
      continue;
    }
  }
  const mudouPags = JSON.stringify(medida.pags) !== JSON.stringify(estado.pags);
  estado.pags = medida.pags;
  if (!mudouLayout && !mudouPags) break;
  if (voltas === 40) console.log("Aviso: o layout não estabilizou em 40 voltas.");
}
// sem nenhuma linha de 11 pt nas matérias: o Chrome encolheu as páginas (algo passou da largura da folha)
if (!medida.paginas.some((p) => p.linhas[0].length || p.linhas[1].length)) console.log('Aviso: o Chrome encolheu as páginas (algum elemento passou da largura da folha). Confira o PDF.');
const pag3 = medida.paginas[2].grandes;
if (/agenda de amanhã|fontes/.test(pag3) && !medida.paginas[2].linhas[0].length) console.log('Aviso: o sumário passou de uma página.');
if (TIRADAS.length) console.log(`Aviso: para caber em ${MAX_PAGINAS} páginas, ficaram só no site (o resto continua no PDF): ${TIRADAS.map((t) => `"${t.slice(0, 50)}"`).join(', ')}.`);
if (medida.paginas.length > MAX_PAGINAS) console.log(`Aviso: a revista ficou com ${medida.paginas.length} páginas (o limite é ${MAX_PAGINAS}).`);
try {
  const arte = arteDaSemana(ed.edicao.data);
  writeFileSync(saida.replace(/\.pdf$/, ` · arte da semana ${arte.codigo}.svg`), arte.svg.replace('width="100%" height="100%"', 'width="2480" height="3508"'));
} catch {}
console.log(`PDF pronto em ${voltas} voltas: ${saida} (${medida.paginas.length} páginas)`);
for (const a of estado.avisos) console.log('Aviso: ' + a);
// resumo da edição para os posts do Instagram (instagram.mjs): matérias, foto principal e crédito
gravarResumo(estado.pags, medida.paginas.length);
function gravarResumo(pags, total) {
const semTags = (s) => String(s || '').replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
writeFileSync(
  saida.replace(/\.pdf$/, '.json'),
  JSON.stringify(
    {
      pdf: saida,
      formato: CELULAR ? 'celular' : 'a4',
      paginas_total: total,
      edicao: ed.edicao,
      materias: ed.materias.map((m, i) => ({
        ...Object.fromEntries(Object.entries(m).filter(([k]) => k !== 'corpo')),
        primeiro_paragrafo: (m.corpo || '').split(/\n\s*\n/).find((p) => p.trim() && !/^(##|:::)/.test(p.trim()))?.replace(/\s+/g, ' ').trim() || '',
        pagina: pags[i] ?? null,
        foto_arquivo: arquivoFoto(m),
        foto_legenda: semTags(legendaDe(m)),
        // para o site (bot/robo/publicar.mjs): de onde baixar a mesma foto, ou o caminho dela se já está no site
        foto_url: !FOTOS[m.titulo] && !PRINCIPAL.get(m)?.retrato ? PRINCIPAL.get(m)?.url || null : null,
        foto_titulo: !FOTOS[m.titulo] && !PRINCIPAL.get(m)?.retrato ? PRINCIPAL.get(m)?.titulo || null : null,
        foto_desc: PRINCIPAL.get(m)?.desc || null,
        foto_site: FOTOS[m.titulo] || (() => {
          // retrato do colunista (na coluna resumida ele fica só no cabeçalho, fora de PRINCIPAL)
          const r = PRINCIPAL.get(m)?.retrato ? PRINCIPAL.get(m) : RETRATO.get(m);
          return r && r.arq.includes('/public/') ? r.arq.replace(/^.*\/public(?=\/)/, '') : null;
        })(),
        extras: (EXTRAS[i] || []).filter((f) => !f.retrato).slice(0, 3).map((f) => ({ arq: f.arq, legenda: f.legenda })),
      })),
    },
    null,
    1,
  ),
);
}
ed.materias.forEach((m, i) =>
  console.log(`  pág. ${String(estado.pags[i] ?? '?').padStart(2)}  ${POSICOES[estado.layouts[i].tipo].padEnd(24)} ${(() => { const p = estado.ajustes[i]?.preenche; const e = p && escolherExtra(i, p); const x = estado.ajustes[i]?.ex; const t = x?.h ? `texto ${x.h}pt ` : ''; return (t + (p ? (e ? `fim ${e.alt}/${p}pt` : `branco ${p}pt`) : '')).padEnd(30); })()} ${m.titulo.slice(0, 45)}`),
);
