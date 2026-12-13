// ROBÔ DO TELEGRAM NA NUVEM (24h, sem depender de computador ligado).
//
// O Telegram manda cada mensagem e cada toque para cá (webhook). Aqui:
//  - o que é simples responde na hora: Menu, ✅/❌ da seleção, colar coluna, link de notícia, observação,
//    PDF de novo, carrossel do último radar;
//  - o que dá trabalho (seleção do dia, pedido, montar a revista, posts, vídeos, radar) vai para o GitHub
//    (workflow robo.yml ou radar.yml), que faz e responde no grupo em 1 a 3 minutos.
// O que o robô lembra fica num Gist privado da conta da marca (estado.json, radar.json).
//
// Variáveis (segredos) no Cloudflare Pages: TELEGRAM_TOKEN, TELEGRAM_CHAT_ID, ROBO_SEGREDO (confere que quem
// chama é o Telegram), GITHUB_TOKEN_ROBO (dispara o GitHub e lê/grava o Gist), ROBO_GIST_ID.

const REPO = 'Thesummitodos/the-summit';
const NOME_ED = { politica: 'Brasil', economia: 'Economia e Mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const botoes = (...linhas) => ({ inline_keyboard: linhas.map((l) => l.map(([text, callback_data]) => ({ text, callback_data }))) });
const MENU = botoes(
  [['📡 Radar agora (com posts)', 'radar']],
  [['📰 Seleção do dia (edição)', 'sel'], ['✍️ Adicionar coluna', 'addc']],
  [['📕 Última revista (PDF)', 'pdf'], ['📱 Posts da última revista', 'insta']],
  [['🎠 Carrossel do último radar', 'rc']],
);
// depois da seleção: só fazer a revista (o robô escreve e monta sozinho), cancelar ou o menu
const CONTROLE = botoes([['🤖 Fazer a revista sozinho', 'auto']], [['📨 Gerar pedido para o Claude', 'ped']], [['⛔ Cancelar', 'cancelar']]);
// botão de parar: cancela o que o robô está fazendo no GitHub e volta ao menu
const CANCELAR = botoes([['⛔ Cancelar e voltar ao menu', 'cancelar']]);
const COLUNA = botoes([['✅ Terminei de colar', 'colok'], ['Cancelar', 'colx']]);
const DEPOIS_PDF = botoes([['🌐 Publicar no site', 'pub']], [['📱 Posts do Instagram', 'insta']], [['✂️ Tirar matérias', 'tir'], ['✍️ Adicionar coluna', 'addc']], [['✏️ Editar coluna inserida', 'edc']], [['✏️ Corrigir', 'cor']]);
// EDITAR COLUNA INSERIDA (pedido do Henrique, 30/11): escolhe a coluna, e aí cola de novo (substitui) ou apaga
const textoColuna = (c) => `✍️ <b>${esc(c.autor)}</b>\nTítulo: “${esc(c.titulo)}”\n\n<i>${esc((c.texto || '').slice(0, 280))}${(c.texto || '').length > 280 ? '…' : ''}</i>\n\nO que você quer fazer?`;
const tecladoColuna = (i) => botoes([['🔁 Colar de novo (substitui esta)', `er:${i}`]], [['🗑️ Apagar esta coluna', `ea:${i}`]], [['Voltar ao menu', 'menu']]);

// ✂️ Tirar matérias: lista as matérias da última revista (com a página); cada toque marca/desmarca na hora,
// e "Remontar" manda ao GitHub montar de novo sem as marcadas (bot/robo/robo.mjs, 'tirok')
function textoTirar(estado) {
  const ms = estado.edicaoResumo?.materias || [];
  const tirar = new Set(estado.tirar || []);
  return (
    `✂️ <b>Tirar matérias da Edição Nº ${esc(estado.edicaoResumo?.edicao?.numero || '')}</b>\n` +
    `Toque no número para marcar (✂️) o que sai. Depois toque em <b>Remontar</b>.\n\n` +
    ms.map((m, i) => `${tirar.has(m.titulo) ? '✂️' : '▫️'} <b>${i + 1}.</b> ${tirar.has(m.titulo) ? '<s>' : ''}${esc(m.titulo)}${tirar.has(m.titulo) ? '</s>' : ''} <i>(pág. ${m.pagina ?? '?'})</i>`).join('\n')
  );
}
function tecladoTirar(estado) {
  const ms = estado.edicaoResumo?.materias || [];
  const tirar = new Set(estado.tirar || []);
  const nums = ms.map((m, i) => ({ text: `${tirar.has(m.titulo) ? '✂️' : ''}${i + 1}`, callback_data: `x:${i}` }));
  const linhas = [];
  for (let i = 0; i < nums.length; i += 6) linhas.push(nums.slice(i, i + 6));
  linhas.push([{ text: `🛠️ Remontar sem as marcadas (${tirar.size})`, callback_data: 'tirok' }]);
  linhas.push([{ text: 'Desistir', callback_data: 'tirx' }]);
  return { inline_keyboard: linhas };
}
// toda resposta tem o botão 🏠 Menu (menos o próprio menu)
function comMenu(t) {
  if (!t) return { inline_keyboard: [[{ text: '🏠 Menu', callback_data: 'menu' }]] };
  const l = t.inline_keyboard || [];
  if (l.flat().some((b) => b.callback_data === 'menu' || b.callback_data === 'radar')) return t;
  return { ...t, inline_keyboard: [...l, [{ text: '🏠 Menu', callback_data: 'menu' }]] };
}
// o que vai para o GitHub (trabalho pesado)
const PESADOS = new Set(['sel', 'ped', 'auto', 'insta', 'vp', 'edok', 'remontar', 'igok']);
const PESADO_PREFIXO = /^(rq|rv|lv|rp|ep):/;
const AVISO = {
  igok: '📲 Postando no Instagram: carrossel e stories. Leva 3 a 8 minutos (as imagens vão antes para o site)...',
  pub: '🌐 Publicando a edição no site (matérias, fotos e PDF). Leva 1 a 2 minutos, depois a Cloudflare põe no ar...',
  sel: '🔎 Buscando as notícias mais importantes de hoje. A seleção chega em 1 a 2 minutos...',
  ped: '⏳ Montando o pedido para o Claude (lendo as reportagens). Chega em 1 a 3 minutos...',
  auto: '🤖 Fazendo a revista sozinho: leio as agências, escrevo as matérias e monto o PDF no visual novo. Chega em 4 a 6 minutos...',
  insta: '📱 Preparando o carrossel e os posts da revista. Chega em 1 a 2 minutos...',
  vp: '🎬 Fazendo os vídeos desta notícia. Chegam em 2 a 3 minutos...',
  edok: '🛠️ Recebi a edição. Montando a revista, chega em 2 a 4 minutos...',
  remontar: '🛠️ Montando a revista de novo com a coluna nova. Chega em 2 a 4 minutos...',
  tirok: '✂️ Tirando as matérias marcadas e montando a revista de novo. Chega em 2 a 4 minutos...',
  rq: '🖼️ Fazendo as 8 versões do post. Chegam em 1 a 2 minutos...',
  rp: '🖼️ Fazendo as 8 versões do post. Chegam em 1 a 2 minutos...',
  ep: '🖼️ Fazendo as 8 versões do post. Chegam em 1 a 2 minutos...',
  rv: '🎬 Fazendo o Plantão e o Entenda desta notícia. Chegam em 2 a 3 minutos...',
  lv: '🎬 Fazendo o Plantão e o Entenda desta notícia. Chegam em 2 a 3 minutos...',
};

export async function onRequestPost(context) {
  const { request } = context;
  // segredos sem espaço ou quebra de linha sobrando no fim (colados no terminal às vezes vêm com "\r\n")
  const env = Object.fromEntries(Object.entries(context.env).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]));
  if (!env.ROBO_SEGREDO || request.headers.get('X-Telegram-Bot-Api-Secret-Token') !== env.ROBO_SEGREDO) return new Response('não autorizado', { status: 403 });
  const u = await request.json().catch(() => null);
  if (!u) return new Response('ok');
  // responde logo ao Telegram e continua o trabalho em segundo plano
  context.waitUntil(tratar(u, env).catch((e) => console.log('robô:', e.stack || e.message)));
  return new Response('ok');
}
export const onRequestGet = () => new Response('Robô do The Summit: este endereço é só para o Telegram.');

