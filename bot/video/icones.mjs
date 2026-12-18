// ÍCONES DO VÍDEO (desenho simples de traço, no estilo "desenhando a notícia"), só com a paleta do The Summit.
// Cada ícone é um SVG 120x120. Os traços têm pathLength=1 para a animação de "desenhar" (stroke-dashoffset).
// Nomes usados pelo roteiro (tela "atores" e "cena"): veja LISTA no fim.

const P = '#191612', V = '#B3321F', O = '#E2A23B', VD = '#2F6B3A', C = '#5E574F', B = '#D6CDBF', CR = '#F2EEE7';
const t = (d, extra = '') => `<path pathLength="1" d="${d}" fill="none" stroke="${P}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const f = (d, cor) => `<path class="pr" d="${d}" fill="${cor}" stroke="${P}" stroke-width="4" stroke-linejoin="round" pathLength="1"/>`;
const r = (x, y, w, h, cor, rx = 0) => `<rect class="pr" x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${cor}" stroke="${P}" stroke-width="4" pathLength="1"/>`;
const c = (x, y, raio, cor = 'none') => `<circle class="pr" cx="${x}" cy="${y}" r="${raio}" fill="${cor}" stroke="${P}" stroke-width="4" pathLength="1"/>`;

// boneco de palito (cabeça cheia, como na referência)
const boneco = (x = 60, y = 0, cor = P, chapeu = '') =>
  `<g transform="translate(${x - 60},${y})"><circle cx="60" cy="30" r="11" fill="${cor}"/>${chapeu}${t('M60 42 L60 78 M60 52 L44 66 M60 52 L76 66 M60 78 L48 104 M60 78 L72 104')}</g>`;

