// PÁGINA DO VÍDEO: transforma a linha do tempo (cenas já com os instantes de cada elemento) numa página HTML com
// window.render(t). O Chrome fotografa os quadros e o ffmpeg junta (video.mjs).
// Estilo pedido pelo Henrique (14/12/2026): o do vídeo "Desenhando..." (desenhos simples que se montam enquanto a voz
// explica, palavras entrando uma a uma, uma cor de destaque), mas SÓ com a paleta do The Summit: creme #F2EEE7,
// preto #191612, vermelho #B3321F, dourado #E2A23B, verde #2F6B3A, cinza #5E574F, bege #D6CDBF, linha #D9D2C5;
// PT Serif nos números e títulos, PT Sans Narrow nas palavras e etiquetas.
//
// Palco lógico de 1600x900. Deitado (YouTube): o palco ocupa a tela toda (escala 1,2). Em pé (Shorts/Reels): o palco
// fica no meio (escala 0,675), com a manchete no alto e a legenda da fala embaixo (muita gente vê sem som).

import { icone, boneco, bonecoSVG, BONECO_JS, temIcone, iconeTexto, ICONES_COM_TEXTO, personagemSVG } from './icones.mjs';

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const COR = { vermelho: '#B3321F', verde: '#2F6B3A', dourado: '#E2A23B', cinza: '#5E574F', bege: '#D6CDBF', preto: '#191612', azul: '#5E574F' };
const cor = (n, padrao = '#5E574F') => COR[n] || padrao;
// *palavra* = destaque em vermelho
const destaque = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const A = (at, e, html, extra = '') => `<div class="a" data-at="${(+at).toFixed(3)}" data-e="${e}" ${extra}>${html}</div>`;
const As = (at, e, html, extra = '') => `<g class="a" data-at="${(+at).toFixed(3)}" data-e="${e}" ${extra}>${html}</g>`;

