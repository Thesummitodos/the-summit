import { carregar, fmtValor, fmtVar, dir, spark, quando, nf, type Item } from './mkt';

const RM = (() => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } })();
const $ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as T | null;
const $$ = <T extends Element = HTMLElement>(s: string, r: ParentNode = document) => Array.from(r.querySelectorAll(s)) as T[];

/* ===== abertura (uma vez por sessão) ===== */
(() => {
  const it = $('#intro'); if (!it) return;
  let foi = false;
  const fim = () => { if (foi) return; foi = true; try { sessionStorage.setItem('sm_intro', '1'); } catch {} it.classList.add('out'); setTimeout(() => { it.remove(); dispatchEvent(new Event('sm:intro-fim')); }, 1000); };
  it.addEventListener('click', fim); setTimeout(fim, 2700);
})();

/* ===== barra dourada ao navegar ===== */
const NB = $('#nbar');
function navBar() {
  if (RM || !NB) return;
  NB.style.transition = 'none'; NB.style.width = '0'; NB.style.opacity = '1'; void NB.offsetWidth;
  NB.style.transition = 'width 1.2s cubic-bezier(.3,.7,.2,1)'; NB.style.width = '85%';
}
document.addEventListener('click', (e) => {
  const a = (e.target as Element).closest?.('a') as HTMLAnchorElement | null;
  if (!a || e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || a.target || a.hasAttribute('download')) return;
  const u = new URL(a.href, location.href);
  if (u.origin !== location.origin || (u.pathname === location.pathname && u.hash)) return;
  navBar();
});
addEventListener('pageshow', () => { if (NB) { NB.style.transition = 'none'; NB.style.width = '0'; NB.style.opacity = '0'; } });

/* ===== reveal ao rolar ===== */
(() => {
  if (RM || !('IntersectionObserver' in window)) return;
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { io.unobserve(e.target); e.target.classList.add('rvd'); } }), { threshold: 0.08, rootMargin: '0px 0px -6% 0px' });
  $$('.c4 .card,.c3 .card,.row,.bloco .bh,.pc,.edcard,.colitem,.sobremesa .g>div,.edhoje .in>*,.pn a,.rel h3').forEach((el, i) => {
    const r = el.getBoundingClientRect(); if (r.height === 0 || r.top < innerHeight * 0.92) return;
    el.classList.add('rv'); el.style.transitionDelay = (i % 4) * 70 + 'ms'; io.observe(el);
  });
})();

/* ===== home: colunas laterais do mesmo tamanho da caixa central (sem buracos) =====
   O servidor manda itens de sobra; aqui ficam visíveis só os que cabem na altura da caixa central. */
(() => {
  const home = $('.home'); const box = home && $('.box', home);
  if (!home || !box) return;
  const lados: [HTMLElement | null, string, number][] = [[$('.col-l', home), '.it', 2], [$('.col-r', home), '.ult li', 3]];
  const ajustar = () => {
    lados.forEach(([c]) => { if (c) c.style.minHeight = ''; });
    box.style.minHeight = '';
    lados.forEach(([c, sel]) => { if (c) $$(sel, c).forEach((el) => (el.style.display = '')); });
    if (innerWidth <= 1020) return; // no celular as colunas ficam empilhadas e o CSS limita as listas
    const alvo = box.getBoundingClientRect().height;
    let maior = alvo;
    lados.forEach(([c, sel, min]) => {
      if (!c) return;
      const its = $$(sel, c);
      let n = its.length;
      while (n > min && c.getBoundingClientRect().height > alvo) its[--n].style.display = 'none';
      maior = Math.max(maior, c.getBoundingClientRect().height);
    });
    lados.forEach(([c]) => { if (c) c.style.minHeight = maior + 'px'; });
    box.style.minHeight = maior + 'px';
  };
  ajustar();
  addEventListener('load', ajustar);
  try { document.fonts?.ready.then(ajustar); } catch {}
  let t = 0;
  addEventListener('resize', () => { clearTimeout(t); t = window.setTimeout(ajustar, 150); });
})();

