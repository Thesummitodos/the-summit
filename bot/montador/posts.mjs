// POSTS DO INSTAGRAM NO VISUAL DO EDITAL (modelo B), pedido do Henrique em 13/12/2026.
//
// Todo dia, a partir da edição montada:
//   1. CARROSSEL DO EDITAL (até 10 slides, 1080 x 1350): capa com a abertura, "Na edição de hoje" e 2 slides por
//      notícia (foto e título; resumo e números). Letra grande para ler no celular.
//   2. STORIES (1080 x 1920): a capa e a abertura de cada notícia do carrossel.
//   4. POST DA COLUNA (pedido do Henrique, 13/12): a coluna de economia (secao Coluna) não entra no carrossel; ganha
//      um post próprio de 5 slides: capa só com a manchete (retrato pequeno, nome, edição e data, para não encher o
//      feed de rostos), o que aconteceu, o que pesa no bolso, "Minha leitura" + "Para acompanhar" e o "Siga".
//   3. UM POST POR NOTÍCIA (mini carrossel de 3 slides): gancho (número + frase), o que aconteceu e o que muda
//      pra você, com o pedido de salvar e mandar para alguém (o que mais faz o Instagram distribuir o post).
// Mesmo desenho do edital: fundo creme, preto e vermelho, PT Serif nos títulos e no texto, PT Sans Narrow
// nas etiquetas, títulos centralizados, "■" no começo dos parágrafos, faixa de números com barra preta.
//
// Uso: node posts.mjs <edicao.txt> <edicao.json do montador> [pasta de saída]
// Saída: carrossel-NN.jpg, story-N.jpg, noticia-K-N.jpg, coluna-K-N.jpg e legendas.json (as legendas de cada post).

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

const AQUI = dirname(fileURLToPath(import.meta.url));
const CHROME = ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser', 'C:/Program Files/Google/Chrome/Application/chrome.exe', '/usr/bin/brave-browser'].find(existsSync);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
const NOTICIAS_CARROSSEL = 4;
export const PERGUNTA_CARROSSEL = 'Qual dessas mais te incomoda? Comenta o número.';

// ------------------------------------------------------------ leitura da edição (mesmo formato do montador)
export function lerEdicao(txt) {
  const blocos = txt.replace(/\r/g, '').split(/^=== (EDIÇÃO|MATÉRIA|AGENDA) ===\s*$/m).slice(1);
  const out = { edicao: {}, materias: [], agenda: '' };
  for (let i = 0; i < blocos.length; i += 2) {
    const [cab, ...resto] = blocos[i + 1].split(/^---\s*$/m);
    const campos = {};
    let lista = null;
    for (const l of cab.split('\n')) {
      const item = l.match(/^\s*-\s+(.*)$/);
      if (item && lista) { campos[lista].push(item[1].trim()); continue; }
      const m = l.match(/^([a-z_]+):\s*(.*)$/);
      if (!m) continue;
      if (m[2] === '') { lista = m[1]; campos[lista] = []; } else { lista = null; campos[m[1]] = m[2].trim(); }
    }
    if (blocos[i] === 'EDIÇÃO') out.edicao = campos;
    else if (blocos[i] === 'MATÉRIA') out.materias.push({ ...campos, corpo: resto.join('---').trim() });
    else out.agenda = resto.join('---').trim() || cab.trim();
  }
  return out;
}

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const semMd = (s = '') => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1').replace(/\[([^\]]+)\]\([^)]+\)/g, '$1');
const inline = (s = '') => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(R\$|US\$|Nº) /g, '$1&nbsp;');
const par = (s, i) => String(s || '').split('|').map((x) => x.trim())[i] || '';
const FRASE = /\S.*?[.!?]+[”"]?(?=\s+[“"\p{Lu}]|\s*$)/gsu;
const frasesDe = (s) => semMd(s).replace(/\s+/g, ' ').trim().match(FRASE) || [semMd(s).trim()];
const palavras = (s) => semMd(s).split(/\s+/).filter(Boolean).length;
const ehOpiniao = (m) => /coluna|editorial|convidado|briefing/i.test(m.secao || '');
const tituloCurto = (t = '') => {
  const a = t.split(';')[0].trim();
  return a.includes(':') && a.split(':')[0].length >= 22 ? a.split(':')[0].trim() : a;
};

