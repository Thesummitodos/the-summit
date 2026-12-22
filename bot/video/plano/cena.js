// DESENHO DAS CENAS (roda no navegador): recebe DADOS (feito pelo plano.mjs) e desenha o quadro do instante t.
// Formatos: deitado (1920x1080, YouTube) e em pé (1080x1920, Short e Reel). Peças em pecas.js.
const { W, H, empe, cenas: CN, boca: BOCA } = DADOS;
const LETRA = 0.64;
const esc = (x = '') => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const semAst = (x = '') => String(x).replace(/\*/g, '');
const largura = (s, tam) => semAst(s).length * tam * LETRA;
function quebra(s, max) { const out = []; let l = ''; for (const w of String(s).split(/\s+/)) { if (l && semAst(l + ' ' + w).length > max) { out.push(l); l = w; } else l = l ? `${l} ${w}` : w; } if (l) out.push(l); return out; }
const pinta = (s) => { let on = false; return String(s).split('*').map((p, i) => { on = i % 2 === 1; return on ? `<tspan fill="${C.coral}">${esc(p)}</tspan>` : esc(p); }).join(''); };
const linhas = (ls, y, tam, cor, contorno = true, pula2 = 1.15) => ls.map((l, i) => (contorno ? contornado(0, y + i * tam * pula2, pinta(l), tam, cor) : txt(0, y + i * tam * pula2, pinta(l), tam, cor))).join('');

