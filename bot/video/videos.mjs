// VÍDEOS DAS NOTÍCIAS DO DIA (pedido do Henrique, 14/12/2026): um vídeo por notícia do edital, só sobre ela.
// Fluxo (workflow videos.yml, depois da edição automática, de segunda a sexta):
//   preparar  separa cada notícia da edição (edicoes-claude/AAAA-MM-DD.txt) em edicoes-claude/videos/AAAA-MM-DD/
//             materia-N.txt (N = mesma numeração dos posts avulsos do Instagram: as matérias que não são opinião)
//   (o Claude escreve noticia-N.json para cada uma, seguindo bot/video/ROTEIRO-VIDEO.md)
//   conferir  confere os roteiros (formato, travessão, duração do short); erro = o Claude corrige
//   montar    monta todos os vídeos (deitado, em pé e miniatura). Se UM falhar, nada é postado.
//   publicar  YouTube (vídeo + miniatura + Short) e envio dos vídeos à Meta (Reel e story, para publicar depois).
//             Cada envio tem chave no Gist do robô (videos.json): nunca repete.
//   fila      põe Reels e stories na fila do Instagram e o link do YouTube no post da notícia (só se o vídeo estiver
//             público) e manda os links no Telegram.
// Uso: node bot/video/videos.mjs <passo> AAAA-MM-DD [pasta-de-saída]

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const CFG = JSON.parse(readFileSync(join(AQUI, 'config.json'), 'utf8'));
const PRON = { ...(JSON.parse(readFileSync(join(RAIZ, 'minuto', 'config.json'), 'utf8')).pronuncia || {}), ...CFG.pronuncia };
const ehOpiniao = (m) => /coluna|editorial|convidado|briefing/i.test(m.secao || ''); // igual ao bot/montador/posts.mjs
const TIPOS = ['esquema', 'versus', 'grafico_linha', 'foto', 'frase', 'numero', 'barras', 'pizza', 'antes_depois', 'calendario', 'linha_do_tempo', 'caminho', 'atores', 'lados', 'citacao', 'lista', 'cena', 'desenho'];
const pastaDia = (dia) => join(RAIZ, 'edicoes-claude', 'videos', dia);
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

async function materias(dia) {
  const { lerEdicao } = await import(pathToFileURL(join(RAIZ, 'bot', 'montador', 'posts.mjs')).href);
  const txt = readFileSync(join(RAIZ, 'edicoes-claude', `${dia}.txt`), 'utf8');
  const ed = lerEdicao(txt);
  // o bloco de texto de cada matéria, como está na edição
  const blocos = txt.replace(/\r/g, '').split(/^(?==== MATÉRIA ===\s*$)/m).filter((b) => b.startsWith('=== MATÉRIA ===')).map((b) => b.split(/^=== AGENDA ===/m)[0].trim());
  return ed.materias.map((m, i) => ({ ...m, bloco: blocos[i] || '' })).filter((m) => !ehOpiniao(m)).slice(0, CFG.maxNoticias);
}

// ------------------------------------------------------------ preparar
async function preparar(dia) {
  const ms = await materias(dia);
  if (!ms.length) throw new Error(`a edição ${dia} não tem notícias`);
  mkdirSync(pastaDia(dia), { recursive: true });
  ms.forEach((m, i) => writeFileSync(join(pastaDia(dia), `materia-${i + 1}.txt`), m.bloco + '\n'));
  writeFileSync(join(pastaDia(dia), 'lista.json'), JSON.stringify(ms.map((m, i) => ({ n: i + 1, titulo: m.titulo, secao: m.secao, etiqueta: m.etiqueta })), null, 1));
  console.log(`${ms.length} notícias: ${ms.map((m, i) => `${i + 1}. ${m.titulo}`).join(' | ')}`);
}

