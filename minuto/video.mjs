// VÍDEO DO MINUTO: monta sozinho (sem IA) o vídeo vertical das notícias do dia, com narração da voz Faber (Piper).
// Cada notícia vira cenas feitas de peças fixas, preenchidas com o que está no texto das matérias:
//   foto        foto da notícia, selo ✅/⚠️/ℹ️, manchete curta e "pra quem" (sem foto: manchete grande)
//   antesDepois quando o texto diz "de X para Y" ou traz duas escalas (6x1 -> 5x2)
//   numero      número grande contando (R$, %, "345 lojas", "330,5 milhões de transações")
//   data        calendário com a data que importa ("16 de dezembro", "a partir de 1º de janeiro")
//   fluxo       o que é -> pra quem -> te ajuda ou pesa (quando não há número nem antes/depois)
//   dica        o que fazer (lista por tema em config.json), quando a notícia pesa no bolso ou é golpe
// Entra o máximo de notícias que couber no tempo (config video.duracaoMax). Reloginho no alto conta a duração
// do vídeo até zero. Página HTML com render(t); o Chrome fotografa 30 quadros/s e o ffmpeg junta com a fala e a trilha.
import { writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { falar, wav } from './falar.mjs';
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

const frases = (t = '') =>
  t.replace(/\s+/g, ' ').split(/(?<=[.!?])\s+(?=[A-ZÀ-Ý"“])/).map((f) => f.trim()).filter((f) => f.length > 25 && /[.!?"”»]$/.test(f) && !/^(The post|O post|Leia|Veja|Saiba)/i.test(f));
// manchete curta para a tela: corta em ";", ":", ", mas", ", diz"...
function tituloCurto(t) {
  let s = t.replace(/\s*[|–]\s*[^|–]{2,30}$/, '').split(/;|:\s|,\s(?:mas|diz|dizem|afirma|aponta|segundo|aponta|revela|mostra)\b|\s-\s/)[0].trim();
  return s.replace(/[.!?]$/, '');
}
// frase falada não pode ser longa: corta na última vírgula antes de ~30 palavras
function frasCurta(f, max = 30) {
  const w = f.split(' ');
  if (w.length <= max) return f;
  const cortada = w.slice(0, max).join(' ');
  const v = cortada.lastIndexOf(',');
  return (v > 40 ? cortada.slice(0, v) : cortada).replace(/[,;:]$/, '') + '.';
}
const NUM = String.raw`\d(?:\d|\.(?=\d))*(?:,\d+)?`;
const RE_ANTES = new RegExp(String.raw`\bde\s(R\$\s?)?(${NUM})(%|\s(?:mil|milhões|milhão|bilhões|bilhão))?\s(?:para|pra)\s(R\$\s?)?(${NUM})(%|\s(?:mil|milhões|milhão|bilhões|bilhão))?`, 'i');
const RE_ESCALA = /\b(\d)\s?[x×]\s?(\d)\b/g;
const RE_VALOR = new RegExp(String.raw`(R\$\s?)(${NUM})(\s(?:mil|milhões|milhão|bilhões|bilhão))?|(${NUM})\s?%|\b(${NUM})(\s(?:mil|milhões|milhão|bilhões|bilhão))?\s(?:de\s)?([a-zà-ú]{4,}(?:\s(?:em|de|por|no|na)\s[a-zà-ú]{2,}(?:\s[a-zà-ú]{2,})?)?)`, 'i');
const RE_DATA = new RegExp(String.raw`(a partir d[eoa]s?\s|até\s(?:o dia\s)?)?\b(\d{1,2})º?\sde\s(${MESES.join('|')})`, 'i');
const valorNum = (s) => Number(s.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.'));
const ESC_CURTA = { mil: ' mil', milhão: ' mi', milhões: ' mi', bilhão: ' bi', bilhões: ' bi' };

function pecas(g, k, cfg) {
  const titulo = g.titulo.replace(/\s*[|–-]\s*[^|–-]{2,30}$/, '');
  const curto = tituloCurto(titulo);
  const resumos = [...new Set(g.itens.map((i) => i.resumo).filter(Boolean))];
  const fs = [...new Set(resumos.flatMap(frases))].filter((f) => !f.startsWith(titulo.slice(0, 30)));
  const texto = [titulo, ...fs];
  const quem = g.publicos[0] || '';
  const abertura = (cfg.aberturas[g.lado] && cfg.aberturas[g.lado][k % cfg.aberturas[g.lado].length]) || '';
  const ab = quem ? abertura.replace('{quem}', quem) : abertura.replace(/,?\s*\{quem\}/, '').replace(/\s+:/, ':');
  const usadas = new Set();
  const frase = (re) => {
    const f = texto.find((x) => re.test(x) && !usadas.has(x));
    if (f) usadas.add(f);
    return f;
  };
  const out = [];
  out.push({ tipo: g.foto ? 'foto' : 'manchete', fala: `${ORD[k]}. ${ab}${curto}.`, titulo: curto, quem: quem ? quem[0].toUpperCase() + quem.slice(1) : 'Todo mundo', selo: g.lado, foto: g.foto, icone: g.tema.icone });
  usadas.add(titulo);

  // antes -> depois
  const escalas = [...new Set(texto.join(' ').match(RE_ESCALA) || [])].map((e) => e.replace(/\s/g, '').replace('×', 'x'));
  const escalaNaManchete = RE_ESCALA.test(titulo);
  RE_ESCALA.lastIndex = 0;
  const mA = escalaNaManchete && escalas.length >= 2 ? null : texto.map((t) => t.match(RE_ANTES)).find(Boolean);
  if (mA) {
    const f = frase(RE_ANTES);
    const lado = (pre, n, suf) => `${pre ? 'R$ ' : ''}${n}${suf ? (suf.trim() === '%' ? '%' : ESC_CURTA[suf.trim()] || '') : ''}`;
    const fonte = texto.find((t) => t.includes(mA[0])) || '';
    const unidade = mA[6] || mA[4] ? '' : (fonte.slice(fonte.indexOf(mA[0]) + mA[0].length).match(/^\s([a-zà-ú]{3,})/) || [])[1] || '';
    out.push({ tipo: 'antesDepois', fala: frasCurta(f), antes: [lado(mA[1], mA[2], mA[3]), unidade], depois: [lado(mA[4], mA[5], mA[6]), unidade] });
  } else if (escalas.length >= 2) {
    const [a, d] = /fim|acaba|troca|substitu|passa/i.test(texto.join(' ')) && escalas.includes('6x1') ? ['6x1', escalas.find((e) => e !== '6x1')] : escalas;
    const desc = (e) => `${e[0]} dias de trabalho, ${e[2]} de folga`;
    const f = frase(/\d\s?[x×]\s?\d/) || '';
    out.push({ tipo: 'antesDepois', fala: f ? frasCurta(f) : '', antes: [a, desc(a)], depois: [d, desc(d)] });
  }

  // número grande
  const fN = texto.find((t) => RE_VALOR.test(t.replace(RE_DATA, '')) && !(mA && t.match(RE_ANTES)));
  if (fN) {
    const m = fN.replace(RE_DATA, '').match(RE_VALOR);
    let n;
    if (m[1]) n = { pre: 'R$ ', v: valorNum(m[2]), dec: m[2].includes(',') ? 2 : 0, suf: m[3] ? ESC_CURTA[m[3].trim()] : '', rot: '' };
    else if (m[4]) n = { pre: '', v: valorNum(m[4]), dec: m[4].includes(',') ? 1 : 0, suf: '%', rot: '' };
    else n = { pre: '', v: valorNum(m[5]), dec: m[5].includes(',') ? 1 : 0, suf: m[6] ? ESC_CURTA[m[6].trim()] : '', rot: m[7] };
    const anoOuDia = !n.pre && !n.suf && (n.v >= 1900 && n.v <= 2100 || /^(dias?|anos?|meses|horas?|vezes|minutos?)$/i.test(n.rot || ''));
    if (n.v > 0 && !anoOuDia) {
      // rótulo: o que vem depois do número na frase
      if (!n.rot) {
        const depois = fN.slice(fN.indexOf(m[0]) + m[0].length).replace(/^[\s,]*(de |do |da |no |na |em )?/, '').split(/[,.;]/)[0];
        n.rot = depois.split(' ').slice(0, 5).join(' ');
      }
      n.rot = (n.rot || '').replace(/\([^)]*\)?/g, '').trim().replace(/(\s(?:à|a|ao|o|os|as|de|do|da|dos|das|que|e|em|no|na|para|pra|com|por|sobre))+$/i, '').trim();
      const jaDita = usadas.has(fN);
      usadas.add(fN);
      out.push({ tipo: 'numero', fala: jaDita ? '' : frasCurta(fN), valor: n.v, dec: n.dec, pre: n.pre, suf: n.suf, rotulo: n.rot || '', sub: '' });
    }
  }

  // data
  const fD = texto.find((t) => RE_DATA.test(t));
  if (fD) {
    const m = fD.match(RE_DATA);
    const mes = MESES.indexOf(m[3].toLowerCase());
    const jaFalada = usadas.has(fD);
    usadas.add(fD);
    out.push({ tipo: 'data', fala: jaFalada ? '' : frasCurta(fD), dia: String(+m[2]), mes: MESES[mes].slice(0, 3).toUpperCase(), texto: /até/i.test(m[1] || '') ? 'Prazo final' : /partir/i.test(m[1] || '') ? 'Começa a valer' : 'Anota aí', sub: '' });
  }

  // fluxo (quando não tem número nem antes/depois)
  if (!out.some((p) => p.tipo === 'numero' || p.tipo === 'antesDepois')) {
    const f = fs.find((x) => !usadas.has(x));
    if (f) usadas.add(f);
    out.push({ tipo: 'fluxo', fala: f ? frasCurta(f, 26) : '', rotulo: 'ENTENDA', passos: [`${g.tema.icone} ${curto.length > 60 ? curto.slice(0, 57).replace(/\s\S*$/, '') + '...' : curto}`, `👥 ${quem || 'todo mundo'}`, EFEITO[g.lado]], fim: g.lado });
  }

  // dica
  const dicas = cfg.dicas[g.tema.nome];
  if (dicas && (g.lado === 'prejudica' || /Golpes|Consumidor/.test(g.tema.nome))) out.push({ tipo: 'dica', fala: `Dica: ${dicas[0]}.`, rotulo: 'O QUE FAZER', itens: dicas.slice(0, 2) });
  return out;
}

// ---------------------------------------------------------------- página

const A = (f, e, html) => `<div class="a" data-f="${f}" data-e="${e}">${html}</div>`;
function cenaHTML(c, k) {
  const base = `<section class="cena" data-ini="${c.ini}" data-dur="${c.dur}">`;
  if (c.tipo === 'gancho')
    return base + `<div class="meio">${c.palavras.map((p, i) => A(i * 0.16, 'slam', `<div class="kin ${i === 3 ? 'ouro' : ''}">${p}</div>`)).join('')}${A(0.7, 'cresce', '<div class="barra"></div>')}</div></section>`;
  if (c.tipo === 'fecho')
    return base + `<div class="meio centro">${A(0, 'slam', '<div class="kin">SEGUE O</div>')}${A(0.12, 'slam', '<div class="kin ouro">THE SUMMIT</div>')}${A(0.35, 'sobe', '<div class="sub2">O que mexe no seu bolso e nos seus direitos, todo dia</div>')}${A(0.55, 'pulsa', '<div class="botao">+ SEGUIR</div>')}</div></section>`;
  if (c.tipo === 'foto' || c.tipo === 'manchete') {
    const [s, cor] = SELO[c.selo];
    const h1 = `<h1 style="font-size:${c.titulo.length > 70 ? 70 : c.titulo.length > 45 ? 84 : 100}px">${esc(c.titulo)}</h1>`;
    const fundo = c.tipo === 'foto' ? `<div class="foto" style="background-image:url(${c.foto.dataUrl})"></div><div class="grad"></div><div class="cred">Imagem: ${esc(c.foto.credito ? c.foto.credito : c.foto.veiculo)}</div>` : `<div class="icone-grande">${c.icone}</div>`;
    return base + fundo + `<div class="txt ${c.tipo === 'manchete' ? 'txt-alto' : ''}">${A(0.04, 'pop', `<div class="selo" style="background:${cor}">${s}</div>`)}${A(0.12, 'sobe', h1)}${A(0.4, 'esq', `<div class="chip">👥 ${esc(c.quem)}</div>`)}</div></section>`;
  }
  const rot = (r) => A(0, 'esq', `<div class="rotulo">${r}</div>`);
  if (c.tipo === 'antesDepois')
    return base + `<div class="meio">${rot('O QUE MUDOU')}
      ${A(0.04, 'sobe', `<div class="card cinza"><div class="mini">ANTES</div><div class="grande">${esc(c.antes[0])}</div>${c.antes[1] ? `<div class="desc">${esc(c.antes[1])}</div>` : ''}<div class="risco" data-f="0.3"></div></div>`)}
      ${A(0.35, 'pop', '<div class="seta">⬇</div>')}
      ${A(0.45, 'sobe', `<div class="card verde"><div class="mini">AGORA</div><div class="grande">${esc(c.depois[0])}</div>${c.depois[1] ? `<div class="desc">${esc(c.depois[1])}</div>` : ''}</div>`)}</div></section>`;
  if (c.tipo === 'numero')
    return base + `<div class="meio centro">${A(0, 'pop', `<div class="num" data-valor="${c.valor}" data-dec="${c.dec}" data-pre="${esc(c.pre)}" data-suf="${esc(c.suf)}">0</div>`)}${A(0.15, 'sobe', `<div class="numrot">${esc(c.rotulo)}</div>`)}</div></section>`;
  if (c.tipo === 'data')
    return base + `<div class="meio centro">${A(0, 'pop', `<div class="cal"><div class="calmes">${c.mes}</div><div class="caldia">${c.dia}</div></div>`)}${A(0.25, 'sobe', `<div class="numrot">${c.texto}</div>`)}</div></section>`;
  if (c.tipo === 'fluxo')
    return base + `<div class="meio">${rot(c.rotulo)}${c.passos.map((p, i) => (i ? A(0.1 + i * 0.26 - 0.08, 'pop', '<div class="seta">⬇</div>') : '') + A(0.06 + i * 0.26, 'esq', `<div class="passo ${i === c.passos.length - 1 ? 'fim-' + c.fim : ''}">${esc(p)}</div>`)).join('')}</div></section>`;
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
.passo{font-size:60px;font-weight:700;background:#3a352f;border-radius:24px;padding:30px 36px;line-height:1.15}.fim-prejudica{background:#B3321F}.fim-ajuda{background:#2F6B3A}.fim-neutro{background:#5E574F}
.item{font-size:62px;font-weight:700;background:#3a352f;border-radius:24px;padding:30px 36px;display:flex;gap:28px;align-items:center;line-height:1.15}.check{color:#191612;background:#E2A23B;border-radius:50%;min-width:84px;height:84px;display:flex;align-items:center;justify-content:center;font-size:52px}
.kin{font-family:'PT Serif';font-size:150px;line-height:1.05}.ouro{color:#E2A23B}.barra{height:16px;width:300px;background:#E2A23B;border-radius:8px;margin-top:30px}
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
    c.style.transform = 'translateX(' + ((1 - ease(lt / 0.2)) * 100) + '%)';
    const foto = c.querySelector('.foto');
    if (foto) foto.style.transform = 'scale(' + (1.02 + 0.08 * (lt / dur)) + ')';
    c.querySelectorAll('.a').forEach((el) => {
      const p = (lt - (+el.dataset.f) * dur - 0.08) / 0.3;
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
      if (num) { const v = +num.dataset.valor * ease((lt - (+el.dataset.f) * dur) / 0.9); num.textContent = num.dataset.pre + v.toLocaleString('pt-BR', { minimumFractionDigits: +num.dataset.dec, maximumFractionDigits: +num.dataset.dec }) + num.dataset.suf; }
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

// lista: notícias escolhidas pelo minuto.mjs (com foto opcional { b, ext, credito, veiculo })
export async function gerarVideo(lista, cfg, { pasta, piper, voz, ffmpeg, chrome, trilha, data }) {
  const V = cfg.video;
  mkdirSync(pasta, { recursive: true });
  const ops = { piper, voz, velocidade: V.velocidade, pronuncia: cfg.pronuncia };
  const GAP = 0.1;
  const comFala = (c) => {
    if (c.fala) {
      const a = falar(c.fala, ops);
      Object.assign(c, { pcm: a.pcm, taxa: a.taxa, dur: a.dur + GAP });
    } else c.dur = 1.6; // quadrinho sem fala (a frase já foi dita na cena anterior)
    c.dur = Math.max(c.dur, c.tipo === 'foto' || c.tipo === 'manchete' ? 2.2 : 1.8);
    return c;
  };
  for (const g of lista) if (g.foto) g.foto.dataUrl = `data:image/${g.foto.ext === 'jpg' ? 'jpeg' : g.foto.ext};base64,${g.foto.b.toString('base64')}`;
  const porNoticia = lista.slice(0, V.maxNoticias).map((g, k) => pecas(g, k, cfg).map(comFala));
  const fecho = comFala({ tipo: 'fecho', fala: cfg.fecho[0] });
  // escolhe o que cabe: cada notícia entra com a foto e o 1º quadrinho; depois completa com os outros
  const gancho0 = (n) => ({ tipo: 'gancho', fala: `${NUM_TXT[n]} ${n === 1 ? 'coisa que mexe' : 'coisas que mexem'} com a sua vida hoje. Sem enrolação.`, palavras: [`${n} ${n === 1 ? 'COISA' : 'COISAS'}`, n === 1 ? 'QUE MEXE' : 'QUE MEXEM', 'COM A SUA', 'VIDA HOJE'] });
  let gancho = comFala(gancho0(Math.min(porNoticia.length, V.maxNoticias)));
  const soma = (l) => l.reduce((s, c) => s + c.dur, 0);
  let usados = [];
  let total = gancho.dur + fecho.dur;
  for (const cs of porNoticia) {
    const nucleo = cs.slice(0, 2);
    if (total + soma(nucleo) > V.duracaoMax) continue;
    usados.push(nucleo);
    total += soma(nucleo);
  }
  for (let rodada = 2; rodada < 6; rodada++)
    usados.forEach((u) => {
      const cs = porNoticia.find((x) => x[0] === u[0]);
      const extra = cs[rodada];
      if (extra && total + extra.dur <= V.duracaoMax) {
        u.push(extra);
        total += extra.dur;
      }
    });
  if (usados.length !== Math.min(porNoticia.length, V.maxNoticias)) {
    gancho = comFala(gancho0(usados.length));
    total = gancho.dur + fecho.dur + usados.reduce((s, u) => s + soma(u), 0);
  }
  const cenas = [gancho, ...usados.flat(), fecho];
  let t = 0;
  for (const c of cenas) {
    c.ini = t;
    t += c.dur;
  }
  const TOTAL = t + 0.4;
  // narração: falas em sequência, silêncio nos quadrinhos sem fala
  const taxa = cenas.find((c) => c.taxa).taxa;
  const pcm = Buffer.concat(cenas.map((c) => {
    const fala = c.pcm || Buffer.alloc(0);
    const resto = Math.max(0, Math.round((c.dur - fala.length / 2 / taxa) * taxa)) * 2;
    return Buffer.concat([fala, Buffer.alloc(resto)]);
  }));
  writeFileSync(join(pasta, 'narracao.wav'), wav(pcm, taxa));
  writeFileSync(join(pasta, 'video.html'), pagina(cenas, TOTAL, data));
  writeFileSync(join(pasta, 'roteiro-falado.txt'), cenas.filter((c) => c.fala).map((c) => c.fala).join('\n'));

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
    ...(temTrilha ? ['-stream_loop', '-1', '-i', trilha, '-filter_complex', `[1:a]volume=1.6,apad[voz];[2:a]volume=${V.volumeMusica ?? 0.16},afade=t=out:st=${(TOTAL - 1.2).toFixed(2)}:d=1.2[mus];[voz][mus]amix=inputs=2:duration=first:normalize=0[a]`, '-map', '0:v', '-map', '[a]'] : ['-map', '0:v', '-map', '1:a']),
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
  return { mp4, dur: TOTAL, noticias: usados.length };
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
  const piper = process.env.PIPER || (ok('piper', '--help') ? 'piper' : null);
  const voz = process.env.PIPER_VOZ;
  const faltam = [!chrome && 'Chrome', !ffmpeg && 'ffmpeg', !piper && 'Piper', !(voz && existsSync(voz)) && 'voz do Piper (PIPER_VOZ)'].filter(Boolean);
  return { chrome, ffmpeg, piper, voz, faltam };
}
