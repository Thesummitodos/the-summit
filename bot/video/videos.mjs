// VÍDEOS DAS NOTÍCIAS DO DIA (pedido do Henrique, 14/12/2026): um vídeo por notícia do edital, só sobre ela.
// Fluxo (workflow videos.yml, depois da edição automática, de segunda a sexta):
//   preparar  separa cada notícia da edição (edicoes-claude/AAAA-MM-DD.txt) em edicoes-claude/videos/AAAA-MM-DD/
//             materia-N.txt (N = mesma numeração dos posts avulsos do Instagram: as matérias que não são opinião)
//   (dois agentes do Claude, em .claude/agents/: o roteirista pesquisa e escreve roteiro-N.md, com a FALA e a TELA de
//    cada cena; o animador transforma em noticia-N.json, que o programa desenha no estilo plano)
//   conferir-roteiro / conferir [N]  confere o roteiro do roteirista / o do animador (conferir.mjs); erro = o agente corrige
//   fotos N   diz quais fotos e retratos do noticia-N.json não existem no Commons
//   montar    monta todos os vídeos (deitado, em pé e miniatura). Se UM falhar, nada é postado.
//   publicar  YouTube (vídeo + miniatura + Short) e envio dos vídeos à Meta (Reel e story, para publicar depois).
//             Cada envio tem chave no Gist do robô (videos.json): nunca repete.
//   fila      põe Reels e stories na fila do Instagram e o link do YouTube no post da notícia (só se o vídeo estiver
//             público) e manda os links no Telegram.
// Uso: node bot/video/videos.mjs <passo> AAAA-MM-DD [N ou pasta-de-saída]

import { readFileSync, writeFileSync, mkdirSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

import { medirHype, daVez } from './hype.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const RAIZ = join(AQUI, '..', '..');
const CFG = JSON.parse(readFileSync(join(AQUI, 'config.json'), 'utf8'));
const PRON = { ...(JSON.parse(readFileSync(join(RAIZ, 'minuto', 'config.json'), 'utf8')).pronuncia || {}), ...CFG.pronuncia };
const ehOpiniao = (m) => /coluna|editorial|convidado|briefing/i.test(m.secao || ''); // igual ao bot/montador/posts.mjs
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
  const arqLista = join(pastaDia(dia), 'lista.json');
  const antes = existsSync(arqLista) ? JSON.parse(readFileSync(arqLista, 'utf8')) : [];
  let lista = ms.map((m, i) => ({ n: i + 1, titulo: m.titulo, secao: m.secao, etiqueta: m.etiqueta }));
  // as mais "hypadas" viram vídeo (hype.mjs). Mede uma vez por dia: as outras máquinas reaproveitam a nota gravada
  const velha = lista.every((x) => antes.some((a) => a.n === x.n && a.titulo === x.titulo && a.hype !== undefined));
  if (velha) lista = lista.map((x) => ({ ...x, ...antes.find((a) => a.n === x.n) }));
  else lista = await medirHype(lista);
  // vídeos especiais (fora da edição, ex.: a ministra negra no STF, 16/12) continuam na lista
  lista.push(...antes.filter((a) => a.especial && !lista.some((x) => x.n === a.n)));
  writeFileSync(arqLista, JSON.stringify(lista, null, 1));
  console.log(`${ms.length} notícias: ${lista.map((m) => `${m.n}. ${m.titulo} [hype ${m.hype}${m.hypeInfo ? `: ${m.hypeInfo}` : ''}]`).join(' | ')}`);
  console.log(`Da vez: ${daVez(lista, CFG.videosPorDia || 2).map((x) => x.n).join(', ')}`);
}

// ------------------------------------------------------------ conferir (o agente corrige o que aparecer aqui)
// conferir-roteiro: o roteiro do agente roteirista (roteiro-N.md); conferir: o do agente animador (noticia-N.json).
// Sem N: todas as notícias do dia.
async function conferirDia(dia, n, qual) {
  const { conferirRoteiro, conferirProducao } = await import(pathToFileURL(join(AQUI, 'conferir.mjs')).href);
  const lista = JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8')).filter((x) => !n || x.n === +n);
  const erros = [];
  for (const { n: k } of lista) {
    const arq = join(pastaDia(dia), qual === 'roteiro' ? `roteiro-${k}.md` : `noticia-${k}.json`);
    const nome = arq.split('/').pop();
    if (!existsSync(arq)) {
      erros.push(`${nome} não existe`);
      continue;
    }
    let es;
    if (qual === 'roteiro') es = conferirRoteiro(readFileSync(arq, 'utf8'));
    else {
      try {
        es = conferirProducao(JSON.parse(readFileSync(arq, 'utf8')));
      } catch (e) {
        es = [`não é JSON válido (${e.message})`];
      }
    }
    erros.push(...es.map((x) => `${nome}: ${x}`));
  }
  if (erros.length) {
    console.log(`PROBLEMAS (${erros.length}):\n` + erros.slice(0, 80).map((x) => '- ' + x).join('\n'));
    process.exitCode = 1;
  } else console.log(`${qual === 'roteiro' ? 'Roteiros' : 'Roteiros de produção'} OK (${lista.length}).`);
  return erros;
}

