// Importa uma edição em PDF e cria as matérias no site, sem IA.
//
// Lê o texto do PDF (que tem layout fixo), descobre as matérias pelo Sumário,
// separa título, linha fina, números, legenda da foto, citação, texto e fontes,
// e grava um arquivo .md por matéria em content/materias.
//
// Uso:  node scripts/importar-edicao.mjs content/edicoes/2026-11-17.md [--seco] [--forcar]
//   --seco    mostra o resultado na tela e não grava nada
//   --forcar  importa mesmo que já existam matérias dessa edição
//
// MODO decide o status das matérias criadas:
//   'rascunho'   todas entram como Rascunho e o Matheus publica no painel (opção B, atual)
//   'automatico' entram como Publicado, menos as que tiverem problema (opção A)
const MODO = 'rascunho';

import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..');
const PASTA_MATERIAS = join(RAIZ, 'content', 'materias');
const args = process.argv.slice(2);
const SECO = args.includes('--seco');
const FORCAR = args.includes('--forcar');

// ---------------------------------------------------------------- leitura do PDF

async function lerPaginas(arquivoPdf) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(arquivoPdf)), verbosity: 0, fontExtraProperties: true }).promise;
  const paginas = [];
  for (let n = 1; n <= doc.numPages; n++) {
    const page = await doc.getPage(n);
    await page.getOperatorList(); // carrega as fontes para saber o nome real (negrito, itálico...)
    const tc = await page.getTextContent();
    const nomeFonte = (id) => {
      try {
        return page.commonObjs.get(id)?.name || id;
      } catch {
        return id;
      }
    };
    const itens = tc.items
      .filter((i) => i.str.length)
      .map((i) => {
        const f = nomeFonte(i.fontName);
        return {
          x: i.transform[4],
          y: i.transform[5],
          w: i.width,
          sz: Math.round(Math.hypot(i.transform[2], i.transform[3])),
          s: i.str,
          negrito: /bold/i.test(f),
          italico: /italic/i.test(f),
          sans: /sans|narrow/i.test(f),
        };
      });
    paginas.push({ n, pecas: juntarLinhas(itens) });
  }
  // vocabulário da edição inteira: ajuda a decidir hífen de fim de linha e letra capitular
  const contagem = new Map(); // palavra -> { grafia maiúscula: n, minúscula: n }
  for (const pag of paginas)
    for (const p of pag.pecas) {
      const toks = p.texto.split(/\s+/);
      toks.forEach((raw, i) => {
        const w = raw.replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
        if (!w || raw.endsWith('-')) return;
        const k = w.toLowerCase();
        VOCAB.add(k);
        if (maiusculas(p.texto) || i === 0 || /[.!?:”"]$/.test(toks[i - 1])) return; // início de frase não conta
        const c = contagem.get(k) || { cap: 0, min: 0, forma: w };
        if (/^\p{Lu}/u.test(w)) {
          c.cap++;
          c.forma = w;
        } else c.min++;
        contagem.set(k, c);
      });
    }
  // grafia de nomes próprios e siglas, para escrever "IBC-Br", "Senado", "Bolsonaro" nos rótulos
  for (const [k, c] of contagem) if (c.cap > 0 && c.min === 0) GRAFIA.set(k, c.forma);
  return paginas;
}

// Junta os pedaços de texto que estão na mesma linha (mesma altura e encostados).
function juntarLinhas(itens) {
  itens.sort((a, b) => b.y - a.y || a.x - b.x);
  const pecas = [];
  for (const it of itens) {
    const p = pecas.find(
      (p) =>
        Math.abs(p.y - it.y) < 1.5 && p.sz === it.sz && p.sans === it.sans && it.x - p.x2 < 12 && it.x - p.x2 > -30,
    );
    if (p) {
      const gap = it.x - p.x2;
      const precisaEspaco = gap > it.sz * 0.12 && !/\s$/.test(p.texto) && !/^\s/.test(it.s);
      const s = (precisaEspaco ? ' ' : '') + it.s;
      p.texto += s;
      p.segs.push({ s, negrito: it.negrito, italico: it.italico });
      p.x2 = Math.max(p.x2, it.x + it.w);
    } else {
      pecas.push({
        x: it.x,
        y: it.y,
        x2: it.x + it.w,
        sz: it.sz,
        texto: it.s,
        segs: [{ s: it.s, negrito: it.negrito, italico: it.italico }],
        negrito: it.negrito,
        italico: it.italico,
        sans: it.sans,
      });
    }
  }
  for (const p of pecas) p.texto = p.texto.replace(/\s+/g, ' ').trim();
  // tira cabeçalho e rodapé que se repetem em toda página
  return pecas.filter((p) => p.texto && p.y > 40 && p.y < 800);
}

// ---------------------------------------------------------------- utilidades de texto

const semAcento = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '');
const VAZIAS_SLUG = new Set(['a', 'o', 'as', 'os', 'e', 'de', 'da', 'do', 'das', 'dos', 'em', 'no', 'na', 'que', 'um', 'uma', 'com', 'por', 'para', 'ao']);
function slugify(s, max = 60) {
  const ws = semAcento(s.toLowerCase())
    .replace(/r\$\s*/g, '')
    .replace(/[^a-z0-9\s-]/g, ' ')
    .split(/[\s-]+/)
    .filter(Boolean);
  const out = [];
  for (const w of ws) {
    if ([...out, w].join('-').length > max) break;
    out.push(w);
  }
  while (out.length > 3 && VAZIAS_SLUG.has(out.at(-1))) out.pop();
  return out.join('-');
}
const GRAFIA = new Map();
const frase = (s) => {
  // "ECONOMIA E MERCADOS · DÓLAR" -> "Economia e mercados · Dólar"; "IBC-BR" -> "IBC-Br" (grafia usada no texto)
  return s
    .split(' · ')
    .map((parte) =>
      parte
        .toLowerCase()
        .split(/(\s+|,\s*)/)
        .map((w, i) => {
          const g = GRAFIA.get(w);
          if (g) return g;
          return i === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w;
        })
        .join(''),
    )
    .join(' · ')
    .replace(/rio de janeiro/gi, 'Rio de Janeiro')
    .replace(/oriente médio/gi, 'Oriente Médio')
    .replace(/matheus senra/gi, 'Matheus Senra')
    .replace(/(?<![\p{L}])(stf|stj|tse|pgr|eua|onu|otan|pib|ipca|cvm|b3|adis?)(?![\p{L}])/giu, (m) =>
      m.toLowerCase() === 'adis' ? 'ADIs' : m.toLowerCase() === 'adi' ? 'ADI' : m.toUpperCase(),
    );
};
const maiusculas = (s) => s === s.toUpperCase() && /[A-ZÀ-Ú]/.test(s);
const palavras = (s) =>
  new Set(
    semAcento(s.toLowerCase())
      .replace(/[^a-z0-9,\s]/g, ' ')
      .split(/\s+/)
      .filter((w) => w.length >= 4 || /\d/.test(w)),
  );