// ---------------------------------------------------------------- cenários
const chaoY = empe ? 1500 : 850; // linha do chão
const X0 = -400, LG = W + 800;
const faixa = (y, h, cor) => ret(X0, y, LG, h, cor);
const casaFundo = (x, y, larg, alt, cor) => ret(x, y - alt, larg, alt, cor, 6);
const cidade = (cor) => [0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => casaFundo(X0 + 60 + (i * LG) / 10, chaoY - 90, LG / 13, [260, 400, 310, 470, 280, 360, 520, 300, 430, 340][i] * (empe ? 1.2 : 0.8), cor)).join('');
const morros = (cor, dy = 0) => `<path d="M${X0} ${chaoY - 130 + dy}Q${W * 0.1} ${chaoY - 270 + dy} ${W * 0.35} ${chaoY - 150 + dy}T${W * 0.8} ${chaoY - 180 + dy}T${W + 400} ${chaoY - 140 + dy}V${chaoY + 20}H${X0}Z" fill="${cor}"/>`;
const ceuNuvem = (t) => ret(X0, -400, LG, H + 800, C.ceu) + [[0.12, 0.13, 1], [0.6, 0.2, 1.3], [0.95, 0.1, 0.9]].map(([x, y, s]) => `<ellipse cx="${W * x + t * 9}" cy="${H * y}" rx="${140 * s}" ry="${28 * s}" fill="#fff" opacity=".6"/>`).join('');
const salaBase = (parede, piso, piso2) => ret(X0, -400, LG, H + 800, parede) + faixa(chaoY - 60, 26, C.rodape) + faixa(chaoY - 34, H, piso) + [40, 120, 220, 340].map((d) => faixa(chaoY + d, 6, piso2)).join('');
const quadroP = (x, y, s) => g(x, y, s, `${ret(-90, -66, 180, 132, '#B98D5E', 8)}${ret(-76, -52, 152, 104, C.ceu)}<path d="M-76 52L-20 -20L16 20L36 -4L76 52Z" fill="${C.mato2}"/>`);
const estante = (x, y, s) => g(x, y, s, `${ret(-150, -520, 300, 520, '#8E6A44', 8)}${[0, 1, 2, 3].map((i) => ret(-132, -500 + i * 124, 264, 104, '#6F5133') + [0, 1, 2, 3, 4, 5, 6].map((k) => ret(-124 + k * 36, -482 + i * 124 + ((k * 7 + i * 5) % 4) * 7, 27, 86 - ((k * 7 + i * 5) % 4) * 7, ['#B3321F', '#E2A23B', '#2F6B3A', '#EADFCB', '#3E6F8E'][(k * 3 + i) % 5], 2)).join('')).join('')}`);
const colunas = (cor, cor2) => [0.02, 0.24, 0.5, 0.76, 0.98].map((x) => ret(W * x - 44, -100, 88, chaoY + 60, cor) + ret(W * x - 60, chaoY - 96, 120, 40, cor2) + [-22, 0, 22].map((d) => ret(W * x + d - 3, -100, 6, chaoY, cor2)).join('')).join('');
const k0 = empe ? 1 : 0.95;
const CENARIOS = {
  planta: () => { let s = ret(X0, -400, LG, H + 800, C.planta); for (let x = X0; x < W + 400; x += 90) s += `<path d="M${x} -400V${H + 400}" stroke="${C.grade}" stroke-width="${(x - X0) % 270 ? 2 : 4}"/>`; for (let y = -400; y < H + 400; y += 90) s += `<path d="M${X0} ${y}H${W + 400}" stroke="${C.grade}" stroke-width="${(y + 400) % 270 ? 2 : 4}"/>`; return s; },
  sala: () => salaBase(C.parede, C.piso, C.piso2) + janela(W * 0.76, chaoY - (empe ? 760 : 500), k0) + quadroP(W * 0.2, chaoY - (empe ? 820 : 560), 1),
  escritorio: () => salaBase('#DDE3DA', '#A98B68', '#977A58') + estante(W * 0.12, chaoY - 40, empe ? 1.25 : 1) + janela(W * 0.8, chaoY - (empe ? 780 : 510), k0),
  rua: (t) => ceuNuvem(t) + cidade('#BCD6C9') + morros(C.mato) + faixa(chaoY - 40, 110, '#D9CFBE') + faixa(chaoY + 70, H, '#6C6A6C') + [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => ret(X0 + i * 330, chaoY + 165, 170, 14, '#EFE3C4', 4)).join(''),
  campo: (t) => ceuNuvem(t) + g(W * 0.84, H * 0.15, 1, cir(0, 0, 74, C.ouro2) + [...Array(10)].map((_, i) => `<path d="M0 -96V-128" stroke="${C.ouro}" stroke-width="13" stroke-linecap="round" transform="rotate(${i * 36 + t * 6})"/>`).join('')) + morros(C.mato2, -70) + morros(C.mato) + faixa(chaoY - 30, H, '#B9D29B') + [0, 1, 2, 3, 4].map((i) => faixa(chaoY + 60 + i * 80, 10, '#A6C286')).join(''),
  comercio: (t) => ceuNuvem(t) + cidade('#C9DDD1') + [0, 1, 2, 3, 4].map((i) => { const x = X0 + 40 + (i * LG) / 5, l = LG / 5 - 30, y = chaoY - 40, h = empe ? 560 : 430; return ret(x, y - h, l, h, ['#EFD9B4', '#E3C9A8', '#EAD9C4'][i % 3], 6) + ret(x + 30, y - h * 0.55, l * 0.4, h * 0.38, '#BFE3E0', 4) + ret(x + l * 0.62, y - h * 0.6, l * 0.24, h * 0.6, '#8E6A44', 4) + [0, 1, 2, 3, 4, 5].map((k) => `<path d="M${x + (k * l) / 6} ${y - h * 0.8}h${l / 6}v40a${l / 12} 28 0 0 1 ${-l / 6} 0Z" fill="${k % 2 ? C.creme : i % 2 ? C.verde : C.verm}"/>`).join(''); }).join('') + faixa(chaoY - 40, 110, '#D9CFBE') + faixa(chaoY + 70, H, '#6C6A6C'),
  congresso: (t) => ceuNuvem(t) + g(W / 2, chaoY - 40, empe ? 1.15 : 1.05, `${ret(-34, -520, 58, 430, '#F6F3EC')}${ret(36, -520, 58, 430, '#E6E0D4')}${ret(-10, -330, 60, 26, '#E6E0D4')}${ret(-560, -96, 1180, 96, '#F6F3EC')}${[...Array(18)].map((_, i) => ret(-540 + i * 64, -76, 44, 60, '#9DBDB8', 3)).join('')}<path d="M-430 -96a150 74 0 0 1 300 0Z" fill="#F6F3EC"/><path d="M190 -160h320a160 66 0 0 1 -320 0Z" fill="#E6E0D4"/>`) + faixa(chaoY - 40, H, '#B9D29B') + faixa(chaoY + 90, 60, '#D9CFBE'),
  tribunal: () => ret(X0, -400, LG, H + 800, '#E6DAC6') + colunas('#F3EADB', '#D8C9AF') + faixa(chaoY - 60, 26, '#B79F7C') + faixa(chaoY - 34, H, '#8E5F42') + [60, 170, 300].map((d) => faixa(chaoY + d, 6, '#7B4F35')).join(''),
  hospital: () => salaBase('#DCECE7', '#C6D8D3', '#B2C8C2') + faixa(chaoY - 330, 20, '#A9CFC4') + g(W * 0.8, chaoY - (empe ? 830 : 560), 1, `${ret(-86, -86, 172, 172, '#fff', 20)}${ret(-20, -58, 40, 116, C.coral, 5)}${ret(-58, -20, 116, 40, C.coral, 5)}`) + janela(W * 0.2, chaoY - (empe ? 760 : 520), k0 * 0.9),
  escola: () => salaBase('#EFE3C8', '#C39A68', '#B08855') + g(W * 0.5, chaoY - (empe ? 760 : 510), empe ? 1 : 1.15, `${ret(-430, -190, 860, 380, '#8E6A44', 12)}${ret(-410, -170, 820, 340, '#28584A', 4)}${tra('M-340 -90h180M-340 -40h110M180 -90l40 80l40 -80M-60 70h260', '#CFE3D3', 7, 'opacity=".55"')}`),
  igreja: () => ret(X0, -400, LG, H + 800, '#D9CBB6') + [0.14, 0.5, 0.86].map((x, i) => g(W * x, chaoY - (empe ? 760 : 500), empe ? 1.05 : 1, `<path d="M-90 220V-80a90 130 0 0 1 180 0V220Z" fill="#8E6A44"/><path d="M-72 204V-78a72 112 0 0 1 144 0V204Z" fill="${['#9CC9C4', '#F0CF86', '#9CC9C4'][i]}"/>${tra('M0 -186V204M-72 20H72M-72 -80H72', '#8E6A44', 8)}`)).join('') + faixa(chaoY - 60, 26, '#A78D6B') + faixa(chaoY - 34, H, '#9A6E4B'),
};

