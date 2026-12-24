// FILA DO INSTAGRAM (13/12/2026, pedido do Henrique: tudo automático, nunca postar a mesma coisa duas vezes).
//
// De manhã o robô (robo.mjs, edição automática) põe as imagens do dia no site (public/insta/<carimbo>/) e grava
// a fila no Gist do robô (arquivo instagram.json):
//   06h  carrossel do edital (10 slides) + 5 stories
//   09h, 12h, 15h, 18h  um post por notícia (3 slides cada)
// Este arquivo publica o que já deu a hora. Roda no fim da edição automática e pelo workflow instagram.yml
// (6h, 9h, 12h, 15h, 18h e 21h de Brasília). No máximo 1 post de notícia por rodada, para espaçar. A coluna de
// economia do Henrique (post próprio de 5 slides, posts.mjs) sai logo depois do carrossel (antes dos stories).
//
// Sem repetir: cada item tem uma chave (ex.: 2026-12-14/carrossel) e o Gist guarda as chaves já postadas.
// A chave é gravada ANTES do media_publish ("publicando"): se a rodada cair no meio, o item não volta a ser tentado
// (melhor faltar um post que sair repetido). Erro antes disso (imagem recusada, site fora do ar) tenta de novo na
// próxima rodada.
//
// Uso: node bot/robo/instagram-fila.mjs        (precisa de ROBO_GIST_ID, ROBO_GIST_TOKEN, INSTAGRAM_TOKEN,
//                                               INSTAGRAM_ID, TELEGRAM_TOKEN, TELEGRAM_CHAT_ID)
//      node bot/robo/instagram-fila.mjs --ver  (só mostra a fila, não posta)

