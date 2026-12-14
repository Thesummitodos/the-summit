// LOUSA DO VÍDEO (15/12/2026, pedido do Henrique: "não pode parecer slide passando de baixo para cima"):
// o vídeo inteiro é UMA folha creme enorme, dividida em quadros. Cada cena desenha coisas num quadro (fotos que pousam
// como polaroides, retratos, bonecos de palito, ícones, números, setas ligando tudo) e nada some: a câmera passeia de
// um quadro para o vizinho, se aproxima ou se afasta conforme o desenho cresce e, no fecho, mostra a lousa inteira.
// Quem desenha a página é este arquivo; o movimento (câmera, desenhar, contar, andar) está em lousa-runtime.js.
// Paleta do The Summit: creme #F2EEE7, preto #191612, vermelho #B3321F, dourado #E2A23B, verde #2F6B3A,
// cinza #5E574F, bege #D6CDBF, linha #D9D2C5. PT Serif nos números e títulos, PT Sans Narrow nas palavras.

import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { icone, bonecoSVG, BONECO_JS, temIcone, iconeTexto, ICONES_COM_TEXTO, personagemSVG } from './icones.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));

// ------------------------------------------------------------ geometria da lousa
// altura/largura de um JPEG ou PNG em data URL (lê o cabeçalho, sem decodificar a imagem)
function proporcao(dataUrl = '') {
  try {
    const b = Buffer.from(String(dataUrl).split(',')[1] || '', 'base64');
    if (b[0] === 0x89 && b[1] === 0x50) return b.readUInt32BE(20) / b.readUInt32BE(16);
    for (let k = 2; k < b.length - 9; ) {
      if (b[k] !== 0xff) { k++; continue; }
      const m = b[k + 1];
      if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return b.readUInt16BE(k + 5) / b.readUInt16BE(k + 7);
      k += 2 + b.readUInt16BE(k + 2);
    }
  } catch {}
  return 1;
}

export const QW = 1600, QH = 900; // um quadro
const GX = 300, GY = 260; // espaço entre quadros
export const POR_LINHA = 4; // quadros em zigue-zague: 4 para a direita, desce, 4 para a esquerda, desce...
// onde cada coisa fica dentro do quadro (centro do elemento)
export const ONDE = {
  esq_alto: [330, 230], alto: [800, 230], dir_alto: [1270, 230],
  esq: [330, 460], centro: [800, 460], dir: [1270, 460],
  esq_baixo: [330, 690], baixo: [800, 690], dir_baixo: [1270, 690],
};
export function origemQuadro(k) {
  const lin = Math.floor(k / POR_LINHA), c = k % POR_LINHA;
  const col = lin % 2 ? POR_LINHA - 1 - c : c;
  return [col * (QW + GX), lin * (QH + GY)];
}

// tamanho aproximado de cada elemento (largura x altura, com o rótulo), para conferir se dois se encostam
const TAM = { p: 0, m: 1, g: 2 };
export function caixa(e) {
  const k = TAM[e.tam] ?? 1;
  const rot = e.rotulo ? 56 : 0;
  if (e.foto) { const w = [300, 430, 620][k]; return [w + 30, w * 0.66 + 90]; }
  if (e.rosto) { const d = [170, 230, 310][k]; return [d + 20, d + 20 + rot]; }
  if (e.boneco || e.personagem) { const d = [160, 230, 310][k]; return [d, d + rot]; }
  if (e.icone) { const d = [140, 200, 280][k]; return [d, d + rot]; }
  if (e.texto != null) { const f = [44, 62, 86][k]; const n = String(e.texto).replace(/\*/g, '').length; const w = Math.min([520, 640, 820][k], n * f * 0.5); return [w, f * 1.1 * Math.ceil((n * f * 0.5) / w)]; }
  if (e.numero != null) { const f = [110, 160, 220][k]; return [String(e.numero).length * f * 0.55, f + (e.rotulo ? 60 : 0)]; }
  if (e.grafico) return [[480, 640, 820][k], [300, 380, 460][k]];
  if (e.citacao) return [[480, 600, 760][k], [260, 320, 380][k]];
  return [200, 200];
}

// ------------------------------------------------------------ HTML de cada elemento
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const destaque = (s) => esc(s).replace(/\*([^*]+)\*/g, '<em>$1</em>');
const COR = { vermelho: '#B3321F', verde: '#2F6B3A', dourado: '#E2A23B', cinza: '#5E574F', bege: '#D6CDBF', preto: '#191612' };
// giro "de mão" de cada foto/nota, sempre o mesmo para o mesmo id
const giro = (id) => { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) | 0; return ((Math.abs(h) % 9) - 4) * 0.8; };