// ------------------------------------------------------------ conferir (o Claude corrige o que aparecer aqui)
function conferir(dia) {
  const lista = JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8'));
  const erros = [];
  for (const { n } of lista) {
    const arq = join(pastaDia(dia), `noticia-${n}.json`);
    if (!existsSync(arq)) {
      erros.push(`noticia-${n}.json não existe`);
      continue;
    }
    let r;
    try {
      r = JSON.parse(readFileSync(arq, 'utf8'));
    } catch (e) {
      erros.push(`noticia-${n}.json não é JSON válido (${e.message})`);
      continue;
    }
    const e = (m) => erros.push(`noticia-${n}.json: ${m}`);
    const txt = JSON.stringify(r);
    if (/[—–]/.test(txt)) e('tem travessão (— ou –)');
    if (!r.youtube?.titulo || r.youtube.titulo.length > 100) e('youtube.titulo vazio ou com mais de 100 caracteres');
    if (!r.youtube?.descricao) e('falta youtube.descricao');
    if (!Array.isArray(r.cenas) || r.cenas.length < 40) e('precisa de 45 a 75 cenas (7 a 10 minutos)');
    (r.cenas || []).forEach((c, i) => {
      if (!c.fala || c.fala.split(/\s+/).length > 45) e(`cena ${i}: fala vazia ou longa demais (até ~40 palavras)`);
      if (!TIPOS.includes(c.tela?.tipo)) e(`cena ${i}: tela.tipo "${c.tela?.tipo}" não existe`);
      const t = c.tela || {};
      const precisa = { frase: ['texto'], numero: ['valor'], barras: ['itens'], pizza: ['fatias'], antes_depois: ['antes', 'depois'], calendario: ['dia', 'mes'], linha_do_tempo: ['marcos'], caminho: ['passos'], atores: ['atores'], lados: ['esquerda', 'direita'], citacao: ['texto'], lista: ['itens'], desenho: ['svg'], esquema: ['elementos'], versus: ['esquerda', 'direita'], grafico_linha: ['pontos'], foto: ['busca'] }[t.tipo] || [];
      for (const k of precisa) if (!t[k]) e(`cena ${i} (${t.tipo}): falta "${k}"`);
    });
    // duração estimada do short (2,5 palavras por segundo + 1 s por cena)
    const sc = (r.short?.cenas || []).filter((i) => r.cenas?.[i]);
    const dur = sc.reduce((s, i) => s + r.cenas[i].fala.split(/\s+/).length / 2.5 + 1, 0);
    if (!sc.length) e('short.cenas vazio');
    else if (dur > 52) e(`o short passa de 50 s (estimado ${Math.round(dur)} s): tire cenas de short.cenas`);
    // início, meio e fim (pedido do Henrique, 14/12)
    const atos = (r.cenas || []).map((c) => c.ato);
    const ordem = { inicio: 0, meio: 1, fim: 2 };
    if (atos.some((a) => !(a in ordem))) e('toda cena precisa de "ato": "inicio", "meio" ou "fim"');
    else if (atos.some((a, i) => i && ordem[a] < ordem[atos[i - 1]])) e('os atos estão fora de ordem (primeiro todo o início, depois o meio, depois o fim)');
    else {
      const pal = { inicio: 0, meio: 0, fim: 0 };
      (r.cenas || []).forEach((c) => (pal[c.ato] += (c.fala || '').split(/\s+/).length));
      const tot = pal.inicio + pal.meio + pal.fim || 1;
      if (pal.inicio / tot < 0.25) e(`o início (a origem do assunto) está curto: ${Math.round((pal.inicio / tot) * 100)}% do vídeo (mínimo 25%, ideal 40%)`);
      if (pal.meio / tot < 0.25) e(`o meio (a notícia de hoje) está curto: ${Math.round((pal.meio / tot) * 100)}% (mínimo 25%)`);
      if (pal.fim / tot < 0.12) e(`o fim (o que vem e como pesa no bolso) está curto: ${Math.round((pal.fim / tot) * 100)}% (mínimo 12%, ideal 20%)`);
    }
    const tipos = (r.cenas || []).map((c) => c.tela?.tipo);
    const desenho = tipos.filter((x) => ['esquema', 'caminho', 'atores'].includes(x)).length;
    if (tipos.length && desenho / tipos.length < 0.6) e(`pouco desenho: só ${desenho} de ${tipos.length} cenas são esquema/caminho/atores (mínimo 2 de cada 3). Troque telas de texto por esquemas`);
    if (tipos.filter((x) => x === 'frase').length > 2) e('mais de 2 telas "frase": mostre com esquema em vez de escrever');
    (r.cenas || []).forEach((c, i) => c.tela?.tipo === 'esquema' && (c.tela.elementos || []).length < 2 && e(`cena ${i} (esquema): precisa de pelo menos 2 elementos`));
    const palavras = (r.cenas || []).reduce((s, c) => s + (c.fala || '').split(/\s+/).length, 0);
    if (palavras < 1050) e(`o vídeo ficou curto demais (${palavras} palavras; precisa de 1.100 a 1.500, de 7 a 10 minutos): pesquise mais contexto na internet e acrescente cenas`);
    if (palavras > 1600) e(`o vídeo ficou longo demais (${palavras} palavras; máximo ~1.500, 10 minutos)`);
    if (!Array.isArray(r.fontes) || r.fontes.filter((x) => x.url).length < 3) e('liste pelo menos 3 fontes (com url) em "fontes"');
    if ((r.cenas || []).filter((c) => c.capitulo).length < (r.cenas || []).length * 0.8) e('preencha "capitulo" em todas as cenas');
  }
  if (erros.length) {
    console.log('PROBLEMAS NOS ROTEIROS:\n' + erros.map((x) => '- ' + x).join('\n'));
    process.exitCode = 1;
  } else console.log(`Roteiros OK (${lista.length}).`);
  return erros;
}