const yaml = (s) => JSON.stringify(s ?? '');
const travessao = (s) => s.replace(/\s*[—–]\s*/g, ', ');

// Junta linhas de um bloco, desfazendo a hifenização do fim da linha.
const VOCAB = new Set();
const HIFEN_SEMPRE = new Set(['feira', 'base', 'chave', 'geral', 'executivo', 'executiva', 'presidente', 'membro', 'membros']);
function juntarTexto(linhas) {
  let out = '';
  for (const l of linhas) {
    if (!out) out = l;
    else if (/[a-zà-ú]-$/i.test(out) && /^[a-zà-ú]/.test(l)) {
      // "segunda-" + "feira" mantém o hífen; "pa-" + "drão" vira "padrão"
      const a = out.match(/([\p{L}\p{N}-]+)-$/u)?.[1] || '';
      const b = l.match(/^[\p{L}\p{N}]+/u)?.[0] || '';
      const manter =
        VOCAB.has(`${a}-${b}`.toLowerCase()) ||
        a.includes('-') || // "sul-mato-" + "grossense"
        (/^(lo|la|los|las|lhe|lhes|se|me|te|nos|vos)$/i.test(b) && !VOCAB.has(`${a}${b}`.toLowerCase())) || // "cumpri-" + "lo" (mas "esco-" + "las" = "escolas")
        (HIFEN_SEMPRE.has(b.toLowerCase()) && !VOCAB.has(`${a}${b}`.toLowerCase()));
      out = manter ? out + l : out.slice(0, -1) + l;
    } else out += ' ' + l;
  }
  return out.replace(/\s+/g, ' ').trim();
}

// ---------------------------------------------------------------- sumário

function lerSumario(pagina) {
  // Cada linha do sumário termina com o número da página, alinhado à direita.
  // O título pode quebrar em duas linhas; a seção pode estar na mesma linha ou acima.
  const pecas = pagina.pecas;
  const nums = pecas.filter((q) => q.x > 480 && /^\d+$/.test(q.texto) && q.y < 720).sort((a, b) => b.y - a.y);
  const secoes = pecas.filter((p) => p.sans && maiusculas(p.texto) && p.sz <= 11 && p.texto !== 'NESTA EDIÇÃO' && p.x < 300);
  const itens = [];
  nums.forEach((num, i) => {
    const proximo = nums[i + 1]?.y ?? 0;
    const linhas = pecas
      .filter((p) => !p.sans && p.sz >= 11 && p.sz <= 15 && p.x < 480 && p.y <= num.y + 3 && p.y > Math.max(proximo + 3, num.y - 22))
      .sort((a, b) => b.y - a.y);
    if (!linhas.length) return;
    const secao = secoes
      .filter((s) => s.y >= num.y - 3)
      .sort((a, b) => a.y - b.y)[0];
    itens.push({
      secao: secao?.texto.trim() || '',
      titulo: juntarTexto(linhas.map((p) => p.texto)).replace(/\s*·\s*/g, ' · '),
      pagina: +num.texto,
    });
  });
  return itens;
}

// ---------------------------------------------------------------- uma matéria