// resumo da notícia em 1 a 3 parágrafos: o campo "resumo:" (" // " separa parágrafos) ou as primeiras frases do texto
export function resumoDe(m, limite = 110) {
  if (m.resumo) {
    const partes = m.resumo.split(/\s+\/\/\s+/).map((s) => s.trim()).filter(Boolean);
    if (partes.length > 1 || palavras(partes[0] || '') < 60) return partes;
    const fr = frasesDe(partes[0]);
    const meio = palavras(partes[0]) / 2;
    let soma = 0;
    const k = fr.findIndex((f) => (soma += palavras(f)) >= meio);
    return [fr.slice(0, k + 1).join(' '), fr.slice(k + 1).join(' ')].filter(Boolean);
  }
  const pars = [];
  let total = 0;
  for (const b of (m.corpo || '').split(/\n\s*\n/).map((x) => x.trim()).filter((x) => x && !/^(##|:::|-\s|\d+\.\s)/.test(x))) {
    const out = [];
    for (const f of frasesDe(b)) {
      if (total && total + palavras(f) > limite) break;
      out.push(f);
      total += palavras(f);
    }
    if (out.length) pars.push(out.join(' '));
    if (total >= limite - 15 || out.length < frasesDe(b).length) break;
  }
  return pars.slice(0, 3);
}

function dataLonga(e) {
  const [d, mes, a] = (e.data || '').split('/');
  const dia = DIAS[new Date(`${a}-${mes}-${d}T12:00:00-03:00`).getDay()] || '';
  return `${dia}, ${+d} de ${MESES[+mes - 1]} de ${a}`;
}

// ------------------------------------------------------------ desenho
const CSS = `
*{box-sizing:border-box;margin:0;padding:0}
html,body{-webkit-print-color-adjust:exact;print-color-adjust:exact;background:#F2EEE7}
body{font:400 38px/1.42 "PT Serif",Georgia,serif;color:#191612}
section{position:relative;width:1080px;height:var(--h);overflow:hidden;break-after:page;background:#F2EEE7;display:flex;flex-direction:column;padding:64px 72px 0}
b,strong{font-weight:700}
.nq{white-space:nowrap}
.barra{position:absolute;left:0;right:0;top:0;height:16px;background:#191612}
.cabec{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #191612;padding-bottom:14px;margin-bottom:34px;flex:none}
.marca{font:700 40px/1 "PT Serif",serif;letter-spacing:1px}
.cabec span{font:400 26px "PT Sans Narrow",sans-serif;color:#5E574F}
.kick{font:700 30px/1.2 "PT Sans Narrow",sans-serif;color:#B3321F;text-align:center;margin-bottom:16px;flex:none}
h1{font:700 76px/1.1 "PT Serif",serif;text-align:center}
h2{font:700 54px/1.14 "PT Serif",serif;text-align:center}
.fina{font:400 34px/1.4 "PT Serif",serif;color:#4a443d;text-align:center}
.fit{flex:1 1 auto;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:26px}
.pe{flex:none;display:flex;justify-content:space-between;align-items:center;border-top:2px solid #d9d2c5;padding:18px 0 26px;margin-top:20px;font:400 24px "PT Sans Narrow",sans-serif;color:#5E574F}
.pe b{color:#B3321F;font-weight:700}
.sep{color:#B3321F;letter-spacing:10px;text-align:center;font-size:26px}
.cred{font:400 20px "PT Sans Narrow",sans-serif;color:#5E574F;text-align:right;margin-top:8px}
.foto{flex:none}
.foto img{display:block;width:100%;height:560px;object-fit:cover;object-position:center 30%}
.txt p{margin-bottom:22px}.txt p:last-child{margin-bottom:0}
.txt p::before{content:"";display:inline-block;width:16px;height:16px;background:#B3321F;margin:0 16px 4px 0}
.nums{display:grid;grid-template-columns:repeat(2,1fr);border-top:9px solid #191612;flex:none}
.nums div{padding:16px 18px 14px;border-bottom:2px solid #d9d2c5}
.nums div:nth-child(odd){border-right:2px solid #d9d2c5}
.nums b{display:block;font:700 48px/1.1 "PT Serif",serif}
.nums span{display:block;font:400 25px/1.3 "PT Sans Narrow",sans-serif;color:#5E574F;margin-top:4px}
.card{background:#fff;padding:40px 44px}
.preto{background:#191612;color:#F2EEE7}
/* capa */
.capa .grande{font:700 132px/1 "PT Serif",serif;text-align:center;letter-spacing:2px;margin-top:40px}
.capa .dt{display:flex;justify-content:space-between;border-top:2px solid #191612;border-bottom:2px solid #d9d2c5;padding:14px 0;margin:30px 0 44px;font:400 28px "PT Sans Narrow",sans-serif;color:#5E574F}
.capa .dt b{color:#191612}
.capa h1{font-size:92px;margin-bottom:22px}
.capa .abre{font-size:42px;color:#4a443d;text-align:center}
.capa .ass{font:700 28px "PT Sans Narrow",sans-serif;color:#B3321F;text-align:center;margin-top:26px}
.capa .arraste{position:absolute;left:0;right:0;bottom:0;background:#191612;color:#F2EEE7;font:700 32px "PT Sans Narrow",sans-serif;text-align:center;padding:30px}
/* sumário */
.sum h3{font:700 32px "PT Sans Narrow",sans-serif;border-top:9px solid #191612;padding-top:12px}
.sum ol{list-style:none}
.sum li{display:grid;grid-template-columns:70px 1fr;gap:10px;padding:24px 0;border-bottom:2px solid #d9d2c5}
.sum li i{font:700 56px/1 "PT Serif",serif;color:#B3321F;font-style:normal}
.sum li b{display:block;font:700 40px/1.2 "PT Serif",serif}
.sum li span{display:block;font:400 28px/1.35 "PT Sans Narrow",sans-serif;color:#5E574F;margin-top:6px}
/* abertura da notícia */
.ab h1{font-size:68px}
.ab .fit{gap:20px}
/* resumo */
.rs h2{font-size:48px}
/* post da notícia: gancho */
.gancho{padding:0}
.gancho .foto img{height:640px}
.gancho .corpo{padding:44px 72px 0;display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
.gancho .num{font:700 150px/1 "PT Serif",serif;color:#B3321F;text-align:center}
.gancho .numl{font:400 30px "PT Sans Narrow",sans-serif;color:#5E574F;text-align:center;margin-top:6px}
.gancho h1{font-size:62px}
.gancho .pe{margin:20px 72px 0}
/* capa do post da notícia (18/12, pedido do Henrique): fundo preto, THE SUMMIT no alto, a foto na faixa livre do
   alto (sobe atrás da marca; o texto nunca fica em cima dela: só a borda de baixo some no preto) e, embaixo, a pergunta sublinhada, a
   etiqueta e a manchete grande em branco. A foto ocupa o espaço que sobra depois do texto, então manchete longa =
   faixa de foto menor, nunca texto sobre o rosto ou o prédio. */
.capa-foto{padding:0;background:#0b0a09;color:#fff}
.capa-foto .topo{position:absolute;z-index:2;left:0;right:0;top:0;text-align:center;padding-top:48px}
.capa-foto .topo b{display:inline-block;font:700 54px/1 "PT Serif",serif;letter-spacing:4px;color:#fff;border-bottom:6px solid #B3321F;padding-bottom:10px}
.capa-foto .quadro{position:relative;flex:1 1 auto;min-height:560px;overflow:hidden}
.capa-foto .quadro img{display:block;width:100%;height:100%;object-fit:cover;object-position:50% 22%}
.capa-foto .quadro::before{content:"";position:absolute;z-index:1;left:0;right:0;top:0;height:170px;background:linear-gradient(rgba(0,0,0,.5),rgba(0,0,0,0))}
.capa-foto .quadro::after{content:"";position:absolute;left:0;right:0;bottom:0;height:130px;background:linear-gradient(rgba(11,10,9,0),#0b0a09)}
.capa-foto .texto{flex:none;display:flex;flex-direction:column;align-items:center;padding:6px 64px 0;font-size:76px}
.capa-foto .perg{font:700 .72em/1.1 "PT Serif",serif;text-align:center;border-bottom:3px solid #fff;padding-bottom:10px}
.capa-foto .sub{font:italic 400 .36em "PT Serif",serif;color:#cfc6b6;margin:12px 0 26px}
.capa-foto h1{font:700 1em/1.12 "PT Serif",serif;color:#fff;text-align:center}
.capa-foto .arroba{flex:none;text-align:center;font:400 30px "PT Sans Narrow",sans-serif;color:#cfc6b6;padding:28px 0 40px}
.salve .q{display:block;font:700 26px "PT Sans Narrow",sans-serif;color:#E2A23B;letter-spacing:2px;margin-bottom:10px}
.muda h2{font-size:60px;color:#B3321F}
.muda .card p{font:700 44px/1.35 "PT Serif",serif;text-align:center}
.salve{background:#191612;color:#F2EEE7;text-align:center;padding:34px 40px;flex:none}
.salve b{display:block;font:700 46px/1.2 "PT Serif",serif}
.salve span{display:block;font:400 28px "PT Sans Narrow",sans-serif;color:#cfc6b6;margin-top:10px}
/* último slide: siga */
.siga{background:#191612;color:#F2EEE7}
.siga .grande{font:700 110px/1 "PT Serif",serif;text-align:center;margin:40px 0 50px;flex:none}
.siga .kick{color:#E2A23B}
.siga h1{font-size:80px;color:#F2EEE7}
.siga .fina{color:#cfc6b6}
.siga .vant{list-style:none;margin-top:10px}
.siga .vant li{font:400 36px/1.3 "PT Serif",serif;padding:18px 0;border-top:2px solid #3a342d}
.siga .vant li::before{content:"";display:inline-block;width:16px;height:16px;background:#B3321F;margin:0 18px 5px 0}
.siga .cta{flex:none;background:#B3321F;color:#fff;text-align:center;font:700 46px/1.2 "PT Serif",serif;padding:34px 30px}
.siga .cta span{display:block;font:400 28px "PT Sans Narrow",sans-serif;color:#F2EEE7;margin-top:10px}
/* post da coluna */
.colcapa .fit{justify-content:center;gap:40px}
.colcapa .kick{font-size:34px}
.colcapa h1{font-size:108px;line-height:1.06}
.colcapa .fina{font-size:40px}
.assina{flex:none;display:flex;align-items:center;gap:26px;border-top:9px solid #191612;padding-top:26px}
.assina img{width:130px;height:130px;border-radius:50%;object-fit:cover;flex:none}
.assina b{display:block;font:700 40px/1.1 "PT Sans Narrow",sans-serif}
.assina span{display:block;font:400 26px/1.3 "PT Sans Narrow",sans-serif;color:#5E574F}
.assina i{display:block;font:700 30px/1.3 "PT Sans Narrow",sans-serif;color:#B3321F;font-style:normal;margin-top:4px}
.quem{display:flex;align-items:center;gap:16px;flex:none}
.quem img{width:90px;height:90px;border-radius:50%;object-fit:cover}
.quem b{display:block;font:700 32px/1.1 "PT Sans Narrow",sans-serif}.quem span{display:block;font:400 26px "PT Sans Narrow",sans-serif;color:#5E574F}
.colt .fit{gap:34px}.colt h2{font-size:60px}.colt .txt{font-size:44px;line-height:1.42}
.colt .card p{font:italic 400 52px/1.4 "PT Serif",serif;text-align:center}
.colt .quadro{border-left:10px solid #E2A23B;background:#fff;padding:26px 32px;flex:none}
.colt .quadro h4{font:700 30px "PT Sans Narrow",sans-serif;margin-bottom:10px}
.colt .quadro p{font-size:38px;margin-bottom:8px}.colt .quadro p:last-child{margin:0}
/* stories (1080 x 1920) */
.story{padding:120px 60px 0;align-items:center}
.story .marca{font-size:64px;text-align:center}
.story .kick{margin:26px 0 30px}
.story img.slide{display:block;width:960px;height:1200px;object-fit:cover;border:10px solid #191612}
.story .chama{font:700 46px/1.2 "PT Serif",serif;text-align:center;margin-top:46px}
.story .chama span{display:block;font:400 30px "PT Sans Narrow",sans-serif;color:#5E574F;margin-top:12px}
`;

const AJUSTE = `<script>
(async () => {
  try { await document.fonts.ready; } catch (e) {}
  const passa = (el) => el.scrollHeight > el.clientHeight + 1;
  for (const box of document.querySelectorAll('.fit')) {
    const base = parseFloat(getComputedStyle(box).fontSize);
    let k = 1;
    while (passa(box) && k > 0.8) { k -= 0.02; box.style.fontSize = (base * k).toFixed(2) + 'px'; box.querySelectorAll('[data-esc]').forEach((e) => (e.style.zoom = k)); }
    for (const o of [...box.querySelectorAll('[data-opc]')].sort((a, b) => a.dataset.opc - b.dataset.opc)) {
      if (!passa(box)) break;
      o.remove();
    }
    const txt = box.querySelector('.cortavel');
    while (txt && passa(box) && txt.lastElementChild) {
      const p = txt.lastElementChild;
      const fr = p.innerHTML.split(/(?<=[.!?])\\s+(?=[A-ZÀ-Ú“"])/);
      if (fr.length > 1) p.innerHTML = fr.slice(0, -1).join(' ');
      else p.remove();
      box.dataset.cortou = '1';
    }
  }
  document.body.dataset.pronto = '1';
})();
</script>`;

const img = (arq) => (arq ? `<img src="${pathToFileURL(arq).href}">` : '');
const nums = (m, n = 4) => {
  const l = (m.numeros || []).slice(0, n);
  return l.length >= 2 ? `<div class="nums" data-opc="2">${l.slice(0, l.length >= 4 ? 4 : 2).map((x) => `<div><b>${esc(par(x, 0))}</b><span>${esc(par(x, 1))}</span></div>`).join('')}</div>` : '';
};
const cabec = (e, dir) => `<div class="barra"></div><div class="cabec"><span class="marca">THE SUMMIT</span><span>${dir}</span></div>`;
const pe = (esq, dir) => `<div class="pe"><span>${esq}</span><span>${dir}</span></div>`;

function capa(e, ms, total) {
  const abertura = e.abertura || `bom dia. ${ms.slice(0, 3).map((m) => tituloCurto(m.titulo).replace(/[.]$/, '')).join('. ')}.`;
  return `<section class="capa" style="--h:1350px"><div class="barra"></div>
  <div class="grande">THE SUMMIT</div>
  <div class="dt"><span><b>Nº ${esc(e.numero)}</b> · ${esc(e.data)}</span><span>${esc(dataLonga(e))}</span></div>
  <div class="fit">
    <h1>${esc(e.abertura_titulo || 'bom dia')}</h1>
    <p class="abre">${inline(abertura.replace(/^bom dia\.\s*/i, ''))}</p>
    <div class="ass">Redação The Summit</div>
  </div>
  <div class="arraste">${total} notícias que mexem no seu bolso e nos seus direitos →</div>
</section>`;
}

function sumario(e, ms) {
  return `<section class="sum" style="--h:1350px">${cabec(e, `Nº ${esc(e.numero)} · ${esc(e.data)}`)}
  <div class="fit">
    <h3>Na edição de hoje</h3>
    <ol>${ms.map((m, k) => `<li><i>${k + 1}</i><div><b>${inline(tituloCurto(m.titulo))}</b>${m.em_uma_linha ? `<span data-opc="${5 - k}">${inline(m.em_uma_linha)}</span>` : ''}</div></li>`).join('')}</ol>
  </div>
  ${pe('Arraste para ler cada uma', '<b>• • • •</b>')}
</section>`;
}

function aberturaNoticia(e, m, foto, n) {
  return `<section class="ab" style="--h:1350px">${cabec(e, `${n.k} de ${n.total}`)}
  <div class="fit">
    <div class="kick">${esc(m.etiqueta || m.secao || '')}</div>
    <h1>${inline(m.titulo)}</h1>
    ${foto?.arq ? `<div class="foto" data-opc="3">${img(foto.arq)}${foto.cred ? `<div class="cred">${esc(foto.cred)}</div>` : ''}</div>` : ''}
    ${m.linha_fina ? `<p class="fina" data-opc="1">${inline(m.linha_fina)}</p>` : ''}
  </div>
  ${pe('Arraste para o resumo', '<b>→</b>')}
</section>`;
}

function resumoNoticia(e, m, n) {
  return `<section class="rs" style="--h:1350px">${cabec(e, `${n.k} de ${n.total}`)}
  <div class="fit">
    <div class="kick">${esc(m.etiqueta || m.secao || '')}</div>
    <h2>${inline(tituloCurto(m.titulo))}</h2>
    <div class="txt cortavel">${resumoDe(m).map((p) => `<p>${inline(p)}</p>`).join('')}</div>
    ${nums(m)}
  </div>
  ${pe('Texto completo: <b>thesummitbrasil.com.br</b>', '@thesummitodos')}
</section>`;
}

// pergunta da tarja vermelha da capa do post e pergunta ao leitor (pedido do Henrique, 18/12: notícia que indigna
// puxa comentário). Sem os campos, a tarja sai pela etiqueta e a pergunta ao leitor é a genérica.
const PERGUNTAS = ['Isso vai pesar no seu bolso?', 'Isso mexe nos seus direitos?', 'Quem paga essa conta?', 'Isso é justo?'];
export function perguntaInsta(m) {
  const p = semMd(m.pergunta_insta || '').trim();
  if (p && p.length <= 40 && p.endsWith('?')) return p;
  return /^seu bolso/i.test(m.etiqueta || '') ? PERGUNTAS[0] : PERGUNTAS[1];
}
export const perguntaLeitor = (m) => {
  const p = semMd(m.pergunta_leitor || '').trim();
  return p && p.endsWith('?') && p.length <= 110 ? p : 'E você, o que acha disso?';
};

// post da notícia: 3 slides. Capa no estilo dos cards de portal: fundo preto, THE SUMMIT no alto, a foto na faixa
// livre do meio e, embaixo, a pergunta ("Isso vai pesar no seu bolso?") sublinhada, a etiqueta e a chamada em branco
function postNoticia(e, m, foto) {
  const frase = m.chamada_insta || m.titulo;
  const res = resumoDe(m);
  const gancho = `<section class="capa-foto" style="--h:1350px">
  <div class="topo"><b>THE SUMMIT</b></div>
  ${foto?.arq ? `<div class="quadro">${img(foto.arq)}</div>` : '<div style="flex:1"></div>'}
  <div class="texto">
    <div class="perg">${esc(perguntaInsta(m))}</div>
    <div class="sub">${esc(m.etiqueta || m.secao || '')}</div>
    <h1>${inline(frase)}</h1>
  </div>
  <div class="arroba">@thesummitodos · arraste e entenda →</div>
</section>`;
  const aconteceu = `<section class="rs" style="--h:1350px">${cabec(e, 'O que aconteceu')}
  <div class="fit">
    <h2>${inline(tituloCurto(m.titulo))}</h2>
    <div class="txt cortavel">${res.slice(0, 2).map((p) => `<p>${inline(p)}</p>`).join('')}</div>
    ${foto?.cred ? `<div class="cred" data-opc="1">Foto do post: ${esc(foto.cred)}</div>` : ''}
  </div>
  ${pe('Fontes conferidas em 2 veículos ou mais', '<b>→</b>')}
</section>`;
  const muda = `<section class="muda" style="--h:1350px">${cabec(e, 'Pra você')}
  <div class="fit">
    <h2>O que muda pra você</h2>
    ${m.em_uma_linha ? `<div class="card"><p>${inline(m.em_uma_linha)}</p></div>` : ''}
    ${nums(m)}
  </div>
  <div class="salve"><span class="q">SUA OPINIÃO</span><b>${inline(perguntaLeitor(m))}</b><span>Responde nos comentários e mande para quem precisa saber · @thesummitodos</span></div>
  <div style="height:40px;flex:none"></div>
</section>`;
  return [gancho, aconteceu, muda];
}

// post da coluna (5 slides). O retrato é o do site: public/uploads/autores/nome-do-autor.jpg
const slugAutor = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const retratoDe = (autor) => ['jpg', 'jpeg', 'png'].map((x) => join(AQUI, '..', '..', 'public', 'uploads', 'autores', `${slugAutor(autor)}.${x}`)).find(existsSync);
// rótulo: o campo "rotulo:" da coluna (ex.: "Coluna de opinião", coluna do Lennon em 18/12); sem ele, "Coluna de
// economia" (a do Henrique). Fora de economia, o 3º slide vira "O argumento" em vez de "O que pesa no seu bolso".
const rotuloColuna = (m) => m.rotulo || 'Coluna de economia';
const ehEconomia = (m) => /economia/i.test(rotuloColuna(m));
function postColuna(e, m) {
  const autor = m.autor || 'Matheus Senra';
  const rotulo = rotuloColuna(m);
  const eco = ehEconomia(m);
  const r = retratoDe(autor);
  const foto = r ? `<img src="${pathToFileURL(r).href}">` : '';
  const quem = `<div class="quem">${foto}<div><b>${esc(autor)}</b><span>${esc(rotulo.toLowerCase())}</span></div></div>`;
  const tema = m.etiqueta ? m.etiqueta.split('·')[0].trim() : '';
  const res = resumoDe(m);
  const topicos = (t) => frasesDe(t || '').map((f) => `<p>${inline(f)}</p>`).join('');
  const fontes = [...new Set((m.fontes || []).map((x) => x.split(':')[0].trim()).filter(Boolean))].join(', ');
  const leitura = semMd(m.em_uma_linha || '').replace(/^minha leitura:\s*/i, '').replace(/^./, (c) => c.toUpperCase());
  const acomp = ((m.corpo || '').match(/^:::quadro\s+Para acompanhar\s*\n([\s\S]*?)^:::\s*$/im)?.[1] || '')
    .split('\n').map((l) => l.replace(/^\s*(-|\d+\.)\s+/, '').trim()).filter(Boolean).slice(0, 3);
  const capa = `<section class="colcapa" style="--h:1350px">${cabec(e, rotulo)}
  <div class="fit">
    <div class="kick">${esc(rotulo)}${tema && !/^coluna$/i.test(tema) ? ` · ${esc(tema)}` : ''}</div>
    <h1>${inline(m.chamada_insta || m.titulo)}</h1>
    ${m.linha_fina ? `<p class="fina" data-opc="1">${inline(m.linha_fina)}</p>` : ''}
  </div>
  <div class="assina">${foto}<div><b>${esc(autor)}</b><span>${esc(rotulo)} · Imagem: reprodução</span><i>Edição Nº ${esc(e.numero)} · ${esc(dataLonga(e))}</i></div></div>
  ${pe('<b>THE SUMMIT</b>', 'Arraste e entenda →')}
</section>`;
  const aconteceu = `<section class="rs colt" style="--h:1350px">${cabec(e, 'O que aconteceu')}
  <div class="fit">${quem}
    <h2>O que aconteceu</h2>
    <div class="txt cortavel">${topicos(res[0])}</div>
  </div>
  ${pe(fontes ? `Fontes: ${esc(fontes)}` : 'Fontes conferidas em 2 veículos ou mais', '<b>→</b>')}
</section>`;
  const bolso = `<section class="rs colt" style="--h:1350px">${cabec(e, eco ? 'No seu bolso' : 'O argumento')}
  <div class="fit">${quem}
    <h2>${eco ? 'O que pesa no seu bolso' : 'O argumento'}</h2>
    <div class="txt cortavel">${topicos(res.slice(1).join(' '))}</div>
    ${nums(m)}
  </div>
  ${pe('Coluna completa: <b>thesummitbrasil.com.br</b>', '<b>→</b>')}
</section>`;
  const minha = `<section class="leit colt" style="--h:1350px">${cabec(e, 'Minha leitura')}
  <div class="fit">${quem}
    <h2>Minha leitura</h2>
    ${leitura ? `<div class="card"><p>${inline(leitura)}</p></div>` : ''}
    ${acomp.length ? `<div class="quadro" data-opc="1"><h4>Para acompanhar</h4>${acomp.map((a) => `<p>${inline(a)}</p>`).join('')}</div>` : ''}
  </div>
  ${pe('Coluna completa: <b>thesummitbrasil.com.br</b>', '@thesummitodos')}
</section>`;
  return [capa, aconteceu, bolso, minha, siga(e)];
}

// último slide do carrossel: o gancho para seguir (pedido do Henrique, 13/12)
function siga(e) {
  return `<section class="siga preto" style="--h:1350px"><div class="barra" style="background:#B3321F"></div>
  <div class="grande">THE SUMMIT</div>
  <div class="fit">
    <div class="kick">Siga o The Summit</div>
    <h1>Notícia nova todo dia</h1>
    <p class="fina">O que mexe no seu bolso e nos seus direitos, explicado em poucos minutos.</p>
    <ul class="vant"><li>Às 6h: o carrossel do edital</li><li>Ao longo do dia: cada notícia explicada num post</li><li>Nos stories: o resumo do dia</li></ul>
  </div>
  <div class="cta">Siga @thesummitodos e ative as notificações<span>Salve este post e mande para quem precisa saber</span></div>
  <div style="height:56px;flex:none"></div>
</section>`;
}

function story(e, slide, rotulo, chamada, sub) {
  return `<section class="story" style="--h:1920px"><div class="barra"></div>
  <div class="marca">THE SUMMIT</div>
  <div class="kick">${esc(rotulo)}</div>
  <img class="slide" src="${pathToFileURL(slide).href}">
  <div class="chama">${esc(chamada)}<span>${esc(sub)}</span></div>
</section>`;
}

// ------------------------------------------------------------ impressão: HTML -> (ajuste do texto) -> PDF -> JPEG
function imprimir(secoes, alt, pasta, nome) {
  if (!CHROME) throw new Error('não achei o Chrome');
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400&display=block" rel="stylesheet">
<style>@page{size:1080px ${alt}px;margin:0}${CSS}</style></head><body>${secoes.join('\n')}</body></html>`;
  const arq = join(pasta, `${nome}.html`);
  writeFileSync(arq, html.replace('</body>', `${AJUSTE}</body>`));
  const sand = process.platform === 'linux' ? ['--no-sandbox'] : [];
  let pronto = '';
  try {
    pronto = execFileSync(CHROME, ['--headless=new', '--disable-gpu', ...sand, '--virtual-time-budget=20000', '--dump-dom', pathToFileURL(arq).href], { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64 << 20 }).toString();
  } catch {}
  const cortes = (pronto.match(/data-cortou="1"/g) || []).length;
  writeFileSync(arq, /data-pronto="1"/.test(pronto) ? `<!doctype html>\n${pronto.replace(/<script>[\s\S]*?<\/script>/g, '')}` : html);
  const pdf = join(pasta, `${nome}.pdf`);
  execFileSync(CHROME, ['--headless=new', '--disable-gpu', ...sand, '--no-pdf-header-footer', '--virtual-time-budget=20000', `--print-to-pdf=${pdf}`, pathToFileURL(arq).href], { stdio: 'pipe' });
  execFileSync('pdftoppm', ['-jpeg', '-jpegopt', 'quality=90', '-scale-to-x', '1080', '-scale-to-y', String(alt), pdf, join(pasta, nome)]);
  // pdftoppm numera nome-1 ou nome-01 conforme o total: devolve na ordem
  const jpgs = readdirSync(pasta).filter((f) => f.startsWith(`${nome}-`) && f.endsWith('.jpg')).sort((a, b) => +a.match(/-(\d+)\.jpg$/)[1] - +b.match(/-(\d+)\.jpg$/)[1]);
  return { imagens: jpgs.map((f) => join(pasta, f)), cortes };
}

// ------------------------------------------------------------ tudo de uma vez
export function montarPosts({ txt, resumo, pasta }) {
  const ed = lerEdicao(txt);
  const e = { ...ed.edicao, ...(resumo?.edicao || {}) };
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true });
  // foto de cada matéria: a que o montador escolheu (edicao.json), com o crédito "Imagem: ..."
  const info = new Map((resumo?.materias || []).map((r) => [r.titulo, r]));
  const fotoDe = (m) => {
    const r = info.get(m.titulo);
    const arq = r?.foto_arquivo && existsSync(r.foto_arquivo) ? r.foto_arquivo : null;
    const cred = (r?.foto_legenda || '').match(/Imagem:.*$/)?.[0] || '';
    return arq ? { arq, cred } : null;
  };
  const ms = ed.materias.filter((m) => !ehOpiniao(m)).map((m) => ({ ...m, ...(info.get(m.titulo)?.resumo ? { resumo: info.get(m.titulo).resumo } : {}) }));
  // NUNCA SEM FOTO (regra do Henrique, 24/12: o post das bombas de combustível saiu com a capa preta). Notícia sem foto
  // do assunto não vira post nem entra no carrossel e nos stories: melhor faltar um post do que sair vazio.
  const comFoto = ms.filter((m) => fotoDe(m));
  const doCarrossel = comFoto.slice(0, NOTICIAS_CARROSSEL);
  const total = doCarrossel.length;
  // 1. carrossel do edital
  // capa (o "bom dia" já traz as manchetes), 2 slides por notícia e o gancho para seguir no fim (10 slides,
  // o máximo que a API do Instagram aceita num carrossel)
  const sl = [capa(e, doCarrossel, total)];
  doCarrossel.forEach((m, k) => sl.push(aberturaNoticia(e, m, fotoDe(m), { k: k + 1, total }), resumoNoticia(e, m, { k: k + 1, total })));
  const car = imprimir([...sl.slice(0, 9), siga(e)], 1350, pasta, 'carrossel');
  // 2. stories: a capa e a abertura de cada notícia (slides 1, 2, 4, 6 e 8 do carrossel)
  const st = [story(e, car.imagens[0], `Edição Nº ${e.numero}`, 'Saiu a edição de hoje', 'O carrossel completo está no nosso perfil')];
  doCarrossel.forEach((m, k) => car.imagens[1 + 2 * k] && st.push(story(e, car.imagens[1 + 2 * k], m.etiqueta || m.secao || 'Notícia', tituloCurto(m.titulo), 'Leia o resumo no post de hoje')));
  const sto = imprimir(st, 1920, pasta, 'story');
  // 3. um post (3 slides) por notícia
  const noticias = ms.map((m, k) => (fotoDe(m) ? { titulo: m.titulo, ...imprimir(postNoticia(e, m, fotoDe(m)), 1350, pasta, `noticia-${k + 1}`) } : { titulo: m.titulo, semFoto: true, imagens: [], cortes: 0 }));
  // 4. post da coluna (só as colunas de economia escritas para o edital, com o retrato do autor no site)
  const cols = ed.materias.filter((m) => /coluna/i.test(m.secao || '') && retratoDe(m.autor || 'Matheus Senra'));
  const colunas = cols.map((m, k) => ({ titulo: m.titulo, ...imprimir(postColuna(e, m), 1350, pasta, `coluna-${k + 1}`) }));
  // legendas
  const tags = '#TheSummit #SeuBolso #SeusDireitos #Notícias #Brasil';
  const legendas = {
    carrossel: `${e.capa_manchete || tituloCurto(doCarrossel[0]?.titulo || '')}\n\n${doCarrossel.map((m) => `• ${tituloCurto(m.titulo)}`).join('\n')}\n\nEdição Nº ${e.numero} completa no site, link na bio.\n\n${PERGUNTA_CARROSSEL}\n\n${tags}`,
    noticias: ms.map((m) => `${perguntaInsta(m)} ${m.chamada_insta || m.titulo}\n\n${semMd(m.em_uma_linha || m.linha_fina || '')}\n\n${perguntaLeitor(m)} Comenta aqui embaixo.\n\nSalve e mande para quem precisa saber. Texto completo no site, link na bio.\n\n${tags}`),
    colunas: cols.map((m) => `${rotuloColuna(m)} | ${semMd(m.chamada_insta || m.titulo)}\n\n${semMd(m.linha_fina || '')}\n\n${semMd(m.em_uma_linha || '')}\n\nPor ${m.autor || 'Matheus Senra'}. Coluna completa no site, link na bio. Salve e mande para quem precisa saber.\n\n${ehEconomia(m) ? '#TheSummit #Economia #SeuBolso #Coluna' : `#TheSummit #Opinião${m.etiqueta ? ` #${m.etiqueta.split('·')[0].trim().replace(/\s+/g, '')}` : ''} #Coluna`}`),
  };
  writeFileSync(join(pasta, 'legendas.json'), JSON.stringify(legendas, null, 1));
  return { carrossel: car.imagens, stories: sto.imagens, noticias, colunas, legendas, cortes: car.cortes + sto.cortes + noticias.reduce((s, n) => s + n.cortes, 0) + colunas.reduce((s, n) => s + n.cortes, 0) };
}

// uso direto: node posts.mjs edicao.txt edicao.json [pasta]
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [arqTxt, arqJson, pasta = join(AQUI, 'saida', 'posts')] = process.argv.slice(2);
  const r = montarPosts({ txt: readFileSync(arqTxt, 'utf8'), resumo: arqJson ? JSON.parse(readFileSync(arqJson, 'utf8')) : null, pasta: resolve(pasta) });
  console.log(`Carrossel: ${r.carrossel.length} slides · stories: ${r.stories.length} · posts de notícia: ${r.noticias.length} · post da coluna: ${r.colunas.length}${r.cortes ? ` · ${r.cortes} página(s) com texto cortado` : ''}`);
}
