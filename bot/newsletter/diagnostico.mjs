// Diagnóstico da newsletter (30/11/2026): mostra quem está na lista do Brevo (e-mails mascarados) e o
// resultado das últimas campanhas. Roda pelo workflow Newsletter, modo "diagnostico". Não envia nada.
const KEY = process.env.BREVO_API_KEY, LISTA = process.env.BREVO_LISTA;
async function api(c) {
  const r = await fetch(`https://api.brevo.com/v3${c}`, { headers: { 'api-key': KEY, accept: 'application/json' } });
  const t = await r.text();
  if (!r.ok) throw new Error(`${c}: HTTP ${r.status} ${t.slice(0, 200)}`);
  return t ? JSON.parse(t) : {};
}
const mascara = (e) => e.replace(/^(.)(.*?)(.)@(.*)$/, (_, a, m, b, d) => `${a}${'*'.repeat(Math.min(m.length, 6))}${b}@${d}`);

const l = await api(`/contacts/lists/${LISTA}`);
console.log(`Lista ${LISTA} "${l.name}": ${l.totalSubscribers} inscritos, ${l.totalBlacklisted} bloqueados, ${l.uniqueSubscribers ?? '?'} únicos`);
const cs = await api(`/contacts/lists/${LISTA}/contacts?limit=500`);
for (const c of cs.contacts || []) console.log(`  - ${mascara(c.email)}  bloqueado=${c.emailBlacklisted}  criado=${c.createdAt?.slice(0, 16)}`);

// quem pediu inscrição e não confirmou (double opt-in) fica fora da lista; mostra os contatos recentes de fora
const todos = await api('/contacts?limit=50&sort=desc');
const fora = (todos.contacts || []).filter((c) => !(c.listIds || []).includes(Number(LISTA)));
console.log(`\nContatos no Brevo FORA da lista (ex.: não confirmaram o e-mail): ${fora.length}`);
for (const c of fora) console.log(`  - ${mascara(c.email)}  listas=${JSON.stringify(c.listIds)}  criado=${c.createdAt?.slice(0, 16)}`);

const camp = await api('/emailCampaigns?limit=5&sort=desc');
console.log('\nÚltimas campanhas:');
for (const c of camp.campaigns || []) {
  const d = await api(`/emailCampaigns/${c.id}?statistics=globalStats`);
  const s = d.statistics?.globalStats || {};
  console.log(`  - #${c.id} "${c.name}" status=${c.status} enviada=${c.sentDate || '-'} | enviados=${s.sent ?? '?'} entregues=${s.delivered ?? '?'} abertos=${s.uniqueViews ?? '?'} rejeitados=${(s.hardBounces || 0) + (s.softBounces || 0)} spam=${s.complaints ?? 0}`);
}