// ------------------------------------------------------------ montar
async function montar(dia, saida) {
  const { montarVideos } = await import(pathToFileURL(join(AQUI, 'video.mjs')).href);
  const lista = JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8'));
  const res = [];
  for (const { n, titulo, etiqueta, secao } of lista) {
    const r = JSON.parse(readFileSync(join(pastaDia(dia), `noticia-${n}.json`), 'utf8').replace(/ *[—–] */g, ', '));
    const ini = Date.now();
    console.log(`Notícia ${n}: ${titulo}`);
    const v = await montarVideos(r, {
      pasta: join(saida, `noticia-${n}`),
      cfg: { velocidade: CFG.velocidade, pronuncia: PRON },
      editoria: r.editoria || etiqueta || secao || '',
      manchete: r.short?.manchete || r.manchete || titulo,
    });
    res.push({ n, titulo, roteiro: r, ...v });
    console.log(`  pronta em ${Math.round((Date.now() - ini) / 1000)} s`);
  }
  writeFileSync(join(saida, 'montados.json'), JSON.stringify(res.map(({ roteiro, ...x }) => ({ ...x, youtube: roteiro.youtube })), null, 1));
  return res;
}

// ------------------------------------------------------------ Gist (videos.json): o que já foi enviado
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
async function lerEnviados() {
  const f = (await gist()).files['videos.json'];
  if (!f) return {};
  return JSON.parse((f.truncated ? await (await fetch(f.raw_url)).text() : f.content) || '{}');
}
async function gravarEnviados(env) {
  const corte = new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10);
  for (const k of Object.keys(env)) if (k.slice(0, 10) < corte) delete env[k];
  await gist({ files: { 'videos.json': { content: JSON.stringify(env, null, 1) } } });
}