/* ===== janela da newsletter: aparece depois da abertura do The Summit =====
   Só funciona com o "Endereço do formulário da newsletter" preenchido em Configurações.
   Prévia sem enviar nada: abrir qualquer página com ?newsletter=teste no fim do endereço. */
(() => {
  const pop = $('#nlpop'); if (!pop) return;
  const teste = /[?&]newsletter=teste/.test(location.search);
  const ativo = pop.dataset.ativo === '1';
  if (!ativo && !teste) return;
  const K = 'sm_nl';
  const ler = (): { s?: number; f?: number } => { try { return JSON.parse(localStorage.getItem(K) || '{}'); } catch { return {}; } };
  const guardar = (o: { s?: number; f?: number }) => { try { localStorage.setItem(K, JSON.stringify(o)); } catch {} };
  const form = $<HTMLFormElement>('form', pop)!;
  const email = $<HTMLInputElement>('input[type=email]', pop)!;
  const aviso = $('.nl-aviso', pop)!;
  let antes: HTMLElement | null = null;
  const abrir = () => {
    if (!pop.hidden) return;
    antes = document.activeElement as HTMLElement | null;
    pop.hidden = false; document.body.style.overflow = 'hidden';
    requestAnimationFrame(() => pop.classList.add('on'));
    setTimeout(() => email.focus({ preventScroll: true }), 300);
  };
  const fechar = (marcar = true) => {
    pop.classList.remove('on'); document.body.style.overflow = '';
    setTimeout(() => (pop.hidden = true), 260);
    if (marcar && !teste && !ler().s) guardar({ f: Date.now() }); // não insiste por 15 dias
    antes?.focus?.();
  };
  $$('[data-fecha]', pop).forEach((b) => b.addEventListener('click', () => fechar()));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && !pop.hidden) fechar(); });
  document.addEventListener('click', (e) => {
    // qualquer botão ou link de newsletter do site abre a caixinha (pedido do Henrique, 30/11)
    const a = (e.target as Element).closest?.('[data-nl-abrir],a[href*="#newsletter"],a[href*="/newsletter"]');
    if (a) { e.preventDefault(); abrir(); }
  });
  form.addEventListener('submit', (e) => {
    if (!ativo) { e.preventDefault(); aviso.hidden = false; aviso.textContent = 'Prévia: a newsletter ainda não está ligada. Nenhum e-mail foi enviado.'; return; }
    // inscrição pelo próprio site (/api/newsletter): sem abrir outra aba
    if ((form.getAttribute('action') || '').startsWith('/api/')) {
      e.preventDefault();
      const bt = $<HTMLButtonElement>('button[type=submit]', form);
      if (bt) bt.disabled = true;
      aviso.hidden = false; aviso.textContent = 'Enviando…';
      fetch(form.getAttribute('action')!, { method: 'POST', body: new FormData(form) })
        .then((r) => r.json())
        .then((j: { ok: boolean; msg?: string; erro?: string }) => {
          if (!j.ok) throw new Error(j.erro || 'erro');
          guardar({ s: Date.now() });
          form.innerHTML = `<h2>Obrigado!</h2><p class="nl-ok">${(j.msg || 'Confira seu e-mail para confirmar.').replace(/</g, '&lt;')}</p>`;
          setTimeout(() => fechar(false), 7000);
        })
        .catch((er: Error) => { aviso.textContent = er.message && er.message !== 'erro' ? er.message : 'Não deu certo agora. Tente de novo daqui a pouco.'; if (bt) bt.disabled = false; });
      return;
    }
    guardar({ s: Date.now() });
    setTimeout(() => {
      form.innerHTML = '<h2>Obrigado. Sua inscrição foi enviada.</h2><p class="nl-ok">Siga as instruções do serviço da newsletter na aba que abriu para confirmar.</p>';
      setTimeout(() => fechar(false), 4000);
    }, 150);
  });
  // abertura automática: uma vez, depois da abertura animada; quem já assinou ou recusou há menos de 15 dias não vê
  const r = ler();
  if (!teste && (r.s || (r.f && Date.now() - r.f < 15 * 864e5))) return;
  if (location.pathname.startsWith('/admin')) return;
  const depois = () => setTimeout(abrir, 1200);
  if (document.getElementById('intro')) addEventListener('sm:intro-fim', depois, { once: true });
  else setTimeout(abrir, 3000);
})();

