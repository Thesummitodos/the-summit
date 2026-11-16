type I = { u: string; t: string; f: string; g: string; i: string; b: string };

const q = new URLSearchParams(location.search).get('q')?.trim() || '';
const inp = document.getElementById('bq') as HTMLInputElement;
const res = document.getElementById('bres')!;
const tt = document.getElementById('bq-t')!;
const tn = document.getElementById('bq-n')!;
inp.value = q;

const ESC: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' };
const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ESC[c]);
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

if (q) {
  tt.textContent = `Resultados para "${q}"`;
  fetch('/busca.json').then((r) => r.json()).then((idx: I[]) => {
    const termos = norm(q).split(/\s+/).filter(Boolean);
    const tudo = (x: I) => norm(`${x.t} ${x.f} ${x.g} ${x.b}`);
    const pontua = (x: I) => termos.reduce((s, t) => s + (norm(x.t).includes(t) ? 5 : 0) + (norm(x.f + ' ' + x.g).includes(t) ? 2 : 0) + (norm(x.b).includes(t) ? 1 : 0), 0);
    const ok = idx.filter((x) => termos.every((t) => tudo(x).includes(t))).sort((a, b) => pontua(b) - pontua(a));
    tn.textContent = ok.length === 1 ? '1 matéria encontrada.' : `${ok.length} matérias encontradas.`;
    res.innerHTML = ok.length
      ? ok.map((x) => {
          const foto = x.i ? `<div class="foto r43"><img src="${esc(x.i)}" alt="" loading="lazy"></div>` : '<div class="foto r43 vazia"><span>Foto a enviar</span></div>';
          return `<a href="${x.u}" class="row">${foto}<div><div class="tag">${esc(x.g)}</div><h3 class="h">${esc(x.t)}</h3><p>${esc(x.f)}</p></div></a>`;
        }).join('')
      : '<div class="empty">Nada encontrado. Tente outro termo, como Zanin, Nvidia ou dólar.</div>';
  }).catch(() => { res.innerHTML = '<div class="empty">A busca está indisponível no momento.</div>'; });
} else {
  inp.focus();
}
