import { abrir, render } from './pdf';

const box = document.getElementById('leitor');
if (box) {
  const url = box.dataset.pdf!;
  const mapa: Record<string, { titulo: string; materia: string }> = JSON.parse(box.dataset.mapa || '{}');
  const th = document.getElementById('rdth')!;
  const cv = document.getElementById('rdcv') as HTMLCanvasElement;
  const lbl = document.getElementById('rdl')!;
  const lk = document.getElementById('rdlk')!;
  let atual = 1, total = 0, fila: Promise<void> = Promise.resolve();
  const largura = () => Math.min(1400, cv.parentElement?.clientWidth || 800);

  function ir(n: number) {
    if (!total) return;
    atual = Math.max(1, Math.min(total, n));
    lbl.textContent = `Página ${atual} de ${total}`;
    cv.setAttribute('aria-label', `Página ${atual} da edição`);
    th.querySelectorAll('button').forEach((b, i) => {
      b.classList.toggle('on', i + 1 === atual);
      if (i + 1 === atual) b.setAttribute('aria-current', 'true'); else b.removeAttribute('aria-current');
    });
    const m = mapa[atual];
    lk.innerHTML = m && m.materia ? `Esta página no site: <a href="/materia/${encodeURIComponent(m.materia)}">ler a matéria completa →</a>` : '';
    const alvo = atual;
    fila = fila.then(() => (alvo === atual ? render(url, alvo, cv, largura()) : undefined)).catch(() => {});
  }

  abrir(url).then(async (doc: any) => {
    total = doc.numPages;
    for (let i = 1; i <= total; i++) {
      const b = document.createElement('button'); b.type = 'button';
      const c = document.createElement('canvas'); c.setAttribute('aria-hidden', 'true');
      const s = document.createElement('span'); s.textContent = `${i}. ${mapa[i]?.titulo || 'Página ' + i}`;
      b.setAttribute('aria-label', `Ir para a página ${i}${mapa[i] ? ': ' + mapa[i].titulo : ''}`);
      b.append(c, s); b.addEventListener('click', () => ir(i)); th.appendChild(b);
    }
    ir(1);
    const mini = Array.from(th.querySelectorAll('canvas')) as HTMLCanvasElement[];
    for (let i = 0; i < mini.length; i++) { try { await render(url, i + 1, mini[i], 150); } catch {} }
  }).catch(() => { lbl.textContent = 'Não foi possível abrir a edição aqui. Use o botão Baixar PDF.'; });

  document.getElementById('rdp')!.addEventListener('click', () => ir(atual - 1));
  document.getElementById('rdn')!.addEventListener('click', () => ir(atual + 1));
  addEventListener('keydown', (e) => {
    const t = e.target as HTMLElement;
    if (t && /INPUT|TEXTAREA/.test(t.tagName)) return;
    if (e.key === 'ArrowRight') ir(atual + 1); else if (e.key === 'ArrowLeft') ir(atual - 1);
  });
  let sx = 0;
  cv.addEventListener('touchstart', (e) => (sx = e.touches[0].clientX), { passive: true });
  cv.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx; if (Math.abs(dx) > 50) ir(atual + (dx < 0 ? 1 : -1)); }, { passive: true });
  let t: ReturnType<typeof setTimeout>;
  addEventListener('resize', () => { clearTimeout(t); t = setTimeout(() => ir(atual), 250); });
}
