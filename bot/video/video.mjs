// VÍDEO DE UMA NOTÍCIA: monta o vídeo deitado (YouTube), o corte em pé (Shorts/Reels, até 60 s) e a miniatura a
// partir do roteiro de produção (noticia-N.json), que o agente animador escreve a partir do roteiro do agente
// roteirista (.claude/agents/). Sem IA aqui.
//   1. baixa as fotos (lugares, prédios) e os retratos (pessoas) de licença livre do Wikimedia Commons;
//   2. narra cada cena com a voz neural (edge-tts; se falhar, a Faber do Piper) e descobre o instante de cada palavra;
//   3. cada desenho entra na palavra em que é falado ("em" no roteiro);
//   4. página da LOUSA (lousa.mjs, 15/12/2026): uma folha só, a câmera passeia pelos quadros; o Chrome fotografa só
//      os quadros que mudam; o ffmpeg junta com a voz e a trilha.
// Teste visual sem voz: ESTIMAR=1 (tempo estimado e vídeo mudo).

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { homedir, tmpdir } from 'node:os';
import { prepararFala, wav } from '../../minuto/falar.mjs';
import { paginaLousa, ONDE, origemQuadro } from './lousa.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const requerer = createRequire(join(RAIZ, 'minuto', 'package.json')); // puppeteer-core e ffmpeg-static vêm do minuto/
const FPS = 30;
const ANTES = 0.15; // o desenho entra um pouco antes da palavra (o olho precisa de tempo)
const ENTRADA = 0.3; // a voz começa logo depois de a cena começar
const ENTRA_NOVO = 0.9; // quadro novo: a câmera chega antes da voz
const RESPIRO = 0.45; // silêncio depois de cada fala
const MIN_CENA = 2.6;
const MAX_SHORT = 58;

export const FECHO = {
  deitado: { fala: 'Leia a matéria completa no site do The Summit. Até o próximo vídeo.', texto: 'Leia a matéria *completa*', apoio: 'thesummitbrasil.com.br' },
  // o corte em pé (Shorts e Reels) termina chamando para o vídeo completo (pedido do Henrique, 14/12)
  semYoutube: { fala: 'Siga o The Summit para entender as notícias que mexem com a sua vida. Tem notícia nova todo dia.', texto: 'Siga o *The Summit*', apoio: 'Notícia nova todo dia' },
  empe: { fala: 'Quer entender a história toda? O vídeo completo está no YouTube, no canal The Summit Brasil.', texto: 'Vídeo completo *no YouTube*', apoio: 'Canal The Summit Brasil' },
};

// GANCHOS DO YOUTUBE (pedido do Henrique, 18/12: "em todo vídeo, não se esqueça"): no vídeo longo, 3 cenas de
// 10 s (início, meio e fim) pedindo inscrição, like e comentário, cada uma com palavras diferentes. Ficam fora do
// Short/Reel. O programa põe sozinho, o roteirista não precisa escrever. Cada fala cabe em ~8,5 s de voz.
export const GANCHOS = {
  inicio: [
    'Antes de começar: se inscreva no canal, deixe o seu like e comente o que você acha dessa notícia. Isso ajuda muito o nosso trabalho.',
    'Rapidinho, antes de seguir: se inscreva no canal The Summit Brasil, curta este vídeo e conta aqui nos comentários a sua opinião sobre essa história.',
    'Antes de tudo, um pedido rápido: toca em inscrever-se, deixa o seu like e escreve aqui nos comentários o que você pensa sobre essa notícia.',
    'Já se inscreve no canal para não perder nenhuma notícia, deixa o seu like neste vídeo e comenta aqui embaixo o que você está achando do assunto de hoje.',
  ],
  meio: [
    'Uma pausa rápida: se este vídeo está te ajudando a entender a notícia, deixa o seu like, se inscreve no canal e comenta o que está achando.',
    'Está gostando até aqui? Então curte o vídeo, se inscreve no canal The Summit Brasil e me conta nos comentários se você concorda com isso.',
    'Parada rápida: se você chegou até aqui, se inscreve no canal, dá o seu like neste vídeo e comenta aqui embaixo o que acha dessa história.',
    'Antes de continuar: se inscreve no canal, deixa o seu like e comenta o que você está achando. Isso ajuda demais o vídeo a chegar em mais gente.',
  ],
  fim: [
    'Se este vídeo te ajudou, se inscreva no canal, deixe o seu like e comente o que você achou. Tem notícia nova explicada aqui todo dia.',
    'Gostou? Então curte o vídeo, se inscreve no canal The Summit Brasil e deixa a sua opinião aqui nos comentários. Amanhã tem mais.',
    'Antes de ir embora: se inscreva no canal, deixe o seu like e conte aqui nos comentários o que você pensa sobre essa história. A gente lê todos.',
    'Se você entendeu a notícia, deixa o seu like, comenta a sua opinião aqui embaixo e se inscreve no canal para não perder o próximo vídeo. Até amanhã.',
  ],
};
export const GANCHO_SEG = 10;
function cenaGancho(onde, semente) {
  const lista = GANCHOS[onde];
  const fala = lista[semente % lista.length];
  const curtir = /\blike\b/i.test(fala) ? 'like' : 'curt';
  const capitulo = { inicio: 'Antes de *começar*', meio: 'Uma *pausa* rápida', fim: 'Antes de *ir embora*' }[onde];
  return {
    gancho: onde, capitulo, quadro: 'novo', fala, durMin: GANCHO_SEG,
    elementos: [
      { id: `g_${onde}_b`, boneco: 'acenando', onde: 'esq', tam: 'g', rotulo: 'Você' },
      { id: `g_${onde}_i`, icone: 'inscrever', onde: 'dir_alto', tam: 'g', em: 'inscrev' },
      { id: `g_${onde}_l`, icone: 'joinha', onde: 'centro', tam: 'm', em: curtir, rotulo: 'Like' },
      { id: `g_${onde}_c`, icone: 'comentario', onde: 'dir_baixo', tam: 'm', em: 'coment', rotulo: 'Sua opinião' },
    ],
    setas: [],
    marcas: [],
  };
}
// cenas do vídeo longo com os 3 ganchos. Só entram antes de um quadro novo (para não cortar um desenho no meio):
// início = antes do 2º quadro; meio = 1º quadro novo depois da metade da fala; fim = depois da última cena.
export function comGanchos(cenas, chave = '') {
  let h = 0;
  for (const ch of String(chave)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  const novo = (i) => cenas[i] && (cenas[i].quadro === 'novo' || cenas[i].quadro === 'geral');
  const pal = cenas.map((c) => String(c.fala).split(/\s+/).length);
  const total = pal.reduce((a, b) => a + b, 0);
  let ini = cenas.findIndex((c, i) => i >= 1 && novo(i));
  if (ini < 0) ini = Math.min(1, cenas.length);
  let soma = 0, meio = -1;
  for (let i = 0; i < cenas.length; i++) {
    if (i > ini + 1 && soma >= total / 2 && cenas[i].quadro === 'novo') { meio = i; break; }
    soma += pal[i];
  }
  const out = [];
  cenas.forEach((c, i) => {
    if (i === ini) out.push(cenaGancho('inicio', h));
    if (i === meio) out.push(cenaGancho('meio', h >>> 3));
    out.push(c);
  });
  if (ini >= cenas.length) out.push(cenaGancho('inicio', h));
  if (meio < 0) out.splice(Math.max(1, out.length - 1), 0, cenaGancho('meio', h >>> 3));
  out.push(cenaGancho('fim', h >>> 6));
  return out;
}

const norm = (s = '') => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\*/g, '');
const palavras = (fala) => [...fala.matchAll(/\S+/g)].map((m) => ({ w: m[0], pos: m.index }));

