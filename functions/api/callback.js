// Recebe o retorno do GitHub, troca o código pelo token e entrega ao painel pela janela de login.
function pagina(status, conteudo) {
  const msg = `authorization:github:${status}:${JSON.stringify(conteudo)}`;
  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Entrando…</title></head><body><p>Concluindo o login…</p><script>
(function(){
  var msg = ${JSON.stringify(msg)};
  function recebe(e){ if (e.origin !== location.origin) return; window.opener.postMessage(msg, e.origin); window.removeEventListener('message', recebe); setTimeout(function(){ window.close(); }, 300); }
  if (!window.opener) { document.body.innerHTML = '<p>Volte para a aba do painel e tente entrar de novo.</p>'; return; }
  window.addEventListener('message', recebe, false);
  window.opener.postMessage('authorizing:github', location.origin);
})();
</script></body></html>`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const cookie = (request.headers.get('Cookie') || '').match(/(?:^|;\s*)cms_state=([^;]+)/);
  const html = { 'Content-Type': 'text/html; charset=utf-8', 'Set-Cookie': 'cms_state=; Path=/api; Max-Age=0' };
  if (!code || !state || !cookie || cookie[1] !== state) {
    return new Response(pagina('error', { message: 'Login inválido ou expirado. Tente de novo.' }), { status: 400, headers: html });
  }
  try {
    const r = await fetch('https://github.com/login/oauth/access_token', {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', 'User-Agent': 'the-summit-cms' },
      body: JSON.stringify({ client_id: env.GITHUB_CLIENT_ID, client_secret: env.GITHUB_CLIENT_SECRET, code, redirect_uri: `${url.origin}/api/callback` }),
    });
    const j = await r.json();
    if (!j.access_token) throw new Error(j.error_description || 'sem token');
    return new Response(pagina('success', { token: j.access_token, provider: 'github' }), { headers: html });
  } catch (e) {
    return new Response(pagina('error', { message: 'Não foi possível concluir o login com o GitHub.' }), { status: 500, headers: html });
  }
}