// ---------------------------------------------------------------- elementos
const POSE = { parado: 'parado', andando: 'parado', apontando: 'aponta', pensando: 'pensa', comemorando: 'festa', preocupado: 'duvida', mao_na_cabeca: 'cabeca', empurrando: 'aponta', carregando: 'segura', segurando: 'segura', acenando: 'tchau', explicando: 'explica' };
const CARA = { preocupado: 'triste', mao_na_cabeca: 'susto', pensando: 'pensa', empurrando: 'serio' };
const LABEL = 40;
const ehGente = (e) => Boolean(e.boneco || e.personagem || ['pessoa', 'trabalhador'].includes(e.icone));
const adesivo = (n, s, k = 1) => { const x = DADOS.icones[n] || DADOS.icones.documento; return `<g transform="scale(${s}) translate(-60 -60)"><g class="ad">${x}</g>${x}</g>`; };
const cartao = (w, h, f = C.creme) => ret(-w / 2, -h / 2, w, h, f, 16, `stroke="${C.tinta}" stroke-width="7"`);
const ajusta = (s, max, w) => Math.min(max, w / Math.max(1, semAst(s).length * LETRA));
const TROCA = { loja: (a, e) => loja(0, 170, 0.6, { nome: nomeLoja(e) ? esc(semAst(e.rotulo).toUpperCase()) : 'LOJA' }), moeda: (a) => moeda(0, 0, 130, Math.cos(Math.min(a, 1.4) * 9) * 0.25 + 0.75), moedas: () => moeda(-60, 40, 95) + moeda(66, -36, 95), grupo: () => g(0, 10, 1.85, gente(0, 0, 1)),
  loja_fechada: (a, e) => { const k = lim((a - 0.45) / 0.5) ** 2; return loja(a > 0.95 ? Math.sin(a * 60) * 5 * Math.exp(-(a - 0.95) * 9) : 0, 170, 0.6, { nome: nomeLoja(e) ? esc(semAst(e.rotulo).toUpperCase()) : 'LOJA', porta: k, escura: k >= 1 }) + g(0, 60, pula(a, 1.1), `${ret(-120, -42, 240, 84, C.creme, 10, `stroke="${C.tinta}" stroke-width="6"`)}${txt(0, 15, 'FECHADA', 42, C.verm)}`, -5); },
  geladeira: () => geladeira(0, 310, 1), carne: () => carne(0, 0, 1, -4), recibo: () => recibo(0, 0, 1.15, 4), pote_dinheiro: (a) => pote(a),
  inscrever: () => `${ret(-230, -62, 460, 124, C.coral, 62, 'stroke="#fff" stroke-width="10"')}${txt(0, 18, 'INSCREVA-SE', 52, '#fff')}`, relogio: (a) => `${cir(0, 0, 138, C.creme, `stroke="${C.ouro}" stroke-width="18"`)}${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => `<rect x="-4" y="-116" width="8" height="${i % 2 ? 12 : 24}" fill="${C.tinta}" transform="rotate(${i * 45})"/>`).join('')}<g transform="rotate(${a * 150})">${tra('M0 0V-88', C.tinta, 11)}</g><g transform="rotate(${60 + a * 14})">${tra('M0 0V-56', C.verm, 14)}</g>${cir(0, 0, 12, C.tinta)}` };
function comTexto(e) { const x = String(e.texto_icone || ''), tipo = e.icone;
  if (tipo === 'folhinha') { const [a, b] = x.split('|').map((y) => y.trim()), num = b || a; return { w: 270, h: 290, d: () => `${cartao(262, 280)}<path d="M-131 -62V-124a16 16 0 0 1 16 -16H115a16 16 0 0 1 16 16V-62Z" fill="${C.verm}" stroke="${C.tinta}" stroke-width="7"/>${tra('M-66 -164v44M66 -164v44', C.tinta, 13)}${txt(0, -82, esc((b ? a : 'ANO').toUpperCase()), ajusta(b ? a : 'ANO', 46, 210), '#fff')}${txt(0, 72, esc(num), ajusta(num, 128, 226), C.tinta)}` }; }
  const ls = quebra(x.toUpperCase(), 14), n = Math.max(...ls.map((l) => l.length), 3), f = 58, w = n * f * LETRA + 90, h = ls.length * f * 1.12 + 62, tl = (cor) => ls.map((l, i) => txt(tipo === 'etiqueta' ? -14 : 0, (i - (ls.length - 1) / 2) * f * 1.12 + f * 0.36, esc(l), f, cor)).join('');
  if (tipo === 'carimbo') return { w: w + 30, h: h + 60, carimbo: 1, d: () => `<g transform="rotate(-7)">${ret(-w / 2, -h / 2, w, h, C.creme, 14, `stroke="${C.coral}" stroke-width="12"`)}${tl(C.verm)}</g>` };
  if (tipo === 'etiqueta') return { w: w + 60, h, d: () => `<path d="M${-w / 2} ${-h / 2}H${w / 2 - 6}L${w / 2 + 46} 0L${w / 2 - 6} ${h / 2}H${-w / 2}Z" fill="${C.ouro2}" stroke="${C.tinta}" stroke-width="7" stroke-linejoin="round"/>${cir(w / 2 + 8, 0, 9, C.tinta)}${tl(C.tinta)}` };
  if (tipo === 'placa') return { w, h: h + 110, d: () => `${ret(-9, 0, 18, h / 2 + 60, '#8E6A44')}<g transform="translate(0 -50)">${ret(-w / 2, -h / 2, w, h, C.verde, 14, 'stroke="#fff" stroke-width="8"')}${tl('#fff')}</g>` };
  return { w, h, d: () => cartao(w, h) + tl(C.tinta) }; }