// ------------------------------------------------------------ narração
// todas as falas de uma vez. Devolve para cada uma: pcm, taxa, dur e o instante de cada palavra.
export function narrar(falas, { fx, cfg = {}, pasta }) {
  const dir = join(pasta, 'falas');
  mkdirSync(dir, { recursive: true });
  const pronuncia = cfg.pronuncia || {};
  if (process.env.ESTIMAR === '1') {
    const cps = 14, taxa = 24000;
    return falas.map((f) => {
      const ws = palavras(f);
      const dur = Math.max(1, prepararFala(f, pronuncia).length / cps);
      return { taxa, dur, pcm: Buffer.alloc(Math.round(dur * taxa) * 2), tempos: ws.map((w) => (w.pos / Math.max(1, f.length)) * dur * 0.97) };
    });
  }
  const pedido = (extra) => JSON.stringify({
    ...extra, pasta: dir,
    falas: falas.map((f, i) => ({ id: `f${i}`, texto: prepararFala(f, pronuncia), marcas: palavras(f).map((w) => prepararFala(f.slice(0, w.pos), pronuncia)) })),
  });
  const ler = (r, nome) => {
    if (r.status !== 0) throw new Error(`${nome}: ${String(r.stderr || r.error).slice(-400)}`);
    return JSON.parse(String(r.stdout)).map((x) => ({ ...x, tempos: x.marcas, pcm: readFileSync(join(dir, `${x.id}.raw`)) }));
  };
  const v = cfg.voz || {};
  if (v.motor === 'edge' && fx.edgePython) {
    try {
      const r = spawnSync(fx.edgePython, ['-I', join(AQUI, 'voz_edge.py')], { input: pedido({ voz: v.nome || 'pt-BR-AntonioNeural', ritmo: v.ritmo || '+0%', ffmpeg: fx.ffmpeg }), maxBuffer: 256e6, timeout: 15 * 60e3 });
      const res = ler(r, 'voz_edge.py');
      console.log(`  voz: ${v.nome}`);
      return res;
    } catch (e) {
      console.log(`  a voz neural falhou (${e.message.slice(0, 200)}); usando a Faber`);
    }
  }
  if (!fx.python || !fx.voz) throw new Error('sem voz: nem edge-tts nem Piper disponíveis');
  return ler(spawnSync(fx.python, [join(RAIZ, 'minuto', 'voz.py')], { input: pedido({ voz: fx.voz, velocidade: cfg.velocidade ?? 1.15 }), maxBuffer: 256e6 }), 'voz.py');
}

// ------------------------------------------------------------ em que instante da fala está o trecho "em"
function quando(fala, audio, em, depoisDe = 0) {
  if (!em) return null;
  const f = norm(fala), alvo = norm(em).trim();
  let pos = f.indexOf(alvo, depoisDe);
  if (pos < 0) pos = f.indexOf(alvo);
  if (pos < 0) {
    const forte = alvo.split(/\s+/).find((w) => w.length >= 4);
    pos = forte ? f.indexOf(forte, depoisDe) : -1;
    if (pos < 0 && forte) pos = f.indexOf(forte);
  }
  if (pos < 0) return null;
  const ws = palavras(fala);
  let k = 0;
  for (let i = 0; i < ws.length; i++) if (ws[i].pos <= pos) k = i;
  return { t: audio.tempos[k] ?? 0, pos };
}

