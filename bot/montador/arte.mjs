// ARTE DA SEMANA (pedido do Henrique, 09/12/2026): a última página da revista é uma arte abstrata gerada por
// computador. Uma arte por semana, 4 por mês: quem salvar as 4 artes do mês ganha uma caneca do The Summit com
// a arte que escolher. Sem IA e sem internet: a arte sai de uma "semente" (ano, mês e semana), então a mesma
// semana dá sempre a mesma arte (todas as edições da semana repetem) e cada semana dá uma diferente.
//
// Estilos (um por semana do mês, para as 4 do mês nunca serem parecidas): 1 mosaico, 2 psicodélico,
// 3 linhas, 4 degradê. As cores sorteiam entre colorido, monocromático, preto e branco e as cores da marca.
// Uso: arteDaSemana('10/12/2026') -> { svg, n, mes, ano, estilo, paleta, codigo }
//      node arte.mjs 10/12/2026 [pasta]  -> grava as artes das 4 semanas do mês em SVG (para conferir)

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const W = 595;
const H = 842;

function sorteador(semente) {
  let h = 2166136261;
  for (const c of String(semente)) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h += 0x6d2b79f5;
    let t = h;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const embaralhar = (l, r) => {
  for (let i = l.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [l[i], l[j]] = [l[j], l[i]];
  }
  return l;
};
const hsl = (h, s, l) => `hsl(${Math.round(((h % 360) + 360) % 360)} ${Math.round(s)}% ${Math.round(l)}%)`;

// paletas: lista de cores + fundo
function paleta(rnd, tipo) {
  const h0 = rnd() * 360;
  if (tipo === 'pb') return { nome: 'preto e branco', fundo: rnd() < 0.5 ? '#111' : '#F1F1EE', cores: ['#111111', '#F1F1EE', '#5a5a5a', '#BDBDBD'] };
  if (tipo === 'mono') return { nome: 'monocromática', fundo: hsl(h0, 55, 12), cores: [20, 32, 45, 58, 72, 86].map((l) => hsl(h0, 60 + rnd() * 25, l)) };
  if (tipo === 'marca') return { nome: 'cores da marca', fundo: '#1C1613', cores: ['#5E241B', '#E0A23A', '#F2C46D', '#F0D6D0', '#F1F1EE', '#8E2418'] };
  // colorido: tríade/análogas vibrantes
  const passos = rnd() < 0.5 ? [0, 120, 240, 60, 180, 300] : [0, 25, 50, 180, 205, 330];
  return { nome: 'colorida', fundo: hsl(h0 + 200, 50, 10), cores: passos.map((p) => hsl(h0 + p, 75 + rnd() * 20, 45 + rnd() * 20)) };
}
const pega = (rnd, l) => l[Math.floor(rnd() * l.length)];

// 1 · MOSAICO: grade de ladrilhos (quartos de círculo, triângulos, quadrados) em várias escalas
function mosaico(rnd, p) {
  const n = pega(rnd, [6, 7, 8, 9, 10]);
  const t = W / n;
  const linhas = Math.ceil(H / t);
  let out = `<rect width="${W}" height="${H}" fill="${p.fundo}"/>`;
  for (let y = 0; y < linhas; y++)
    for (let x = 0; x < n; x++) {
      const X = x * t;
      const Y = y * t;
      const a = pega(rnd, p.cores);
      let b = pega(rnd, p.cores);
      if (b === a) b = p.fundo;
      out += `<rect x="${X}" y="${Y}" width="${t + 0.5}" height="${t + 0.5}" fill="${a}"/>`;
      const f = Math.floor(rnd() * 6);
      const r = Math.floor(rnd() * 4);
      const cx = X + (r === 1 || r === 2 ? t : 0);
      const cy = Y + (r >= 2 ? t : 0);
      if (f === 0) out += `<path d="M${cx} ${cy} m0 0 ${r === 0 ? `L${X + t} ${Y} A${t} ${t} 0 0 1 ${X} ${Y + t}Z` : r === 1 ? `L${X + t} ${Y + t} A${t} ${t} 0 0 1 ${X} ${Y}Z` : r === 2 ? `L${X} ${Y + t} A${t} ${t} 0 0 1 ${X + t} ${Y}Z` : `L${X} ${Y} A${t} ${t} 0 0 1 ${X + t} ${Y + t}Z`}" fill="${b}"/>`;
      else if (f === 1) out += `<path d="M${X} ${Y} L${X + t} ${Y} L${r % 2 ? X : X + t} ${Y + t}Z" fill="${b}"/>`;
      else if (f === 2) out += `<circle cx="${X + t / 2}" cy="${Y + t / 2}" r="${t * (0.2 + rnd() * 0.25)}" fill="${b}"/>`;
      else if (f === 3) out += `<rect x="${X + t / 4}" y="${Y + t / 4}" width="${t / 2}" height="${t / 2}" fill="${b}" transform="rotate(45 ${X + t / 2} ${Y + t / 2})"/>`;
      else if (f === 4) for (let k = 1; k < 4; k++) out += `<rect x="${X}" y="${Y + (k * t) / 4 - t / 16}" width="${t}" height="${t / 8}" fill="${b}"/>`;
      else out += `<path d="M${X} ${Y + t / 2} A${t / 2} ${t / 2} 0 0 1 ${X + t} ${Y + t / 2}Z" fill="${b}" transform="rotate(${r * 90} ${X + t / 2} ${Y + t / 2})"/>`;
    }
  return out;
}

// 2 · PSICODÉLICO: anéis ondulados concêntricos, cada um de uma cor, a partir de um centro fora do meio
function psicodelico(rnd, p) {
  const cx = W * (0.25 + rnd() * 0.5);
  const cy = H * (0.25 + rnd() * 0.5);
  const ondas = 3 + Math.floor(rnd() * 9);
  const amp = 8 + rnd() * 28;
  const giro = rnd() * Math.PI;
  const passo = 14 + rnd() * 14;
  let out = `<rect width="${W}" height="${H}" fill="${p.fundo}"/>`;
  const max = Math.hypot(W, H);
  const aneis = [];
  for (let r = max; r > 6; r -= passo) aneis.push(r);
  aneis.forEach((r, k) => {
    let d = '';
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const rr = r + Math.sin(a * ondas + giro + k * 0.35) * amp * (r / max + 0.3);
      d += `${i ? 'L' : 'M'}${(cx + Math.cos(a) * rr).toFixed(1)} ${(cy + Math.sin(a) * rr).toFixed(1)}`;
    }
    out += `<path d="${d}Z" fill="${p.cores[k % p.cores.length]}"/>`;
  });
  return out;
}