const ICONES = {
  pessoa: boneco(),
  grupo: `<g transform="scale(.8) translate(15,24)">${boneco(30)}${boneco(90)}</g><g transform="translate(0,4)">${boneco(60, 0, V)}</g>`,
  trabalhador: boneco(60, 0, P, `<path d="M47 27 Q60 8 73 27 Z" fill="${O}" stroke="${P}" stroke-width="3"/>`),
  tribunal: f('M14 44 L60 16 L106 44 Z', B) + r(20, 44, 80, 8, CR) + [30, 48, 66, 84].map((x) => r(x, 54, 6, 40, CR)).join('') + r(14, 96, 92, 10, B),
  congresso: r(44, 20, 12, 70, CR) + r(64, 20, 12, 70, CR) + f('M8 80 Q26 56 44 80 Z', B) + f('M76 80 Q94 104 112 80 Z', B) + t('M6 96 L114 96'),
  governo: r(22, 40, 76, 58, CR) + [34, 54, 74].map((x) => r(x, 54, 12, 14, B)).join('') + r(52, 78, 16, 20, C) + t('M60 40 L60 12') + f('M60 12 L82 18 L60 24 Z', VD),
  empresa: r(30, 14, 60, 92, CR) + [24, 44, 64].flatMap((y) => [r(40, y, 14, 12, B), r(66, y, 14, 12, B)]).join('') + r(52, 84, 16, 22, C),
  fabrica: f('M10 104 L10 58 L36 72 L36 58 L62 72 L62 58 L88 72 L88 104 Z', CR) + r(92, 26, 14, 78, B) + t('M99 20 Q106 12 99 4'),
  banco: f('M12 40 L60 14 L108 40 Z', O) + [24, 46, 68, 90].map((x) => r(x, 46, 8, 44, CR)).join('') + r(12, 92, 96, 12, B),
  dinheiro: r(14, 34, 92, 52, '#cfe0c3', 6) + c(60, 60, 14, VD) + `<text x="60" y="66" font-family="PT Sans Narrow" font-weight="700" font-size="20" fill="${CR}" text-anchor="middle">$</text>`,
  moedas: c(48, 70, 24, O) + c(76, 54, 24, O) + `<text x="76" y="62" font-family="PT Sans Narrow" font-weight="700" font-size="24" fill="${P}" text-anchor="middle">$</text>`,
  documento: f('M28 10 L76 10 L94 28 L94 110 L28 110 Z', CR) + t('M76 10 L76 28 L94 28 M40 46 L82 46 M40 62 L82 62 M40 78 L70 78'),
  lei: f('M28 10 L94 10 L94 110 L28 110 Z', CR) + t('M40 34 L82 34 M40 50 L82 50 M40 66 L82 66') + c(70, 90, 10, V),
  martelo: f('M30 30 L62 62 L52 72 L20 40 Z', '#a8875f') + t('M58 58 L100 100') + r(10, 98, 50, 10, B),
  casa: f('M14 56 L60 18 L106 56 Z', V) + r(24, 56, 72, 48, CR) + r(50, 74, 20, 30, C),
  escola: f('M14 50 L60 20 L106 50 Z', O) + r(22, 50, 76, 54, CR) + c(60, 40, 7, CR) + r(50, 76, 20, 28, C) + r(30, 62, 12, 12, B) + r(78, 62, 12, 12, B),
  hospital: r(22, 26, 76, 80, CR) + r(52, 40, 16, 40, V) + r(40, 52, 40, 16, V),
  igreja: f('M30 56 L60 30 L90 56 Z', B) + r(34, 56, 52, 50, CR) + t('M60 30 L60 8 M52 16 L68 16') + f('M52 106 L52 84 Q60 74 68 84 L68 106 Z', C),
  celular: r(38, 10, 44, 100, P, 8) + r(44, 20, 32, 72, CR, 2) + c(60, 100, 3, CR),
  carrinho: t('M8 22 L24 22 L36 78 L96 78') + f('M28 34 L104 34 L96 66 L34 66 Z', O) + c(42, 94, 8, CR) + c(88, 94, 8, CR),
  mundo: c(60, 60, 44, '#cfe0c3') + t('M16 60 L104 60 M60 16 Q36 60 60 104 M60 16 Q84 60 60 104'),
  grafico: t('M14 14 L14 104 L108 104') + t('M24 88 L50 62 L68 74 L100 30', `stroke="${V}" stroke-width="6"`) + f('M100 30 L84 32 L98 46 Z', V),
  queda: t('M14 14 L14 104 L108 104') + t('M24 30 L50 56 L68 44 L100 90', `stroke="${V}" stroke-width="6"`),
  relogio: c(60, 60, 44, CR) + t('M60 60 L60 30 M60 60 L82 70'),
  calendario: r(16, 22, 88, 84, CR, 6) + r(16, 22, 88, 22, V, 6) + t('M38 14 L38 30 M82 14 L82 30') + [40, 60, 80].flatMap((x) => [r(x - 6, 56, 12, 10, B), r(x - 6, 76, 12, 10, B)]).join(''),
  alerta: f('M60 12 L110 100 L10 100 Z', O) + t('M60 44 L60 72') + c(60, 86, 3, P),
  cadeado: r(28, 54, 64, 52, O, 6) + t('M40 54 L40 38 Q40 18 60 18 Q80 18 80 38 L80 54'),
  carro: f('M12 80 L20 56 Q24 46 34 46 L84 46 Q94 46 98 56 L108 80 Z', V) + r(10, 78, 100, 14, V, 4) + c(36, 94, 10, CR) + c(86, 94, 10, CR),
  onibus: r(14, 24, 92, 66, O, 8) + r(22, 34, 76, 24, CR) + c(36, 94, 9, CR) + c(84, 94, 9, CR),
  energia: f('M66 8 L28 66 L56 66 L48 112 L92 48 L62 48 Z', O),
  aviao: f('M8 62 L112 50 L112 60 L8 70 Z', CR) + f('M54 58 L36 24 L48 24 L72 56 Z', B) + f('M54 64 L38 96 L50 96 L72 62 Z', B),
  microfone: r(46, 12, 28, 52, C, 14) + t('M34 48 Q34 78 60 78 Q86 78 86 48 M60 78 L60 102 M44 104 L76 104'),
  imposto: f('M28 10 L94 10 L94 110 L28 110 Z', CR) + `<text x="61" y="72" font-family="PT Serif" font-weight="700" font-size="44" fill="${V}" text-anchor="middle">%</text>`,
  urna: r(22, 46, 76, 60, B, 4) + t('M44 46 L76 46') + f('M48 20 L80 20 L80 44 L48 44 Z', CR),
  policia: f('M60 10 L100 24 Q100 80 60 110 Q20 80 20 24 Z', '#c9d3dc') + `<text x="60" y="72" font-family="PT Serif" font-weight="700" font-size="34" fill="${P}" text-anchor="middle">★</text>`,
  moto: c(28, 92, 14, CR) + c(94, 92, 14, CR) + f('M28 92 L46 64 L80 64 L94 92', 'none') + f('M50 64 L58 50 L76 50 L80 64 Z', V) + r(76, 40, 22, 20, O, 3) + t('M46 64 L40 50 L30 50'),
  entregador: c(28, 96, 13, CR) + c(94, 96, 13, CR) + f('M28 96 L46 70 L82 70 L94 96', 'none') + f('M50 70 L56 58 L78 58 L82 70 Z', V) + r(80, 36, 24, 22, O, 3) + `<circle cx="58" cy="18" r="10" fill="${P}"/>` + t('M58 28 L60 52 L66 70 M60 36 L72 52'),
  pacote: f('M20 44 L60 26 L100 44 L100 92 L60 110 L20 92 Z', '#d9b98a') + t('M20 44 L60 62 L100 44 M60 62 L60 110 M40 35 L80 53'),
  lanche: f('M20 60 Q60 14 100 60 Z', O) + r(18, 62, 84, 10, VD, 4) + r(16, 74, 88, 12, '#8a4b2a', 4) + f('M20 88 L100 88 Q100 104 60 104 Q20 104 20 88 Z', O),
  cofrinho: f('M22 66 Q22 36 60 36 Q96 36 98 62 L108 62 L108 76 L96 78 Q92 92 80 96 L80 106 L68 106 L68 98 L50 98 L50 106 L38 106 L38 94 Q22 86 22 66 Z', '#e8a0a0') + r(50, 30, 20, 6, P, 2) + c(86, 58, 3, P),
  loja: r(18, 46, 84, 60, CR) + f('M12 46 L22 20 L98 20 L108 46 Z', V) + t('M30 20 L26 46 M50 20 L48 46 M70 20 L72 46 M90 20 L94 46') + r(30, 64, 24, 42, B) + r(64, 64, 28, 20, '#cfe0c3'),
  notebook: r(26, 24, 68, 48, CR, 4) + r(32, 30, 56, 36, '#cfe0c3') + f('M14 76 L106 76 L98 92 L22 92 Z', B),
  balanca: t('M60 16 L60 100 M30 100 L90 100 M20 36 L100 36') + f('M8 70 L32 70 L20 36 Z', 'none') + f('M88 70 L112 70 L100 36 Z', 'none') + f('M6 70 Q20 84 34 70 Z', O) + f('M86 70 Q100 84 114 70 Z', O),
  megafone: f('M20 50 L56 50 L96 26 L96 94 L56 70 L20 70 Z', V) + r(34, 70, 14, 24, C, 3),
  predio: r(34, 8, 52, 100, '#c9d3dc') + [20, 38, 56, 74].flatMap((y) => [r(42, y, 12, 10, CR), r(66, y, 12, 10, CR)]).join('') + r(52, 90, 16, 18, C),
  bigtech: r(30, 8, 60, 100, P) + [20, 36, 52, 68].flatMap((y) => [r(40, y, 14, 10, O), r(66, y, 14, 10, O)]).join('') + `<text x="60" y="100" font-family="PT Sans Narrow" font-weight="700" font-size="14" fill="${CR}" text-anchor="middle">BIG TECH</text>`,
  receita: r(20, 34, 80, 72, CR) + f('M12 34 L60 10 L108 34 Z', VD) + `<text x="60" y="80" font-family="PT Serif" font-weight="700" font-size="34" fill="${VD}" text-anchor="middle">$</text>`,
  nuvem: f('M28 84 Q8 84 12 64 Q14 48 32 50 Q36 26 62 28 Q84 28 88 48 Q110 48 108 68 Q106 84 88 84 Z', CR),
  sacola: f('M24 40 L96 40 L104 108 L16 108 Z', O) + t('M42 40 Q42 14 60 14 Q78 14 78 40'),
  moeda: c(60, 60, 34, O) + `<text x="60" y="72" font-family="PT Serif" font-weight="700" font-size="36" fill="${P}" text-anchor="middle">$</text>`,
  nota: r(10, 36, 100, 50, '#cfe0c3', 4) + c(60, 61, 14, VD) + t('M20 46 L34 46 M86 76 L100 76'),
  restaurante: r(18, 44, 84, 62, CR) + f('M12 44 Q60 4 108 44 Z', O) + t('M40 64 L40 96 M34 64 L34 76 Q40 82 46 76 L46 64 M80 64 Q70 72 80 80 L80 96'),
  ponte: t('M8 80 L112 80') + f('M8 80 Q60 20 112 80', 'none') + t('M30 58 L30 80 M60 46 L60 80 M90 58 L90 80'),
  foguete: f('M60 8 Q84 30 80 76 L40 76 Q36 30 60 8 Z', CR) + c(60, 42, 9, '#cfe0c3') + f('M40 60 L24 86 L40 80 Z', V) + f('M80 60 L96 86 L80 80 Z', V) + f('M48 78 L60 108 L72 78 Z', O),
  ampulheta: r(30, 10, 60, 8, '#a8875f', 3) + r(30, 102, 60, 8, '#a8875f', 3) + f('M36 18 L84 18 Q84 46 62 60 Q84 74 84 102 L36 102 Q36 74 58 60 Q36 46 36 18 Z', '#fff9f0') + f('M44 30 L76 30 Q72 46 60 54 Q48 46 44 30 Z', O) + f('M46 98 Q52 80 60 76 Q68 80 74 98 Z', O),
  lupa: c(50, 50, 32, '#fff9f0') + c(50, 50, 24, 'none') + t('M74 74 L104 104', 'stroke-width="12"'),
  porta: r(30, 10, 60, 100, '#f3d9a8', 3) + r(38, 20, 44, 34, 'none', 2) + r(38, 62, 44, 38, 'none', 2) + c(78, 62, 4, O),
  vagao: f('M10 44 L110 44 L100 86 L20 86 Z', '#5E574F') + f('M14 44 Q30 28 50 40 Q70 26 90 40 Q104 32 108 44 Z', V) + c(34, 94, 10, CR) + c(86, 94, 10, CR) + t('M4 108 L116 108'),
  trem: r(56, 50, 54, 42, O, 4) + r(70, 30, 24, 22, O, 3) + r(76, 36, 12, 10, '#cfe0c3') + r(96, 20, 10, 32, C) + f('M4 56 L48 56 L44 90 L8 90 Z', '#5E574F') + f('M6 56 Q16 44 26 52 Q36 42 46 56 Z', V) + [20, 36, 68, 96].map((x) => c(x, 98, 8, CR)).join('') + t('M2 110 L118 110'),
  cesta: f('M12 52 L108 52 L96 106 L24 106 Z', '#c99a5b') + t('M20 66 L100 66 M24 80 L96 80 M28 94 L92 94 M40 52 L44 106 M60 52 L60 106 M80 52 L76 106') + c(42, 44, 10, O) + c(62, 40, 10, O) + c(80, 46, 10, O),
  mapa_brasil: f('M18 30 L30 22 L40 24 L48 16 L58 20 L66 18 L74 26 L86 30 L100 36 L110 44 L106 54 L100 64 L96 74 L88 82 L80 88 L72 98 L66 108 L60 112 L56 104 L50 96 L44 86 L40 76 L30 70 L20 62 L14 52 L12 42 Z', '#cfe0c3'),
  pin: f('M60 108 Q30 70 30 46 Q30 18 60 18 Q90 18 90 46 Q90 70 60 108 Z', V) + c(60, 46, 12, CR),
  pilha_dinheiro: [86, 74, 62, 50, 38].map((y) => f(`M16 ${y} L96 ${y} L104 ${y - 8} L24 ${y - 8} Z`, '#cfe0c3') + r(16, y, 80, 12, '#9cc58f')).join('') + r(48, 30, 14, 68, O),
  botao: r(36, 60, 48, 48, '#9aa3aa', 3) + f('M28 60 Q28 44 60 44 Q92 44 92 60 Z', V),
  // ganchos do YouTube (18/12): inscrever, curtir e comentar
  inscrever: r(2, 36, 116, 48, V, 12) + `<text x="60" y="66" font-family="PT Sans Narrow" font-weight="700" font-size="17" fill="${CR}" text-anchor="middle" letter-spacing="1">INSCREVER-SE</text>`,
  joinha: r(14, 56, 22, 50, B, 3) + f('M40 58 L58 24 Q64 12 71 20 Q76 28 71 44 L98 44 Q110 46 105 60 L97 96 Q93 106 82 106 L40 106 Z', O),
  comentario: f('M16 18 L104 18 Q112 18 112 26 L112 74 Q112 82 104 82 L54 82 L30 104 L34 82 L16 82 Q8 82 8 74 L8 26 Q8 18 16 18 Z', '#fff9f0') + t('M26 40 L94 40 M26 58 L78 58'),
  guarda_chuva: f('M8 60 Q8 14 60 14 Q112 14 112 60 Q98 50 86 60 Q74 50 60 60 Q46 50 34 60 Q22 50 8 60 Z', V) + t('M60 60 L60 100 Q60 110 50 108'),
  mola: t('M60 10 L60 22 L36 30 L84 42 L36 54 L84 66 L36 78 L84 90 L60 98 L60 110', 'stroke-width="6"'),
  chip: r(34, 34, 52, 52, P, 6) + `<text x="60" y="66" font-family="PT Sans Narrow" font-weight="700" font-size="16" fill="${O}" text-anchor="middle">CHIP</text>` + [44, 60, 76].flatMap((x) => [t(`M${x} 34 L${x} 16`, `stroke="${O}"`), t(`M${x} 86 L${x} 104`, `stroke="${O}"`), t(`M34 ${x} L16 ${x}`, `stroke="${O}"`), t(`M86 ${x} L104 ${x}`, `stroke="${O}"`)]).join(''),
  barril: r(30, 16, 60, 92, '#5E574F', 8) + t('M30 40 L90 40 M30 84 L90 84') + f('M60 52 Q50 64 50 70 Q50 78 60 78 Q70 78 70 70 Q70 64 60 52 Z', P),
  termometro: r(50, 10, 20, 76, '#fff9f0', 10) + c(60, 94, 16, V) + r(56, 40, 8, 50, V, 4),
  cartao: r(10, 30, 100, 62, O, 8) + r(10, 44, 100, 12, P) + r(22, 66, 22, 14, '#fff9f0', 2),
  caixa_forte: r(18, 22, 84, 84, '#9aa3aa', 6) + c(60, 64, 18, '#5E574F') + t('M60 46 L60 82 M42 64 L78 64'),
  urna_voto: r(22, 46, 76, 60, '#fff9f0', 4) + f('M48 20 L80 20 L80 44 L48 44 Z', CR) + t('M44 46 L76 46'),
  fogo: f('M60 10 Q90 44 82 76 Q78 104 60 108 Q42 104 38 76 Q34 52 54 38 Q52 56 62 62 Q68 40 60 10 Z', V) + f('M60 62 Q74 76 70 92 Q66 104 60 104 Q52 104 50 92 Q48 80 60 62 Z', O),
  seta_alta: f('M20 96 L60 24 L100 96 L74 96 L74 108 L46 108 L46 96 Z', VD),
  seta_baixa: f('M20 24 L60 96 L100 24 L74 24 L74 12 L46 12 L46 24 Z', V),
  cracha: r(26, 20, 68, 84, '#fff9f0', 6) + c(60, 50, 14, B) + t('M40 80 L80 80 M44 92 L76 92'),
  terra: f('M8 100 Q30 60 60 76 Q90 92 112 64 L112 108 L8 108 Z', '#cfe0c3') + t('M60 76 L60 40') + c(60, 34, 12, VD),
};