// ------------------------------------------------------------ linha do tempo da lousa
// itens: cenas do roteiro com .audio. Devolve elementos (com x, y, t0), setas, marcas, cenas (com câmera) e o áudio.
export function linhaLousa(itens, { abertura = 0, fecho = null } = {}) {
  const elementos = [], setas = [], marcas = [], cenas = [], trechos = [];
  const atual = {}; // id do roteiro -> id único na página (o mais recente com aquele nome)
  const porId = {};
  const doQuadro = []; // quadro -> ids
  const doCapitulo = {}; // capítulo -> quadros
  let t = abertura, q = -1, n = 0;
  itens.forEach((c, i) => {
    const tipo = i === 0 || q < 0 || c.quadro === 'novo' ? 'novo' : c.quadro === 'geral' ? 'geral' : 'mesmo';
    if (tipo === 'novo') doQuadro[++q] = [];
    (doCapitulo[c.capitulo || ''] ||= new Set()).add(q);
    const entrada = tipo === 'novo' ? ENTRA_NOVO : tipo === 'geral' ? 0.8 : ENTRADA;
    const { audio, fala } = c;
    // gancho do YouTube: 10 s cravados (respiro curto no fim; a fala é escrita para caber)
    const dur = c.durMin ? Math.max(c.durMin, entrada + audio.dur + 0.15) : Math.max(MIN_CENA, entrada + audio.dur + RESPIRO);
    const at = (x) => Math.max(0.05, entrada + x - ANTES);
    const lim = (x) => Math.min(x, dur - 0.9);
    // quando cada elemento entra: na palavra "em"; sem "em", espalhado entre os vizinhos
    const els = (c.elementos || []).filter((e) => e && typeof e === 'object');
    let cursor = 0;
    const ach = els.map((e) => {
      if (e.rapido != null) return 0.15 + e.rapido * 0.18;
      const r = quando(fala, audio, e.em, cursor);
      if (r) cursor = r.pos + 1;
      return r ? at(r.t) : null;
    });
    for (let j = 0; j < ach.length; j++) {
      if (ach[j] != null) continue;
      const ka = ach.slice(0, j).reduce((acc, x, m) => (x != null ? m : acc), -1);
      const a = ka >= 0 ? ach[ka] : entrada - 0.1;
      const kb = ach.findIndex((x, m) => m > j && x != null);
      const b = kb >= 0 ? ach[kb] : Math.max(a + 0.5, entrada + audio.dur * 0.7);
      ach[j] = a + ((b - a) * (j - ka)) / ((kb >= 0 ? kb : ach.length) - ka);
    }
    // quadro novo nunca fica vazio: o 1º desenho chega junto com a câmera
    if (tipo === 'novo' && ach.length) {
      const m = Math.min(...ach);
      if (m > entrada + 0.5) ach[ach.indexOf(m)] = entrada - 0.15;
    }
    const [ox, oy] = origemQuadro(q);
    els.forEach((e0, j) => {
      const e = { ...e0 };
      const nome = String(e.id || `c${i}e${j}`);
      e.id = `${nome.replace(/[^\w-]/g, '_')}_${n++}`;
      atual[nome] = e.id;
      porId[e.id] = e;
      const [px, py] = ONDE[e.onde] || ONDE.centro;
      e.x = Math.round(ox + px + (+e.dx || 0));
      e.y = Math.round(oy + py + (+e.dy || 0));
      e.t0 = t + lim(ach[j]);
      if (e.balao) {
        const r = quando(fala, audio, e.balao.em);
        e.balao = { ...e.balao, t0: t + lim(r ? Math.max(at(r.t), ach[j] + 0.4) : ach[j] + 0.7) };
      }
      if (e.vai_para && ONDE[e.vai_para.onde]) {
        const r = quando(fala, audio, e.vai_para.em);
        const [vx, vy] = ONDE[e.vai_para.onde];
        e.vai = { dx: vx - px, dy: vy - py, t0: t + Math.min(dur - 1.5, r ? Math.max(at(r.t), ach[j] + 0.8) : ach[j] + 1.2) };
      }
      elementos.push(e);
      doQuadro[q].push(e.id);
    });
    const idDe = (x) => atual[String(x)];
    const focoExtra = [];
    for (const s0 of c.setas || []) {
      const de = idDe(s0.de), para = idDe(s0.para);
      if (!de || !para) continue;
      const r = quando(fala, audio, s0.em);
      const base = Math.max(porId[de].t0, porId[para].t0) - t + 0.35;
      setas.push({ de, para, rotulo: s0.rotulo || '', fluxo: s0.fluxo || '', cor: s0.cor || '', curva: s0.curva, t0: t + lim(r ? Math.max(at(r.t), base) : base + 0.2), ate: t + dur });
      focoExtra.push(de, para);
    }
    for (const m0 of c.marcas || []) {
      const alvo = idDe(m0.alvo);
      if (!alvo) continue;
      const r = quando(fala, audio, m0.em);
      const base = porId[alvo].t0 - t + 0.4;
      marcas.push({ tipo: m0.tipo || 'circulo', alvo, cor: m0.cor || 'vermelho', t0: t + lim(r ? Math.max(at(r.t), base) : base + 0.3) });
      focoExtra.push(alvo);
    }
    const foco = [...new Set([...(tipo === 'geral' ? [...doCapitulo[c.capitulo || '']].flatMap((k) => doQuadro[k]) : doQuadro[q]), ...focoExtra])];
    const ws = palavras(fala);
    // em pé a tela é estreita: a câmera enquadra só o que a cena desenha (e o que as setas dela ligam)
    const focoCena = [...new Set([...elementos.filter((e) => e.t0 >= t).map((e) => e.id), ...focoExtra])];
    cenas.push({ ini: t, dur, capitulo: c.capitulo || '', cam: { tipo, foco, focoCena }, legenda: ws.map((w, k) => [w.w.replace(/[<>&*]/g, ''), +(entrada + (audio.tempos[k] ?? 0)).toFixed(3)]) });
    trechos.push([t + entrada, audio.pcm]);
    t += dur;
  });
  let fim = null;
  if (fecho) {
    const dur = Math.max(MIN_CENA, 1.2 + fecho.audio.dur + 0.8);
    const ws = palavras(fecho.fala);
    cenas.push({ ini: t, dur, capitulo: '', cam: { tipo: 'geral', tudo: true }, legenda: ws.map((w, k) => [w.w, +(1.2 + (fecho.audio.tempos[k] ?? 0)).toFixed(3)]) });
    trechos.push([t + 1.2, fecho.audio.pcm]);
    fim = { t0: t + 1.6, texto: fecho.texto, apoio: fecho.apoio };
    t += dur;
  }
  return { elementos, setas, marcas, cenas, trechos, abertura, fecho: fim, total: t + 0.3, taxa: itens[0]?.audio.taxa || 24000 };
}

