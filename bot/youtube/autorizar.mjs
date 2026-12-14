// AUTORIZAR O ROBÔ A POSTAR NO YOUTUBE (13/12/2026). Roda UMA VEZ, no computador do Henrique.
//
// 1. Lê o arquivo do cliente OAuth ("App para computador") baixado do Google Cloud (client_secret_....json).
// 2. Abre o login do Google no navegador; o Henrique escolhe o canal do The Summit e toca "Continuar".
// 3. Pega o refresh token, confere se o canal escolhido é o do robô (CANAL) e grava nos secrets do GitHub:
//    YOUTUBE_CLIENT_ID, YOUTUBE_CLIENT_SECRET e YOUTUBE_REFRESH_TOKEN.
// Nenhum token aparece na tela nem vai para arquivo.
//
// Uso: node bot/youtube/autorizar.mjs [caminho/do/client_secret.json] [--aceitar]
//      sem caminho, usa o client_secret_*.json mais novo de ~/Downloads (ou ~/Transferências).
//      --aceitar grava mesmo que o canal não seja o CANAL.

import { createServer } from 'node:http';
import { randomBytes, createHash } from 'node:crypto';
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { spawn, spawnSync } from 'node:child_process';

const REPO = 'Thesummitodos/the-summit';
const CANAL = 'UCxSexux3WrKp6s5DIlFVIGQ'; // canal "The Summit Brasil" da conta TheSummitodos@gmail.com (criado em 13/12/2026; o antigo @TheSummitbr é UC1hKa1UjwEQGX0GR2RBCyyg)
const ESCOPOS = ['https://www.googleapis.com/auth/youtube.upload', 'https://www.googleapis.com/auth/youtube.readonly'];
const args = process.argv.slice(2);
const aceitar = args.includes('--aceitar');

// ------------------------------------------------------------ arquivo do cliente
function acharArquivo() {
  const dado = args.find((a) => !a.startsWith('--'));
  if (dado) return dado;
  const pastas = ['Downloads', 'Transferências'].map((p) => join(homedir(), p)).filter(existsSync);
  const cands = pastas.flatMap((p) => readdirSync(p).filter((f) => /^client_secret.*\.json$/.test(f)).map((f) => join(p, f)));
  if (!cands.length) throw new Error('não achei o client_secret_....json em ~/Downloads. Baixe no Google Cloud (Credenciais → seu cliente → Baixar JSON) ou passe o caminho.');
  return cands.sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs)[0];
}
const arq = acharArquivo();
const cli = JSON.parse(readFileSync(arq, 'utf8')).installed;
if (!cli?.client_id || !cli?.client_secret) throw new Error(`${arq} não é de um cliente "App para computador" (falta "installed").`);
console.log(`Cliente OAuth: ${arq}`);

function perfilBrave(nome) {
  try {
    const st = JSON.parse(readFileSync(join(homedir(), '.config/BraveSoftware/Brave-Browser/Local State'), 'utf8'));
    return Object.entries(st.profile.info_cache).find(([, v]) => v.name === nome)?.[0] || null;
  } catch {
    return null;
  }
}

// ------------------------------------------------------------ login no navegador (loopback + PKCE)
const verifier = randomBytes(48).toString('base64url');
const challenge = createHash('sha256').update(verifier).digest('base64url');
const state = randomBytes(16).toString('hex');

const codigo = await new Promise((ok, falha) => {
  const srv = createServer((req, res) => {
    const u = new URL(req.url, 'http://127.0.0.1');
    if (!u.searchParams.has('code') && !u.searchParams.has('error')) return res.writeHead(404).end();
    const erro = u.searchParams.get('error') || (u.searchParams.get('state') !== state ? 'state diferente' : '');
    res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
    const porta = srv.address().port;
    res.end(`<h2 style="font-family:sans-serif">${erro ? 'Deu erro: ' + erro : 'Pronto! Pode fechar esta aba e voltar ao VS Code.'}</h2>`);
    srv.close();
    erro ? falha(new Error(`login recusado: ${erro}`)) : ok({ code: u.searchParams.get('code'), redirect: `http://127.0.0.1:${porta}` });
  });
  srv.listen(0, '127.0.0.1', () => {
    const redirect = `http://127.0.0.1:${srv.address().port}`;
    const url = new URL('https://accounts.google.com/o/oauth2/v2/auth');
    Object.entries({
      client_id: cli.client_id,
      redirect_uri: redirect,
      response_type: 'code',
      scope: ESCOPOS.join(' '),
      access_type: 'offline',
      prompt: 'consent select_account',
      state,
      code_challenge: challenge,
      code_challenge_method: 'S256',
    }).forEach(([k, v]) => url.searchParams.set(k, v));
    console.log('\nAbrindo o login do Google. Se não abrir, copie este endereço no navegador:\n' + url + '\n');
    const nav = existsSync('/usr/bin/brave-browser') ? '/usr/bin/brave-browser' : 'xdg-open';
    // abre no perfil "The Summit" do Brave (o padrão seria o perfil pessoal do Henrique)
    const perfil = nav.includes('brave') ? perfilBrave(process.env.PERFIL_BRAVE || 'The Summit') : null;
    spawn(nav, [...(perfil ? [`--profile-directory=${perfil}`] : []), String(url)], { detached: true, stdio: 'ignore' }).unref();
  });
  setTimeout(() => falha(new Error('passaram 15 minutos sem login')), 15 * 60e3).unref();
});

// ------------------------------------------------------------ trocar o código pelo refresh token
const tok = await (
  await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    body: new URLSearchParams({
      code: codigo.code,
      client_id: cli.client_id,
      client_secret: cli.client_secret,
      redirect_uri: codigo.redirect,
      grant_type: 'authorization_code',
      code_verifier: verifier,
    }),
  })
).json();
if (!tok.refresh_token) throw new Error(`o Google não devolveu o refresh token (${tok.error_description || tok.error || 'sem detalhe'})`);
const faltou = ESCOPOS.filter((e) => !(tok.scope || '').includes(e));
if (faltou.length) throw new Error(`a permissão não foi marcada na tela do Google: ${faltou.join(', ')}. Rode de novo e marque todas as caixinhas.`);

// ------------------------------------------------------------ qual canal foi escolhido
const canal = await (
  await fetch('https://www.googleapis.com/youtube/v3/channels?part=snippet&mine=true', { headers: { authorization: `Bearer ${tok.access_token}` } })
).json();
const c = canal.items?.[0];
if (!c) throw new Error(`essa conta não tem canal do YouTube (${canal.error?.message || 'nenhum canal'}). Rode de novo e escolha o canal do The Summit.`);
console.log(`Canal escolhido: ${c.snippet.title} (${c.id})`);
if (c.id !== CANAL && !aceitar) {
  console.log(`Esse não é o canal do robô (${CANAL}): NADA foi gravado. Rode de novo e escolha o canal certo (ou use --aceitar).`);
  process.exit(1);
}

// ------------------------------------------------------------ gravar nos secrets do GitHub (pela entrada, sem aparecer)
for (const [nome, valor] of [
  ['YOUTUBE_CLIENT_ID', cli.client_id],
  ['YOUTUBE_CLIENT_SECRET', cli.client_secret],
  ['YOUTUBE_REFRESH_TOKEN', tok.refresh_token],
]) {
  const r = spawnSync('gh', ['secret', 'set', nome, '-R', REPO], { input: valor, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`gh não gravou ${nome}: ${(r.stderr || '').trim()}`);
  console.log(`✓ ${nome} gravado no GitHub`);
}
console.log(`\nTudo certo. O robô agora posta no canal "${c.snippet.title}".`);