function conteudo(e) {
  const k = TAM[e.tam] ?? 1;
  if (e.foto) {
    const w = [300, 430, 620][k];
    if (!e.dataUrl) return { anim: 'desenha', html: icone(e.reserva || 'pin', [140, 200, 280][k]) + (e.legenda ? `<div class="rot">${esc(e.legenda)}</div>` : '') };
    return {
      anim: 'pousa',
      html: `<figure class="pola" style="width:${w + 2 * [12, 16, 22][k]}px;--g:${giro(e.id)}deg;padding:${[12, 16, 22][k]}px"><i class="fita"></i><div class="img" style="width:${w}px;height:${Math.round(w * 0.66)}px;background-image:url(${e.dataUrl});background-position:center ${e.retrato ? '22%' : '45%'}"></div>${e.legenda ? `<figcaption style="font-size:${[24, 30, 38][k]}px">${esc(e.legenda)}</figcaption>` : ''}<small>Imagem: ${esc(e.credito || '')}</small></figure>`,
    };
  }
  if (e.rosto) {
    const d = [170, 230, 310][k];
    if (!e.dataUrl) return { anim: 'desenha', html: personagemSVG({ tam: [160, 230, 310][k], mulher: !!e.mulher }) };
    // retrato de corpo inteiro (bem mais alto que largo): o rosto fica no alto da foto
    const r = proporcao(e.dataUrl);
    const pos = r > 1.75 ? '3%' : r > 1.3 ? '8%' : '22%';
    return { anim: 'rosto', html: `<div class="rosto" style="width:${d}px;height:${d}px"><div class="img" style="background-image:url(${e.dataUrl});background-position:center ${pos}"></div><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="48" pathLength="1"/></svg></div>` };
  }
  if (e.boneco) return { anim: 'desenha', html: bonecoSVG({ pose: e.boneco, item: e.item, cor: COR[e.cor] || '#191612', tam: [160, 230, 310][k], espelhar: !!e.espelhar }) };
  if (e.personagem) return { anim: 'desenha', html: personagemSVG({ tam: [160, 230, 310][k], ...(typeof e.personagem === 'object' ? e.personagem : {}) }) };
  if (e.icone) {
    const d = [140, 200, 280][k];
    const svg = ICONES_COM_TEXTO.includes(e.icone) ? iconeTexto(e.icone, e.texto_icone || e.valor || '', d) : icone(temIcone(e.icone) ? e.icone : 'documento', d);
    return { anim: 'desenha', html: svg };
  }
  if (e.texto != null) return { anim: 'escreve', html: `<div class="txt" style="font-size:${[44, 62, 86][k]}px;max-width:${[520, 640, 820][k]}px">${destaque(e.texto)}</div>` };
  if (e.numero != null) {
    const m = String(e.numero).match(/^(.*?)(\d[\d.]*(?:,\d+)?)(.*)$/);
    const v = m ? Number(m[2].replace(/\.(?=\d{3}\b)/g, '').replace(',', '.')) : '';
    return { anim: 'conta', html: `<div class="num" style="font-size:${[110, 160, 220][k]}px" data-v="${v}" data-dec="${m ? (m[2].split(',')[1] || '').length : 0}" data-pre="${esc(m?.[1] || '')}" data-suf="${esc(m?.[3] || '')}" data-txt="${esc(e.numero)}">${esc(e.numero)}</div>` };
  }
  if (e.grafico) {
    const g = e.grafico, W = [480, 640, 820][k], H = [300, 380, 460][k];
    const ps = g.pontos || [];
    const max = Math.max(...ps.map((p) => +p.valor || 0), 1);
    if (g.tipo === 'linha') {
      const pts = ps.map((p, i) => [40 + (i * (W - 80)) / Math.max(1, ps.length - 1), H - 70 - ((+p.valor || 0) / max) * (H - 140)]);
      return { anim: 'grafico', html: `<svg class="graf" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" style="overflow:visible"><path class="eixo" d="M20 ${H - 50} L${W - 10} ${H - 50}" pathLength="1"/><path class="lin" d="M${pts.map((p) => p.join(' ')).join(' L')}" pathLength="1"/>${pts.map((p, i) => `<g class="gp" data-i="${i}"><circle cx="${p[0]}" cy="${p[1]}" r="10" fill="${i === g.destaque ? '#B3321F' : '#191612'}"/><text x="${p[0]}" y="${p[1] - 22}" class="gv${i === g.destaque ? ' v' : ''}">${esc(ps[i].texto || ps[i].valor)}</text><text x="${p[0]}" y="${H - 14}" class="gr">${esc(ps[i].rotulo || '')}</text></g>`).join('')}</svg>` };
    }
    const bw = Math.min(130, (W - 40) / ps.length - 30);
    return {
      anim: 'grafico',
      html: `<div class="barras" style="width:${W}px;height:${H}px">${ps.map((p, i) => `<div class="bcol" style="width:${bw}px"><b class="${i === g.destaque ? 'v' : ''}">${esc(p.texto || p.valor)}</b><div class="bar" data-i="${i}" style="height:${Math.max(6, ((+p.valor || 0) / max) * (H - 120))}px;background:${COR[p.cor] || (i === g.destaque ? '#B3321F' : '#D6CDBF')}"></div><span>${esc(p.rotulo || '')}</span></div>`).join('')}</div>`,
    };
  }
  if (e.citacao) {
    const c = typeof e.citacao === 'object' ? e.citacao : { texto: e.citacao };
    return { anim: 'pousa', html: `<div class="nota" style="width:${[480, 600, 760][k]}px;--g:${giro(e.id)}deg"><i class="fita"></i><q style="font-size:${[30, 36, 44][k]}px">${esc(c.texto)}</q><cite>${esc(c.autor || '')}</cite></div>` };
  }
  return { anim: 'desenha', html: icone('documento', 160) };
}