// corte em pé: as cenas escolhidas, cada uma com o que já estava desenhado no quadro dela (entra rapidinho)
function cenasDoShort(itens, idx) {
  const quadroDe = [];
  let q = -1;
  itens.forEach((c, i) => { if (i === 0 || c.quadro === 'novo') q++; quadroDe[i] = q; });
  const out = [];
  let ultimoQ = null;
  const ja = new Set();
  for (const i of idx) {
    const qi = quadroDe[i];
    const ctx = [];
    for (let j = 0; j < i; j++) {
      if (quadroDe[j] !== qi) continue;
      for (const e of itens[j].elementos || []) if (!ja.has(e)) ctx.push(e);
    }
    const contexto = ctx.map((e, k) => {
      const { balao, vai_para, ...resto } = e;
      return { ...resto, onde: vai_para?.onde || e.onde, em: null, rapido: k };
    });
    ctx.forEach((e) => ja.add(e));
    (itens[i].elementos || []).forEach((e) => ja.add(e));
    out.push({ ...itens[i], quadro: qi === ultimoQ ? 'mesmo' : 'novo', elementos: [...contexto, ...(itens[i].elementos || [])] });
    ultimoQ = qi;
  }
  return out;
}

function mixarVoz({ total, trechos, taxa }) {
  const buf = Buffer.alloc(Math.ceil(total * taxa) * 2);
  for (const [ini, pcm] of trechos) pcm.copy(buf, Math.round(ini * taxa) * 2, 0, Math.max(0, Math.min(pcm.length, buf.length - Math.round(ini * taxa) * 2)));
  return wav(buf, taxa);
}

