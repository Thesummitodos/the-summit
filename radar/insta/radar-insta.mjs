// RADAR + INSTAGRAM (versão de TESTE): a cada rodada do radar (8h, 13h, 20h), além da lista de notícias,
// deixa pronto o carrossel da rodada e um post por notícia, com legenda, para o Matheus só copiar e postar.
//
// Sem IA. A notícia vem do radar (título, veículos, resumo do feed). A legenda usa o título, uma frase
// do resumo entre aspas com o nome do veículo (citação com fonte) e a lista de quem deu.
// Foto: da Agência Brasil quando a notícia é dela (licença livre); senão, do Wikimedia Commons
// pelo nome de quem aparece no título (ex.: "Bolsonaro", "Trump"); nunca a foto do jornal.
//
// Uso: node testes/robo/radar-insta.mjs [--horas 6]   (gera tudo e uma página de prévia)

import { writeFileSync, mkdirSync, existsSync, readFileSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createHash } from 'node:crypto';

const AQUI = dirname(fileURLToPath(import.meta.url));
const { noticias, baixar } = await import(pathToFileURL(join(AQUI, 'pauta.mjs')).href);
const { buscarFotosExtras, FotosUsadas } = await import(pathToFileURL(join(AQUI, 'fotos-extras.mjs')).href);
const { gerarInstagram } = await import(pathToFileURL(join(AQUI, 'instagram.mjs')).href);
const { traduzirGrupos } = await import(pathToFileURL(join(AQUI, 'traduzir.mjs')).href);

