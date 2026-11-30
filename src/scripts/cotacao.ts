// Página de uma cotação (/cotacoes/[id]): gráfico interativo no estilo do Google Finanças.
// Eixo de baixo com anos/meses/dias conforme o período, valores do lado direito, linhas de grade
// e, ao passar o mouse ou o dedo, linha vertical com o valor e a data de cada ponto.
import { nf, quando, fmtValor, fmtVar, dir } from './mkt';

type P = { d: string; v: number };
const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const SEM = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
const NOMES: Record<string, string> = { '5D': '5 dias', '1M': '1 mês', '6M': '6 meses', ANO: 'no ano', '1A': '1 ano', '5A': '5 anos', '10A': '10 anos', '20A': '20 anos' };
const NS = 'http://www.w3.org/2000/svg';

const box = document.getElementById('cdet');
if (box) {
  const id = box.dataset.id!;
  const cv = document.getElementById('cv')!;
  const wrap = document.getElementById('bch')!;
  const svg = wrap.querySelector('svg')!;
  const dica = document.getElementById('cdica')!;
  const pv = document.getElementById('cpv')!;
  const st = document.getElementById('cst')!;
  const nota = document.getElementById('cnota')!;
  const base = nota.textContent || '';

  let pts: P[] = [];
  let x: any = null;
  let periodo = box.dataset.ini || '1A';
  let foco = -1;
  let geo: { L: number; T: number; pw: number; ph: number; mn: number; mx: number } | null = null;

  const mensal = () => x?.freq === 'm';
  const casas = () => x?.casas ?? 2;
  const fmt = (n: number) => { const s = x?.suf ? (x.suf.startsWith('%') ? x.suf : ' ' + x.suf) : ''; return (x?.pre || '') + nf(n, casas()) + s; };
  const dataLonga = (iso: string) => {
    const [a, m, d] = iso.split('-').map(Number);
    if (mensal()) return `${MES[m - 1]}/${a}`;
    const w = new Date(Date.UTC(a, m - 1, d)).getUTCDay();
    return `${SEM[w]}, ${d} ${MES[m - 1]} ${a}`;
  };

  // diferença entre o início do período e o ponto i: moedas em R$ e %, taxas em pontos percentuais
  function mudanca(i: number) {
    const a = pts[0].v, b = pts[i].v, dif = b - a;
    const sinal = dif > 1e-12 ? '+' : dif < -1e-12 ? '−' : '';
    const cls = sinal === '+' ? 'up' : sinal === '−' ? 'dn' : '';
    let t: string;
    if (x.tipo === 'moeda') {
      const pct = a ? (b / a - 1) * 100 : 0;
      t = `${sinal}${x.pre || ''}${nf(Math.abs(dif), casas())}${x.suf && !x.suf.startsWith('%') ? ' ' + x.suf : ''} (${sinal}${nf(Math.abs(pct), 2)}%)`;
    } else t = `${sinal}${nf(Math.abs(dif), 2)} p.p.`;
    return { t, cls };
  }

  function mostraMudanca(i: number) {
    if (pts.length < 2) { pv.innerHTML = ''; return; }
    const m = mudanca(i);
    const fim = i === pts.length - 1;
    pv.className = 'cpv ' + m.cls;
    pv.innerHTML = `<b>${m.t}</b> <span>${fim ? (periodo === 'ANO' ? 'no ano' : 'em ' + NOMES[periodo]) : 'de ' + dataLonga(pts[0].d) + ' a ' + dataLonga(pts[i].d)}</span>`;
  }

  // marcas "redondas" do eixo dos valores
  function marcasY(mn: number, mx: number, n = 5) {
    const bruto = (mx - mn || Math.abs(mx) || 1) / n;
    const pot = Math.pow(10, Math.floor(Math.log10(bruto)));
    const passo = [1, 2, 2.5, 5, 10].map((k) => k * pot).find((k) => k >= bruto)!;
    const ini = Math.floor(mn / passo) * passo, fim = Math.ceil(mx / passo) * passo;
    const out: number[] = [];
    for (let v = ini; v <= fim + passo / 2; v += passo) out.push(+v.toFixed(10));
    return { out, passo };
  }

  // marcas do eixo do tempo: anos, meses ou dias, conforme o tamanho do período e a largura da tela
  function marcasX(pw: number) {
    const n = pts.length;
    const dias = (Date.parse(pts[n - 1].d) - Date.parse(pts[0].d)) / 864e5;
    const cabe = Math.max(2, Math.floor(pw / 70));
    const lista: { i: number; t: string; forte?: boolean }[] = [];
    if (periodo === '5D' || n <= 8) {
      pts.forEach((p, i) => { const [, m, d] = p.d.split('-').map(Number); lista.push({ i, t: `${d} ${MES[m - 1]}` }); });
    } else if (dias > 730) {
      // anos: primeiro ponto de cada ano
      let ult = '';
      pts.forEach((p, i) => { const a = p.d.slice(0, 4); if (a !== ult) { if (ult && i > 0) lista.push({ i, t: a, forte: true }); ult = a; } });
    } else if (dias > 45) {
      // meses: primeiro ponto de cada mês (janeiro mostra o ano)
      let ult = '';
      pts.forEach((p, i) => { const am = p.d.slice(0, 7); if (am !== ult) { if (ult) { const m = +am.slice(5); lista.push({ i, t: m === 1 ? am.slice(0, 4) : MES[m - 1], forte: m === 1 }); } ult = am; } });
    } else {
      // dias: primeiro dia útil de cada semana (o dia da semana "volta" em relação ao ponto anterior)
      const dia = (s: string) => new Date(Date.parse(s)).getUTCDay();
      pts.forEach((p, i) => { if (i > 0 && dia(p.d) < dia(pts[i - 1].d)) { const [, m, d] = p.d.split('-').map(Number); lista.push({ i, t: `${d} ${MES[m - 1]}` }); } });
    }
    if (lista.length <= cabe) return lista;
    // muitas marcas: fica com uma a cada k, preferindo as "fortes" (virada de ano)
    const k = Math.ceil(lista.length / cabe);
    const fortes = lista.filter((q) => q.forte);
    if (fortes.length >= 2 && fortes.length <= cabe) return fortes.filter((_, j) => j % Math.ceil(fortes.length / cabe) === 0);
    return lista.filter((_, j) => j % k === 0);
  }

  function el(tag: string, at: Record<string, string | number>, txt?: string) {
    const e = document.createElementNS(NS, tag);
    for (const k in at) e.setAttribute(k, String(at[k]));
    if (txt != null) e.textContent = txt;
    return e;
  }

  function desenha() {
    svg.innerHTML = '';
    dica.hidden = true;
    const W = Math.max(260, Math.round(svg.getBoundingClientRect().width));
    const H = W < 560 ? 260 : 340;
    svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
    svg.style.height = H + 'px';
    if (pts.length < 2) { svg.appendChild(el('text', { x: 10, y: 40, fill: '#5E574F', 'font-size': 16 }, 'Sem dados suficientes para o gráfico neste período.')); geo = null; return; }

    const vs = pts.map((p) => p.v);
    let mn = Math.min(...vs), mx = Math.max(...vs);
    const folga = (mx - mn || Math.abs(mx) * 0.02 || 1) * 0.08;
    const ys = marcasY(mn - folga, mx + folga);
    mn = ys.out[0]; mx = ys.out[ys.out.length - 1];
    // casas decimais dos rótulos = as do passo (0,025 -> 3 casas; 50 -> nenhuma)
    let cy = 0;
    while (cy < 5 && Math.abs(ys.passo * 10 ** cy - Math.round(ys.passo * 10 ** cy)) > 1e-7) cy++;
    const rot = (v: number) => nf(v, cy);
    // largura da coluna dos valores conforme o maior rótulo
    const R = Math.max(...ys.out.map((v) => rot(v).length)) * 8 + 14;
    const L = 4, T = 12, B = 30, pw = W - L - R, ph = H - T - B;
    geo = { L, T, pw, ph, mn, mx };
    const X = (i: number) => L + (i / (pts.length - 1)) * pw;
    const Y = (v: number) => T + ph - ((v - mn) / (mx - mn || 1)) * ph;

    const dd = pts[pts.length - 1].v > pts[0].v ? 'up' : pts[pts.length - 1].v < pts[0].v ? 'dn' : '';
    const cor = dd === 'up' ? '#2F6B3A' : dd === 'dn' ? '#B3321F' : '#5E574F';
    wrap.style.setProperty('--cor', cor);

    const defs = el('defs', {});
    const gr = el('linearGradient', { id: 'cgrad', x1: 0, x2: 0, y1: 0, y2: 1 });
    gr.appendChild(el('stop', { offset: '0%', 'stop-color': cor, 'stop-opacity': 0.22 }));
    gr.appendChild(el('stop', { offset: '100%', 'stop-color': cor, 'stop-opacity': 0 }));
    defs.appendChild(gr); svg.appendChild(defs);

    // grade horizontal + valores à direita
    for (const v of ys.out) {
      const y = Y(v);
      svg.appendChild(el('line', { x1: L, x2: L + pw, y1: y, y2: y, stroke: '#d9d2c5', 'stroke-width': 1 }));
      svg.appendChild(el('text', { x: L + pw + 8, y: y + 4, class: 'ax' }, rot(v)));
    }
    // marcas do tempo + linha vertical tracejada
    for (const m of marcasX(pw)) {
      const xx = X(m.i);
      svg.appendChild(el('line', { x1: xx, x2: xx, y1: T, y2: T + ph, stroke: '#d9d2c5', 'stroke-dasharray': '3 4' }));
      svg.appendChild(el('text', { x: Math.min(Math.max(xx, L + 14), L + pw - 14), y: H - 9, 'text-anchor': 'middle', class: 'ax' + (m.forte ? ' ax-f' : '') }, m.t));
    }

    const linha = 'M' + pts.map((p, i) => X(i).toFixed(1) + ' ' + Y(p.v).toFixed(1)).join(' L');
    svg.appendChild(el('path', { d: `${linha} L${(L + pw).toFixed(1)} ${T + ph} L${L} ${T + ph}Z`, fill: 'url(#cgrad)' }));
    svg.appendChild(el('path', { d: linha, fill: 'none', stroke: cor, 'stroke-width': pts.length > 600 ? 1.6 : 2.2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round' }));
    // um ponto em cada dado quando são poucos (5 dias, mensais curtos)
    if (pts.length <= 14) pts.forEach((p, i) => svg.appendChild(el('circle', { cx: X(i), cy: Y(p.v), r: 3, fill: cor })));

    // mira do mouse (escondida até passar por cima)
    const g = el('g', { id: 'cmira', visibility: 'hidden' });
    g.appendChild(el('line', { id: 'cml', x1: 0, x2: 0, y1: T, y2: T + ph, stroke: '#191612', 'stroke-width': 1 }));
    g.appendChild(el('circle', { id: 'cmc', cx: 0, cy: 0, r: 5.5, fill: cor, stroke: '#F2EEE7', 'stroke-width': 2.5 }));
    svg.appendChild(g);
    svg.appendChild(el('rect', { x: L, y: 0, width: pw, height: H, fill: 'transparent', id: 'calvo' }));
    if (foco >= 0) mira(foco);
  }

  function mira(i: number) {
    if (!geo || pts.length < 2) return;
    i = Math.max(0, Math.min(pts.length - 1, i));
    foco = i;
    const { L, T, pw, ph, mn, mx } = geo;
    const xx = L + (i / (pts.length - 1)) * pw;
    const yy = T + ph - ((pts[i].v - mn) / (mx - mn || 1)) * ph;
    const g = svg.querySelector('#cmira')!;
    g.setAttribute('visibility', 'visible');
    const ln = svg.querySelector('#cml')!; ln.setAttribute('x1', String(xx)); ln.setAttribute('x2', String(xx));
    const c = svg.querySelector('#cmc')!; c.setAttribute('cx', String(xx)); c.setAttribute('cy', String(yy));
    dica.hidden = false;
    dica.innerHTML = `<b>${fmt(pts[i].v)}</b><span>${dataLonga(pts[i].d)}</span>`;
    // a caixinha acompanha a linha, sem sair do quadro
    const rs = svg.getBoundingClientRect(), rw = wrap.getBoundingClientRect();
    const px = rs.left - rw.left + xx * (rs.width / svg.viewBox.baseVal.width), larg = dica.offsetWidth;
    dica.style.left = Math.max(4, Math.min(wrap.clientWidth - larg - 4, px - larg / 2)) + 'px';
    mostraMudanca(i);
  }

  function solta() {
    foco = -1;
    svg.querySelector('#cmira')?.setAttribute('visibility', 'hidden');
    dica.hidden = true;
    if (pts.length >= 2) mostraMudanca(pts.length - 1);
  }

  function indiceDe(ev: PointerEvent) {
    if (!geo) return -1;
    const r = svg.getBoundingClientRect();
    const vx = ((ev.clientX - r.left) / r.width) * svg.viewBox.baseVal.width;
    return Math.round(((vx - geo.L) / geo.pw) * (pts.length - 1));
  }
  svg.addEventListener('pointermove', (ev) => { if (geo) mira(indiceDe(ev)); });
  svg.addEventListener('pointerdown', (ev) => { if (geo) mira(indiceDe(ev)); });
  svg.addEventListener('pointerleave', (ev) => { if (ev.pointerType === 'mouse') solta(); });
  // no celular a linha fica no último toque; tocar fora do gráfico solta
  document.addEventListener('pointerdown', (ev) => { if (!wrap.contains(ev.target as Node)) solta(); });
  // teclado: setas andam dia a dia (ou mês a mês), Home/End vão para as pontas
  svg.addEventListener('keydown', (ev) => {
    if (!pts.length) return;
    const passo = ev.shiftKey ? 10 : 1;
    const atual = foco < 0 ? pts.length - 1 : foco;
    if (ev.key === 'ArrowLeft') mira(atual - passo);
    else if (ev.key === 'ArrowRight') mira(atual + passo);
    else if (ev.key === 'Home') mira(0);
    else if (ev.key === 'End') mira(pts.length - 1);
    else if (ev.key === 'Escape') solta();
    else return;
    ev.preventDefault();
  });
  svg.addEventListener('blur', solta);

  let larguraAntes = 0;
  new ResizeObserver(() => { if (wrap.clientWidth !== larguraAntes) { larguraAntes = wrap.clientWidth; desenha(); } }).observe(wrap);

  let pedido = 0;
  function carrega(p: string) {
    periodo = p;
    const meu = ++pedido;
    document.querySelectorAll<HTMLButtonElement>('.rgs button').forEach((b) => { const on = b.dataset.r === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); });
    wrap.classList.add('carregando');
    fetch(`/api/cotacoes?id=${id}&periodo=${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((d) => {
        if (meu !== pedido) return;
        if (!d.ok) throw new Error('sem dados');
        x = d; pts = d.pontos || []; foco = -1;
        const dd = dir(d);
        cv.className = 'cv ' + dd;
        cv.innerHTML = `<b>${fmtValor(d)}</b><span>${fmtVar(d)}</span>`;
        desenha();
        mostraMudanca(pts.length - 1);
        const vs = pts.map((q) => q.v);
        const iMax = vs.indexOf(Math.max(...vs)), iMin = vs.indexOf(Math.min(...vs));
        const linhas = [
          [mensal() ? 'Mês do dado' : 'Data do dado', quando(d)],
          ['Máxima no período', vs.length ? `${fmt(vs[iMax])} <small>${dataLonga(pts[iMax].d)}</small>` : '—'],
          ['Mínima no período', vs.length ? `${fmt(vs[iMin])} <small>${dataLonga(pts[iMin].d)}</small>` : '—'],
          ['Início do período', vs.length ? `${fmt(vs[0])} <small>${dataLonga(pts[0].d)}</small>` : '—'],
          [mensal() ? 'Meses no gráfico' : 'Dias no gráfico', String(vs.length)],
          ['Fonte', 'Banco Central'],
        ];
        st.innerHTML = linhas.map((s) => `<div><span>${s[0]}</span><b>${s[1]}</b></div>`).join('');
        svg.setAttribute('aria-label', `Gráfico de ${d.nome} em ${NOMES[p]}: de ${fmt(vs[0])} em ${dataLonga(pts[0].d)} a ${fmt(vs[vs.length - 1])} em ${dataLonga(pts[pts.length - 1].d)}. Use as setas para ver cada dia.`);
        nota.textContent = base + (d.atrasado ? ' Atenção: a fonte não respondeu; exibindo o último valor disponível, que pode estar desatualizado.' : '');
      })
      .catch(() => { if (meu !== pedido) return; cv.innerHTML = '<b>—</b><span class="indisp">Dados indisponíveis no momento</span>'; pts = []; svg.innerHTML = ''; pv.innerHTML = ''; st.innerHTML = ''; })
      .finally(() => { if (meu === pedido) wrap.classList.remove('carregando'); });
  }

  document.querySelectorAll<HTMLButtonElement>('.rgs button').forEach((b) => b.addEventListener('click', () => carrega(b.dataset.r!)));
  carrega(periodo);
}