// fotos: busca cada foto e retrato do noticia-N.json no Commons e diz quais não existem (o animador troca a busca)
async function conferirFotos(dia, n) {
  const { fotosDoRoteiro, PASTA_FOTOS } = await import(pathToFileURL(join(AQUI, 'video.mjs')).href);
  const r = JSON.parse(readFileSync(join(pastaDia(dia), `noticia-${n}.json`), 'utf8'));
  const falta = await fotosDoRoteiro(r, PASTA_FOTOS);
  const els = (r.cenas || []).flatMap((c, i) => (c.elementos || []).map((e) => ({ ...e, cena: i })));
  const total = els.filter((e) => e.foto || e.rosto).length;
  // folha com todas as fotos, para o animador OLHAR (a busca às vezes traz outra coisa com o mesmo nome)
  const com = els.filter((e) => e.dataUrl);
  if (com.length) {
    const { createRequire } = await import('node:module');
    const { ferramentas } = await import(pathToFileURL(join(AQUI, 'video.mjs')).href);
    const req = createRequire(join(RAIZ, 'minuto', 'package.json'));
    const { default: pp } = await import(req.resolve('puppeteer-core'));
    const html = `<body style="margin:0;padding:8px;display:grid;grid-template-columns:repeat(5,300px);gap:8px;font:15px sans-serif;background:#fff">${com.map((e) => `<div><div style="width:300px;height:180px;background:url(${e.dataUrl}) center/cover"></div><b>${e.id}</b> (cena ${e.cena}): ${esc(e.foto || e.rosto)}</div>`).join('')}</body>`;
    const nav = await pp.launch({ executablePath: ferramentas().chrome, args: ['--no-sandbox', '--disable-dev-shm-usage'] });
    try {
      const pg = await nav.newPage();
      await pg.setViewport({ width: 1560, height: 600 });
      await pg.setContent(html, { waitUntil: 'load' });
      const arq = join(PASTA_FOTOS, `folha-${dia}-${n}.jpg`);
      await pg.screenshot({ path: arq, type: 'jpeg', quality: 75, fullPage: true });
      console.log(`Folha com as fotos: ${arq}\nABRA a folha (Read) e confira se cada foto mostra o que a cena fala (lugar certo, cidade certa, nada de mapa, banda, interior de prédio ou outro país). Troque a busca das que estiverem erradas e rode de novo.`);
    } finally {
      await nav.close();
    }
  }
  if (falta.length) console.log(`Sem foto livre no Wikimedia Commons (${falta.length} de ${total}): ${falta.join(', ')}. Troque a busca (termo mais simples, nome do verbete) ou use um ícone.`);
  else console.log(`Todas as ${total} fotos e retratos foram encontrados.`);
}