function lerMateria(paginas, entrada) {
  const primeira = paginas[0];
  const m = { tag: '', titulo: '', linhaFina: '', numeros: [], legenda: '', citacao: null, corpo: [], extras: [] };

  // cabeçalho (só na primeira página)
  const pecas = [...primeira.pecas].sort((a, b) => b.y - a.y || a.x - b.x);
  const kicker = pecas.find((p) => p.sans && p.sz <= 11 && maiusculas(p.texto) && p.y > 700);
  if (kicker) m.tag = frase(kicker.texto);
  const tituloLinhas = pecas.filter((p) => p.sz >= 25 && !p.sans && p.y > 550 && p.texto.length > 2);
  m.titulo = juntarTexto(tituloLinhas.map((p) => p.texto));
  const fimTitulo = tituloLinhas.length ? Math.min(...tituloLinhas.map((p) => p.y)) : 800;
  const lf = [];
  for (const p of pecas) {
    if (p.y >= fimTitulo || p.y < fimTitulo - 80 || p.sz < 13 || p.sz > 16 || !p.italico) continue;
    if (lf.length && lf.at(-1).y - p.y > 25) break;
    lf.push(p);
  }
  m.linhaFina = juntarTexto(lf.map((p) => p.texto));
  const usados = new Set([kicker, ...tituloLinhas, ...lf]);

  // números: valor em negrito ~15pt com rótulo em maiúsculas logo abaixo
  for (const v of pecas.filter((p) => p.sz >= 14 && p.sz <= 17 && p.negrito && !p.sans && p.texto.length < 20)) {
    const rot = pecas
      .filter((q) => q.sans && q.sz <= 10 && Math.abs(q.x - v.x) < 3 && q.y < v.y && v.y - q.y < 40)
      .sort((a, b) => b.y - a.y);
    if (!rot.length) continue;
    m.numeros.push({ valor: v.texto, legenda: frase(juntarTexto(rot.map((r) => r.texto))).replace(/ · /g, ', ') });
    usados.add(v);
    rot.forEach((r) => usados.add(r));
  }

  // demais páginas: legenda, citação, capitular e corpo
  for (const pag of paginas) {
    const ps = pag.pecas.filter((p) => !usados.has(p));
    for (const p of ps) {
      if (p.sans && /Imagem:/i.test(p.texto) && !m.legenda) {
        m.legenda = p.texto;
        p.papel = 'legenda';
      }
    }
    // citação em destaque: o primeiro bloco contínuo em itálico de ~14pt fora do cabeçalho
    const italicos = ps
      .filter((p) => !p.papel && p.italico && p.segs.every((s) => s.italico) && p.sz >= 13 && p.sz <= 16 && !p.sans)
      .sort((a, b) => (a.x < 300 ? 0 : 1) - (b.x < 300 ? 0 : 1) || b.y - a.y);
    if (italicos.length && !m.citacao) {
      const bloco = [italicos[0]];
      for (const p of italicos.slice(1)) {
        const ult = bloco.at(-1);
        if (Math.abs(p.x - ult.x) < 30 && ult.y - p.y > 0 && ult.y - p.y < 26) bloco.push(p);
        else break;
      }
      bloco.forEach((p) => (p.papel = 'citacao'));
      const ult = bloco.at(-1);
      // autor: texto curto logo depois da citação (na mesma linha ou embaixo), em outra fonte
      const autorPeca = ps.find(
        (p) =>
          !p.papel &&
          p.texto.length < 80 &&
          p.sz >= 8 &&
          p.sz <= 16 &&
          !(p.sz >= 10 && p.sz <= 13 && !p.sans && !p.italico) &&
          ((Math.abs(p.y - ult.y) < 2 && p.x > ult.x) || (ult.y - p.y > 0 && ult.y - p.y < 30 && Math.abs(p.x - bloco[0].x) < 30)),
      );
      const linhas = bloco.map((p) => p.texto);
      let autor = '';
      if (autorPeca) {
        autor = autorPeca.texto;
        autorPeca.papel = 'citacao';
      } else if (linhas.length > 1 && !/[.!?”"]$/.test(linhas.at(-1)) && /[.!?”"]$/.test(linhas.at(-2))) {
        autor = linhas.pop();
      } else {
        // autor grudado no fim da última linha: "...são eles.” Eduardo Braga, relator"
        // (o autor pode começar no meio de uma linha e continuar na seguinte)
        const tudo = juntarTexto(linhas);
        const mm = tudo.match(/^(.*[.!?][”"]?)\s+(\p{Lu}[^.!?”“"]{2,60})$/u);
        if (mm) {
          linhas.splice(0, linhas.length, mm[1]);
          autor = mm[2];
        }
      }
      m.citacao = { texto: juntarTexto(linhas).replace(/^[“"\s]+|[”"\s]+$/g, ''), autor: autor.replace(/^[—–-]\s*/, '') };
    }

    // nota de rascunho impressa na página (ex.: "RASCUNHO · PARA REVISÃO DO AUTOR")
    for (const p of ps) if (!p.papel && /RASCUNHO/i.test(p.texto)) (m.notaRascunho = p.texto), (p.papel = 'nota');

    // capitular (letra grande no início do texto)
    const capitular = ps.find((p) => !p.papel && p.sz >= 38 && p.texto.length <= 3);
    if (capitular) capitular.papel = 'capitular';

    // texto corrido: o tamanho de letra mais usado na página, começando na margem de uma das duas colunas.
    // Quadros, gráficos e tabelas (recuados, com outro tamanho ou atravessando as colunas) ficam de fora.
    const candidatos = ps.filter((p) => !p.papel && p.sz >= 10 && p.sz <= 13 && !p.sans);
    const peso = new Map();
    for (const p of candidatos) peso.set(p.sz, (peso.get(p.sz) || 0) + p.texto.length);
    const tamCorpo = [...peso].sort((a, b) => b[1] - a[1])[0]?.[0];
    const margem = (col) => {
      const xs = new Map();
      for (const p of candidatos)
        if (p.sz === tamCorpo && (p.x < 300 ? 0 : 1) === col) xs.set(Math.round(p.x), (xs.get(Math.round(p.x)) || 0) + 1);
      return Number([...xs].sort((a, b) => b[1] - a[1])[0]?.[0] ?? (col ? 308 : 43));
    };
    const margens = [margem(0), margem(1)];
    const corpo = candidatos.filter((p) => {
      if (p.sz !== tamCorpo) return false;
      const col = p.x < 300 ? 0 : 1;
      if (col === 0 && p.x2 > 300) return false; // atravessa as duas colunas: quadro
      const dx = p.x - margens[col];
      if (Math.abs(dx) <= 3) return true;
      return !!capitular && dx > 0 && dx < 55 && Math.abs(p.y - capitular.y) < 45; // linhas ao lado da capitular
    });
    // pedaço de uma linha justificada que ficou separado (mesma altura, à direita de uma linha aceita)
    for (const p of candidatos) {
      if (corpo.includes(p) || p.sz !== tamCorpo) continue;
      const col = p.x < 300 ? 0 : 1;
      const irma = corpo.find((q) => Math.abs(q.y - p.y) < 1.5 && (q.x < 300 ? 0 : 1) === col && q.x2 <= p.x + 1);
      if (irma && (col === 1 || p.x2 <= 300)) {
        irma.texto += ' ' + p.texto;
        irma.segs.push({ s: ' ' + p.texto, negrito: p.negrito, italico: p.italico });
        irma.x2 = p.x2;
        p.papel = 'juntado';
      }
    }
    const outras = ps.filter((p) => !p.papel && !corpo.includes(p) && p !== capitular);
    lerQuadros(outras, m);
    for (const p of outras) if (!p.papel && p.sz < 30) m.extras.push(p.texto);

    // ordem de leitura: coluna da esquerda, depois a da direita
    for (const col of [0, 1]) {
      const linhas = corpo.filter((p) => (p.x < 300 ? 0 : 1) === col).sort((a, b) => b.y - a.y);
      if (!linhas.length) continue;
      const direita = Math.max(...linhas.map((p) => p.x2));
      // entrelinha normal da coluna; um espaço maior que isso separa parágrafos
      const gaps = linhas.slice(1).map((p, i) => linhas[i].y - p.y).sort((a, b) => a - b);
      const entrelinha = gaps.length ? gaps[Math.floor(gaps.length / 2)] : 16;
      linhas.forEach((p, i) => {
        const ant = linhas[i - 1];
        let novoParagrafo = !ant ? null : ant.y - p.y > entrelinha * 1.25;
        if (p.segs[0].negrito && !p.segs.every((s) => s.negrito)) novoParagrafo = true;
        // entrevista: pergunta inteira em negrito, resposta em texto normal
        const prev = m.corpo.at(-1)?.p;
        const todoNegrito = (q) => q.segs.every((s) => s.negrito || !s.s.trim());
        if (prev && todoNegrito(prev) !== todoNegrito(p)) novoParagrafo = true;
        m.corpo.push({ p, novoParagrafo, curta: p.x2 < direita - 12 });
      });
    }
    if (capitular && m.corpo.length) {
      // a capitular entra no começo da primeira linha do texto
      const prim = m.corpo.find((c) => c.p.y < capitular.y + 30);
      if (prim) {
        // "M" + "ercados" vira "Mercados"; "O" + "plenário" vira "O plenário"
        const w = prim.p.texto.match(/^[\p{L}]+/u)?.[0] || '';
        const juntos = (capitular.texto + w).toLowerCase();
        const sep =
          /\d|\./.test(capitular.texto) || (!VOCAB.has(juntos) && VOCAB.has(w.toLowerCase())) ? ' ' : '';
        prim.p.texto = capitular.texto + sep + prim.p.texto;
        prim.p.segs.unshift({ s: capitular.texto + sep, negrito: prim.p.segs[0].negrito });
        prim.capitular = true;
      }
    }
  }

  // monta parágrafos
  const paragrafos = [];
  let atual = null;
  m.corpo.forEach((c, i) => {
    const ant = m.corpo[i - 1];
    const novo = !atual || c.novoParagrafo === true || (c.novoParagrafo === null && ant?.curta);
    if (novo) {
      atual = { linhas: [], segsIniciais: c.p.segs };
      paragrafos.push(atual);
    }
    atual.linhas.push(c.p.texto);
  });

  const blocos = [];
  for (const par of paragrafos) {
    let txt = juntarTexto(par.linhas);
    // intertítulo no começo do parágrafo, em negrito: "Três vetores no mesmo dia. O primeiro..."
    let negrito = '';
    for (const s of par.segsIniciais) {
      if (!s.negrito) break;
      negrito += s.s;
    }
    negrito = negrito.replace(/\s+/g, ' ').trim();
    const corpoTodoNegrito = negrito.length >= txt.length - 2;
    if (negrito && corpoTodoNegrito && txt.length < 300) {
      // parágrafo inteiro em negrito (pergunta de entrevista): vira intertítulo
      blocos.push(`## ${txt.replace(/^\d+\.\s*/, '')}`);
      continue;
    }
    if (negrito && !corpoTodoNegrito && /[.:?]$/.test(negrito) && negrito.length < 90) {
      const tit = negrito.replace(/^\d+\.\s*/, '').replace(/[.:]$/, '');
      blocos.push(`## ${tit}`);
      txt = txt.slice(negrito.length).trim();
    }
    if (txt) blocos.push(txt);
  }
  m.texto = travessao(
    [...blocos, ...(m.quadros || [])]
      .join('\n\n')
      .replace(/\[[^\]]*RASCUNHO[^\]]*\]/gi, (n) => {
        m.notaRascunho = n;
        return '';
      }),
  ).trim();
  return m;
}