import { resolve, dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const ig = await import(pathToFileURL(join(AQUI, 'instagram-api.mjs')).href);
const ARQ = 'instagram.json';
const HORAS = { carrossel: 6, noticias: [9, 12, 15, 18] }; // horário de Brasília (a coluna de economia do Henrique sai junto com o carrossel, logo depois dele: pedido dele em 14/12)
const VALIDADE_H = 14; // item que passou disso sem sair é deixado de lado (as imagens saem do site no dia seguinte)

// ------------------------------------------------------------ Gist
async function gist(corpo) {
  const id = process.env.ROBO_GIST_ID;
  if (!id) throw new Error('falta ROBO_GIST_ID');
  for (let t = 1; ; t++) {
    try {
      const r = await fetch(`https://api.github.com/gists/${id}`, {
        method: corpo ? 'PATCH' : 'GET',
        headers: { authorization: `Bearer ${process.env.ROBO_GIST_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', ...(corpo ? { 'content-type': 'application/json' } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) throw Object.assign(new Error(`Gist respondeu ${r.status}`), { final: r.status < 500 });
      return r.json();
    } catch (e) {
      if (e.final || t >= 4) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * t));
    }
  }
}
export async function lerFila() {
  const f = (await gist()).files[ARQ];
  if (!f) return { itens: [], postados: {} };
  const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
  return { itens: [], postados: {}, ...JSON.parse(txt || '{}') };
}
async function gravarFila(fila) {
  // chaves com mais de 40 dias saem (a data está na própria chave)
  const corte = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  for (const k of Object.keys(fila.postados)) if (k.slice(0, 10) < corte) delete fila.postados[k];
  await gist({ files: { [ARQ]: { content: JSON.stringify(fila, null, 1) } } });
}

// ------------------------------------------------------------ Telegram (só avisos)
export async function aviso(texto) {
  const token = (process.env.TELEGRAM_TOKEN || '').trim();
  const chat = (process.env.TELEGRAM_CHAT_ID || '').split(',')[0].trim();
  if (!token || !chat) return console.log('[aviso]', texto);
  await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ chat_id: chat, text: texto, parse_mode: 'HTML', disable_web_page_preview: true }),
    signal: AbortSignal.timeout(30000),
  }).catch((e) => console.log('Telegram:', e.message));
}
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ------------------------------------------------------------ montar a fila do dia
// hora de Brasília (UTC-3, sem horário de verão) -> ISO
const as = (ymd, h) => new Date(Date.parse(`${ymd}T${String(h).padStart(2, '0')}:00:00-03:00`)).toISOString();
const horaBr = (d = new Date()) => +new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hour12: false }).format(d) % 24;

// dia = AAAA-MM-DD da edição; base = endereço público da pasta das imagens; posts = saída do posts.mjs
// (nomes dos arquivos já como ficaram no site). Edição que sai tarde (depois das 6h): o carrossel vai na hora e as
// notícias nos próximos horários do dia.
export function filaDoDia({ dia, numero, base, carrossel, stories, noticias, colunas = [], legendas, agora = new Date() }) {
  const itens = [];
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Sao_Paulo' }).format(agora);
  const atrasado = dia <= hoje && horaBr(agora) >= HORAS.carrossel;
  const quandoCar = atrasado ? agora.toISOString() : as(dia, HORAS.carrossel);
  itens.push({ chave: `${dia}/carrossel`, tipo: 'carrossel', quando: quandoCar, titulo: `Carrossel do edital Nº ${numero}`, imagens: carrossel.map((f) => `${base}/${f}`), legenda: legendas.carrossel });
  // a coluna de economia do Henrique: o post logo depois do carrossel (mesmo horário; a fila respeita a ordem)
  colunas.forEach((c, k) =>
    itens.push({ chave: `${dia}/coluna-${k + 1}`, tipo: 'coluna', quando: quandoCar, titulo: `Coluna: ${c.titulo}`, imagens: c.imagens.map((f) => `${base}/${f}`), legenda: (legendas.colunas || [])[k] || '' }),
  );
  stories.forEach((f, k) => itens.push({ chave: `${dia}/story-${k + 1}`, tipo: 'story', quando: quandoCar, titulo: `Story ${k + 1}`, imagens: [`${base}/${f}`] }));
  // horários das notícias: os padrões que ainda não passaram; faltando, 21h
  let slots = HORAS.noticias.map((h) => as(dia, h)).filter((q) => Date.parse(q) > Date.parse(quandoCar));
  while (slots.length < noticias.length) slots.push(as(dia, 21));
  // notícia sem foto não entra na fila (regra do Henrique, 24/12: nunca postar sem foto do assunto)
  noticias.forEach((n, k) =>
    !n.semFoto && n.imagens.length && itens.push({ chave: `${dia}/noticia-${k + 1}`, tipo: 'noticia', quando: slots[k], titulo: n.titulo, imagens: n.imagens.map((f) => `${base}/${f}`), legenda: legendas.noticias[k] }),
  );
  return { dia, numero, base, itens };
}

// troca a fila pela do dia novo (as chaves já postadas ficam)
export async function gravarFilaDoDia(nova) {
  const fila = await lerFila();
  const jaFoi = nova.itens.filter((i) => fila.postados[i.chave]);
  // o que ainda falta postar de OUTRO dia (e ainda está no prazo) continua na fila (21/12: a edição de amanhã,
  // publicada por engano ao meio-dia, apagou os posts das 15h, 18h e 21h de hoje)
  const resto = (fila.itens || []).filter((i) => !i.chave.startsWith(`${nova.dia}/`) && !fila.postados[i.chave] && Date.now() - Date.parse(i.quando) < VALIDADE_H * 3600e3);
  await gravarFila({ ...fila, ...nova, itens: [...resto, ...nova.itens], postados: fila.postados });
  return jaFoi.length;
}

// mexe na fila com segurança (lê, muda, grava). Usado pelos vídeos (bot/video/videos.mjs): Reels, stories em vídeo e
// o link do YouTube na legenda do post da notícia.
export async function atualizarFila(fn, seco = false) {
  const fila = await lerFila();
  const r = await fn(fila);
  // seco: mostra o que faria e não grava (trocar-posts.mjs --seco, 23/12)
  if (!seco) await gravarFila(fila);
  return r;
}

// ------------------------------------------------------------ postar o que deu a hora
export async function postarFila({ agora = new Date(), so = null, antecipar = [] } = {}) {
  const cfg = ig.configInstagram();
  if (!cfg.pronto) throw new Error('faltam os secrets INSTAGRAM_TOKEN e INSTAGRAM_ID');
  const fila = await lerFila();
  // "postar agora" (Run workflow com antecipar=coluna, por exemplo): o que ainda não saiu desses tipos vai agora
  for (const i of fila.itens) if (antecipar.includes(i.tipo) && !fila.postados[i.chave] && Date.parse(i.quando) > agora.getTime()) i.quando = agora.toISOString();
  const devidos = fila.itens
    .filter((i) => !fila.postados[i.chave] && Date.parse(i.quando) <= agora.getTime() && agora - Date.parse(i.quando) < VALIDADE_H * 3600e3)
    .filter((i) => !so || so.includes(i.tipo))
    .sort((a, b) => Date.parse(a.quando) - Date.parse(b.quando));
  // no máximo 1 post de notícia por rodada (o carrossel e os stories vão juntos)
  const primeiraNoticia = devidos.find((i) => i.tipo === 'noticia');
  const vez = devidos.filter((i) => i.tipo !== 'noticia' || i === primeiraNoticia);
  const feitos = [];
  const erros = [];
  for (const item of vez) {
    try {
      const video = item.tipo === 'reel' || item.tipo === 'storyvideo';
      // vídeo: já foi enviado à Meta (contêiner, vale 24 h). Imagem: a Meta baixa do site, então confere que está no ar
      if (video && Date.now() - Date.parse(item.criado || 0) > 23.5 * 3600e3) throw new Error('o vídeo enviado à Meta venceu (mais de 24 h)');
      if (!video) for (const u of [item.imagens[0], item.imagens.at(-1)]) if (!(await ig.aguardarNoAr(u, 6))) throw new Error(`a imagem ainda não está no site (${u})`);
      // post da notícia sempre com pergunta ao leitor antes do "Salve e mande" (pedido do Henrique, 18/12: puxa
      // comentário). As legendas novas já vêm com ela (posts.mjs); isto cobre as gravadas na fila antes da mudança.
      if (item.tipo === 'noticia' && item.legenda && !/Comenta aqui/i.test(item.legenda)) {
        const p = item.legenda.split('\n\n');
        const k = p.findIndex((x) => /^Salve e mande/.test(x));
        p.splice(k >= 0 ? k : p.length, 0, 'E você, o que acha disso? Comenta aqui embaixo.');
        item.legenda = p.join('\n\n');
      }
      // post da notícia com vídeo no YouTube: se o vídeo já está público, o link entra na legenda (pedido do Henrique, 14/12)
      if (item.tipo === 'noticia' && item.youtube && !(item.legenda || '').includes(item.youtube)) {
        try {
          const yt = await import('../video/youtube.mjs');
          const c = yt.configYoutube();
          const id = item.youtube.split('/').pop();
          if (c.pronto && (await yt.estaPublico(c, id))) {
            const p = (item.legenda || '').split('\n\n');
            const tags = p.length > 1 && /^#/.test(p.at(-1)) ? p.pop() : null;
            item.legenda = [...p, `▶️ Fizemos um vídeo explicando essa história do começo ao fim. Assista no YouTube, no canal The Summit Brasil: ${item.youtube}`, ...(tags ? [tags] : [])].join('\n\n');
          }
        } catch (e) {
          console.log(`YouTube: não consegui conferir o vídeo (${e.message}); o post sai sem o link.`);
        }
      }
      const marcar = async () => {
        fila.postados[item.chave] = { status: 'publicando', quando: new Date().toISOString() };
        await gravarFila(fila);
      };
      const r = video
        ? await ig.publicarContainer(cfg, item.container, marcar)
        : item.tipo === 'story'
          ? await ig.publicarStory(cfg, item.imagens[0], marcar)
          : await ig.publicarCarrossel(cfg, item.imagens, item.legenda || '', marcar);
      fila.postados[item.chave] = { status: 'ok', id: r.id, link: r.link, quando: new Date().toISOString() };
      await gravarFila(fila);
      feitos.push({ ...item, link: r.link });
      console.log(`Postado: ${item.chave} ${r.link}`);
    } catch (e) {
      console.log(`Erro em ${item.chave}: ${e.message}`);
      if (e.talvez) {
        // pode ter saído: fica marcado para não repetir, e o Henrique confere
        fila.postados[item.chave] = { status: 'conferir', erro: e.message.slice(0, 300), quando: new Date().toISOString() };
        await gravarFila(fila).catch(() => {});
      } else if (fila.postados[item.chave]?.status === 'publicando') {
        delete fila.postados[item.chave];
        await gravarFila(fila).catch(() => {});
      }
      erros.push({ ...item, erro: e.message, talvez: !!e.talvez });
      // erro no carrossel: os stories daquela edição esperam a próxima rodada (não posta pela metade)
      if (item.tipo === 'carrossel') break;
    }
  }
  return { feitos, erros, pendentes: fila.itens.filter((i) => !fila.postados[i.chave]).length };
}

export function textoDoResultado({ feitos, erros }) {
  const l = [];
  const car = feitos.find((f) => f.tipo === 'carrossel');
  if (car) l.push(`🎠 Carrossel: ${esc(car.link)}`);
  const st = feitos.filter((f) => f.tipo === 'story').length;
  if (st) l.push(`📱 Stories: ${st}`);
  for (const n of feitos.filter((f) => f.tipo === 'noticia')) l.push(`📰 ${esc(n.titulo)}: ${esc(n.link)}`);
  for (const n of feitos.filter((f) => f.tipo === 'coluna')) l.push(`✍️ ${esc(n.titulo)}: ${esc(n.link)}`);
  for (const n of feitos.filter((f) => f.tipo === 'reel')) l.push(`🎬 Reel: ${esc(n.titulo)}: ${esc(n.link)}`);
  const sv = feitos.filter((f) => f.tipo === 'storyvideo').length;
  if (sv) l.push(`📱 Story em vídeo: ${sv}`);
  for (const e of erros) l.push(`⚠️ ${esc(e.titulo)}: ${esc(e.erro.slice(0, 200))}${e.talvez ? ' (pode ter saído; confira no perfil, não vou repetir)' : ' (tento de novo no próximo horário)'}`);
  return l.join('\n');
}

// conserto (21/12): tira da fila os itens do dia ERRADO (não postados) e devolve os itens ainda não postados do dia
// CERTO, pegando a última versão do Gist que os tinha. Uso: node instagram-fila.mjs --consertar 2026-12-22 2026-12-21
export async function consertarFila(errado, certo) {
  const id = process.env.ROBO_GIST_ID;
  const h = { authorization: `Bearer ${process.env.ROBO_GIST_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo' };
  const versoes = await (await fetch(`https://api.github.com/gists/${id}/commits?per_page=100`, { headers: h })).json();
  let antigos = [];
  for (const v of versoes) {
    const g = await (await fetch(`https://api.github.com/gists/${id}/${v.version}`, { headers: h })).json();
    const f = g.files?.[ARQ];
    if (!f) continue;
    const txt = f.truncated ? await (await fetch(f.raw_url)).text() : f.content;
    const its = (JSON.parse(txt || '{}').itens || []).filter((i) => i.chave.startsWith(`${certo}/`));
    if (its.length) { antigos = its; console.log(`Itens de ${certo} achados na versão ${v.version} (${v.committed_at})`); break; }
  }
  const fila = await lerFila();
  const fora = fila.itens.filter((i) => i.chave.startsWith(`${errado}/`) && !fila.postados[i.chave]);
  const voltam = antigos.filter((i) => !fila.postados[i.chave] && !fila.itens.some((x) => x.chave === i.chave));
  fila.itens = [...fila.itens.filter((i) => !fora.includes(i)), ...voltam];
  await gravarFila(fila);
  console.log(`Tirei ${fora.length} itens de ${errado}; voltaram ${voltam.length} de ${certo}: ${voltam.map((i) => i.chave).join(', ')}`);
}

// uso direto (workflow instagram.yml)
if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  if (process.argv.includes('--consertar')) {
    const k = process.argv.indexOf('--consertar');
    await consertarFila(process.argv[k + 1], process.argv[k + 2]);
  } else if (process.argv.includes('--ver')) {
    // confere o token com uma leitura (não posta nada)
    const cfg = ig.configInstagram();
    if (cfg.pronto) {
      const r = await ig.graph(cfg, cfg.id, { fields: 'username' }, 'GET').catch((e) => ({ erro: e.message }));
      console.log(r.username ? `Token OK: @${r.username}` : `Token com problema: ${r.erro}`);
    } else console.log('Sem INSTAGRAM_TOKEN/INSTAGRAM_ID.');
    const f = await lerFila();
    for (const i of f.itens) console.log(`${i.quando}  ${(f.postados[i.chave]?.status || '-').padEnd(10)} ${i.chave}  ${i.titulo}`);
  } else {
    const r = await postarFila({ antecipar: (process.env.ANTECIPAR || '').split(',').map((x) => x.trim()).filter(Boolean) });
    console.log(`Postados: ${r.feitos.length} · erros: ${r.erros.length} · ainda na fila: ${r.pendentes}`);
    if (r.feitos.length || r.erros.length) await aviso(`${r.erros.length && !r.feitos.length ? '⚠️ <b>Instagram</b>' : '✅ <b>Postado no Instagram</b>'}\n${textoDoResultado(r)}`);
    if (r.erros.length && !r.feitos.length) process.exitCode = 1;
  }
}
