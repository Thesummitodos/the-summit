// VÍDEO DO MINUTO: monta sozinho (sem IA) o vídeo vertical das notícias do dia, com narração da voz Faber (Piper).
// Cada notícia vira cenas feitas de peças fixas, preenchidas com o que está no texto das matérias:
//   foto        foto da notícia, selo ✅/⚠️/ℹ️, manchete curta e "pra quem" (sem foto: manchete grande)
//   antesDepois quando o texto diz "de X para Y" ou traz duas escalas (6x1 -> 5x2)
//   numero      número grande contando (R$, %, "345 lojas", "330,5 milhões de transações")
//   data        calendário com a data que importa ("16 de dezembro", "a partir de 1º de janeiro")
//   fluxo       MAPA "ENTENDA" em toda notícia, enquanto a voz explica: assunto -> dado -> pra quem -> te ajuda ou pesa
//   dica        o que fazer (lista por tema em config.json), quando a notícia pesa no bolso ou é golpe
// SINCRONIA: cada quadrinho entra na palavra em que é falado (o número aparece quando o narrador diz o número).
// O tempo de cada palavra é estimado pelos fonemas (minuto/voz.py).
// Entra o máximo de notícias que couber no tempo (config video.duracaoMax). Reloginho no alto conta a duração
// do vídeo até zero. Página HTML com render(t); o Chrome fotografa 30 quadros/s e o ffmpeg junta com a fala e a trilha.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { prepararFala, wav } from './falar.mjs';
import { readFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const AQUI = dirname(fileURLToPath(import.meta.url));
import { createRequire } from 'node:module';
const requerer = createRequire(import.meta.url);

const FPS = 30;
const ORD = ['Primeira', 'Segunda', 'Terceira', 'Quarta', 'Quinta', 'Sexta'];
const NUM_TXT = ['Zero', 'Uma', 'Duas', 'Três', 'Quatro', 'Cinco', 'Seis'];
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SELO = { ajuda: ['✅ TE AJUDA', '#2F6B3A'], prejudica: ['⚠️ PESA NO BOLSO', '#B3321F'], neutro: ['ℹ️ FICA LIGADO', '#5E574F'] };
const EFEITO = { ajuda: '✅ Te ajuda', prejudica: '⚠️ Pesa no bolso', neutro: 'ℹ️ Fica de olho' };
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// ---------------------------------------------------------------- ler o texto da notícia

// resumo sem ponto no fim: se é longo e acaba numa palavra, veio cortado pelo site ("...ministro da Fazenda, Dari"):
// sai o pedaço depois da última vírgula; se é curto ou acaba em ")" ou número, só ganha o ponto
function fecharResumo(t) {
  if (/[.!?…"”»]$/.test(t)) return t;
  if (t.length >= 180 && /[\p{L}]$/u.test(t)) {
    const v = Math.max(t.lastIndexOf(','), t.lastIndexOf(';'));
    const ini = Math.max(t.lastIndexOf('. '), 0);
    return v > ini + 30 ? t.slice(0, v) + '.' : t.slice(0, ini + 1);
  }
  return t + '.';
}
// frase que depende do que veio antes ("A principal delas...", "Ele disse...") ou cortada ("[…]") não serve sozinha
const RE_SOLTA = /^(?:a principal|o principal|ele|ela|eles|elas|isso|isto|esse|essa|este|esta|esses|essas|segundo ele|segundo ela|de acordo com ele|de acordo com ela|além disso|também)\b/i;
const frases = (t = '') =>
  fecharResumo(t.replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ').trim()).split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"“])/).map((f) => f.trim()).filter((f) => !RE_SOLTA.test(f) && !/\[(?:…|\.\.\.)\]/.test(f)).filter((f) => f.length > 25 && /[.!?"”»]$/.test(f) && !/^(The post|O post|Leia|Veja|Saiba)/i.test(f));
// manchete curta para a tela: corta em ";", ":", ", mas", ", diz"...
export function tituloCurto(t) {
  // "Oferta: ...", "Vídeo: ...": rótulo curto antes dos dois-pontos sai (senão a manchete vira só "Oferta")
  t = t.replace(/^[^:]{1,20}:\s(?=\S+\s\S+\s\S+)/, (m) => (m.trim().split(/\s+/).length <= 2 ? '' : m));
  // manchete em pergunta depois dos dois-pontos ("X: quem vai pagar mais?"): vai inteira, cortar deixaria pela metade
  if (/:\s[^:]+\?$/.test(t)) return t.replace(/\s*[|–]\s*[^|–]{2,30}$/, '');
  let s = t.replace(/\s*[|–]\s*[^|–]{2,30}$/, '').split(/;|:\s|,\s(?:mas|diz|dizem|afirma|aponta|segundo|aponta|revela|mostra)\b|\s-\s/)[0].trim();
  return s.replace(/[.!?]$/, '');
}
// frase falada não pode ser longa: corta na última vírgula antes de ~30 palavras
// tira o que soa como jornal: parênteses (siglas, códigos, "(7)") e "nesta segunda-feira, 7,"
const DIA = String.raw`(?:segunda|terça|quarta|quinta|sexta)(?:-feira)?|sábado|domingo`;
function limparFrase(f) {
  return f
    // "Imposto sobre Operações Financeiras (IOF)" -> "IOF"
    .replace(/(?:[A-ZÀ-Ý][\wÀ-ú]+\s(?:(?:de|do|da|dos|das|sobre|e|para)\s)?)+[A-ZÀ-Ý][\wÀ-ú]+\s\(([A-Z]{2,6})\)/g, '$1')
    .replace(/\s*\([^)]*\)/g, '')
    .replace(new RegExp(String.raw`,?\s(?:nesta|neste|na última|no último|na próxima|no próximo)\s(?:${DIA})(?:,?\s\d{1,2}(?=[,\s]))?,?`, 'gi'), '')
    .replace(/\s+([,.;:!?])/g, '$1')
    .replace(/\s{2,}/g, ' ')
    .trim();
}
// frase falada curta: até ~24 palavras, cortando numa vírgula; se não dá para cortar sem quebrar a ideia, fica de fora ('')
function frasCurta(f, max = 24) {
  f = limparFrase(f);
  const w = f.split(' ');
  if (w.length <= max) return f;
  const cortada = w.slice(0, max + 4).join(' ');
  const v = Math.max(cortada.lastIndexOf(','), cortada.lastIndexOf(';'));
  return v > 40 ? cortada.slice(0, v).replace(/[,;:]$/, '') + '.' : '';
}
const NUM = String.raw`\d(?:\d|\.(?=\d))*(?:,\d+)?`;
const RE_ANTES = new RegExp(String.raw`\bde\s(R\$\s?)?(${NUM})(%|\s(?:mil|milhões|milhão|bilhões|bilhão))?\s(?:para|pra)\s(R\$\s?)?(${NUM})(%|\s(?:mil|milhões|milhão|bilhões|bilhão))?`, 'i');
const RE_ESCALA = /\b(\d)\s?[x×]\s?(\d)\b/g;
const RE_VALOR = new RegExp(String.raw`(R\$\s?)(${NUM})(\s(?:mil|milhões|milhão|bilhões|bilhão))?|(${NUM})\s?%|\b(${NUM})(\s(?:mil|milhões|milhão|bilhões|bilhão))?\s(?:de\s)?([a-zà-ú]{4,}(?:\s(?:em|de|por|no|na)\s[a-zà-ú]{2,}(?:\s[a-zà-ú]{2,})?)?)`, 'i');
const RE_DATA = new RegExp(String.raw`(a partir d[eoa]s?\s|até\s(?:o dia\s)?)?\b(\d{1,2})º?\sde\s(${MESES.join('|')})`, 'i');
const valorNum = (s) => Number(s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const ESC_CURTA = { mil: ' mil', milhão: ' mi', milhões: ' mi', bilhão: ' bi', bilhões: ' bi' };

// acha números que valem quadrinho (pula datas, anos, "3 dias")
const RE_VALOR_G = new RegExp(RE_VALOR.source, 'gi');
function acharNumero(t) {
  for (const m of t.matchAll(RE_VALOR_G)) {
    const depois = t.slice(m.index);
    if (new RegExp(String.raw`^\d{1,2}º?\sde\s(${MESES.join('|')})`, 'i').test(depois)) continue;
    let n;
    if (m[1]) n = { pre: 'R$ ', v: valorNum(m[2]), dec: m[2].includes(',') ? 2 : 0, suf: m[3] ? ESC_CURTA[m[3].trim()] : '', rot: '' };
    else if (m[4]) n = { pre: '', v: valorNum(m[4]), dec: m[4].includes(',') ? 1 : 0, suf: '%', rot: '' };
    else n = { pre: '', v: valorNum(m[5]), dec: m[5].includes(',') ? 1 : 0, suf: m[6] ? ESC_CURTA[m[6].trim()] : '', rot: m[7] };
    if (!(n.v > 0)) continue;
    if (!n.pre && !n.suf && ((n.v >= 1900 && n.v <= 2100) || /^(dias?|anos?|meses|horas?|vezes|minutos?|semanas?)\b/i.test(n.rot || ''))) continue;
    if (!n.rot) {
      const resto = t.slice(m.index + m[0].length).replace(/^[\s,]*(de |do |da |no |na |em )?/, '').split(/[,.;]/)[0];
      n.rot = resto.split(' ').slice(0, 5).join(' ');
    }
    n.rot = (n.rot || '').replace(/\([^)]*\)?/g, '').trim().replace(/(\s(?:à|a|ao|o|os|as|de|do|da|dos|das|que|e|em|no|na|para|pra|com|por|sobre))+$/i, '').trim();
    return { n, pos: m.index };
  }
  return null;
}

// As peças de uma notícia. Cada FALA (frase narrada) leva os quadrinhos dela, presos na palavra em que entram:
// { texto, visuais: [{ v: {tipo...}, pos }] }  (pos = posição no texto da fala onde o quadrinho aparece)
function frasesDe(g) {
  const titulo = g.titulo.replace(/\s*[|–-]\s*[^|–-]{2,30}$/, '');
  const resumos = [...new Set(g.itens.map((i) => i.resumo).filter(Boolean))];
  return [...new Set(resumos.flatMap(frases))].filter((f) => !f.startsWith(titulo.slice(0, 30)));
}
// a notícia tem uma frase de explicação que dá para falar? (sem ela, não entra: o padrão é manchete + explicação)
export const temExplicacao = (g) => frasesDe(g).some((f) => frasCurta(f));

function pecas(g, k, cfg) {
  const titulo = g.titulo.replace(/\s*[|–-]\s*[^|–-]{2,30}$/, '');
  const curto = tituloCurto(titulo).replace(/\s*\([^)]*\)/g, ''); // sem "(BBDC4)": a voz leria
  const fs = frasesDe(g);
  const quem = g.publicoNoTitulo ? g.publicos[0] : ''; // só quando o título fala do público (evita errar quem é afetado)
  const tem = { numero: false, data: false, antesDepois: false };

  // quadrinhos que cabem numa frase (na ordem em que aparecem nela)
  function visuaisDe(texto, base) {
    const vs = [];
    const escalas = [...texto.matchAll(RE_ESCALA)];
    const mA = texto.match(RE_ANTES);
    if (!tem.antesDepois && mA) {
      const lado = (pre, n, suf) => `${pre ? 'R$ ' : ''}${n}${suf ? (suf.trim() === '%' ? '%' : ESC_CURTA[suf.trim()] || '') : ''}`;
      const unidade = mA[6] || mA[4] ? '' : (texto.slice(mA.index + mA[0].length).match(/^\s([a-zà-ú]{3,})/) || [])[1] || '';
      const pPara = mA.index + mA[0].search(/\s(para|pra)\s/i);
      vs.push({ v: { tipo: 'antesDepois', antes: [lado(mA[1], mA[2], mA[3]), unidade], depois: [lado(mA[4], mA[5], mA[6]), unidade] }, pos: base + mA.index, posDepois: base + pPara });
      tem.antesDepois = true;
    } else if (!tem.antesDepois && escalas.length) {
      // escala na frase: "6x1" (e a nova, se aparecer no texto da notícia)
      const todas = [...new Set([titulo, ...fs].join(' ').match(RE_ESCALA) || [])].map((e) => e.replace(/\s/g, '').replace('×', 'x'));
      if (todas.length >= 2) {
        const a = todas.includes('6x1') ? '6x1' : todas[0];
        const d = todas.find((e) => e !== a);
        const desc = (e) => `${e[0]} dias de trabalho, ${e[2]} de folga`;
        vs.push({ v: { tipo: 'antesDepois', antes: [a, desc(a)], depois: [d, desc(d)] }, pos: base + escalas[0].index });
        tem.antesDepois = true;
      }
    }
    const num = acharNumero(texto);
    if (!tem.numero && num && !(mA && num.pos >= mA.index && num.pos <= mA.index + mA[0].length)) {
      vs.push({ v: { tipo: 'numero', valor: num.n.v, dec: num.n.dec, pre: num.n.pre, suf: num.n.suf, rotulo: num.n.rot }, pos: base + num.pos });
      tem.numero = true;
    }
    const mD = texto.match(RE_DATA);
    if (!tem.data && mD) {
      const mes = MESES.indexOf(mD[3].toLowerCase());
      vs.push({ v: { tipo: 'data', dia: String(+mD[2]), mes: MESES[mes].slice(0, 3).toUpperCase(), texto: /até/i.test(mD[1] || '') ? 'Prazo final' : /partir/i.test(mD[1] || '') ? 'Começa a valer' : 'Anota aí' }, pos: base + mD.index });
      tem.data = true;
    }
    return vs.sort((a, b) => a.pos - b.pos);
  }

  // Molde fixo, sem enfeite falado: 1) "Primeira." + manchete  2) o fato (frase da matéria com número, data ou mudança)
  // 3) "Afeta <público>." (só quando a matéria diz quem). O selo te ajuda/pesa fica na tela.
  const falas = [];
  falas.push({
    texto: `${ORD[k]}. ${curto}.`,
    visuais: [{ v: { tipo: g.foto ? 'foto' : 'manchete', titulo: curto, quem: quem ? quem[0].toUpperCase() + quem.slice(1) : '', selo: g.lado, foto: g.foto, icone: g.tema.icone }, pos: 0 }, ...visuaisDe(curto, `${ORD[k]}. `.length)],
  });
  // frases da matéria que trazem quadrinho (número, data, antes/depois), na ordem do texto
  const fatos = [];
  for (const f of fs) {
    const t = frasCurta(f);
    if (!t) continue;
    const vs = visuaisDe(t, 0);
    if (vs.length) fatos.push({ texto: t, visuais: vs });
  }
  // PADRÃO: a explicação é falada enquanto aparece o MAPA "ENTENDA" (quadros com setas):
  // assunto -> o dado da frase (número, data, antes/depois) -> pra quem -> te ajuda ou pesa
  const explica = fatos.shift() || { texto: fs.map((x) => frasCurta(x)).find(Boolean), visuais: [] };
  if (!explica.texto) return falas; // (não acontece: notícia sem explicação nem entra)
  // o assunto em até 6 palavras, sem cortar no meio ("Cobrança de IOF sobre títulos isentos")
  const SOLTA = /(\s(?:à|a|ao|o|os|as|de|do|da|dos|das|que|e|em|no|na|para|pra|com|por|sobre|pode|vai|deve|diz))+$/i;
  const assunto = curto.replace(/\([^)]*\)/g, '').replace(/\s+/g, ' ').split(/[,:;]/)[0].split(' ').slice(0, 6).join(' ').replace(SOLTA, '').trim();
  // o dado como está escrito na frase ("5% do IR"), até a vírgula, em até 5 palavras
  const trecho = (t, pos) => t.slice(pos).split(/[,;.](?!\d)/)[0].split(' ').slice(0, 5).join(' ').replace(SOLTA, '').trim();
  const dados = [];
  for (const x of explica.visuais) {
    const v = x.v;
    if (v.tipo === 'numero') dados.push(['QUANTO', `📊 ${trecho(explica.texto, x.pos)}`]);
    else if (v.tipo === 'data') dados.push(['QUANDO', `📅 ${v.texto}: ${v.dia} ${v.mes}`]);
    else if (v.tipo === 'antesDepois') dados.push(['O QUE MUDA', `🔁 ${v.antes[0]} ➜ ${v.depois[0]}`]);
  }
  if (!dados.length) {
    const n = acharNumero(curto); // a frase não tem número: usa o da manchete
    if (n) dados.push(['QUANTO', `📊 ${trecho(curto, n.pos)}`]);
  }
  const mapa = { v: { tipo: 'fluxo', rotulo: 'ENTENDA', passos: [['O QUE', `${g.tema.icone} ${assunto}`], ...dados.slice(0, 2), ...(quem ? [['PRA QUEM', `👥 ${quem}`]] : []), ['NO SEU BOLSO', EFEITO[g.lado]]], fim: g.lado }, pos: 0 };
  falas.push({ texto: explica.texto, visuais: [mapa] });
  if (quem) falas.push({ texto: `Afeta ${quem}.`, visuais: [] });
  falas.push(...fatos); // o resto (com número/data grandes) só entra se sobrar tempo
  return falas;
}

// sirene "ué-ué" feita por código (sem direito autoral): o tom sobe e desce a cada 0,55 s, com harmônicos
// para soar como alarme, e some no fim da abertura
function sirene(dur, taxa) {
  const n = Math.round(dur * taxa);
  const b = Buffer.alloc(n * 2);
  let fase = 0;
  for (let i = 0; i < n; i++) {
    const t = i / taxa;
    const ciclo = (t % 0.55) / 0.55;
    const f = 650 + 650 * (ciclo < 0.5 ? ciclo * 2 : 2 - ciclo * 2); // 650 Hz -> 1300 Hz -> 650 Hz
    fase += (2 * Math.PI * f) / taxa;
    const onda = Math.sin(fase) + 0.35 * Math.sin(2 * fase) + 0.18 * Math.sin(3 * fase);
    const env = Math.min(1, t / 0.05) * Math.min(1, (dur - t) / 0.4);
    b.writeInt16LE(Math.round(onda * env * 0.5 * 32767 / 1.53), i * 2);
  }
  return b;
}

// ---------------------------------------------------------------- página

const A = (f, e, html) => `<div class="a" data-f="${f}" data-e="${e}">${html}</div>`;
function cenaHTML(c, k) {
  const base = `<section class="cena" data-ini="${c.ini}" data-dur="${c.dur}">`;
  if (c.tipo === 'gancho')
    return base + `<div class="meio">${c.palavras.map((p, i) => A(i * 0.16, 'slam', `<div class="kin ${i === 3 ? 'ouro' : ''}">${p}</div>`)).join('')}${A(0.7, 'cresce', '<div class="barra"></div>')}</div></section>`;
  if (c.tipo === 'alarme')
    return base.replace('class="cena"', 'class="cena vermelha"') + `<div class="luz"></div><div class="meio centro">${A(0, 'pop', '<div class="dedo">🫵</div>')}${A(0.12, 'sobe', '<div class="faixa">NOTÍCIAS RÁPIDAS</div>')}${A(0.3, 'slam', '<div class="kin">QUE AFETAM</div>')}${A(0.42, 'slam', '<div class="kin ouro">VOCÊ</div>')}${A(0.62, 'pop', '<div class="kin">EM 1 MINUTO</div>')}</div></section>`;
  if (c.tipo === 'conta')
    return base.replace('class="cena"', 'class="cena vermelha" data-fixo="1"') + `<div class="luz"></div><div class="meio centro">${A(0, 'slam', `<div class="contagem">${c.n}</div>`)}</div></section>`;
  if (c.tipo === 'fecho')
    return base + `<div class="meio centro">${A(0, 'slam', '<div class="kin">SEGUE O</div>')}${A(0.12, 'slam', '<div class="kin ouro">THE SUMMIT</div>')}${A(0.35, 'sobe', '<div class="sub2">O que mexe no seu bolso e nos seus direitos, todo dia</div>')}${A(0.55, 'pulsa', '<div class="botao">+ SEGUIR</div>')}</div></section>`;
  if (c.tipo === 'foto' || c.tipo === 'manchete') {
    const [s, cor] = SELO[c.selo];
    const h1 = `<h1 style="font-size:${c.titulo.length > 70 ? 70 : c.titulo.length > 45 ? 84 : 100}px">${esc(c.titulo)}</h1>`;
    const fundo = c.tipo === 'foto' ? `<div class="foto" style="background-image:url(${c.foto.dataUrl})"></div><div class="grad"></div><div class="cred">Imagem: ${esc(c.foto.credito ? c.foto.credito : c.foto.veiculo)}</div>` : `<div class="icone-grande">${c.icone}</div>`;
    return base + fundo + `<div class="txt ${c.tipo === 'manchete' ? 'txt-alto' : ''}">${A(0.04, 'pop', `<div class="selo" style="background:${cor}">${s}</div>`)}${A(0.12, 'sobe', h1)}${c.quem ? A(0.4, 'esq', `<div class="chip">👥 ${esc(c.quem)}</div>`) : ''}</div></section>`;
  }
  const rot = (r) => A(0, 'esq', `<div class="rotulo">${r}</div>`);
  if (c.tipo === 'antesDepois')
    return base + `<div class="meio">${rot('O QUE MUDOU')}
      ${A(0.04, 'sobe', `<div class="card cinza"><div class="mini">ANTES</div><div class="grande">${esc(c.antes[0])}</div>${c.antes[1] ? `<div class="desc">${esc(c.antes[1])}</div>` : ''}<div class="risco" data-f="${c.depoisAt != null ? Math.max(0.05, (c.depoisAt - 0.35) / c.dur).toFixed(3) : 0.3}"></div></div>`)}
      ${c.depoisAt != null ? `<div class="a" data-at="${(c.depoisAt - 0.15).toFixed(2)}" data-e="pop"><div class="seta">⬇</div></div>` : A(0.35, 'pop', '<div class="seta">⬇</div>')}
      ${c.depoisAt != null ? `<div class="a" data-at="${c.depoisAt.toFixed(2)}" data-e="sobe">` + `<div class="card verde"><div class="mini">AGORA</div><div class="grande">${esc(c.depois[0])}</div>${c.depois[1] ? `<div class="desc">${esc(c.depois[1])}</div>` : ''}</div></div>` : ''}
      ${c.depoisAt != null ? '' : A(0.45, 'sobe', `<div class="card verde"><div class="mini">AGORA</div><div class="grande">${esc(c.depois[0])}</div>${c.depois[1] ? `<div class="desc">${esc(c.depois[1])}</div>` : ''}</div>`)}</div></section>`;
  if (c.tipo === 'numero')
    return base + `<div class="meio centro">${A(0, 'pop', `<div class="num" data-valor="${c.valor}" data-dec="${c.dec}" data-pre="${esc(c.pre)}" data-suf="${esc(c.suf)}">0</div>`)}${A(0.15, 'sobe', `<div class="numrot">${esc(c.rotulo)}</div>`)}</div></section>`;
  if (c.tipo === 'data')
    return base + `<div class="meio centro">${A(0, 'pop', `<div class="cal"><div class="calmes">${c.mes}</div><div class="caldia">${c.dia}</div></div>`)}${A(0.25, 'sobe', `<div class="numrot">${c.texto}</div>`)}</div></section>`;
  if (c.tipo === 'fluxo')
  {
    // mapa: os quadros entram um a um, espalhados pela fala (o último entra a 3/4 do tempo)
    const n = c.passos.length, at = (i) => +(0.05 + (i * 0.7) / Math.max(1, n - 1)).toFixed(3);
    return base + `<div class="meio">${rot(c.rotulo)}${c.passos.map(([r, p], i) => (i ? A(at(i) - 0.04, 'pop', '<div class="seta">⬇</div>') : '') + A(at(i), 'esq', `<div class="passo ${i === n - 1 ? 'fim-' + c.fim : ''}"><div class="pr">${r}</div>${esc(p)}</div>`)).join('')}</div></section>`;
  }
  if (c.tipo === 'dica')
    return base + `<div class="meio">${rot(c.rotulo)}${c.itens.map((p, i) => A(0.12 + i * 0.28, 'esq', `<div class="item"><span class="check">✔</span>${esc(p)}</div>`)).join('')}</div></section>`;
  return base + '</section>';
}

function pagina(cenas, total, data) {
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:wght@700&display=block" rel="stylesheet">
<style>
*{margin:0;box-sizing:border-box}body{width:1080px;height:1920px;background:#191612;color:#F2EEE7;font-family:'PT Sans Narrow';overflow:hidden;position:relative}
.cena{position:absolute;inset:0;overflow:hidden;background:#191612;display:none}
.topo{position:absolute;top:90px;left:60px;right:60px;z-index:50;display:flex;justify-content:space-between;align-items:center}
.marca{font-weight:700;font-size:40px;letter-spacing:3px;color:#E2A23B;text-shadow:0 2px 10px #000}
.relogio{position:relative;width:150px;height:150px}.relogio svg{position:absolute;inset:0;transform:rotate(-90deg)}
.relogio .seg{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-family:'PT Serif';font-size:60px;color:#F2EEE7;text-shadow:0 2px 8px #000}
.foto{position:absolute;inset:-40px;background-size:cover;background-position:center 30%}
.grad{position:absolute;inset:0;background:linear-gradient(180deg,rgba(25,22,18,.85) 0%,rgba(25,22,18,0) 18%,rgba(25,22,18,0) 45%,rgba(25,22,18,.96) 70%)}
.txt{position:absolute;left:60px;right:60px;top:1040px}.txt-alto{top:760px}
.icone-grande{position:absolute;top:330px;left:0;right:0;text-align:center;font-size:300px;opacity:.9}
.selo{display:inline-block;font-weight:700;font-size:46px;padding:10px 28px;border-radius:14px;margin-bottom:28px}
h1{font-family:'PT Serif';line-height:1.05;margin-bottom:30px}
.chip{display:inline-block;font-size:46px;font-weight:700;color:#191612;background:#E2A23B;padding:10px 26px;border-radius:40px}
.cred{position:absolute;right:36px;top:975px;font-size:28px;opacity:.85;text-shadow:0 2px 8px #000}
.meio{position:absolute;left:70px;right:70px;top:330px;bottom:380px;display:flex;flex-direction:column;justify-content:center;gap:26px}
.centro{align-items:center;text-align:center}
.rotulo{display:inline-block;font-weight:700;font-size:44px;letter-spacing:4px;color:#191612;background:#E2A23B;padding:8px 24px;border-radius:10px;margin-bottom:10px}
.card{position:relative;border-radius:28px;padding:34px 44px;overflow:hidden}.cinza{background:#3a352f}.verde{background:#2F6B3A}
.mini{font-size:38px;font-weight:700;letter-spacing:4px;opacity:.8}.grande{font-family:'PT Serif';font-size:150px;line-height:1.05;white-space:nowrap}.desc{font-size:50px}
.risco{position:absolute;left:30px;top:50%;height:14px;width:0;background:#B3321F;border-radius:8px;transform:rotate(-8deg)}
.seta{font-size:90px;text-align:center;color:#E2A23B;line-height:1}
.num{font-family:'PT Serif';font-size:230px;line-height:1;color:#E2A23B;white-space:nowrap}
.numrot{font-size:80px;font-weight:700;max-width:940px;line-height:1.1}.sub2{font-size:54px;color:#D6CDBF;max-width:900px}
.cal{width:460px;border-radius:36px;overflow:hidden;background:#F2EEE7;box-shadow:0 20px 60px rgba(0,0,0,.5)}.calmes{background:#B3321F;font-size:80px;font-weight:700;padding:14px;letter-spacing:6px}.caldia{color:#191612;font-family:'PT Serif';font-size:260px;line-height:1.1}
.passo{font-size:64px;font-weight:700;background:#3a352f;border-radius:24px;padding:22px 36px 28px;line-height:1.15;border-left:10px solid #E2A23B}.pr{font-size:34px;letter-spacing:3px;color:#E2A23B;margin-bottom:6px}.fim-prejudica .pr,.fim-ajuda .pr,.fim-neutro .pr{color:#F2EEE7;opacity:.85}.fim-prejudica{background:#B3321F}.fim-ajuda{background:#2F6B3A}.fim-neutro{background:#5E574F}
.item{font-size:62px;font-weight:700;background:#3a352f;border-radius:24px;padding:30px 36px;display:flex;gap:28px;align-items:center;line-height:1.15}.check{color:#191612;background:#E2A23B;border-radius:50%;min-width:84px;height:84px;display:flex;align-items:center;justify-content:center;font-size:52px}
.kin{font-family:'PT Serif';font-size:150px;line-height:1.05}.ouro{color:#E2A23B}.barra{height:16px;width:300px;background:#E2A23B;border-radius:8px;margin-top:30px}
.vermelha{background:#B3321F}.luz{position:absolute;inset:0;background:#191612}
.dedo{font-size:380px;line-height:1}.faixa{font-size:96px;font-weight:700;letter-spacing:6px;color:#191612;background:#F2EEE7;padding:12px 40px;border-radius:16px;margin:20px 0}
.contagem{font-family:'PT Serif';font-size:900px;line-height:1;color:#F2EEE7;text-shadow:0 30px 80px rgba(0,0,0,.5)}
.botao{margin-top:50px;font-size:64px;font-weight:700;color:#191612;background:#E2A23B;padding:22px 60px;border-radius:60px}
</style></head><body>
${cenas.map(cenaHTML).join('\n')}
<div class="topo"><div class="marca">MINUTO THE SUMMIT · ${data}</div>
<div class="relogio"><svg viewBox="0 0 150 150"><circle cx="75" cy="75" r="66" fill="rgba(25,22,18,.75)" stroke="rgba(242,238,231,.25)" stroke-width="10"/><circle id="arco" cx="75" cy="75" r="66" fill="none" stroke="#E2A23B" stroke-width="10" stroke-linecap="round" stroke-dasharray="414.7" stroke-dashoffset="0"/></svg><div class="seg" id="seg">${Math.ceil(total)}</div></div></div>
<script>
const TOTAL = ${total};
const cl = (x) => Math.max(0, Math.min(1, x));
const ease = (x) => 1 - Math.pow(1 - cl(x), 3);
const back = (x) => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
const cenas = [...document.querySelectorAll('.cena')];
window.render = (t) => {
  cenas.forEach((c) => {
    const ini = +c.dataset.ini, dur = +c.dataset.dur;
    const ativo = t >= ini - 0.001 && t < ini + dur;
    c.style.display = ativo ? 'block' : 'none';
    if (!ativo) return;
    const lt = t - ini;
    c.style.transform = c.dataset.fixo ? '' : 'translateX(' + ((1 - ease(lt / 0.2)) * 100) + '%)';
    const luz = c.querySelector('.luz');
    if (luz) luz.style.opacity = Math.sin(t * Math.PI * 2 / 0.55) > 0 ? 0.55 : 0; // pisca no ritmo da sirene
    const dedo = c.querySelector('.dedo');
    if (dedo) dedo.style.transform = 'scale(' + (1 + 0.12 * Math.abs(Math.sin(t * Math.PI / 0.55))).toFixed(3) + ')'; // dedo "cutucando" quem assiste
    const foto = c.querySelector('.foto');
    if (foto) foto.style.transform = 'scale(' + (1.02 + 0.08 * (lt / dur)) + ')';
    c.querySelectorAll('.a').forEach((el) => {
      const ent = el.dataset.at != null ? +el.dataset.at : (+el.dataset.f) * dur;
      const p = (lt - ent - 0.04) / 0.28;
      const e = el.dataset.e;
      let tr = '';
      if (e === 'sobe') tr = 'translateY(' + (1 - ease(p)) * 80 + 'px)';
      if (e === 'esq') tr = 'translateX(' + (1 - ease(p)) * -140 + 'px)';
      if (e === 'pop') tr = 'scale(' + (0.4 + 0.6 * back(p)) + ')';
      if (e === 'slam') tr = 'scale(' + (1.8 - 0.8 * ease(p)) + ')';
      if (e === 'cresce') { el.style.transformOrigin = 'left'; tr = 'scaleX(' + ease(p) + ')'; }
      if (e === 'pulsa') tr = 'scale(' + (p < 1 ? 0.4 + 0.6 * back(p) : 1 + 0.05 * Math.sin(lt * 8)) + ')';
      el.style.opacity = cl(p * 1.6); el.style.transform = tr;
      const num = el.querySelector('.num');
      if (num) { const v = +num.dataset.valor * ease((lt - ent) / 0.6); num.textContent = num.dataset.pre + v.toLocaleString('pt-BR', { minimumFractionDigits: +num.dataset.dec, maximumFractionDigits: +num.dataset.dec }) + num.dataset.suf; }
      const risco = el.querySelector('.risco');
      if (risco) risco.style.width = (ease((lt - (+risco.dataset.f) * dur) / 0.25) * 92) + '%';
    });
  });
  const resta = Math.max(0, TOTAL - t);
  document.getElementById('seg').textContent = Math.ceil(resta - 0.001);
  document.getElementById('arco').style.strokeDashoffset = (414.7 * (1 - resta / TOTAL)).toFixed(1);
};
</script></body></html>`;
}

// ---------------------------------------------------------------- principal

// fala todas as frases de uma vez (Python + Piper) e devolve, para cada uma, o áudio, a duração e o instante de cada marca
function narrar(falas, { python, voz, velocidade, pronuncia, pasta }) {
  const dir = join(pasta, 'falas');
  mkdirSync(dir, { recursive: true });
  const pedido = {
    voz, velocidade, pasta: dir,
    falas: falas.map((f, i) => ({ id: `f${i}`, texto: prepararFala(f.texto, pronuncia), marcas: f.marcas.map((p) => prepararFala(f.texto.slice(0, p), pronuncia)) })),
  };
  const r = spawnSync(python, [join(AQUI, 'voz.py')], { input: JSON.stringify(pedido), maxBuffer: 64e6 });
  if (r.status !== 0) throw new Error(`voz.py: ${String(r.stderr).slice(-400)}`);
  const res = JSON.parse(String(r.stdout));
  return res.map((x) => ({ ...x, pcm: readFileSync(join(dir, `${x.id}.raw`)) }));
}

// lista: notícias escolhidas pelo minuto.mjs (com foto opcional { b, ext, credito, veiculo })
export async function gerarVideo(lista, cfg, { pasta, python, voz, ffmpeg, chrome, trilha, data }) {
  const V = cfg.video;
  mkdirSync(pasta, { recursive: true });
  const GAP = 0.12; // respiro entre frases
  const ANTES = 0.12; // o quadrinho entra um pouquinho antes da palavra (o olho precisa de tempo)
  for (const g of lista) if (g.foto) g.foto.dataUrl = `data:image/${g.foto.ext === 'jpg' ? 'jpeg' : g.foto.ext};base64,${g.foto.b.toString('base64')}`;
  const noticias = lista.slice(0, V.maxNoticias).map((g, k) => pecas(g, k, cfg));
  // ABERTURA com alarme: tela vermelha piscando, dedo apontando para quem assiste e a sirene atrás
  const abertura = [{ texto: 'Presta atenção! Notícias rápidas que afetam você, em um minuto.', visuais: [{ v: { tipo: 'alarme' }, pos: 0 }], gap: 0.3 }];
  const fecho = { texto: cfg.fecho[0], visuais: [{ v: { tipo: 'fecho' }, pos: 0 }] };
  // narra tudo de uma vez (as marcas são as posições dos quadrinhos; o "AGORA" do antes/depois também)
  const todas = [...abertura, fecho, ...noticias.flat()];
  for (const f of todas) f.marcas = f.visuais.flatMap((x) => (x.posDepois != null ? [x.pos, x.posDepois] : [x.pos]));
  const audios = narrar(todas, { python, voz, velocidade: V.velocidade, pronuncia: cfg.pronuncia, pasta });
  const MIN_MAPA = V.tempoMapa ?? 5; // o mapa tem 3 a 5 quadros: precisa de mais tempo para ler
  todas.forEach((f, i) => {
    f.audio = audios[i];
    // para escolher o que cabe, conta o quadrinho com o tempo mínimo de tela
    const temQ = f.visuais.some((x) => ['numero', 'data', 'antesDepois', 'fluxo', 'dica'].includes(x.v.tipo));
    const temMapa = f.visuais.some((x) => x.v.tipo === 'fluxo');
    f.dur = Math.max(audios[i].dur + (f.gap ?? GAP), temMapa ? MIN_MAPA : temQ ? (V.tempoQuadrinho ?? 3.5) : 0);
  });
  // escolhe o que cabe: cada notícia entra com a 1ª fala (foto) e a 2ª; depois completa com as outras
  const soma = (l) => l.reduce((s, f) => s + f.dur, 0);
  let usados = [];
  let total = soma(abertura) + fecho.dur;
  for (const fs of noticias) {
    let nucleo = fs.slice(0, 3);
    if (total + soma(nucleo) > V.duracaoMax) nucleo = fs.slice(0, 2);
    if (total + soma(nucleo) > V.duracaoMax) continue;
    usados.push({ fs, sel: nucleo });
    total += soma(nucleo);
  }
  for (let r = 3; r < 8; r++)
    for (const u of usados) {
      const f = u.fs[r];
      if (f && total + f.dur <= V.duracaoMax) {
        u.sel.push(f);
        total += f.dur;
      }
    }
  // linha do tempo: cada quadrinho entra no instante da sua palavra
  const QUADRINHO = new Set(['numero', 'data', 'antesDepois', 'fluxo', 'dica']);
  const MIN_Q = V.tempoQuadrinho ?? 3.5; // quadrinho fica pelo menos isso na tela (a voz espera em silêncio, só a trilha)
  function linha(seq) {
    const cenas = [];
    let t = 0;
    seq.forEach((f, fi) => {
      f.dur = f.audio.dur + f.gap;
      let m = 0;
      for (const x of f.visuais) {
        const at = f.audio.marcas[m++];
        const depois = x.posDepois != null ? f.audio.marcas[m++] : null;
        let ini = x.pos === 0 ? t : t + Math.max(0, at - ANTES);
        const ant = cenas.at(-1);
        if (ant && ini < ant.ini + 0.7) ini = ant.ini + 0.7; // cada tela fica pelo menos 0,7 s
        cenas.push({ ...x.v, ini, fi, noInicio: x.pos === 0, depoisAbs: depois != null ? t + depois - ANTES : null });
      }
      t += f.dur;
    });
    const TOTAL = t + 0.4;
    cenas.forEach((c, i) => {
      c.dur = (cenas[i + 1] ? cenas[i + 1].ini : TOTAL) - c.ini;
      c.depoisAt = c.depoisAbs != null ? Math.max(0.3, c.depoisAbs - c.ini) : null;
    });
    return { cenas, TOTAL };
  }
  let sequencia, cenas, TOTAL;
  for (;;) {
    sequencia = [...abertura, ...usados.flatMap((u) => u.fs.filter((f) => u.sel.includes(f))), fecho];
    for (const f of sequencia) f.gap = f.gap0 ?? (f.gap0 = f.gap ?? GAP);
    ({ cenas } = linha(sequencia));
    // quadrinho curto demais: a fala antes da próxima tela ganha uma pausa
    cenas.forEach((c, i) => {
      const prox = cenas[i + 1];
      const min = c.tipo === 'fluxo' ? MIN_MAPA : MIN_Q;
      if (QUADRINHO.has(c.tipo) && prox && prox.noInicio && c.dur < min) sequencia[prox.fi - 1].gap += min - c.dur;
    });
    ({ cenas, TOTAL } = linha(sequencia));
    if (TOTAL <= V.duracaoMax + 1 || usados.length <= 1) break;
    usados.pop(); // passou do minuto com as pausas: sai a última notícia
  }

  const taxa = sequencia[0].audio.taxa;
  const pcm = Buffer.concat(sequencia.flatMap((f) => [f.audio.pcm, Buffer.alloc(Math.round(f.gap * taxa) * 2)]));
  writeFileSync(join(pasta, 'narracao.wav'), wav(pcm, taxa));
  const INTRO = soma(abertura); // a sirene toca na abertura; a trilha entra depois dela
  writeFileSync(join(pasta, 'sirene.wav'), wav(sirene(INTRO, taxa), taxa));
  writeFileSync(join(pasta, 'video.html'), pagina(cenas, TOTAL, data));
  writeFileSync(join(pasta, 'roteiro-falado.txt'), sequencia.map((f) => f.texto).join('\n'));

  // gravar os quadros
  const { default: puppeteer } = await import('puppeteer-core');
  const nav = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  const pg = await nav.newPage();
  await pg.setViewport({ width: 1080, height: 1920 });
  await pg.goto('file://' + join(pasta, 'video.html'), { waitUntil: 'load', timeout: 90000 });
  await pg.evaluate(() => document.fonts.ready);
  const mp4 = join(pasta, `minuto-${data.replace(/\D/g, '-')}.mp4`);
  const temTrilha = trilha && existsSync(trilha);
  const ff = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', join(pasta, 'narracao.wav'),
    '-i', join(pasta, 'sirene.wav'),
    ...(temTrilha ? ['-stream_loop', '-1', '-i', trilha] : []),
    '-filter_complex', `[1:a]volume=1.6,apad[voz];[2:a]volume=${V.volumeSirene ?? 0.35}[sir]` + (temTrilha ? `;[3:a]volume=${V.volumeMusica ?? 0.16},adelay=${Math.round(INTRO * 1000)}:all=1,afade=t=in:st=${INTRO.toFixed(2)}:d=0.6,afade=t=out:st=${(TOTAL - 1.2).toFixed(2)}:d=1.2[mus];[voz][sir][mus]amix=inputs=3` : ';[voz][sir]amix=inputs=2') + ':duration=first:normalize=0[a]',
    '-map', '0:v', '-map', '[a]',
    '-t', TOTAL.toFixed(2), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '21', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', mp4], { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, falha) => ff.on('close', (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${c}`)))));
  fim.catch(() => {}); // (o erro é tratado no await abaixo)
  ff.stdin.on('error', () => {});
  const quadros = Math.ceil(TOTAL * FPS);
  for (let i = 0; i < quadros; i++) {
    await pg.evaluate((x) => window.render(x), i / FPS);
    const img = await pg.screenshot({ type: 'jpeg', quality: 88 });
    if (ff.exitCode !== null) break;
    if (!ff.stdin.write(img)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  try {
    await fim;
  } finally {
    await nav.close();
  }
  console.log(`Vídeo: ${mp4} (${TOTAL.toFixed(1)} s, ${usados.length} notícias, cenas: ${cenas.map((c) => c.tipo).join(' ')})`);
  return { mp4, dur: TOTAL, noticias: usados.length, usadas: usados.map((u) => noticias.indexOf(u.fs)), falado: sequencia.map((f) => f.texto) };
}

// onde estão as ferramentas (GitHub ou PC). Sem alguma delas, o vídeo fica de fora
export function ferramentas() {
  const ok = (cmd, arg = '--version') => spawnSync(cmd, [arg]).status === 0;
  const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser'].find(existsSync);
  let ffmpeg = process.env.FFMPEG || (ok('ffmpeg', '-version') ? 'ffmpeg' : null);
  if (!ffmpeg) {
    try {
      ffmpeg = requerer('ffmpeg-static'); // pacote do minuto/ (npm i --prefix minuto)
    } catch {}
  }
  const python = process.env.PIPER_PYTHON || ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import piper_tts']).status === 0 || spawnSync(p, ['-c', 'import piper']).status === 0) || null;
  const voz = process.env.PIPER_VOZ;
  const faltam = [!chrome && 'Chrome', !ffmpeg && 'ffmpeg', !python && 'Piper (pip install piper-tts)', !(voz && existsSync(voz)) && 'voz do Piper (PIPER_VOZ)'].filter(Boolean);
  return { chrome, ffmpeg, python, voz, faltam };
}