// ------------------------------------------------------------ cenas (cada uma recebe c.tela com .at já calculados)
const CENAS = {
  // palavras entrando uma a uma, na hora em que são faladas
  frase(c) {
    const tam = c.tela.texto.length > 70 ? 84 : c.tela.texto.length > 40 ? 104 : 128;
    let verm = false;
    const ws = c.tela.palavras.map(({ w, at }) => {
      const abre = /^["“(]*\*/.test(w), fecha = /\*[.,:;!?"”)]*$/.test(w);
      if (abre) verm = true;
      const h = `<span class="a w ${verm ? 'v' : ''}" data-at="${at.toFixed(3)}" data-e="palavra">${esc(w.replace(/\*/g, ''))}</span>`;
      if (fecha) verm = false;
      return h;
    });
    return `<div class="centro"><div class="kin" style="font-size:${tam}px">${ws.join(' ')}</div>${c.tela.apoio ? A(c.tela.apoioAt, 'sobe', `<div class="apoio">${esc(c.tela.apoio)}</div>`) : ''}</div>`;
  },

  numero(c) {
    const t = c.tela;
    return `<div class="centro">${A(t.at, 'conta', `<div class="num" style="font-size:${String(t.valor).length > 12 ? 150 : String(t.valor).length > 8 ? 190 : 250}px" data-valor="${t.v}" data-dec="${t.dec}" data-pre="${esc(t.prefixo || '')}" data-suf="${esc(t.sufixo || '')}">${esc(t.valor)}</div>`)}${t.rotulo ? A(t.at + 0.35, 'sobe', `<div class="numrot">${esc(t.rotulo)}</div>`) : ''}</div>`;
  },

  barras(c) {
    const it = c.tela.itens.slice(0, 5);
    const max = Math.max(...it.map((x) => Math.abs(+x.valor) || 0)) || 1;
    const larg = it.length > 3 ? 190 : 230, gap = it.length > 3 ? 70 : 110;
    const tot = it.length * larg + (it.length - 1) * gap, x0 = (1600 - tot) / 2;
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}${it
      .map((x, i) => {
        const h = Math.max(14, (Math.abs(+x.valor) / max) * 430);
        const l = x0 + i * (larg + gap);
        return A(x.at, 'cresce', `<div class="barra" style="left:${l}px;width:${larg}px;top:${700 - h}px;height:${h}px;background:${cor(x.cor, i === it.length - 1 ? '#B3321F' : '#D6CDBF')}"></div>`, 'style="transform-origin:0 700px"') +
          A(x.at + 0.3, 'sobe', `<div class="bval" style="left:${l - 40}px;width:${larg + 80}px;top:${700 - h - 66}px">${esc(x.texto || x.valor)}</div>`) +
          A(x.at + 0.15, 'sobe', `<div class="brot" style="left:${l - 50}px;width:${larg + 100}px">${esc(x.rotulo)}</div>`);
      })
      .join('')}<div class="chao"></div>`;
  },

  pizza(c) {
    const fs = c.tela.fatias.slice(0, 5);
    const soma = fs.reduce((s, x) => s + (+x.valor || 0), 0) || 1;
    let a = 0;
    const pad = ['#B3321F', '#E2A23B', '#D6CDBF', '#2F6B3A', '#5E574F'];
    const fat = fs.map((x, i) => {
      const a0 = a, a1 = a + ((+x.valor || 0) / soma) * 360;
      a = a1;
      return As(x.at, 'fatia', `<path d="" fill="${cor(x.cor, pad[i])}" stroke="#191612" stroke-width="4" data-a0="${a0}" data-a1="${a1}"/>`);
    });
    const leg = fs.map((x, i) => A(x.at + 0.2, 'esq', `<div class="leg"><span style="background:${cor(x.cor, pad[i])}"></span><b>${esc(x.texto || '')}</b> ${esc(x.rotulo)}</div>`)).join('');
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}<svg class="pizza" viewBox="-150 -150 300 300">${fat.join('')}</svg><div class="legs">${leg}</div>`;
  },

  caminho(c) {
    const ps = c.tela.passos.slice(0, 5);
    const n = ps.length;
    const pts = ps.map((_, i) => [220 + (i * 1160) / Math.max(1, n - 1), i % 2 ? 330 : 600]);
    const d = 'M' + pts.map((p) => p.join(' ')).join(' L');
    const passos = ps.map((p, i) => A(p.at, 'pop', `<div class="no" style="left:${pts[i][0] - 34}px;top:${pts[i][1] - 34}px">${i + 1}</div>`) + A(p.at + 0.15, 'sobe', `<div class="pill" style="left:${pts[i][0] - 160}px;width:320px;top:${pts[i][1] + (i % 2 ? -110 : 50)}px">${esc(p.texto)}</div>`)).join('');
    return `<svg class="cam" viewBox="0 0 1600 900">${As(0, 'traco', `<path d="${d}" pathLength="1" fill="none" stroke="#D6CDBF" stroke-width="16" stroke-linecap="round"/>`)}</svg>${passos}<div class="andador" data-pts='${JSON.stringify(pts)}' data-ats='${JSON.stringify(ps.map((p) => p.at))}'><svg viewBox="0 0 120 120" width="120" height="120">${boneco(60, 0)}</svg></div>`;
  },

  antes_depois(c) {
    const t = c.tela;
    const card = (lado, x, at, cl, rot) => A(at, 'sobe', `<div class="card ${cl}" style="left:${x}px"><div class="mini">${rot}</div><div class="grande" style="font-size:${String(lado.valor).length > 9 ? 64 : String(lado.valor).length > 6 ? 84 : 120}px">${esc(lado.valor)}</div><div class="desc">${esc(lado.rotulo || '')}</div></div>`);
    return `${t.titulo ? A(0, 'sobe', `<div class="tit">${destaque(t.titulo)}</div>`) : ''}${card(t.antes, 150, t.antes.at, 'antes', esc(t.antes.titulo || 'ANTES'))}<svg class="seta" viewBox="0 0 1600 900">${As(t.depois.at - 0.25, 'traco', '<path d="M690 470 L900 470 M860 430 L905 470 L860 510" pathLength="1" fill="none" stroke="#E2A23B" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/>')}</svg>${card(t.depois, 960, t.depois.at, 'depois', esc(t.depois.titulo || 'AGORA'))}`;
  },

  calendario(c) {
    const t = c.tela;
    return `<div class="centro">${A(t.at, 'pop', `<div class="cal"><div class="calmes">${esc(t.mes).toUpperCase()}</div><div class="caldia">${esc(t.dia)}</div></div>`)}${t.rotulo ? A(t.at + 0.3, 'sobe', `<div class="numrot">${esc(t.rotulo)}</div>`) : ''}</div>`;
  },

  linha_do_tempo(c) {
    const ms = c.tela.marcos.slice(0, 5);
    const n = ms.length;
    const xs = ms.map((_, i) => 200 + (i * 1200) / Math.max(1, n - 1));
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}<svg class="cam" viewBox="0 0 1600 900">${As(0, 'traco', '<path d="M140 470 L1460 470" pathLength="1" stroke="#191612" stroke-width="6" stroke-linecap="round"/>')}</svg>${ms
      .map((m, i) => A(m.at, 'pop', `<div class="ponto ${m.destaque ? 'pv' : ''}" style="left:${xs[i] - 22}px"></div>`) + A(m.at + 0.1, 'sobe', `<div class="tdata ${m.destaque ? 'v' : ''}" style="left:${xs[i] - 140}px">${esc(m.data)}</div><div class="ttexto" style="left:${xs[i] - 140}px">${esc(m.texto)}</div>`))
      .join('')}`;
  },

  lados(c) {
    const col = (l, x, cl) => A(l.at, 'sobe', `<div class="ltit ${cl}" style="left:${x}px">${esc(l.titulo)}</div>`) + (l.itens || []).slice(0, 4).map((it, i) => A(it.at, 'esq', `<div class="litem" style="left:${x}px;top:${330 + i * 105}px"><i class="${cl}"></i>${esc(it.texto)}</div>`)).join('');
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}${col(c.tela.esquerda, 130, 'vd')}<svg class="cam" viewBox="0 0 1600 900">${As(0.1, 'traco', '<path d="M800 230 L800 740" pathLength="1" stroke="#D9D2C5" stroke-width="5"/>')}</svg>${col(c.tela.direita, 860, 'vm')}`;
  },

  citacao(c) {
    const t = c.tela;
    return `<div class="centro">${A(0, 'pop', '<div class="aq">“</div>')}${A(0.15, 'sobe', `<blockquote style="font-size:${t.texto.length > 140 ? 46 : 58}px">${esc(t.texto)}</blockquote>`)}${t.autor ? A(0.6, 'sobe', `<cite>${esc(t.autor)}</cite>`) : ''}</div>`;
  },

  atores(c) {
    const at = c.tela.atores.slice(0, 4);
    const n = at.length;
    const xs = at.map((_, i) => 800 + (i - (n - 1) / 2) * (n > 3 ? 380 : 470));
    const y = 470;
    const ats = at.map((a, i) => A(a.at, 'desenha', `<div class="ator" style="left:${xs[i] - 120}px;top:${y - 130}px">${icone(a.icone, 170)}<div class="pill">${esc(a.nome)}</div></div>`)).join('');
    const setas = (c.tela.setas || []).map((s) => {
      const x1 = xs[s.de], x2 = xs[s.para];
      if (x1 == null || x2 == null) return '';
      const dir = x2 > x1 ? 1 : -1, a = x1 + dir * 110, b = x2 - dir * 110, alto = 250 - (Math.abs(s.para - s.de) - 1) * 40;
      const cv = `M${a} ${y - 120} Q${(a + b) / 2} ${alto - 40} ${b} ${y - 120}`;
      const pta = `M${b - dir * 26} ${y - 146} L${b} ${y - 120} L${b - dir * 34} ${y - 108}`;
      return As(s.at, 'traco', `<path d="${cv}" pathLength="1" fill="none" stroke="#B3321F" stroke-width="7" stroke-linecap="round"/><path d="${pta}" pathLength="1" fill="none" stroke="#B3321F" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"/>`) +
        (s.texto ? As(s.at + 0.3, 'sobe', `<text x="${(a + b) / 2}" y="${alto - 8}" class="stx">${esc(s.texto)}</text>`) : '');
    });
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}<svg class="cam" viewBox="0 0 1600 900">${setas.join('')}</svg>${ats}`;
  },

  lista(c) {
    const it = c.tela.itens.slice(0, 5);
    return `${c.tela.titulo ? A(0, 'sobe', `<div class="tit">${destaque(c.tela.titulo)}</div>`) : ''}<div class="lista">${it.map((x) => A(x.at, 'esq', `<div class="li"><i></i>${esc(x.texto)}</div>`)).join('')}</div>`;
  },


  // FOTO DE POLAROIDE (foto livre do Wikimedia Commons, baixada pelo video.mjs; sempre com "Imagem:")
  foto(c) {
    const t = c.tela;
    if (!t.dataUrl) return CENAS.frase({ ...c, tela: { ...t, tipo: 'frase', palavras: (t.palavras || []) } });
    const lado = t.lado === 'direita' ? 'right:170px' : t.lado === 'esquerda' ? 'left:170px' : 'left:50%;margin-left:-430px';
    return A(t.at, 'polaroide', `<figure class="pola" style="${lado}"><div class="polimg" style="background-image:url(${t.dataUrl})"></div><figcaption>${esc(t.legenda || '')}</figcaption><div class="polcred">Imagem: ${esc(t.credito || '')}</div></figure>`);
  },

  // GRÁFICO DE LINHA desenhado (só com números das fontes): a linha se traça durante a fala
  grafico_linha(c) {
    const t = c.tela;
    const ps = (t.pontos || []).slice(0, 12);
    const vs = ps.map((p) => +p.valor || 0);
    const min = Math.min(...vs, t.zero ? 0 : Infinity), max = Math.max(...vs);
    const X = (i) => 260 + (i * 1080) / Math.max(1, ps.length - 1), Y = (v) => 640 - ((v - min) / (max - min || 1)) * 380;
    const d = 'M' + ps.map((p, i) => `${X(i).toFixed(0)} ${Y(+p.valor).toFixed(0)}`).join(' L');
    const ult = ps.length - 1;
    const dest = t.destaque ?? ult;
    return `${t.titulo ? A(0, 'sobe', `<div class="tit">${destaque(t.titulo)}</div>`) : ''}<svg class="cam" viewBox="0 0 1600 900">${As(0, 'traco', '<path d="M220 200 L220 680 L1400 680" pathLength="1" fill="none" stroke="#191612" stroke-width="5" stroke-linecap="round"/>')}${As(t.at, 'traco', `<path d="${d}" pathLength="1" fill="none" stroke="${cor(t.cor, '#B3321F')}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/>`, 'data-d="2.2"')}${ps
      .map((p, i) => (i === 0 || i === ult || i === dest || ps.length <= 6 ? As(t.at + 0.2, 'sobe', `<text x="${X(i)}" y="716" class="eixo">${esc(p.rotulo)}</text>`) : ''))
      .join('')}${As(t.at + 2.1, 'pop', `<circle cx="${X(dest)}" cy="${Y(vs[dest])}" r="14" fill="#F2EEE7" stroke="${cor(t.cor, '#B3321F')}" stroke-width="7"/>`)}</svg>${A(t.at + 2.2, 'pop', `<div class="badge" style="left:${X(dest) - 180}px;top:${Y(vs[dest]) - 92}px">${esc(ps[dest]?.texto || ps[dest]?.valor)}</div>`)}`;
  },

  // X CONTRA Y (duas caixas grandes, "vs" no meio), como "IOF vs IS"
  versus(c) {
    const t = c.tela;
    const caixa = (l, x, at, v) => A(at, 'pop', `<div class="vsbox ${v ? 'v' : ''}" style="left:${x}px"><div class="vsg">${esc(l.texto)}</div><div class="vsp">${esc(l.sub || '')}</div></div>`);
    return `${t.titulo ? A(0, 'sobe', `<div class="tit">${destaque(t.titulo)}</div>`) : ''}${caixa(t.esquerda, 260, t.esquerda.at, false)}${A((t.esquerda.at + t.direita.at) / 2, 'sobe', '<div class="vsx">vs</div>')}${caixa(t.direita, 900, t.direita.at, true)}`;
  },

  // ESQUEMA DESENHADO: bonecos e objetos num palco, setas entre eles (com moedas/pacotes correndo), balões e
  // movimento ("vai_para"). É a tela principal do estilo "desenhando a notícia".
  esquema(c) {
    const t = c.tela;
    const TAM = { p: 160, m: 230, g: 300 };
    const els = (t.elementos || []).slice(0, 7).map((e, i) => {
      const tam = TAM[e.tam] || (e.boneco ? 260 : 220);
      const x = e.x ?? 200 + ((Math.min(5, Math.max(1, e.pos || i + 1)) - 1) * 1200) / 4;
      const base = e.y ?? (e.linha === 'alto' ? 330 : 610);
      const mx = e.vai_para ? (e.vai_para.x ?? 200 + ((Math.min(5, Math.max(1, e.vai_para.pos || 3)) - 1) * 1200) / 4) : null;
      return { ...e, id: e.id || `e${i}`, tam, x, base, mx };
    });
    const porId = Object.fromEntries(els.map((e) => [e.id, e]));
    const desenho = (e) =>
      e.personagem
        ? personagemSVG({ tam: e.tam, oculos: e.personagem.oculos, mulher: e.personagem.mulher })
        : e.boneco
          ? bonecoSVG({ pose: e.boneco, item: e.item, tam: e.tam, cor: e.cor === 'vermelho' ? '#B3321F' : '#191612', espelhar: e.espelhar })
          : ICONES_COM_TEXTO.includes(e.icone)
            ? iconeTexto(e.icone, e.texto, e.tam)
            : icone(temIcone(e.icone) ? e.icone : 'documento', e.tam);
    const htmlEls = els
      .map((e) =>
        A(e.at, e.icone === 'carimbo' ? 'carimba' : 'desenha', `<div class="el" style="left:${e.x - e.tam / 2}px;top:${e.base - e.tam}px;width:${e.tam}px" ${e.mx != null ? `data-mx="${e.mx - e.x}" data-mat="${e.vai_para.at.toFixed(3)}"` : ''} ${e.boneco ? `data-pose="${e.boneco}"` : ''}>${desenho(e)}${e.rotulo ? `<div class="erot">${esc(e.rotulo)}</div>` : ''}${
          e.balao ? `<div class="a balao ${e.balao.tipo === 'pensa' ? 'pensa' : ''}" data-at="${e.balao.at.toFixed(3)}" data-e="pop" style="bottom:calc(100% + 14px)">${destaque(e.balao.texto)}</div>` : ''
        }</div>`),
      )
      .join('');
    const setas = (t.setas || [])
      .map((sx) => {
        const a = porId[sx.de], b = porId[sx.para];
        if (!a || !b) return '';
        const ya = a.base - a.tam * 0.55, yb = b.base - b.tam * 0.55;
        const dir = b.x >= a.x ? 1 : -1;
        const x1 = a.x + dir * a.tam * 0.45, x2 = b.x - dir * b.tam * 0.45;
        const mx = (x1 + x2) / 2, my = Math.min(ya, yb) - 70 - Math.abs(x2 - x1) * 0.08;
        const d = `M${x1} ${ya} Q${mx} ${my} ${x2} ${yb}`;
        // ponta da seta pela direção no fim da curva
        const ang = Math.atan2(yb - my, x2 - mx);
        const pa = (k) => `${x2 - 26 * Math.cos(ang + k)} ${yb - 26 * Math.sin(ang + k)}`;
        const corS = sx.cor === 'verde' ? '#2F6B3A' : sx.cor === 'preto' ? '#191612' : '#B3321F';
        return As(sx.at, 'traco', `<path class="via" d="${d}" pathLength="1" fill="none" stroke="${corS}" stroke-width="6" stroke-linecap="round" stroke-dasharray="1"/><path d="M${pa(0.5)} L${x2} ${yb} L${pa(-0.5)}" pathLength="1" fill="none" stroke="${corS}" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>`) +
          (sx.rotulo ? As(sx.at + 0.3, 'sobe', `<text x="${mx}" y="${my + 18}" class="stx">${esc(sx.rotulo)}</text>`) : '') +
          (sx.fluxo ? `<g class="fluxo" data-ini="${(sx.at + 0.7).toFixed(3)}" data-d="${d}">${[0, 1, 2].map(() => `<g class="tok" opacity="0"><g transform="translate(-26,-26) scale(.43)">${icone(temIcone(sx.fluxo) ? sx.fluxo : 'moeda', 120).replace(/<svg[^>]*>|<\/svg>/g, '')}</g></g>`).join('')}</g>` : '');
      })
      .join('');
    return `${t.titulo ? A(0, 'sobe', `<div class="tit">${destaque(t.titulo)}</div>`) : ''}<svg class="cam" viewBox="0 0 1600 900">${t.chao !== false ? As(0, 'traco', '<path d="M60 612 L1540 612" pathLength="1" stroke="#191612" stroke-width="4" stroke-linecap="round"/>') : ''}${setas}</svg>${htmlEls}`;
  },

  // ícone grande no meio (com etiqueta), para frases sem dado
  cena(c) {
    const t = c.tela;
    const ics = (t.icones || [t.icone]).filter(Boolean).slice(0, 3);
    return `<div class="centro"><div class="fila">${ics.map((ic, i) => A(0.05 + i * 0.35, 'desenha', icone(ic, 260))).join('')}</div>${t.texto ? A(0.4, 'sobe', `<div class="numrot">${destaque(t.texto)}</div>`) : ''}</div>`;
  },

  // desenho livre do roteiro (SVG 1600x700): cada filho entra em ordem ao longo da fala; traços são "desenhados"
  desenho(c) {
    return `<div class="livre" data-auto="${c.dur.toFixed(2)}">${c.tela.svg || ''}</div>`;
  },

  abertura(c) {
    return `<div class="centro">${A(0, 'sobe', '<div class="logo">THE SUMMIT</div>')}${A(0.25, 'risca', '<div class="risco"></div>')}${A(0.45, 'sobe', `<div class="kick">${esc(c.tela.editoria || '')}</div>`)}</div>`;
  },

  fecho(c) {
    const t = c.tela;
    return `<div class="centro">${A(0, 'sobe', `<div class="kin" style="font-size:92px">${destaque(t.texto)}</div>`)}${A(0.35, 'sobe', `<div class="site">${esc(t.apoio || 'thesummitbrasil.com.br')}</div>`)}${A(0.6, 'pop', '<div class="logo pequeno">THE SUMMIT</div>')}</div>`;
  },
};

function cenaHTML(c) {
  const corpo = (CENAS[c.tela.tipo] || CENAS.frase)(c);
  return `<section class="cena" data-ini="${c.ini.toFixed(3)}" data-dur="${c.dur.toFixed(3)}" data-cap="${esc(c.capitulo || '')}" data-leg='${esc(JSON.stringify(c.legenda || []))}'>