// ------------------------------------------------------------ Telegram, GitHub e Gist

function telegram(env) {
  return async (metodo, params = {}) => {
    if (['sendMessage', 'editMessageText', 'sendDocument'].includes(metodo)) params = { ...params, reply_markup: comMenu(params.reply_markup) };
    const r = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_TOKEN}/${metodo}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(params) });
    const j = await r.json();
    if (!j.ok) throw new Error(`${metodo}: ${j.description}`);
    return j.result;
  };
}
const gh = (env, caminho, corpo, metodo) =>
  fetch(`https://api.github.com${caminho}`, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN_ROBO}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', ...(corpo ? { 'content-type': 'application/json' } : {}) },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
async function lerGist(env) {
  const r = await gh(env, `/gists/${env.ROBO_GIST_ID}`);
  if (!r.ok) throw new Error(`Gist ${r.status}`);
  const g = await r.json();
  const ler = async (f) => (!f ? null : f.truncated ? (await fetch(f.raw_url)).text() : f.content);
  return { estado: JSON.parse((await ler(g.files['estado.json'])) || '{}'), radar: JSON.parse((await ler(g.files['radar.json'])) || 'null') };
}
// grava só as partes do estado que esta resposta mudou (o GitHub pode estar gravando outras ao mesmo tempo)
async function gravarEstado(env, novo, chaves) {
  const { estado } = await lerGist(env);
  for (const k of chaves) estado[k] = novo[k];
  const r = await gh(env, `/gists/${env.ROBO_GIST_ID}`, { files: { 'estado.json': { content: JSON.stringify(estado) } } }, 'PATCH');
  if (!r.ok) throw new Error(`Gist (gravar) ${r.status}`);
}
// manda o trabalho pesado ao GitHub, com só o necessário da mensagem
async function despachar(env, u) {
  const q = u.callback_query;
  const m = u.message;
  const enxuto = q
    ? { callback_query: { id: q.id, data: q.data, from: { id: q.from?.id }, message: { message_id: q.message?.message_id, chat: { id: q.message?.chat?.id, type: q.message?.chat?.type }, document: q.message?.document ? { file_id: q.message.document.file_id, file_name: q.message.document.file_name } : undefined } } }
    : { message: { message_id: m.message_id, chat: { id: m.chat.id, type: m.chat.type }, from: { id: m.from?.id }, text: m.text, document: m.document ? { file_id: m.document.file_id, file_name: m.document.file_name } : undefined } };
  const r = await gh(env, `/repos/${REPO}/actions/workflows/robo.yml/dispatches`, { ref: 'main', inputs: { update: JSON.stringify(enxuto) } });
  if (!r.ok) throw new Error(`GitHub não aceitou (${r.status}): ${(await r.text()).slice(0, 200)}`);
}

