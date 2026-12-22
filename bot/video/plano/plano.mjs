// ESTILO PLANO (22/12/2026, pedido e aprovado pelo Henrique): o formato de TODOS os vídeos (YouTube, Shorts, Reels).
// Personagem fixo (o repórter do The Summit), cenários coloridos alternando com a "planta" quadriculada, legenda curta
// com a palavra importante em coral. Lê o mesmo noticia-N.json dos agentes ("formato": "plano"; os antigos, "lousa",
// também funcionam). Aqui: linha do tempo e escolhas automáticas. O desenho está em cena.js e pecas.js.
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ICONES_COM_TEXTO, LISTA, icone } from '../icones.mjs';
const AQUI = dirname(fileURLToPath(import.meta.url));
export const LISTA_CENARIOS = ['planta', 'sala', 'escritorio', 'rua', 'comercio', 'campo', 'congresso', 'tribunal', 'hospital', 'escola', 'igreja'];
// objetos animados que só existem neste estilo (além dos ícones de icones.mjs)
export const ESPECIAIS = ['loja_fechada', 'geladeira', 'carne', 'recibo', 'pote_dinheiro'];
const norm = (s = '') => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// cenário pelo assunto da fala, quando o roteiro não diz (a 1ª regra que casar vale)
const REGRAS = [
  ['tribunal', /\b(stf|supremo|tribunal|juiz|juiza|justica|ministr[oa]s? do supremo|julgamento|sentenca|condenad|liminar|moraes|fachin)/],
  ['congresso', /\b(congresso|camara|senado|senador|deputad|planalto|brasilia|presidente|governo|emenda|votacao|lula)/],
  ['hospital', /\b(hospital|saude|medic|vacina|doenca|virus|paciente|sus)\b/], ['escola', /\b(escola|aluno|professor|estudante|universidade|enem)/],
  ['igreja', /\b(igreja|papa|padre|pastor|fiel|fieis|missa|culto|vaticano|bispo)\b/], ['campo', /\b(agro|safra|fazenda|soja|milho|gado|agricult|rural|lavoura|clima|chuva)/],
  ['comercio', /\b(loja|varejo|vend|compra|consumidor|preco|mercado|shopping|cliente|fregues)/], ['escritorio', /\b(empresa|banco|juros|selic|investid|acoes|bolsa|contrato|empreg|trabalh|advogad|credor)/],
  ['sala', /\b(casa|familia|voce|conta|bolso|morador)/], ['rua', /./],
];
const gente = (e) => e.boneco || e.personagem || ['pessoa', 'trabalhador'].includes(e.icone);
const narrador = (e) => e.boneco && !e.personagem && (!e.rotulo || /^\*?voc[eê]\*?$/i.test(e.rotulo));