// BONECO DE PALITO articulado. pose: parado, andando, apontando, pensando, comemorando, preocupado, segurando, acenando
// fase (-1 a 1) balança pernas e braços ao andar. Devolve só os traços (o resto: cabeça e o que segura).
export const BONECO_JS = `function bonecoTracos(pose, fase){
  fase = fase || 0; const s = fase;
  const S='M60 46', H='M60 74';
  let bE=[[50,60],[46,76]], bD=[[70,60],[74,76]], pE=[[54,91],[50,108]], pD=[[66,91],[70,108]];
  if(pose==='andando'){ pE=[[60-7*s,91],[60-15*s,108]]; pD=[[60+7*s,91],[60+15*s,108]]; bE=[[60+8*s,60],[60+12*s,75]]; bD=[[60-8*s,60],[60-12*s,75]]; }
  if(pose==='apontando'){ bD=[[77,47],[95,42]]; }
  if(pose==='pensando'){ bD=[[74,60],[64,40]]; }
  if(pose==='comemorando'){ bE=[[47,33],[40,17]]; bD=[[73,33],[80,17]]; }
  if(pose==='preocupado'){ bE=[[42,40],[51,22]]; bD=[[78,40],[69,22]]; }
  if(pose==='segurando'){ bD=[[72,58],[84,56]]; }
  if(pose==='empurrando'){ bE=[[72,50],[88,48]]; bD=[[74,54],[90,54]]; pE=[[52,92],[40,108]]; pD=[[62,92],[66,108]]; }
  if(pose==='carregando'){ bE=[[46,36],[48,14]]; bD=[[74,36],[72,14]]; }
  if(pose==='mao_na_cabeca'){ bE=[[50,60],[46,76]]; bD=[[76,38],[66,16]]; }
  if(pose==='acenando'){ const a=Math.sin(fase*Math.PI)*8; bD=[[74,36],[80+a,18]]; }
  const l=(o,[a,b])=>o+' L'+a[0]+' '+a[1]+' L'+b[0]+' '+b[1];
  return 'M60 34 L60 74 '+l(S,bE)+' '+l(S,bD)+' '+l(H,pE)+' '+l(H,pD);
}`;
const bonecoTracos = new Function(BONECO_JS + '; return bonecoTracos;')();
// boneco completo: cabeça cheia, traços (pathLength=1 para "desenhar"), item na mão (ícone pequeno)
export function bonecoSVG({ pose = 'parado', cor = P, item = '', tam = 160, espelhar = false, id = '' } = {}) {
  const itemSvg = item && ICONES[item] ? `<g transform="translate(${pose === 'segurando' ? 78 : 66},${pose === 'segurando' ? 40 : 52}) scale(.32)">${ICONES[item]}</g>` : '';
  return `<svg class="ico boneco" viewBox="0 0 120 120" width="${tam}" height="${tam}" ${id ? `data-b="${id}"` : ''} data-pose="${pose}" style="overflow:visible${espelhar ? ';transform:scaleX(-1)' : ''}"><circle class="pr" cx="60" cy="22" r="12" fill="${cor}" stroke="${cor}" stroke-width="2" pathLength="1"/><path class="tr" pathLength="1" d="${bonecoTracos(pose, 0)}" fill="none" stroke="${cor}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>${itemSvg}</svg>`;
}
export const temIcone = (n) => Boolean(ICONES[n]);