// ------------------------------------------------------------ publicar
async function publicar(dia, saida) {
  const yt = await import(pathToFileURL(join(AQUI, 'youtube.mjs')).href);
  const ig = await import(pathToFileURL(join(RAIZ, 'bot', 'robo', 'instagram-api.mjs')).href);
  const cfgYt = yt.configYoutube();
  const cfgIg = ig.configInstagram();
  if (!cfgYt.pronto) throw new Error('faltam os secrets do YouTube (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN)');
  const montados = JSON.parse(readFileSync(join(saida, 'montados.json'), 'utf8'));
  const env = await lerEnviados();
  const erros = [];
  // um envio com chave: já feito = pula; "enviando" de uma rodada que caiu = não repete (pode ter saído)
  async function uma(chave, fazer) {
    if (env[chave]?.status === 'ok') return env[chave];
    if (env[chave]?.status === 'enviando' || env[chave]?.status === 'conferir') {
      erros.push(`${chave}: uma rodada anterior caiu no meio do envio; confira e não repito`);
      return null;
    }
    env[chave] = { status: 'enviando', quando: new Date().toISOString() };
    await gravarEnviados(env);
    try {
      const r = await fazer();
      env[chave] = { status: 'ok', ...r, quando: new Date().toISOString() };
      await gravarEnviados(env);
      return env[chave];
    } catch (e) {
      if (e.talvez) env[chave] = { status: 'conferir', erro: e.message.slice(0, 300) };
      else delete env[chave];
      await gravarEnviados(env).catch(() => {});
      erros.push(`${chave}: ${e.message}`);
      return null;
    }
  }
  for (const m of montados) {
    const k = `${dia}/${m.n}`;
    const info = m.youtube;
    const longo = await uma(`${k}/youtube`, async () => {
      // crédito da foto da miniatura (licença livre pede atribuição) vai no fim da descrição
      const cred = m.miniatura && existsSync(join(dirname(m.miniatura), 'miniatura-credito.txt')) ? readFileSync(join(dirname(m.miniatura), 'miniatura-credito.txt'), 'utf8').trim() : '';
      const r = await yt.enviarVideo(cfgYt, m.longo.mp4, { titulo: info.titulo, descricao: info.descricao + (cred ? `\n\n${cred}` : ''), tags: info.tags, privacidade: CFG.youtubePrivacidade });
      if (m.miniatura) await yt.enviarMiniatura(cfgYt, r.id, m.miniatura).catch((e) => console.log(`  miniatura: ${e.message}`));
      return r;
    });
    if (CFG.shorts)
      await uma(`${k}/short`, () =>
        yt.enviarVideo(cfgYt, m.short.mp4, {
          titulo: `${(m.youtube.short_titulo || info.titulo).slice(0, 88)} #Shorts`,
          descricao: `${info.descricao.split('\n')[0]}\n\n${longo?.publico ? `Vídeo completo: ${longo.url}\n\n` : ''}#Shorts #TheSummit`,
          tags: info.tags,
          privacidade: CFG.youtubePrivacidade,
        }),
      );
    if (cfgIg.pronto && CFG.reels) {
      const leg = `${info.titulo}\n\n${info.descricao.split('\n')[0]}\n\n${longo?.publico ? `Vídeo completo no YouTube: ${longo.url}\n\n` : ''}Siga o The Summit. Notícia nova todo dia.`;
      await uma(`${k}/reel`, async () => ({ container: await ig.enviarVideoIg(cfgIg, m.short.mp4, { tipo: 'REELS', legenda: leg }) }));
    }
    if (cfgIg.pronto && CFG.stories) await uma(`${k}/story`, async () => ({ container: await ig.enviarVideoIg(cfgIg, m.short.mp4, { tipo: 'STORIES' }) }));
  }
  writeFileSync(join(saida, 'publicado.json'), JSON.stringify({ erros }, null, 1));
  if (erros.length) console.log('Erros:\n' + erros.join('\n'));
  return erros;
}