// itens: cenas com .audio (dur, tempos). quando(fala, audio, trecho, depois) diz o instante de um trecho.
export function linhaPlano(itens, { quando, empe = false, fecho = null, manchete = '' }) {
  const cenas = [], trechos = [], vistos = {}; let t0 = 0, capAnt = null, nCap = 0, repAnt = false, lado = 0, cenAnt = '';
  const blocosDe = (fala, tempos, ini, fortes) => { const bl = []; let b = null, numero = false; const max = empe ? 17 : 27, maxP = empe ? 4 : 6;
    fala.split(/\s+/).filter(Boolean).forEach((w0, k) => { const w = w0.replace(/[*<>]/g, ''), tam = b ? b.ws.map((x) => x.w).join(' ').length + w.length + 1 : 0, ult = b?.ws.at(-1).w || '', colado = /^R\$$/.test(ult) || (numero && /^(mil|milh|bilh|trilh|bi\b|mi\b|%)/i.test(w));
      if (!b || (!colado && (tam > max || b.ws.length >= maxP || /[.,:;?!]$/.test(ult))) || tam > max + 9) bl.push((b = { t: Math.max(0, ini + (tempos[k] ?? 0) - 0.06), ws: [] }));
      const num = /\d/.test(w) || w === 'R$' || (numero && /^(mil|milh|bilh|trilh)/i.test(w)); b.ws.push({ w, f: num || fortes.has(norm(w).replace(/[^\p{L}\p{N}]/gu, '')) }); numero = num && !/[.;:?!]$/.test(w); });
    for (const x of bl) { let achou = x.ws.some((w) => w.f && /\d/.test(w.w)); const temNum = achou; achou = false; for (const w of x.ws) { if (!w.f) continue; const n = /\d|^R\$$|^(mil|milh|bilh|trilh)/i.test(w.w); if (temNum && !n) w.f = false; else if (!temNum && achou) w.f = false; achou = true; } }
    return bl; };
  itens.forEach((c, i) => {
    const cap = c.capitulo || '', capNovo = cap !== capAnt; capAnt = cap;
    const orig = (c.elementos || []).filter((e) => e && typeof e === 'object');
    // setas e marcas podem citar algo de uma cena anterior: ele volta a aparecer
    const ids = new Set(orig.map((e) => String(e.id))), citados = [...(c.setas || []).flatMap((s) => [s.de, s.para]), ...(c.marcas || []).map((m) => m.alvo)].map(String);
    const extra = [...new Set(citados)].filter((x) => !ids.has(x) && vistos[x]).map((x) => ({ ...vistos[x], balao: null, vai_para: null, antes: true }));
    if (!orig.length && !extra.length) extra.push(...Object.values(vistos).filter((e) => e.cap === cap && !gente(e) && !e.citacao && !e.grafico).slice(-3).map((e) => ({ ...e, balao: null, antes: true })));
    let els = [...extra, ...orig].map((e, j) => ({ ...e, id: String(e.id ?? `c${i}e${j}`) }));
    orig.forEach((e, j) => (vistos[String(e.id ?? `c${i}e${j}`)] = { ...e, cap }));
    const maxEls = empe ? 5 : 6; if (els.length > maxEls) els = els.filter((e) => !e.antes || citados.includes(e.id)).slice(0, maxEls);
    let ng = 0; els = els.filter((e) => !gente(e) || ++ng <= (empe ? 2 : 3));
    const temGrande = els.some((e) => e.grafico || e.citacao), texto = norm(`${cap} ${c.fala}`);
    // o repórter entra sozinho quando a cena não tem gente e sobra espaço
    let auto = null;
    if (!ng && !els.some((e) => e.rosto) && !temGrande && els.length <= (empe ? 3 : 2) && (empe || !repAnt || !els.length)) { lado ^= 1; auto = { id: `rep_${i}`, boneco: 'parado', auto: true, narra: true, onde: empe ? 'baixo' : lado ? 'esq' : 'dir', olha: empe ? 0 : lado ? 0.6 : -0.6, em: null, t: -1 }; els = [auto, ...els]; ng = 1; }
    repAnt = Boolean(auto);
    const passa0 = capNovo && i > 0, quadro = LISTA_CENARIOS.includes(c.cenario) ? c.cenario : ng && !(c.setas?.length > 1) ? REGRAS.find(([, r]) => r.test(texto))[0] : 'planta';
    const passa = passa0 || (i > 0 && (quadro === 'planta') !== (cenAnt === 'planta') && i % 3 === 0); cenAnt = quadro;
    const ini = passa ? 0.42 : 0.14, dur = Math.max(c.durMin || 0, 1.6, ini + c.audio.dur + (c.durMin ? 0.15 : 0.22));
    const teto = (x) => Math.max(0.05, Math.min(x, dur - 0.7)), em = (x, d = 0) => { const r = quando(c.fala, c.audio, x, d); return r ? { t: ini + r.t - 0.15, pos: r.pos } : null; };
    let narra = false; for (const e of els) if (e.auto || (!narra && narrador(e))) e.narra = narra = true;
    let cursor = 0, ult = 0.05; const minimo = passa ? 0.3 : 0.05;
    els.forEach((e) => { if (e.auto) return; if (e.antes) { e.t = -1; return; } const r = em(e.em, cursor); if (r) cursor = r.pos + 1; e.t = teto(Math.max(minimo, r ? r.t : ult + 0.35)); if (gente(e)) e.t = Math.min(e.t, Math.max(minimo, dur * 0.4)); ult = e.t; });
    // a cena nunca fica vazia: a 1ª coisa já entra junto com ela
    if (!els.some((e) => e.t <= 0.4) && els.length) els.reduce((a, b) => (b.t < a.t ? b : a)).t = minimo;
    const naTela = Object.fromEntries(els.map((e) => [e.id, e]));
    for (const e of els) if (e.balao?.texto) { const r = em(e.balao.em); e.balao = { texto: e.balao.texto, t: teto(Math.max(r ? r.t : 0, e.t + 0.4)) }; } else delete e.balao;
    const setas = (c.setas || []).filter((s) => naTela[s.de] && naTela[s.para]).map((s) => { const r = em(s.em); return { de: String(s.de), para: String(s.para), rotulo: s.rotulo || '', fluxo: LISTA.includes(s.fluxo) ? s.fluxo : '', cor: s.cor || '', t: teto(Math.max(r ? r.t : 0, naTela[s.de].t + 0.35, naTela[s.para].t + 0.35)) }; });
    const marcas = (c.marcas || []).filter((m) => naTela[m.alvo]).map((m) => { const r = em(m.em); return { tipo: m.tipo || 'circulo', alvo: String(m.alvo), t: teto(Math.max(r ? r.t : 0, naTela[m.alvo].t + 0.45)) }; });
    const fortes = new Set([...(c.destaque || []), ...orig.map((e) => e.em), ...(c.marcas || []).map((m) => m.em)].filter(Boolean).flatMap((x) => { const ws = norm(x).split(/\s+/).map((w) => w.replace(/[^\p{L}\p{N}]/gu, '')).filter((w) => w.length >= 5); return ws.sort((a, b) => b.length - a.length).slice(0, 1); }));
    let capTxt = ''; if (empe && i === 0) capTxt = manchete.replace(/\*/g, ''); else if (capNovo && !c.gancho && cap) capTxt = `${empe ? '' : `${++nCap} · `}${cap.replace(/\*/g, '').replace(/\.$/, '')}`.toUpperCase();
    else if (c.gancho && capNovo) capTxt = cap.replace(/\*/g, '').toUpperCase();
    const limpos = els.map(({ dataUrl, credito, cap: _c, em: _e, antes, vai_para, ...e }) => ({ ...e, ...(dataUrl ? { dataUrl, credito } : {}) }));
    cenas.push({ t0, dur, cenario: quadro, cap: capTxt, passa, els: limpos, setas, marcas, blocos: blocosDe(c.fala, c.audio.tempos, ini, fortes), reporterFixo: auto?.id || null });
    trechos.push([t0 + ini, c.audio.pcm]); t0 += dur;
  });
  if (fecho) { const ini = 0.45, dur = ini + fecho.audio.dur + 1.1;
    cenas.push({ t0, dur, cenario: 'rua', cap: '', passa: true, els: [{ id: 'tchau', boneco: 'acenando', narra: true, onde: empe ? 'baixo' : 'esq', t: 0.05, tam: 'g' }], setas: [], marcas: [], fecho: { texto: fecho.texto, apoio: fecho.apoio }, blocos: blocosDe(fecho.fala, fecho.audio.tempos, ini, new Set(['youtube', 'summit', 'completa'])), reporterFixo: null });
    trechos.push([t0 + ini, fecho.audio.pcm]); t0 += dur; }
  return { cenas, trechos, total: t0, taxa: itens[0]?.audio.taxa || 24000 };
}

