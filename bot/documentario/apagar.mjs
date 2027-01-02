// Apaga do canal um único vídeo, pelo id fixo abaixo (pedido do Henrique em 02/01/2027).
const id = 'sa3HPl_qn5c', e = process.env;
const j = await (await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: e.YOUTUBE_CLIENT_ID.trim(), client_secret: e.YOUTUBE_CLIENT_SECRET.trim(), refresh_token: e.YOUTUBE_REFRESH_TOKEN.trim(), grant_type: 'refresh_token' }) })).json();
console.log('ESCOPOS', j.scope);
const r = await fetch(`https://www.googleapis.com/youtube/v3/videos?id=${id}`, { method: 'DELETE', headers: { authorization: `Bearer ${j.access_token}` } });
console.log('APAGAR', r.status, (await r.text()).replace(/\s+/g, ' ').slice(0, 300));
if (!r.ok) process.exit(1);
