// ROBÔ DA EDIÇÃO (não sobe nada no site ainda)
//
// NA NUVEM (24h, sem depender do PC): o Telegram chama a Cloudflare (functions/api/telegram.js), que responde
// na hora os toques simples (Menu, ✅/❌, colar coluna, PDF de novo) e repassa o trabalho pesado ao GitHub
// (workflow robo.yml), que roda este arquivo com --nuvem para UMA mensagem ou toque. O que o robô precisa
// lembrar fica num Gist privado da conta da marca (estado.json, numero.json, radar.json).
//
// Fluxo, tudo pelo Telegram:
//  1. Seleção do dia: as notícias mais importantes por editoria, com botões ✅ Entra / ❌ Fora.
//  2. O Matheus adiciona notícias (link) e cola as colunas que recebeu dos colunistas.
//  3. "Gerar pedido": o robô manda um arquivo com tudo para o Matheus encaminhar ao Claude dele
//     (projeto "The Summit · Redação", com a RECEITA-REDACAO.md).
//  4. O Matheus manda de volta o arquivo que o Claude escreveu; o robô junta as colunas,
//     monta a revista (testes/montador) e manda o PDF com os botões Publicar / Coluna / Corrigir.
//
// Uso:  node testes/robo/robo.mjs          (liga o robô; precisa de testes/robo/.env)
//       node testes/robo/robo.mjs --seco   (sem Telegram: gera seleção + pedido e monta uma edição de exemplo)
//
// testes/robo/.env (o Henrique cria; nunca colar o token no chat):
//   TELEGRAM_TOKEN=123456:ABC...
//   TELEGRAM_CHAT_ID=-1004327842907        (opcional; pode ter vários separados por vírgula)

import { readFileSync, writeFileSync, mkdirSync, existsSync, rmSync, readdirSync } from 'node:fs';
import { join, dirname, basename } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';