${c.tela.selo ? A(0, 'sobe', `<div class="selo">${esc(c.tela.selo)}</div>`) : ''}${corpo}
${c.rodape ? `<div class="rodape">${esc(c.rodape)}</div>` : ''}</section>`;
}

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
html,body{background:#F2EEE7;overflow:hidden}
body{position:relative;color:#191612;font-family:'PT Sans Narrow',sans-serif}
#palco{position:absolute;width:1600px;height:900px;transform-origin:0 0;overflow:hidden;background:#F2EEE7}
.cena{position:absolute;inset:0;display:none;background:#F2EEE7}
.a{will-change:transform,opacity}
.centro{position:absolute;left:90px;right:90px;top:90px;bottom:120px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:26px}
.kin{font-weight:700;text-transform:uppercase;line-height:1.02;letter-spacing:.5px;max-width:1380px}
.kin em,.tit em,.numrot em{font-style:normal;color:#B3321F}
.w{display:inline-block}.w.v{color:#B3321F}
.apoio{font:400 40px/1.3 'PT Serif',serif;color:#5E574F;max-width:1100px}
.tit{position:absolute;left:100px;right:100px;top:140px;text-align:center;font-weight:700;font-size:58px;text-transform:uppercase;line-height:1.05}
.num{font:700 250px/1 'PT Serif',serif;color:#B3321F;white-space:nowrap;font-variant-numeric:tabular-nums}
.numrot{font-weight:700;font-size:60px;text-transform:uppercase;max-width:1200px;line-height:1.08}
.barra{position:absolute;border:4px solid #191612;transform-origin:bottom}
.bval{position:absolute;text-align:center;font:700 52px/1 'PT Serif',serif}
.brot{position:absolute;top:714px;text-align:center;font-weight:700;font-size:32px;text-transform:uppercase;line-height:1.05}
.chao{position:absolute;left:120px;right:120px;top:700px;height:4px;background:#191612}
.pizza{position:absolute;left:230px;top:200px;width:520px;height:520px;overflow:visible}
.legs{position:absolute;left:860px;top:250px;right:90px;display:flex;flex-direction:column;gap:30px}
.leg{font-size:44px;font-weight:700;text-transform:uppercase;display:flex;align-items:center;gap:20px;line-height:1.05}.leg span{flex:none;width:46px;height:46px;border:4px solid #191612}
.leg b{font:700 52px 'PT Serif',serif;color:#191612}
.cam{position:absolute;inset:0;width:1600px;height:900px;overflow:visible}
.no{position:absolute;width:68px;height:68px;border-radius:50%;background:#F2EEE7;border:5px solid #191612;font:700 38px/58px 'PT Serif',serif;text-align:center}
.pill{position:absolute;text-align:center}
.pill,.ator .pill{font-weight:700;font-size:34px;text-transform:uppercase;line-height:1.05}
.no+.a .pill,.pill{display:block}
.cena .pill:not(.ator .pill){}
.andador{position:absolute;width:120px;height:120px}
.card{position:absolute;top:250px;width:490px;height:420px;border:5px solid #191612;background:#fff9f0;padding:34px;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:12px}
.card.antes{background:#E9E3D9}.card.antes .grande{color:#5E574F}
.card.depois{border-color:#B3321F;border-width:7px}.card.depois .grande{color:#B3321F}
.mini{font-weight:700;font-size:34px;letter-spacing:3px;color:#5E574F}
.grande{font:700 120px/1 'PT Serif',serif;white-space:nowrap}
.desc{font-weight:700;font-size:38px;text-transform:uppercase;line-height:1.1}
.seta{position:absolute;inset:0;width:1600px;height:900px}
.cal{width:380px;border:6px solid #191612;background:#fff9f0}
.calmes{background:#B3321F;color:#F2EEE7;font-weight:700;font-size:70px;letter-spacing:6px;padding:8px;border-bottom:6px solid #191612}
.caldia{font:700 220px/1.1 'PT Serif',serif}
.ponto{position:absolute;top:448px;width:44px;height:44px;border-radius:50%;background:#F2EEE7;border:6px solid #191612}.ponto.pv{background:#B3321F}
.tdata{position:absolute;top:340px;width:280px;text-align:center;font:700 52px/1 'PT Serif',serif}.tdata.v{color:#B3321F}
.ttexto{position:absolute;top:525px;width:280px;text-align:center;font-weight:700;font-size:34px;text-transform:uppercase;line-height:1.1}
.ltit{position:absolute;top:220px;width:610px;text-align:center;font-weight:700;font-size:60px;text-transform:uppercase}.ltit.vd{color:#2F6B3A}.ltit.vm{color:#B3321F}
.litem{position:absolute;width:610px;font-weight:700;font-size:40px;line-height:1.1;display:flex;gap:20px;align-items:flex-start;text-transform:uppercase}
.litem i{flex:none;width:22px;height:22px;margin-top:9px}.litem i.vd{background:#2F6B3A}.litem i.vm{background:#B3321F}
.aq{font:700 200px/.6 'PT Serif',serif;color:#B3321F;height:90px}
blockquote{font-family:'PT Serif',serif;font-style:italic;line-height:1.35;max-width:1250px}
cite{font-weight:700;font-size:40px;font-style:normal;color:#5E574F;text-transform:uppercase;letter-spacing:1px}
.ator{position:absolute;width:240px;display:flex;flex-direction:column;align-items:center;gap:8px}.ator .pill{position:static;border:4px solid #191612;background:#F2EEE7;border-radius:40px;padding:6px 22px;font-size:32px;white-space:nowrap}
.stx{font:700 34px 'PT Sans Narrow',sans-serif;fill:#B3321F;text-anchor:middle;text-transform:uppercase}
.lista{position:absolute;left:220px;right:160px;top:220px;display:flex;flex-direction:column;gap:34px}
.li{font-weight:700;font-size:50px;line-height:1.08;display:flex;gap:28px;align-items:flex-start;text-transform:uppercase}.li i{flex:none;width:26px;height:26px;background:#B3321F;margin-top:12px}
.fila{display:flex;gap:80px;align-items:flex-end}
.el{position:absolute;display:flex;flex-direction:column;align-items:center}
.el .ico,.fila .ico,.ator .ico{filter:drop-shadow(0 10px 10px rgba(25,22,18,.16))}
.pola{position:absolute;top:120px;width:860px;background:#fff;padding:26px 26px 18px;box-shadow:0 18px 40px rgba(25,22,18,.25);transform:rotate(-2.5deg)}
.polimg{width:808px;height:470px;background-size:cover;background-position:center 35%}
.pola figcaption{font:400 40px 'PT Serif',serif;text-align:center;margin-top:16px;color:#191612}
.polcred{font:400 22px 'PT Sans Narrow',sans-serif;color:#5E574F;text-align:right;margin-top:6px}
.eixo{font:700 30px 'PT Sans Narrow',sans-serif;fill:#191612;text-anchor:middle;text-transform:uppercase}
.badge{position:absolute;width:360px;text-align:center}.badge{font-weight:700;font-size:38px;text-transform:uppercase}
.badge{background:#E2A23B;border:4px solid #191612;border-radius:40px;padding:6px 18px;width:auto;min-width:200px;left:auto}
.vsbox{position:absolute;top:260px;width:440px;height:300px;border:6px solid #191612;background:#fff9f0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;box-shadow:0 14px 24px rgba(25,22,18,.15)}
.vsbox.v{border-color:#B3321F}.vsbox.v .vsg{color:#B3321F}
.vsg{font:700 110px/1 'PT Serif',serif;text-align:center;padding:0 16px}.vsp{font-weight:700;font-size:34px;text-transform:uppercase;color:#5E574F;text-align:center;padding:0 16px}
.vsx{position:absolute;left:760px;top:360px;width:80px;text-align:center;font:400 64px 'PT Serif',serif;color:#5E574F}
#cap{position:absolute;left:64px;top:40px;z-index:6;font:400 64px/1.1 'PT Serif',serif;color:#191612}
#cap u{text-decoration:none;background:linear-gradient(#B3321F,#B3321F) no-repeat 0 100%/var(--sub,0%) 5px;padding-bottom:6px}
.vert #cap{display:none}
.el .ico{display:block}
.erot{margin-top:6px;border:4px solid #191612;background:#F2EEE7;border-radius:40px;padding:4px 20px;font-weight:700;font-size:30px;text-transform:uppercase;white-space:nowrap}
.balao{position:absolute;left:50%;margin-left:-170px;width:340px;background:#fff9f0;border:4px solid #191612;border-radius:26px;padding:14px 18px;text-align:center;font-weight:700;font-size:34px;line-height:1.1;text-transform:uppercase}
.balao::after{content:'';position:absolute;left:46%;bottom:-24px;border:12px solid transparent;border-top:14px solid #191612}
.balao.pensa{border-radius:60px;border-style:dashed}
.balao em{font-style:normal;color:#B3321F}
.vert .erot{font-size:46px}.vert .balao{font-size:44px}
.livre{position:absolute;left:80px;right:80px;top:90px;height:700px}.livre svg{width:100%;height:100%;overflow:visible}
.logo{font:700 120px/1 'PT Serif',serif;letter-spacing:10px}.logo.pequeno{font-size:54px;letter-spacing:6px;margin-top:20px}
.risco{width:520px;height:10px;background:#B3321F;transform-origin:left}
.kick{font-weight:700;font-size:44px;color:#B3321F;text-transform:uppercase;letter-spacing:4px}
.site{font:700 64px 'PT Serif',serif;color:#B3321F}
.selo{position:absolute;left:90px;top:60px}.selo{border:4px solid #191612;border-radius:12px;padding:6px 20px;font-weight:700;font-size:34px;color:#B3321F;text-transform:uppercase;background:#fff9f0;display:inline-block}
.rodape{position:absolute;left:0;right:0;bottom:0;height:96px;border-top:3px solid #D9D2C5;text-align:center;font-weight:700;font-size:32px;line-height:92px;text-transform:uppercase;letter-spacing:1px;color:#191612}
.marca{position:absolute;right:46px;top:30px;font:700 30px 'PT Serif',serif;letter-spacing:4px;color:#191612;opacity:.85;z-index:5}
/* em pé (Shorts/Reels) */
.vert .rodape,.vert .marca{display:none}
#topo,#leg,#pe{display:none}
.vert #topo{display:block;position:absolute;left:0;right:0;top:0;padding:120px 80px 0;text-align:center}
.vert #topo .bar{position:absolute;left:0;right:0;top:0;height:16px;background:#191612}
.vert #topo .lg{font:700 56px 'PT Serif',serif;letter-spacing:8px}
.vert #topo .ed{font-weight:700;font-size:36px;color:#B3321F;text-transform:uppercase;letter-spacing:3px;margin-top:14px}
.vert #topo h1{font:700 62px/1.12 'PT Serif',serif;margin-top:34px}
.vert #leg{display:block;position:absolute;left:70px;right:70px;top:1250px;text-align:center;font-weight:700;font-size:70px;line-height:1.12;text-transform:uppercase}
.vert #leg b{color:#B3321F;font-weight:700}
.vert #pe{display:block;position:absolute;left:0;right:0;bottom:150px;text-align:center;font:700 34px 'PT Serif',serif;color:#5E574F}
.vert #palco{box-shadow:0 0 0 3px #D9D2C5}
.vert .pill,.vert .ator .pill{font-size:50px}.vert .ator .ico{width:230px;height:230px}.vert .ator{width:340px;margin-left:-50px}
.vert .ttexto{font-size:50px;width:340px;margin-left:-30px}.vert .tdata{font-size:70px;width:340px;margin-left:-30px;top:310px}
.vert .litem{font-size:60px}.vert .ltit{font-size:80px}.vert .brot{font-size:46px}.vert .bval{font-size:70px}.vert .leg{font-size:62px}.vert .leg b{font-size:70px}
.vert .stx{font-size:50px}.vert .numrot{font-size:80px}.vert .li{font-size:66px}.vert .tit{font-size:76px}.vert .desc{font-size:52px}.vert .mini{font-size:46px}
.vert .no{transform:scale(1.4)}.vert .centro{top:40px;bottom:40px}
`;

