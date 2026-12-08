// MENU DO MINUTO THE SUMMIT (robô @minutosummitbot): o Telegram manda cada mensagem e cada toque para cá.
// Botões: gerar o Minuto agora (com vídeo, ~4 min) ou só as notícias (sem vídeo, ~1 min). O trabalho é feito no
// GitHub (workflow minuto.yml), que manda tudo no Telegram. Além disso, ele roda sozinho todo dia às 6h.
//
// Segurança sem guardar senha aqui: a função responde o Telegram na própria resposta (não precisa do token do
// robô) e confere duas coisas pelo "resumo" (SHA-256), nunca pelo valor:
//  - o segredo que o Telegram manda em cada chamada (o workflow minuto-configurar.yml o tira do token do robô:
//    SHA-256 de "minuto-webhook|" + token; aqui fica só o resumo desse segredo, que o workflow mostra no log);
//  - a conversa do Henrique (só ele pode pedir).
// Para disparar o GitHub usa o GITHUB_TOKEN_ROBO que já existe no Cloudflare (o mesmo do robô da revista).

const REPO = 'Thesummitodos/the-summit';
const SEGREDO_SHA = '1079f9b700b7574611fc5b8ea96586bf7d66f63912d07b31aa91accea7cfa326';
const CHAT_SHA = 'ad1a3aa31bb28f8ebe4270e4faf23f5a2e23ce651432c3b4a4fada35830fb71f';
const MENU = {
  inline_keyboard: [
    [{ text: '🎬 Gerar o Minuto agora (com vídeo)', callback_data: 'gerar' }],
    [{ text: '📰 Só as notícias (sem vídeo, mais rápido)', callback_data: 'noticias' }],
  ],
};
const TEXTO_MENU = '⏱️ <b>Minuto The Summit</b>\nTodo dia às 6h eu mando sozinho as notícias e o vídeo. Quer agora?';

async function sha(s) {
  const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('');
}

export async function onRequestPost({ request, env }) {
  if ((await sha(request.headers.get('X-Telegram-Bot-Api-Secret-Token') || '')) !== SEGREDO_SHA) return new Response('não autorizado', { status: 403 });
  const u = await request.json().catch(() => ({}));
  const msg = u.message || u.callback_query?.message;
  const chat = msg?.chat?.id;
  if (!chat || (await sha(String(chat))) !== CHAT_SHA) return new Response('ok'); // outra pessoa: ignora
  const txt = (u.message?.text || '').trim().toLowerCase();
  // botão fixo "📋 Menu" do rodapé, /menu, /start ou qualquer texto: abre o menu
  const acao = u.callback_query?.data || txt.split(/[\s@]/)[0];
  const responder = (text) => Response.json({ method: 'sendMessage', chat_id: chat, text, parse_mode: 'HTML', reply_markup: MENU });

  const pedidos = { gerar: true, '/minuto': true, '/agora': true, '🎬': true, noticias: false, '/noticias': false };
  if (acao in pedidos) {
    const video = pedidos[acao];
    const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/minuto.yml/dispatches`, {
      method: 'POST',
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN_ROBO}`, accept: 'application/vnd.github+json', 'user-agent': 'minuto-the-summit', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { video: String(video), repetir: 'true' } }),
    });
    if (r.ok) return responder(video ? '⏳ Pedido feito! As notícias chegam em ~1 minuto e o vídeo em ~4.' : '⏳ Pedido feito! As notícias chegam em ~1 minuto.');
    const motivo = ((await r.json().catch(() => ({}))).message || '').slice(0, 200);
    const dica = r.status === 401 ? 'A chave GITHUB_TOKEN_ROBO da Cloudflare venceu ou foi apagada: gere outra.' : r.status === 403 || r.status === 404 ? 'A chave GITHUB_TOKEN_ROBO da Cloudflare não tem permissão de Actions neste repositório.' : 'Tente de novo daqui a pouco.';
    return responder(`❌ Não consegui chamar o GitHub (erro ${r.status}${motivo ? `: ${motivo}` : ''}). ${dica}\nEnquanto isso: GitHub → Actions → Minuto The Summit → Run workflow.`);
  }
  return responder(TEXTO_MENU);
}

export const onRequestGet = () => new Response('Minuto The Summit: menu do Telegram.');