const AQUI = dirname(fileURLToPath(import.meta.url));
const MONTADOR = join(AQUI, '..', 'montador');
const INSTA = join(AQUI, '..', '..', 'radar', 'insta'); // posts, vídeos, fotos e tradução (os mesmos do radar)
const NUVEM = process.argv.includes('--nuvem');
const { noticias, mercado, agendaSenado, agendaCamara, limpar, baixar, editoriaDoItem, quatroDoRio, temaDoRio } = await import(
  pathToFileURL(join(AQUI, '..', 'pauta-do-dia', 'pauta.mjs')).href
);
// no PC, as fotos baixadas ficam no cache do montador e as rodadas em testes/robo/saida/radar
process.env.PASTA_FOTOS ||= join(MONTADOR, 'fotos-extras');
process.env.PASTA_SAIDA ||= join(AQUI, 'saida', 'radar');
const { gerarInstagram, gerarVariantes } = await import(pathToFileURL(join(AQUI, 'instagram.mjs')).href);
const { radarInstagram, mensagemRadar, botoesRadar, inicioDoDia } = await import(pathToFileURL(join(AQUI, 'radar-insta.mjs')).href);
// as rodadas das 8h, 13h e 20h rodam no GitHub (mesmo com o PC desligado). Só com --agenda o PC também faz
const HORAS_RADAR = process.argv.includes('--agenda') ? [8, 13, 20] : [];
const SECO = process.argv.includes('--seco');
const FUSO = 'America/Sao_Paulo';
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const NOME_ED = { politica: 'Brasil', economia: 'Economia e Mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
// EDIÇÃO INVERTIDA (23/12): acabou a cota por editoria. A edição é quase toda de pauta própria, com 1 ou 2
// manchetes grandes para o leitor não ficar por fora. A coluna do Matheus e a do Henrique não passam por aqui.
// Estes números são de CANDIDATAS que vão ao Telegram e ao pedido: a edição publicada tem 4 ou 5 matérias, e quem
// escolhe é o Claude (ver .claude/skills/edicao/SKILL.md). A proporção das candidatas é que inclina a escolha.
const GRANDES_DO_DIA = 3; // as mais comentadas do dia, de qualquer veículo
const PROPRIAS_POR_EDICAO = 8; // o corpo da edição: pauta que os grandes não deram
const NOTA_PROPRIA_MIN = 6; // nota mínima de pauta própria para entrar (ver notaServico)
// RADAR DO RIO (pedido do Henrique, 23/12): notícia de bairro com nome ("assaltaram a loja em Madureira", "operação
// no Leme", "rua fechada na Linha Amarela", "tumulto em tal lugar") viraliza mais, porque é daqui e porque o leitor
// reconhece o lugar. Entram como candidatas junto com a pauta própria (ver notaRio em radar/insta/pauta.mjs).
const RIO_POR_EDICAO = 4;
const NOTA_RIO_MIN = 8;
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

// ------------------------------------------------------------ configuração e estado

const env = {};
if (existsSync(join(AQUI, '.env')))
  for (const l of readFileSync(join(AQUI, '.env'), 'utf8').split(/\r?\n/)) {
    const m = l.match(/^\s*([A-Z_]+)\s*=\s*(.*?)\s*$/);
    if (m) env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
const TOKEN = env.TELEGRAM_TOKEN || process.env.TELEGRAM_TOKEN;
const CHATS = (env.TELEGRAM_CHAT_ID || process.env.TELEGRAM_CHAT_ID || '-1004327842907').split(',').map((s) => s.trim());

const SAIDA = join(AQUI, 'saida');
mkdirSync(SAIDA, { recursive: true });
const ARQ_ESTADO = join(SAIDA, 'estado.json');
const novoEstado = () => ({ noticias: [], colunas: [], obs: [], aguardando: null, mensagens: {}, edicaoBruta: null });
let estado = existsSync(ARQ_ESTADO) ? JSON.parse(readFileSync(ARQ_ESTADO, 'utf8')) : novoEstado();
const salvar = () => writeFileSync(ARQ_ESTADO, JSON.stringify(estado, null, 1));

// ---------- estado na nuvem (Gist privado). A Cloudflare também mexe nele (✅/❌, colunas), então ao gravar
// só vão as partes que ESTA rodada mudou; o resto fica como está lá (não apaga o que foi tocado no meio tempo).
const GIST = process.env.ROBO_GIST_ID;
async function gist(corpo) {
  for (let tentativa = 1; ; tentativa++) {
    try {
      const r = await fetch(`https://api.github.com/gists/${GIST}`, {
        method: corpo ? 'PATCH' : 'GET',
        headers: { authorization: `Bearer ${process.env.ROBO_GIST_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', ...(corpo ? { 'content-type': 'application/json' } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: AbortSignal.timeout(30000),
      });
      if (r.status >= 500 && tentativa < 4) throw new Error(`Gist respondeu ${r.status}`);
      if (!r.ok) throw Object.assign(new Error(`Gist respondeu ${r.status}`), { final: true });
      return r.json();
    } catch (e) {
      if (e.final || tentativa >= 4) throw e;
      await new Promise((ok) => setTimeout(ok, 2000 * tentativa)); // conexão caiu: tenta de novo
    }
  }
}
const conteudo = async (f) => (!f ? null : f.truncated ? (await fetch(f.raw_url)).text() : f.content);
let base = null; // o estado como estava quando esta rodada começou
let numeroMudou = false; // esta rodada publicou uma edição (só então o número da edição é gravado)
async function carregarNuvem() {
  if (!NUVEM || !GIST) return;
  const g = await gist();
  const e = await conteudo(g.files['estado.json']);
  estado = { ...novoEstado(), ...(e ? JSON.parse(e) : {}) };
  base = JSON.parse(JSON.stringify(estado));
  const n = await conteudo(g.files['numero.json']);
  if (n) writeFileSync(join(SAIDA, 'numero.json'), n);
  // fotos usadas nas edições dos últimos dias (o montador não repete foto de 30 dias): Gist + cópia local
  const fu = await conteudo(g.files['fotos-usadas.json']);
  if (fu) mkdirSync(dirname(ARQ_HIST_FOTOS), { recursive: true });
  if (fu) writeFileSync(ARQ_HIST_FOTOS, JSON.stringify(juntarHistFotos(lerJson(ARQ_HIST_FOTOS), JSON.parse(fu))));
  salvar();
}
const ARQ_HIST_FOTOS = join(MONTADOR, 'fotos-extras', 'historico-fotos.json');
const lerJson = (arq) => { try { return existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : []; } catch { return []; } };
// junta dois históricos sem repetir; a montagem mais nova de uma edição vale (rodadas em paralelo: soma as duas)
function juntarHistFotos(a = [], b = []) {
  const corte = new Date(Date.now() - 45 * 864e5).toISOString().slice(0, 10);
  const vistos = new Set();
  return [...a, ...b].filter((h) => {
    const k = `${h.data}|${h.hash || h.url}`;
    if (!h.data || h.data < corte || vistos.has(k)) return false;
    vistos.add(k);
    return true;
  });
}
async function salvarNuvem() {
  if (!NUVEM || !GIST || !base) return;
  const g = await gist();
  const remoto = JSON.parse((await conteudo(g.files['estado.json'])) || '{}');
  for (const k of new Set([...Object.keys(estado), ...Object.keys(base)]))
    if (JSON.stringify(estado[k]) !== JSON.stringify(base[k])) {
      if (k in estado) remoto[k] = estado[k];
      else delete remoto[k];
    }
  const files = { 'estado.json': { content: JSON.stringify(remoto) } };
  // o número só é gravado quando esta rodada publicou (antes gravava sempre o que tinha lido no começo, e uma
  // leitura atrasada do Gist desfazia a correção do número)
  if (numeroMudou && existsSync(join(SAIDA, 'numero.json'))) files['numero.json'] = { content: readFileSync(join(SAIDA, 'numero.json'), 'utf8') };
  if (existsSync(ARQ_HIST_FOTOS)) {
    const remotoFotos = JSON.parse((await conteudo(g.files['fotos-usadas.json'])) || '[]');
    const local = lerJson(ARQ_HIST_FOTOS);
    // edição remontada nesta rodada: as fotos dela no Gist são trocadas pelas novas
    const datasLocais = new Set(local.map((h) => h.data));
    const junto = juntarHistFotos(local, remotoFotos.filter((h) => !datasLocais.has(h.data) || local.some((l) => l.data === h.data && l.hash === h.hash)));
    if (JSON.stringify(junto) !== JSON.stringify(remotoFotos)) files['fotos-usadas.json'] = { content: JSON.stringify(junto) };
  }
  await gist({ files });
  estado = remoto;
  base = JSON.parse(JSON.stringify(remoto));
}

// número e data da próxima edição: feita à noite, sai na manhã seguinte e leva a data de amanhã; feita de
// madrugada ou de manhã (antes do meio-dia), é a edição de HOJE e cobre as notícias de ontem (Nº 13, 27/11)
// EDICAO_DATA=AAAA-MM-DD (edição automática, diario.yml) fixa a data da edição: cobre as notícias da véspera.
function proximaEdicao() {
  const arq = join(SAIDA, 'numero.json');
  const n = existsSync(arq) ? JSON.parse(readFileSync(arq, 'utf8')) : { ultimo: 7, data: '17/11/2026' };
  const forcada = /^\d{4}-\d{2}-\d{2}$/.test(process.env.EDICAO_DATA || '') ? process.env.EDICAO_DATA : null;
  const agora = forcada ? new Date(Date.parse(`${forcada}T05:00:00-03:00`)) : new Date();
  const horaBr = +agora.toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false }) % 24;
  const madrugada = horaBr < 12;
  const calendario = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora);
  // "hoje" = o dia coberto pela edição (o das notícias)
  const hojeYmd = madrugada ? new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date(Date.parse(`${calendario}T12:00:00-03:00`) - 24 * 3600e3)) : calendario;
  const am = new Date(Date.parse(`${hojeYmd}T12:00:00-03:00`) + 24 * 3600e3);
  const data = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO }).format(am);
  const hoje = new Date(Date.parse(`${hojeYmd}T12:00:00-03:00`));
  const dia = new Intl.DateTimeFormat('pt-BR', { timeZone: FUSO, weekday: 'long' }).format(hoje);
  return {
    numero: n.data === data ? n.ultimo : n.ultimo + 1,
    data,
    dia_coberto: `${dia}, ${hoje.getUTCDate()} de ${MESES[hoje.getUTCMonth()]}`,
    hojeYmd,
    registrar() {
      writeFileSync(arq, JSON.stringify({ ultimo: this.numero, data }));
    },
  };
}

// ------------------------------------------------------------ Telegram

// TODA resposta do robô tem o botão 🏠 Menu (pedido do Henrique, 23/11): se a mensagem não tem botões, ganha
// só o Menu; se tem, ganha uma linha a mais com o Menu (menos o próprio menu principal).
const COM_BOTAO = new Set(['sendMessage', 'editMessageText', 'sendDocument', 'sendPhoto', 'sendVideo']);
function comMenu(teclado) {
  if (!teclado) return { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'menu' }]] };
  const linhas = teclado.inline_keyboard || [];
  if (teclado === MENU || linhas.flat().some((b) => b.callback_data === 'menu' || b.callback_data === 'radar')) return teclado;
  return { ...teclado, inline_keyboard: [...linhas, [{ text: '🏠 Menu', callback_data: 'menu' }]] };
}
// chamada ao Telegram com até 5 tentativas: a conexão às vezes cai no meio (ECONNRESET, "fetch failed") e o
// Telegram pede para esperar quando chegam muitas mensagens seguidas (erro 429). corpo: objeto (vira JSON) ou
// função que monta o FormData (arquivos), refeito a cada tentativa.
async function telegram(metodo, corpo) {
  for (let tentativa = 1; ; tentativa++) {
    let j;
    try {
      const opcoes = typeof corpo === 'function' ? { method: 'POST', body: corpo() } : { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(corpo) };
      const r = await fetch(`https://api.telegram.org/bot${TOKEN}/${metodo}`, { ...opcoes, signal: AbortSignal.timeout(typeof corpo === 'function' ? 180000 : 60000) });
      j = await r.json();
    } catch (e) {
      if (tentativa >= 5) throw new Error(`a conexão com o Telegram caiu ${tentativa} vezes (${e.cause?.code || e.message})`);
      console.log(`Telegram (${metodo}): conexão caiu (${e.cause?.code || e.message}), tentando de novo...`);
      await new Promise((ok) => setTimeout(ok, 2000 * tentativa));
      continue;
    }
    if (j.ok) return j.result;
    if (j.error_code === 429 && tentativa < 5) {
      await new Promise((ok) => setTimeout(ok, ((j.parameters?.retry_after || 3) + 1) * 1000));
      continue;
    }
    throw new Error(`${metodo}: ${j.description}`);
  }
}
// edição automática (diario.yml): no Telegram só chegam os avisos finais ("postado ✅" ou o erro)
let QUIETO = false;
const MUDO = new Set(['sendMessage', 'editMessageText', 'sendDocument', 'sendPhoto', 'sendVideo', 'sendMediaGroup']);
async function tg(metodo, params = {}) {
  if (COM_BOTAO.has(metodo)) params = { ...params, reply_markup: comMenu(params.reply_markup) };
  if (QUIETO && MUDO.has(metodo)) return console.log(`[quieto:${metodo}]`, (params.text || params.caption || '').slice(0, 200)), { message_id: 0 };
  if (SECO) return console.log(`[telegram:${metodo}]`, (params.text || params.caption || '').slice(0, 300)), { message_id: 0 };
  return telegram(metodo, params);
}
async function enviarArquivo(chat, arquivo, legenda, teclado) {
  if (QUIETO) return console.log(`[quieto:sendDocument] ${arquivo}`), null;
  if (SECO) return console.log(`[telegram:sendDocument] ${arquivo}\n${legenda}`);
  const dados = readFileSync(arquivo);
  // devolve o file_id: o mesmo arquivo pode ser mandado de novo sem ter o PDF guardado
  return telegram('sendDocument', () => {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('caption', legenda.slice(0, 1024));
    fd.append('parse_mode', 'HTML');
    fd.append('reply_markup', JSON.stringify(comMenu(teclado)));
    fd.append('document', new Blob([dados]), basename(arquivo));
    return fd;
  });
}
// carrossel: álbum de até 10 fotos numa mensagem só (o Matheus salva todas de uma vez)
async function enviarAlbum(chat, imagens) {
  if (QUIETO) return console.log(`[quieto:sendMediaGroup] ${imagens.length} fotos`), null;
  if (SECO) return console.log(`[telegram:sendMediaGroup] ${imagens.length} fotos`);
  const fotos = imagens.slice(0, 10).map((img) => [readFileSync(img), basename(img)]);
  return telegram('sendMediaGroup', () => {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('media', JSON.stringify(fotos.map((_, i) => ({ type: 'photo', media: `attach://f${i}` }))));
    fotos.forEach(([d, nome], i) => fd.append(`f${i}`, new Blob([d]), nome));
    return fd;
  });
}
async function enviarFoto(chat, img, legenda) {
  if (SECO) return console.log(`[telegram:sendPhoto] ${basename(img)} · ${legenda}`);
  const dados = readFileSync(img);
  return telegram('sendPhoto', () => {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('caption', legenda.slice(0, 1024));
    fd.append('reply_markup', JSON.stringify(comMenu()));
    fd.append('photo', new Blob([dados]), basename(img));
    return fd;
  });
}
const enviar = (chat, texto, teclado) =>
  tg('sendMessage', { chat_id: chat, text: texto, parse_mode: 'HTML', disable_web_page_preview: true, ...(teclado ? { reply_markup: teclado } : {}) });
const botoes = (...linhas) => ({ inline_keyboard: linhas.map((l) => l.map(([text, callback_data]) => ({ text, callback_data }))) });
// depois da seleção (pedido do Henrique, 09/12): só fazer a revista, cancelar ou voltar ao menu. O robô escreve
// e monta a revista sozinho, no molde Jornal claro. Coluna continua entrando pelo ✍️ Adicionar coluna do menu.
const CONTROLE = botoes([['✍️ Claude escreve a edição', 'pedc']], [['🤖 Fazer a revista sozinho', 'auto']], [['📨 Gerar pedido para o Claude', 'ped']], [['⛔ Cancelar', 'cancelar']]);
// menu principal: aparece com /menu, /start ou escrevendo "menu", "robô", "oi"... e no fim de cada entrega
const MENU = botoes(
  [['📡 Radar agora (com posts)', 'radar']],
  [['📰 Seleção do dia (edição)', 'sel'], ['✍️ Adicionar coluna', 'addc']],
  [['📕 Última revista (PDF)', 'pdf'], ['📱 Posts da última revista', 'insta']],
  [['🎠 Carrossel do último radar', 'rc']],
);
const VOLTAR = botoes([['🏠 Menu', 'menu']]);
// nas mensagens de "estou fazendo": o toque vai para a Cloudflare, que cancela a rodada no GitHub
const CANCELAR = botoes([['⛔ Cancelar e voltar ao menu', 'cancelar']]);
const menu = (chat) => enviar(chat, '🏠 <b>Menu</b> · o que você quer fazer agora?', MENU);
const DEPOIS_PDF = botoes([['🌐 Publicar no site', 'pub']], [['📱 Posts do Instagram', 'insta']], [['✂️ Tirar matérias', 'tir'], ['✍️ Adicionar coluna', 'addc']], [['✏️ Editar coluna inserida', 'edc']], [['✏️ Corrigir', 'cor'], ['🏠 Menu', 'menu']]);

// ------------------------------------------------------------ 1. seleção do dia

async function selecao(chat) {
  const ed = proximaEdicao();
  // edição nova começa SEM colunas: só ficam as coladas nas últimas 12 horas (ex.: coluna colada antes de tocar
  // em Seleção do dia). Coluna de edição anterior nunca volta. A última revista (PDF e posts) continua.
  const RECENTE = Date.now() - 12 * 3600e3;
  const colunas = (estado.colunas || []).filter((c) => c.quando && c.quando >= RECENTE);
  const { ultimoPdfId, ultimoPdfNome, edicaoResumo, edicaoInsta, ultimoPost, iaMes } = estado;
  estado = { ...novoEstado(), colunas, ultimoPdfId, ultimoPdfNome, edicaoResumo, edicaoInsta, ultimoPost, iaMes };
  await enviar(chat, `🔎 Procurando as notícias mais importantes de hoje...`, CANCELAR);
  const desde = Date.parse(`${ed.hojeYmd}T00:00:00-03:00`);
  const { grupos: todosGrupos } = await noticias({ desde, ate: Date.now() });
  // a mesma notícia com outro título (ex.: duas sobre Trump e Huang) aparece uma vez só
  const { semRepetidas } = await import(pathToFileURL(join(INSTA, 'radar-insta.mjs')).href);
  const grupos = semRepetidas([...todosGrupos].sort((a, b) => b.pontos - a.pontos));
  let id = 0;
  const { traduzirGrupos } = await import(pathToFileURL(join(INSTA, 'traduzir.mjs')).href);
  const poe = (g, extra) =>
    estado.noticias.push({
      id: ++id,
      editoria: g.editoria,
      titulo: g.principal.titulo,
      resumo: g.principal.resumo,
      fontes: g.fontes,
      links: g.links.map((i) => ({ fonte: i.fonte, link: i.link })),
      polemica: g.polemica || [],
      entra: true,
      ...extra,
    });

  // EDIÇÃO INVERTIDA (pedido do Henrique, 23/12). Antes: cota fixa por editoria, e a conta premiava a notícia que
  // MAIS veículos tinham dado — ou seja, a edição era um resumo do que a Folha e o G1 já publicaram. Medido no
  // Instagram: 70 posts assim somaram 5 mil de alcance no mês, enquanto UM post de pauta própria (racismo no trote
  // da UERJ) fez 97 mil. Agora a edição é quase toda de pauta própria, e só 1 ou 2 manchetes grandes entram para o
  // leitor não ficar por fora do dia. Não há mais cota por editoria: entra o que for melhor.
  const ja = new Set();
  const inedito = (g) => !ja.has(g.principal.titulo) && (ja.add(g.principal.titulo), true);

  // 1. as grandes do dia: as mais comentadas, de qualquer veículo (aqui a conta antiga é a certa)
  const grandes = (await traduzirGrupos(grupos.slice(0, GRANDES_DO_DIA + 3))).filter(inedito).slice(0, GRANDES_DO_DIA);
  for (const g of grandes) poe(g, { grande: true });

  // 2. o corpo da edição: pauta própria, a que os grandes não deram (ver notaServico em radar/insta/pauta.mjs)
  const porPropria = (a, b) =>
    b.notaServico - a.notaServico ||
    // empate: ganha quem veio de fonte de nicho (STJ, TST, Procon...) e, depois, quem menos veículos deram
    (b.itens.some((i) => i.tipo === 'servico') ? 1 : 0) - (a.itens.some((i) => i.tipo === 'servico') ? 1 : 0) ||
    a.fontes.length - b.fontes.length;
  const proprias = (
    await traduzirGrupos(grupos.filter((g) => (g.notaServico || 0) >= NOTA_PROPRIA_MIN && !ja.has(g.principal.titulo)).sort(porPropria).slice(0, PROPRIAS_POR_EDICAO + 4))
  )
    .filter(inedito)
    .slice(0, PROPRIAS_POR_EDICAO);
  for (const g of proprias) poe(g, { propria: true, servico: g.servico || [] });

  // 3. o Rio de Janeiro: o que aconteceu aqui, com lugar e fato (ver notaRio)
  // uma de cada assunto (pedido do Henrique, 23/12): não adianta mandar quatro tiroteios. Crime, saneamento,
  // transporte, dinheiro público, consumidor, saúde: a melhor de cada tema (ver quatroDoRio em pauta.mjs).
  const doRio = await traduzirGrupos(
    quatroDoRio(grupos.filter((g) => !ja.has(g.principal.titulo)), RIO_POR_EDICAO, NOTA_RIO_MIN),
  );
  for (const g of doRio.filter(inedito)) poe(g, { local: true, lugares: g.rio || [], tema: temaDoRio(g) });

  // 4. se faltou pauta própria no dia (fonte de nicho publica pouco), completa com a que mais indigna, que era a
  // regra de 18/12. Nunca devolve a cota por editoria: a edição pode sair menor num dia fraco, e tudo bem.
  const faltam = PROPRIAS_POR_EDICAO - proprias.length;
  if (faltam > 0) {
    const extras = (
      await traduzirGrupos(
        grupos
          .filter((g) => (g.notaPolemica || 0) >= 6 && !ja.has(g.principal.titulo))
          .sort((a, b) => b.notaPolemica - a.notaPolemica || b.pontos - a.pontos)
          .slice(0, faltam + 3),
      )
    )
      .filter(inedito)
      .slice(0, faltam);
    for (const g of extras) poe(g, { extra: true });
  }

  // grava antes de mandar a lista: os toques ✅/❌ (feitos na Cloudflare) já acham as notícias guardadas
  await salvarNuvem();
  await enviar(
    chat,
    `📰 <b>Seleção do dia · Edição Nº ${ed.numero} (${ed.data})</b>\n\n` +
      `Toque no número para tirar (❌) ou devolver (✅) uma notícia.\n` +
      `Depois toque em <b>🤖 Fazer a revista sozinho</b> (eu escrevo e monto tudo) ou em <b>📨 Gerar pedido</b> (para o Claude escrever).`,
  );
  // desde 23/12 a lista vem por TIPO, não por editoria: a cota por editoria acabou
  for (const bloco of BLOCOS) {
    if (!estado.noticias.some((n) => tipoDaNoticia(n) === bloco.id)) continue;
    const m = await enviar(chat, textoBloco(bloco.id), tecladoBloco(bloco.id));
    estado.mensagens[bloco.id] = m.message_id;
  }
  await enviar(chat, resumoControle(), CONTROLE);
  salvar();
}
// a lista do Telegram vem por tipo desde 23/12 (a cota por editoria acabou); a editoria vira etiqueta de cada notícia
const BLOCOS = [
  { id: 'grande', nome: '📰 AS GRANDES DO DIA', nota: 'as mais comentadas, para o leitor não ficar por fora' },
  { id: 'propria', nome: '🎯 PAUTA PRÓPRIA', nota: 'o que os grandes não deram: é a que mais engaja' },
  { id: 'local', nome: '📍 RIO DE JANEIRO', nota: 'o que aconteceu aqui, com lugar e fato: é o que o leitor daqui manda no grupo' },
  { id: 'extra', nome: '🔥 O QUE MAIS INDIGNA', nota: 'entrou porque faltou pauta própria hoje' },
];
const tipoDaNoticia = (n) => (n.grande ? 'grande' : n.propria ? 'propria' : n.local ? 'local' : 'extra');
function textoBloco(id) {
  const bloco = BLOCOS.find((b) => b.id === id) || BLOCOS[2];
  const lista = estado.noticias.filter((n) => tipoDaNoticia(n) === bloco.id);
  return (
    `<b>${bloco.nome}</b>\n<i>${bloco.nota}</i>\n\n` +
    lista
      .map((n) => `${n.entra ? '✅' : '❌'} <b>${n.id}.</b> ${n.entra ? '' : '<s>'}${esc(n.titulo)}${n.entra ? '' : '</s>'}\n<i>${NOME_ED[n.editoria] || ''} · ${n.fontes.length} ${n.fontes.length === 1 ? 'veículo' : 'veículos'}: ${esc(n.fontes.slice(0, 4).join(', '))}</i>${n.polemica?.length ? `\n🔥 <i>${esc(n.polemica.join(', '))}</i>` : ''}${n.propria ? `\n🎯 <i>serviço: ${esc((n.servico || []).slice(0, 4).join(', '))}</i>` : ''}${n.local ? `\n📍 <i>${esc(n.tema || 'rio')}: ${esc((n.lugares || []).slice(0, 5).join(', '))}</i>` : ''}`)
      .join('\n\n')
  );
}
// envia o bloco, ou atualiza o que já está no Telegram
async function mostrarBloco(chat, id) {
  const texto = textoBloco(id);
  const teclado = tecladoBloco(id);
  if (estado.mensagens[id]) {
    const r = await tg('editMessageText', { chat_id: chat, message_id: estado.mensagens[id], text: texto, parse_mode: 'HTML', reply_markup: teclado }).catch(() => null);
    if (r) return;
  }
  const m = await enviar(chat, texto, teclado);
  estado.mensagens[id] = m.message_id;
  salvar();
}
function tecladoBloco(id) {
  const lista = estado.noticias.filter((n) => tipoDaNoticia(n) === id);
  return { inline_keyboard: [lista.map((n) => ({ text: `${n.entra ? '✅' : '❌'} ${n.id}`, callback_data: `t:${n.id}` }))] };
}
function resumoControle() {
  const entram = estado.noticias.filter((n) => n.entra).length;
  const cols = estado.colunas.map((c) => `• ${esc(c.autor)}: “${esc(c.titulo)}”`).join('\n');
  return (
    `<b>Resumo</b>\n${entram} notícias entram.\n` +
    `Colunas: ${estado.colunas.length ? `\n${cols}` : 'nenhuma ainda.'}\n` +
    (estado.obs.length ? `Observações: ${estado.obs.length}\n` : '') +
    `\nQuando estiver tudo certo, toque em <b>🤖 Fazer a revista sozinho</b> (ou em <b>📨 Gerar pedido</b>, para o Claude escrever).`
  );
}

// ------------------------------------------------------------ 2. pedido para o Claude

// texto da reportagem: os parágrafos da página (sem IA). Site com paywall entrega só o começo.
async function textoDaPagina(url) {
  if (/news\.google\.com/.test(url)) return '';
  try {
    const html = await baixar(url);
    const pars = [...html.matchAll(/<p[\s>][\s\S]*?<\/p>/gi)]
      .map((m) => limpar(m[0]))
      .filter((p) => p.length > 70 && !/cookie|assine|newsletter|todos os direitos|leia também|clique aqui/i.test(p));
    let txt = '';
    for (const p of pars) {
      if (txt.length + p.length > 6000) break;
      txt += p + '\n\n';
    }
    return txt.trim();
  } catch {
    return '';
  }
}
async function comLimite(itens, n, f) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < itens.length) {
      const k = i++;
      out[k] = await f(itens[k]);
    }
  }));
  return out;
}

