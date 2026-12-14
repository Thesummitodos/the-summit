// MOVIMENTO DA LOUSA (roda dentro da página; o lousa.mjs põe antes a constante DADOS e a função bonecoTracos).
// window.render(t) desenha o instante t (em segundos) e devolve true se algo está se mexendo (senão o gravador
// repete o quadro anterior, o que economiza muito tempo).
document.fonts.ready.then(() => { try {
  const D = DADOS;
  const cl = (x) => Math.max(0, Math.min(1, x));
  const ease = (x) => 1 - Math.pow(1 - cl(x), 3);
  const eio = (x) => { x = cl(x); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
  const back = (x) => { x = cl(x); const c = 1.7; return 1 + (c + 1) * Math.pow(x - 1, 3) + c * Math.pow(x - 1, 2); };
  const NS = 'http://www.w3.org/2000/svg';
  const mundo = document.getElementById('mundo'), vista = document.getElementById('vista'), tracos = document.getElementById('tracos');
  const COR = { vermelho: '#B3321F', verde: '#2F6B3A', dourado: '#E2A23B', cinza: '#5E574F', preto: '#191612' };

  const juntar = (bs) => {
    if (!bs.length) return null;
    const x0 = Math.min(...bs.map((b) => b[0])), y0 = Math.min(...bs.map((b) => b[1]));
    const x1 = Math.max(...bs.map((b) => b[0] + b[2])), y1 = Math.max(...bs.map((b) => b[1] + b[3]));
    return [x0, y0, x1 - x0, y1 - y0];
  };
  // ---------------------------------------------------------- medir tudo com a câmera parada (1:1)
  mundo.style.transform = 'none';
  const o = mundo.getBoundingClientRect();
  const els = [...document.querySelectorAll('.el')].map((n) => {
    const r = n.getBoundingClientRect();
    const e = {
      n, in: n.firstElementChild, id: n.id.slice(3), t0: +n.dataset.t, a: n.dataset.a,
      box: [r.left - o.left, r.top - o.top, r.width, r.height], k: '',
      paths: [...n.querySelectorAll('.in svg [pathLength]')], fills: [...n.querySelectorAll('.in svg .pr, .in svg text')],
      rot: n.querySelector('.in > .rot'), bal: n.querySelector('.balao'), pose: n.dataset.pose || '',
      tronco: n.querySelector('.boneco path.tr'), x0: parseFloat(n.style.left), y0: parseFloat(n.style.top),
    };
    if (n.dataset.vai) {
      e.vai = JSON.parse(n.dataset.vai);
      e.fimBox = [e.box[0] + e.vai.dx, e.box[1] + e.vai.dy, e.box[2], e.box[3]];
    }
    e.camBox = e.box;
    if (e.bal) {
      e.balT = +e.bal.dataset.t;
      const rb = e.bal.getBoundingClientRect();
      e.camBox = juntar([e.box, [rb.left - o.left, rb.top - o.top, rb.width, rb.height]]);
    }
    if (e.a === 'escreve') e.dur = Math.max(0.45, Math.min(1.3, n.textContent.length * 0.035));
    else e.dur = { pousa: 0.75, rosto: 0.8, desenha: 0.9, conta: 1.1, grafico: 1.4 }[e.a] || 0.8;
    n.style.visibility = 'hidden';
    return e;
  });
  const porId = Object.fromEntries(els.map((e) => [e.id, e]));
  const boxEm = (e, t) => (e.vai && t >= e.vai.t0 + 1.4 ? e.fimBox : e.box);
  const centro = (b) => [b[0] + b[2] / 2, b[1] + b[3] / 2];
  // ponto onde a linha do centro de b até p sai da caixa (com folga)
  function borda(b, p, folga) {
    const [cx, cy] = centro(b), dx = p[0] - cx, dy = p[1] - cy;
    const hw = b[2] / 2 + folga, hh = b[3] / 2 + folga;
    const f = 1 / Math.max(Math.abs(dx) / hw || 0, Math.abs(dy) / hh || 0, 1e-6);
    return [cx + dx * Math.min(f, 1), cy + dy * Math.min(f, 1)];
  }
  const svgEl = (tag, at) => { const x = document.createElementNS(NS, tag); for (const k in at) x.setAttribute(k, at[k]); tracos.appendChild(x); return x; };

  // ---------------------------------------------------------- setas (curvas, desenhadas à mão)
  const setas = (D.setas || []).map((s, i) => {
    const A = porId[s.de], B = porId[s.para];
    if (!A || !B) return null;
    const ba = boxEm(A, s.t0), bb = boxEm(B, s.t0);
    const a = borda(ba, centro(bb), 18), b = borda(bb, centro(ba), 22);
    const dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy) || 1;
    let px = -dy / L, py = dx / L; // perpendicular
    if (py > 0 || (Math.abs(py) < 0.2 && px < 0)) { px = -px; py = -py; } // a curva sempre "sobe"
    const k = (s.curva ?? 1) * Math.min(160, L * 0.2);
    const c = [(a[0] + b[0]) / 2 + px * k, (a[1] + b[1]) / 2 + py * k];
    const cor = COR[s.cor] || '#191612';
    const corpo = svgEl('path', { d: `M${a[0]} ${a[1]} Q${c[0]} ${c[1]} ${b[0]} ${b[1]}`, pathLength: 1, stroke: cor, 'stroke-width': 6, 'stroke-dasharray': '1', 'stroke-dashoffset': '1', opacity: 0 });
    const tx = b[0] - c[0], ty = b[1] - c[1], tl = Math.hypot(tx, ty) || 1, ux = tx / tl, uy = ty / tl;
    const ponta = (ang) => { const r = (ang * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r); return [b[0] - 30 * (ux * cs - uy * sn), b[1] - 30 * (uy * cs + ux * sn)]; };
    const p1 = ponta(28), p2 = ponta(-28);
    const cabeca = svgEl('path', { d: `M${p1[0]} ${p1[1]} L${b[0]} ${b[1]} L${p2[0]} ${p2[1]}`, stroke: cor, 'stroke-width': 6, opacity: 0 });
    let rot = null;
    if (s.rotulo) {
      const m = [0.25 * a[0] + 0.5 * c[0] + 0.25 * b[0], 0.25 * a[1] + 0.5 * c[1] + 0.25 * b[1] - 14];
      rot = svgEl('text', { x: m[0], y: m[1], class: 'srot', fill: s.cor === 'preto' || !s.cor ? '#B3321F' : cor, opacity: 0 });
      rot.textContent = s.rotulo;
    }
    let fichas = [];
    if (s.fluxo) fichas = [0, 1, 2].map(() => svgEl('use', { href: '#fx-' + s.fluxo, width: 56, height: 56, x: -28, y: -28, opacity: 0 }));
    return { ...s, a, b, c, corpo, cabeca, rot, fichas, k: '' };
  }).filter(Boolean);
  const naCurva = (s, f) => [(1 - f) * (1 - f) * s.a[0] + 2 * (1 - f) * f * s.c[0] + f * f * s.b[0], (1 - f) * (1 - f) * s.a[1] + 2 * (1 - f) * f * s.c[1] + f * f * s.b[1]];

  // ---------------------------------------------------------- marcas (círculo de caneta, X, sublinhado)
  const marcas = (D.marcas || []).map((m) => {
    const A = porId[m.alvo];
    if (!A) return null;
    const b = boxEm(A, m.t0), [cx, cy] = centro(b), cor = COR[m.cor] || '#B3321F';
    let d = '';
    if (m.tipo === 'x') {
      const i = 0.12;
      d = `M${b[0] + b[2] * i} ${b[1] + b[3] * i} L${b[0] + b[2] * (1 - i)} ${b[1] + b[3] * (1 - i)} M${b[0] + b[2] * (1 - i)} ${b[1] + b[3] * i} L${b[0] + b[2] * i} ${b[1] + b[3] * (1 - i)}`;
    } else if (m.tipo === 'sublinha') {
      const y = b[1] + b[3] + 14;
      d = `M${b[0]} ${y}` + [...Array(12)].map((_, j) => ` Q${b[0] + (b[2] * (j + 0.5)) / 12} ${y + (j % 2 ? 9 : -9)} ${b[0] + (b[2] * (j + 1)) / 12} ${y}`).join('');
    } else {
      const rx = b[2] / 2 + 34, ry = b[3] / 2 + 30, pts = [];
      for (let j = 0; j <= 64; j++) {
        const th = (-100 + (j / 64) * 395) * (Math.PI / 180), w = 1 + 0.035 * Math.sin(th * 3) + j * 0.0012;
        pts.push(`${(cx + rx * w * Math.cos(th)).toFixed(1)} ${(cy + ry * w * Math.sin(th)).toFixed(1)}`);
      }
      d = 'M' + pts.join(' L');
    }
    const p = svgEl('path', { d, pathLength: 1, stroke: cor, 'stroke-width': m.tipo === 'x' ? 12 : 7, 'stroke-dasharray': '1', 'stroke-dashoffset': '1', opacity: 0 });
    return { ...m, p, k: '' };
  }).filter(Boolean);

  // ---------------------------------------------------------- câmera: um enquadramento por cena
  const U = D.util, SMAX = D.empe ? 1.7 : 1.5;
  const camDe = (e) => (e.vai ? juntar([e.camBox, [e.camBox[0] + e.vai.dx, e.camBox[1] + e.vai.dy, e.camBox[2], e.camBox[3]]]) : e.camBox);
  const todos = juntar(els.map(camDe));
  const cams = D.cenas.map((c) => {
    const cm = c.cam || {};
    let f = cm.tudo ? todos : juntar(((D.empe && cm.focoCena?.length ? cm.focoCena : cm.foco) || []).map((id) => porId[id]).filter(Boolean).map(camDe));
    if (!f) return null;
    const mg = cm.tudo ? 120 : 70;
    f = [f[0] - mg, f[1] - mg, f[2] + 2 * mg, f[3] + 2 * mg];
    const s = Math.min(U.w / f[2], U.h / f[3], SMAX);
    const [cx, cy] = centro(f);
    return { t: Math.max(0, c.ini - 0.2), dur: cm.tipo === 'novo' ? 1.25 : cm.tudo ? 2.2 : 0.9, s, cx, cy };
  });
  // cena sem nada para enquadrar fica com a câmera da anterior
  for (let i = 0; i < cams.length; i++) if (!cams[i]) cams[i] = cams[i - 1] ? { ...cams[i - 1], t: D.cenas[i].ini } : null;
  let kf = cams.filter(Boolean);
  // EM PÉ (Shorts/Reels): a tela é estreita, então a câmera segue cada desenho na hora em que ele entra
  if (D.empe) {
    const pts = [];
    for (const e of els) pts.push({ t: e.t0 - 0.25, b: camDe(e) });
    for (const s of setas) pts.push({ t: s.t0 - 0.2, b: juntar([porId[s.de].camBox, porId[s.para].camBox]) });
    D.cenas.forEach((c, i) => { if (c.cam?.tudo && cams[i]) pts.push({ t: cams[i].t, kf: cams[i] }); });
    pts.sort((a, b) => a.t - b.t);
    const novos = [];
    for (const p of pts) {
      const ult = novos[novos.length - 1];
      if (ult && !p.kf && !ult.kf && p.t - ult.t < 0.6) { ult.b = juntar([ult.b, p.b]); continue; } // desenhos quase juntos: um enquadramento só
      novos.push({ ...p });
    }
    kf = novos.map((p) => {
      if (p.kf) return p.kf;
      const mg = 60, f = [p.b[0] - mg, p.b[1] - mg, p.b[2] + 2 * mg, p.b[3] + 2 * mg];
      const s = Math.min(U.w / f[2], U.h / f[3], SMAX);
      const [cx, cy] = centro(f);
      return { t: Math.max(0, p.t), dur: 0.8, s, cx, cy };
    });
  }
  if (kf.length) kf[0] = { ...kf[0], t: -10 };
  let camAnt = null;
  function camera(t) {
    let k = 0;
    for (let i = 0; i < kf.length; i++) if (t >= kf[i].t) k = i;
    const B = kf[k], A = kf[k - 1] || B;
    const p = (t - B.t) / B.dur;
    let s = B.s, cx = B.cx, cy = B.cy, mexe = false;
    if (k > 0 && p < 1) {
      const e = eio(p);
      cx = A.cx + (B.cx - A.cx) * e;
      cy = A.cy + (B.cy - A.cy) * e;
      const dist = Math.hypot(B.cx - A.cx, B.cy - A.cy) * Math.min(A.s, B.s);
      const mergulho = Math.min(0.32, dist / 4500); // longe: afasta um pouco no meio do caminho (como num mapa)
      s = Math.exp(Math.log(A.s) + (Math.log(B.s) - Math.log(A.s)) * e) * (1 - mergulho * Math.sin(Math.PI * e));
      mexe = true;
    }
    const tx = U.x + U.w / 2 - s * cx, ty = U.y + U.h / 2 - s * cy;
    const chave = tx.toFixed(2) + ',' + ty.toFixed(2) + ',' + s.toFixed(4);
    if (chave !== camAnt) {
      camAnt = chave;
      mundo.style.transform = `translate(${tx}px,${ty}px) scale(${s})`;
      vista.style.backgroundSize = `${40 * s}px ${40 * s}px`;
      vista.style.backgroundPosition = `${tx}px ${ty}px`;
    }
    return mexe;
  }

  // ---------------------------------------------------------- cada elemento
  const numFmt = (n, v, dec) => n.dataset.pre + v.toLocaleString('pt-BR', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + n.dataset.suf;
  function desenhar(e, p) {
    const q = ease(p);
    const n = e.n, inn = e.in;
    if (e.a === 'pousa') {
      inn.style.transform = `scale(${1.22 - 0.22 * back(p)}) rotate(${(1 - q) * 7}deg)`;
      inn.style.opacity = cl(p * 4);
    } else if (e.a === 'rosto') {
      const c = n.querySelector('circle'), img = n.querySelector('.rosto .img');
      c.style.strokeDasharray = '1'; c.style.strokeDashoffset = String(1 - ease(p / 0.7));
      img.style.opacity = cl((p - 0.25) * 2.5);
      inn.style.transform = `scale(${0.88 + 0.12 * back(p)})`;
    } else if (e.a === 'desenha') {
      const d = ease(p / 0.75);
      e.paths.forEach((x) => { x.style.strokeDasharray = p >= 1 ? 'none' : '1'; x.style.strokeDashoffset = String(1 - d); });
      const fo = cl((p - 0.45) * 2.2);
      e.fills.forEach((x) => { x.style.fillOpacity = fo; if (x.tagName === 'text') x.style.opacity = fo; });
    } else if (e.a === 'escreve') {
      const t = n.querySelector('.txt');
      t.style.clipPath = `inset(-20px ${(1 - (p >= 1 ? 1 : p)) * 100}% -20px -20px)`;
    } else if (e.a === 'conta') {
      const x = n.querySelector('.num');
      if (x.dataset.v !== '' && !isNaN(+x.dataset.v)) x.textContent = p >= 1 ? numFmt(x, +x.dataset.v, +x.dataset.dec) : numFmt(x, +x.dataset.v * q, +x.dataset.dec);
      inn.style.transform = `scale(${0.6 + 0.4 * back(p * 1.6)})`;
      inn.style.opacity = cl(p * 3);
    } else if (e.a === 'grafico') {
      n.querySelectorAll('.bar').forEach((b, i) => { b.style.transform = `scaleY(${ease((p * 1.4 - i * 0.15) / 0.6)})`; });
      n.querySelectorAll('.bcol b').forEach((b, i) => { b.style.opacity = cl((p * 1.4 - i * 0.15 - 0.4) * 3); });
      const lin = n.querySelector('.lin'), ei = n.querySelector('.eixo');
      if (ei) { ei.style.strokeDasharray = '1'; ei.style.strokeDashoffset = String(1 - ease(p * 3)); }
      if (lin) { lin.style.strokeDasharray = '1'; lin.style.strokeDashoffset = String(1 - ease((p - 0.2) / 0.7)); }
      n.querySelectorAll('.gp').forEach((g, i, a) => { g.style.opacity = cl((p - 0.2 - (0.7 * i) / Math.max(1, a.length - 1)) * 6); });
    }
    if (e.rot) e.rot.style.opacity = cl((p - 0.55) * 3);
  }

  function elemento(e, t) {
    const p = (t - e.t0) / e.dur;
    let mexe = false;
    if (p <= 0) {
      if (e.k !== 'off') { e.k = 'off'; e.n.style.visibility = 'hidden'; }
      return false;
    }
    if (e.k === 'off' || e.k === '') e.n.style.visibility = 'visible';
    if (p < 1) { desenhar(e, p); e.k = 'anim'; mexe = true; }
    else if (e.k !== 'fim') { desenhar(e, 1); e.k = 'fim'; }
    // balão
    if (e.bal) {
      const pb = (t - e.balT) / 0.45;
      const kb = pb <= 0 ? 'off' : pb < 1 ? 'anim' : 'fim';
      if (kb === 'anim' || kb !== e.kb) {
        e.kb = kb;
        e.bal.style.opacity = cl(pb * 3);
        e.bal.style.transform = `translateX(-50%) scale(${pb <= 0 ? 0.3 : 0.3 + 0.7 * back(pb)})`;
        if (kb === 'anim') mexe = true;
      }
    }
    // anda até outro lugar (o boneco troca a pose para "andando" enquanto vai)
    if (e.vai) {
      const q = cl((t - e.vai.t0) / 1.4);
      const kv = q <= 0 ? 'off' : q < 1 ? 'anim' : 'fim';
      if (kv === 'anim' || kv !== e.kv) {
        e.kv = kv;
        e.n.style.left = e.x0 + e.vai.dx * eio(q) + 'px';
        e.n.style.top = e.y0 + e.vai.dy * eio(q) + 'px';
        if (e.tronco) e.tronco.setAttribute('d', bonecoTracos(kv === 'anim' ? 'andando' : e.pose, kv === 'anim' ? Math.sin(t * 12) : 0));
        if (kv === 'anim') mexe = true;
      }
    }
    return mexe;
  }

  function seta(s, t) {
    const p = (t - s.t0) / 0.75;
    let mexe = false;
    const k = p <= 0 ? 'off' : p < 1 ? 'anim' : 'fim';
    if (k === 'anim' || k !== s.k) {
      s.k = k;
      s.corpo.setAttribute('opacity', p > 0 ? 1 : 0);
      s.corpo.setAttribute('stroke-dashoffset', String(1 - ease(p)));
      s.cabeca.setAttribute('opacity', cl((p - 0.85) * 8));
      if (s.rot) s.rot.setAttribute('opacity', cl((p - 0.5) * 3));
      if (k === 'anim') mexe = true;
    }
    // fichas (moedas, documentos...) correndo pela seta até o fim da cena
    if (s.fichas.length) {
      const ativo = t >= s.t0 + 0.75 && t < (s.ate ?? Infinity);
      if (ativo) {
        s.fichas.forEach((f, j) => {
          const u = ((t - s.t0 - 0.75) / 1.8 + j / 3) % 1;
          const [x, y] = naCurva(s, u);
          f.setAttribute('x', x - 28); f.setAttribute('y', y - 28);
          f.setAttribute('opacity', Math.min(1, u * 6, (1 - u) * 6));
        });
        mexe = true;
        s.fa = true;
      } else if (s.fa) { s.fichas.forEach((f) => f.setAttribute('opacity', 0)); s.fa = false; }
    }
    return mexe;
  }

  function marca(m, t) {
    const p = (t - m.t0) / 0.6;
    const k = p <= 0 ? 'off' : p < 1 ? 'anim' : 'fim';
    if (k === 'anim' || k !== m.k) {
      m.k = k;
      m.p.setAttribute('opacity', p > 0 ? 1 : 0);
      m.p.setAttribute('stroke-dashoffset', String(1 - ease(p)));
    }
    return k === 'anim';
  }

  // ---------------------------------------------------------- capítulo, legenda, abertura e fecho
  const capEl = document.getElementById('cap'), leg = document.getElementById('leg');
  const abre = document.getElementById('abre'), fim = document.getElementById('fim');
  let capAtual = null, capDesde = 0, ultimaLeg = '';
  const capHTML = (x) => { const e = x.replace(/&/g, '&amp;').replace(/</g, '&lt;'); return e.includes('*') ? e.replace(/\*([^*]+)\*/, '<u>$1</u>') : e.replace(/(\S+)$/, '<u>$1</u>'); };

  window.render = (t) => {
    let anim = camera(t);
    for (const e of els) if (elemento(e, t)) anim = true;
    for (const s of setas) if (seta(s, t)) anim = true;
    for (const m of marcas) if (marca(m, t)) anim = true;
    let ativa = -1;
    D.cenas.forEach((c, i) => { if (t >= c.ini - 1e-4) ativa = i; });
    if (capEl) {
      const cp = ativa >= 0 ? D.cenas[ativa].cap : '';
      if (cp !== capAtual) { capAtual = cp; capDesde = t; capEl.innerHTML = cp ? capHTML(cp) : ''; capEl.style.display = cp ? '' : 'none'; }
      const q = t - capDesde;
      if (q < 1.2) {
        capEl.style.opacity = cl(q / 0.4);
        const u = capEl.querySelector('u');
        if (u) u.style.setProperty('--sub', ease((q - 0.3) / 0.6) * 100 + '%');
        anim = true;
      }
    }
    if (leg && ativa >= 0) {
      const c = D.cenas[ativa], ws = c.leg || [], lt = t - c.ini;
      let k = -1;
      for (let j = 0; j < ws.length; j++) if (lt >= ws[j][1]) k = j;
      let h = '';
      if (k >= 0 && lt < c.dur) { const i0 = Math.floor(k / 6) * 6; h = ws.slice(i0, i0 + 6).map((w, j) => (i0 + j === k ? '<b>' + w[0] + '</b>' : w[0])).join(' '); }
      if (h !== ultimaLeg) { leg.innerHTML = h; ultimaLeg = h; anim = true; }
    }
    if (abre) {
      const A = D.abertura;
      if (t < A) {
        abre.style.display = 'flex';
        abre.style.opacity = cl((A - t) / 0.45);
        abre.querySelector('.ri').style.transform = `scaleX(${ease((t - 0.2) / 0.7)})`;
        anim = true;
      } else abre.style.display = 'none';
    }
    if (fim && D.fecho) {
      const p = (t - D.fecho.t0) / 0.6;
      fim.style.opacity = cl(p);
      fim.style.transform = `translate(-50%,-50%) scale(${p <= 0 ? 0.9 : 0.9 + 0.1 * back(p)})`;
      if (p > 0 && p < 1) anim = true;
    }
    return anim;
  };
} catch (err) { window.ERRO_LOUSA = String(err && err.stack || err); } });