// ---------------------------------------------------------------- quadros

// Quadro: um rótulo em maiúsculas (ex.: "OS TRÊS CANAIS ATÉ O BRASIL") seguido de itens.
// Vira "## Rótulo" e uma lista no fim do texto. Quadros em grade (várias colunas) não são
// importados: entram no aviso para o Matheus conferir.
function lerQuadros(pecas, m) {
  m.quadros ??= [];
  m.quadrosPulados ??= [];
  const ehRotulo = (p) =>
    p.sans && maiusculas(p.texto) && p.sz >= 10 && p.sz <= 13 && !/IMAGEM|RASCUNHO/.test(p.texto) && p.texto.length > 3;
  const rotulos = pecas.filter(ehRotulo).sort((a, b) => b.y - a.y);
  for (const r of rotulos) {
    if (r.papel) continue;
    const abaixo = pecas
      .filter((p) => p !== r && !p.papel && p.y < r.y && p.x >= r.x - 15 && (r.x < 300 ? true : p.x >= 300 - 15))
      .sort((a, b) => b.y - a.y || a.x - b.x);
    const membros = [];
    let antY = r.y;
    for (const p of abaixo) {
      if (antY - p.y > (p.sz >= 15 ? 110 : 45)) break; // quadros com letra grande têm mais espaço entre os itens
      if (ehRotulo(p) && membros.length && !/^\d/.test(p.texto)) break;
      membros.push(p);
      antY = Math.min(antY, p.y);
    }
    if (!membros.length) continue;
    const texto = membros.filter((p) => !(p.sz >= 30 && /^\d+$/.test(p.texto.trim())));
    const grade = texto.some((a) => texto.some((b) => a !== b && Math.abs(a.y - b.y) < 2 && Math.abs(a.x - b.x) > 80));
    r.papel = 'quadro';
    membros.forEach((p) => (p.papel = 'quadro'));
    const titulo = frase(r.texto);
    if (grade || membros.some(ehRotulo)) {
      m.quadrosPulados.push(titulo);
      continue;
    }
    // itens numerados (número grande ao lado) ou itens soltos
    const numeros = membros.filter((p) => p.sz >= 30 && /^\d+$/.test(p.texto.trim()));
    const itens = [];
    if (numeros.length) {
      for (const n of numeros) {
        const linhas = texto.filter((p) => p.y <= n.y + 25 && p.y >= n.y - 15 && p.x > n.x);
        linhas.forEach((p) => (p.usadoNoItem = true));
        itens.push({ num: n.texto.trim(), linhas });
      }
      // frase de abertura do quadro (ex.: texto grande em itálico)
      const abertura = texto.filter((p) => !p.usadoNoItem);
      if (abertura.length) itens.unshift({ linhas: abertura, solto: true });
    } else {
      let atual = null;
      let y0 = null;
      for (const p of texto) {
        const novo = !atual || y0 - p.y > p.sz * 1.6 || (p.segs[0].negrito && !atual.linhas.at(-1).segs.every((s) => s.negrito));
        if (novo) itens.push((atual = { linhas: [] }));
        atual.linhas.push(p);
        y0 = p.y;
      }
    }
    if (/^EM UMA LINHA$/i.test(r.texto.trim())) {
      // "Em uma linha" é o resumo da matéria: vai para o campo Por que importa
      m.emUmaLinha = juntarTexto(texto.map((p) => p.texto));
      continue;
    }
    const md = [`## ${titulo}`];
    for (const it of itens) {
      const linhas = it.linhas.sort((a, b) => b.y - a.y || a.x - b.x);
      let negrito = '';
      for (const s of linhas[0].segs) {
        if (!s.negrito) break;
        negrito += s.s;
      }
      negrito = negrito.trim();
      let t = juntarTexto(linhas.map((p) => p.texto));
      if (negrito && negrito.length < t.length - 2 && negrito.length < 60) t = `**${negrito}** ${t.slice(negrito.length).trim()}`;
      if (it.solto || itens.length === 1) md.push(t);
      else md.push(it.num ? `${it.num}. ${t}` : `- ${t}`);
    }
    m.quadros.push(md.join('\n\n').replace(/\n\n(?=(\d+\.|-) )/g, '\n'));
  }
}