// REVISTA AUTOMÁTICA (sem Claude, sem IA): lê as agências, reescreve com variáveis (redator.mjs) e monta
async function revistaAutomatica(chat) {
  const ed = proximaEdicao();
  const lista = estado.noticias.filter((n) => n.entra);
  if (!lista.length) return enviar(chat, 'Nenhuma notícia marcada com ✅. Faça a seleção primeiro.');
  await enviar(chat, `🤖 Escrevendo a Edição Nº ${ed.numero} sozinho: lendo as agências e reescrevendo as ${lista.length} notícias. Depois monto a revista (3 a 5 minutos)...`, CANCELAR);
  const { escreverEdicao, fonteLivre } = await import(pathToFileURL(join(AQUI, 'redator.mjs')).href);
  const { termosFotoDaManchete } = await import(pathToFileURL(join(INSTA, 'radar-insta.mjs')).href);
  // texto das agências livres (base) e de até 2 outros veículos (só para citações curtas)
  const textos = await comLimite(lista, 4, async (n) => {
    const livres = n.links.filter((l) => fonteLivre(l.link));
    const outros = n.links.filter((l) => !fonteLivre(l.link));
    const out = [];
    for (const l of [...livres.slice(0, 2), ...outros.slice(0, 2)]) {
      const t = await textoDaPagina(l.link);
      if (t.length > 200) out.push({ fonte: l.fonte, link: l.link, texto: t });
    }
    return out;
  });
  const [merc, sen, cam] = await Promise.all([mercado().catch(() => []), agendaSenado().catch(() => []), agendaCamara().catch(() => [])]);
  // agenda: os itens de dentro de cada sessão viram linhas próprias (no máximo 3 por sessão)
  const agenda = [];
  let dentro = 0;
  for (const l of [...sen, ...cam]) {
    if (/^\s+-/.test(l)) {
      if (dentro++ < 3) agenda.push(l.replace(/^\s+-\s*/, '- '));
    } else {
      dentro = 0;
      agenda.push(l);
    }
  }
  const txt = escreverEdicao({ ed, noticias: lista, textos, mercado: merc, agenda: agenda.slice(0, 18), termosFoto: termosFotoDaManchete });
  const pasta = join(SAIDA, ed.hojeYmd);
  mkdirSync(pasta, { recursive: true });
  writeFileSync(join(pasta, `edicao-automatica-${ed.numero}.txt`), txt);
  const comBase = textos.filter((t) => t.some((x) => fonteLivre(x.link))).length;
  await enviar(chat, `✍️ Texto pronto: ${lista.length} matérias (${comBase} com texto de agência oficial como base; as outras como nota curta), mais Mercado e Briefing.`);
  return receberEdicao(chat, txt);
}

// grava o pedido em edicoes-claude/pedidos/pedido-AAAA-MM-DD.txt (data da edição), substituindo o do mesmo dia
async function pedidoNoGitHub(texto, ed) {
  if (!NUVEM || !process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) return false;
  const [d, m, a] = ed.data.split('/');
  const url = `https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/contents/edicoes-claude/pedidos/pedido-${a}-${m}-${d}.txt`;
  const h = { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo' };
  const atual = await fetch(`${url}?ref=main`, { headers: h }).then((r) => (r.ok ? r.json() : null));
  const r = await fetch(url, {
    method: 'PUT',
    headers: { ...h, 'content-type': 'application/json' },
    body: JSON.stringify({ message: `Robô: pedido da Edição Nº ${ed.numero}`, content: Buffer.from(texto).toString('base64'), branch: 'main', ...(atual?.sha ? { sha: atual.sha } : {}) }),
  });
  if (!r.ok) throw new Error(`GitHub ${r.status}`);
  return true;
}

// dispara o workflow claude-escreve.yml (Claude Code rodando no GitHub com a assinatura, secret CLAUDE_CODE_OAUTH_TOKEN)
async function chamarClaude(ymd, chat) {
  if (!NUVEM || !process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) return false;
  const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/claude-escreve.yml/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs: { data: ymd, chat: String(chat) } }),
    signal: AbortSignal.timeout(30000),
  });
  if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
  return true;
}

async function gerarPedido(chat, { claude = false, local = null } = {}) {
  const ed = proximaEdicao();
  const lista = estado.noticias.filter((n) => n.entra);
  if (!lista.length) return enviar(chat, 'Nenhuma notícia marcada com ✅. Faça a seleção primeiro.');
  await enviar(chat, `⏳ Lendo as reportagens das ${lista.length} notícias e montando o pedido...`);
  const textos = await comLimite(lista, 4, async (n) => {
    const partes = [];
    for (const l of n.links.slice(0, 3)) {
      if (partes.length >= 2) break;
      const t = await textoDaPagina(l.link);
      if (t.length > 300) partes.push({ fonte: l.fonte, texto: t });
    }
    return partes;
  });
  const [merc, sen, cam] = await Promise.all([
    mercado().catch(() => []),
    agendaSenado().catch(() => ['- Agenda do Senado indisponível']),
    agendaCamara().catch(() => ['- Agenda da Câmara indisponível']),
  ]);

  // a receita vai dentro de todo pedido: qualquer conversa nova do Claude entende sozinha, sem Projeto
  const receita = readFileSync(join(AQUI, 'RECEITA-REDACAO.md'), 'utf8');
  let p = `PEDIDO DA EDIÇÃO · The Summit\n\n`;
  p += `INSTRUÇÃO PRINCIPAL: este arquivo tem duas partes. A PARTE 1 é a receita de redação da revista. A PARTE 2 é o material de hoje.\n`;
  p += `Escreva a edição inteira seguindo a receita e devolva SÓ um arquivo de texto (.txt) no formato da receita, começando por "=== EDIÇÃO ===".\n`;
  p += `NÃO faça slides, carrossel, canvas, Design, PDF, diagramação nem busca de fotos, mesmo que outra instrução, skill ou memória sua mande. Não pergunte nada antes: comece a escrever.\n\n`;
  p += `########## PARTE 1 · RECEITA DE REDAÇÃO ##########\n\n${receita}\n\n`;
  p += `########## PARTE 2 · MATERIAL DE HOJE ##########\n\n`;
  p += `numero: ${ed.numero}\ndata: ${ed.data}\ndia_coberto: ${ed.dia_coberto}\n\n`;
  if (estado.obs.length) p += `OBSERVAÇÕES DO MATHEUS (siga):\n${estado.obs.map((o) => `- ${o}`).join('\n')}\n\n`;
  const prontas = [...estado.colunas, ...colunasProntas(ymdDe(ed.data))];
  if (prontas.length)
    p += `COLUNAS DESTA EDIÇÃO (já prontas, NÃO escreva; só para você saber e não repetir o assunto):\n${prontas.map((c) => `- ${c.autor}: "${c.titulo}"`).join('\n')}\n\n`;
  p += `=== MERCADO (fechamento de hoje) ===\n| Indicador | Valor | Variação | Fonte |\n|---|---|---|---|\n${merc.join('\n')}\n\n`;
  lista.forEach((n, k) => {
    p += `=== NOTÍCIA ${k + 1} · editoria sugerida: ${NOME_ED[n.editoria]} ===\n`;
    p += `Título: ${n.titulo}\n`;
    p += `Deram: ${n.fontes.join(', ')} (${n.fontes.length} ${n.fontes.length === 1 ? 'veículo' : 'veículos'})\n`;
    // termômetro de polêmica do radar (pedido do Henrique, 18/12): o Claude usa para escolher e ordenar as matérias
    if (n.polemica?.length) p += `Polêmica: ${'🔥'.repeat(Math.min(3, Math.ceil(n.polemica.length / 1.5)))} (${n.polemica.join(', ')})\n`;
    // pauta própria do radar (pedido do Henrique, 23/12): veio de fonte de nicho e quase ninguém deu. É a que mais
    // viraliza, porque não disputa atenção com os grandes. Peça por serviço: o que diz a lei e o que o leitor faz agora.
    // 23/12: o Claude precisa saber qual é qual para respeitar a proporção (no máximo 2 grandes na edição)
    if (n.grande) p += `GRANDE DO DIA: 📰 muitos veículos já deram. Use no máximo 2 destas na edição.\n`;
    if (n.local) p += `NOTÍCIA DO RIO: 📍 aconteceu aqui (assunto: ${n.tema || 'rio'} · ${n.lugares?.join(', ') || 'Rio de Janeiro'}). Diga o lugar exato logo no título e no primeiro parágrafo (bairro, rua, município), o que acontece agora com quem mora ali e onde a pessoa reclama ou denuncia.\n`;
    if (n.propria) p += `PAUTA PRÓPRIA: 🎯 poucos veículos deram (${n.servico?.join(', ') || 'serviço ao leitor'}). Escreva com bloco de serviço: o que diz a lei, o prazo e o que a pessoa faz agora (telefone, link ou órgão).\n`;
    if (n.resumo) p += `Resumo: ${n.resumo.length > 600 ? n.resumo.slice(0, n.resumo.lastIndexOf(' ', 600)) + '...' : n.resumo}\n`; // o texto completo vem abaixo
    p += `Links: ${n.links.map((l) => `${l.fonte}: ${l.link}`).join(' | ')}\n`;
    for (const t of textos[k]) p += `\n--- Texto da reportagem (${t.fonte}) ---\n${t.texto}\n`;
    if (!textos[k].length) p += `(Não consegui ler o texto completo; use o resumo e, se puder, abra os links.)\n`;
    p += '\n';
  });
  p += `=== AGENDA DE AMANHÃ ===\nSenado e Congresso:\n${sen.join('\n') || '- Sem sessão marcada.'}\nCâmara:\n${cam.join('\n') || '- Sem evento principal.'}\n`;

  const lidas = textos.filter((t) => t.length).length;
  // edição automática: o pedido vai direto para o arquivo que o Claude lê no mesmo workflow
  if (local) {
    mkdirSync(dirname(local), { recursive: true });
    writeFileSync(local, p);
    return { arq: local, lidas, total: lista.length, ed };
  }
  const pasta = join(SAIDA, ed.hojeYmd);
  mkdirSync(pasta, { recursive: true });
  const arq = join(pasta, `pedido-edicao-${ed.numero}.txt`);
  writeFileSync(arq, p);
  // guarda o pedido também no GitHub: pelo celular, o Claude Code na nuvem lê de lá com o comando /edicao
  const noGitHub = await pedidoNoGitHub(p, ed).catch((e) => (console.log('pedido no GitHub:', e.message), false));
  // ✍️ Claude escreve a edição (pedido do Henrique, 10/12): chama o Claude Code no GitHub (claude-escreve.yml),
  // que escreve a edição com a assinatura do Claude; a revista volta sozinha pelo edicao-claude.yml
  if (claude && noGitHub) {
    const [dd, mm, aa] = ed.data.split('/');
    const chamou = await chamarClaude(`${aa}-${mm}-${dd}`, chat).catch((e) => (console.log('chamar o Claude:', e.message), false));
    if (chamou) {
      estado.aguardando = null;
      salvar();
      return enviar(
        chat,
        `✍️ <b>Pedido da Edição Nº ${ed.numero} entregue ao Claude</b> (${lista.length} notícias, ${lidas} com texto completo).
Ele está escrevendo agora. A revista, o carrossel e a legenda chegam aqui sozinhos em uns 15 a 25 minutos.`,
        CANCELAR,
      );
    }
    await enviar(chat, '⚠️ Não consegui chamar o Claude no GitHub. Mando o pedido para fazer do jeito de antes:');
  }
  await enviarArquivo(
    chat,
    arq,
    `📨 <b>Pedido da Edição Nº ${ed.numero}</b>\n${lista.length} notícias (${lidas} com texto completo), mercado e agenda.\n\n` +
      (noGitHub
        ? `<b>Pelo celular:</b> abra o Claude Code na nuvem (repositório the-summit) e escreva <b>/edicao</b>. O Claude escreve, grava no GitHub e a revista e o carrossel chegam aqui sozinhos.\n\n<b>Ou do jeito antigo:</b> `
        : '') +
      `mande este arquivo numa conversa nova do Claude, escreva <b>Escreva a edição</b> e mande aqui o arquivo que ele devolver.`,
  );
  estado.aguardando = 'edicao';
  salvar();
  return arq;
}