// ⛔ Cancelar: para as rodadas do robô e do radar que estão rodando ou na fila do GitHub, limpa o que o robô
// estava esperando (coluna pela metade, link...) e mostra o menu
async function cancelarTudo(env, enviar, menu) {
  let paradas = 0;
  for (const wf of ['robo.yml', 'radar.yml'])
    for (const status of ['in_progress', 'queued', 'waiting', 'requested', 'pending']) {
      const r = await gh(env, `/repos/${REPO}/actions/workflows/${wf}/runs?status=${status}&per_page=20`);
      if (!r.ok) continue;
      for (const run of (await r.json()).workflow_runs || []) {
        const c = await gh(env, `/repos/${REPO}/actions/runs/${run.id}/cancel`, {}, 'POST');
        if (c.ok || c.status === 202) paradas++;
      }
    }
  try {
    const { estado } = await lerGist(env);
    estado.aguardando = null;
    estado.colunaPartes = [];
    estado.edicaoPartes = [];
    await gravarEstado(env, estado, ['aguardando', 'colunaPartes', 'edicaoPartes']);
  } catch {}
  await enviar(paradas ? `⛔ Parei. ${paradas === 1 ? 'A tarefa foi cancelada' : `${paradas} tarefas foram canceladas`}; nada do que estava sendo feito vai chegar.` : '⛔ Não tinha nada rodando agora. Voltei ao menu.');
  return menu();
}

// ------------------------------------------------------------ seleção do dia (texto e botões de cada editoria)