// ------------------------------------------------------------ montar
async function montar(dia, saida) {
  const { montarVideos } = await import(pathToFileURL(join(AQUI, 'video.mjs')).href);
  // SO=2 (ou 1,3): só estas notícias (no GitHub, cada notícia é montada numa máquina, em paralelo)
  const so = (process.env.SO || '').split(',').filter(Boolean).map(Number);
  const lista = JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8')).filter((x) => !so.length || so.includes(x.n));
  const res = [];
  for (const { n, titulo, etiqueta, secao } of lista) {
    const r = JSON.parse(readFileSync(join(pastaDia(dia), `noticia-${n}.json`), 'utf8').replace(/ *[—–] */g, ', '));
    const ini = Date.now();
    console.log(`Notícia ${n}: ${titulo}`);
    const v = await montarVideos(r, {
      pasta: join(saida, `noticia-${n}`),
      cfg: { velocidade: CFG.velocidade, pronuncia: PRON, voz: CFG.voz, youtube: CFG.youtube !== false },
      // reserva da miniatura: as buscas de foto que a edição já tem para a matéria
      buscas: (readFileSync(join(pastaDia(dia), `materia-${n}.txt`), 'utf8').match(/^busca_foto:(.*)$/m)?.[1] || '').split('|').map((x) => x.trim()).filter(Boolean),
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

// montados.json (uma máquina) ou montados-N.json (uma por notícia, juntados no passo de publicar)
function lerMontados(saida) {
  if (existsSync(join(saida, 'montados.json'))) return JSON.parse(readFileSync(join(saida, 'montados.json'), 'utf8'));
  return readdirSync(saida).filter((f) => /^montados-\d+\.json$/.test(f)).flatMap((f) => JSON.parse(readFileSync(join(saida, f), 'utf8'))).sort((a, b) => a.n - b.n);
}

// ------------------------------------------------------------ publicar
async function publicar(dia, saida) {
  const yt = await import(pathToFileURL(join(AQUI, 'youtube.mjs')).href);
  const ig = await import(pathToFileURL(join(RAIZ, 'bot', 'robo', 'instagram-api.mjs')).href);
  const cfgYt = yt.configYoutube();
  const cfgIg = ig.configInstagram();
  if (CFG.youtube !== false && !cfgYt.pronto) throw new Error('faltam os secrets do YouTube (YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET, YOUTUBE_REFRESH_TOKEN)');
  const montados = lerMontados(saida);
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
  // LINKS_YOUTUBE="1=https://youtu.be/x,1s=https://youtube.com/shorts/y": vídeos que já subiram pelo YouTube Studio
  // (à mão, públicos, enquanto a API trava os envios em privado): conta como enviado e não sobe de novo
  for (const par of (process.env.LINKS_YOUTUBE || '').split(',').map((x) => x.trim()).filter(Boolean)) {
    const [, n, s, url] = par.match(/^(\d+)(s?)=(https:\/\/\S+)$/) || [];
    if (!n) continue;
    const ch = `${dia}/${n}/${s ? 'short' : 'youtube'}`;
    if (env[ch]?.status !== 'ok') env[ch] = { status: 'ok', url, publico: true, studio: true, quando: new Date().toISOString() };
  }
  if (process.env.LINKS_YOUTUBE) await gravarEnviados(env);
  // capas dos Reels (padrão novo de 22/12): a Meta só aceita a capa por endereço público. Sobem para o site num commit
  // só (public/insta/reels/) e, quando a Cloudflare põe no ar, vão como cover_url. Se falhar, o Reel sai sem capa.
  const capas = {};
  if (cfgIg.pronto && CFG.reels && process.env.GITHUB_TOKEN && process.env.GITHUB_REPOSITORY) {
    const comCapa = montados.filter((m) => m.capa && existsSync(m.capa) && env[`${dia}/${m.n}/reel`]?.status !== 'ok');
    if (comCapa.length)
      try {
        const { gravarNoGitHub } = await import(pathToFileURL(join(RAIZ, 'bot', 'robo', 'publicar.mjs')).href);
        await gravarNoGitHub({
          repo: process.env.GITHUB_REPOSITORY,
          token: process.env.GITHUB_TOKEN,
          arquivos: comCapa.map((m) => ({ caminho: `public/insta/reels/${dia}-${m.n}.jpg`, conteudo: readFileSync(m.capa) })),
          mensagem: `Capas dos Reels de ${dia}`,
        });
        for (const m of comCapa) {
          const url = `https://thesummitbrasil.com.br/insta/reels/${dia}-${m.n}.jpg`;
          if (await ig.aguardarNoAr(url, 12)) capas[m.n] = url;
          else console.log(`  capa do Reel ${m.n}: o site não pôs no ar a tempo (vai sem capa)`);
        }
      } catch (e) {
        console.log(`  capas dos Reels: ${e.message} (vão sem capa)`);
      }
  }
  for (const m of montados) {
    const k = `${dia}/${m.n}`;
    const info = m.youtube;
    // youtube=false (pausa pedida pelo Henrique em 15/12, até o YouTube liberar o canal): só o Reel vai ao ar
    const longo = CFG.youtube === false ? null : await uma(`${k}/youtube`, async () => {
      // créditos das fotos do vídeo e da miniatura (licença livre pede atribuição) vão no fim da descrição
      const arqCred = join(dirname(m.longo.mp4), 'creditos.txt');
      const cred = existsSync(arqCred) ? readFileSync(arqCred, 'utf8').trim() : '';
      const descricao = (info.descricao + (cred ? `\n\n${cred}` : '')).slice(0, 4900);
      const r = await yt.enviarVideo(cfgYt, m.longo.mp4, { titulo: info.titulo, descricao, tags: info.tags, privacidade: CFG.youtubePrivacidade });
      if (m.miniatura) await yt.enviarMiniatura(cfgYt, r.id, m.miniatura).catch((e) => console.log(`  miniatura: ${e.message}`));
      return r;
    });
    if (CFG.shorts && CFG.youtube !== false)
      await uma(`${k}/short`, async () => {
        const r = await yt.enviarVideo(cfgYt, m.short.mp4, {
          titulo: `${(m.youtube.short_titulo || info.titulo).slice(0, 88)} #Shorts`,
          descricao: `${info.descricao.split('\n')[0]}\n\n${longo?.publico ? `Vídeo completo: ${longo.url}\n\n` : ''}#Shorts #TheSummit`,
          tags: info.tags,
          privacidade: CFG.youtubePrivacidade,
        });
        // a capa em pé (mesma do Reel) também vira a miniatura do Short
        if (m.capa && existsSync(m.capa)) await yt.enviarMiniatura(cfgYt, r.id, m.capa).catch((e) => console.log(`  miniatura do Short: ${e.message}`));
        return r;
      });
    if (cfgIg.pronto && CFG.reels) {
      // o Reel chama para o vídeo completo no YouTube (pedido do Henrique, 14/12)
      const chamada = CFG.youtube === false ? '' : `▶️ Quer entender a história toda? O vídeo completo está no YouTube, no canal The Summit Brasil${longo?.publico ? `: ${longo.url}` : '.'}\n\n`;
      const leg = `${info.titulo}\n\n${info.descricao.split('\n')[0]}\n\n${chamada}Siga o The Summit. Notícia nova todo dia.\n\n#TheSummit #SeuBolso #SeusDireitos #Notícias`;
      await uma(`${k}/reel`, async () => {
        try {
          return { container: await ig.enviarVideoIg(cfgIg, m.short.mp4, { tipo: 'REELS', legenda: leg, capa: capas[m.n] }) };
        } catch (e) {
          // a Meta às vezes recusa um vídeo bom ("ProcessingFailedError", 14/12): recodifica no formato mais comum do
          // Instagram (H.264 main, 48 kHz, taxa fixa) e tenta mais uma vez
          if (!/ProcessingFailed|processing failed/i.test(e.message)) throw e;
          const { spawnSync } = await import('node:child_process');
          const alt = m.short.mp4.replace(/\.mp4$/, '-ig.mp4');
          const r = spawnSync(process.env.FFMPEG || 'ffmpeg', ['-v', 'error', '-y', '-i', m.short.mp4, '-c:v', 'libx264', '-profile:v', 'main', '-level', '4.0', '-pix_fmt', 'yuv420p', '-r', '30', '-b:v', '4M', '-maxrate', '5M', '-bufsize', '8M', '-c:a', 'aac', '-ar', '48000', '-b:a', '128k', '-movflags', '+faststart', alt]);
          if (r.status !== 0) throw e;
          console.log(`  ${k}: a Meta recusou o Reel; mando de novo recodificado`);
          // 2ª tentativa também com a legenda curta (título + chamada), caso o problema seja o texto
          const curta = `${info.titulo}\n\n${CFG.youtube === false ? 'Siga o The Summit. Notícia nova todo dia.' : `▶️ Vídeo completo no YouTube, no canal The Summit Brasil${longo?.publico ? `: ${longo.url}` : '.'}`}\n\n#TheSummit`;
          return { container: await ig.enviarVideoIg(cfgIg, alt, { tipo: 'REELS', legenda: curta, capa: capas[m.n] }), recodificado: true };
        }
      });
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
  const montados = lerMontados(saida);
  const env = await lerEnviados();
  const { erros = [] } = existsSync(join(saida, 'publicado.json')) ? JSON.parse(readFileSync(join(saida, 'publicado.json'), 'utf8')) : {};
  const agora = new Date().toISOString();
  await fl.atualizarFila((f) => {
    if (f.dia !== dia) return; // a fila é de outro dia (a edição não foi publicada): só os links no Telegram
    montados.forEach((m, i) => {
      const k = `${dia}/${m.n}`;
      const nota = f.itens.find((x) => x.chave === `${dia}/noticia-${m.n}`);
      const yt = env[`${k}/youtube`];
      // o post guarda o link: se o vídeo ficar público depois (o Henrique muda no Studio), o link entra na hora de postar
      if (nota && yt?.url && !f.postados[nota.chave]) nota.youtube = yt.url;
      // link do YouTube no post da notícia (só se o vídeo estiver público e o post ainda não saiu)
      if (nota && yt?.publico && !f.postados[nota.chave] && !(nota.legenda || '').includes(yt.url)) {
        const p = (nota.legenda || '').split('\n\n');
        const tags = p.length > 1 && /^#/.test(p.at(-1)) ? p.pop() : null;
        nota.legenda = [...p, `▶️ Fizemos um vídeo explicando essa história do começo ao fim. Assista no YouTube, no canal The Summit Brasil: ${yt.url}`, ...(tags ? [tags] : [])].join('\n\n');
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
    if (CFG.youtube === false) l.push(`${m.n}. ${esc(m.titulo)}\n   Reel: ${env[`${dia}/${m.n}/reel`]?.status === 'ok' ? 'na fila do Instagram' : 'não foi (veja abaixo)'}`);
    else l.push(`${m.n}. ${esc(m.titulo)}\n   YouTube: ${yt?.url || '—'}${sh?.url ? `\n   Short: ${sh.url}` : ''}`);
  }
  if (CFG.youtube === false) l.push('\n⏸️ YouTube em pausa (o canal está em análise): os vídeos ficam guardados para subir depois.');
  if (privado) l.push('\n🔒 O YouTube deixou os vídeos privados: o projeto ainda não passou pela auditoria do Google. O link não vai para o Instagram até eles ficarem públicos.');
  if (montados.some((m) => env[`${dia}/${m.n}/reel`])) l.push(`\n📲 Reels na fila do Instagram: ${CFG.horariosReel.slice(0, montados.length).join(', ')}.${CFG.stories ? ' Stories junto com o post de cada notícia.' : ''}`);
  if (erros.length) l.push(`\n⚠️ Problemas:\n${erros.map((e) => '• ' + esc(e.slice(0, 200))).join('\n')}`);
  await fl.aviso(l.join('\n').replace(/—/g, '-'));
}

// ------------------------------------------------------------ principal
const [passo, dia, arg3] = process.argv.slice(2);
if (!/^\d{4}-\d{2}-\d{2}$/.test(dia || '')) {
  console.log('Uso: node bot/video/videos.mjs preparar|conferir-roteiro|conferir|fotos|montar|publicar|fila AAAA-MM-DD [N ou pasta]');
  process.exit(1);
}
const saida = arg3 && !/^\d+$/.test(arg3) ? arg3 : join(RAIZ, 'bot', 'video', 'saida', dia);
if (['montar', 'publicar', 'fila'].includes(passo)) mkdirSync(saida, { recursive: true });
if (passo === 'preparar') await preparar(dia);
else if (passo === 'conferir-roteiro') await conferirDia(dia, arg3, 'roteiro');
else if (passo === 'conferir') await conferirDia(dia, arg3, 'producao');
else if (passo === 'fotos') await conferirFotos(dia, arg3);
else if (passo === 'montar') await montar(dia, saida);
else if (passo === 'publicar') {
  const erros = await publicar(dia, saida);
  if (erros.length) process.exitCode = 2; // o passo "fila" roda mesmo assim e conta no Telegram
} else if (passo === 'fila') await fila(dia, saida);
else if (passo === 'automatico') console.log(CFG.automatico ? 'sim' : 'nao');
else if (passo === 'faltam') {
  // números das notícias do dia (as videosPorDia mais hypadas) que ainda não foram para o YouTube, em JSON
  const lista = existsSync(join(pastaDia(dia), 'lista.json')) ? JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8')) : [];
  const env = await lerEnviados().catch(() => null);
  const vez = daVez(lista, CFG.videosPorDia || 2).map((x) => x.n);
  const chave = CFG.youtube === false ? 'reel' : 'youtube';
  console.log(JSON.stringify(env ? vez.filter((n) => env[`${dia}/${n}/${chave}`]?.status !== 'ok') : vez));
} else if (passo === 'davez') {
  // números das notícias que viram vídeo hoje (as videosPorDia mais hypadas), em JSON
  console.log(JSON.stringify(daVez(JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8')), CFG.videosPorDia || 2).map((x) => x.n)));
} else if (passo === 'feito') {
  // todos os vídeos do dia já foram para o YouTube? (a edição roda 2 vezes de madrugada: a 2ª não refaz os vídeos)
  const lista = existsSync(join(pastaDia(dia), 'lista.json')) ? JSON.parse(readFileSync(join(pastaDia(dia), 'lista.json'), 'utf8')) : [];
  const env = await lerEnviados().catch(() => ({}));
  const vez = daVez(lista, CFG.videosPorDia || 2);
  console.log(vez.length && vez.every((x) => env[`${dia}/${x.n}/youtube`]?.status === 'ok') ? 'sim' : 'nao');
}
else throw new Error(`passo desconhecido: ${passo}`);
