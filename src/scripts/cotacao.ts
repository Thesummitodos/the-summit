import { nf, quando, fmtValor, fmtVar, dir } from './mkt';

const box = document.getElementById('cdet');
if (box) {
  const id = box.dataset.id!;
  const cv = document.getElementById('cv')!;
  const svg = document.querySelector('#bch svg')!;
  const st = document.getElementById('cst')!;
  const nota = document.getElementById('cnota')!;
  const base = nota.textContent || '';

  function desenha(pts: { d: string; v: number }[], dd: string) {
    if (pts.length < 2) { svg.innerHTML = '<text x="20" y="40" fill="#5E574F" font-size="18">Sem dados suficientes para o gráfico neste período.</text>'; return; }
    const W = 700, H = 300, vs = pts.map((p) => p.v), mn = Math.min(...vs), mx = Math.max(...vs);
    const xy = pts.map((p, i) => [(i / (pts.length - 1)) * W, H - 20 - ((p.v - mn) / (mx - mn || 1)) * (H - 50)]);
    const d = 'M' + xy.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L');
    const cor = dd === 'up' ? 'var(--verde)' : dd === 'dn' ? 'var(--verm)' : 'var(--cinza)';
    const fill = dd === 'up' ? 'rgba(47,107,58,.1)' : dd === 'dn' ? 'rgba(179,50,31,.1)' : 'rgba(94,87,79,.08)';
    let g = '';
    for (let i = 0; i < 5; i++) { const y = 20 + (i * (H - 40)) / 4; g += `<line x1="0" x2="${W}" y1="${y}" y2="${y}" stroke="#d9d2c5"/>`; }
    const l = xy[xy.length - 1];
    svg.innerHTML = `${g}<path d="${d} L${W} ${H} L0 ${H}Z" fill="${fill}"/><path d="${d}" fill="none" stroke="${cor}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/><circle cx="${l[0]}" cy="${l[1]}" r="6" fill="${cor}"/>`;
  }

  function carrega(p: string) {
    document.querySelectorAll<HTMLButtonElement>('.rgs button').forEach((b) => b.classList.toggle('on', b.dataset.r === p));
    fetch(`/api/cotacoes?id=${id}&periodo=${p}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then((x) => {
        if (!x.ok) throw new Error('sem dados');
        const dd = dir(x);
        cv.className = 'cv ' + dd;
        cv.innerHTML = `<b>${fmtValor(x)}</b><span>${fmtVar(x)}</span>`;
        desenha(x.pontos, dd);
        const vs: number[] = x.pontos.map((q: { v: number }) => q.v);
        const c = x.casas ?? 2, pre = x.pre || '', suf = x.suf ? (x.suf.startsWith('%') ? x.suf : ' ' + x.suf) : '';
        const f = (n: number) => pre + nf(n, c) + suf;
        const linhas = [[x.freq === 'm' ? 'Mês do dado' : 'Data do dado', quando(x)], ['Máxima no período', f(Math.max(...vs))], ['Mínima no período', f(Math.min(...vs))], ['Início do período', f(vs[0])], ['Pontos no período', String(vs.length)], ['Fonte', 'Banco Central']];
        st.innerHTML = linhas.map((s) => `<div><span>${s[0]}</span><b>${s[1]}</b></div>`).join('');
        nota.textContent = base + (x.atrasado ? ' Atenção: a fonte não respondeu; exibindo o último valor disponível, que pode estar desatualizado.' : '');
      })
      .catch(() => { cv.innerHTML = '<b>—</b><span class="indisp">Dados indisponíveis no momento</span>'; svg.innerHTML = ''; st.innerHTML = ''; });
  }

  document.querySelectorAll<HTMLButtonElement>('.rgs button').forEach((b) => b.addEventListener('click', () => carrega(b.dataset.r!)));
  carrega(box.dataset.ini || '1M');
}