function textoEditoria(estado, e) {
  const lista = (estado.noticias || []).filter((n) => n.editoria === e);
  return (
    `<b>${NOME_ED[e].toUpperCase()}</b>\n\n` +
    lista
      .map((n) => `${n.entra ? '✅' : '❌'} <b>${n.id}.</b> ${n.entra ? '' : '<s>'}${esc(n.titulo)}${n.entra ? '' : '</s>'}\n<i>${n.fontes.length} ${n.fontes.length === 1 ? 'veículo' : 'veículos'}: ${esc(n.fontes.slice(0, 4).join(', '))}</i>`)
      .join('\n\n')
  );
}
const tecladoEditoria = (estado, e) => ({ inline_keyboard: [(estado.noticias || []).filter((n) => n.editoria === e).map((n) => ({ text: `${n.entra ? '✅' : '❌'} ${n.id}`, callback_data: `t:${n.id}` }))] });
function resumoControle(estado) {
  const entram = (estado.noticias || []).filter((n) => n.entra).length;
  const colunas = estado.colunas || [];
  return (
    `<b>Resumo</b>\n${entram} notícias entram.\n` +
    `Colunas: ${colunas.length ? `\n${colunas.map((c) => `• ${esc(c.autor)}: “${esc(c.titulo)}”`).join('\n')}` : 'nenhuma ainda.'}\n` +
    ((estado.obs || []).length ? `Observações: ${estado.obs.length}\n` : '') +
    `\nQuando estiver tudo certo, toque em <b>🤖 Fazer a revista sozinho</b> (ou em <b>📨 Gerar pedido</b>, para o Claude escrever).`
  );
}
// editoria de uma notícia adicionada por link (pelas palavras do título)
function editoriaDe(t) {
  const s = t.toLowerCase();
  if (/d[óo]lar|bolsa|ibovespa|juros|selic|infla|pib|mercado|empresa|a[çc][õo]es|economia/.test(s)) return 'economia';
  if (/\bstf\b|supremo|tribunal|justi[çc]a|\bstj\b|\btse\b|ministro .* vota|julgamento/.test(s)) return 'direito';
  if (/\brio\b|carioca|niter[óo]i|cavaliere|castro/.test(s)) return 'rio';
  if (/papa|vaticano|igreja|le[ãa]o xiv|religi/.test(s)) return 'religiao';
  if (/trump|eua|china|r[úu]ssia|ucr[âa]nia|israel|gaza|europa|guerra|internacional/.test(s)) return 'mundo';
  return 'politica';
}

// ------------------------------------------------------------ principal

