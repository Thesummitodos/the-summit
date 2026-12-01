// CONFIGURADOR DO BREVO (roda uma vez, pelo GitHub: Actions → Configurar Brevo → Run workflow).
// Usa só a chave BREVO_API_KEY e deixa pronto o que dá para fazer pela API:
//   1. confere a conta;
//   2. cadastra o domínio thesummitbrasil.com.br e mostra os registros DNS para autenticar (e tenta autenticar);
//   3. cria o remetente newsletter@thesummitbrasil.com.br;
//   4. cria a pasta e a lista "Newsletter The Summit";
//   5. cria o e-mail de confirmação da inscrição (double opt-in).
// No fim, escreve os números (lista e modelo) que vão para os secrets. Pode rodar de novo sem duplicar nada.
const KEY = process.env.BREVO_API_KEY;
if (!KEY) { console.log('Falta o secret BREVO_API_KEY.'); process.exit(1); }
const DOMINIO = 'thesummitbrasil.com.br';
const REMETENTE = process.env.NEWSLETTER_REMETENTE || `newsletter@${DOMINIO}`;
const LISTA = 'Newsletter The Summit';
const MODELO = 'Confirmação da newsletter The Summit';

async function api(caminho, corpo, metodo) {
  const r = await fetch(`https://api.brevo.com/v3${caminho}`, {
    method: metodo || (corpo ? 'POST' : 'GET'),
    headers: { 'api-key': KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const t = await r.text();
  let j = {};
  try { j = t ? JSON.parse(t) : {}; } catch { j = { texto: t }; }
  if (!r.ok) { const e = new Error(`${metodo || (corpo ? 'POST' : 'GET')} ${caminho}: HTTP ${r.status} ${t.slice(0, 300)}`); e.status = r.status; e.j = j; throw e; }
  return j;
}
const passo = (n, s) => console.log(`\n=== ${n}. ${s}`);
const saida = {};

// 1
passo(1, 'Conta');
try {
  const c = await api('/account');
  console.log(`Conta: ${c.companyName || '(sem nome)'} · plano: ${(c.plan || []).map((p) => `${p.type} (${p.credits ?? '?'} créditos)`).join(', ')}`);
} catch (e) {
  console.log(e.message);
  if (e.status === 401) console.log('\n>>> A chave foi recusada. Se a mensagem fala de IP não autorizado: Brevo → Security → Authorised IPs → desativar o bloqueio (o GitHub e a Cloudflare usam IPs que mudam).');
  process.exit(1);
}

// 2
passo(2, `Domínio ${DOMINIO}`);
let autenticado = false;
try {
  let d;
  try { d = await api(`/senders/domains/${DOMINIO}`); } catch (e) { if (e.status !== 404) throw e; d = await api('/senders/domains', { name: DOMINIO }); console.log('Domínio cadastrado no Brevo.'); }
  if (!d.authenticated) { try { await api(`/senders/domains/${DOMINIO}/authenticate`, null, 'PUT'); } catch {} d = await api(`/senders/domains/${DOMINIO}`); }
  autenticado = !!d.authenticated;
  console.log(autenticado ? 'Domínio AUTENTICADO. ✅' : 'Domínio ainda NÃO autenticado. Registros DNS para pôr na Cloudflare (DNS → Records → Add record):');
  const regs = d.dns_records || {};
  for (const [nome, x] of Object.entries(regs)) {
    if (!x || typeof x !== 'object') continue;
    console.log(`  - [${x.status ? 'ok' : 'FALTA'}] ${nome}: tipo ${x.type} · nome ${x.host_name || '@'} · valor ${x.value}`);
  }
  saida.dominio = autenticado ? 'autenticado' : 'falta DNS';
} catch (e) { console.log('Não consegui ver o domínio:', e.message); }

// 3
passo(3, `Remetente ${REMETENTE}`);
try {
  const s = await api('/senders');
  let r = (s.senders || []).find((x) => x.email.toLowerCase() === REMETENTE.toLowerCase());
  if (!r) { r = await api('/senders', { name: 'The Summit', email: REMETENTE }); console.log('Remetente criado.'); }
  const ativo = r.active ?? (s.senders || []).find((x) => x.email === REMETENTE)?.active;
  console.log(`Remetente: ${REMETENTE} · ${ativo ? 'ATIVO ✅' : 'ainda inativo (fica ativo quando o domínio for autenticado)'}`);
  saida.remetente = REMETENTE;
} catch (e) { console.log('Não consegui criar o remetente:', e.message); }

// 4
passo(4, `Lista "${LISTA}"`);
try {
  const ls = await api('/contacts/lists?limit=50');
  let l = (ls.lists || []).find((x) => x.name === LISTA);
  if (!l) {
    const fs = await api('/contacts/folders?limit=50');
    let f = (fs.folders || []).find((x) => x.name === 'The Summit') || (fs.folders || [])[0];
    if (!f) f = await api('/contacts/folders', { name: 'The Summit' });
    l = await api('/contacts/lists', { name: LISTA, folderId: f.id });
    console.log('Lista criada.');
  }
  console.log(`Lista: ${LISTA} · número ${l.id} · ${l.totalSubscribers ?? l.uniqueSubscribers ?? 0} inscritos`);
  saida.BREVO_LISTA = l.id;
} catch (e) { console.log('Não consegui criar a lista:', e.message); }

// 5
passo(5, 'E-mail de confirmação da inscrição (double opt-in)');
const htmlConfirma = `<!doctype html><html lang="pt-BR"><body style="margin:0;background:#F2EEE7">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F2EEE7"><tr><td align="center" style="padding:24px 10px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="width:100%;max-width:560px;background:#fff;border:1px solid #d9d2c5">
<tr><td style="background:#191612;padding:22px;text-align:center"><img src="https://thesummitbrasil.com.br/uploads/marca/logo-nome.png" width="260" alt="The Summit" style="display:block;margin:0 auto;width:260px;max-width:80%;height:auto;border:0"></td></tr>
<tr><td style="padding:30px 30px 10px;font:17px/1.6 Georgia,serif;color:#191612">
<p style="margin:0 0 14px"><b style="font-size:22px">Falta um clique!</b></p>
<p style="margin:0 0 14px">Recebemos o seu pedido para receber a newsletter do The Summit: todo dia às 6h, o resumão da edição, as cotações e o link da revista completa.</p>
<p style="margin:0 0 22px">Para confirmar que este e-mail é seu, toque no botão:</p>
<p style="margin:0 0 26px;text-align:center"><a href="{{ doubleoptin }}" style="display:inline-block;background:#E2A23B;color:#191612;font:700 15px/1 Arial,sans-serif;letter-spacing:.08em;text-transform:uppercase;text-decoration:none;padding:16px 26px">Confirmar inscrição</a></p>
<p style="margin:0 0 14px;font-size:14px;color:#5E574F">Se não foi você, é só ignorar este e-mail: sem a confirmação, você não entra na lista.</p>
</td></tr>
<tr><td style="background:#191612;padding:16px;font:12px/1.5 Arial,sans-serif;color:#cfc8ba;text-align:center">The Summit · thesummitbrasil.com.br · Instituto Direito de Todos</td></tr>
</table></td></tr></table></body></html>`;
try {
  const ts = await api('/smtp/templates?limit=100&templateStatus=true');
  let t = (ts.templates || []).find((x) => x.name === MODELO);
  if (!t) {
    t = await api('/smtp/templates', { templateName: MODELO, subject: 'Confirme sua inscrição na newsletter do The Summit', sender: { name: 'The Summit', email: REMETENTE }, htmlContent: htmlConfirma, tag: 'optin', isActive: true });
    console.log('Modelo criado.');
  }
  console.log(`Modelo: ${MODELO} · número ${t.id}`);
  saida.BREVO_DOI_TEMPLATE = t.id;
} catch (e) { console.log('Não consegui criar o modelo de confirmação:', e.message); }

console.log('\n=== RESUMO (para os secrets)');
console.log(JSON.stringify(saida));
if (!autenticado) console.log('\n>>> Falta autenticar o domínio: Brevo → Senders, domains & dedicated IPs → Domains → thesummitbrasil.com.br → Authenticate (tem a opção automática pela Cloudflare) ou pôr os registros acima na Cloudflare. Depois rode este configurador de novo.');