const FUSO = 'America/Sao_Paulo';
const NOME_ED = { politica: 'Brasil', economia: 'Economia e Mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
// instituição citada na manchete -> como o Commons chama (foto da instituição só quando ela é o assunto;
// nada de foto genérica da editoria, que não tem a ver com a notícia)
const INSTITUICOES = [
  [/\b(STF|Supremo)\b/, 'Supreme Federal Court of Brazil'],
  [/\bSTJ\b/, 'Superior Tribunal de Justiça'],
  [/\bTSE\b/, 'Tribunal Superior Eleitoral'],
  [/\bSenado\b/, 'Federal Senate of Brazil plenary'],
  [/\bC[âa]mara(?! (Municipal|de Vereadores|do Rio))/, 'Chamber of Deputies of Brazil plenary'],
  [/\bBanco Central\b|\bCopom\b/, 'Banco Central do Brasil'],
  [/\bIbovespa\b|\bB3\b/, 'Bolsa de Valores de São Paulo'],
  [/\bPal[áa]cio do Planalto\b|\bPlanalto\b/, 'Palácio do Planalto'],
  [/\bPetrobras\b/, 'Petrobras headquarters'],
  [/\bVaticano\b|\bPapa\b|\bLe[ãa]o XIV\b/, 'Pope Leo XIV'],
  [/\bCasa Branca\b/, 'White House'],
  [/\bOTAN\b|\bNato\b/i, 'NATO headquarters'],
  [/\bONU\b/, 'United Nations General Assembly hall'],
  [/\bPrefeitura do Rio\b/, 'Palácio da Cidade Rio de Janeiro'],
];
// agências oficiais com foto de uso livre (com crédito): a foto da própria notícia é a mais certa
const AGENCIAS = [
  [/agenciabrasil\.ebc\.com\.br/, 'Agência Brasil (CC BY 3.0 BR)'],
  [/senado\.leg\.br/, 'Agência Senado'],
  [/camara\.leg\.br/, 'Agência Câmara'],
];
const URGENTE_RE = /\b(morre|morreu|morte de|preso|presa|prisão de|internad|atentado|ataque a|renuncia|renúncia|terremoto|explos|tiroteio|acidente aéreo|urgente)/i;
// fotos baixadas ficam guardadas aqui (no PC, a pasta do montador; no GitHub, uma pasta temporária)
const PASTA_FOTOS = process.env.PASTA_FOTOS || join(AQUI, 'cache-fotos');
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
const dia = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
const frase1 = (s = '') => (s.match(/^.{30,}?[.!?](\s|$)/) || [s.slice(0, 200)])[0].trim();

// nomes próprios do título (para buscar a foto de quem aparece na notícia)
const COMUNS = new Set(['O', 'A', 'Os', 'As', 'Em', 'No', 'Na', 'De', 'Do', 'Da', 'Por', 'Para', 'Com', 'Após', 'Sem', 'Um', 'Uma', 'E', 'Mas', 'Se', 'The', 'Não', 'Caso', 'Veja', 'Entenda', 'Saiba', 'Quem', 'Como', 'Temporal', 'Governo', 'Justiça', 'Polícia',
  // instituição não é nome de pessoa (a foto dela vem pela lista INSTITUICOES, com o nome certo para a busca)
  'Câmara', 'Senado', 'Congresso', 'Supremo', 'Prefeitura', 'Prefeitura do Rio', 'Planalto', 'Ministério', 'Tribunal', 'Assembleia', 'Plenário', 'Comissão', 'Exército', 'Marinha']);
// sobrenome solto no título -> nome completo (a busca de foto acerta a pessoa)
const COMPLETO = { Gilmar: 'Gilmar Mendes', Moraes: 'Alexandre de Moraes', Dino: 'Flávio Dino', Zanin: 'Cristiano Zanin', Mendonça: 'André Mendonça', Fachin: 'Edson Fachin', Barroso: 'Luís Roberto Barroso', Fux: 'Luiz Fux', Motta: 'Hugo Motta', Alcolumbre: 'Davi Alcolumbre', Haddad: 'Fernando Haddad', Lula: 'Luiz Inácio Lula da Silva', Bolsonaro: 'Jair Bolsonaro', Trump: 'Donald Trump', Putin: 'Vladimir Putin', Xi: 'Xi Jinping', Galípolo: 'Gabriel Galípolo', Tarcísio: 'Tarcísio de Freitas' };
const PAISES = /^(Brasil|Rússia|Russia|Ucrânia|Ucrania|Líbia|Libia|Israel|Irã|Ira|Iraque|Síria|Líbano|China|Japão|Índia|Coreia( do (Norte|Sul))?|Taiwan|Estados Unidos|Argentina|Venezuela|Chile|Colômbia|Peru|Bolívia|Paraguai|Uruguai|México|Canadá|Cuba|França|Alemanha|Itália|Espanha|Portugal|Reino Unido|Inglaterra|Polônia|Turquia|Egito|África( do Sul)?|Europa|Ásia|América( Latina)?|Oriente Médio|Brasília|São Paulo|Rio( de Janeiro)?|Nordeste|Amazônia|Pequim|Moscou|Kiev|Washington|Londres|Paris|Roma|Bruxelas|Genebra|Nova York)$/;
// termos de foto de uma manchete: quem aparece nela e a instituição citada (usado também pelo redator da revista)
export const termosFotoDaManchete = (t) => [...nomesDoTitulo(t), ...INSTITUICOES.filter(([re]) => re.test(t)).map(([, x]) => x)].slice(0, 3);
export function nomesDoTitulo(t) {
  const nomes = [];
  for (const m of t.matchAll(/\p{Lu}[\p{L}'-]+(?:\s+(?:de|da|do|dos)?\s*\p{Lu}[\p{L}'-]+)*/gu)) {
    const n = m[0];
    // 1ª palavra do título só vale se for nome conhecido ou nome composto (ex.: "Flávio Bolsonaro")
    if (m.index === 0 && !COMPLETO[n] && !n.includes(' ')) continue;
    if (COMUNS.has(n) || n.length < 3 || /^(EUA|PIB|STF|STJ|TSE|PL|PT|PF|IPCA|RS|RJ|SP)$/.test(n)) continue;
    // país, continente ou cidade sozinho não é o foco ("Rússia" trazia foto de camponesas russas do século 19)
    if (PAISES.test(n)) continue;
    nomes.push(COMPLETO[n] || n);
  }
  return [...new Set(nomes)].slice(0, 2);
}