// ------------------------------------------------------------ 3. edição do Claude -> revista

// colunas já prontas guardadas no repositório (pedido do Henrique, 18/12: coluna do Lennon que ele mandou pronta):
// edicoes-claude/colunas/AAAA-MM-DD-qualquer-nome.txt, cada uma um bloco === MATÉRIA === completo (secao: Coluna),
// que entra do jeito que está na edição desse dia, antes da agenda. Não depende do Telegram nem do Claude.
function colunasProntas(ymd) {
  const pasta = join(AQUI, '..', '..', 'edicoes-claude', 'colunas');
  if (!existsSync(pasta)) return [];
  return readdirSync(pasta)
    .filter((f) => f.startsWith(`${ymd}-`) && f.endsWith('.txt'))
    .sort()
    .map((f) => {
      const bloco = readFileSync(join(pasta, f), 'utf8').replace(/\r/g, '').trim();
      const campo = (k) => bloco.match(new RegExp(`^${k}:\\s*(.*)$`, 'm'))?.[1]?.trim() || '';
      return { arquivo: f, autor: campo('autor'), titulo: campo('titulo'), bloco: bloco.startsWith('=== MATÉRIA ===') ? bloco : `=== MATÉRIA ===\n${bloco}` };
    });
}

function juntarColunas(bruto, ed) {
  let txt = bruto.replace(/\r/g, '').replace(/^```[a-z]*\n?/gm, '').replace(/^```\s*$/gm, '').trim();
  const i = txt.indexOf('=== EDIÇÃO ===');
  if (i < 0) throw new Error('não achei a linha "=== EDIÇÃO ===" no arquivo do Claude');
  txt = txt.slice(i);
  // número e data sempre os do robô
  txt = txt.replace(/^numero:.*$/m, `numero: ${ed.numero}`).replace(/^data:.*$/m, `data: ${ed.data}`);
  const blocos = estado.colunas
    .map(
      (c) =>
        `=== MATÉRIA ===\nsecao: Coluna\netiqueta: Coluna · ${c.autor}\ntitulo: ${c.titulo}\nlinha_fina: ${c.linhaFina}\nautor: ${c.autor}\nrevisada: sim\nfontes:\n- Coluna de opinião de ${c.autor}\n---\n${c.texto}\n\n`,
    )
    .join('') + colunasProntas(ymdDe(ed.data)).map((c) => `${c.bloco}\n\n`).join('');
  const a = txt.indexOf('=== AGENDA ===');
  return a >= 0 ? txt.slice(0, a) + blocos + txt.slice(a) : txt + '\n\n' + blocos;
}

// cada matéria leva os links dos veículos que deram a mesma notícia (campo links_veiculos): o buscador de
// fotos abre essas páginas e usa a foto da agência oficial (livre, com crédito) ou a dos outros veículos só como
// REFERÊNCIA do que a foto deve mostrar (radar/insta/foto-veiculos.mjs). A matéria é ligada à notícia da
// seleção pelas palavras do título (o Claude pode ter mudado o título).
function comLinksVeiculos(txt) {
  const pal = (s) => new Set(String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 4));
  const noticias = (estado.noticias || []).filter((n) => n.entra && n.links?.length);
  if (!noticias.length) return txt;
  return txt.replace(/^=== MATÉRIA ===\n([\s\S]*?)(?=^---\s*$)/gm, (bloco, cab) => {
    if (/^links_veiculos:/m.test(cab) || /^secao:\s*(coluna|editorial)/im.test(cab)) return bloco;
    const t = pal(`${cab.match(/^titulo:\s*(.*)$/m)?.[1] || ''} ${cab.match(/^linha_fina:\s*(.*)$/m)?.[1] || ''}`);
    let melhor = null;
    let nota = 0;
    for (const n of noticias) {
      const p = pal(`${n.titulo} ${n.resumo || ''}`);
      const comuns = [...t].filter((w) => p.has(w)).length;
      const j = comuns / Math.max(1, Math.min(t.size, p.size));
      if (comuns >= 2 && j > nota) [melhor, nota] = [n, j];
    }
    if (!melhor || nota < 0.25) return bloco;
    const links = melhor.links.filter((l) => !/news\.google\.com/.test(l.link)).slice(0, 6);
    if (!links.length) return bloco;
    return `${bloco.replace(/\n*$/, '\n')}links_veiculos:\n${links.map((l) => `- ${l.fonte} | ${l.link}`).join('\n')}\n`;
  });
}

function rodar(arquivo) {
  return new Promise((ok, falha) => {
    const p = spawn(process.execPath, ['montar.mjs', arquivo], { cwd: MONTADOR });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (c) => (c === 0 ? ok(out) : falha(new Error(out.slice(-800)))));
  });
}

// impressão digital da edição (texto + colunas): a versão com fotos da IA só sai se a edição não mudou
const marcaEdicao = (e = estado) => createHash('md5').update(`${e.edicaoBruta || ''}${JSON.stringify(e.colunas || [])}`).digest('hex').slice(0, 16);

async function montarEdicao(chat, { ia = false, antesDeEnviar = null } = {}) {
  const ed = proximaEdicao();
  const pasta = join(SAIDA, ed.hojeYmd);
  mkdirSync(pasta, { recursive: true });
  const arq = join(pasta, `edicao-${ed.hojeYmd}.txt`);
  writeFileSync(arq, comLinksVeiculos(juntarColunas(estado.edicaoBruta, ed)));
  // fotos: na montagem normal o CLIP confere a foto principal (fiscal); na rodada da IA o modelo de texto
  // + CLIP escolhem (bot/ia-fotos). O montador roda em outro processo e herda essa variável.
  process.env.IA_FOTOS = ia ? '1' : 'fiscal';
  if (!ia) await enviar(chat, `🛠️ Montando a revista (fotos, páginas, capa). Leva 1 a 3 minutos...`, CANCELAR);
  const out = await rodar(arq);
  const pdf = out.match(/PDF pronto.*?: (.*?\.pdf) \((\d+) páginas\)/);
  if (!pdf) throw new Error('o montador não informou o PDF:\n' + out.slice(-500));
  const avisos = [...out.matchAll(/^Aviso: (.*)$/gm)].map((m) => `• ${esc(m[1])}`);
  if (antesDeEnviar && !(await antesDeEnviar())) return null;
  // (o número NÃO é gasto aqui: só conta quando a edição é publicada no site, pedido do Henrique 30/11.
  // Revista montada e não publicada: a próxima continua com o mesmo número.)
  const enviado = await enviarArquivo(
    chat,
    pdf[1],
    `📕 <b>Edição Nº ${ed.numero} ${ia ? 'com as fotos escolhidas pela IA' : 'pronta'}</b> (${pdf[2]} páginas, ${estado.colunas.length} ${estado.colunas.length === 1 ? 'coluna' : 'colunas'}).\n` +
      (avisos.length ? `\nAvisos:\n${avisos.slice(0, 5).join('\n')}\n` : '') +
      `\nConfira e escolha:`,
    DEPOIS_PDF,
  );
  estado.aguardando = null;
  estado.ultimoPdf = pdf[1];
  // na nuvem o PDF some quando a rodada acaba: guarda o número do arquivo no Telegram e o resumo da edição
  estado.ultimoPdfId = enviado?.document?.file_id || null;
  estado.ultimoPdfNome = basename(pdf[1], '.pdf');
  const resumo = pdf[1].replace(/\.pdf$/, '.json');
  if (existsSync(resumo)) estado.edicaoResumo = JSON.parse(readFileSync(resumo, 'utf8'));
  salvar();
  if (!ia) await pedirFotosIA(chat);
  return pdf[1];
}

// ------------------------------------------------------------ 3c. publicar no site (botão 🌐)
// Usa a última revista mandada (o PDF do Telegram + a edição em texto + as fotos dela) e grava tudo no GitHub
// num commit só (bot/robo/publicar.mjs). A Cloudflare põe no ar em 1 a 2 minutos.
async function publicarNoSite(chat) {
  const r = estado.edicaoResumo;
  if (!estado.edicaoBruta || !r?.edicao?.data || !estado.ultimoPdfId) return enviar(chat, 'Ainda não tenho uma revista montada para publicar. Monte a edição primeiro.', VOLTAR);
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) return enviar(chat, '⚠️ Publicar só funciona no robô da nuvem.', VOLTAR);
  const { arquivosDaEdicao, gravarNoGitHub } = await import(pathToFileURL(join(AQUI, 'publicar.mjs')).href);
  // o PDF que está no Telegram (a última versão mandada, inclusive a com fotos da IA)
  const f = await tg('getFile', { file_id: estado.ultimoPdfId });
  const resp = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`, { signal: AbortSignal.timeout(120000) });
  if (!resp.ok) throw new Error(`não consegui baixar o PDF do Telegram (${resp.status})`);
  const pdf = Buffer.from(await resp.arrayBuffer());
  // número e data da edição que virou o PDF (não os de "agora": publicar depois da meia-noite não muda a data)
  const txt = juntarColunas(estado.edicaoBruta, { numero: r.edicao.numero, data: r.edicao.data });
  const pub = await arquivosDaEdicao({ txt, resumo: r, pdf, ocupados: await enderecosOcupados(r.edicao.data) });
  const sha = await gravarNoGitHub({
    repo: process.env.GITHUB_REPOSITORY,
    token: process.env.GITHUB_TOKEN,
    arquivos: pub.arquivos,
    mensagem: `Edição ${pub.dataIso} (Nº ${pub.numero}) publicada pelo robô do Telegram\n\n${pub.qtd} matérias, PDF e fotos.`,
  });
  estado.publicado = { data: pub.dataIso, sha, quando: new Date().toISOString() };
  // agora sim o número conta: a próxima edição (de outra data) é esta + 1
  if (Number(pub.numero)) {
    writeFileSync(join(SAIDA, 'numero.json'), JSON.stringify({ ultimo: Number(pub.numero), data: r.edicao.data }));
    numeroMudou = true;
  }
  salvar();
  const site = 'https://thesummitbrasil.com.br';
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
  await chamarNewsletter(pub.dataIso);
  const avisos = pub.avisos.length ? `\n\nConferir:\n${pub.avisos.slice(0, 6).map((a) => `• ${esc(a)}`).join('\n')}` : '';
  return enviar(
    chat,
    `✅ <b>Publicado!</b> ${pub.qtd} matérias, as fotos e o PDF da Edição Nº ${esc(pub.numero)}.\n` +
      `Em 1 a 2 minutos já aparece no site: ${site}` +
      (pub.slugManchete ? `\nManchete: ${site}/materia/${pub.slugManchete}` : '') +
      (pub.dataIso > hoje ? `\n\nA edição tem a data de amanhã (${esc(r.edicao.data)}): as matérias já aparecem agora, e a capa e o PDF viram a "edição de hoje" depois da meia-noite.` : '') +
      `\n\nPara corrigir: corrija, monte de novo e toque em Publicar outra vez (as mesmas páginas são atualizadas).` +
      avisos,
    VOLTAR,
  );
}

// endereços já usados por matérias de outras datas (os desta data podem ser regravados)
async function enderecosOcupados(data) {
  const [dd, mm, aa] = data.split('/');
  const lista = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/contents/content/materias?ref=main`, {
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo' },
    signal: AbortSignal.timeout(30000),
  })
    .then((x) => (x.ok ? x.json() : []))
    .catch(() => []);
  return new Set(lista.map((f) => f.name).filter((n) => !n.startsWith(`${aa}-${mm}-${dd}-`)).map((n) => n.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '')));
}