// ---------------------------------------------------------------- fontes

function lerFontes(pagina) {
  // tudo abaixo do título e do texto de apresentação
  const topo = Math.min(...pagina.pecas.filter((p) => p.sz >= 13).map((p) => p.y));
  const ps = [...pagina.pecas].filter((p) => p.y < topo - 5);
  const secoes = [];
  let secao = null; // a seção continua no alto da coluna da direita
  for (const col of [0, 1]) {
    const linhas = ps.filter((p) => (p.x < 300 ? 0 : 1) === col).sort((a, b) => b.y - a.y);
    let entrada = null;
    let antY = null;
    for (const p of linhas) {
      if (p.sans && maiusculas(p.texto) && p.sz >= 8 && p.sz <= 11) {
        secao = { rotulo: p.texto, itens: [] };
        secoes.push(secao);
        entrada = null;
      } else if (secao && p.sz <= 10.5) {
        if (!entrada || antY - p.y > 13.5) {
          entrada = [];
          secao.itens.push(entrada);
        }
        entrada.push(p.texto);
      }
      antY = p.y;
    }
  }
  for (const s of secoes)
    s.itens = s.itens.flatMap((linhas) => {
      const t = juntarTexto(linhas).replace(/\.$/, '');
      const i = t.indexOf(': ');
      if (i > 0) return [`${t.slice(0, i)} (${t.slice(i + 2)})`]; // "Veículo: detalhe" vira "Veículo (detalhe)"
      // parágrafo corrido "A (x); B; C (y)": separa nos ";" que estão fora dos parênteses
      const partes = [];
      let nivel = 0;
      let atual = '';
      for (const ch of t) {
        if (ch === '(') nivel++;
        if (ch === ')') nivel--;
        if (ch === ';' && nivel === 0) {
          partes.push(atual.trim());
          atual = '';
        } else atual += ch;
      }
      partes.push(atual.trim());
      return partes.filter(Boolean);
    });
  return secoes;
}