async function fotoAgencia(link) {
  const ag = AGENCIAS.find(([re]) => re.test(link || ''));
  if (!ag) return null;
  try {
    const html = await baixar(link);
    const url = (html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i) || html.match(/<meta[^>]+content=["']([^"']+)["'][^>]+property=["']og:image["']/i))?.[1];
    if (!url || /logo|default|padrao|placeholder|share/i.test(url)) return null; // sem foto: a página usa o logotipo
    const arq = join(PASTA_FOTOS, 'ab-' + createHash('md5').update(url).digest('hex').slice(0, 12) + '.jpg');
    if (!existsSync(arq)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      const dados = Buffer.from(await r.arrayBuffer());
      if (dados.length < 20000) return null; // ícone ou imagem pequena demais
      writeFileSync(arq, dados);
    }
    return { arq, url, legenda: `Imagem: ${ag[1]}` };
  } catch {
    return null;
  }
}
// mesma notícia com outro título (ex.: "Dólar atinge R$ 6..." e "Dólar chega a R$ 6..."): fica só a 1ª
const chave = (t) => new Set(t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9$]+/).filter((w) => w.length >= 4 || /\d/.test(w)));
export function semRepetidas(grupos) {
  const ok = [];
  for (const g of grupos) {
    const a = chave(g.principal.titulo);
    if (!ok.some((o) => { const b = chave(o.principal.titulo); const c = [...a].filter((w) => b.has(w)).length; return c >= 3 && c / Math.min(a.size, b.size) >= 0.25; })) ok.push(g);
  }
  return ok;
}

// meia-noite de hoje no horário de Brasília (para o "Radar agora": as notícias do dia até o momento)
export function inicioDoDia(t = Date.now()) {
  return Date.parse(`${new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(t)}T00:00:00-03:00`);
}