function elementoHTML(e) {
  const { anim, html } = conteudo(e);
  const rot = e.rotulo && !(e.foto && !e.dataUrl) ? `<div class="rot">${destaque(e.rotulo)}</div>` : '';
  const bal = e.balao ? `<div class="balao${e.balao.tipo === 'pensa' ? ' pensa' : ''}" data-t="${(+e.balao.t0).toFixed(3)}">${destaque(e.balao.texto)}</div>` : '';
  return `<div class="el" id="el-${esc(e.id)}" data-a="${anim}" data-t="${(+e.t0).toFixed(3)}" style="left:${e.x}px;top:${e.y}px"${e.boneco ? ` data-pose="${esc(e.boneco)}"` : ''}${e.vai ? ` data-vai='${JSON.stringify(e.vai)}'` : ''}><div class="in">${html}${rot}</div>${bal}</div>`;
}

const CSS = `
*{margin:0;padding:0;box-sizing:border-box}
html,body{overflow:hidden;background:#F2EEE7;color:#191612;font-family:'PT Sans Narrow',sans-serif}
#vista{position:absolute;overflow:hidden;background-color:#F2EEE7;background-image:radial-gradient(circle,#DCD4C6 2.2px,transparent 2.6px)}
#mundo{position:absolute;left:0;top:0;transform-origin:0 0;will-change:transform}
.el{position:absolute;transform:translate(-50%,-50%);display:flex;flex-direction:column;align-items:center}
.el .in{display:flex;flex-direction:column;align-items:center;transform-origin:50% 50%}
.el svg.ico{display:block;overflow:visible;filter:drop-shadow(0 8px 8px rgba(25,22,18,.14))}
.rot{margin-top:8px;border:4px solid #191612;background:#F2EEE7;border-radius:40px;padding:3px 20px;font-weight:700;font-size:30px;text-transform:uppercase;white-space:nowrap}
.rot em,.txt em,.balao em{font-style:normal;color:#B3321F}
.pola{position:relative;background:#fff;box-shadow:0 16px 34px rgba(25,22,18,.28);transform:rotate(var(--g))}
.pola .img{background-size:cover;background-color:#D6CDBF}
.pola figcaption{font:italic 400 30px 'PT Serif',serif;text-align:center;margin-top:10px;line-height:1.1}
.pola small{display:block;font-size:15px;color:#5E574F;text-align:right;margin-top:4px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.fita{position:absolute;left:50%;top:-16px;width:120px;height:34px;margin-left:-60px;background:rgba(226,162,59,.55);transform:rotate(-3deg)}
.rosto{position:relative;border-radius:50%}
.rosto .img{position:absolute;inset:10px;border-radius:50%;background-size:cover;background-position:center 22%;box-shadow:0 12px 26px rgba(25,22,18,.3)}
.rosto svg{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.rosto circle{fill:none;stroke:#191612;stroke-width:4}
.txt{font-weight:700;text-transform:uppercase;line-height:1.05;text-align:center;width:max-content}
.num{font-family:'PT Serif',serif;font-weight:700;color:#B3321F;line-height:1;white-space:nowrap;font-variant-numeric:tabular-nums}
.barras{margin-bottom:60px;display:flex;align-items:flex-end;justify-content:center;gap:30px;border-bottom:5px solid #191612;padding-bottom:0;position:relative}
.bcol{display:flex;flex-direction:column;align-items:center;justify-content:flex-end;height:100%;position:relative}
.bcol b{font:700 40px 'PT Serif',serif;margin-bottom:8px}.bcol b.v{color:#B3321F}
.bar{width:100%;border:4px solid #191612;border-bottom:0;transform-origin:bottom}
.bcol span{position:absolute;top:100%;margin-top:10px;font-weight:700;font-size:26px;text-transform:uppercase;text-align:center;width:160px;line-height:1.05}
.graf .eixo{stroke:#191612;stroke-width:5;fill:none}.graf .lin{stroke:#B3321F;stroke-width:7;fill:none;stroke-linecap:round;stroke-linejoin:round}
.graf text{font:700 34px 'PT Serif',serif;text-anchor:middle;fill:#191612}.graf .gv.v{fill:#B3321F}.graf .gr{font:700 24px 'PT Sans Narrow',sans-serif;text-transform:uppercase}
.nota{position:relative;background:#fff9f0;border:4px solid #191612;padding:34px 34px 24px;box-shadow:0 14px 28px rgba(25,22,18,.2);transform:rotate(var(--g))}
.nota q{display:block;font-family:'PT Serif',serif;font-style:italic;line-height:1.3}
.nota cite{display:block;margin-top:14px;font-weight:700;font-size:26px;font-style:normal;color:#5E574F;text-transform:uppercase}
.balao{position:absolute;bottom:100%;left:50%;margin-bottom:14px;transform:translateX(-50%);min-width:220px;max-width:360px;background:#fff9f0;border:4px solid #191612;border-radius:26px;padding:12px 18px;text-align:center;font-weight:700;font-size:32px;line-height:1.08;text-transform:uppercase;transform-origin:50% 120%}
.balao::after{content:'';position:absolute;left:46%;bottom:-24px;border:12px solid transparent;border-top:14px solid #191612}
.balao.pensa{border-radius:60px;border-style:dashed}
#tracos{position:absolute;left:0;top:0;overflow:visible;width:1px;height:1px}
#tracos path{fill:none;stroke-linecap:round;stroke-linejoin:round}
#tracos .srot{font:700 30px 'PT Sans Narrow',sans-serif;text-anchor:middle;text-transform:uppercase;paint-order:stroke;stroke:#F2EEE7;stroke-width:12px;stroke-linejoin:round}
#cap{position:absolute;left:56px;top:30px;z-index:6;font:400 52px/1.1 'PT Serif',serif;color:#191612;background:rgba(242,238,231,.9);padding:4px 14px 8px;border-radius:8px}
#cap u{text-decoration:none;background:linear-gradient(#B3321F,#B3321F) no-repeat 0 100%/var(--sub,0%) 5px;padding-bottom:6px}
.marca{position:absolute;right:40px;top:30px;z-index:6;font:700 30px 'PT Serif',serif;letter-spacing:4px;color:#191612;background:rgba(242,238,231,.9);padding:4px 12px}
#abre{position:absolute;inset:0;z-index:9;background:#F2EEE7;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px}
#abre .lg{font:700 120px/1 'PT Serif',serif;letter-spacing:10px}#abre .ri{width:520px;height:10px;background:#B3321F;transform-origin:left}
#abre .ed{font-weight:700;font-size:44px;color:#B3321F;text-transform:uppercase;letter-spacing:4px}
#fim{position:absolute;z-index:8;left:50%;top:50%;transform:translate(-50%,-50%);background:#F2EEE7;border:6px solid #191612;box-shadow:0 24px 60px rgba(25,22,18,.3);padding:40px 70px;text-align:center;opacity:0}
#fim .lg{font:700 70px/1 'PT Serif',serif;letter-spacing:8px}#fim h2{font-weight:700;font-size:64px;text-transform:uppercase;margin-top:18px}#fim h2 em{font-style:normal;color:#B3321F}
#fim .site{font:700 50px 'PT Serif',serif;color:#B3321F;margin-top:12px}
#topo,#leg,#pe{display:none}
.vert #cap,.vert .marca{display:none}
.vert #topo{display:block;position:absolute;left:0;right:0;top:0;padding:70px 60px 0;text-align:center}
.vert #topo .bar{position:absolute;left:0;right:0;top:0;height:16px;background:#191612}
.vert #topo .lg{font:700 56px 'PT Serif',serif;letter-spacing:8px}
.vert #topo .ed{font-weight:700;font-size:36px;color:#B3321F;text-transform:uppercase;letter-spacing:3px;margin-top:14px}
.vert #topo h1{font:700 56px/1.1 'PT Serif',serif;margin-top:20px}
.vert #vista{box-shadow:inset 0 3px 0 #D9D2C5,inset 0 -3px 0 #D9D2C5}
.vert #leg{display:block;position:absolute;left:60px;right:60px;top:1310px;text-align:center;font-weight:700;font-size:68px;line-height:1.12;text-transform:uppercase}
.vert #leg b{color:#B3321F}
.vert #pe{display:block;position:absolute;left:0;right:0;bottom:140px;text-align:center;font:700 34px 'PT Serif',serif;color:#5E574F}
.vert #fim{padding:30px 40px}.vert #fim h2{font-size:56px}.vert #fim .lg{font-size:54px;letter-spacing:5px;white-space:nowrap}
`;