/* ===== menu e busca ===== */
(() => {
  const ov = $('#ov'); if (!ov) return;
  const abrir = (foco = false) => { ov.classList.add('on'); document.body.style.overflow = 'hidden'; if (foco) ($('input', ov) as HTMLInputElement)?.focus(); else ($('#ovx') as HTMLElement)?.focus(); };
  const fechar = () => { ov.classList.remove('on'); document.body.style.overflow = ''; };
  $('#menu')?.addEventListener('click', () => abrir());
  $('#user')?.addEventListener('click', () => abrir(true));
  $('#ovx')?.addEventListener('click', fechar);
  $$('a', ov).forEach((a) => a.addEventListener('click', fechar));
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && ov.classList.contains('on')) fechar(); });
})();

/* ===== voltar ao topo ===== */
(() => {
  const tt = $('#tt'); if (!tt) return;
  addEventListener('scroll', () => tt.classList.toggle('on', scrollY > 900), { passive: true });
  tt.addEventListener('click', () => scrollTo({ top: 0, behavior: RM ? 'auto' : 'smooth' }));
})();

/* ===== matéria: fonte, copiar link, progresso ===== */
(() => {
  const ab = $('#abody'); if (!ab) return;
  let fs = 24;
  try { const s = +(localStorage.getItem('ts_fs') || 0); if (s >= 18 && s <= 32) { fs = s; ab.style.setProperty('--fs', fs + 'px'); } } catch {}
  const set = (n: number) => { fs = Math.max(18, Math.min(32, n)); ab.style.setProperty('--fs', fs + 'px'); try { localStorage.setItem('ts_fs', String(fs)); } catch {} };
  $('#fm')?.addEventListener('click', () => set(fs - 2));
  $('#fp')?.addEventListener('click', () => set(fs + 2));
  const cp = $('#cpl');
  cp?.addEventListener('click', () => {
    const ok = () => (cp.textContent = 'Link copiado'), no = () => (cp.textContent = 'Copie o endereço da página');
    try { navigator.clipboard.writeText(location.href).then(ok, no); } catch { no(); }
  });
  const rp = $('#rp');
  const upd = () => { const r = ab.getBoundingClientRect(), t = ab.offsetHeight - innerHeight * 0.6; if (rp) rp.style.width = Math.max(0, Math.min(100, ((-r.top + innerHeight * 0.2) / Math.max(1, t)) * 100)) + '%'; };
  addEventListener('scroll', upd, { passive: true }); upd();
})();

/* ===== vídeos: tocam ao entrar na tela, toque pausa ===== */
type R = { el: HTMLElement; v: HTMLVideoElement; user: boolean; ok: boolean };
const reels: R[] = [];
const io = 'IntersectionObserver' in window ? new IntersectionObserver((es) => es.forEach((e) => {
  const r = (e.target as any)._r as R; if (!r) return;
  if (e.isIntersecting) { if (!r.ok) { r.v.src = r.el.dataset.src || ''; r.ok = true; } if (!r.user) r.v.play().catch(() => {}); } else r.v.pause();
}), { threshold: 0.55 }) : null;

