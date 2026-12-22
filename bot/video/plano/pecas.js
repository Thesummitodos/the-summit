// PEÇAS do estilo "plano" (prévia de 22/12): repórter do The Summit, objetos, cenários e legenda, tudo em SVG
// desenhado a partir do tempo t (sem estado), para o vídeo sair igual em qualquer máquina.
const C = { creme: '#F2EEE7', parede: '#EADFCB', rodape: '#CDBDA2', piso: '#B98D5E', piso2: '#A67A4C', tinta: '#2A2622', verm: '#B3321F', coral: '#FF6243',
  ouro: '#E2A23B', ouro2: '#F6C869', verde: '#2F6B3A', claro: '#CFE3D3', ceu: '#D5E8DF', mato: '#A9CB93', mato2: '#8AB878', planta: '#143A30', grade: '#2C5B4C',
  quarto: '#1D4C3F', pele: '#C98A5E', pele2: '#AD7047', cabelo: '#2B1A12', cinza: '#7C8389', calca: '#33323C', contorno: '#12382E' };
const lim = (x, a = 0, b = 1) => Math.max(a, Math.min(b, x));
const mix = (a, b, k) => a + (b - a) * k;
const suave = (x) => { x = lim(x); return x * x * (3 - 2 * x); };
const pro = (t, t0, d = 0.4) => suave((t - t0) / d);
const pula = (t, t0, d = 0.45) => { const x = lim((t - t0) / d); if (!x) return 0; const c = 1.9; return 1 + (c + 1) * (x - 1) ** 3 + c * (x - 1) ** 2; };
const g = (x, y, s, dentro, rot = 0, op = 1) => (s <= 0.001 || op <= 0.001 ? '' : `<g transform="translate(${x} ${y}) rotate(${rot}) scale(${s})" opacity="${op}">${dentro}</g>`);
const ret = (x, y, w, h, f, r = 0, ex = '') => `<rect x="${x}" y="${y}" width="${Math.max(0, w)}" height="${Math.max(0, h)}" rx="${r}" fill="${f}" ${ex}/>`;
const cir = (x, y, r, f, ex = '') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${f}" ${ex}/>`;
const tra = (d, cor, l = 8, ex = '') => `<path d="${d}" fill="none" stroke="${cor}" stroke-width="${l}" stroke-linecap="round" stroke-linejoin="round" ${ex}/>`;
const traca = (d, cor, l, k) => (k <= 0 ? '' : tra(d, cor, l, `pathLength="1" stroke-dasharray="${lim(k)} 2"`));
const txt = (x, y, s, tam, cor, ex = '') => `<text x="${x}" y="${y}" font-size="${tam}" fill="${cor}" text-anchor="middle" font-weight="800" ${ex}>${s}</text>`;
const contornado = (x, y, s, tam, cor, esc = 1) => g(x, y, esc, txt(0, 0, s, tam, cor, `stroke="${C.contorno}" stroke-width="${tam * 0.2}" stroke-linejoin="round" paint-order="stroke"`));

// ---------------------------------------------------------------- repórter
// braço = [ângulo do braço, ângulo do antebraço], a partir de "para baixo", positivo = para fora
const POSES = { parado: [[9, 4], [9, 4]], cabeca: [[132, 202], [132, 202]], explica: [[9, 4], [48, 112]], aponta: [[9, 4], [84, 104]], pensa: [[9, 4], [22, 212]],
  festa: [[150, 168], [150, 168]], mostra: [[84, 104], [9, 4]], segura: [[26, -14], [26, -14]], duvida: [[42, 118], [42, 118]], tchau: [[9, 4], [118, 176]] };