async function tratar(u, env) {
  const tg = telegram(env);
  const q = u.callback_query;
  const msg = u.message;
  const chatObj = q?.message?.chat || msg?.chat;
  if (!chatObj) return;
  const chat = String(chatObj.id);
  const grupos = String(env.TELEGRAM_CHAT_ID || '').split(',').map((s) => s.trim());
  // só o grupo do robô, ou o privado de quem é membro do grupo
  if (!grupos.includes(chat)) {
    if (chatObj.type !== 'private') return;
    const quem = q?.from?.id || msg?.from?.id;
    const r = await tg('getChatMember', { chat_id: grupos[0], user_id: quem }).catch(() => null);
    if (!r || !['creator', 'administrator', 'member', 'restricted'].includes(r.status)) return;
  }
  const enviar = (texto, teclado) => tg('sendMessage', { chat_id: chat, text: texto, parse_mode: 'HTML', link_preview_options: { is_disabled: true }, ...(teclado ? { reply_markup: teclado } : {}) });
  const menu = () => enviar('🏠 <b>Menu</b> · o que você quer fazer agora?', MENU);
  const pesado = async (chave, update = u) => {
    await enviar(AVISO[chave] || '⏳ Já estou fazendo. Chega em 1 a 3 minutos...', CANCELAR);
    await despachar(env, update);
  };

  // ---------- toques nos botões
  if (q) {
    const d = q.data || '';
    await tg('answerCallbackQuery', { callback_query_id: q.id }).catch(() => {});
    if (d === 'menu') return menu();
    if (d === 'cancelar') return cancelarTudo(env, enviar, menu);
    if (d === 'radar') {
      const r = await gh(env, `/repos/${REPO}/actions/workflows/radar.yml/dispatches`, { ref: 'main', inputs: { hoje: true } });
      if (!r.ok) throw new Error(`GitHub não aceitou o radar (${r.status})`);
      return enviar('📡 Rodando o radar agora: a lista, o carrossel, os posts e os vídeos chegam em 3 a 5 minutos.', CANCELAR);
    }
    if (PESADOS.has(d)) return pesado(d);
    if (PESADO_PREFIXO.test(d)) return pesado(d.slice(0, 2));
    if (d === 'igp') return enviar('📲 Postar o carrossel da última revista e os stories no @thesummitodos agora?', { inline_keyboard: [[{ text: '✅ Sim, postar', callback_data: 'igok' }], [{ text: '❌ Não', callback_data: 'menu' }]] });
    if (d === 'pub') return pesado('pub'); // o robô do GitHub publica no site (bot/robo/publicar.mjs)
    if (d === 'cor') return enviar('✏️ Peça a correção ao Claude, no mesmo chat da edição (ex.: "na matéria do Senado, troque o título para..."), e mande aqui o arquivo novo. A revista é montada de novo.\nPara trocar ou incluir coluna, use ✍️ Adicionar coluna.');

    const { estado, radar } = await lerGist(env);
    if (d.startsWith('t:')) {
      const n = (estado.noticias || []).find((x) => x.id === +d.slice(2));
      if (!n) return;
      n.entra = !n.entra;
      await gravarEstado(env, estado, ['noticias']);
      return tg('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: textoEditoria(estado, n.editoria), parse_mode: 'HTML', reply_markup: tecladoEditoria(estado, n.editoria) }).catch(() => {});
    }
    if (d === 'tir') {
      if (!(estado.edicaoResumo?.materias || []).length) return enviar('Ainda não tenho revista montada para tirar matérias.');
      estado.tirar = [];
      await gravarEstado(env, estado, ['tirar']);
      return enviar(textoTirar(estado), tecladoTirar(estado));
    }
    if (d.startsWith('x:')) {
      const m = (estado.edicaoResumo?.materias || [])[+d.slice(2)];
      if (!m) return;
      const tirar = new Set(estado.tirar || []);
      tirar.has(m.titulo) ? tirar.delete(m.titulo) : tirar.add(m.titulo);
      estado.tirar = [...tirar];
      await gravarEstado(env, estado, ['tirar']);
      return tg('editMessageText', { chat_id: chat, message_id: q.message.message_id, text: textoTirar(estado), parse_mode: 'HTML', reply_markup: tecladoTirar(estado) }).catch(() => {});
    }
    if (d === 'tirx') return (estado.tirar = []), await gravarEstado(env, estado, ['tirar']), enviar('Tudo bem, a revista fica como está.', DEPOIS_PDF);
    if (d === 'tirok') {
      if (!(estado.tirar || []).length) return enviar('Nenhuma matéria marcada. Toque nos números para marcar o que sai.', tecladoTirar(estado));
      if ((estado.tirar || []).length >= (estado.edicaoResumo?.materias || []).length) return enviar('Não dá para tirar todas as matérias. Desmarque pelo menos uma.', tecladoTirar(estado));
      return pesado('tirok');
    }
    if (d === 'addn') return (estado.aguardando = 'link'), await gravarEstado(env, estado, ['aguardando']), enviar('Mande o <b>link</b> da notícia que você quer incluir.');
    if (d === 'obs') return (estado.aguardando = 'obs'), await gravarEstado(env, estado, ['aguardando']), enviar('Escreva a observação para o Claude (ex.: "dar destaque ao Senado na capa").');
    if (d === 'addc') return (estado.aguardando = 'coluna-autor'), await gravarEstado(env, estado, ['aguardando']), enviar('✍️ De quem é a coluna? Escreva o <b>nome do colunista</b>.');
    if (d === 'colx') return (estado.aguardando = null), (estado.colunaTrocar = null), await gravarEstado(env, estado, ['aguardando', 'colunaTrocar']), enviar('Coluna cancelada. A que estava guardada continua igual.');
    if (d === 'edc') {
      const cols = estado.colunas || [];
      if (!cols.length) return enviar('Ainda não tem coluna inserida nesta edição. Use ✍️ Adicionar coluna.', CONTROLE);
      if (cols.length === 1) return enviar(textoColuna(cols[0]), tecladoColuna(0));
      return enviar('Qual coluna você quer editar?', { inline_keyboard: [...cols.map((c, i) => [{ text: `${c.autor}: ${c.titulo}`.slice(0, 60), callback_data: `ec:${i}` }]), [{ text: 'Voltar ao menu', callback_data: 'menu' }]] });
    }
    if (/^e[cra]:\d+$/.test(d)) {
      const i = +d.slice(3);
      const c = (estado.colunas || [])[i];
      if (!c) return enviar('Não achei essa coluna (a lista mudou). Toque de novo em ✏️ Editar coluna inserida.');
      if (d.startsWith('ec:')) return enviar(textoColuna(c), tecladoColuna(i));
      if (d.startsWith('er:')) {
        estado.colunaAutor = c.autor;
        estado.colunaTrocar = c.quando || `${c.autor}|${c.titulo}`;
        estado.colunaPartes = [];
        estado.aguardando = 'coluna-texto';
        await gravarEstado(env, estado, ['colunaAutor', 'colunaTrocar', 'colunaPartes', 'aguardando']);
        return enviar(`Cole a coluna de <b>${esc(c.autor)}</b> de novo, já corrigida.\n<b>A primeira linha é o título.</b> Ela vai substituir “${esc(c.titulo)}”. Se o Telegram dividir em várias mensagens, cole todas e depois toque em Terminei.`, COLUNA);
      }
      // apagar
      estado.colunas = estado.colunas.filter((_, k) => k !== i);
      await gravarEstado(env, estado, ['colunas']);
      await enviar(`🗑️ Coluna de <b>${esc(c.autor)}</b> (“${esc(c.titulo)}”) apagada.`);
      if (estado.edicaoBruta && (estado.noticias || []).length) return pesado('remontar', { callback_query: { ...q, data: 'remontar' } });
      return enviar(resumoControle(estado), CONTROLE);
    }
    if (d === 'colok') {
      const texto = (estado.colunaPartes || []).join('\n').trim();
      if (!texto) return enviar('Ainda não recebi o texto da coluna. Cole e depois toque em Terminei.', COLUNA);
      const [titulo, ...resto] = texto.split('\n');
      const corpo = resto.join('\n').trim().replace(/[—–]/g, ',');
      if (!corpo) return enviar('Recebi só o título. Cole também o texto da coluna (a primeira linha é o título, o resto é o texto) e toque em Terminei.', COLUNA);
      const tit = titulo.trim().replace(/^#+\s*/, '');
      // editando uma coluna inserida: sai a antiga (mesmo que o título tenha mudado)
      const trocar = estado.colunaTrocar;
      estado.colunas = (estado.colunas || []).filter((c) => !(c.autor === estado.colunaAutor && c.titulo === tit) && !(trocar && (c.quando === trocar || `${c.autor}|${c.titulo}` === trocar)));
      estado.colunaTrocar = null;
      estado.colunas.push({ autor: estado.colunaAutor, titulo: tit, linhaFina: '', texto: corpo.replace(/\n{2,}/g, '\n\n').replace(/(?<!\n)\n(?!\n)/g, '\n\n'), quando: Date.now() });
      estado.aguardando = null;
      estado.colunaPartes = [];
      await gravarEstado(env, estado, ['colunas', 'aguardando', 'colunaPartes', 'colunaTrocar']);
      await enviar(`✅ Coluna de <b>${esc(estado.colunaAutor)}</b> ${trocar ? 'substituída' : 'guardada'}: “${esc(tit)}” (${corpo.split(/\s+/).length} palavras).\nSaiu errado? Toque em ✏️ Editar coluna inserida.`);
      // revista já montada: monta de novo com a coluna (sem passar pelo Claude)
      if (estado.edicaoBruta && (estado.noticias || []).length) return pesado('remontar', { callback_query: { ...q, data: 'remontar' } });
      return enviar(resumoControle(estado), CONTROLE);
    }
    if (d === 'pdf') {
      if (!estado.ultimoPdfId) return enviar('Ainda não tenho revista montada. Faça a seleção do dia e mande a edição do Claude.');
      return tg('sendDocument', { chat_id: chat, document: estado.ultimoPdfId, caption: `📕 ${esc(estado.ultimoPdfNome || 'Última revista')}`, parse_mode: 'HTML', reply_markup: DEPOIS_PDF });
    }
    if (d === 'rc') {
      if (!radar?.album?.length) return enviar('Ainda não tenho carrossel guardado. Toque em 📡 Radar agora.');
      await tg('copyMessages', { chat_id: chat, from_chat_id: radar.chat, message_ids: radar.album });
      if (radar.legenda) await enviar(`🎠 <b>Legenda do carrossel</b> (${esc(radar.quando || '')}):\n\n${esc(radar.legenda)}`);
      return;
    }
    return;
  }

  // ---------- arquivo (a edição que o Claude devolveu)
  if (msg?.document) {
    if (!/\.(txt|md)$/i.test(msg.document.file_name || '')) return enviar('Mande o arquivo de texto (.txt ou .md) que o Claude devolveu.');
    return pesado('edok', u);
  }

  // ---------- texto
  const texto = (msg?.text || '').trim();
  if (!texto) return;
  if (/^\/(start|ajuda|menu)/.test(texto)) return menu();
  if (/^\/radar/.test(texto)) return tratar({ callback_query: { id: '0', data: 'radar', message: msg, from: msg.from } }, env);
  if (/^\/selecao/.test(texto)) return pesado('sel', { callback_query: { id: '0', data: 'sel', message: msg, from: msg.from } });
  if (/^\/pedido/.test(texto)) return pesado('ped', { callback_query: { id: '0', data: 'ped', message: msg, from: msg.from } });

  const { estado } = await lerGist(env);
  const ag = estado.aguardando;
  // edição colada como texto (o Telegram corta em pedaços): junta e espera o "Terminei"
  if (texto.startsWith('=== EDIÇÃO ===') || ag === 'edicao-texto' || (ag === 'edicao' && texto.length > 800)) {
    estado.edicaoPartes = texto.startsWith('=== EDIÇÃO ===') ? [texto] : [...(estado.edicaoPartes || []), texto];
    estado.aguardando = 'edicao-texto';
    await gravarEstado(env, estado, ['edicaoPartes', 'aguardando']);
    return enviar(`Recebi ${estado.edicaoPartes.length} ${estado.edicaoPartes.length === 1 ? 'parte' : 'partes'} da edição. Tem mais? Cole. Se acabou, toque em Terminei.`, botoes([['✅ Terminei de colar a edição', 'edok']]));
  }
  if (!ag && /^(menu|rob[ôo]|bot|oi+|ol[áa]|e a[íi]|eai|bom dia|boa tarde|boa noite|voltar|in[íi]cio)(\b|$)/i.test(texto)) return menu();
  if (ag === 'link') {
    const url = texto.match(/https?:\/\/\S+/)?.[0];
    if (!url) return enviar('Mande o link da notícia (começando com http).');
    let titulo = url;
    try {
      const html = (await (await fetch(url, { headers: { 'user-agent': 'Mozilla/5.0 (TheSummitRobo)' } })).text()).slice(0, 80000);
      titulo = (html.match(/<meta[^>]+property=["']og:title["'][^>]+content=["']([^"']+)/i)?.[1] || html.match(/<title>([\s\S]*?)<\/title>/i)?.[1] || url).replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;/g, "'").replace(/\s+/g, ' ').trim();
    } catch {}
    const host = new URL(url).hostname.replace(/^www\./, '');
    const noticias = estado.noticias || [];
    const n = { id: Math.max(0, ...noticias.map((x) => x.id)) + 1, editoria: editoriaDe(titulo), titulo, resumo: '', fontes: [host], links: [{ fonte: host, link: url }], entra: true };
    estado.noticias = [...noticias, n];
    estado.aguardando = null;
    await gravarEstado(env, estado, ['noticias', 'aguardando']);
    return enviar(`✅ Adicionada em ${NOME_ED[n.editoria]}: <b>${esc(titulo)}</b>`, CONTROLE);
  }
  if (ag === 'obs') {
    estado.obs = [...(estado.obs || []), texto];
    estado.aguardando = null;
    await gravarEstado(env, estado, ['obs', 'aguardando']);
    return enviar('📝 Observação anotada. Vai junto no pedido.', CONTROLE);
  }
  if (ag === 'coluna-autor') {
    estado.colunaAutor = texto.replace(/^(por|de)\s+/i, '').trim();
    estado.colunaPartes = [];
    estado.aguardando = 'coluna-texto';
    await gravarEstado(env, estado, ['colunaAutor', 'colunaPartes', 'aguardando']);
    return enviar(`Agora cole a coluna de <b>${esc(estado.colunaAutor)}</b>.\n<b>A primeira linha é o título.</b> Se o Telegram dividir em várias mensagens, cole todas e depois toque em Terminei.`, COLUNA);
  }
  if (ag === 'coluna-texto') {
    estado.colunaPartes = [...(estado.colunaPartes || []), texto];
    await gravarEstado(env, estado, ['colunaPartes']);
    return enviar(`Recebi ${estado.colunaPartes.length} ${estado.colunaPartes.length === 1 ? 'parte' : 'partes'}. Tem mais? Cole. Se acabou, toque em Terminei.`, COLUNA);
  }
}