// 3 · LINHAS: centenas de linhas seguindo um campo de correnteza (parece cabelo, vento ou mapa de relevo)
function linhas(rnd, p) {
  const f1 = 0.004 + rnd() * 0.01;
  const f2 = 0.004 + rnd() * 0.01;
  const fase = rnd() * 10;
  const ang = (x, y) => Math.sin(x * f1 + fase) * 2.2 + Math.cos(y * f2 - fase) * 2.2;
  let out = `<rect width="${W}" height="${H}" fill="${p.fundo}"/>`;
  const qtd = 420 + Math.floor(rnd() * 260);
  const grossa = rnd() < 0.4;
  for (let k = 0; k < qtd; k++) {
    let x = rnd() * W;
    let y = rnd() * H;
    let d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
    const passos = 30 + Math.floor(rnd() * 60);
    for (let i = 0; i < passos; i++) {
      const a = ang(x, y);
      x += Math.cos(a) * 6;
      y += Math.sin(a) * 6;
      d += `L${x.toFixed(1)} ${y.toFixed(1)}`;
    }
    const cor = p.cores.filter((c) => c !== p.fundo);
    out += `<path d="${d}" fill="none" stroke="${pega(rnd, cor)}" stroke-width="${(grossa ? 1.5 + rnd() * 4 : 0.5 + rnd() * 1.6).toFixed(2)}" stroke-linecap="round" opacity="${(0.55 + rnd() * 0.45).toFixed(2)}"/>`;
  }
  return out;
}