function setupReel(el: HTMLElement) {
  if ((el as any)._r) return;
  const v = $('video', el) as HTMLVideoElement; if (!v) return;
  v.muted = true;
  const r: R = { el, v, user: false, ok: false }; (el as any)._r = r; reels.push(r);
  if (RM || !io) { r.user = true; el.classList.add('paused'); v.src = el.dataset.src || ''; r.ok = true; v.preload = 'metadata'; }
  const bars = $$('.seg b', el), n = bars.length || 1;
  v.addEventListener('timeupdate', () => { if (!v.duration) return; const p = (v.currentTime / v.duration) * n * 100; bars.forEach((b, i) => (b.style.width = Math.max(0, Math.min(100, p - i * 100)) + '%')); });
  const toggle = () => { r.user = !r.user; el.classList.toggle('paused', r.user); if (r.user) v.pause(); else v.play().catch(() => {}); };
  el.addEventListener('click', (e) => {
    const abre = el.classList.contains('openv') || (e.target as Element).closest('.exp');
    if (abre) { v.pause(); const irmaos = el.classList.contains('openv') ? $$<HTMLElement>('.reel.openv', el.parentElement!) : [el]; openV(irmaos.map(lerReel), Math.max(0, irmaos.indexOf(el))); return; }
    toggle();
  });
  el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); el.click(); } });
  io?.observe(el);
}
const lerReel = (el: HTMLElement) => ({ src: el.dataset.src || '', titulo: el.dataset.cap || el.dataset.title || '', ed: el.dataset.title || 'Vídeo', link: el.dataset.link || '' });
$$('.reel').forEach(setupReel);

/* ===== visualizador em tela cheia ===== */
type V = ReturnType<typeof lerReel>;
let VW: HTMLElement | null = null, VI = 0, VL: V[] = [], VU = false, voltarFoco: HTMLElement | null = null;
function buildVW() {
  const d = document.createElement('div'); d.className = 'vw'; d.id = 'vw'; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'Vídeo em tela cheia');
  d.innerHTML = '<div class="vw-in"><video muted loop playsinline></video><div class="vw-top"><div class="vw-seg"></div><div class="vw-bar"><span class="br">THE SUMMIT</span><span><button class="ic" id="vfs" aria-label="Tela cheia"><svg viewBox="0 0 24 24"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg></button><button class="ic" id="vx" aria-label="Fechar"><svg viewBox="0 0 24 24"><path d="M5 5l14 14M19 5L5 19"/></svg></button></span></div></div><button class="ic vw-nav p" id="vp" aria-label="Anterior"><svg viewBox="0 0 24 24"><path d="M15 5l-7 7 7 7"/></svg></button><button class="ic vw-nav n" id="vn" aria-label="Próximo"><svg viewBox="0 0 24 24"><path d="M9 5l7 7-7 7"/></svg></button><div class="vw-pause" id="vpz"><svg viewBox="0 0 24 24"><path d="M6 4l14 8-14 8z"/></svg></div><div class="vw-cap"><small></small><h3></h3><a href="/">Ler a matéria</a></div></div>';
  document.body.appendChild(d); VW = d;
  const v = $('video', d) as HTMLVideoElement;
  $('#vx', d)!.onclick = closeV;
  $('#vp', d)!.onclick = (e) => { e.stopPropagation(); showV(VI - 1); };
  $('#vn', d)!.onclick = (e) => { e.stopPropagation(); showV(VI + 1); };
  $('#vfs', d)!.onclick = (e) => { e.stopPropagation(); try { if (document.fullscreenElement) document.exitFullscreen(); else d.requestFullscreen().catch(() => {}); } catch {} };
  v.addEventListener('click', () => { VU = !VU; $('#vpz', d)!.classList.toggle('on', VU); if (VU) v.pause(); else v.play().catch(() => {}); });
  v.addEventListener('timeupdate', () => { if (!v.duration) return; const segs = $$('.vw-seg i b', d), n = segs.length, p = (v.currentTime / v.duration) * n * 100; segs.forEach((b, i) => (b.style.width = Math.max(0, Math.min(100, p - i * 100)) + '%')); });
  let sx = 0, sy = 0;
  d.addEventListener('touchstart', (e) => { sx = e.touches[0].clientX; sy = e.touches[0].clientY; }, { passive: true });
  d.addEventListener('touchend', (e) => { const dx = e.changedTouches[0].clientX - sx, dy = e.changedTouches[0].clientY - sy; if (Math.abs(dy) > 60 && Math.abs(dy) > Math.abs(dx)) showV(VI + (dy < 0 ? 1 : -1)); else if (Math.abs(dx) > 60) showV(VI + (dx < 0 ? 1 : -1)); }, { passive: true });
  addEventListener('keydown', (e) => { if (!VW?.classList.contains('on')) return; if (e.key === 'Escape') closeV(); else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') showV(VI + 1); else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') showV(VI - 1); else if (e.key === ' ') { e.preventDefault(); v.click(); } });
}
function showV(i: number) {
  if (!VW || !VL.length) return;
  VI = (i + VL.length) % VL.length; const r = VL[VI], v = $('video', VW) as HTMLVideoElement;
  VU = false; $('#vpz', VW)!.classList.remove('on');
  v.src = r.src; v.currentTime = 0; v.play().catch(() => {});
  $('.vw-seg', VW)!.innerHTML = '<i><b></b></i>'.repeat(4);
  $('.vw-cap small', VW)!.textContent = r.ed; $('.vw-cap h3', VW)!.textContent = r.titulo;
  const a = $('.vw-cap a', VW) as HTMLAnchorElement; a.style.display = r.link ? '' : 'none'; if (r.link) a.href = r.link;
  const multi = VL.length > 1 ? '' : 'none'; ($('#vp', VW) as HTMLElement).style.display = multi; ($('#vn', VW) as HTMLElement).style.display = multi;
}
function openV(list: V[], i: number) {
  voltarFoco = document.activeElement as HTMLElement;
  if (!VW) buildVW(); VL = list; VW!.classList.add('on'); document.body.style.overflow = 'hidden'; showV(i);
  ($('#vx', VW!) as HTMLElement).focus();
}
function closeV() {
  if (!VW) return; VW.classList.remove('on'); ($('video', VW) as HTMLVideoElement).pause(); document.body.style.overflow = '';
  try { if (document.fullscreenElement) document.exitFullscreen(); } catch {}
  voltarFoco?.focus();
}