const SECAO = {
  OPINIÃO: 'EDITORIAL',
  EDITORIAL: 'EDITORIAL',
  BRASIL: 'BRASIL',
  'RIO DE JANEIRO': 'RIO DE JANEIRO',
  DIREITO: 'DIREITO',
  'ECONOMIA E MERCADOS': 'ECONOMIA',
  ECONOMIA: 'ECONOMIA',
  MUNDO: 'MUNDO',
  RELIGIÃO: 'RELIGIÃO',
};

function distribuirFontes(materias, secoesFontes) {
  const rotulos = new Set(secoesFontes.map((s) => s.rotulo));
  // seção de fontes com o mesmo nome da etiqueta da matéria ("BRASIL · GOVERNO") é só dela
  const temSecaoPropria = (m) => rotulos.has(m.tag.toUpperCase());
  const briefings = materias.filter((m) => /BRIEFING/i.test(m.tag));
  const sobreposicao = (m, pi) => [...pi].filter((w) => m.vocab.has(w)).length;
  for (const s of secoesFontes) {
    const chaves = s.rotulo.split(/\s+·\s+|\s+E\s+/).map((k) => k.trim());
    let candidatas = materias.filter((m) => m.tag.toUpperCase() === s.rotulo);
    if (!candidatas.length)
      candidatas = [
        ...(chaves.includes('BRIEFING') ? briefings : []), // seção "EDITORIAL E BRIEFING"
        ...materias.filter((m) => chaves.includes(SECAO[m.secao]) && !temSecaoPropria(m) && !briefings.includes(m)),
      ];
    for (const item of s.itens) {
      const pi = palavras(item);
      const pont = candidatas.map((m) => sobreposicao(m, pi));
      const max = Math.max(0, ...pont);
      candidatas.forEach((m, i) => {
        if (candidatas.length === 1 || (max > 0 && pont[i] >= max * 0.6)) m.fontes.push(item);
      });
      // o briefing explica o assunto do dia: herda as fontes que falam dele
      for (const b of briefings) {
        const n = sobreposicao(b, pi);
        if (candidatas.length && n >= 2 && n >= max * 0.8 && !b.fontes.includes(item)) b.fontes.push(item);
      }
    }
  }
}

// ---------------------------------------------------------------- principal