// 4 · DEGRADÊ: manchas grandes de cor que se misturam (desfoque), com grão por cima
function degrade(rnd, p) {
  let defs = `<filter id="bl" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="${60 + rnd() * 50}"/></filter>`;
  defs += `<filter id="gr"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" seed="${Math.floor(rnd() * 999)}"/><feColorMatrix values="0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0 0.5  0 0 0 0.18 0"/></filter>`;
  let out = `<defs>${defs}</defs><rect width="${W}" height="${H}" fill="${p.cores[0]}"/><g filter="url(#bl)">`;
  for (let k = 0; k < 7; k++) out += `<ellipse cx="${(rnd() * W).toFixed(0)}" cy="${(rnd() * H).toFixed(0)}" rx="${(120 + rnd() * 260).toFixed(0)}" ry="${(120 + rnd() * 300).toFixed(0)}" fill="${p.cores[(k + 1) % p.cores.length]}"/>`;
  out += `</g><rect width="${W}" height="${H}" filter="url(#gr)"/>`;
  // uma forma nítida por cima às vezes (faixa ou círculo), para não ficar só "fundo de tela"
  if (rnd() < 0.6) out += rnd() < 0.5 ? `<circle cx="${W / 2}" cy="${H * (0.35 + rnd() * 0.3)}" r="${120 + rnd() * 90}" fill="none" stroke="${p.cores[3 % p.cores.length]}" stroke-width="${2 + rnd() * 10}"/>` : `<rect x="0" y="${H * (0.3 + rnd() * 0.4)}" width="${W}" height="${6 + rnd() * 40}" fill="${p.cores[4 % p.cores.length]}" opacity=".85"/>`;
  return out;
}

const ESTILOS = [
  ['mosaico', mosaico],
  ['psicodélico', psicodelico],
  ['linhas', linhas],
  ['degradê', degrade],
];

// semana do mês: dias 1-7 = 1, 8-14 = 2, 15-21 = 3, 22 em diante = 4 (4 artes por mês)
export function arteDaSemana(data) {
  const [d, m, a] = String(data).split('/').map(Number);
  const n = Math.min(4, Math.ceil(d / 7));
  const rnd = sorteador(`the-summit-${a}-${m}-${n}`);
  // a ordem dos estilos muda a cada mês, mas no mesmo mês as 4 semanas têm os 4 estilos
  const ordem = embaralhar([0, 1, 2, 3], sorteador(`ordem-${a}-${m}`));
  const giro = Math.floor(sorteador(`giro-${a}-${m}`)() * 4);
  const [estilo, f] = ESTILOS[(ordem[n - 1] + giro) % 4];
  // as 4 semanas do mês também têm 4 paletas diferentes (colorida, monocromática, preto e branco, da marca)
  const tipos = embaralhar(['colorido', 'mono', 'pb', 'marca'], sorteador(`paleta-${a}-${m}`));
  const tipo = tipos[n - 1];
  const p = paleta(rnd, tipo);
  const corpo = f(rnd, p);
  const codigo = `${String(m).padStart(2, '0')}${String(a).slice(2)}-${n}${'ABCDEFGHJKLMNPQRSTUVWXYZ'[Math.floor(rnd() * 24)]}`;
  // assinatura THE SUMMIT na própria arte (vai junto para a caneca): bloco café com o nome, como um selo
  const selo = `<g><rect x="34" y="${H - 168}" width="300" height="74" fill="#1C1613"/><rect x="34" y="${H - 94}" width="300" height="8" fill="#E0A23A"/><text x="50" y="${H - 108}" font-family="Anton, Impact, 'Arial Narrow', sans-serif" font-size="58" fill="#F1F1EE" letter-spacing="1">THE <tspan fill="#E0A23A">SUMMIT</tspan></text></g>`;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">${corpo}${selo}</svg>`;
  return { svg, n, mes: MESES[m - 1], ano: a, estilo, paleta: p.nome, codigo };
}

// conferir: node arte.mjs 10/12/2026 [pasta]
if (process.argv[1]?.endsWith('arte.mjs')) {
  const { writeFileSync, mkdirSync } = await import('node:fs');
  const [, , data = '10/12/2026', pasta = '.'] = process.argv;
  mkdirSync(pasta, { recursive: true });
  const [, m, a] = data.split('/');
  for (const dia of [3, 10, 17, 24]) {
    const r = arteDaSemana(`${dia}/${m}/${a}`);
    writeFileSync(`${pasta}/arte-${a}-${m}-semana${r.n}.svg`, r.svg);
    console.log(`semana ${r.n}: ${r.estilo}, ${r.paleta}, código ${r.codigo}`);
  }
}
