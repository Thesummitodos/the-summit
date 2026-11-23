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
const { buscarFotosExtras } = await import(pathToFileURL(join(AQUI, 'fotos-extras.mjs')).href);
const { gerarInstagram } = await import(pathToFileURL(join(AQUI, 'instagram.mjs')).href);

const FUSO = 'America/Sao_Paulo';
const NOME_ED = { politica: 'Brasil', economia: 'Economia e Mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
const FOTO_ED = { politica: 'Congresso Nacional Brasília', economia: 'Banco Central do Brasil', direito: 'Supremo Tribunal Federal', rio: 'Rio de Janeiro cityscape', mundo: 'United Nations General Assembly hall', religiao: 'Basílica de São Pedro' };
const URGENTE_RE = /\b(morre|morreu|morte de|preso|presa|prisão de|internad|atentado|ataque a|renuncia|renúncia|terremoto|explos|tiroteio|acidente aéreo|urgente)/i;
// fotos baixadas ficam guardadas aqui (no PC, a pasta do montador; no GitHub, uma pasta temporária)
const PASTA_FOTOS = process.env.PASTA_FOTOS || join(AQUI, 'cache-fotos');
const hora = (t) => new Date(t).toLocaleTimeString('pt-BR', { timeZone: FUSO, hour: '2-digit', minute: '2-digit' }).replace(':', 'h');
const dia = (t) => new Date(t).toLocaleDateString('pt-BR', { timeZone: FUSO, day: '2-digit', month: '2-digit' });
const frase1 = (s = '') => (s.match(/^.{30,}?[.!?](\s|$)/) || [s.slice(0, 200)])[0].trim();

// nomes próprios do título (para buscar a foto de quem aparece na notícia)
const COMUNS = new Set(['O', 'A', 'Os', 'As', 'Em', 'No', 'Na', 'De', 'Do', 'Da', 'Por', 'Para', 'Com', 'Após', 'Sem', 'Um', 'Uma', 'E', 'Mas', 'Se', 'The', 'Não', 'Caso', 'Veja', 'Entenda', 'Saiba', 'Quem', 'Como', 'Temporal', 'Governo', 'Justiça', 'Polícia']);
// sobrenome solto no título -> nome completo (a busca de foto acerta a pessoa)
const COMPLETO = { Gilmar: 'Gilmar Mendes', Moraes: 'Alexandre de Moraes', Dino: 'Flávio Dino', Zanin: 'Cristiano Zanin', Mendonça: 'André Mendonça', Fachin: 'Edson Fachin', Barroso: 'Luís Roberto Barroso', Fux: 'Luiz Fux', Motta: 'Hugo Motta', Alcolumbre: 'Davi Alcolumbre', Haddad: 'Fernando Haddad', Lula: 'Luiz Inácio Lula da Silva', Bolsonaro: 'Jair Bolsonaro', Trump: 'Donald Trump', Putin: 'Vladimir Putin', Xi: 'Xi Jinping', Galípolo: 'Gabriel Galípolo', Tarcísio: 'Tarcísio de Freitas' };
function nomesDoTitulo(t) {
  const nomes = [];
  for (const m of t.matchAll(/\p{Lu}[\p{L}'-]+(?:\s+(?:de|da|do|dos)?\s*\p{Lu}[\p{L}'-]+)*/gu)) {
    const n = m[0];
    // 1ª palavra do título só vale se for nome conhecido ou nome composto (ex.: "Flávio Bolsonaro")
    if (m.index === 0 && !COMPLETO[n] && !n.includes(' ')) continue;
    if (COMUNS.has(n) || n.length < 3 || /^(EUA|PIB|STF|STJ|TSE|PL|PT|PF|IPCA|RS|RJ|SP)$/.test(n)) continue;
    nomes.push(COMPLETO[n] || n);
  }
  return [...new Set(nomes)].slice(0, 2);
}

async function fotoAgenciaBrasil(link) {
  if (!/agenciabrasil\.ebc\.com\.br/.test(link)) return null;
  try {
    const html = await baixar(link);
    const url = html.match(/<meta[^>]+property=["']og:image["'][^>]+content=["']([^"']+)/i)?.[1];
    if (!url) return null;
    const arq = join(PASTA_FOTOS, 'ab-' + createHash('md5').update(url).digest('hex').slice(0, 12) + '.jpg');
    if (!existsSync(arq)) {
      const r = await fetch(url, { signal: AbortSignal.timeout(20000) });
      if (!r.ok) return null;
      writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
    }
    return { arq, url, legenda: 'Imagem: Agência Brasil (CC BY 3.0 BR)' };
  } catch {
    return null;
  }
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
  // post em português: usa a versão de um veículo brasileiro da mesma notícia; só estrangeiro = fica fora
  // estrangeiro = sem nenhuma marca do português (acento, cedilha, "de", "que", "o", "a"...)
  const ingles = (s = '') => !/[ãõçáéíóúâêôà]|\b(de|do|da|dos|das|que|os|em|na|nos|nas|para|com|por|um|uma|ao|diz|após|sobre)\b/i.test(s); // sem "a", "o", "e", "as", "no": existem no inglês
  for (const g of grupos) {
    const pt = g.itens.find((i) => !ingles(i.titulo) && i.tipo === 'primaria') || g.itens.find((i) => !ingles(i.titulo) && i.resumo) || g.itens.find((i) => !ingles(i.titulo));
    if (pt) g.principal = pt;
    else g.soEstrangeiro = true;
  }
  const top = grupos.filter((g) => !g.soEstrangeiro).sort((a, b) => b.pontos - a.pontos || b.primeiro.t - a.primeiro.t).slice(0, max);

  // fotos: Agência Brasil quando der; senão Commons pelo nome de quem está no título; nunca repetida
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
      fonte_txt: `Fonte: ${p.fonte}, ${hora(g.primeiro.t)}${outras.length ? ` · também em ${outras.slice(0, 4).join(', ')}${outras.length > 4 ? ` e mais ${outras.length - 4}` : ''}` : ''}`,
      urgente: urg ? 'sim' : 'não',
      busca_foto: [...nomesDoTitulo(p.titulo), FOTO_ED[g.editoria] || FOTO_ED.politica].join(' | '),
      link: p.link,
      veiculos: g.fontes,
    };
  });
  // urgentes primeiro, na lista e nos posts (assim o botão "📱 N" é sempre a notícia N da lista)
  materias.sort((a, b) => (b.urgente === 'sim') - (a.urgente === 'sim'));
  const extras = await buscarFotosExtras(materias, PASTA_FOTOS);
  const usadas = new Set();
  for (const [i, m] of materias.entries()) {
    const ab = await fotoAgenciaBrasil(m.link);
    const f = ab || (extras[i] || []).find((x) => !usadas.has(x.arq));
    if (f) {
      usadas.add(f.arq);
      m.foto_arquivo = f.arq;
      m.foto_legenda = f.legenda;
      m.foto_url = f.url || null; // para o robô do PC baixar a mesma foto depois
    }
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
  await tg('sendMediaGroup', { chat_id: chat, media: imgs.map((_, i) => ({ type: 'photo', media: `attach://f${i}` })) }, imgs.map((a, i) => [`f${i}`, a]));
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