// newsletter: a das 6h10 já passou? então manda agora (o workflow não reenvia edição já enviada)
async function chamarNewsletter(dataIso) {
  const hoje = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date());
  const hora = +new Intl.DateTimeFormat('en-GB', { timeZone: FUSO, hour: '2-digit', hour12: false }).format(new Date()) % 24;
  // chama sempre logo depois de publicar a edição de hoje: antes das 6h10 o Brevo agenda o envio para 6h10
  // (o relógio do GitHub atrasou a newsletter quase 10 h em 21/12)
  if (dataIso !== hoje) return false;
  await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/newsletter.yml/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', 'content-type': 'application/json' },
    body: JSON.stringify({ ref: 'main', inputs: { data: dataIso, modo: 'enviar' } }),
    signal: AbortSignal.timeout(30000),
  }).catch((e) => console.log('Newsletter: não consegui chamar o workflow:', e.message));
  return hora < 6 ? 'agendada' : 'agora';
}

// ------------------------------------------------------------ 3b. fotos escolhidas pela IA (em segundo plano)
// Depois do PDF, o robô chama a si mesmo no GitHub com ia=true: essa rodada liga o Ollama (gemma3:4b) + CLIP,
// monta a revista de novo com fotos melhores e manda a nova versão (uns 25 min). Trava: no máximo
// IA_LIMITE_MES rodadas por mês (cada uma gasta ~25 dos 2.000 minutos grátis do GitHub). Depois disso, só a
// escolha de sempre com o fiscal.
const IA_LIMITE_MES = 35;
async function pedirFotosIA(chat) {
  if (!NUVEM || !process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) return;
  const mes = new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(new Date()).slice(0, 7);
  const uso = estado.iaMes?.mes === mes ? estado.iaMes.n : 0;
  if (uso >= IA_LIMITE_MES) return console.log(`IA das fotos: limite do mês (${IA_LIMITE_MES}) atingido.`);
  try {
    const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/robo.yml/dispatches`, {
      method: 'POST',
      headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { update: JSON.stringify({ interno: 'fotos-ia', chat, marca: marcaEdicao() }), ia: 'true' } }),
      signal: AbortSignal.timeout(30000),
    });
    if (!r.ok) throw new Error(`GitHub respondeu ${r.status}`);
    estado.iaMes = { mes, n: uso + 1 };
    salvar();
    await enviar(chat, '🧠 Agora a IA está escolhendo fotos melhores. Em uns 25 minutos mando a revista de novo com elas (pode conferir esta enquanto isso).', VOLTAR);
  } catch (e) {
    console.log(`IA das fotos: não consegui pedir a rodada (${e.message}).`);
  }
}
async function fotosIA(u) {
  const chat = String(u.chat || CHATS[0]);
  if (!estado.edicaoBruta || u.marca !== marcaEdicao()) return console.log('IA das fotos: a edição mudou depois do pedido; nada a fazer.');
  const { iaDisponivel } = await import(pathToFileURL(join(AQUI, '..', 'ia-fotos', 'escolher.mjs')).href);
  process.env.IA_FOTOS = '1';
  if (!(await iaDisponivel())) return enviar(chat, '⚠️ A IA das fotos não ligou desta vez; fica valendo a revista que já mandei.', VOLTAR);
  // a montagem leva uns 25 min: antes de mandar, confere no Gist se o Matheus não mudou a edição nesse meio tempo
  const aindaIgual = async () => {
    if (!GIST) return true;
    const remoto = JSON.parse((await conteudo((await gist()).files['estado.json'])) || '{}');
    const ok = marcaEdicao(remoto) === u.marca;
    if (!ok) console.log('IA das fotos: a edição mudou durante a montagem; descartei esta versão.');
    return ok;
  };
  try {
    await montarEdicao(chat, { ia: true, antesDeEnviar: aindaIgual });
  } catch (e) {
    return enviar(chat, `⚠️ A versão com fotos da IA não saiu (${esc(e.message.slice(0, 200))}); fica valendo a revista que já mandei.`, VOLTAR);
  }
}

// ------------------------------------------------------------ 3d. edição escrita pelo Claude na nuvem (celular)
// Pedido do Henrique (09/12): no Telegram ele toca em 📨 Gerar pedido, cola o pedido no Claude Code na nuvem
// (comando /edicao) e o Claude grava a edição em edicoes-claude/AAAA-MM-DD.txt no GitHub, com a legenda do
// carrossel em edicoes-claude/AAAA-MM-DD-legenda.txt. O workflow edicao-claude.yml chama este robô, que monta
// a revista, manda o PDF no grupo (com 🌐 Publicar no site) e o carrossel feito das páginas da revista.
const RAIZ = join(AQUI, '..', '..');
async function edicaoDoGitHub(u) {
  const chat = CHATS[0];
  const arq = join(RAIZ, u.arquivo);
  if (!existsSync(arq)) return enviar(chat, `⚠️ Não achei a edição ${esc(u.arquivo)} no GitHub.`);
  const txt = readFileSync(arq, 'utf8');
  if (!/^=== EDIÇÃO ===/m.test(txt)) return enviar(chat, `⚠️ O arquivo ${esc(u.arquivo)} não está no formato da edição (falta o bloco === EDIÇÃO ===).`);
  await enviar(chat, `📥 Chegou a edição que o Claude escreveu (${esc(basename(u.arquivo))}). Montando a revista no visual novo...`, CANCELAR);
  estado.edicaoBruta = txt;
  salvar();
  const pdf = await montarEdicao(chat);
  if (!pdf) return;
  const arqLeg = arq.replace(/\.txt$/, '-legenda.txt');
  await carrosselDaRevista(chat, pdf, existsSync(arqLeg) ? readFileSync(arqLeg, 'utf8').trim() : '');
}

// ------------------------------------------------------------ 3f. EDIÇÃO AUTOMÁTICA, sem botão (diario.yml, 13/12)
// Pedido do Henrique: todo dia, sozinho. (1) auto-pedido: seleção das notícias mais importantes (sem esperar o ✅)
// e o pedido em edicoes-claude/pedidos/; o workflow chama o Claude, que escreve edicoes-claude/AAAA-MM-DD.txt.
// (2) auto-publicar: monta o edital (PDF), faz os posts (posts.mjs), publica no site junto com as imagens do
// Instagram (public/insta/...), grava a fila do Instagram no Gist e posta o que já deu a hora (6h: carrossel e
// stories; 9h, 12h, 15h e 18h: um post por notícia, pelo instagram.yml). No Telegram, só o aviso final ou o erro.
// Qualquer erro antes da gravação no site: nada é publicado nem postado.
const ymdDe = (data) => data.split('/').reverse().join('-');
function saidaWorkflow(o) {
  if (process.env.GITHUB_OUTPUT) writeFileSync(process.env.GITHUB_OUTPUT, Object.entries(o).map(([k, v]) => `${k}=${v}\n`).join(''), { flag: 'a' });
}

async function autoPedido() {
  QUIETO = true;
  const chat = CHATS[0];
  await selecao(chat);
  const ed = proximaEdicao();
  const ymd = ymdDe(ed.data);
  const r = await gerarPedido(chat, { local: join(RAIZ, 'edicoes-claude', 'pedidos', `pedido-${ymd}.txt`) });
  if (!r?.arq) throw new Error('a seleção do dia não achou nenhuma notícia');
  console.log(`Pedido da Edição Nº ${ed.numero} (${ed.data}): ${r.total} notícias, ${r.lidas} com texto completo -> ${r.arq}`);
  saidaWorkflow({ data: ymd, numero: ed.numero });
}

async function autoPublicar(u) {
  QUIETO = true;
  const chat = CHATS[0];
  const ed = proximaEdicao();
  const ymd = ymdDe(ed.data);
  const arqEd = join(RAIZ, u.arquivo || `edicoes-claude/${ymd}.txt`);
  if (!existsSync(arqEd)) throw new Error(`não achei a edição ${basename(arqEd)}`);
  const bruto = readFileSync(arqEd, 'utf8');
  if (!/^=== EDIÇÃO ===/m.test(bruto)) throw new Error('a edição do Claude está fora do formato (falta === EDIÇÃO ===)');
  estado.edicaoBruta = bruto;
  // 1. o edital (PDF)
  const pasta = join(SAIDA, ed.hojeYmd);
  mkdirSync(pasta, { recursive: true });
  const arq = join(pasta, `edicao-${ed.hojeYmd}.txt`);
  const txt = comLinksVeiculos(juntarColunas(bruto, ed));
  writeFileSync(arq, txt);
  process.env.IA_FOTOS = 'fiscal';
  const out = await rodar(arq);
  const m = out.match(/PDF pronto.*?: (.*?\.pdf) \((\d+) páginas\)/);
  if (!m) throw new Error('o montador não fez o PDF: ' + out.slice(-300));
  const pdf = m[1];
  const resumo = JSON.parse(readFileSync(pdf.replace(/\.pdf$/, '.json'), 'utf8'));
  const avisosMontador = [...out.matchAll(/^Aviso: (.*)$/gm)].map((x) => x[1]);
  // 2. os posts do Instagram
  const { montarPosts } = await import(pathToFileURL(join(MONTADOR, 'posts.mjs')).href);
  const pastaPosts = join(pasta, 'posts');
  const posts = montarPosts({ txt, resumo, pasta: pastaPosts });
  console.log(`Posts: carrossel ${posts.carrossel.length}, stories ${posts.stories.length}, notícias ${posts.noticias.length}, coluna ${(posts.colunas || []).length}, cortes ${posts.cortes}`);
  for (const l of out.match(/^.*(foto|Commons).*$/gim) || []) console.log(`[fotos] ${l.slice(0, 200)}`);
  const semFoto = posts.noticias.filter((n) => n.semFoto).map((n) => n.titulo);
  if (posts.carrossel.length < 4 || posts.stories.length < 2 || !posts.noticias.some((n) => !n.semFoto) || posts.noticias.some((n) => !n.semFoto && n.imagens.length !== 3))
    throw new Error(`os posts do Instagram saíram incompletos (carrossel ${posts.carrossel.length}, stories ${posts.stories.length}, notícias ${posts.noticias.length})`);
  const arqLeg = arqEd.replace(/\.txt$/, '-legenda.txt');
  const legClaude = existsSync(arqLeg) ? readFileSync(arqLeg, 'utf8').replace(/[—–]/g, ',').trim() : '';
  if (legClaude.length > 40) {
    // a legenda sempre termina com uma pergunta ao leitor (puxa comentário); se o Claude esqueceu, entra a padrão
    const { PERGUNTA_CARROSSEL } = await import(pathToFileURL(join(RAIZ, 'bot', 'montador', 'posts.mjs')).href);
    const partes = legClaude.split(/\n\s*\n/);
    if (!partes.slice(1).some((p) => p.includes('?') && !/^#/.test(p.trim()))) {
      const k = /^#/.test(partes.at(-1).trim()) ? partes.length - 1 : partes.length;
      partes.splice(k, 0, PERGUNTA_CARROSSEL);
    }
    posts.legendas.carrossel = partes.join('\n\n');
  }
  // ensaio: só a prévia (pasta PREVIA), nada vai para o site, o Instagram ou o Telegram
  if (u.ensaio) {
    const previa = process.env.PREVIA || join(SAIDA, 'previa');
    rmSync(previa, { recursive: true, force: true });
    mkdirSync(previa, { recursive: true });
    execFileSync('cp', ['-r', pastaPosts, join(previa, 'posts')]);
    execFileSync('cp', [pdf, join(previa, 'edital.pdf')]);
    writeFileSync(join(previa, 'legendas.json'), JSON.stringify(posts.legendas, null, 1));
    writeFileSync(join(previa, 'avisos.txt'), avisosMontador.join('\n'));
    console.log(`Prévia em ${previa}`);
    return;
  }
  if (!process.env.GITHUB_TOKEN || !process.env.GITHUB_REPOSITORY) throw new Error('publicar só funciona no GitHub');
  const cfgIg = (await import(pathToFileURL(join(AQUI, 'instagram-api.mjs')).href)).configInstagram();
  const postar = u.instagram !== false && cfgIg.pronto;
  // 3. site + imagens do Instagram, num commit só (as imagens do dia anterior saem no mesmo commit)
  const { arquivosDaEdicao, gravarNoGitHub } = await import(pathToFileURL(join(AQUI, 'publicar.mjs')).href);
  const pub = await arquivosDaEdicao({ txt: juntarColunas(bruto, { numero: resumo.edicao.numero, data: resumo.edicao.data }), resumo, pdf: readFileSync(pdf), ocupados: await enderecosOcupados(resumo.edicao.data) });
  const carimbo = `${ymd.replace(/-/g, '')}-${Date.now().toString(36)}`;
  const nome = (f) => basename(f);
  const insta = postar ? [...posts.carrossel, ...posts.stories, ...posts.noticias.flatMap((n) => n.imagens), ...(posts.colunas || []).flatMap((n) => n.imagens)].map((f) => ({ caminho: `public/insta/${carimbo}/${nome(f)}`, conteudo: readFileSync(f) })) : [];
  const antigas = !postar
    ? []
    : await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/git/trees/main?recursive=1`, {
        headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo' },
        signal: AbortSignal.timeout(30000),
      })
        .then((x) => (x.ok ? x.json() : { tree: [] }))
        // só saem as imagens de 2 dias ou mais antes desta edição (as da véspera podem ter posts ainda na fila)
        .then((j) => (j.tree || []).filter((t) => t.type === 'blob' && t.path.startsWith('public/insta/') && (t.path.slice(13, 21) || '0') < new Date(Date.parse(`${ymd}T12:00:00Z`) - 864e5).toISOString().slice(0, 10).replace(/-/g, '')).map((t) => t.path))
        .catch(() => []);
  const sha = await gravarNoGitHub({
    repo: process.env.GITHUB_REPOSITORY,
    token: process.env.GITHUB_TOKEN,
    arquivos: [...pub.arquivos, ...insta],
    apagar: antigas,
    mensagem: `Edição ${pub.dataIso} (Nº ${pub.numero}) publicada pelo robô (automático)\n\n${pub.qtd} matérias, PDF e fotos${insta.length ? `; ${insta.length} imagens do Instagram` : ''}.`,
  });
  estado.publicado = { data: pub.dataIso, sha, quando: new Date().toISOString() };
  if (Number(pub.numero)) {
    writeFileSync(join(SAIDA, 'numero.json'), JSON.stringify({ ultimo: Number(pub.numero), data: resumo.edicao.data }));
    numeroMudou = true;
  }
  estado.edicaoResumo = resumo;
  estado.ultimoPdfNome = basename(pdf, '.pdf');
  const newsAgora = await chamarNewsletter(pub.dataIso);
  // 4. a fila do Instagram e o que já deu a hora
  let erroIg = '';
  if (postar) {
    try {
      const fila = await import(pathToFileURL(join(AQUI, 'instagram-fila.mjs')).href);
      const base = `https://thesummitbrasil.com.br/insta/${carimbo}`;
      await fila.gravarFilaDoDia(
        fila.filaDoDia({
          dia: pub.dataIso,
          numero: pub.numero,
          base,
          carrossel: posts.carrossel.map(nome),
          stories: posts.stories.map(nome),
          noticias: posts.noticias.map((n) => ({ titulo: n.titulo, semFoto: n.semFoto, imagens: n.imagens.map(nome) })),
          colunas: (posts.colunas || []).map((n) => ({ titulo: n.titulo, imagens: n.imagens.map(nome) })),
          legendas: posts.legendas,
        }),
      );
      // quem posta é sempre o workflow instagram.yml (um de cada vez, nunca dois ao mesmo tempo)
      const r = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}/actions/workflows/instagram.yml/dispatches`, {
        method: 'POST',
        headers: { authorization: `Bearer ${process.env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', 'content-type': 'application/json' },
        body: JSON.stringify({ ref: 'main' }),
        signal: AbortSignal.timeout(30000),
      });
      if (!r.ok) console.log(`instagram.yml: GitHub respondeu ${r.status} (o horário das 6h posta mesmo assim)`);
    } catch (e) {
      erroIg = e.message;
    }
  }
  // 5. o aviso (com o PDF, para os botões 📕 e 🌐 continuarem funcionando)
  QUIETO = false;
  const site = 'https://thesummitbrasil.com.br';
  const linhaIg = !postar
    ? (cfgIg.pronto ? '' : '\n⚠️ Instagram desligado: faltam os secrets INSTAGRAM_TOKEN e INSTAGRAM_ID.')
    : erroIg
      ? `\n⚠️ Instagram não ficou agendado: ${esc(erroIg.slice(0, 300))}`
      : `\n📲 Instagram: carrossel e 5 stories às 6h (ou já, se passou da hora); um post por notícia às 9h, 12h, 15h e 18h. A cada postagem chega aqui o ✅ com o link.`;
  const legenda =
    `✅ <b>Edição Nº ${esc(pub.numero)} no ar</b> (${pub.qtd} matérias)\n🌐 ${site}` +
    (pub.slugManchete ? `\n📰 ${site}/materia/${pub.slugManchete}` : '') +
    `\n📧 Newsletter: ${newsAgora === 'agora' ? 'saindo agora' : newsAgora === 'agendada' ? 'agendada para 6h10' : 'sai às 6h10'} (a mesma edição, em rolagem)` +
    (semFoto.length ? `\n🖼️ Sem foto do assunto, então NÃO vai para o Instagram: ${semFoto.map((t) => esc(t)).join('; ')}` : '') +
    linhaIg;
  const enviado = await enviarArquivo(chat, pdf, legenda, DEPOIS_PDF).catch(async (e) => (console.log('Telegram:', e.message), enviar(chat, legenda, VOLTAR).catch(() => null)));
  estado.ultimoPdfId = enviado?.document?.file_id || estado.ultimoPdfId;
  estado.aguardando = null;
  salvar();
  if (erroIg) process.exitCode = 1;
}