// voz + efeitos feitos por código (vento na cortina, batida nas marcas e nos números) e a boca do repórter
export function somPlano(L) {
  const { taxa, total } = L, N = Math.ceil(total * taxa), m = new Float32Array(N), quadros = Math.ceil(total * 30), J = taxa / 30;
  for (const [ini, pcm] of L.trechos) { const o = Math.round(ini * taxa); for (let k = 0; k < pcm.length >> 1 && o + k < N; k++) m[o + k] += pcm.readInt16LE(k * 2) / 32768; }
  const bruto = Array.from({ length: quadros }, (_, q) => { let s = 0; for (let k = 0; k < J; k++) s += (m[Math.round(q * J) + k] || 0) ** 2; return Math.sqrt(s / J); });
  const teto = [...bruto].sort((a, b) => a - b)[Math.floor(quadros * 0.93)] || 1, boca = bruto.map((v, i) => +Math.min(1, ((v + (bruto[i - 1] || v)) / 2 / teto) * 0.95).toFixed(2));
  const som = (em, dur, f) => { const o = Math.round(em * taxa); for (let k = 0; k < dur * taxa && o + k < N; k++) m[o + k] += f(k / taxa, k / taxa / dur); };
  let r = 7; const ruido = () => (r = (r * 16807) % 2147483647) / 1073741823.5 - 1;
  for (const c of L.cenas) { if (c.passa) { let y = 0; som(c.t0, 0.45, (_, u) => { y += (ruido() - y) * (0.08 + 0.3 * u); return y * Math.sin(Math.PI * u) * 0.14; }); }
    for (const x of [...c.marcas, ...c.els.filter((e) => e.numero != null || e.icone === 'carimbo')]) som(c.t0 + x.t, 0.22, (s) => Math.sin(2 * Math.PI * (170 * s - 220 * s * s)) * Math.exp(-s * 20) * 0.2); }
  const pcm = Buffer.alloc(N * 2); for (let i = 0; i < N; i++) pcm.writeInt16LE(Math.round(Math.max(-1, Math.min(1, m[i])) * 32767), i * 2);
  return { pcm, boca };
}