// gera tudo da rodada. "desde" (ms) ou "horas" definem a janela de notícias.
// Devolve { id, quando, turno, noticias: [...], insta: resultado de gerarInstagram, arqJson }
export async function radarInstagram({ horas = 6, desde = null, max = 10 } = {}) {
  const agora = Date.now();
  const h = +new Date(agora).toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false });
  const turno = h < 12 ? 'manhã' : h < 18 ? 'tarde' : 'noite';
  const { grupos } = await noticias({ desde: desde ?? agora - horas * 3600e3, ate: agora });
  // notícia só de veículo estrangeiro entra traduzida para o português (traduzir.mjs); se não der, fica fora.
  // Também sai a mesma notícia repetida com outro título.
  const ordenados = grupos.sort((a, b) => b.pontos - a.pontos || b.primeiro.t - a.primeiro.t);
  const top = semRepetidas(await traduzirGrupos(semRepetidas(ordenados).slice(0, max + 4))).slice(0, max);

  const materias = top.map((g) => {
    const p = g.principal;
    const outras = g.fontes.filter((f) => f !== p.fonte);
    const urg = URGENTE_RE.test(p.titulo) || g.fontes.length >= 7;
    const resumo = frase1((p.resumo || '').replace(p.titulo, '').trim());
    return {
      titulo: p.titulo,
      secao: NOME_ED[g.editoria] || 'Brasil',
      etiqueta: `${NOME_ED[g.editoria] || 'Brasil'} · ${g.fontes.length} ${g.fontes.length === 1 ? 'veículo' : 'veículos'}`,
      linha_fina: resumo && resumo.length >= 40 ? `${p.fonte}: “${resumo.replace(/[.]$/, '')}”` : '',
      subtitulo: resumo && resumo.length >= 40 ? resumo : '', // texto curto embaixo da frase, na imagem
      fonte_txt: `Fonte: ${p.fonte}${p.traduzida ? ' (traduzido)' : ''}, ${hora(g.primeiro.t)}${outras.length ? ` · também em ${outras.slice(0, 4).join(', ')}${outras.length > 4 ? ` e mais ${outras.length - 4}` : ''}` : ''}`,
      urgente: urg ? 'sim' : 'não',
      // foto: quem aparece na manchete; senão a instituição citada nela. Nada de foto genérica da editoria.
      busca_foto: [...nomesDoTitulo(p.titulo), ...INSTITUICOES.filter(([re]) => re.test(p.titulo)).map(([, t]) => t)].slice(0, 3).join(' | '),
      link: p.link,
      links_agencia: g.itens.filter((i) => AGENCIAS.some(([re]) => re.test(i.link || ''))).map((i) => i.link),
      veiculos: g.fontes,
    };
  });
  // urgentes primeiro, na lista e nos posts (assim o botão "📱 N" é sempre a notícia N da lista)
  materias.sort((a, b) => (b.urgente === 'sim') - (a.urgente === 'sim'));
  // fotos: 1º a da própria notícia numa agência oficial; senão o Commons (foto certa, nunca repetida nem parecida)
  const usadas = new FotosUsadas(PASTA_FOTOS);
  const pular = new Set();
  for (const [i, m] of materias.entries()) {
    for (const link of m.links_agencia) {
      const f = await fotoAgencia(link);
      if (!f || usadas.repetida(f)) continue;
      usadas.usar(f);
      Object.assign(m, { foto_arquivo: f.arq, foto_legenda: f.legenda, foto_url: f.url });
      pular.add(i);
      break;
    }
    delete m.links_agencia;
  }
  const extras = await buscarFotosExtras(materias, PASTA_FOTOS, { usadas, pular, porMateria: 1 });
  for (const [i, m] of materias.entries()) {
    const f = !pular.has(i) && extras[i]?.[0];
    if (f) Object.assign(m, { foto_arquivo: f.arq, foto_legenda: f.legenda, foto_url: f.url || null }); // url: o robô do PC baixa a mesma foto
  }

  const id = `${new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora)}-${turno.replace('ã', 'a')}`;
  const pasta = process.env.PASTA_SAIDA || join(AQUI, 'saida');
  mkdirSync(pasta, { recursive: true });
  const arqJson = join(pasta, `radar-${id}.json`);
  const quando = `${dia(agora)}, ${hora(agora)}`;
  writeFileSync(arqJson, JSON.stringify({ edicao: { radar: { turno, quando, id }, capa_manchete: materias[0]?.titulo || '' }, materias }, null, 1));
  const insta = await gerarInstagram(arqJson);
  // grava de novo com a legenda pronta de cada post: é esse arquivo que vai junto no Telegram e
  // que o robô do PC usa para montar as 8 versões quando alguém toca no botão
  for (const m of materias) m.legenda = insta.posts.find((p) => p.titulo === m.titulo)?.legenda || '';
  writeFileSync(arqJson, JSON.stringify({ edicao: insta.ed, materias: materias.map(({ foto_arquivo, ...resto }) => resto) }, null, 1));
  return { id, turno, quando, noticias: materias, insta, arqJson };
}

// texto da mensagem do radar no Telegram (a mesma lista de sempre, numerada para os botões)
export function mensagemRadar(r) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  let msg = `<b>Radar The Summit · ${r.turno}</b> · ${r.quando}\n`;
  r.noticias.forEach((m, k) => {
    msg += `\n<b>${k + 1}. ${m.urgente === 'sim' ? '🚨 ' : ''}${esc(m.titulo)}</b>\n<i>${esc(m.fonte_txt.replace(/^Fonte: /, ''))}</i>\n<a href="${esc(m.link)}">Abrir</a>\n`;
  });
  msg += `\n📱 Toque no número para receber o post pronto (imagem + legenda). 🎬 = os vídeos daquela notícia. 🎠 O carrossel da rodada junta as principais.`;
  return msg;
}
export function botoesRadar(r) {
  const n = r.noticias.map((_, k) => ({ text: `📱 ${k + 1}`, callback_data: `rp:${k}` }));
  const v = r.noticias.map((_, k) => ({ text: `🎬 ${k + 1}`, callback_data: `lv:${k}` }));
  const linhas = [];
  for (let k = 0; k < n.length; k += 5) linhas.push(n.slice(k, k + 5));
  for (let k = 0; k < v.length; k += 5) linhas.push(v.slice(k, k + 5));
  linhas.push([{ text: '🎠 Carrossel da rodada', callback_data: 'rc' }]);
  return { inline_keyboard: linhas };
}