async function main() {
  const arqEdicao = args.find((a) => a.endsWith('.md'));
  if (!arqEdicao) throw new Error('Informe o arquivo da edição, ex.: content/edicoes/2026-11-17.md');
  const caminhoEdicao = join(RAIZ, arqEdicao.replace(/^.*content[\\/]/, 'content/'));
  const txtEdicao = readFileSync(caminhoEdicao, 'utf8');
  const data = txtEdicao.match(/^data:\s*['"]?(\d{4}-\d{2}-\d{2})/m)?.[1];
  const pdf = txtEdicao.match(/^pdf:\s*['"]?([^'"\n]+)/m)?.[1]?.trim();
  if (!data || !pdf) throw new Error('A edição não tem data ou PDF.');

  const existentes = readdirSync(PASTA_MATERIAS);
  if (!FORCAR && existentes.some((f) => f.startsWith(data + '-'))) {
    console.log(`Já existem matérias da edição ${data}. Nada a fazer (use --forcar para importar mesmo assim).`);
    return;
  }

  const paginas = await lerPaginas(join(RAIZ, 'public', pdf.replace(/^\//, '')));
  const pagSumario = paginas.find((p) => p.pecas.some((q) => q.texto === 'Sumário' && q.sz >= 30));
  if (!pagSumario) throw new Error('Não achei a página de Sumário no PDF.');
  const sumario = lerSumario(pagSumario);
  // páginas de serviço (Agenda, Fontes) não viram matéria; "agenda de diversificação" num título não conta
  const servico = (s) =>
    /^(AGENDA|FONTES|SERVIÇO)/.test(s.secao) || /^(agenda|fontes)(?![\p{L}])|·\s*fontes(?![\p{L}])/iu.test(s.titulo);
  const fimArtigos = sumario.find(servico)?.pagina ?? paginas.length;
  const entradas = sumario.filter((s) => !servico(s));
  const pagFontes = [...paginas].reverse().find((p) => p.pecas.some((q) => q.sz >= 25 && /(?<![\p{L}])fontes(?![\p{L}])/iu.test(q.texto)));

  // capa: manchete para escolher a matéria de destaque
  const capa = palavras(paginas[0].pecas.filter((p) => p.sz >= 25 && !/THE SUMMIT/.test(p.texto)).map((p) => p.texto).join(' '));

  const materias = entradas.map((e, i) => {
    const ate = (entradas[i + 1]?.pagina ?? fimArtigos) - 1;
    const pags = paginas.slice(e.pagina - 1, ate);
    const m = lerMateria(pags, e);
    m.secao = e.secao;
    m.pagina = e.pagina;
    m.tituloSumario = e.titulo;
    m.fontes = [];
    m.vocab = palavras(`${m.titulo} ${m.linhaFina} ${m.texto}`);
    return m;
  });
  if (pagFontes) distribuirFontes(materias, lerFontes(pagFontes));

  // editoria, autor e destaque
  for (const m of materias) {
    const t = `${m.secao} ${m.tag} ${m.tituloSumario}`.toUpperCase();
    const sec = m.secao.toUpperCase();
    m.autor = 'Redação The Summit';
    if (/EDITORIAL/.test(t)) {
      m.editoria = 'colunas';
      m.autor = 'The Summit';
    } else if (/COLUNA/.test(t)) {
      m.editoria = 'colunas';
      m.autor = 'Matheus Senra';
    } else if (/CONVIDADO/.test(t)) m.editoria = 'colunas';
    else if (/BRIEFING/.test(t)) m.editoria = /AJUSTE|FISCAL|ECONOMIA|JUROS/.test(t) ? 'economia' : 'politica';
    else if (/RIO DE JANEIRO/.test(sec)) m.editoria = 'rio';
    else if (/^BRASIL|POL[IÍ]TICA/.test(sec)) m.editoria = 'politica';
    else if (/DIREITO/.test(sec)) m.editoria = 'direito';
    else if (/MUNDO/.test(sec)) m.editoria = 'mundo';
    else if (/RELIGI/.test(sec)) m.editoria = 'religiao';
    else if (/ECONOMIA|MERCADO/.test(sec)) m.editoria = 'economia';
    else if (/RIO DE JANEIRO/.test(t)) m.editoria = 'rio';
    else if (/DIREITO|STF/.test(t)) m.editoria = 'direito';
    else if (/ECONOMIA|MERCADO/.test(t)) m.editoria = 'economia';
    else if (/MUNDO/.test(t)) m.editoria = 'mundo';
    else if (/RELIGI/.test(t)) m.editoria = 'religiao';
    else m.editoria = 'politica';
    if (m.citacao && !m.citacao.autor && m.autor !== 'Redação The Summit') m.citacao.autor = m.autor;
    m.pontosCapa = m.editoria === 'colunas' ? -1 : [...capa].filter((w) => palavras(`${m.titulo} ${m.linhaFina}`).has(w)).length;
  }
  const manchete = [...materias].sort((a, b) => b.pontosCapa - a.pontosCapa)[0];

  // grava
  const usados = new Set(existentes.map((f) => f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '')));
  const avisos = [];
  const linksPaginas = [];
  materias.forEach((m, i) => {
    let base = slugify(m.titulo || m.tituloSumario);
    if (/EDITORIAL/i.test(m.tag) && !base.startsWith('editorial')) base = 'editorial-' + base;
    let slug = base;
    for (let k = 2; usados.has(slug); k++) slug = `${base}-${k}`;
    usados.add(slug);
    m.slug = slug;

    const problemas = [];
    if (m.fontes.length < 2 && m.editoria !== 'colunas') problemas.push('menos de 2 fontes');
    if (m.notaRascunho) problemas.push(`nota no PDF: ${m.notaRascunho}`);
    if (/COLUNA/i.test(m.tag)) problemas.push('coluna: precisa da revisão do Matheus');
    if (m.quadrosPulados?.length) problemas.push(`quadro não importado (copiar do PDF se quiser): ${m.quadrosPulados.join(', ')}`);
    const status = MODO === 'automatico' && !problemas.length ? 'publicado' : 'rascunho';
    if (problemas.length) avisos.push(`${m.titulo}: ${problemas.join('; ')}`);

    const hora = `06:${String(Math.max(0, 30 - i)).padStart(2, '0')}`; // 06:30, 1 min a menos por matéria para manter a ordem do sumário
    // "Sede do Banco Central, em Brasília. Imagem: Banco Central" -> descrição + crédito
    const iCred = m.legenda ? m.legenda.search(/Imagem:/i) : -1;
    const legAlt = iCred > 0 ? m.legenda.slice(0, iCred).replace(/[.\s]+$/, '') : '';
    const legCredito = iCred >= 0 ? m.legenda.slice(iCred).trim() : '';
    const porQue =
      m.emUmaLinha ||
      (m.texto.match(/## O que muda agora\n\n([^\n]+)/)?.[1] || '').match(/^.*?[.!?](?=\s|$)/)?.[0] || '';

    const fm = [
      '---',
      `titulo: ${yaml(travessao(m.titulo))}`,
      `slug: ${slug}`,
      `linha_fina: ${yaml(travessao(m.linhaFina))}`,
      `editoria: ${m.editoria}`,
      `tag: ${yaml(m.tag)}`,
      `data_publicacao: ${data}T${hora}:00-03:00`,
      `edicao: ${data}`,
      `autor: ${yaml(m.autor)}`,
      `status: ${status}`,
      `destaque: ${m === manchete}`,
      `ordem_destaque: ${m === manchete ? 1 : 0}`,
      'ao_vivo: false',
      'imagem:',
      '  arquivo: ""',
      `  credito: ${yaml(legCredito?.trim() || 'Foto a enviar')}`,
      `  alt: ${yaml((legAlt || '').trim())}`,
      `fontes: ${JSON.stringify(m.fontes.map(travessao))}`,
      `por_que_importa: ${yaml(travessao(porQue))}`,
      'numeros:',
      ...(m.numeros.length ? m.numeros.slice(0, 4).flatMap((n) => [`  - valor: ${yaml(n.valor)}`, `    legenda: ${yaml(n.legenda)}`]) : []),
      ...(m.citacao ? ['citacao:', `  texto: ${yaml(travessao(m.citacao.texto))}`, `  autor: ${yaml(m.citacao.autor)}`] : []),
      '---',
      '',
    ];
    if (!m.numeros.length) fm[fm.indexOf('numeros:')] = 'numeros: []';
    const conteudo = fm.join('\n') + m.texto + '\n';
    const arquivo = join(PASTA_MATERIAS, `${data}-${slug}.md`);
    linksPaginas.push({ pagina: m.pagina, titulo: `${frase(m.secao)}: ${m.titulo}`, materia: slug });

    if (SECO) {
      console.log(`\n================ ${data}-${slug}.md`);
      console.log(conteudo.length > 2500 && !args.includes('--tudo') ? conteudo.slice(0, 2500) + '\n[...]' : conteudo);
      if (m.extras.length) console.log('(textos não usados: ' + m.extras.join(' | ').slice(0, 300) + ')');
    } else {
      writeFileSync(arquivo, conteudo);
    }
  });

  // liga as páginas do PDF às matérias, se a edição ainda não tiver isso
  if (!SECO && !/^paginas:\s*\n\s+-/m.test(txtEdicao)) {
    const bloco =
      'paginas:\n' +
      [{ pagina: 1, titulo: 'Capa' }, { pagina: pagSumario.n, titulo: 'Sumário' }, ...linksPaginas]
        .map((p) => `  - pagina: ${p.pagina}\n    titulo: ${yaml(p.titulo)}${p.materia ? `\n    materia: ${p.materia}` : ''}`)
        .join('\n');
    const novo = /^paginas:.*$/m.test(txtEdicao)
      ? txtEdicao.replace(/^paginas:.*$/m, bloco)
      : txtEdicao.replace(/\n---\s*$/, `\n${bloco}\n---\n`);
    writeFileSync(caminhoEdicao, novo);
  }

  console.log(`\nEdição ${data}: ${materias.length} matérias ${SECO ? 'lidas (nada gravado)' : `criadas como ${MODO === 'rascunho' ? 'Rascunho' : 'Publicado/Rascunho'}`}.`);
  console.log(`Manchete escolhida: ${manchete?.titulo}`);
  if (avisos.length) console.log('Conferir:\n  - ' + avisos.join('\n  - '));

  // avisa no grupo do Telegram (o mesmo do radar)
  if (!SECO && process.env.TELEGRAM_TOKEN && process.env.TELEGRAM_CHAT_ID) {
    const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const [a, mes, d] = data.split('-');
    let msg = `<b>Edição de ${d}/${mes}/${a} no site</b>\n`;
    msg +=
      MODO === 'rascunho'
        ? `${materias.length} matérias criadas como <b>Rascunho</b>. Para publicar: painel → Matérias → abrir a matéria → Status: Publicado → Publicar.\n`
        : `${materias.length} matérias criadas. As que têm problema ficaram como Rascunho.\n`;
    msg += `\nManchete: ${esc(manchete?.titulo || '')}\nFotos: enviar no painel, em cada matéria (o crédito já está preenchido).\n`;
    if (avisos.length) msg += `\n<b>Conferir antes de publicar:</b>\n` + avisos.map((x) => `• ${esc(x)}`).join('\n');
    try {
      const r = await fetch(`https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/sendMessage`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ chat_id: process.env.TELEGRAM_CHAT_ID, text: msg.slice(0, 4000), parse_mode: 'HTML' }),
      });
      console.log((await r.json()).ok ? 'Aviso enviado no Telegram.' : 'Telegram recusou o aviso.');
    } catch (e) {
      console.log('Não consegui avisar no Telegram:', e.message);
    }
  }
}

main().catch((e) => {
  console.error('ERRO:', e.message);
  if (process.env.DEBUG) console.error(e.stack);
  process.exit(1);
});
