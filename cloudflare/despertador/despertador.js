// DESPERTADOR DO THE SUMMIT: chama o GitHub na hora certa (o agendamento do próprio GitHub atrasa e pula horários).
// Horários em Brasília (UTC-3), de segunda a sexta:
//   4h27  Edição automática do dia (diario.yml)
//   6h, 9h, 12h, 15h, 18h, 21h  Instagram (fila do dia)
//   7h30, 10h30, 13h30, 16h30, 19h30  Instagram (Reels dos vídeos; sem Reel na fila, não posta nada)
//   8h34  Vídeos: 2ª tentativa, só os vídeos do dia que faltaram (a cota do Claude da madrugada já renovou)
const REPO = 'Thesummitodos/the-summit';

function oQueRodar(agora) {
  // hora e dia da semana em Brasília
  const br = new Date(agora.getTime() - 3 * 3600e3);
  const h = br.getUTCHours(), m = br.getUTCMinutes(), dia = br.getUTCDay(); // 0 = domingo
  const util = dia >= 1 && dia <= 5;
  const r = [];
  if (!util) return r;
  if (h === 4 && m >= 27 && m < 34) r.push('diario.yml');
  if ([6, 9, 12, 15, 18, 21].includes(h) && m >= 4 && m < 27) r.push('instagram.yml');
  if ([7, 10, 13, 16, 19].includes(h) && m >= 34) r.push('instagram.yml');
  if (h === 8 && m >= 34) r.push(['videos.yml', { modo: 'tudo', faltam: 'sim' }]);
  return r;
}

async function disparar(env, item) {
  const [wf, inputs] = Array.isArray(item) ? item : [item, null];
  const r = await fetch(`https://api.github.com/repos/${REPO}/actions/workflows/${wf}/dispatches`, {
    method: 'POST',
    headers: { authorization: `Bearer ${env.GITHUB_TOKEN}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-despertador', 'content-type': 'application/json' },
    body: JSON.stringify(inputs ? { ref: 'main', inputs } : { ref: 'main' }),
  });
  if (!r.ok) throw new Error(`${wf}: GitHub respondeu ${r.status} ${await r.text()}`);
  console.log(`disparado: ${wf}`);
}

export default {
  async scheduled(evento, env, ctx) {
    for (const wf of oQueRodar(new Date(evento.scheduledTime))) ctx.waitUntil(disparar(env, wf));
  },
  // conferir no navegador: mostra o que rodaria agora (não dispara nada)
  async fetch() {
    return new Response(JSON.stringify({ agora: new Date().toISOString(), rodaria: oQueRodar(new Date()) }), { headers: { 'content-type': 'application/json' } });
  },
};