export function paginaPlano(L, { boca, empe = false }) {
  const W = empe ? 1080 : 1920, H = empe ? 1920 : 1080, fotos = []; // cada foto entra uma vez só na página
  const cenas = L.cenas.map((c) => ({ ...c, els: c.els.map(({ dataUrl, ...e }) => { if (!dataUrl) return e; const k = `${e.rosto ? 'r' : 'f'}|${dataUrl}`; let i = fotos.findIndex((f) => f.k === k); if (i < 0) i = fotos.push({ k, dataUrl, rosto: Boolean(e.rosto) }) - 1; return { ...e, fid: `foto${i}` }; }) }));
  const icones = Object.fromEntries(LISTA.map((n) => [n, icone(n).replace(/^<svg[^>]*>|<\/svg>$/g, '')]));
  const ler = (f) => readFileSync(join(AQUI, f), 'utf8'), json = JSON.stringify({ W, H, empe, cenas, boca, icones, comTexto: ICONES_COM_TEXTO }).replace(/</g, '\\u003c');
  const defs = fotos.map((f, i) => (f.rosto ? `<g id="foto${i}" clip-path="url(#bola)"><image width="280" height="280" preserveAspectRatio="xMidYMin slice" href="${f.dataUrl}"/></g>` : `<image id="foto${i}" width="568" height="370" preserveAspectRatio="xMidYMid slice" href="${f.dataUrl}"/>`)).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=Lexend:wght@800&family=JetBrains+Mono:wght@500&display=block" rel="stylesheet"><style>*{margin:0}body{overflow:hidden;background:${'#143A30'}}svg{display:block}#v,#v text{font-family:Lexend,sans-serif}#v .mono{font-family:'JetBrains Mono',monospace}.ad *{stroke:#F2EEE7!important;fill:#F2EEE7;stroke-width:17px!important;stroke-linejoin:round}.ad path[fill="none"]{fill:none}.ad text{display:none}#defs{position:absolute;width:0;height:0}</style></head><body><svg id="defs" xmlns="http://www.w3.org/2000/svg"><defs><clipPath id="bola"><circle cx="140" cy="140" r="140"/></clipPath>${defs}</defs></svg><svg id="v" xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"></svg><script>const DADOS=${json};
${ler('pecas.js')}
${ler('cena.js')}
const desenhar = window.render; window.render = null;
Promise.all([document.fonts.load('800 80px Lexend'), document.fonts.load('500 30px "JetBrains Mono"'), ...[...document.querySelectorAll('#defs image')].map((i) => { const m = new Image(); m.src = i.getAttribute('href'); return m.decode().catch(() => {}); })]).then(() => { desenhar(0); window.render = desenhar; }).catch((e) => { window.ERRO_LOUSA = String(e); });
</script></body></html>`;
}