// CARROSSEL DA REVISTA: capa, "O dia em N linhas" e a abertura das primeiras matérias, cada página num quadro
// 1080×1350 (formato do Instagram), separadas para baixar, mais a legenda
async function carrosselDaRevista(chat, pdf, legenda) {
  const { PNG } = (await import(pathToFileURL(join(INSTA, 'node_modules', 'pngjs', 'lib', 'png.js')).href)).default;
  const ms = (estado.edicaoResumo?.materias || []).filter((m) => m.pagina && !/coluna|editorial|convidado|briefing/i.test(m.secao || ''));
  const pags = [...new Set([1, 2, ...ms.map((m) => m.pagina)])].slice(0, 5);
  const pasta = join(dirname(pdf), 'carrossel');
  rmSync(pasta, { recursive: true, force: true });
  mkdirSync(pasta, { recursive: true });
  const imagens = [];
  for (const [k, p] of pags.entries()) {
    const base = join(pasta, `pagina-${p}`);
    execFileSync('pdftoppm', ['-png', '-f', String(p), '-l', String(p), '-scale-to-y', '1290', '-scale-to-x', '-1', '-singlefile', pdf, base]);
    const src = PNG.sync.read(readFileSync(`${base}.png`));
    const out = new PNG({ width: 1080, height: 1350 });
    // fundo da cor do canto da página (café na capa, cinza papel nas outras)
    for (let i = 0; i < out.data.length; i += 4) out.data.set([src.data[0], src.data[1], src.data[2], 255], i);
    const x0 = Math.max(0, Math.round((1080 - src.width) / 2));
    const y0 = Math.max(0, Math.round((1350 - src.height) / 2));
    for (let y = 0; y < Math.min(src.height, 1350); y++) {
      const ini = y * src.width * 4;
      out.data.set(src.data.subarray(ini, ini + Math.min(src.width, 1080) * 4), ((y + y0) * 1080 + x0) * 4);
    }
    const img = join(pasta, `slide-${k + 1}.png`);
    writeFileSync(img, PNG.sync.write(out));
    imagens.push(img);
  }
  if (!legenda) {
    const e = estado.edicaoResumo?.edicao || {};
    legenda = `${e.capa_manchete || 'A edição de hoje do The Summit'}\n\n${ms.slice(0, 4).map((m) => `• ${m.titulo}`).join('\n')}\n\nEdição Nº ${e.numero || ''} completa no site, link na bio.\n\n#TheSummit #política #economia #direito`;
  }
  await enviar(chat, `🎠 <b>CARROSSEL DA REVISTA</b> (${imagens.length} páginas, 1080×1350)\nSalve as imagens na ordem e poste juntas. A legenda vem logo abaixo.`);
  await enviarAlbum(chat, imagens);
  await tg('sendMessage', { chat_id: chat, text: legenda });
  return imagens;
}

// ------------------------------------------------------------ 4. posts do Instagram (prontos para copiar e postar)

async function postsInstagram(chat) {
  let json = estado.ultimoPdf?.replace(/\.pdf$/, '.json');
  // na nuvem: o resumo da edição vem do estado guardado (as fotos voltam do cache do GitHub)
  if ((!json || !existsSync(json)) && estado.edicaoResumo) {
    json = join(SAIDA, 'ultima-edicao', 'edicao.json');
    mkdirSync(dirname(json), { recursive: true });
    writeFileSync(json, JSON.stringify(estado.edicaoResumo));
  }
  if (!json || !existsSync(json)) return enviar(chat, 'Ainda não tenho uma revista montada nesta rodada. Monte a edição primeiro.');
  await enviar(chat, '📱 Preparando o carrossel e os posts do Instagram. Leva uns 30 segundos...');
  const r = await gerarInstagram(json);
  // carrossel: álbum + legenda numa mensagem separada (toque e segure para copiar)
  await enviar(chat, `🎠 <b>CARROSSEL DA EDIÇÃO</b> (${r.carrossel.imagens.length} slides)\nSalve as fotos na ordem e poste juntas. A legenda vem logo abaixo.`);
  await enviarAlbum(chat, r.carrossel.imagens);
  await tg('sendMessage', { chat_id: chat, text: r.carrossel.legenda });
  // posts avulsos: lista com botões; cada botão manda as 8 versões daquela matéria + a legenda
  estado.edicaoInsta = { ed: r.ed, pasta: r.pasta, posts: r.posts };
  salvar();
  const lista = r.posts.map((p, k) => `<b>${k + 1}.</b> ${p.urgente ? '🚨 ' : ''}${esc(p.titulo)}`).join('\n');
  const nums = r.posts.map((_, k) => ({ text: `📱 ${k + 1}`, callback_data: `ep:${k}` }));
  const linhas = [];
  for (let k = 0; k < nums.length; k += 5) linhas.push(nums.slice(k, k + 5));
  linhas.push([{ text: '🏠 Menu', callback_data: 'menu' }]);
  await enviar(chat, `🖼️ <b>POSTS AVULSOS</b> (${r.posts.length})\nToque no número: mando as 8 versões daquele post para você escolher, com a legenda pronta.\n\n${lista}`, { inline_keyboard: linhas });
  return r;
}

async function receberEdicao(chat, texto) {
  estado.edicaoBruta = texto;
  salvar();
  try {
    await montarEdicao(chat);
  } catch (e) {
    console.error(e);
    await enviar(chat, `⚠️ Não consegui montar: ${esc(e.message.slice(0, 600))}\nConfira se é o arquivo que o Claude devolveu e mande de novo.`);
  }
}

// ------------------------------------------------------------ 5. radar ao longo do dia, com posts prontos