const CARAS = { feliz: { s: 0, b: 1 }, triste: { s: 14, b: -1 }, susto: { s: -4, b: 0, o: 1.18, alto: 12 }, serio: { s: -8, b: 0.2 }, pensa: { s: 0, b: 0, um: 1 } };
const REPORTER = { pele: C.pele, pele2: C.pele2, cabelo: C.cabelo, roupa: C.verm, gola: '#8C2415', oculos: 1, cracha: 1, corte: 'onda' };
const PELES = [['#F0C6A0', '#D9A67C'], ['#8A5634', '#6F4226'], ['#C98A5E', '#AD7047'], ['#5F3A24', '#4A2B19'], ['#E3AE82', '#C78F62']];
const ROUPAS = [['#2F6B3A', '#1F4A28'], ['#D9902B', '#A96C18'], ['#3E6F8E', '#2B5069'], ['#7A5488', '#5A3C66'], ['#5E6B73', '#434D54']];
const semente = (x) => { let h = 7; for (const c of String(x)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const PELE_DE = { clara: 0, media: 4, morena: 2, escura: 1, retinta: 3 };
// o primeiro nome decide a aparência: a mesma pessoa sai igual no vídeo todo. Quem tem nome próprio usa um tom neutro,
// a não ser que o roteiro diga ("pele"); gente genérica (trabalhador, turista) varia.
function pessoaDe(nome, { terno = false, mulher = null, oculos = 0, pele = '' } = {}) { const n1 = String(nome).replace(/\*/g, '').trim().split(/\s+/)[0], h = semente(n1), proprio = terno || /^[A-ZÀ-Ú]/.test(n1), p = PELES[PELE_DE[pele] ?? (proprio ? 4 : h % 5)], r = terno ? ['#34374A', '#23252F'] : ROUPAS[(h >>> 4) % 5], m = mulher ?? (/[aã]s?$/i.test(n1) || (/\d$/.test(n1) && h % 2 === 1));
  return { pele: p[0], pele2: p[1], cabelo: ['#2B1A12', '#1B1512', '#5A3620', '#6D6A68'][(h >>> 6) % (terno ? 4 : 3)], roupa: r[0], gola: r[1], oculos, terno, corte: m ? 'longo' : ['curto', 'onda', 'curto'][(h >>> 11) % 3] }; }
function trilho(t, lista) { let i = 0; while (i + 1 < lista.length && t >= lista[i + 1][0]) i++; return [lista[Math.max(0, i - 1)][1], lista[i][1], i ? pula(t, lista[i][0], 0.4) : 1]; }
function reporter(t, x, y, s, { poses = [[0, 'parado']], caras = [[0, 'feliz']], olhar = [0, 0], boca = 0, item = '', espelho = false, look = REPORTER, anda = false } = {}) { const L = look;
  const [pa, pb, k] = trilho(t, poses); const [, cara] = trilho(t, caras); const f = CARAS[cara];
  const resp = Math.sin(t * 2.4) * 2.5, bal = Math.sin(t * 1.7) * 1.3;
  const braco = (lado) => { const i = lado < 0 ? 0 : 1, A = POSES[pa][i], B = POSES[pb][i], r = Math.PI / 180;
    const a = (mix(A[0], B[0], k) + Math.sin(t * 2.1 + i) * 1.6) * r; let b = mix(A[1], B[1], k); if (pb === 'tchau' && i) b += Math.sin(t * 11) * 17; b = (b + Math.sin(t * 2.6 + i) * 2.5) * r;
    const sx = 72 * lado, sy = -428 + resp, ex = sx + Math.sin(a) * 104 * lado, ey = sy + Math.cos(a) * 104, mx = ex + Math.sin(b) * 96 * lado, my = ey + Math.cos(b) * 96;
    const px = ex + (mx - ex) * 0.3, py = ey + (my - ey) * 0.3;
    return tra(`M${ex} ${ey}L${mx} ${my}`, L.pele, 33) + cir(mx, my, 24, L.pele) + tra(`M${mx} ${my}l${Math.sin(b + 0.75) * 27 * lado} ${Math.cos(b + 0.75) * 27}`, L.pele, 13) + tra(`M${sx} ${sy}L${ex} ${ey}L${px} ${py}`, L.roupa, 48) + tra(`M${px} ${py}l${(mx - ex) * 0.02} ${(my - ey) * 0.02}`, L.gola, 50, 'style="stroke-linecap:butt"'); };
  const frente = ['segura', 'pensa', 'cabeca'].includes(pb);
  const bracos = braco(-1) + braco(1);
  const pisca = t % 3.1 > 2.97 ? 0.08 : 1, o = f.o || 1, ox = olhar[0] * 8, oy = olhar[1] * 8;
  const olho = (lx) => `<g transform="translate(${lx} -6) scale(1 ${pisca})"><ellipse rx="${19 * o}" ry="${22 * o}" fill="#fff"/>${cir(ox, oy, 11, '#1d1511')}${cir(ox + 4, oy - 4, 3.6, '#fff')}</g>`;
  const sob = (l) => { const alto = (f.alto || 0) + (f.um && l > 0 ? 14 : 0); return tra(`M${l * 58} ${-45 - alto + f.s * 0.9}L${l * 24} ${-48 - alto - f.s * 0.9}`, L.cabelo, 11); };
  const ab = lim(boca), by = 48;
  const bocaD = ab > 0.12 ? `<path d="M-29 ${by}Q0 ${by + (f.b < 0 ? -8 : 7)} 29 ${by}Q${24} ${by + 14 + ab * 30} 0 ${by + 14 + ab * 32}Q-24 ${by + 14 + ab * 30} -29 ${by}Z" fill="#4A1710"/><path d="M-22 ${by + 3}Q0 ${by + 9} 22 ${by + 3}L18 ${by + 11}Q0 ${by + 16} -18 ${by + 11}Z" fill="#fff"/>` : tra(`M-26 ${by + 4}Q0 ${by + 4 + f.b * 17} 26 ${by + 4}`, '#4A1710', 8);
  const cabeca = `<g transform="translate(0 ${-558 + resp * 1.4}) rotate(${bal + (f.um ? 5 : 0)})">
    ${L.corte === 'longo' ? `<path d="M-104 -20C-130 60 -122 120 -92 138L92 138C122 120 130 60 104 -20Z" fill="${L.cabelo}"/>` : ''}${cir(-93, 6, 21, L.pele2)}${cir(93, 6, 21, L.pele2)}
    <path d="M-96 -12C-104 -120 104 -120 96 -12L92 32C84 104 -84 104 -92 32Z" fill="${L.pele}"/>
    ${L.corte === 'onda' ? `<path d="M-101 4C-122 -72 -92 -132 -40 -128C-18 -156 48 -150 62 -122C110 -112 118 -48 101 4C94 -18 92 -40 82 -56C52 -46 34 -74 12 -68C-18 -46 -52 -76 -78 -50C-90 -34 -94 -16 -101 4Z" fill="${L.cabelo}"/>
    ${tra('M-52 -106q20 -16 40 -4M16 -118q22 -8 38 10', '#523425', 6)}` : L.corte === 'longo' ? `<path d="M-100 10C-124 -80 -80 -146 0 -146S124 -80 100 10C92 -30 84 -52 60 -70C20 -50 -30 -58 -58 -74C-84 -54 -92 -30 -100 10Z" fill="${L.cabelo}"/>` : `<path d="M-99 -8C-112 -84 -70 -134 0 -134S112 -84 99 -8C94 -32 90 -50 78 -66C30 -84 -30 -84 -78 -66C-90 -50 -94 -32 -99 -8Z" fill="${L.cabelo}"/>`}
    ${sob(-1)}${sob(1)}${olho(-40)}${olho(40)}
    ${!L.oculos ? '' : `<g fill="none" stroke="${L.terno ? C.tinta : C.ouro}" stroke-width="7"><circle cx="-40" cy="-6" r="33"/><circle cx="40" cy="-6" r="33"/><path d="M-7 -10Q0 -16 7 -10M-73 -10L-92 -14M73 -10L92 -14"/></g>`}
    ${tra('M2 14q12 12 -4 17', L.pele2, 7)}${bocaD}</g>`;
  const corpo = `<ellipse cx="0" cy="6" rx="112" ry="17" fill="#000" opacity=".14"/>
    ${[-1, 1].map((l) => `<g transform="rotate(${anda ? Math.sin(t * 9) * 17 * l : 0} ${l * 33} -230)">${ret(l * 33 - 25, -236, 50, 222, L.terno ? '#2A2C3A' : C.calca, 6)}<path d="M${l * 70} 4Q${l * 70} -30 ${l * 30} -28L${l * 8} -28L${l * 8} 4Z" fill="${L.terno ? C.tinta : C.ouro}"/>${ret(l < 0 ? -72 : 6, -3, 66, 9, L.terno ? '#000' : '#fff', 4)}</g>`).join('')}
    ${ret(-22, -492, 44, 60, L.pele2, 8)}
    <g transform="translate(0 ${resp})"><path d="M-84 -424Q-80 -458 -40 -462L40 -462Q80 -458 84 -424L80 -216L-80 -216Z" fill="${L.roupa}"/><path d="M-27 -463L27 -463L22 -216L-22 -216Z" fill="${C.creme}"/>
    <path d="M-27 -463L-52 -455L-28 -372L-20 -380ZM27 -463L52 -455L28 -372L20 -380Z" fill="${L.gola}"/>${L.terno ? `<path d="M-11 -452L11 -452L16 -290L0 -262L-16 -290Z" fill="${C.verm}"/>` : ''}${!L.cracha ? '' : tra('M-24 -458L0 -330L24 -458', C.tinta, 5) + `${ret(-28, -334, 56, 74, '#fff', 8, `stroke="${C.tinta}" stroke-width="4"`)}<path d="M-19 -284L-4 -312L4 -300L10 -308L20 -284Z" fill="${C.verm}"/>${ret(-18, -276, 36, 6, C.tinta, 3)}`}</g>${ret(-80, -226, 160, 16, C.tinta, 4)}`;
  return `<g transform="translate(${x} ${y}) scale(${espelho ? -s : s} ${s})">${corpo}${frente ? '' : bracos}${cabeca}${pb === 'segura' ? bracos + item : item + (frente ? bracos : '')}</g>`;
}

// ---------------------------------------------------------------- objetos
const onda = (x, y0, y1, t, cor, l = 9) => { let d = ''; for (let y = y0; y <= y1; y += 8) d += `${d ? 'L' : 'M'}${(x + Math.sin(y / 13 + t * 7) * 9).toFixed(1)} ${y}`; return tra(d, cor, l); };
const xis = (x, y, r, k) => traca(`M${x - r} ${y - r}L${x + r} ${y + r}`, C.coral, 24, k * 2) + traca(`M${x + r} ${y - r}L${x - r} ${y + r}`, C.coral, 24, k * 2 - 1);
const certo = (x, y, r, k, cor = '#5CC98A') => traca(`M${x - r} ${y}L${x - r * 0.25} ${y + r * 0.75}L${x + r} ${y - r * 0.8}`, cor, 26, k);
const alvo = (x, y, r, t, t0, cor = C.coral) => { const k = pula(t, t0, 0.45); return g(x, y, k, `<circle r="${r}" fill="none" stroke="${cor}" stroke-width="13" stroke-dasharray="38 24"/>`, t * 28); };
const seta = (x0, y0, x1, y1, k, cor, l = 15) => { if (k <= 0.02) return ''; const x = mix(x0, x1, k), y = mix(y0, y1, k), a = Math.atan2(y1 - y0, x1 - x0) * 57.3; return tra(`M${x0} ${y0}L${x} ${y}`, cor, l) + `<g transform="translate(${x} ${y}) rotate(${a})"><path d="M30 0L-14 -30L-14 30Z" fill="${cor}"/></g>`; };
const moeda = (x, y, r, giro = 1) => `<g transform="translate(${x} ${y}) scale(${giro} 1)">${cir(0, 0, r, '#B97A1E')}${cir(0, -r * 0.08, r * 0.92, C.ouro)}${cir(0, -r * 0.08, r * 0.7, C.ouro2)}${txt(0, r * 0.26, '$', r, '#9A6416')}</g>`;
function geladeira(x, y, s) { return g(x, y, s, `<ellipse cx="0" cy="4" rx="165" ry="16" opacity=".14"/>${ret(-140, -620, 280, 610, '#EEF3F1', 26, `stroke="${C.tinta}" stroke-width="9"`)}${ret(-136, -418, 272, 9, C.tinta)}${ret(92, -616, 44, 602, '#D3DEDA', 20)}${ret(-112, -560, 17, 104, C.cinza, 8)}${ret(-112, -374, 17, 164, C.cinza, 8)}${ret(-110, -12, 44, 16, C.tinta, 4)}${ret(66, -12, 44, 16, C.tinta, 4)}${ret(-40, -330, 62, 62, C.ouro2, 6)}${ret(-2, -540, 54, 40, C.coral, 6)}`); }
function carne(x, y, s, rot = 0, folha = 0) { const linhas = [0, 1, 2].map((i) => ret(-150, -40 + i * 34, i === 2 ? 130 : 210, 13, '#C9BFAE', 6)).join('');
  return g(x, y, s, `${ret(-190, -128, 400, 270, '#8C2415', 16)}${ret(-200, -138, 400, 270, C.creme, 16, `stroke="${C.tinta}" stroke-width="8"`)}${ret(-200, -138, 400, 68, C.verm, 14)}${txt(-86, -90, 'CARNÊ', 42, '#fff')}${linhas}${[0, 1, 2, 3, 4, 5, 6].map((i) => ret(92 + i * 13, 44, i % 2 ? 4 : 8, 62, C.tinta)).join('')}${folha ? g(96, -10, folha, txt(0, 0, '3/12', 40, C.verm)) : ''}`, rot); }
// loja: porta = 0 aberta, 1 portão de enrolar fechado
function loja(x, y, s, { porta = 0, nome = 'CASAS BAHIA', escura = false } = {}) {
  const toldo = [...Array(8)].map((_, i) => `<path d="M${-360 + i * 90} -430h90l0 74a45 45 0 0 1 -90 0Z" fill="${i % 2 ? C.creme : C.verm}"/>`).join('');
  const lam = [...Array(12)].map((_, i) => ret(-300, -372 + i * 32, 600, 4, '#87908F')).join('');
  return g(x, y, s, `${ret(-340, -580, 680, 580, escura ? '#A99F8E' : '#F4E6CC', 10)}${ret(-300, -400, 600, 390, escura ? '#3B3A3C' : '#FBE3A4', 6)}
   ${ret(-272, -210, 90, 200, '#EEF3F1', 8, `stroke="${C.tinta}" stroke-width="5"`)}${ret(-150, -140, 150, 96, C.tinta, 8)}${ret(-140, -130, 130, 76, '#8FC3B4', 4)}${ret(-90, -44, 30, 34, C.tinta)}${ret(180, -130, 96, 120, '#fff', 10, `stroke="${C.tinta}" stroke-width="5"`)}${cir(228, -66, 32, '#BFD8D2', `stroke="${C.tinta}" stroke-width="5"`)}${ret(40, -330, 112, 320, '#C6E2DA', 4, `stroke="${C.tinta}" stroke-width="6"`)}
   <svg x="-300" y="-400" width="600" height="${Math.max(0.1, 390 * porta)}" viewBox="-300 ${-10 - 390 * porta} 600 ${Math.max(0.1, 390 * porta)}">${ret(-300, -400, 600, 390, '#ABB3B2')}${lam}${ret(-300, -26, 600, 16, '#676F70')}</svg>
   ${toldo}${ret(-330, -566, 660, 118, C.tinta, 12)}${txt(0, -486, nome, 66, escura ? '#8d857a' : '#fff', 'letter-spacing="3"')}${ret(-360, -10, 720, 16, '#8f8474')}`); }
const lojinha = (x, y, s, apagada) => g(x, y, s, `${ret(-44, -40, 88, 78, mixCor(C.ouro2, '#25493F', apagada), 5)}<path d="M-54 -62h108l8 32h-124Z" fill="${mixCor(C.coral, '#31584C', apagada)}"/>${ret(-14, -8, 28, 46, mixCor('#7A4A1C', '#173A30', apagada), 3)}`);
function mixCor(a, b, k) { const p = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); const A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(mix(v, B[i], lim(k)))).join()})`; }
const banco = (x, y, s) => g(x, y, s, `<path d="M-100 -60L0 -128L100 -60Z" fill="${C.creme}"/>${[-70, -24, 24, 70].map((i) => ret(i - 11, -50, 22, 88, C.creme)).join('')}${ret(-104, 44, 208, 24, C.creme, 4)}${txt(0, -70, '$', 38, C.planta)}`);
const fabrica = (x, y, s) => g(x, y, s, `<path d="M-100 68V-34L-46 -72V-34L8 -72V-34L56 -62V-120H92V68Z" fill="${C.creme}"/>${[-66, -10, 46].map((i) => ret(i - 14, 2, 28, 28, C.ouro, 3)).join('')}`);
const gente = (x, y, s) => g(x, y, s, [-58, 58, 0].map((i, k) => `<g transform="translate(${i} ${k === 2 ? 0 : -14})">${cir(0, -58, 30, k === 2 ? C.pele : C.pele2)}<path d="M-46 66V14a46 40 0 0 1 92 0V66Z" fill="${k === 2 ? C.ouro : C.creme}"/></g>`).join(''));
const escudo = (x, y, s, op = 1) => g(x, y, s, `<path d="M0 -330L290 -230V20C290 210 130 310 0 360C-130 310 -290 210 -290 20V-230Z" fill="${C.ouro}" fill-opacity=".15" stroke="${C.ouro}" stroke-width="14"/>`, 0, op);
const celular = (x, y, s, dentro = '') => g(x, y, s, `${ret(-170, -330, 340, 660, C.tinta, 44)}${ret(-150, -300, 300, 600, C.creme, 26)}${ret(-44, -318, 88, 9, '#666', 4)}${dentro}`);
const recibo = (x, y, s, rot = 0) => g(x, y, s, `<path d="M-80 -130H80V120l-20 -16l-20 16l-20 -16l-20 16l-20 -16l-20 16l-20 -16l-20 16Z" fill="#fff" stroke="${C.tinta}" stroke-width="7" stroke-linejoin="round"/>${[0, 1, 2].map((i) => ret(-54, -92 + i * 34, i % 2 ? 76 : 108, 12, '#C9BFAE', 5)).join('')}${certo(0, 46, 26, 1, C.verde).replace('stroke-width="26"', 'stroke-width="13"')}`, rot);
// pote de dinheiro que esvazia (a = segundos desde que entrou)
function pote(a) { const k = pro(a, 0.5, 1.8), h = mix(520, 60, k); let q = ''; for (let i = 0; i < 22; i++) { const u = a - 0.5 - i * 0.085; if (u > 0 && u < 1.1) { const l = i % 2 ? 1 : -1; q += moeda(l * (150 + (i * 37) % 60) + l * u * 190, -60 - u * 420 + u * u * 1050, 44, Math.cos(u * 9 + i)); } }
  return `${ret(-250, -330, 500, 640, C.quarto, 40, 'stroke="#fff" stroke-width="10"')}<svg x="-240" y="-320" width="480" height="620" viewBox="-240 -320 480 620"><path d="M-240 ${300 - h}${[...Array(9)].map((_, i) => `L${-240 + i * 60} ${300 - h + Math.sin(i * 1.3 + a * 5) * 12}`).join('')}V310H-240Z" fill="${C.ouro}"/></svg>${ret(-270, -372, 540, 62, C.creme, 12)}${txt(0, 40, '$', 210, '#fff')}${q}`; }
const placa = (x, y, t, t0, titulo, sub) => { const k = pula(t, t0, 0.4), w = Math.max(titulo.length * 37, sub.length * 21) + 90; return g(x, y, k, `${ret(-w / 2, -72, w, 144, C.creme, 14)}${txt(0, 4, titulo, 54, C.planta)}<text y="48" text-anchor="middle" font-family="JetBrains Mono" font-size="31" fill="#46705F">${sub}</text>`) + traca(`M${x - w / 2} ${y + 104}H${x + w / 2}M${x - w / 2} ${y + 90}v28M${x + w / 2} ${y + 90}v28`, '#fff', 5, pro(t, t0 + 0.25, 0.4)); };
const capitulo = (t, t0, s, ate = 99, y = 215) => contornado(540, y, s, 68, '#fff', t < ate ? pula(t, t0, 0.35) : 1 - pro(t, ate, 0.2));

// ---------------------------------------------------------------- cenários (maiores que a tela, para a câmera andar)
const janela = (x, y, s) => g(x, y, s, `${ret(-160, -200, 320, 400, '#F6EAD2', 18)}${ret(-138, -178, 276, 356, '#BFE3E0')}<path d="M-138 60Q-70 0 0 48Q70 10 138 60V178H-138Z" fill="${C.mato}"/>${ret(-7, -178, 14, 356, '#F6EAD2')}`);
const fundoCasa = (jx = 760) => `${ret(-500, -500, 2080, 2100, C.parede)}${janela(jx, 760, 1)}${ret(-500, 1500, 2080, 30, C.rodape)}${ret(-500, 1530, 2080, 1000, C.piso)}${[1610, 1700, 1800, 1910].map((y) => ret(-500, y, 2080, 6, C.piso2)).join('')}`;
const nuvens = (t) => [[180, 260, 1], [780, 380, 1.2], [1250, 220, 0.9]].map(([x, y, s]) => `<ellipse cx="${x + t * 9}" cy="${y}" rx="${130 * s}" ry="${28 * s}" fill="#fff" opacity=".6"/>`).join('');
const fundoRua = (t) => `${ret(-500, -500, 2080, 2600, C.ceu)}${nuvens(t)}${[[-60, 560], [170, 400], [820, 470], [1020, 620]].map(([x, h]) => ret(x, 1330 - h, 200, h, '#BCD6C9', 8)).join('')}<path d="M-500 1290Q-100 1130 300 1260T1000 1230T1600 1270V1700H-500Z" fill="${C.mato}"/>${ret(-500, 1440, 2080, 130, '#D9CFBE')}${ret(-500, 1570, 2080, 900, '#6C6A6C')}${[-200, 100, 400, 700, 1000].map((x) => ret(x, 1720, 160, 16, '#EFE3C4', 4)).join('')}`;
const fundoPlanta = () => { let s = ret(-500, -500, 2080, 3000, C.planta); for (let i = -480; i < 1580; i += 90) s += `<path d="M${i} -500V2500" stroke="${C.grade}" stroke-width="${i % 270 ? 2 : 4}"/>`; for (let i = -480; i < 2500; i += 90) s += `<path d="M-500 ${i}H1580" stroke="${C.grade}" stroke-width="${i % 270 ? 2 : 4}"/>`; return s; };
const fundoLiso = (cor) => ret(-500, -500, 2080, 3000, cor);