// ------------------------------------------------------------ envio ao Telegram (rodadas do GitHub)
// tenta até 4 vezes: a conexão às vezes cai no meio do envio de fotos e vídeos (ECONNRESET), e o
// Telegram pede para esperar quando chegam muitas mensagens seguidas (erro 429 com retry_after)
async function tg(metodo, corpo, arquivos = []) {
  // toda mensagem da rodada tem o botão 🏠 Menu (quem atende é o robô ligado no computador)
  if (['sendMessage', 'sendDocument', 'sendVideo', 'sendPhoto'].includes(metodo) && !corpo.reply_markup) corpo = { ...corpo, reply_markup: { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'menu' }]] } };
  const url = `https://api.telegram.org/bot${process.env.TELEGRAM_TOKEN}/${metodo}`;
  for (let tentativa = 1; ; tentativa++) {
    let j;
    try {
      let r;
      if (!arquivos.length) r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(60000) });
      else {
        const fd = new FormData();
        for (const [k, v] of Object.entries(corpo)) fd.append(k, typeof v === 'string' ? v : JSON.stringify(v));
        for (const [campo, arq] of arquivos) fd.append(campo, new Blob([readFileSync(arq)]), basename(arq));
        r = await fetch(url, { method: 'POST', body: fd, signal: AbortSignal.timeout(180000) });
      }
      j = await r.json();
    } catch (e) {
      if (tentativa >= 4) throw e;
      console.log(`Telegram (${metodo}): conexão caiu (${e.cause?.code || e.message}), tentando de novo...`);
      await new Promise((ok) => setTimeout(ok, 3000 * tentativa));
      continue;
    }
    if (j.ok) return j.result;
    if (j.error_code === 429 && tentativa < 4) {
      await new Promise((ok) => setTimeout(ok, ((j.parameters?.retry_after || 5) + 1) * 1000));
      continue;
    }
    throw new Error(`Telegram recusou (${metodo}): ${j.description}`);
  }
}
// manda a rodada: lista, carrossel (álbum + legenda) e o arquivo com os botões dos posts
export async function enviarRodada(r, chat) {
  await tg('sendMessage', { chat_id: chat, text: mensagemRadar(r).replace(/\n📱 Toque.*$/s, ''), parse_mode: 'HTML', link_preview_options: { is_disabled: true } });
  const imgs = r.insta.carrossel.imagens.slice(0, 10);
  const album = await tg('sendMediaGroup', { chat_id: chat, media: imgs.map((_, i) => ({ type: 'photo', media: `attach://f${i}` })) }, imgs.map((a, i) => [`f${i}`, a]));
  // guarda o carrossel da rodada para o botão "🎠 Carrossel do último radar" (o robô copia as mesmas fotos)
  if (process.env.ROBO_GIST_ID && process.env.ROBO_GIST_TOKEN) {
    const radar = { chat, album: album.map((m) => m.message_id), legenda: r.insta.carrossel.legenda, quando: `${r.turno}, ${r.quando}` };
    await fetch(`https://api.github.com/gists/${process.env.ROBO_GIST_ID}`, {
      method: 'PATCH',
      headers: { authorization: `Bearer ${process.env.ROBO_GIST_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', 'content-type': 'application/json' },
      body: JSON.stringify({ files: { 'radar.json': { content: JSON.stringify(radar) } } }),
    }).catch((e) => console.log(`Não guardei o carrossel no Gist: ${e.message}`));
  }
  await tg('sendMessage', { chat_id: chat, text: `🎠 Legenda do carrossel:

${r.insta.carrossel.legenda}` });
  const teclado = botoesRadar(r);
  teclado.inline_keyboard = teclado.inline_keyboard.filter((l) => l[0].callback_data !== 'rc').map((l) => l.map((b) => ({ ...b, callback_data: b.callback_data.replace('rp:', 'rq:').replace('lv:', 'rv:') })));
  teclado.inline_keyboard.push([{ text: '🏠 Menu', callback_data: 'menu' }]);
  await tg('sendDocument', { chat_id: chat, caption: '📱 Post único: toque no número e o robô manda as 8 versões daquela notícia, com a legenda.\n🎬 Vídeos: o robô manda o Plantão e o Entenda daquela notícia, com a descrição.\n(Os botões funcionam quando o robô está ligado no computador.)', reply_markup: teclado }, [['document', r.arqJson]]);
}

// VÍDEOS da rodada (sem IA): o Radar com as 5 principais e o Plantão das urgentes (até 2), cada um com a
// descrição pronta. Se der problema, os posts já foram e só os vídeos ficam de fora.
export async function enviarVideosRodada(r, chat) {
  const { pedidosDaRodada, gerarVideos } = await import(pathToFileURL(join(AQUI, 'video.mjs')).href);
  const pedidos = pedidosDaRodada(r.noticias);
  if (!pedidos.length) return [];
  const feitos = await gerarVideos(pedidos, r.insta.ed, join(dirname(r.arqJson), `videos-${r.id}`));
  for (const p of pedidos) {
    const v = feitos.find((x) => x.nome === p.nome);
    if (!v) continue;
    const rotulo = v.tipo === 'radar' ? '🎬 Vídeo RADAR da rodada' : `🎬 Vídeo PLANTÃO${p.materias[0].urgente === 'sim' ? ' 🚨' : ''}: ${p.materias[0].titulo}`;
    await tg('sendVideo', { chat_id: chat, caption: `${rotulo}\n(Reels, Stories e TikTok; a descrição vem logo abaixo)`.slice(0, 1000), width: '1080', height: '1920', duration: String(Math.round(v.dur)), supports_streaming: 'true' }, [['video', v.mp4]]);
    await tg('sendMessage', { chat_id: chat, text: v.legenda });
  }
  return feitos;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const args = process.argv.slice(2);
  // --agendado: cobre o tempo desde a rodada anterior (8h: a noite toda; 13h: a manhã; 20h: a tarde)
  const hAgora = +new Date().toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false });
  const horas = args.includes('--horas') ? +args[args.indexOf('--horas') + 1] : args.includes('--agendado') ? (hAgora < 11 ? 12 : hAgora < 17 ? 5 : 7) : 6;
  const t0 = Date.now();
  const r = await radarInstagram(args.includes('--hoje') ? { desde: inicioDoDia() } : { horas });
  console.log(`Radar ${r.turno} (${r.quando}) pronto em ${((Date.now() - t0) / 1000).toFixed(0)} s: ${r.insta.pasta}`);
  r.noticias.forEach((m, k) => console.log(`  ${k + 1}. ${m.urgente === 'sim' ? '🚨 ' : ''}${m.titulo.slice(0, 80)} ${m.foto_arquivo ? '' : '(sem foto)'}`));
  if (args.includes('--enviar')) {
    if (!process.env.TELEGRAM_TOKEN || !process.env.TELEGRAM_CHAT_ID) throw new Error('Faltam TELEGRAM_TOKEN e TELEGRAM_CHAT_ID.');
    await enviarRodada(r, process.env.TELEGRAM_CHAT_ID);
    console.log('Rodada enviada ao Telegram.');
    if (!args.includes('--sem-video')) {
      try {
        const t1 = Date.now();
        const v = await enviarVideosRodada(r, process.env.TELEGRAM_CHAT_ID);
        console.log(`Vídeos enviados: ${v.length} (${((Date.now() - t1) / 1000).toFixed(0)} s).`);
      } catch (e) {
        console.log(`Vídeos ficaram de fora: ${e.message}`);
      }
    }
  }
}