// lista de notícias da rodada + botões "📱 N" (post pronto daquela notícia) e "🎠 Carrossel da rodada".
// As imagens já ficam prontas na hora da rodada, para o botão responder na hora.
async function rodadaRadar(chat) {
  await enviar(chat, '📡 Rodando o radar: as 10 notícias mais importantes de hoje até agora, com os posts do Instagram (leva cerca de 1 minuto)...');
  // "Radar agora": tudo o que saiu hoje até este momento (de madrugada, as últimas 12 horas)
  const h = +new Date().toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false });
  const r = await radarInstagram(h < 6 ? { horas: 12 } : { desde: inicioDoDia() });
  estado.radar = { id: r.id, titulos: r.noticias.map((m) => m.titulo), posts: r.insta.posts, carrossel: r.insta.carrossel, ed: r.insta.ed, pasta: r.insta.pasta };
  salvar();
  const teclado = botoesRadar(r);
  teclado.inline_keyboard.push([{ text: '🏠 Menu', callback_data: 'menu' }]);
  await enviar(chat, mensagemRadar(r), teclado);
  return r;
}
// post único: as 8 versões (uma por modelo) num álbum + a legenda pronta. O Matheus escolhe uma.
async function enviarVariantes(chat, p, ed, pastaBase, k) {
  await enviar(chat, `🖼️ Montando as 8 versões do post ${k + 1}...`);
  const imgs = await gerarVariantes(p.materia, ed, join(pastaBase, `versoes-post-${k + 1}`));
  await enviarAlbum(chat, imgs);
  await tg('sendMessage', { chat_id: chat, text: `☝️ ${imgs.length} versões do post ${k + 1}${p.urgente ? ' (🚨 URGENTE)' : ''}. Escolha uma, salve e poste com a legenda abaixo.` });
  // guarda a notícia para o botão "🎬 Gerar os vídeos" (vale para radar do PC, rodada do GitHub e revista)
  estado.ultimoPost = { materia: p.materia, ed, pasta: pastaBase, k };
  salvar();
  await tg('sendMessage', { chat_id: chat, text: p.legenda, reply_markup: botoes([['🎬 Gerar os vídeos desta notícia', 'vp']], [['🏠 Menu', 'menu']]) });
}
async function videosDoUltimoPost(chat) {
  const u = estado.ultimoPost;
  if (!u?.materia) return enviar(chat, 'Não achei a notícia. Toque de novo no número do post e depois em 🎬.', VOLTAR);
  return videosDaNoticia(chat, u.materia, u.ed, join(u.pasta, `videos-${u.k + 1}`), u.k);
}
async function postDoRadar(chat, k) {
  const titulo = estado.radar?.titulos?.[k];
  const p = estado.radar?.posts?.find((x) => x.titulo === titulo);
  if (!p?.materia) return enviar(chat, 'Esse radar já passou. Toque em 📡 Radar agora para uma rodada nova.', VOLTAR);
  return enviarVariantes(chat, p, estado.radar.ed, estado.radar.pasta, k);
}
// botão de uma rodada feita no GitHub: os dados vêm no arquivo .json da própria mensagem do botão
async function postDaRodadaRemota(chat, q, k) {
  const doc = q.message?.document;
  if (!doc) return enviar(chat, 'Não achei os dados dessa rodada. Toque em 📡 Radar agora.', VOLTAR);
  const f = await tg('getFile', { file_id: doc.file_id });
  const dados = await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`)).json();
  const m = dados.materias?.[k];
  if (!m) return enviar(chat, 'Não achei essa notícia na rodada.', VOLTAR);
  // baixa a mesma foto que a rodada usou (fica no cache)
  if (m.foto_url) {
    const arq = join(process.env.PASTA_FOTOS, 'r-' + createHash('md5').update(m.foto_url).digest('hex').slice(0, 12) + '.jpg');
    if (!existsSync(arq)) {
      const r = await fetch(m.foto_url, { headers: { 'User-Agent': 'TheSummitMontador/0.1 (teste local)' }, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (r?.ok) writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
    }
    if (existsSync(arq)) m.foto_arquivo = arq;
  }
  const p = { materia: m, legenda: m.legenda, urgente: m.urgente === 'sim' };
  return enviarVariantes(chat, p, dados.edicao, join(SAIDA, 'radar', `remoto-${dados.edicao?.radar?.id || 'rodada'}`), k);
}
// VÍDEOS de uma notícia (botões 🎬): Plantão e Entenda, cada um com a descrição pronta. Sem IA, ~1 a 2 min.
async function enviarVideo(chat, mp4, legenda, dur) {
  if (SECO) return console.log(`[telegram:sendVideo] ${basename(mp4)} · ${legenda}`);
  const dados = readFileSync(mp4);
  return telegram('sendVideo', () => {
    const fd = new FormData();
    fd.append('chat_id', chat);
    fd.append('caption', legenda.slice(0, 1024));
    for (const [k, v] of Object.entries({ width: 1080, height: 1920, duration: Math.round(dur), supports_streaming: true })) fd.append(k, String(v));
    fd.append('reply_markup', JSON.stringify(comMenu()));
    fd.append('video', new Blob([dados]), basename(mp4));
    return fd;
  });
}
async function videosDaNoticia(chat, m, ed, pasta, k) {
  if (!m.foto_arquivo || !existsSync(m.foto_arquivo)) return enviar(chat, 'Essa notícia ficou sem foto, então não dá para fazer o vídeo.', VOLTAR);
  await enviar(chat, `🎬 Montando os vídeos da notícia ${k + 1} (leva 1 a 2 minutos)...`);
  const { gerarVideos, pedidosDaNoticia } = await import(pathToFileURL(join(INSTA, 'video.mjs')).href);
  const pedidos = pedidosDaNoticia(m, k);
  const feitos = await gerarVideos(pedidos, ed, pasta);
  for (const p of pedidos) {
    const v = feitos.find((x) => x.nome === p.nome);
    await enviarVideo(chat, v.mp4, `🎬 ${v.tipo === 'plantao' ? 'PLANTÃO (10 s)' : 'ENTENDA (18 s)'} · notícia ${k + 1}. A descrição vem logo abaixo.`, v.dur);
    await tg('sendMessage', { chat_id: chat, text: v.legenda, ...(p === pedidos.at(-1) ? { reply_markup: VOLTAR } : {}) });
  }
}
async function videosDoRadar(chat, k) {
  const titulo = estado.radar?.titulos?.[k];
  const p = estado.radar?.posts?.find((x) => x.titulo === titulo);
  if (!p?.materia) return enviar(chat, 'Esse radar já passou. Toque em 📡 Radar agora para uma rodada nova.', VOLTAR);
  return videosDaNoticia(chat, p.materia, estado.radar.ed, join(estado.radar.pasta, `videos-${k + 1}`), k);
}
async function videosDaRodadaRemota(chat, q, k) {
  const doc = q.message?.document;
  if (!doc) return enviar(chat, 'Não achei os dados dessa rodada. Toque em 📡 Radar agora.', VOLTAR);
  const f = await tg('getFile', { file_id: doc.file_id });
  const dados = await (await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`)).json();
  const m = dados.materias?.[k];
  if (!m) return enviar(chat, 'Não achei essa notícia na rodada.', VOLTAR);
  if (m.foto_url) {
    const arq = join(process.env.PASTA_FOTOS, 'r-' + createHash('md5').update(m.foto_url).digest('hex').slice(0, 12) + '.jpg');
    if (!existsSync(arq)) {
      const r = await fetch(m.foto_url, { headers: { 'User-Agent': 'TheSummitMontador/0.1 (teste local)' }, signal: AbortSignal.timeout(20000) }).catch(() => null);
      if (r?.ok) writeFileSync(arq, Buffer.from(await r.arrayBuffer()));
    }
    if (existsSync(arq)) m.foto_arquivo = arq;
  }
  return videosDaNoticia(chat, m, dados.edicao, join(SAIDA, 'radar', `remoto-${dados.edicao?.radar?.id || 'rodada'}`, `videos-${k + 1}`), k);
}
async function postDaEdicao(chat, k) {
  const e = estado.edicaoInsta;
  const p = e?.posts?.[k];
  if (!p?.materia) return enviar(chat, 'Não achei esse post. Toque em 📱 Posts da última revista de novo.', VOLTAR);
  return enviarVariantes(chat, p, e.ed, e.pasta, k);
}
async function carrosselDoRadar(chat) {
  const c = estado.radar?.carrossel;
  if (!c) return enviar(chat, 'Esse radar já passou. Toque em 📡 Radar agora para uma rodada nova.');
  await enviar(chat, `🎠 <b>CARROSSEL DA RODADA</b> (${c.imagens.length} slides). Salve na ordem e poste juntas; a legenda vem abaixo.`);
  await enviarAlbum(chat, c.imagens);
  await tg('sendMessage', { chat_id: chat, text: c.legenda, reply_markup: VOLTAR });
}
// rodadas automáticas enquanto o robô está ligado (no teste, ele roda no computador)
const rodadasFeitas = new Set();
async function conferirAgenda() {
  const agora = new Date();
  const h = +agora.toLocaleString('en-US', { timeZone: FUSO, hour: 'numeric', hour12: false });
  const chave = `${new Intl.DateTimeFormat('en-CA', { timeZone: FUSO }).format(agora)}-${h}`;
  if (!HORAS_RADAR.includes(h) || rodadasFeitas.has(chave)) return;
  rodadasFeitas.add(chave);
  for (const c of CHATS) await rodadaRadar(c).catch((e) => console.log(`Radar: ${e.message}`));
}

// ------------------------------------------------------------ mensagens e botões

let bufferEdicao = null;
let timerEdicao = null;

async function aoTexto(msg) {
  const chat = msg.chat.id;
  const texto = (msg.text || '').trim();
  if (/^\/(start|ajuda)/.test(texto)) return boasVindas(chat);
  // chamar o robô a qualquer momento: /menu, "menu", "robô", "oi"... (quando ele não está esperando um texto)
  if (/^\/menu/.test(texto) || (!estado.aguardando && bufferEdicao === null && /^(menu|rob[ôo]|bot|oi+|ol[áa]|e a[íi]|eai|bom dia|boa tarde|boa noite|voltar|in[íi]cio)(\b|$)/i.test(texto))) return menu(chat);
  if (/^\/selecao/.test(texto)) return selecao(chat);
  if (/^\/pedido/.test(texto)) return gerarPedido(chat);
  if (/^\/radar/.test(texto)) return rodadaRadar(chat);

  // edição colada como texto (o Telegram corta em pedaços de 4.096 caracteres): junta os pedaços
  if (texto.startsWith('=== EDIÇÃO ===') || bufferEdicao !== null) {
    bufferEdicao = (bufferEdicao ? bufferEdicao + '\n' : '') + texto;
    clearTimeout(timerEdicao);
    timerEdicao = setTimeout(async () => {
      const t = bufferEdicao;
      bufferEdicao = null;
      if (!t.includes('=== AGENDA ===')) return enviar(chat, 'Recebi a edição, mas parece incompleta (falta o bloco "=== AGENDA ==="). Cole o resto ou mande como arquivo.');
      await receberEdicao(chat, t);
    }, 8000);
    return;
  }

  const ag = estado.aguardando;
  if (ag === 'link') {
    const url = texto.match(/https?:\/\/\S+/)?.[0];
    if (!url) return enviar(chat, 'Mande o link da notícia (começando com http).');
    let titulo = url;
    try {
      const html = await baixar(url);
      titulo = limpar(html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] || html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || url);
    } catch {}
    const n = { id: estado.noticias.length + 1, titulo, resumo: '', fontes: [new URL(url).hostname.replace(/^www\./, '')], links: [{ fonte: new URL(url).hostname.replace(/^www\./, ''), link: url }], entra: true };
    n.editoria = editoriaDoItem({ titulo, resumo: '', tipo: 'nacional', editoriaFeed: 'geral' });
    estado.noticias.push(n);
    estado.aguardando = null;
    salvar();
    // 23/12: a lista vem por tipo, e a notícia posta à mão cai no bloco "o que mais indigna". Esse bloco pode nem
    // existir no dia (só aparece quando faltou pauta própria), então aqui ele é criado ou atualizado na hora,
    // senão a notícia entraria na edição sem botão para tirar.
    await mostrarBloco(chat, tipoDaNoticia(n));
    return enviar(chat, `✅ Adicionada em ${NOME_ED[n.editoria]}: <b>${esc(titulo)}</b>`, CONTROLE);
  }
  if (ag === 'obs') {
    estado.obs.push(texto);
    estado.aguardando = null;
    salvar();
    return enviar(chat, `📝 Observação anotada. Vai junto no pedido.`, CONTROLE);
  }
  if (ag === 'coluna-autor') {
    estado.colunaAutor = texto.replace(/^(por|de)\s+/i, '').trim();
    estado.colunaPartes = [];
    estado.aguardando = 'coluna-texto';
    salvar();
    return enviar(chat, `Agora cole a coluna de <b>${esc(estado.colunaAutor)}</b>.\n<b>A primeira linha é o título.</b> Se o Telegram dividir em várias mensagens, cole todas e depois toque em Terminei.`, botoes([['✅ Terminei de colar', 'colok'], ['Cancelar', 'colx']]));
  }
  if (ag === 'coluna-texto') {
    estado.colunaPartes.push(texto);
    salvar();
    return enviar(chat, `Recebi ${estado.colunaPartes.length} ${estado.colunaPartes.length === 1 ? 'parte' : 'partes'}. Tem mais? Cole. Se acabou, toque em Terminei.`, botoes([['✅ Terminei de colar', 'colok'], ['Cancelar', 'colx']]));
  }
}

async function aoArquivo(msg) {
  const chat = msg.chat.id;
  const doc = msg.document;
  if (!/\.(txt|md)$/i.test(doc.file_name || '')) return enviar(chat, 'Mande o arquivo de texto (.txt ou .md) que o Claude devolveu.');
  const f = await tg('getFile', { file_id: doc.file_id });
  const r = await fetch(`https://api.telegram.org/file/bot${TOKEN}/${f.file_path}`);
  await receberEdicao(chat, new TextDecoder('utf-8').decode(await r.arrayBuffer()));
}