/* ===== PDF: número de páginas e capas ===== */
(() => {
  const capas = $$('.pdf-capa'), npag = $$('.pdf-npag');
  if (!capas.length && !npag.length) return;
  const go = () => import('./pdf').then(({ capa, paginas }) => {
    capas.forEach((el) => capa(el.dataset.pdf!, el));
    npag.forEach((el) => paginas(el.dataset.pdf!).then((n) => {
      if (!n) return; const f = el.dataset.fmt;
      el.textContent = f === 'sep' ? ` · ${n} páginas` : f === 'solo' ? `${n} páginas` : `, com ${n} páginas`;
    }));
  });
  if ('IntersectionObserver' in window && capas.length) {
    const o = new IntersectionObserver((es) => { if (es.some((e) => e.isIntersecting)) { o.disconnect(); go(); } }, { rootMargin: '400px' });
    capas.forEach((c) => o.observe(c)); npag.forEach((c) => o.observe(c));
  } else go();
})();

/* ===== cotações: ticker, painel e tabelas ===== */
(() => {
  const trk = $('#trk');
  const alvos = $$('[data-mkt]');
  if (!trk && !alvos.length) return;
  carregar().then((d) => {
    const itens = new Map<string, Item>((d?.itens || []).filter((i) => i.ok).map((i) => [i.id, i]));
    const atraso = d?.atrasado ? ' · último valor disponível, pode estar desatualizado' : '';
    if (trk) {
      if (!itens.size) { trk.innerHTML = '<span class="nt">Cotações indisponíveis no momento.</span>'; trk.style.animation = 'none'; }
      else {
        let s = '';
        const temTopo = [...itens.values()].some((x) => x.topo);
        itens.forEach((x) => { if (temTopo && !x.topo) return; const dd = dir(x); s += `<a class="ti" href="/cotacoes/${x.id}"><b>${x.nome}</b>${fmtValor(x)}${x.variacao != null && dd ? ` <span class="${dd === 'up' ? 'u' : 'd'}">${dd === 'up' ? '▲' : '▼'} ${Math.abs(x.variacao).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}${x.unidade === '%' ? '%' : ' p.p.'}</span>` : ''}</a>`; });
        s += '<a class="ti" href="/cotacoes"><b>Todas as cotações →</b></a>';
        s += `<span class="nt">Fonte: Banco Central do Brasil${atraso}</span>`;
        trk.innerHTML = s + s;
      }
    }
    alvos.forEach((el) => {
      const x = itens.get(el.dataset.mkt!);
      const v = $('.v', el), c = $('.c', el), sp = $('.spk', el), fo = $('.fonte', el), ic = $('.t i', el);
      if (!x) { if (el.dataset.mkt !== 'ibovespa') { if (c) c.textContent = 'Dados indisponíveis'; } return; }
      const dd = dir(x);
      el.classList.remove('up', 'dn'); if (dd) el.classList.add(dd);
      if (v) { v.textContent = fmtValor(x); v.classList.remove('carregando'); }
      if (c) { c.textContent = fmtVar(x); c.classList.remove('indisp'); }
      if (ic) ic.textContent = dd === 'up' ? '▲' : dd === 'dn' ? '▼' : '';
      if (sp) sp.innerHTML = el.classList.contains('cr') ? spark(x.serie, dd, 100, 32, false) : spark(x.serie, dd);
      if (fo) fo.textContent = `BCB · ${quando(x)}${d?.atrasado ? ' · pode estar desatualizado' : ''}`;
      el.classList.add('in');
    });
    const nota = $('#ct-nota'); if (nota && d?.atrasado) nota.textContent += ' Atenção: a fonte não respondeu; exibindo o último valor disponível.';
    // Boletim Focus: projeção do mercado para este ano e o próximo
    const fb = $('#focus');
    if (fb) {
      const f = d?.focus || [];
      if (!f.length) { fb.innerHTML = '<p class="indisp">Projeções indisponíveis no momento.</p>'; return; }
      const anos = [...new Set(f.map((x) => x.ano))].sort();
      const fmt = (x: { mediana: number; suf: string; casas: number }) => (x.suf === 'R$' ? `R$ ${nf(x.mediana, x.casas)}` : `${nf(x.mediana, x.casas)}${x.suf.startsWith('%') ? '' : ' '}${x.suf}`);
      const seta = (x: { mediana: number; anterior: number | null }) => (x.anterior == null || Math.abs(x.mediana - x.anterior) < 1e-9 ? '<i class="fo-eq">=</i>' : x.mediana > x.anterior ? '<i class="fo-up">▲</i>' : '<i class="fo-dn">▼</i>');
      let h = `<table class="fo"><thead><tr><th></th>${anos.map((a) => `<th>${a}</th>`).join('')}</tr></thead><tbody>`;
      for (const ind of [...new Set(f.map((x) => x.indicador))]) {
        h += `<tr><th>${ind}</th>${anos.map((a) => { const x = f.find((y) => y.indicador === ind && y.ano === a); return `<td>${x ? fmt(x) + ' ' + seta(x) : '—'}</td>`; }).join('')}</tr>`;
      }
      const [aa, mm, dd] = f[0].data.split('-');
      fb.innerHTML = h + `</tbody></table><div class="pnote">Mediana das projeções de cerca de ${f[0].respondentes} instituições, Boletim Focus de ${dd}/${mm}/${aa}. Seta: mudança em relação à semana anterior.</div>`;
    }
  });
})();

/* ===== volta do link de confirmação da newsletter (?newsletter=confirmada) ===== */
(() => {
  if (!/[?&]newsletter=confirmada/.test(location.search)) return;
  const d = document.createElement('div');
  d.setAttribute('role', 'status');
  d.style.cssText = 'position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:99;background:#191612;color:#F2EEE7;padding:14px 20px;font:16px/1.4 Georgia,serif;max-width:calc(100% - 32px);box-shadow:0 6px 24px rgba(0,0,0,.25)';
  d.textContent = 'Inscrição confirmada! A partir de amanhã, a edição chega no seu e-mail às 6h.';
  document.body.appendChild(d);
  try { localStorage.setItem('sm_nl', JSON.stringify({ s: Date.now() })); } catch {}
  setTimeout(() => d.remove(), 9000);
  history.replaceState(null, '', location.pathname);
})();