const JS = `
${BONECO_JS}
const cl=(x)=>Math.max(0,Math.min(1,x));
const ease=(x)=>1-Math.pow(1-cl(x),3);
const back=(x)=>{x=cl(x);const c=1.7;return 1+(c+1)*Math.pow(x-1,3)+c*Math.pow(x-1,2);};
const cenas=[...document.querySelectorAll('.cena')];
const leg=document.getElementById('leg');
const TRANS=0.45;
// desenho livre: cada filho do SVG ganha um instante, espalhado até 70% da cena
document.querySelectorAll('.livre').forEach((d)=>{const svg=d.querySelector('svg');if(!svg)return;const fs=[...svg.children];const dur=+d.dataset.auto;
  fs.forEach((el,i)=>{el.classList.add('a');el.dataset.at=(0.1+i*Math.min(0.9,(dur*0.7)/Math.max(1,fs.length))).toFixed(3);el.dataset.e=/^(path|line|polyline)$/i.test(el.tagName)?'traco':'sobe';
    if(el.dataset.e==='traco')el.setAttribute('pathLength','1');});});
function arco(a0,a1){const r=140,p=(a)=>[r*Math.sin(a*Math.PI/180),-r*Math.cos(a*Math.PI/180)];if(a1-a0<0.5)return '';
  if(a1-a0>=359.9)return 'M0 -140 A140 140 0 1 1 -0.01 -140 Z';const[x0,y0]=p(a0),[x1,y1]=p(a1);return 'M0 0 L'+x0+' '+y0+' A140 140 0 '+(a1-a0>180?1:0)+' 1 '+x1+' '+y1+' Z';}
let ultimaLeg='', capAtual=null, capDesde=0;
const capEl=document.getElementById('cap');
const capHTML=(x)=>{const e=x.replace(/&/g,'&amp;').replace(/</g,'&lt;');return e.includes('*')?e.replace(/\\*([^*]+)\\*/,'<u>$1</u>'):e.replace(/(\\S+)$/,'<u>$1</u>');};
window.render=(t)=>{
  let anim=false;
  let ativa=-1;
  cenas.forEach((c,i)=>{const ini=+c.dataset.ini,dur=+c.dataset.dur; if(t>=ini-0.0001&&t<ini+dur)ativa=i;});
  cenas.forEach((c,i)=>{
    const ini=+c.dataset.ini,dur=+c.dataset.dur,lt=t-ini;
    const saindo=(i===ativa-1)&&(t-(+cenas[ativa].dataset.ini))<TRANS;
    if(i!==ativa&&!saindo){c.style.display='none';return;}
    c.style.display='block';
    if(i===ativa){const p=(lt)/TRANS; c.style.transform=i>0&&p<1?'translateY('+((1-ease(p))*100)+'%)':''; if(i>0&&p<1)anim=true; c.style.zIndex=2;}
    else{const p=(t-(+cenas[ativa].dataset.ini))/TRANS; c.style.transform='translateY('+(-ease(p)*100)+'%)'; c.style.zIndex=1;}
    c.querySelectorAll('.a').forEach((el)=>{
      const at=+el.dataset.at, e=el.dataset.e, D=el.dataset.d?+el.dataset.d:e==='conta'?1.1:e==='traco'?0.7:e==='cresce'||e==='fatia'?0.6:e==='polaroide'?0.8:0.4;
      const p=(lt-at)/D; if(p>0&&p<1)anim=true;
      let op=cl(p*2), tr='';
      if(e==='sobe')tr='translateY('+((1-ease(p))*40)+'px)';
      else if(e==='palavra'){tr='translateY('+((1-ease(p))*24)+'px)';}
      else if(e==='esq')tr='translateX('+((1-ease(p))*-60)+'px)';
      else if(e==='pop')tr='scale('+(0.3+0.7*back(p))+')';
      else if(e==='carimba'){op=p>0?1:0;tr='scale('+(2.2-1.2*ease(p))+')';}
      else if(e==='polaroide'){tr='translateY('+((1-ease(p))*60)+'px) rotate('+(-2.5+(1-ease(p))*6)+'deg)';}
      else if(e==='cresce'){tr='scaleY('+ease(p)+')';op=p>0?1:0;}
      else if(e==='risca'){tr='scaleX('+ease(p)+')';op=p>0?1:0;}
      else if(e==='desenha'){op=p>0?1:0;const q=ease(p/0.75);el.querySelectorAll('svg [pathLength]').forEach((x)=>{x.style.strokeDasharray='1';x.style.strokeDashoffset=String(1-q);});
        const fo=cl((p-0.45)*2.2);el.querySelectorAll('svg .pr, svg text').forEach((x)=>{x.style.fillOpacity=fo;});el.querySelectorAll('svg text').forEach((x)=>{x.style.opacity=fo;});
        const ro=el.querySelector('.erot');if(ro)ro.style.opacity=cl((p-0.6)*3);if(p>0&&p<1.2)anim=true;}
      else if(e==='traco'){op=p>0?1:0;el.querySelectorAll?.('[pathLength]').forEach((q)=>{q.style.strokeDasharray='1';q.style.strokeDashoffset=String(1-ease(p));}); if(el.getAttribute&&el.getAttribute('pathLength')){el.style.strokeDasharray='1';el.style.strokeDashoffset=String(1-ease(p));}}
      else if(e==='fatia'){op=p>0?1:0;const q=el.querySelector('path');const a0=+q.dataset.a0,a1=+q.dataset.a1;q.setAttribute('d',arco(a0,a0+(a1-a0)*ease(p)));}
      else if(e==='conta'){const n=el.querySelector('.num');if(n&&n.dataset.valor!==''&&!isNaN(+n.dataset.valor)){const v=+n.dataset.valor*ease(p);n.textContent=n.dataset.pre+v.toLocaleString('pt-BR',{minimumFractionDigits:+n.dataset.dec,maximumFractionDigits:+n.dataset.dec})+n.dataset.suf;}tr='scale('+(0.6+0.4*back(p*1.6))+')';}
      // o movimento vai no próprio desenho quando ele é "solto" (absoluto) dentro do invólucro
      if(el._alvo===undefined){const f=el.firstElementChild;el._alvo=(el.tagName==='DIV'&&el.children.length===1&&f&&getComputedStyle(f).position==='absolute')?f:el;}
      el.style.opacity=op; if(tr)el._alvo.style.transform=tr;
      if(e==='palavra'||e==='sobe'||e==='esq'||e==='pop'||e==='conta')el.style.display=el.tagName==='SPAN'?'inline-block':'';
    });
    // elementos que andam (vai_para): o boneco troca a pose para "andando" enquanto se move
    c.querySelectorAll('.el[data-mx]').forEach((el)=>{const q=cl((lt-(+el.dataset.mat))/1.4);const dx=+el.dataset.mx*ease(q);el.style.transform='translateX('+dx+'px)';
      const b=el.querySelector('.boneco path.tr');if(b){const andando=q>0&&q<1;if(andando)anim=true;b.setAttribute('d',bonecoTracos(andando?'andando':el.dataset.pose,andando?Math.sin(lt*12):0));}});
    // moedas/pacotes correndo pela seta (sem parar enquanto a cena está na tela)
    c.querySelectorAll('.fluxo').forEach((g)=>{const ini=+g.dataset.ini;if(lt<ini)return;anim=true;let via=g._via;if(!via){via=document.createElementNS('http://www.w3.org/2000/svg','path');via.setAttribute('d',g.dataset.d);g._via=via;g._L=via.getTotalLength();}
      [...g.querySelectorAll('.tok')].forEach((k,j)=>{const f=((lt-ini)/1.8+j/3)%1;const pt=via.getPointAtLength(g._L*f);k.setAttribute('transform','translate('+pt.x+','+pt.y+')');k.setAttribute('opacity',String(Math.min(1,f*6,(1-f)*6)));});});
    // bonequinho que anda pelo caminho até o passo falado
    const and=c.querySelector('.andador');
    if(and){const pts=JSON.parse(and.dataset.pts),ats=JSON.parse(and.dataset.ats);let k=0;for(let j=0;j<ats.length;j++)if(lt>=ats[j]-0.8)k=j;
      const q=ats[k]?cl((lt-(ats[k]-0.8))/0.8):1;const de=pts[Math.max(0,k-1)],pa=pts[k];const f=k===0?1:ease(q);
      if(k>0&&q<1)anim=true;
      const x=de[0]+(pa[0]-de[0])*f,y=de[1]+(pa[1]-de[1])*f;and.style.left=(x-60)+'px';and.style.top=(y-150)+'px';
      const pe=and.querySelector('path');if(pe&&k>0&&q<1){const s=Math.sin(lt*14)*10;pe.setAttribute('d','M60 42 L60 78 M60 52 L44 66 M60 52 L76 66 M60 78 L'+(60-s)+' 104 M60 78 L'+(60+s)+' 104');}
      else if(pe)pe.setAttribute('d','M60 42 L60 78 M60 52 L44 66 M60 52 L76 66 M60 78 L48 104 M60 78 L72 104');
      and.style.opacity=lt>0.3?1:0;}
  });
  // título do capítulo no alto (muda quando o capítulo muda; o sublinhado vermelho se desenha)
  if(capEl&&ativa>=0){const cp=cenas[ativa].dataset.cap||'';if(cp!==capAtual){capAtual=cp;capDesde=t;capEl.innerHTML=cp?capHTML(cp):'';}
    const q=(t-capDesde);capEl.style.opacity=cl(q/0.4);capEl.style.transform='translateY('+((1-ease(q/0.4))*16)+'px)';const u=capEl.querySelector('u');if(u)u.style.setProperty('--sub',(ease((q-0.3)/0.6)*100)+'%');if(q<1)anim=true;}
  // legenda da fala (em pé): o trecho de até 6 palavras, a palavra falada em vermelho
  if(leg&&ativa>=0){const ws=JSON.parse(cenas[ativa].dataset.leg||'[]');const lt=t-(+cenas[ativa].dataset.ini);let k=-1;for(let j=0;j<ws.length;j++)if(lt>=ws[j][1])k=j;
    let h='';if(k>=0){const ini=Math.floor(k/6)*6;h=ws.slice(ini,ini+6).map((w,j)=>ini+j===k?'<b>'+w[0]+'</b>':w[0]).join(' ');}
    if(h!==ultimaLeg){leg.innerHTML=h;ultimaLeg=h;anim=true;}}
  return anim;
};`;

// cenas: linha do tempo pronta (video.mjs); formato: 'deitado' (1920x1080) ou 'empe' (1080x1920)
export function pagina(cenas, { formato = 'deitado', manchete = '', editoria = '' } = {}) {
  const empe = formato === 'empe';
  const W = empe ? 1080 : 1920, H = empe ? 1920 : 1080;
  const esc2 = esc;
  const s = empe ? 1080 / 1600 : 1.2;
  const topo = empe ? 560 : 0;
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400&display=block" rel="stylesheet">
<style>${CSS}body{width:${W}px;height:${H}px}#palco{left:0;top:${topo}px;transform:scale(${s})}</style></head>
<body class="${empe ? 'vert' : ''}">
<div id="topo"><div class="bar"></div><div class="lg">THE SUMMIT</div><div class="ed">${esc2(editoria)}</div><h1>${esc2(manchete)}</h1></div>
<div id="palco">${cenas.map(cenaHTML).join('\n')}<div class="marca">THE SUMMIT</div><div id="cap"></div></div>
<div id="leg"></div><div id="pe">thesummitbrasil.com.br</div>
<script>${JS}</script></body></html>`;
}