async function aoBotao(q) {
  const chat = q.message.chat.id;
  const d = q.data;
  await tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
  if (d.startsWith('t:')) {
    const n = estado.noticias.find((x) => x.id === +d.slice(2));
    if (!n) return;
    n.entra = !n.entra;
    salvar();
    return tg('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: textoBloco(tipoDaNoticia(n)), parse_mode: 'HTML', reply_markup: tecladoBloco(tipoDaNoticia(n)) }).catch(() => {});
  }
  if (d === 'sel') return selecao(chat);
  if (d === 'addn') return (estado.aguardando = 'link'), salvar(), enviar(chat, 'Mande o <b>link</b> da notícia que você quer incluir.');
  if (d === 'obs') return (estado.aguardando = 'obs'), salvar(), enviar(chat, 'Escreva a observação para o Claude (ex.: "dar destaque ao Senado na capa").');
  if (d === 'addc') return (estado.aguardando = 'coluna-autor'), salvar(), enviar(chat, '✍️ De quem é a coluna? Escreva o <b>nome do colunista</b>.');
  if (d === 'colx') return (estado.aguardando = null), salvar(), enviar(chat, 'Coluna cancelada.');
  if (d === 'colok') {
    const texto = (estado.colunaPartes || []).join('\n').trim();
    if (!texto) return enviar(chat, 'Ainda não recebi o texto da coluna. Cole e depois toque em Terminei.');
    const [titulo, ...resto] = texto.split('\n');
    const corpo = resto.join('\n').trim().replace(/[—–]/g, ',');
    if (!corpo) return enviar(chat, 'Recebi só o título. Cole também o texto da coluna (a primeira linha é o título, o resto é o texto) e toque em Terminei.', botoes([['✅ Terminei de colar', 'colok'], ['Cancelar', 'colx']]));
    const primeira = (corpo.match(/^[^\n]*?[.!?](\s|$)/) || [corpo.slice(0, 160)])[0].trim();
    estado.colunas = estado.colunas.filter((c) => !(c.autor === estado.colunaAutor && c.titulo === titulo.trim()));
    estado.colunas.push({ autor: estado.colunaAutor, titulo: titulo.trim().replace(/^#+\s*/, ''), linhaFina: '', texto: corpo.replace(/\n{2,}/g, '\n\n').replace(/(?<!\n)\n(?!\n)/g, '\n\n'), quando: Date.now() });
    estado.aguardando = estado.edicaoBruta ? null : null;
    salvar();
    const palavras = corpo.split(/\s+/).length;
    await enviar(chat, `✅ Coluna de <b>${esc(estado.colunaAutor)}</b> guardada: “${esc(titulo.trim())}” (${palavras} palavras).`);
    // se a revista já foi montada nesta rodada, remonta com a coluna nova (sem passar pelo Claude de novo)
    if (estado.edicaoBruta && estado.noticias.length) return receberEdicao(chat, estado.edicaoBruta);
    return enviar(chat, resumoControle(), CONTROLE);
  }
  if (d === 'ped') return gerarPedido(chat);
  if (d === 'pedc') return gerarPedido(chat, { claude: true });
  if (d === 'auto') return revistaAutomatica(chat);
  if (d === 'menu' || d === 'cancelar') return menu(chat); // na nuvem o ⛔ Cancelar é tratado na Cloudflare
  if (d === 'pdf') {
    if (estado.ultimoPdfId) return tg('sendDocument', { chat_id: chat, document: estado.ultimoPdfId, caption: `📕 ${esc(estado.ultimoPdfNome || 'Última revista')}`, parse_mode: 'HTML', reply_markup: DEPOIS_PDF });
    if (!estado.ultimoPdf || !existsSync(estado.ultimoPdf)) return enviar(chat, 'Ainda não montei nenhuma revista nesta rodada.', VOLTAR);
    return enviarArquivo(chat, estado.ultimoPdf, `📕 ${esc(basename(estado.ultimoPdf, '.pdf'))}`, DEPOIS_PDF);
  }
  // edição colada em várias mensagens (a Cloudflare juntou os pedaços): monta a revista
  if (d === 'edok') {
    const texto = (estado.edicaoPartes || []).join('\n');
    estado.edicaoPartes = [];
    if (!texto.includes('=== EDIÇÃO ===')) return enviar(chat, 'Não achei a edição no que foi colado. Mande o arquivo que o Claude devolveu.', VOLTAR);
    return receberEdicao(chat, texto);
  }
  // coluna nova depois da revista pronta: monta de novo, sem passar pelo Claude
  if (d === 'remontar') return estado.edicaoBruta ? receberEdicao(chat, estado.edicaoBruta) : enviar(chat, 'Ainda não tenho a edição do Claude para montar.', VOLTAR);
  // ✂️ Tirar matérias: a Cloudflare guarda os títulos marcados em estado.tirar; aqui sai do texto e remonta
  if (d === 'tirok') {
    const tirar = new Set((estado.tirar || []).map((t) => t.trim()));
    if (!tirar.size || !estado.edicaoBruta) return enviar(chat, 'Nenhuma matéria marcada para tirar.', VOLTAR);
    const tituloDe = (b) => b.match(/^titulo:\s*(.*)$/m)?.[1]?.trim() || '';
    const [antes, ...blocos] = estado.edicaoBruta.split(/^(?==== MATÉRIA ===)/m);
    // o último bloco de matéria pode carregar a AGENDA junto: ela fica
    const ficam = blocos.flatMap((b) => {
      if (!tirar.has(tituloDe(b))) return [b];
      const ag = b.indexOf('=== AGENDA ===');
      return ag >= 0 ? [b.slice(ag)] : [];
    });
    const saiu = blocos.length - ficam.filter((b) => b.startsWith('=== MATÉRIA ===')).length;
    const colunasAntes = estado.colunas.length;
    estado.colunas = estado.colunas.filter((c) => !tirar.has(c.titulo.trim()));
    estado.tirar = [];
    const total = saiu + colunasAntes - estado.colunas.length;
    await enviar(chat, `✂️ Tirei ${total} ${total === 1 ? 'matéria' : 'matérias'}. Montando a revista de novo...`, CANCELAR);
    return receberEdicao(chat, antes + ficam.join(''));
  }
  if (d === 'insta') return postsInstagram(chat);
  if (d === 'radar') return rodadaRadar(chat);
  if (d.startsWith('rp:')) return postDoRadar(chat, +d.slice(3));
  if (d.startsWith('ep:')) return postDaEdicao(chat, +d.slice(3));
  if (d.startsWith('rq:')) return postDaRodadaRemota(chat, q, +d.slice(3));
  if (d === 'vp') return videosDoUltimoPost(chat).catch((e) => enviar(chat, `⚠️ Não consegui fazer o vídeo: ${esc(e.message.slice(0, 300))}`, VOLTAR));
  if (d.startsWith('lv:')) return videosDoRadar(chat, +d.slice(3)).catch((e) => enviar(chat, `⚠️ Não consegui fazer o vídeo: ${esc(e.message.slice(0, 300))}`, VOLTAR));
  if (d.startsWith('rv:')) return videosDaRodadaRemota(chat, q, +d.slice(3)).catch((e) => enviar(chat, `⚠️ Não consegui fazer o vídeo: ${esc(e.message.slice(0, 300))}`, VOLTAR));
  if (d === 'rc') return carrosselDoRadar(chat);
  if (d === 'pub') return publicarNoSite(chat);
  if (d === 'cor')
    return enviar(chat, '✏️ Peça a correção ao Claude, no mesmo chat da edição (ex.: "na matéria do Senado, troque o título para..."), e mande aqui o arquivo novo. A revista é montada de novo.\nPara trocar ou incluir coluna, use ✍️ Adicionar coluna.');
}

async function boasVindas(chat) {
  return enviar(
    chat,
    `🤖 <b>Robô da edição · versão de teste</b>\n\n` +
      `Às 21h (no teste, quando você tocar o botão) eu mando as notícias mais importantes do dia para você escolher. ` +
      `Você cola as colunas, gera o pedido, encaminha ao Claude e me manda a edição de volta. Eu monto a revista.\n` +
      `Às 8h, 13h e 20h mando o radar com os posts do Instagram prontos.\n\n` +
      `Para me chamar a qualquer hora, escreva <b>menu</b> (ou /menu).`,
    MENU,
  );
}

// ------------------------------------------------------------ laço principal

// quem é membro do grupo pode falar com o robô no privado (guardado por 1 hora)
const membros = new Map();
async function membroDoGrupo(id) {
  if (!id) return false;
  const c = membros.get(id);
  if (c && Date.now() - c.t < 3600e3) return c.ok;
  const r = await tg('getChatMember', { chat_id: CHATS[0], user_id: id }).catch(() => null);
  const ok = !!r && ['creator', 'administrator', 'member', 'restricted'].includes(r.status);
  membros.set(id, { ok, t: Date.now() });
  return ok;
}

async function principal() {
  if (!TOKEN) {
    console.log('Falta o token. Crie o arquivo testes/robo/.env com a linha TELEGRAM_TOKEN=... (o token do @BotFather).');
    process.exit(1);
  }
  const eu = await tg('getMe');
  // lista de comandos que aparece ao digitar "/" no Telegram
  await tg('setMyCommands', {
    commands: [
      { command: 'menu', description: 'Abrir o menu' },
      { command: 'radar', description: 'Radar agora, com posts do Instagram' },
      { command: 'selecao', description: 'Seleção do dia para a edição' },
      { command: 'pedido', description: 'Gerar o pedido para o Claude' },
    ],
  }).catch(() => {});
  console.log(`Robô @${eu.username} ligado. Conversas aceitas: ${CHATS.join(', ')}. Ctrl+C para desligar.`);
  for (const c of CHATS) await boasVindas(c).catch((e) => console.log(`Não consegui escrever em ${c}: ${e.message}`));
  // --radar: já faz uma rodada do radar com posts ao ligar (para testar os botões)
  if (process.argv.includes('--radar')) for (const c of CHATS) await rodadaRadar(c).catch((e) => console.log(`Radar: ${e.message}`));
  let offset = 0;
  for (;;) {
    await conferirAgenda(); // 8h, 13h e 20h: rodada do radar com posts
    let ups = [];
    try {
      ups = await tg('getUpdates', { offset, timeout: 30, allowed_updates: ['message', 'callback_query'] });
    } catch (e) {
      console.log('Telegram:', e.message);
      await new Promise((r) => setTimeout(r, 5000));
      continue;
    }
    for (const u of ups) {
      offset = u.update_id + 1;
      const chat = String(u.message?.chat.id ?? u.callback_query?.message.chat.id);
      // no privado: só quem é membro do grupo do robô
      const deQuem = u.message?.from?.id ?? u.callback_query?.from?.id;
      const privado = (u.message?.chat.type ?? u.callback_query?.message.chat.type) === 'private';
      if (!CHATS.includes(chat) && privado && (await membroDoGrupo(deQuem))) {
        // responde normalmente no privado
      } else if (!CHATS.includes(chat)) {
        console.log(`Ignorei mensagem da conversa ${chat} (não está em TELEGRAM_CHAT_ID).`);
        continue;
      }
      try {
        if (u.interno === 'fotos-ia') await fotosIA(u);
    else if (u.interno === 'edicao-arquivo') await edicaoDoGitHub(u);
    else if (u.callback_query) await aoBotao(u.callback_query);
        else if (u.message?.document) await aoArquivo(u.message);
        else if (u.message?.text) await aoTexto(u.message);
      } catch (e) {
        console.error(e);
        await enviar(chat, `⚠️ Erro: ${esc(e.message.slice(0, 300))}`).catch(() => {});
      }
    }
  }
}

// teste sem Telegram: seleção real + pedido real + monta a edição de exemplo de 17/11 com uma coluna colada
async function testeSeco() {
  const chat = 'seco';
  if (process.env.SECO_ARQUIVO) return edicaoDoGitHub({ arquivo: process.env.SECO_ARQUIVO });
  await selecao(chat);
  estado.noticias.forEach((n, i) => (n.entra = i % 5 !== 4)); // simula o Matheus tirando algumas
  estado.colunas = [
    {
      autor: 'Henrique Neves',
      titulo: 'Coluna de teste do robô',
      linhaFina: 'Texto curto só para conferir como a coluna colada no Telegram entra na revista.',
      texto: 'Texto curto só para conferir como a coluna colada no Telegram entra na revista.\n\nNa versão real, aqui vem a coluna inteira que o colunista mandou ao Matheus pelo WhatsApp e que ele colou no robô. O texto entra do jeito que o autor escreveu, sem passar pelo Claude.',
    },
  ];
  // a seleção do teste fica curta (2 notícias) para a montagem não demorar
  let k = 0;
  estado.noticias.forEach((n) => (n.entra = n.entra && k++ < Number(process.env.SECO_NOTICIAS || 6)));
  const pdf = await revistaAutomatica(chat);
  console.log(`\nPDF de teste: ${estado.ultimoPdf || pdf}`);
  if (process.env.SECO_INSTA) {
    const insta = await postsInstagram(chat);
    console.log(`\nInstagram de teste: ${insta.pasta}`);
  }
  writeFileSync(join(SAIDA, 'numero.json'), JSON.stringify({ ultimo: 7, data: '17/11/2026' })); // o teste não gasta número
  estado = novoEstado(); // o teste não deixa nada guardado para o robô de verdade
  salvar();
}

// NA NUVEM: trata UMA mensagem ou toque (que a Cloudflare mandou ao GitHub na variável UPDATE) e termina
async function umaAtualizacao() {
  const u = JSON.parse(process.env.UPDATE || '{}');
  const chat = String(u.message?.chat?.id ?? u.callback_query?.message?.chat?.id ?? CHATS[0]);
  // pedido feito fora do Telegram (ex.: pelo Claude, via Actions) sem conversa: usa a conversa padrão do robô
  if (u.callback_query && !u.callback_query.message) u.callback_query.message = { chat: { id: chat } };
  if (u.message && !u.message.chat) u.message.chat = { id: chat };
  await carregarNuvem();
  // edição automática: o erro sobe (o workflow avisa no Telegram e para)
  if (u.interno === 'auto-pedido' || u.interno === 'auto-publicar') {
    try {
      if (u.interno === 'auto-pedido') await autoPedido();
      else await autoPublicar(u);
    } finally {
      if (!u.ensaio) await salvarNuvem(); // o ensaio (prévia) não mexe na memória do robô
    }
    return;
  }
  try {
    if (u.interno === 'fotos-ia') await fotosIA(u);
    else if (u.interno === 'edicao-arquivo') await edicaoDoGitHub(u);
    else if (u.callback_query) await aoBotao(u.callback_query);
    else if (u.message?.document) await aoArquivo(u.message);
    else if (u.message?.text) await aoTexto(u.message);
  } catch (e) {
    console.error(e);
    await enviar(chat, `⚠️ Erro: ${esc(e.message.slice(0, 300))}`, VOLTAR).catch(() => {});
  }
  await salvarNuvem();
}

if (SECO) await testeSeco();
else if (NUVEM) await umaAtualizacao();
else await principal();