// ------------------------------------------------------------ fila do Instagram + Telegram
const as = (ymd, hm) => new Date(Date.parse(`${ymd}T${hm}:00-03:00`)).toISOString();
async function fila(dia, saida) {
  const fl = await import(pathToFileURL(join(RAIZ, 'bot', 'robo', 'instagram-fila.mjs')).href);
  const montados = JSON.parse(readFileSync(join(saida, 'montados.json'), 'utf8'));
  const env = await lerEnviados();
  const { erros = [] } = existsSync(join(saida, 'publicado.json')) ? JSON.parse(readFileSync(join(saida, 'publicado.json'), 'utf8')) : {};
  const agora = new Date().toISOString();
  await fl.atualizarFila((f) => {
    if (f.dia !== dia) return; // a fila é de outro dia (a edição não foi publicada): só os links no Telegram
    montados.forEach((m, i) => {
      const k = `${dia}/${m.n}`;
      const nota = f.itens.find((x) => x.chave === `${dia}/noticia-${m.n}`);
      const yt = env[`${k}/youtube`];
      // link do YouTube no post da notícia (só se o vídeo estiver público e o post ainda não saiu)
      if (nota && yt?.publico && !f.postados[nota.chave] && !(nota.legenda || '').includes(yt.url)) {
        const p = (nota.legenda || '').split('\n\n');
        const tags = p.length > 1 && /^#/.test(p.at(-1)) ? p.pop() : null;
        nota.legenda = [...p, `▶️ Vídeo completo no YouTube: ${yt.url}`, ...(tags ? [tags] : [])].join('\n\n');
      }
      const reel = env[`${k}/reel`];
      const hr = CFG.horariosReel[i] || CFG.horariosReel.at(-1);
      if (reel?.container && !f.itens.some((x) => x.chave === `${dia}/reel-${m.n}`))
        f.itens.push({ chave: `${dia}/reel-${m.n}`, tipo: 'reel', quando: as(dia, hr) < agora ? agora : as(dia, hr), titulo: m.titulo, container: reel.container, criado: reel.quando, imagens: [] });
      const st = env[`${k}/story`];
      if (st?.container && !f.itens.some((x) => x.chave === `${dia}/storyvideo-${m.n}`))
        f.itens.push({ chave: `${dia}/storyvideo-${m.n}`, tipo: 'storyvideo', quando: nota?.quando && nota.quando > agora ? nota.quando : agora, titulo: m.titulo, container: st.container, criado: st.quando, imagens: [] });
    });
  });
  // Telegram: só os links (ou o erro)
  const l = [`🎬 <b>Vídeos de ${dia.split('-').reverse().join('/')}</b>`];
  let privado = false;
  for (const m of montados) {
    const yt = env[`${dia}/${m.n}/youtube`], sh = env[`${dia}/${m.n}/short`];
    if (yt && !yt.publico) privado = true;
    l.push(`${m.n}. ${esc(m.titulo)}\n   YouTube: ${yt?.url || '—'}${sh?.url ? `\n   Short: ${sh.url}` : ''}`);
  }
  if (privado) l.push('\n🔒 O YouTube deixou os vídeos privados: o projeto ainda não passou pela auditoria do Google. O link não vai para o Instagram até eles ficarem públicos.');
  if (env[`${dia}/1/reel`]) l.push(`\n📲 Reels na fila do Instagram: ${CFG.horariosReel.slice(0, montados.length).join(', ')}. Stories junto com o post de cada notícia.`);
  if (erros.length) l.push(`\n⚠️ Problemas:\n${erros.map((e) => '• ' + esc(e.slice(0, 200))).join('\n')}`);
  await fl.aviso(l.join('\n').replace(/—/g, '-'));
}

// ------------------------------------------------------------ principal
const [passo, dia, saida = join(RAIZ, 'bot', 'video', 'saida', dia || '')] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) {
  console.log('Uso: node bot/video/videos.mjs preparar|conferir|montar|publicar|fila AAAA-MM-DD [pasta]');
  process.exit(1);
}
mkdirSync(saida, { recursive: true });
if (passo === 'preparar') await preparar(dia);
else if (passo === 'conferir') conferir(dia);
else if (passo === 'montar') await montar(dia, saida);
else if (passo === 'publicar') {
  const erros = await publicar(dia, saida);
  if (erros.length) process.exitCode = 2; // o passo "fila" roda mesmo assim e conta no Telegram
} else if (passo === 'fila') await fila(dia, saida);
else if (passo === 'automatico') console.log(CFG.automatico ? 'sim' : 'nao');
else throw new Error(`passo desconhecido: ${passo}`);