const escT = (x = '') => String(x).replace(/&/g, '&amp;').replace(/</g, '&lt;');
// ícones com texto dentro (o texto vem do roteiro, em "texto")
const COM_TEXTO = {
  etiqueta: (x) => f('M6 30 L88 30 L114 60 L88 90 L6 90 Z', '#fff9f0') + c(96, 60, 5, 'none') + `<text x="46" y="${x.length > 6 ? 66 : 70}" font-family="PT Serif" font-weight="700" font-size="${x.length > 7 ? 15 : x.length > 5 ? 19 : 24}" fill="${V}" text-anchor="middle">${escT(x)}</text>`,
  carimbo: (x) => `<g transform="rotate(-10 60 60)"><rect class="pr" x="6" y="38" width="108" height="44" rx="6" fill="none" stroke="${V}" stroke-width="5" pathLength="1"/><text x="60" y="${x.length > 9 ? 66 : 70}" font-family="PT Sans Narrow" font-weight="700" font-size="${x.length > 12 ? 13 : x.length > 9 ? 16 : 26}" fill="${V}" text-anchor="middle" letter-spacing="${x.length > 12 ? 0 : 1}">${escT(x).toUpperCase()}</text></g>`,
  folhinha: (x) => { const [a, b] = String(x).split('|').map((y) => y.trim()); return r(18, 18, 84, 90, '#fff9f0', 6) + r(18, 18, 84, 26, V, 6) + t('M38 10 L38 26 M82 10 L82 26') + `<text x="60" y="38" font-family="PT Sans Narrow" font-weight="700" font-size="16" fill="${CR}" text-anchor="middle">${escT(b ? a : 'ANO').toUpperCase()}</text><text x="60" y="${(b || a).length > 3 ? 84 : 92}" font-family="PT Serif" font-weight="700" font-size="${(b || a).length > 5 ? 19 : (b || a).length > 3 ? 26 : 44}" fill="${P}" text-anchor="middle">${escT(b || a)}</text>`; },
  placa: (x) => t('M60 70 L60 112') + r(10, 20, 100, 50, '#fff9f0', 4) + `<text x="60" y="51" font-family="PT Sans Narrow" font-weight="700" font-size="${x.length > 10 ? 14 : 20}" fill="${P}" text-anchor="middle">${escT(x).toUpperCase()}</text>`,
  caixa: (x) => r(14, 30, 92, 60, '#fff9f0', 4) + `<text x="60" y="${x.length > 6 ? 66 : 72}" font-family="PT Serif" font-weight="700" font-size="${x.length > 8 ? 18 : x.length > 5 ? 24 : 34}" fill="${P}" text-anchor="middle">${escT(x)}</text>`,
  botao_texto: (x) => r(32, 60, 56, 48, '#9aa3aa', 3) + f('M28 60 Q28 44 60 44 Q92 44 92 60 Z', V) + `<text x="60" y="90" font-family="PT Sans Narrow" font-weight="700" font-size="13" fill="${P}" text-anchor="middle">${escT(x).toUpperCase()}</text>`,
};
export const ICONES_COM_TEXTO = Object.keys(COM_TEXTO);
export function iconeTexto(nome, texto, tam = 120) {
  return `<svg class="ico" viewBox="0 0 120 120" width="${tam}" height="${tam}" style="overflow:visible">${COM_TEXTO[nome](String(texto || ''))}</svg>`;
}

