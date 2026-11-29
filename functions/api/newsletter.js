// Cloudflare Pages Function: /api/newsletter (inscrição na newsletter, sem formulário do Brevo)
// Recebe o e-mail da caixinha do site e pede ao Brevo para mandar o e-mail de confirmação (double opt-in):
// a pessoa só entra na lista depois de clicar no link (LGPD, e evita inscrição de e-mail alheio).
// Variáveis no Cloudflare Pages: BREVO_API_KEY (segredo), BREVO_LISTA, BREVO_DOI_TEMPLATE
// (as duas últimas o configurador bot/newsletter/configurar-brevo.mjs descobre).

const SITE = 'https://thesummitbrasil.com.br';
const EMAIL = /^[^\s@<>()",;:]{1,64}@[a-z0-9.-]{1,190}\.[a-z]{2,24}$/i;

const json = (obj, status = 200) => new Response(JSON.stringify(obj), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

export async function onRequestPost({ request, env }) {
  let dados = {};
  try {
    const tipo = request.headers.get('content-type') || '';
    dados = tipo.includes('application/json') ? await request.json() : Object.fromEntries(await request.formData());
  } catch {}
  const email = String(dados.email || dados.EMAIL || '').trim().toLowerCase();
  // campo escondido: gente não vê nem preenche; robô de spam preenche
  if (dados.site_url) return json({ ok: true });
  if (!EMAIL.test(email)) return json({ ok: false, erro: 'Confira o e-mail: parece que falta alguma coisa.' }, 400);
  const pronto = { ok: true, msg: `Quase lá! Em instantes chega um e-mail em ${email}. Clique no link dele para confirmar.` };
  // sem a chave do Brevo aqui na Cloudflare: o GitHub (que tem a chave) faz a inscrição
  // (mesma chave que o robô do Telegram usa para chamar os workflows; repositório privado, só a equipe vê)
  if (!env.BREVO_API_KEY) {
    if (!env.GITHUB_TOKEN_ROBO) return json({ ok: false, erro: 'A newsletter ainda está sendo ligada. Tente de novo em breve.' });
    const r = await fetch('https://api.github.com/repos/Thesummitodos/the-summit/actions/workflows/inscricao-newsletter.yml/dispatches', {
      method: 'POST',
      headers: { authorization: `Bearer ${env.GITHUB_TOKEN_ROBO}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-site', 'content-type': 'application/json' },
      body: JSON.stringify({ ref: 'main', inputs: { email } }),
    });
    if (r.ok || r.status === 204) return json(pronto);
    const t = (await r.text()).slice(0, 200);
    console.log('GitHub recusou a inscrição:', r.status, t);
    return json({ ok: false, erro: 'Não conseguimos inscrever agora. Tente de novo daqui a pouco.', detalhe: `GitHub ${r.status}` });
  }
  if (!env.BREVO_LISTA || !env.BREVO_DOI_TEMPLATE) return json({ ok: false, erro: 'A newsletter ainda está sendo ligada. Tente de novo em breve.' }, 503);

  const r = await fetch('https://api.brevo.com/v3/contacts/doubleOptinConfirmation', {
    method: 'POST',
    headers: { 'api-key': env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      email,
      includeListIds: [Number(env.BREVO_LISTA)],
      templateId: Number(env.BREVO_DOI_TEMPLATE),
      redirectionUrl: `${SITE}/?newsletter=confirmada`,
    }),
  });
  // já inscrito: o Brevo responde erro, mas para a pessoa está tudo certo
  if (r.ok || r.status === 204) return json({ ok: true, msg: `Quase lá! Mandamos um e-mail para ${email}. Clique no link dele para confirmar.` });
  const t = await r.text();
  if (/already|duplicate|exist/i.test(t)) return json({ ok: true, msg: 'Esse e-mail já está inscrito. Obrigado!' });
  console.log('Brevo recusou a inscrição:', r.status, t.slice(0, 300));
  return json({ ok: false, erro: 'Não conseguimos inscrever agora. Tente de novo daqui a pouco.' });
}

export async function onRequestGet() {
  return Response.redirect(`${SITE}/#newsletter`, 302);
}