// itens: elementos já com x, y (na lousa) e t0 (segundos); setas, marcas e câmeras com t0; cenas com ini/dur/leg/cap
export function paginaLousa(L, { formato = 'deitado', manchete = '', editoria = '' } = {}) {
  const empe = formato === 'empe';
  const W = empe ? 1080 : 1920, H = empe ? 1920 : 1080;
  // a "janela" da câmera (onde a lousa aparece) e a área útil para enquadrar o desenho
  const vista = empe ? { x: 0, y: 400, w: 1080, h: 860 } : { x: 0, y: 0, w: 1920, h: 1080 };
  const util = empe ? { x: 30, y: 30, w: 1020, h: 800 } : { x: 70, y: 110, w: 1780, h: 930 };
  const dados = {
    vista, util, empe,
    cenas: L.cenas.map((c) => ({ ini: +c.ini.toFixed(3), dur: +c.dur.toFixed(3), cap: c.capitulo || '', leg: c.legenda || [], cam: c.cam })),
    setas: L.setas, marcas: L.marcas, abertura: L.abertura || 0, fecho: L.fecho || null, total: L.total,
  };
  const fluxos = [...new Set(L.setas.map((s) => s.fluxo).filter(Boolean))];
  const fichas = fluxos.map((f) => `<symbol id="fx-${esc(f)}" viewBox="0 0 120 120">${icone(temIcone(f) ? f : 'moeda', 120).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</symbol>`).join('');
  const json = JSON.stringify(dados).replace(/</g, '\\u003c');
  return `<!doctype html><html><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@400;700&family=PT+Serif:ital,wght@0,400;0,700;1,400&display=block" rel="stylesheet">
<style>${CSS}body{width:${W}px;height:${H}px;position:relative}#vista{left:${vista.x}px;top:${vista.y}px;width:${vista.w}px;height:${vista.h}px}</style></head>
<body class="${empe ? 'vert' : ''}">
<div id="topo"><div class="bar"></div><div class="lg">THE SUMMIT</div><div class="ed">${esc(editoria)}</div><h1>${esc(manchete)}</h1></div>
<div id="vista"><div id="mundo"><svg id="tracos"><defs>${fichas}</defs></svg>${L.elementos.map(elementoHTML).join('\n')}</div>
${empe ? '' : '<div id="cap"></div><div class="marca">THE SUMMIT</div>'}
<div id="fim"><div class="lg">THE SUMMIT</div><h2>${destaque(L.fecho?.texto || '')}</h2><div class="site">${esc(L.fecho?.apoio || '')}</div></div>
${L.abertura ? `<div id="abre"><div class="lg">THE SUMMIT</div><div class="ri"></div><div class="ed">${esc(editoria)}</div></div>` : ''}</div>
<div id="leg"></div><div id="pe">thesummitbrasil.com.br</div>
<script>const DADOS=${json};
${BONECO_JS}
${readFileSync(join(AQUI, 'lousa-runtime.js'), 'utf8')}</script></body></html>`;
}