// PERSONAGEM DE TERNO (pessoa real citada na notícia; sem desenhar o rosto de verdade): cabeça redonda, olhos de ponto,
// terno preto, gravata vermelha. O nome vai no crachá (rótulo).
export function personagemSVG({ tam = 160, oculos = false, gravata = V, mulher = false } = {}) {
  const pele = '#F3D9B8';
  const cabelo = mulher ? `<path d="M44 24 Q44 6 60 6 Q76 6 76 24 L78 40 Q70 34 72 22 Q60 18 48 22 Q50 34 42 40 Z" fill="${P}"/>` : `<path d="M47 16 Q60 4 73 16 Q66 12 60 13 Q54 12 47 16 Z" fill="${P}"/>`;
  const o = oculos ? `<circle cx="54" cy="25" r="5" fill="none" stroke="${P}" stroke-width="2"/><circle cx="66" cy="25" r="5" fill="none" stroke="${P}" stroke-width="2"/><path d="M59 25 L61 25" stroke="${P}" stroke-width="2"/>` : '';
  return `<svg class="ico boneco" viewBox="0 0 120 120" width="${tam}" height="${tam}" style="overflow:visible">
<path class="tr" pathLength="1" d="M52 84 L50 112 M68 84 L70 112" stroke="${P}" stroke-width="5" stroke-linecap="round" fill="none"/>
<path class="pr" pathLength="1" d="M42 46 Q60 38 78 46 L80 86 L40 86 Z" fill="${P}" stroke="${P}" stroke-width="3"/>
<path class="pr" pathLength="1" d="M54 42 L60 54 L66 42 Z" fill="#fff9f0" stroke="${P}" stroke-width="2"/>
<path class="pr" pathLength="1" d="M58 48 L62 48 L64 70 L60 76 L56 70 Z" fill="${gravata}" stroke="${P}" stroke-width="1.5"/>
<path class="tr" pathLength="1" d="M42 50 L34 82 M78 50 L86 82" stroke="${P}" stroke-width="6" stroke-linecap="round" fill="none"/>
<circle class="pr" cx="60" cy="25" r="16" fill="${pele}" stroke="${P}" stroke-width="3" pathLength="1"/>${cabelo}
<circle cx="54" cy="25" r="2" fill="${P}"/><circle cx="66" cy="25" r="2" fill="${P}"/><path d="M55 33 Q60 36 65 33" stroke="${P}" stroke-width="2" fill="none" stroke-linecap="round"/>${o}
</svg>`;
}

export const LISTA = Object.keys(ICONES);
export function icone(nome, tam = 120) {
  const svg = ICONES[nome] || ICONES.documento;
  return `<svg class="ico" viewBox="0 0 120 120" width="${tam}" height="${tam}">${svg}</svg>`;
}
export { boneco };