function contaAte(s, k) { const m = String(s).match(/\d[\d.]*(,\d+)?/); if (!m || k >= 1 || /^(19|20)\d\d$/.test(m[0]) || (String(s).match(/\d[\d.,]*/g) || []).length > 1) return s; const dec = (m[1] || '').length ? m[1].length - 1 : 0, v = parseFloat(m[0].replace(/\./g, '').replace(',', '.')) * k; return s.replace(m[0], v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec, useGrouping: m[0].includes('.') })); }
// medida natural (w x h, centro em 0,0) e desenho de cada elemento; a = segundos desde que ele entrou
function peca(e) {
  if (e.foto && e.fid) { const h = 390; return { w: 620, h: h + 92, giro: ((semente(e.id) % 7) - 3) * 0.8, d: () => `${ret(-304, -h / 2 - 40, 608, h + 88, '#000', 6, 'opacity=".18" transform="translate(9 11)"')}${ret(-304, -h / 2 - 40, 608, h + 88, '#fff', 6)}<svg x="-284" y="${-h / 2 - 20}" width="568" height="${h - 20}" viewBox="0 0 568 ${h - 20}"><use href="#${e.fid}" width="568" height="${h - 20}"/></svg>${e.legenda ? `<text x="-280" y="${h / 2 + 24}" font-size="${Math.min(34, 330 / (semAst(e.legenda).length * LETRA))}" font-weight="800" fill="${C.tinta}">${esc(semAst(e.legenda))}</text>` : ''}<text x="284" y="${h / 2 + 24}" text-anchor="end" font-size="15" class="mono" fill="#5E574F">${esc(('Imagem: ' + (e.credito || 'Wikimedia Commons')).slice(0, 36))}</text>` }; }
  if (e.rosto && e.fid) return { w: 330, h: 330, d: () => `${cir(6, 10, 160, '#000', 'opacity=".2"')}${cir(0, 0, 160, C.ouro)}${cir(0, 0, 147, '#fff')}<svg x="-140" y="-140" width="280" height="280" viewBox="0 0 280 280"><use href="#${e.fid}"/></svg>` };
  if (e.numero != null) { const s = String(e.numero), f = 150; return { w: Math.max(260, largura(s, f)), h: 170, d: (a) => contornado(0, 54, esc(contaAte(s, lim(a / 0.6) ** 0.6)), f, C.ouro2) }; }
  if (e.texto != null) { const ls = quebra(e.texto, 13), f = 96; return { w: Math.max(...ls.map((l) => largura(l, f))) + 20, h: ls.length * f * 1.15 + 10, d: () => linhas(ls, -((ls.length - 1) * f * 1.15) / 2 + f * 0.36, f, '#fff') }; }
  if (e.citacao) { const ls = quebra(`“${semAst(e.citacao.texto)}”`, 27), f = 42, w = 800, h = ls.length * f * 1.3 + 160, au = quebra(e.citacao.autor || '', 38).slice(0, 2); return { w, h, d: () => `${ret(-w / 2 + 10, -h / 2 + 12, w, h, '#000', 18, 'opacity=".18"')}${ret(-w / 2, -h / 2, w, h, C.creme, 18)}${ret(-w / 2, -h / 2, 18, h, C.coral, 8)}${ls.map((l, i) => txt(0, -h / 2 + 76 + i * f * 1.3, esc(l), f, C.tinta)).join('')}${au.map((l, i) => txt(0, h / 2 - 26 - (au.length - 1 - i) * 34, esc(l), 28, C.verm)).join('')}` }; }
  if (e.grafico) { const ps = e.grafico.pontos || [], n = ps.length, w = Math.max(560, Math.min(980, n * 190)), h = 480, max = Math.max(...ps.map((p) => Math.abs(+p.valor || 0)), 1e-9), dq = e.grafico.destaque, passo = w / n, x = (i) => -w / 2 + passo * (i + 0.5), alt = 330, base = h / 2 - 62;
    const rots = ps.map((p, i) => { const s = String(p.rotulo ?? ''); return contornado(x(i), base + 48, esc(s), Math.min(34, (passo * 0.97) / (Math.max(3, s.length) * LETRA)), '#fff'); }).join('');
    const val = (p, i, y, op) => g(x(i), y, op, contornado(0, 0, esc(p.texto ?? p.valor), Math.min(42, (passo * 0.97) / (Math.max(3, String(p.texto ?? p.valor).length) * LETRA)), i === dq ? C.coral : C.ouro2));
    if (e.grafico.tipo === 'linha') { const y = (p) => base - 30 - ((+p.valor || 0) / max) * (alt - 40); return { w, h, d: (a) => traca(`M${-w / 2} ${base}H${w / 2}`, '#fff', 8, pro(a, 0, 0.3)) + traca(ps.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p)}`).join(''), C.coral, 15, pro(a, 0.2, 1.1)) + ps.map((p, i) => { const k = pro(a, 0.2 + (i / n) * 1.1, 0.25); return g(x(i), y(p), k, cir(0, 0, 15, '#fff')) + val(p, i, y(p) - 34, k); }).join('') + rots }; }
    return { w, h, d: (a) => ps.map((p, i) => { const k = pro(a, 0.15 + i * 0.18, 0.7), hh = Math.max(8, (Math.abs(+p.valor || 0) / max) * alt * k), l = Math.min(150, passo * 0.62); return ret(x(i) - l / 2, base - hh, l, hh, i === dq ? C.coral : C.ouro, 8) + val(p, i, base - hh - 20, k); }).join('') + traca(`M${-w / 2} ${base}H${w / 2}`, '#fff', 8, pro(a, 0, 0.3)) + rots }; }
  if (e.icone && DADOS.comTexto.includes(e.icone)) return comTexto(e);
  if (e.icone && TROCA[e.icone]) { const largo = { inscrever: [480, 150], loja: [440, 360], loja_fechada: [440, 360], geladeira: [300, 630], carne: [430, 310], recibo: [200, 310], pote_dinheiro: [560, 700], grupo: [370, 270] }[e.icone] || [300, 300]; return { w: largo[0], h: largo[1], d: (a) => TROCA[e.icone](a, e) }; }
  const n = e.icone || e.reserva || (e.foto ? 'pin' : 'documento'), vivo = ['alerta', 'megafone', 'martelo', 'fogo', 'coracao'].includes(n);
  return { w: 290, h: 290, d: (a) => `<g transform="rotate(${vivo ? Math.sin(a * 9) * 6 * Math.exp(-a * 0.8) : 0}) translate(0 ${Math.sin(a * 2) * 4})">${adesivo(n, 2.45)}</g>` };
}
const nomeLoja = (e) => /^loja/.test(e.icone || '') && /^[A-ZÀ-Ú]/.test(e.rotulo || '') && e.rotulo.length <= 14;
const rotuloDe = (e) => (nomeLoja(e) ? '' : e.foto && e.fid ? e.rotulo || '' : e.rotulo || (e.foto ? e.legenda : '') || (e.rosto ? e.rosto : ''));

// ---------------------------------------------------------------- posição: decide onde fica cada coisa, sem encostar
const ORD = { esq: 0, centro: 1, dir: 2, alto: 1, baixo: 1, esq_alto: 0, dir_alto: 2, esq_baixo: 0, dir_baixo: 2 };
const ORDY = { alto: 0, esq_alto: 0, dir_alto: 0, esq: 1, centro: 1, dir: 1, baixo: 2, esq_baixo: 2, dir_baixo: 2 };
const TAM = { p: 0.78, m: 1, g: 1.25 };
const LEGY = empe ? 1500 : 1000, TOPO = empe ? 330 : 165, FUNDO = empe ? 1380 : 890;
function encaixa(e, x, y, w, h) { const p = peca(e), rot = rotuloDe(e), extra = rot ? 58 : 0, balao = e.balao ? 130 : 0; const s = Math.min(w / p.w, (h - extra - balao) / p.h, (empe ? 1.45 : 1.3) * (TAM[e.tam] || 1)); return { e, p, s, x, y: y - extra / 2 + balao / 2, w: p.w * s, h: p.h * s, rot, larg: w }; }
function posiciona(c) {
  const vis = c.els, gente = vis.filter(ehGente), obj = vis.filter((e) => !ehGente(e)), out = [], chave = (e) => ORD[e.onde] ?? 1;
  const poeGente = (e, x, pes, alt) => { const s = alt / 700; out.push({ e, gente: 1, s, x, y: pes - 350 * s, pes, w: 230 * s, h: 690 * s, rot: rotuloDe(e) }); };
  if (empe) {
    const m = 60, uw = W - 2 * m, temG = gente.length, altG = temG === 1 ? (obj.length ? (obj.length > 2 ? 740 : 900) : 1180) : obj.length > 2 ? 640 : 760, fim = !temG ? FUNDO : 1725 - altG - (gente.some((e) => e.balao) ? 190 : 30);
    const n = obj.length, ordem = [...obj].sort((a, b) => (ORDY[a.onde] ?? 1) - (ORDY[b.onde] ?? 1) || chave(a) - chave(b)), larga = (e) => e.foto || e.grafico || e.citacao || peca(e).w > 560;
    const lin = []; for (const e of ordem) { const u = lin.at(-1); if (u && u.length === 1 && !(n <= 2 && !temG) && !(larga(e) && larga(u[0]) && n <= 3 && !temG)) u.push(e); else lin.push([e]); }
    const hh = (fim - TOPO) / Math.max(1, lin.length);
    lin.forEach((l, i) => { l.sort((a, b) => chave(a) - chave(b)); const pw = l.map((e) => peca(e).w * (TAM[e.tam] || 1)), tot = pw.reduce((a, b) => a + b, 0), util = uw - 60 * (l.length - 1); let x = m; l.forEach((e, j) => { const w = l.length > 1 ? Math.max(util * 0.34, Math.min(util * 0.66, (util * pw[j]) / tot)) : util; out.push(encaixa(e, x + w / 2, TOPO + hh * (i + 0.5), w, hh - 60)); x += w + 60; }); });
    gente.sort((a, b) => chave(a) - chave(b)).forEach((e, i) => { const s1 = temG === 1; poeGente(e, s1 ? W / 2 : W * ((i + 0.5) / temG), s1 && !obj.length ? 1790 : 1725, altG); });
  } else {
    const cols = []; const ordem = [...vis].sort((a, b) => chave(a) - chave(b) || (ORDY[a.onde] ?? 1) - (ORDY[b.onde] ?? 1)); let nObj = obj.length; const maxCol = 4, livres = Math.max(1, maxCol - gente.length);
    let empilha = Math.max(0, nObj - livres);
    for (const e of ordem) { const u = cols.at(-1); if (!ehGente(e) && u && !u.g && u.l.length < 2 && empilha > 0) { u.l.push(e); empilha--; } else cols.push({ g: ehGente(e), l: [e] }); }
    if (empilha > 0) for (let i = cols.length - 1; i > 0 && empilha > 0; i--) { if (cols[i].g || cols[i].l.length > 1) continue; const a = cols.slice(0, i).find((c2) => !c2.g && c2.l.length < 2); if (a) { a.l.push(...cols[i].l); cols.splice(i, 1); empilha--; } }
    const gap = 90, m = 70, peso = cols.map((c2) => (c2.g ? 330 : Math.max(...c2.l.map((e) => Math.max(300, Math.min(900, peca(e).w * (TAM[e.tam] || 1) * 1.15)))))), tot = peso.reduce((a, b) => a + b, 0), util = W - 2 * m - gap * (cols.length - 1), esc2 = Math.min(1.4, util / tot), larg = tot * esc2 + gap * (cols.length - 1); let x = (W - larg) / 2;
    cols.forEach((c2, i) => { const w = peso[i] * esc2; if (c2.g) poeGente(c2.l[0], x + w / 2, chaoY + 60, Math.min(c2.l[0].balao ? 590 : 690, (w / 230) * 700)); else { const hh = (FUNDO - TOPO) / c2.l.length; c2.l.forEach((e, j) => out.push(encaixa(e, x + w / 2, TOPO + hh * (j + 0.5), w, hh - 30))); } x += w + gap; });
  }
  if (c.fecho && !empe) out.forEach((o) => { o.x = W * 0.27; }); // ao lado do cartão final
  return out;
}

// ---------------------------------------------------------------- quadro
const borda = (o, dx, dy) => { const hw = o.w / 2 + 24, hh = o.h / 2 + 24, k = Math.min(hw / Math.max(1e-6, Math.abs(dx)), hh / Math.max(1e-6, Math.abs(dy))); return [o.x + dx * k, o.y + dy * k + (dy > 0.3 && o.rot ? 58 : 0)]; };
const CORSETA = { vermelho: C.coral, verde: '#5CC98A' };
function desenhaSeta(s, mapa, t, planta, soRotulo = false) { const a = mapa[s.de], b = mapa[s.para]; if (!a || !b || a === b) return ''; const L = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / L, dy = (b.y - a.y) / L, p = borda(a, dx, dy), q = borda(b, -dx, -dy), k = pro(t, s.t, 0.45); if (k <= 0 || (q[0] - p[0]) * dx + (q[1] - p[1]) * dy < 80) return '';
  const cor = CORSETA[s.cor] || (planta ? C.ouro2 : C.verm), fim = [q[0] - dx * 28, q[1] - dy * 28], mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; let r = seta(p[0], p[1], fim[0], fim[1], k, cor, 13);
  if (s.fluxo && k >= 1) for (const f of [0, 0.5]) { const u = ((t - s.t) * 0.55 + f) % 1; r += `<g transform="translate(${mix(p[0], fim[0], u)} ${mix(p[1], fim[1], u)})" opacity="${Math.min(1, u * 5, (1 - u) * 5)}">${s.fluxo === 'moeda' ? moeda(0, 0, 32) : adesivo(s.fluxo, 0.55)}</g>`; }
  if (soRotulo) { if (!s.rotulo) return ''; const vert = Math.abs(dy) > Math.abs(dx); return contornado(mx + (vert ? (mx > W * 0.6 ? -1 : 1) * (largura(s.rotulo, 34) / 2 + 34) : 0), my + (vert ? 10 : -38), esc(semAst(s.rotulo)), 34, '#fff', pula(t, s.t + 0.25)); } return r; }
const itemMao = (n) => (['carne', 'recibo', 'documento'].includes(n) || n === 'nota' || n === 'lei' ? carne0(n) : `<g transform="translate(0 -290)">${adesivo(n, 1.15)}</g>`);
const carne0 = (n) => ['carne', 'recibo'].includes(n) ? g(0, -290, n === 'carne' ? 0.5 : 0.62, TROCA[n](), 0) : `<g transform="translate(0 -290) rotate(-4)">${adesivo(n, 1.25)}</g>`;
function desenhaGente(o, t, tg, c) { const e = o.e, a = t - e.t; if (a < 0) return ''; const pose = e.boneco || 'parado', andando = pose === 'andando' || (e.vai && t > e.vai.t && t < e.vai.t + 1);
  const k = c.reporterFixo === e.id && t < 0.4 ? 1 : pula(a, 0, 0.4), boca = e.narra ? BOCA[Math.round(tg * 30)] || 0 : 0, pi = e.item ? 'segura' : POSE[pose] || 'parado';
  const chega = pose === 'andando' ? (1 - pro(a, 0, 1.1)) * -170 * (e.espelhar ? -1 : 1) : 0, look = e.narra ? REPORTER : pessoaDe(e.rotulo || e.id, e.personagem ? { terno: true, mulher: Boolean(e.personagem.mulher), oculos: e.personagem.oculos ? 1 : 0, pele: e.pele } : { pele: e.pele });
  const troca = Math.max(0, c.dur * 0.55), solo = e.auto ? [[0, pi], [0.5 + troca * 0.3, 'explica'], [troca + 0.6, 'duvida'], [troca + 2.6, 'explica']] : [[-1, 'parado'], [0.12, pi]];
  const lado = e.olha ?? 0, corpo = reporter(e.auto ? t : a + 0.001, 0, 350, 1, { boca, poses: solo, caras: [[-1, CARA[pose] || 'feliz']], olhar: [lado * (e.espelhar ? -1 : 1), -0.1], item: e.item ? itemMao(e.item) : '', look, espelho: e.espelhar, anda: pose === 'andando' && a < 1.1 });
  let r = `<g transform="translate(${o.x + chega} ${mix(o.y + 60, o.y, k)}) scale(${o.s * mix(0.7, 1, k)})">${corpo}</g>`;
  if (o.rot && !(e.narra && /^voc[eê]$/i.test(semAst(o.rot)))) r += g(o.x, empe ? o.pes + 62 : o.pes + 2, k, empe ? contornado(0, 0, pinta(o.rot), ajusta(o.rot, 44, 460), '#fff') : `${ret(-largura(o.rot, 32) / 2 - 20, -36, largura(o.rot, 32) + 40, 52, C.creme, 12, `stroke="${C.tinta}" stroke-width="5"`)}${txt(0, 2, esc(semAst(o.rot)), 32, C.tinta)}`);
  if (e.balao) { const b = e.balao, f = 38, ls = quebra(semAst(b.texto), 16), w = Math.max(...ls.map((l) => largura(l, f))) + 60, h = ls.length * f * 1.15 + 40, kb = pula(t, b.t), bx = Math.max(w / 2 + 40, Math.min(W - w / 2 - 40, o.x + 40)), by = o.y - o.h / 2 - h / 2 - 26; r += g(bx, by, kb, `<path d="M-30 ${h / 2 - 8}L-52 ${h / 2 + 34}L16 ${h / 2 - 8}Z" fill="#fff" stroke="${C.tinta}" stroke-width="6"/>${ret(-w / 2, -h / 2, w, h, '#fff', 26, `stroke="${C.tinta}" stroke-width="6"`)}${ret(-29, h / 2 - 14, 44, 10, '#fff')}${ls.map((l, i) => txt(0, -h / 2 + 20 + f * 0.86 + i * f * 1.15, esc(l), f, C.tinta)).join('')}`); }
  return r; }
function desenhaObj(o, t) { const e = o.e, a = t - e.t; if (a < 0) return ''; const k = o.p.carimbo ? 1 : pula(a, 0, 0.42), s = o.p.carimbo ? mix(1.9, 1, pro(a, 0, 0.18)) : k, op = o.p.carimbo ? pro(a, 0, 0.12) : 1;
  return g(o.x, o.y, o.s * s, o.p.d(a), o.p.giro || 0, op) + (o.rot ? g(o.x, o.y + o.h / 2 + 50, k, contornado(0, 0, pinta(o.rot), ajusta(o.rot, LABEL, Math.max(260, o.larg)), '#fff')) : ''); }
function desenhaMarca(m, mapa, t) { const o = mapa[m.alvo]; if (!o || t < m.t) return ''; if (m.tipo === 'x') return xis(o.x, o.y, Math.min(o.w, o.h) * 0.36, pro(t, m.t, 0.4)); if (m.tipo === 'sublinha') return traca(`M${o.x - o.w * 0.46} ${o.y + o.h / 2 + (o.rot ? 72 : 12)}q${o.w * 0.46} -16 ${o.w * 0.92} 0`, C.coral, 14, pro(t, m.t, 0.4));
  const k = pula(t, m.t, 0.45), rx = Math.min(o.w * 0.56 + 26, W * 0.46), ry = o.h * 0.56 + 26; return `<ellipse cx="${o.x}" cy="${o.y}" rx="${rx * k}" ry="${ry * k}" fill="none" stroke="${C.coral}" stroke-width="13" stroke-dasharray="38 24" stroke-dashoffset="${-t * 34}"/>`; }
const FECHOS = (c, t) => { const f = c.fecho, y = empe ? 410 : 420, x = empe ? W / 2 : W * 0.64, tit = quebra(semAst(f.texto), empe ? 16 : 20), tam = empe ? 66 : 74, w = Math.max(...tit.map((l) => largura(l, tam)), largura(f.apoio, 38)) + 90, h = tit.length * tam * 1.15 + 130, k = pula(t, 0.5);
  return g(x, y, k, `${/youtube/i.test(f.texto) ? g(0, -h / 2 - 90, 1, `${ret(-90, -62, 180, 124, C.coral, 32)}<path d="M-26 -34L34 0L-26 34Z" fill="#fff"/>`) : ''}${ret(-w / 2, -h / 2, w, h, C.creme, 26, `stroke="${C.tinta}" stroke-width="8"`)}${tit.map((l, i) => txt(0, -h / 2 + 34 + tam * 0.86 + i * tam * 1.15, esc(l), tam, C.tinta)).join('')}${txt(0, h / 2 - 34, esc(f.apoio), 38, C.verm)}`); };
// a cena se rearruma a cada coisa que entra: a 1ª aparece no centro e abre espaço para as próximas
function passosDe(c) { const ts = []; for (const t of [...c.els].map((e) => e.t).sort((a, b) => a - b)) if (!ts.length || t - ts.at(-1).fim > 0.3) ts.push({ t, fim: t }); else ts.at(-1).fim = t;
  return ts.map((p) => ({ t: p.t, pos: posiciona({ ...c, els: c.els.filter((e) => e.t <= p.fim) }) })); }
function posNoTempo(c, t) { const ps = (c.passos ||= passosDe(c)); let j = 0; while (j + 1 < ps.length && t >= ps[j + 1].t - 0.12) j++; if (!j) return ps[0]?.pos || []; const k = suave((t - ps[j].t + 0.12) / 0.45); if (k >= 1) return ps[j].pos; const de = posNoTempo(c, ps[j].t - 0.121);
  return ps[j].pos.map((o) => { const a = de.find((x) => x.e === o.e); if (!a) return o; const r = { ...o }; for (const q of ['x', 'y', 's', 'w', 'h', 'pes']) if (o[q] != null) r[q] = mix(a[q], o[q], k); return r; }); }
function quadroDa(i, tg) { const c = CN[i], t = tg - c.t0, planta = c.cenario === 'planta'; const pos = posNoTempo(c, t), mapa = Object.fromEntries(pos.map((o) => [o.e.id, o]));
  const vira = i % 2, k = suave(t / Math.max(4, c.dur)), z = vira ? mix(1.055, 1, k) : mix(1, 1.055, k), fx = W / 2 + (vira ? 14 : -14), fy = H / 2;
  const s = CENARIOS[c.cenario](t) + (c.setas || []).map((x) => desenhaSeta(x, mapa, t, planta)).join('') + pos.filter((o) => !o.gente).map((o) => desenhaObj(o, t)).join('') + pos.filter((o) => o.gente).map((o) => desenhaGente(o, t, tg, c)).join('') + (c.setas || []).map((x) => desenhaSeta(x, mapa, t, planta, true)).join('') + c.marcas.map((m) => desenhaMarca(m, mapa, t)).join('') + (c.fecho ? FECHOS(c, t) : '');
  let cap = ''; if (c.cap && t < 3.4) { const ls = quebra(c.cap, empe ? 19 : 44), f = Math.min(empe ? 68 : 62, (W - 140) / (Math.max(...ls.map((l) => l.length)) * LETRA)), kk = t < 3.1 ? pula(t, 0.3, 0.35) : 1 - pro(t, 3.1, 0.25); cap = g(W / 2, empe ? (ls.length > 1 ? 178 : 220) : 105, kk, linhas(ls, 0, f, '#fff')); }
  return `<g transform="translate(${fx} ${fy}) scale(${z}) translate(${-fx} ${-fy})">${s}</g>${cap}`; }
function legenda(tg) { const c = CN[atual(tg)], t = tg - c.t0, b = c.blocos.findLast((x) => t >= x.t); if (!b) return ''; const n = b.ws.map((w) => w.w).join(' ').length;
  return contornado(W / 2, LEGY, b.ws.map((w) => `<tspan fill="${w.f ? C.coral : '#fff'}">${esc(w.w)}</tspan>`).join(' '), Math.min(empe ? 90 : 70, (W * 0.9) / (n * LETRA)), '#fff', mix(0.8, 1, pula(t, b.t, 0.22))); }
const atual = (tg) => { let i = CN.length - 1; while (i > 0 && tg < CN[i].t0) i--; return i; };
const svg = document.getElementById('v');
window.quadroHTML = (tg) => { const i = atual(tg), c = CN[i], t = tg - c.t0; let s;
  if (c.passa && i && t < 0.45) { const y = H * (1 - suave(t / 0.45)); s = quadroDa(i - 1, tg) + `<svg y="${y}" width="${W}" height="${H - y + 0.1}" viewBox="0 ${y} ${W} ${H - y + 0.1}">${quadroDa(i, tg)}</svg>${ret(0, y - 14, W, 26, C.ouro)}`; } else s = quadroDa(i, tg);
  return s + legenda(tg); };
// coisas que se encostam ou saem da tela (o teste usa)
window.problemas = () => CN.flatMap((c, i) => passosDe(c).flatMap(({ pos: p }) => { const r = []; p.forEach((o, a) => { if (o.x - o.w / 2 < 0 || o.x + o.w / 2 > W || o.y - o.h / 2 < 60 || (!o.gente && o.s < 0.35)) r.push(`cena ${i}: ${o.e.id} fora/pequeno (${o.s.toFixed(2)})`); p.slice(a + 1).forEach((q) => { if (Math.min(o.x + o.w / 2, q.x + q.w / 2) - Math.max(o.x - o.w / 2, q.x - q.w / 2) > 12 && Math.min(o.y + o.h / 2, q.y + q.h / 2) - Math.max(o.y - o.h / 2, q.y - q.h / 2) > 12) r.push(`cena ${i}: ${o.e.id} x ${q.e.id}`); }); }); return r; }));
window.render = (tg) => { svg.innerHTML = quadroHTML(tg); return true; };