// ------------------------------------------------------------ fotos (só licença livre do Wikimedia Commons)
const LICENCA_OK = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+)/i;
const NAO_FOTO = /\b(map|mapa|logo|flag|bandeira|bras[aã]o|coat of arms|diagram|diagrama|chart|gr[aá]fico|seal|icon|locator|localiza)/i;
const semTags = (x = '') => String(x).replace(/<[^>]+>/g, '').replace(/\[https?:\/\/\S+\s*([^\]]*)\]?/g, '$1').replace(/https?:\/\/\S+/g, '').replace(/\uFFFD/g, '').replace(/\s+/g, ' ').trim();
const UA_FOTO = { 'user-agent': 'TheSummitVideo/1.0 (https://thesummitbrasil.com.br; robô dos vídeos da revista)' };
// a Wikimedia limita quem pede rápido demais: um pedido por vez, com intervalo, e espera longa quando ela reclama
let ultimoPedido = 0;
async function devagar(ms) {
  const falta = ultimoPedido + ms - Date.now();
  if (falta > 0) await new Promise((ok) => setTimeout(ok, falta));
  ultimoPedido = Date.now();
}
async function api(url, tent = 6) {
  for (let t = 1; ; t++) {
    await devagar(1200);
    const j = await fetch(url, { headers: UA_FOTO, signal: AbortSignal.timeout(30000) })
      .then(async (r) => (r.ok ? r.json() : { error: { code: `HTTP ${r.status}` } }))
      .catch((e) => ({ error: { code: e.message } }));
    if (!j.error) return j;
    if (t >= tent) throw new Error(`Commons: ${j.error.code}`);
    await new Promise((ok) => setTimeout(ok, 6000 * t)); // "too busy"/limite: espera e tenta de novo
  }
}
const urlApi = (base, q) => {
  const u = new URL(base);
  Object.entries(q).forEach(([k, x]) => u.searchParams.set(k, x));
  return u;
};
const licOk = (i) => LICENCA_OK.test(i?.extmetadata?.LicenseShortName?.value || '') && !/\b(nc|nd)\b/i.test(i?.extmetadata?.LicenseShortName?.value || '');
async function baixar(i) {
  await devagar(600);
  const r = await fetch(i.thumburl.split('?')[0], { headers: UA_FOTO, signal: AbortSignal.timeout(30000) }).catch(() => null);
  if (!r?.ok || !/image/.test(r.headers.get('content-type') || '')) return null;
  const b = Buffer.from(await r.arrayBuffer());
  const autor = semTags(i.extmetadata?.Artist?.value).slice(0, 60) || 'autor desconhecido';
  return { fonte: i.thumburl.split('?')[0], dataUrl: `data:${r.headers.get('content-type')};base64,${b.toString('base64')}`, credito: `${autor} / Wikimedia Commons (${i.extmetadata.LicenseShortName.value})` };
}
// a foto principal do verbete na Wikipédia (pt, depois en), se a licença for livre: retrato de pessoa conhecida ou,
// na falta de resultado na busca do Commons, a foto de um lugar ("Ipanema", "Supremo Tribunal Federal")
async function retratoWikipedia(nome, { lugar = false } = {}) {
  for (const wiki of ['pt', 'en']) {
    const j = await api(urlApi(`https://${wiki}.wikipedia.org/w/api.php`, { action: 'query', format: 'json', titles: nome, redirects: '1', prop: 'pageimages', piprop: 'name' }));
    const arq = Object.values(j.query?.pages || {})[0]?.pageimage;
    if (!arq || (lugar && (NAO_FOTO.test(arq) || /\.svg$/i.test(arq)))) continue;
    const k = await api(urlApi('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', titles: `File:${arq}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '900', iiextmetadatafilter: 'Artist|LicenseShortName' }));
    const i = Object.values(k.query?.pages || {})[0]?.imageinfo?.[0];
    if (i?.thumburl && licOk(i)) return baixar(i);
  }
  return null;
}
// as fotos ficam guardadas numa pasta só (o teste "fotos" do animador e a montagem usam a mesma)
export const PASTA_FOTOS = process.env.FOTOS_CACHE || join(tmpdir(), 'the-summit-fotos-video');
// a mesma foto pode vir em tamanhos diferentes: compara pelo nome do arquivo
const nomeArquivo = (u = '') => decodeURIComponent(String(u).split('?')[0]).split('/').pop().replace(/^\d+px-/, '');
const chaveFoto = (f) => (f?.fonte ? nomeArquivo(f.fonte) : String(f?.dataUrl || '').slice(-120));
// foto de lugar: a foto principal do verbete que a Wikipédia acha para o termo ("Leblon Rio de Janeiro" -> verbete Leblon)
async function fotoDoVerbete(termo, evitar) {
  for (const wiki of ['pt', 'en']) {
    const j = await api(urlApi(`https://${wiki}.wikipedia.org/w/api.php`, { action: 'query', format: 'json', generator: 'search', gsrsearch: termo, gsrlimit: '3', prop: 'pageimages', piprop: 'name' }));
    // só vale o verbete cujo nome está no termo pedido ("Leblon" para "Leblon Rio de Janeiro"; "Boardwalk" para
    // "Calçadão de Copacabana" não) e só foto de verdade (JPG: mapas e desenhos costumam ser PNG/SVG)
    const termoN = ` ${norm(termo).replace(/[^\p{L}\p{N}]+/gu, ' ')} `;
    const bate = (titulo) => norm(titulo).replace(/[^\p{L}\p{N}]+/gu, ' ').trim().split(' ').filter((w) => w.length > 2).every((w) => termoN.includes(` ${w} `));
    const arqs = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index).filter((p) => bate(p.title)).map((p) => p.pageimage).filter((a) => a && /\.jpe?g$/i.test(a) && !NAO_FOTO.test(a) && !evitar?.has(nomeArquivo(a)));
    for (const arq of arqs.slice(0, 2)) {
      const k = await api(urlApi('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', titles: `File:${arq}`, prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName' }));
      const i = Object.values(k.query?.pages || {})[0]?.imageinfo?.[0];
      if (i?.thumburl && licOk(i) && i.width >= 800 && i.width >= i.height) return baixar(i);
    }
  }
  return null;
}
// evitar: fotos já usadas no mesmo vídeo (a busca pega a próxima da lista, para não repetir a mesma imagem)
export async function buscarFoto(termo, pasta = PASTA_FOTOS, { retrato = false, evitar = null } = {}) {
  mkdirSync(join(pasta, 'fotos'), { recursive: true });
  const cache = join(pasta, 'fotos', (retrato ? 'r-' : '') + termo.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 60) + '.json');
  if (existsSync(cache)) {
    const c = JSON.parse(readFileSync(cache, 'utf8'));
    if (!c || !evitar?.has(chaveFoto(c))) return c;
  }
  let falhou = null;
  let res = retrato ? await retratoWikipedia(termo) : await fotoDoVerbete(termo, evitar).catch((e) => ((falhou = e), null));
  if (!res) {
    if (!res) falhou = null;
    const j = await api(urlApi('https://commons.wikimedia.org/w/api.php', { action: 'query', format: 'json', generator: 'search', gsrsearch: `filetype:bitmap ${retrato ? `"${termo}"` : termo}`, gsrnamespace: '6', gsrlimit: '15', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName' })).catch((e) => ((falhou = e), {}));
    const cands = Object.values(j.query?.pages || {})
      .map((pg) => ({ pg, i: pg.imageinfo?.[0] }))
      .filter(({ i, pg }) => i && i.thumburl && licOk(i) && !NAO_FOTO.test(pg.title) && i.width >= (retrato ? 500 : 800) && (retrato || i.width >= i.height))
      // retrato: o sobrenome tem que estar no nome do arquivo (evita foto de outra pessoa)
      .filter(({ pg }) => !retrato || norm(pg.title).includes(norm(termo.trim().split(/\s+/).pop())))
      .sort((a, b) => a.pg.index - b.pg.index);
    for (const { i } of cands) {
      if (evitar?.has(nomeArquivo(i.thumburl))) continue;
      if ((res = await baixar(i))) break;
    }
  }
  if (res && evitar?.has(chaveFoto(res))) res = null;
  if (!res && falhou) throw falhou; // o Commons não respondeu: não guarda "sem foto"
  if (evitar && existsSync(cache)) return res || null; // a 1ª escolha continua guardada para outros vídeos
  writeFileSync(cache, JSON.stringify(res || null)); // só chega aqui se a busca respondeu (erro do Commons não fica guardado)
  return res || null;
}
// fotos e retratos de todos os elementos (sem foto livre: a foto vira o ícone de reserva; o retrato, o personagem)
export async function fotosDoRoteiro(roteiro, pasta) {
  const falta = [];
  const usadas = new Set(); // a mesma foto não aparece duas vezes no vídeo (o mesmo retrato pode)
  for (const c of roteiro.cenas || [])
    for (const e of c.elementos || []) {
      if (!e.foto && !e.rosto) continue;
      let erro = '';
      const f = await buscarFoto(String(e.foto || e.rosto), pasta, { retrato: !!e.rosto, evitar: e.foto ? usadas : null }).catch((x) => ((erro = x.message), null));
      if (f && e.foto) usadas.add(chaveFoto(f));
      if (f) Object.assign(e, { dataUrl: f.dataUrl, credito: semTags(f.credito) });
      else falta.push(`${e.foto ? `foto "${e.foto}"` : `retrato "${e.rosto}"`}${erro ? ` (o Commons não respondeu: ${erro})` : ''}`);
    }
  return falta;
}

// ------------------------------------------------------------ ferramentas (GitHub ou PC)
export function ferramentas() {
  const ok = (cmd, arg = '--version') => spawnSync(cmd, [arg]).status === 0;
  const chrome = process.env.CHROME || ['/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/brave-browser'].find(existsSync);
  let ffmpeg = process.env.FFMPEG || (ok('ffmpeg', '-version') ? 'ffmpeg' : null);
  if (!ffmpeg) try { ffmpeg = requerer('ffmpeg-static'); } catch {}
  const python = process.env.PIPER_PYTHON || ['python3', 'python'].find((p) => spawnSync(p, ['-c', 'import piper']).status === 0) || null;
  const voz = process.env.PIPER_VOZ && existsSync(process.env.PIPER_VOZ) ? process.env.PIPER_VOZ : null;
  const edgePython = [process.env.EDGE_PYTHON, join(homedir(), '.local/opt/edge-tts/bin/python'), 'python3'].filter(Boolean).find((p) => spawnSync(p, ['-c', 'import edge_tts']).status === 0) || null;
  return { chrome, ffmpeg, python, voz, edgePython };
}

// ------------------------------------------------------------ gravar
async function gravar(html, { W, H, total, wavVoz, trilha, mp4, chrome, ffmpeg, pasta }) {
  const arqHtml = join(pasta, `pagina-${W}x${H}.html`);
  writeFileSync(arqHtml, html);
  const arqVoz = join(pasta, `voz-${W}x${H}.wav`);
  writeFileSync(arqVoz, wavVoz);
  const { default: puppeteer } = await import(requerer.resolve('puppeteer-core'));
  const gpu = /brave/.test(chrome) ? ['--ignore-gpu-blocklist', '--enable-gpu-rasterization'] : [];
  const nav = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars', ...gpu] });
  const pg = await nav.newPage();
  const errosPg = [];
  pg.on('pageerror', (e) => errosPg.push(e.message));
  await pg.setViewport({ width: W, height: H });
  await pg.goto('file://' + arqHtml, { waitUntil: 'networkidle0', timeout: 120000 });
  await pg.waitForFunction(() => typeof window.render === 'function' || window.ERRO_LOUSA, { timeout: 60000 }).catch(() => {});
  const erro = await pg.evaluate(() => (typeof window.render === 'function' ? '' : window.ERRO_LOUSA || 'render não existe'));
  if (erro) {
    await nav.close();
    throw new Error(`a página do vídeo tem erro: ${(errosPg.join(' | ') + ' ' + erro).slice(0, 400)}`);
  }
  const nvenc = /nvenc/.test(ffmpeg);
  const temTrilha = trilha && existsSync(trilha);
  const args = ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-', '-i', arqVoz,
    ...(temTrilha ? ['-stream_loop', '-1', '-i', trilha] : []),
    '-filter_complex', `[1:a]volume=1.4,apad[voz]` + (temTrilha ? `;[2:a]volume=0.07,afade=t=in:st=0:d=1,afade=t=out:st=${(total - 2).toFixed(2)}:d=2[mus];[voz][mus]amix=inputs=2:duration=first:normalize=0[a]` : ';[voz]anull[a]'),
    '-map', '0:v', '-map', '[a]', '-t', total.toFixed(2),
    ...(nvenc ? ['-c:v', 'h264_nvenc', '-preset', 'p5', '-cq', '23'] : ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '22', '-threads', '2']),
    '-pix_fmt', 'yuv420p', '-r', String(FPS), '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', mp4];
  const ff = spawn(ffmpeg, args, { stdio: ['pipe', 'inherit', 'inherit'] });
  const fim = new Promise((ok, falha) => ff.on('close', (c) => (c === 0 ? ok() : falha(new Error(`ffmpeg saiu com código ${c}`)))));
  fim.catch(() => {});
  ff.stdin.on('error', () => {});
  const quadros = Math.ceil(total * FPS);
  let ultimo = null, animAntes = true, fotos = 0;
  for (let i = 0; i < quadros; i++) {
    const anim = await pg.evaluate((x) => window.render(x), i / FPS);
    // parado e já fotografado parado: repete o último quadro (economiza muito tempo)
    if (anim || animAntes || !ultimo) {
      ultimo = await pg.screenshot({ type: 'jpeg', quality: 90 });
      fotos++;
    }
    animAntes = anim;
    if (ff.exitCode !== null) break;
    if (!ff.stdin.write(ultimo)) await new Promise((r) => ff.stdin.once('drain', r));
  }
  ff.stdin.end();
  try {
    await fim;
  } finally {
    await nav.close();
  }
  if (errosPg.length) console.log(`  avisos da página: ${errosPg.join(' | ').slice(0, 300)}`);
  return { quadros, fotos };
}

// MINIATURA DO YOUTUBE (1280x720), chamativa: fundo escuro, frase grande e ambígua com uma palavra em tarja vermelha
// e SEMPRE uma foto de verdade (pedido do Henrique, 15/12: "nunca figura animada"). Ordem: a pessoa citada, a foto
// pedida no roteiro, as buscas de foto da matéria, a primeira foto do vídeo. Só sem nenhuma foto vai o desenho.
export async function miniatura(roteiro, { pasta, chrome, editoria, buscas = [] }) {
  const m = roteiro.miniatura || { texto: roteiro.youtube?.titulo || '' };
  const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;');
  let foto = null, retrato = false;
  for (const nome of [m.pessoa, ...(m.pessoas || [])].filter(Boolean)) {
    foto = await buscarFoto(nome, PASTA_FOTOS, { retrato: true }).catch(() => null);
    if (foto) { retrato = true; foto.credito = semTags(foto.credito); break; }
  }
  for (const b of [m.foto, ...buscas].filter(Boolean)) {
    if (foto) break;
    foto = await buscarFoto(b, PASTA_FOTOS).catch(() => null);
  }
  if (!foto) {
    const e = (roteiro.cenas || []).flatMap((c) => c.elementos || []).find((x) => x.dataUrl);
    if (e) { foto = { dataUrl: e.dataUrl, credito: e.credito }; retrato = !!e.rosto; }
  }
  if (foto) foto = { ...foto, credito: semTags(foto.credito) };
  const { icone } = await import('./icones.mjs');
  const txt = String(m.texto || '');
  const tam = txt.length > 34 ? 86 : txt.length > 22 ? 104 : 124;
  const larguraFoto = retrato ? 620 : 760;
  const html = `<!doctype html><html><head><meta charset="utf-8"><link href="https://fonts.googleapis.com/css2?family=PT+Sans+Narrow:wght@700&family=PT+Serif:wght@700&display=block" rel="stylesheet"><style>
*{margin:0;box-sizing:border-box}body{width:1280px;height:720px;background:#191612;font-family:'PT Sans Narrow';position:relative;overflow:hidden;color:#F2EEE7}
.foto{position:absolute;right:0;top:0;width:${larguraFoto}px;height:720px;background-size:cover;background-position:center ${retrato ? '20%' : '50%'};filter:contrast(1.1) saturate(1.12)}
.sombra{position:absolute;right:0;top:0;width:${larguraFoto}px;height:720px;background:linear-gradient(90deg,#191612 0%,rgba(25,22,18,.75) 16%,rgba(25,22,18,0) 42%)}
.disco{position:absolute;right:50px;top:150px;width:420px;height:420px;border-radius:50%;background:#F2EEE7;display:flex;align-items:center;justify-content:center;box-shadow:0 20px 50px rgba(0,0,0,.5)}
.bar{position:absolute;left:0;right:0;top:0;height:16px;background:#B3321F}
.txt{position:absolute;left:64px;top:0;bottom:0;width:${foto ? 700 : 640}px;display:flex;flex-direction:column;justify-content:center}
.ed{display:inline-block;align-self:flex-start;background:#E2A23B;color:#191612;font-size:32px;letter-spacing:3px;padding:6px 18px;text-transform:uppercase;margin-bottom:22px}
h1{font-size:${foto ? tam : Math.round(tam * 0.86)}px;line-height:.98;text-transform:uppercase;text-shadow:0 6px 18px rgba(0,0,0,.6)}
h1 em{font-style:normal;background:#B3321F;color:#F2EEE7;padding:0 12px;box-decoration-break:clone;-webkit-box-decoration-break:clone}
p{font:700 40px/1.2 'PT Serif',serif;color:#D6CDBF;margin-top:24px;text-shadow:0 4px 12px rgba(0,0,0,.6)}
.lg{position:absolute;left:64px;bottom:34px;font:700 34px 'PT Serif',serif;letter-spacing:6px;color:#F2EEE7}
.cred{position:absolute;right:14px;bottom:10px;font-size:15px;color:#F2EEE7;opacity:.85;text-shadow:0 1px 4px #000;max-width:600px;text-align:right}
</style></head><body>
${foto ? `<div class="foto" style="background-image:url(${foto.dataUrl})"></div><div class="sombra"></div><div class="cred">Imagem: ${esc(foto.credito)}</div>` : `<div class="disco">${icone(m.icone || 'tribunal', 300)}</div>`}
<div class="bar"></div><div class="txt">${editoria ? `<div class="ed">${esc(editoria)}</div>` : ''}<h1>${esc(txt).replace(/\*([^*]+)\*/g, '<em>$1</em>')}</h1>${m.apoio ? `<p>${esc(m.apoio)}</p>` : ''}</div><div class="lg">THE SUMMIT</div></body></html>`;
  const { default: puppeteer } = await import(requerer.resolve('puppeteer-core'));
  const nav = await puppeteer.launch({ executablePath: chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
  try {
    const pg = await nav.newPage();
    await pg.setViewport({ width: 1280, height: 720 });
    await pg.setContent(html, { waitUntil: 'networkidle0', timeout: 60000 });
    await pg.evaluate(() => document.fonts.ready);
    const arq = join(pasta, 'miniatura.jpg');
    writeFileSync(arq, await pg.screenshot({ type: 'jpeg', quality: 92 }));
    return { arq, credito: foto?.credito || '' };
  } finally {
    await nav.close();
  }
}

// ------------------------------------------------------------ principal
// roteiro: o noticia-N.json. Gera pasta/longo.mp4, pasta/short.mp4, pasta/miniatura.jpg e pasta/creditos.txt
export async function montarVideos(roteiro, { pasta, cfg = {}, editoria = '', manchete = '', so = null, buscas = [] }) {
  mkdirSync(pasta, { recursive: true });
  const fx = ferramentas();
  if (!fx.chrome || !fx.ffmpeg) throw new Error(`faltam ferramentas: ${[!fx.chrome && 'Chrome', !fx.ffmpeg && 'ffmpeg'].filter(Boolean).join(', ')}`);
  roteiro = structuredClone(roteiro);
  const cenas = roteiro.cenas.filter((c) => c.fala);
  const falta = await fotosDoRoteiro({ cenas }, PASTA_FOTOS);
  if (falta.length) console.log(`  sem foto livre (vira desenho): ${falta.join(', ')}`);
  // sem YouTube (pausa): o corte em pé termina chamando para seguir o perfil, não para o canal
  const fEmpe = cfg.youtube === false ? FECHO.semYoutube : FECHO.empe;
  // ganchos de inscrição/like/comentário só no vídeo longo do YouTube (o Short usa os índices de roteiro.short)
  const ganchos = comGanchos(cenas, `${roteiro.noticia || ''}|${roteiro.titulo || manchete}`).filter((c) => c.gancho);
  const falas = [...cenas.map((c) => c.fala), FECHO.deitado.fala, fEmpe.fala, ...ganchos.map((g) => g.fala)];
  const audios = narrar(falas, { fx, cfg, pasta });
  const itens = cenas.map((c, i) => ({ ...c, audio: audios[i] }));
  const fechoD = { ...FECHO.deitado, audio: audios[cenas.length] };
  const fechoE = { ...fEmpe, audio: audios[cenas.length + 1] };
  ganchos.forEach((g, k) => (g.audio = audios[cenas.length + 2 + k]));
  for (const g of ganchos) if (g.audio.dur > GANCHO_SEG - 1.05) console.log(`  aviso: gancho (${g.gancho}) com ${g.audio.dur.toFixed(1)} s de voz, passa de ${GANCHO_SEG} s`);
  const itensLongo = comGanchos(itens, `${roteiro.noticia || ''}|${roteiro.titulo || manchete}`).map((c) => (c.gancho ? ganchos.find((g) => g.gancho === c.gancho) : c));
  const trilha = cfg.trilha || join(RAIZ, 'minuto', 'trilha-minuto.m4a');
  const res = {};

  if (!so || so === 'longo') {
    const L = linhaLousa(itensLongo, { abertura: 1.8, fecho: fechoD });
    const html = paginaLousa(L, { formato: 'deitado', editoria });
    const mp4 = join(pasta, 'longo.mp4');
    const g = await gravar(html, { W: 1920, H: 1080, total: L.total, wavVoz: mixarVoz(L), trilha, mp4, ...fx, pasta });
    res.longo = { mp4, dur: L.total, ...g };
    console.log(`  longo: ${L.total.toFixed(1)} s, ${g.fotos}/${g.quadros} quadros fotografados`);
  }

  if (!so || so === 'short') {
    let idx = (roteiro.short?.cenas || []).filter((i) => itens[i]);
    if (!idx.length) idx = itens.map((_, i) => i);
    const sel = [];
    let soma = Math.max(MIN_CENA, 1.2 + fechoE.audio.dur + 0.8);
    for (const i of idx) {
      const d = Math.max(MIN_CENA, ENTRA_NOVO + itens[i].audio.dur + RESPIRO);
      if (soma + d > MAX_SHORT) break;
      sel.push(i);
      soma += d;
    }
    if (!sel.length) throw new Error('o corte em pé não coube em 60 s (a 1ª cena do short é longa demais)');
    const L = linhaLousa(cenasDoShort(itens, sel), { fecho: fechoE });
    const html = paginaLousa(L, { formato: 'empe', editoria, manchete: roteiro.short?.manchete || manchete });
    const mp4 = join(pasta, 'short.mp4');
    const g = await gravar(html, { W: 1080, H: 1920, total: L.total, wavVoz: mixarVoz(L), trilha, mp4, ...fx, pasta });
    res.short = { mp4, dur: L.total, ...g };
    console.log(`  short: ${L.total.toFixed(1)} s, ${g.fotos}/${g.quadros} quadros fotografados`);
  }

  let credMini = '';
  if (!so || so === 'miniatura') {
    const mi = await miniatura({ ...roteiro, cenas }, { pasta, chrome: fx.chrome, editoria, buscas }).catch((e) => (console.log('  miniatura falhou:', e.message), null));
    res.miniatura = mi?.arq || null;
    credMini = mi?.credito || '';
  }
  // créditos de todas as fotos (vão na descrição do YouTube)
  const creds = [...new Set(cenas.flatMap((c) => c.elementos || []).filter((e) => e.credito).map((e) => e.credito))];
  const linhas = [credMini && `Imagem da miniatura: ${credMini}`, creds.length && `Imagens do vídeo: ${creds.join('; ')}`].filter(Boolean);
  writeFileSync(join(pasta, 'creditos.txt'), linhas.join('\n'));
  writeFileSync(join(pasta, 'falado.txt'), falas.join('\n'));
  return res;
}

// teste: node bot/video/video.mjs noticia-N.json pasta [longo|short|miniatura]
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const [arq, pasta, so] = process.argv.slice(2);
  const r = JSON.parse(readFileSync(arq, 'utf8'));
  const cfgArq = JSON.parse(readFileSync(join(AQUI, 'config.json'), 'utf8'));
  const pron = { ...(JSON.parse(readFileSync(join(RAIZ, 'minuto', 'config.json'), 'utf8')).pronuncia || {}), ...cfgArq.pronuncia };
  const res = await montarVideos(r, { pasta, cfg: { ...cfgArq, pronuncia: pron }, editoria: r.editoria || '', manchete: r.manchete || '', so });
  console.log(JSON.stringify(res, null, 1));
}
