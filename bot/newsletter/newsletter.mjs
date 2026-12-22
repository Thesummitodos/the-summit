// NEWSLETTER DIÁRIA DO THE SUMMIT (pedido do Henrique, 29/11/2026)
// Monta o e-mail da edição publicada no site: resumão informal de cada matéria (sem IA: usa a linha fina e o
// "por que importa" que o robô já escreveu, com frases de ligação variadas pela data), as cotações do dia
// (Banco Central, pela API do site) e um botão para ler a revista no site (o PDF não vai anexado).
// Envio pelo Brevo (plano grátis: 300 e-mails/dia; o descadastro e a lista ficam com ele, como pede a LGPD).
//
//   node bot/newsletter/newsletter.mjs                    prévia da última edição (arquivo HTML, não envia)
//   node bot/newsletter/newsletter.mjs --data 2026-11-27  prévia de uma edição
//   ... --teste                                            manda só para os e-mails de NEWSLETTER_TESTE
//   ... --enviar                                           manda para a lista inteira (uma vez por edição)
//
// Secrets (GitHub → Settings → Secrets → Actions): BREVO_API_KEY, BREVO_LISTA (número da lista),
// NEWSLETTER_REMETENTE (e-mail verificado no Brevo), NEWSLETTER_TESTE (e-mails separados por vírgula).
import { readFileSync, writeFileSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import yaml from 'js-yaml';

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SITE = 'https://thesummitbrasil.com.br';
const arg = (n) => { const i = process.argv.indexOf(n); return i > 0 ? process.argv[i + 1] : null; };
const tem = (n) => process.argv.includes(n);

// ---------- leitura da edição ----------
function frente(arq) {
  const t = readFileSync(arq, 'utf8').replace(/^﻿/, '');
  const m = t.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  return m ? { ...yaml.load(m[1]), corpo: m[2] } : { corpo: t };
}
const dirEd = join(RAIZ, 'content', 'edicoes');
const dirMat = join(RAIZ, 'content', 'materias');
const data = arg('--data') || readdirSync(dirEd).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)).sort().pop().replace('.md', '');
const ed = frente(join(dirEd, `${data}.md`));
const porSlug = new Map();
for (const f of readdirSync(dirMat).filter((f) => f.endsWith('.md'))) {
  const m = frente(join(dirMat, f));
  const slug = String(m.slug || f.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, ''));
  if (m.status !== 'rascunho') porSlug.set(slug, { ...m, slug });
}
const vistos = new Set();
const materias = (ed.paginas || []).map((p) => p.materia && porSlug.get(p.materia)).filter((m) => m && !vistos.has(m.slug) && vistos.add(m.slug));
// matéria da edição sem página marcada no PDF (o montador não achou o título) também entra: a newsletter é a
// edição inteira (13/12: a das bets ficava de fora na Nº 21)
for (const m of porSlug.values()) if ((m.edicao instanceof Date ? m.edicao.toISOString() : String(m.edicao || '')).slice(0, 10) === data && !vistos.has(m.slug) && !/coluna/i.test(m.editoria || '')) vistos.add(m.slug) && materias.push(m);
if (!materias.length) throw new Error(`A edição ${data} não tem matérias publicadas.`);

// ---------- texto informal, sem IA ----------
const [A, M, D] = data.split('-').map(Number);
const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
const diaSemana = SEMANA[new Date(Date.UTC(A, M - 1, D)).getUTCDay()];
const dataLonga = `${D} de ${MESES[M - 1]} de ${A}`;
const sorte = (lista, sal = 0) => lista[(A * 372 + M * 31 + D + sal) % lista.length];

const SAUDACOES = [
  `Bom dia! ☕ Pega o café que hoje tem coisa boa. Separamos o que importa desta ${diaSemana} em poucos minutos de leitura.`,
  `Bom dia! Chegou a sua edição de ${diaSemana}. Aqui vai o resumão, sem enrolação.`,
  `Oi, bom dia! ☀️ Se você só tiver cinco minutos hoje, eles cabem aqui: o essencial da ${diaSemana}, direto ao ponto.`,
  `Bom dia! 📰 Antes do grupo da família mandar tudo pela metade, a gente te conta o que aconteceu de verdade.`,
  `Bom dia! Respira, que a gente já leu tudo por você. Olha o que movimentou o país e o mundo.`,
];
const LIGACOES = ['Na prática:', 'Por que isso importa:', 'O que muda:', 'Fica de olho:', 'Traduzindo:', 'O pulo do gato:', 'Pra você:'];
const DESPEDIDAS = [
  'É isso por hoje. Gostou? Encaminha pra alguém que precisa ficar por dentro. Até amanhã! 👋',
  'Por hoje é só. A edição completa está no site, é só tocar no botão lá em cima. Amanhã tem mais, às 6h. 👋',
  'Fechou! Se quiser ir além, a revista inteira está no nosso site. Até amanhã, no mesmo horário.',
];
const EMOJI = { politica: '🏛️', economia: '📈', religiao: '⛪', direito: '⚖️', brasil: '🇧🇷', mundo: '🌎', rio: '🌴', colunas: '✍️' };

const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const limpa = (s = '') => String(s).replace(/\s+/g, ' ').replace(/\*\*?|__/g, '').trim();
const ponto = (s) => (/[.!?…"”]$/.test(s) ? s : s + '.');
// texto curto: até ~n caracteres, cortando no fim de uma frase ou palavra
function curto(s, n = 230) {
  s = limpa(s);
  if (s.length <= n) return s;
  const corte = s.slice(0, n);
  const fim = Math.max(corte.lastIndexOf('. '), corte.lastIndexOf('! '), corte.lastIndexOf('? '));
  return fim > n * 0.5 ? corte.slice(0, fim + 1) : corte.replace(/\s+\S*$/, '') + '…';
}
const primeiraFrase = (corpo = '') => limpa(corpo.split(/\n\s*\n/).find((p) => p.trim() && !/^[#>!|-]/.test(p.trim())) || '');
const GENERICO = /segue acompanhando|pr[óo]ximas edi[çc][õo]es|traz as novidades/i;
// largura e altura de um JPEG/PNG sem biblioteca
function tamanho(arq) {
  try {
    const b = readFileSync(arq);
    if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
    for (let i = 2; b[0] === 0xff && i < b.length - 9;) {
      const k = b[i + 1];
      if (k >= 0xc0 && k <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(k)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + b.readUInt16BE(i + 2);
    }
  } catch {}
  return null;
}
const tagCurta =(m) => limpa(String(m.tag || '').split('·')[0]) || 'Notícia';

// ---------- cotações (Banco Central, pela API do site) ----------
async function cotacoes() {
  try {
    const r = await fetch(`${SITE}/api/cotacoes`, { signal: AbortSignal.timeout(20000) });
    const j = await r.json();
    const por = new Map((j.itens || []).filter((i) => i.ok).map((i) => [i.id, i]));
    const nf = (n, c) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
    return ['dolar', 'euro', 'selic', 'ipca'].map((id) => por.get(id)).filter(Boolean).map((x) => ({
      nome: x.nome,
      valor: `${x.pre || ''}${nf(x.valor, x.id === 'dolar' || x.id === 'euro' ? 2 : x.casas)}${x.suf ? (x.suf.startsWith('%') ? '' : ' ') + x.suf.replace(' a.a.', '') : ''}`,
      seta: x.variacao == null || Math.abs(x.variacao) < 1e-9 ? '' : x.variacao > 0 ? '▲' : '▼',
      cor: x.variacao > 0 ? '#2F6B3A' : '#B3321F',
    }));
  } catch { return []; }
}

// ---------- HTML do e-mail (tabelas e estilos na linha: é o que todo leitor de e-mail entende) ----------
const C = { creme: '#F2EEE7', preto: '#191612', ouro: '#E2A23B', cinza: '#5E574F', linha: '#d9d2c5', verm: '#B3321F' };
const SERIF = "Georgia,'PT Serif','Times New Roman',serif";
const SANS = "'Arial Narrow','PT Sans Narrow',Arial,sans-serif";

function blocoMateria(m, i, grande) {
  const link = `${SITE}/materia/${m.slug}?utm_source=newsletter&utm_medium=email&utm_campaign=${data}`;
  const resumo = curto(m.linha_fina || primeiraFrase(m.corpo), grande ? 260 : 200);
  // (o "por que importa" genérico de quando o robô não achou nada melhor não entra)
  const pq = m.por_que_importa && !GENERICO.test(m.por_que_importa) ? curto(m.por_que_importa, 200) : '';
  const foto = grande && m.imagem?.arquivo ? `${SITE}${encodeURI(m.imagem.arquivo)}` : '';
  // foto em pé fica estreita e centralizada (senão ocupa a tela inteira do celular)
  const dim = foto ? tamanho(join(RAIZ, 'public', m.imagem.arquivo)) : null;
  const larg = dim && dim.h > dim.w * 0.9 ? 280 : 544;
  return `
  <tr><td style="padding:${i ? '22px' : '6px'} 28px 22px;border-bottom:1px solid ${C.linha}">
    ${foto ? `<a href="${link}"><img src="${foto}" width="${larg}" alt="${esc(m.imagem.alt || m.titulo)}" style="display:block;width:100%;max-width:${larg}px;height:auto;border:0;margin:0 auto 14px"></a>` : ''}
    <div style="font:700 12px/1.2 ${SANS};letter-spacing:.09em;text-transform:uppercase;color:${C.verm};margin-bottom:6px">${EMOJI[m.editoria] || '•'} ${esc(tagCurta(m))}</div>
    <a href="${link}" style="color:${C.preto};text-decoration:none"><div style="font:700 ${grande ? '24px/1.2' : '19px/1.25'} ${SERIF};color:${C.preto};margin-bottom:8px">${esc(limpa(m.titulo))}</div></a>
    <div style="font:16px/1.55 ${SERIF};color:${C.preto}">${esc(ponto(resumo))}</div>
    ${pq ? `<div style="font:15px/1.5 ${SERIF};color:${C.cinza};margin-top:8px"><b style="color:${C.preto}">${sorte(LIGACOES, i)}</b> ${esc(ponto(pq))}</div>` : ''}
    <a href="${link}" style="display:inline-block;margin-top:10px;font:700 13px/1 ${SANS};letter-spacing:.06em;text-transform:uppercase;color:${C.preto};text-decoration:underline">Ler a matéria completa →</a>
  </td></tr>`;
}

function montarHtml({ cot, edicaoUrl, emPrevia }) {
  const principais = materias.slice(0, 8);
  const resto = materias.slice(8);
  const titulo = `The Summit Nº ${ed.numero} · ${dataLonga}`;
  const preheader = `Hoje: ${limpa(principais[0].titulo)}${principais[1] ? ` · ${limpa(principais[1].titulo)}` : ''}`;
  const descadastro = emPrevia ? '#' : '{{ unsubscribe }}';
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:${C.creme}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.creme}"><tr><td align="center" style="padding:18px 10px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#fff;border:1px solid ${C.linha}">
  <!-- cabeçalho -->
  <tr><td style="background:${C.preto};padding:22px 28px 18px;text-align:center">
    <a href="${SITE}/?utm_source=newsletter&utm_medium=email&utm_campaign=${data}"><img src="${SITE}/uploads/marca/logo-nome.png" width="300" alt="The Summit" style="display:block;margin:0 auto;width:300px;max-width:80%;height:auto;border:0"></a>
    <div style="font:700 12px/1.4 ${SANS};letter-spacing:.14em;text-transform:uppercase;color:${C.ouro};margin-top:12px">Edição Nº ${ed.numero} · ${diaSemana}, ${dataLonga}</div>
  </td></tr>
  <!-- saudação -->
  <tr><td style="padding:26px 28px 6px;font:17px/1.55 ${SERIF};color:${C.preto}">${esc(sorte(SAUDACOES))}</td></tr>
  ${cot.length ? `
  <!-- mercado -->
  <tr><td style="padding:14px 28px 4px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:2px solid ${C.preto};border-bottom:1px solid ${C.linha}"><tr>
      ${cot.map((c) => `<td align="center" style="padding:10px 4px;font:13px/1.3 ${SANS};color:${C.cinza}"><div style="text-transform:uppercase;letter-spacing:.07em;font-weight:700;color:${C.preto}">${esc(c.nome)}</div><div style="font:700 16px/1.4 ${SANS};color:${C.preto}">${esc(c.valor)} ${c.seta ? `<span style="color:${c.cor};font-size:12px">${c.seta}</span>` : ''}</div></td>`).join('')}
    </tr></table>
    <div style="font:italic 11px/1.4 ${SANS};color:${C.cinza};margin-top:5px">Fonte: Banco Central do Brasil. <a href="${SITE}/cotacoes" style="color:${C.cinza}">Ver todos os indicadores</a></div>
  </td></tr>` : ''}
  <!-- revista no site (o PDF não vai anexado: pedido do Henrique, 30/11/2026) -->
  <tr><td style="padding:18px 28px 8px" align="center">
    <a href="${edicaoUrl}" style="display:inline-block;background:${C.ouro};color:${C.preto};font:700 14px/1 ${SANS};letter-spacing:.09em;text-transform:uppercase;text-decoration:none;padding:15px 22px">📕 Ler a revista completa no site</a>
    <div style="font:13px/1.4 ${SERIF};color:${C.cinza};margin-top:8px">Lá você folheia todas as páginas e pode baixar o PDF.</div>
  </td></tr>
  <tr><td style="padding:16px 28px 0"><div style="font:700 13px/1 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${C.preto};border-bottom:3px double ${C.preto};padding-bottom:8px">O resumão do dia</div></td></tr>
  ${principais.map((m, i) => blocoMateria(m, i, i === 0)).join('')}
  ${resto.length ? `
  <tr><td style="padding:22px 28px">
    <div style="font:700 13px/1 ${SANS};letter-spacing:.12em;text-transform:uppercase;color:${C.preto};margin-bottom:10px">Também na edição</div>
    ${resto.map((m) => `<div style="font:16px/1.45 ${SERIF};margin:0 0 8px"><a href="${SITE}/materia/${m.slug}?utm_source=newsletter&utm_medium=email&utm_campaign=${data}" style="color:${C.preto}">${EMOJI[m.editoria] || '•'} ${esc(limpa(m.titulo))}</a></div>`).join('')}
  </td></tr>` : ''}
  <!-- despedida -->
  <tr><td style="padding:24px 28px;font:17px/1.55 ${SERIF};color:${C.preto};border-top:1px solid ${C.linha}">${esc(sorte(DESPEDIDAS))}<br><br><b>Equipe The Summit</b></td></tr>
  <!-- rodapé -->
  <tr><td style="background:${C.preto};padding:20px 28px;font:12px/1.6 ${SANS};color:#cfc8ba;text-align:center">
    <a href="${SITE}" style="color:${C.ouro};text-decoration:none">thesummitbrasil.com.br</a> · Política · Economia · Religião · Direito<br>
    Você recebe este e-mail porque se inscreveu na newsletter do The Summit.<br>
    <a href="${descadastro}" style="color:#cfc8ba">Não quero mais receber</a> · The Summit · Instituto Direito de Todos
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

// ---------- MOLDE "EDITAL" (modelo B, 11/12/2026): o mesmo desenho da edição em PDF (bot/montador/edital.mjs):
// fundo branco, cartões creme, títulos centralizados, texto completo das matérias no próprio e-mail.
// Padrão desde 13/12/2026. --molde classico (ou NEWSLETTER_MOLDE=classico) volta ao e-mail antigo.
function corpoEmail(md = '') {
  const inl = (t) => esc(t).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/\*([^*]+)\*/g, '$1');
  const P = `font:16px/1.65 ${SERIF};color:${C.preto};margin:0 0 14px`;
  const marca = `<span style="display:inline-block;width:7px;height:7px;background:${C.verm};margin:0 7px 2px 0"></span>`;
  const blocos = md.replace(/\r/g, '').split(/\n\s*\n/).map((b) => b.trim()).filter((b) => b && !/^:::/.test(b));
  const out = [];
  for (let i = 0; i < blocos.length; i++) {
    let b = blocos[i];
    let tit = '';
    const h = b.match(/^##\s+(.+?)(?:\n([\s\S]*))?$/);
    if (h) { tit = h[1].replace(/[.:]$/, ''); b = (h[2] || '').trim(); if (!b && blocos[i + 1] && !/^##/.test(blocos[i + 1])) b = blocos[++i]; }
    const itens = b.split('\n').filter((l) => /^\s*[-*]\s/.test(l));
    if (itens.length && itens.length === b.split('\n').filter((l) => l.trim()).length) {
      const lis = itens.map((l) => `<li style="margin:0 0 6px">${inl(l.replace(/^\s*[-*]\s+/, ''))}</li>`).join('');
      out.push(tit
        ? `<div style="background:#fff;border-left:3px solid ${C.ouro};padding:12px 16px;margin:0 0 14px"><div style="font:700 13px/1.3 ${SANS};color:${C.preto};margin-bottom:6px">${esc(tit)}</div><ul style="margin:0;padding-left:18px;font:15px/1.55 ${SERIF};color:${C.preto}">${lis}</ul></div>`
        : `<ul style="margin:0 0 14px;padding-left:20px;font:16px/1.6 ${SERIF};color:${C.preto}">${lis}</ul>`);
    } else if (b) out.push(`<p style="${P}">${tit ? `${marca}<b>${esc(tit)}.</b> ` : ''}${inl(b.replace(/\n/g, ' '))}</p>`);
  }
  return out.join('\n');
}

function montarHtmlEdital({ cot, edicaoUrl, emPrevia }) {
  const titulo = `The Summit Nº ${ed.numero} · ${dataLonga}`;
  const preheader = `Hoje: ${limpa(materias[0].titulo)}${materias[1] ? ` · ${limpa(materias[1].titulo)}` : ''}`;
  const descadastro = emPrevia ? '#' : '{{ unsubscribe }}';
  const utm = `utm_source=newsletter&utm_medium=email&utm_campaign=${data}`;
  const palavras = materias.reduce((n, m) => n + String(m.corpo || '').split(/\s+/).length, 0);
  const minutos = Math.max(3, Math.round(palavras / 220));
  const KICK = `font:700 12px/1.3 ${SANS};color:${C.verm};text-align:center;margin:0 0 6px`;
  const H2 = `font:700 25px/1.2 ${SERIF};color:${C.preto};text-align:center;margin:0 0 12px`;
  const card = (dentro, pad = '28px 28px 20px') => `<tr><td style="padding:0 0 22px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td style="background:${C.creme};padding:${pad}">${dentro}</td></tr></table></td></tr>`;
  const sep = `<tr><td align="center" style="padding:0 0 22px;font:13px/1 ${SANS};letter-spacing:6px;color:${C.verm}">• • • •</td></tr>`;
  const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const diaLongo = DIAS[new Date(Date.UTC(A, M - 1, D)).getUTCDay()];
  const abre = `bom dia. ${materias.slice(0, 3).map((m) => limpa(m.titulo).replace(/[.:].*$/, '')).join('; ')}. tudo o que mexe no seu bolso e nos seus direitos, em ${minutos} minutos.`;
  const giro = materias.filter((m) => m.por_que_importa && !GENERICO.test(m.por_que_importa));
  const aspas = materias.find((m) => m.citacao?.texto);
  const blocoMat = (m) => {
    const link = `${SITE}/materia/${m.slug}?${utm}`;
    const foto = m.imagem?.arquivo ? `${SITE}${encodeURI(m.imagem.arquivo)}` : '';
    const dim = foto ? tamanho(join(RAIZ, 'public', m.imagem.arquivo)) : null;
    const larg = dim && dim.h > dim.w * 0.9 ? 300 : 544;
    const nums = (m.numeros || []).filter((n) => n.valor).slice(0, 4);
    return card(`
      <div style="${KICK}">${esc(limpa(m.tag || tagCurta(m)))}</div>
      <a href="${link}" style="text-decoration:none"><div style="${H2}">${esc(limpa(m.titulo))}</div></a>
      ${m.linha_fina ? `<div style="font:16px/1.5 ${SERIF};color:#4a443d;text-align:center;margin:0 6px 18px">${esc(limpa(m.linha_fina))}</div>` : ''}
      ${foto ? `<img src="${foto}" width="${larg}" alt="${esc(m.imagem.alt || m.titulo)}" style="display:block;width:100%;max-width:${larg}px;height:auto;border:0;margin:0 auto">
      <div style="font:11px/1.4 ${SANS};color:${C.cinza};text-align:right;margin:5px 0 16px">${esc(m.imagem.credito || '')}</div>` : ''}
      ${nums.length ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:3px solid ${C.preto};margin:0 0 18px"><tr>${nums.map((n, k) => `<td valign="top" width="${Math.floor(100 / nums.length)}%" style="padding:10px 8px 4px ${k ? '10px' : '0'};${k < nums.length - 1 ? `border-right:1px solid ${C.linha};` : ''}"><div style="font:700 19px/1.2 ${SERIF};color:${C.preto}">${esc(n.valor)}</div><div style="font:12px/1.35 ${SANS};color:${C.cinza};margin-top:3px">${esc(n.legenda || '')}</div></td>`).join('')}</tr></table>` : ''}
      ${corpoEmail(m.corpo)}
      ${(m.fontes || []).length ? `<div style="font:12px/1.4 ${SANS};color:${C.cinza};margin:4px 0 0">Fontes: ${esc(m.fontes.map((f) => String(f).split(':')[0].trim()).join(', '))}</div>` : ''}
      <div style="text-align:right;margin-top:8px"><a href="${link}" style="font:700 12px/1 ${SANS};color:${C.verm}">Ler no site</a></div>`) + sep;
  };
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>${esc(titulo)}</title></head>
<body style="margin:0;padding:0;background:#fff">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#fff"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px">
  <tr><td style="text-align:center;padding:0 0 14px;border-bottom:1px solid ${C.preto}">
    <a href="${SITE}/?${utm}" style="text-decoration:none;color:${C.preto}"><div style="font:700 38px/1 ${SERIF};letter-spacing:1px;color:${C.preto}">THE SUMMIT</div></a>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.linha};margin-top:12px"><tr>
      <td style="padding-top:7px;font:700 12px/1.3 ${SANS};color:${C.preto}">Nº ${esc(ed.numero)} · ${D}/${M}/${A}</td>
      <td align="right" style="padding-top:7px;font:12px/1.3 ${SANS};color:${C.cinza}">${diaLongo}, ${dataLonga} · ${minutos} min de leitura</td>
    </tr></table>
  </td></tr>
  <tr><td style="height:22px"></td></tr>
  ${card(`<div style="font:700 27px/1.15 ${SERIF};color:${C.preto};text-align:center;margin:0 0 10px">bom dia</div>
    <div style="font:16px/1.6 ${SERIF};color:#4a443d;text-align:center">${esc(abre)}</div>
    <div style="font:700 12px/1 ${SANS};color:${C.verm};text-align:center;margin-top:12px">Redação The Summit</div>`)}
  <tr><td style="padding:0 0 24px">
    <div style="font:700 13px/1 ${SANS};color:${C.preto};border-top:3px solid ${C.preto};padding-top:8px;margin-bottom:4px">Na edição de hoje</div>
    ${materias.map((m, i) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-bottom:1px solid ${C.linha}"><tr><td width="28" valign="top" style="padding:9px 0;font:700 18px/1.2 ${SERIF};color:${C.verm}">${i + 1}</td><td style="padding:9px 0;font:700 15px/1.4 ${SERIF};color:${C.preto}">${esc(limpa(m.titulo))}</td></tr></table>`).join('')}
  </td></tr>
  ${giro.length ? card(`<div style="${KICK}">Giro rápido</div><div style="${H2}">O que você precisa saber</div>
    <ul style="margin:0;padding-left:20px;font:16px/1.6 ${SERIF};color:${C.preto}">${giro.map((m) => `<li style="margin:0 0 8px"><b>${esc(limpa(String(m.tag || '').split('·').pop()) || tagCurta(m))}:</b> ${esc(ponto(limpa(m.por_que_importa)))}</li>`).join('')}</ul>`) + sep : ''}
  ${materias.map(blocoMat).join('')}
  ${aspas ? `<tr><td align="center" style="padding:0 24px 22px">
    <div style="${KICK}">Aspas do dia</div>
    <div style="font:700 54px/.8 ${SERIF};color:${C.verm};margin-top:8px">“</div>
    <div style="font:italic 20px/1.45 ${SERIF};color:${C.preto};margin:4px 10px 10px">${esc(limpa(aspas.citacao.texto))}</div>
    <div style="font:700 13px/1.3 ${SANS};color:${C.cinza}">${esc(aspas.citacao.autor || '')}</div>
  </td></tr>` + sep : ''}
  ${cot.length ? card(`<div style="${KICK}">Mercado</div><div style="${H2}">Resumo do mercado</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:3px solid ${C.preto}"><tr>
      ${cot.map((c, k) => `<td valign="top" width="25%" style="padding:10px 6px 4px ${k ? '10px' : '0'};${k < cot.length - 1 ? `border-right:1px solid ${C.linha};` : ''}"><div style="font:12px/1.3 ${SANS};color:${C.cinza}">${esc(c.nome)}</div><div style="font:700 18px/1.35 ${SERIF};color:${C.preto}">${esc(c.valor)} ${c.seta ? `<span style="color:${c.cor};font-size:12px">${c.seta}</span>` : ''}</div></td>`).join('')}
    </tr></table>
    <div style="font:11px/1.4 ${SANS};color:${C.cinza};margin-top:8px">Fonte: Banco Central do Brasil. <a href="${SITE}/cotacoes?${utm}" style="color:${C.cinza}">Ver todos os indicadores</a></div>`) : ''}
  ${card(`<div style="${KICK}">Sua voz</div><div style="${H2}">O leitor também escreve aqui</div>
    <div style="font:16px/1.6 ${SERIF};color:${C.preto};text-align:center">A edição de hoje foi imparcial? O que achou? Responda este e-mail: a gente lê todas as respostas, e o melhor comentário sai na próxima edição.</div>
    <div style="text-align:center;margin-top:16px"><a href="${edicaoUrl}" style="display:inline-block;border:1px solid ${C.preto};padding:11px 18px;font:700 13px/1 ${SANS};color:${C.preto};text-decoration:none">Ver a revista em PDF no site</a></div>`)}
  <tr><td style="background:${C.preto};padding:28px">
    <div style="font:700 13px/1.2 ${SANS};color:${C.ouro};text-transform:uppercase;letter-spacing:1px">Siga o The Summit</div>
    <div style="font:700 28px/1.1 ${SERIF};color:${C.creme};margin-top:4px">Notícia nova todo dia</div>
    <div style="font:15px/1.55 ${SERIF};color:#cfc6b6;margin-top:6px">O que mexe no seu bolso e nos seus direitos, de segunda a sexta às 6h, no site, no Instagram e no seu e-mail. Ao longo do dia, cada notícia explicada num post no <a href="https://www.instagram.com/thesummitodos/" style="color:${C.ouro}">@thesummitodos</a>.</div>
    <div style="background:${C.verm};color:#fff;font:700 17px/1.3 ${SERIF};padding:14px 16px;margin-top:14px">Gostou? Encaminhe esta edição para quem precisa saber.</div>
    <div style="border-top:1px solid #3a342d;margin-top:18px;padding-top:12px;font:12px/1.6 ${SANS};color:#cfc6b6">
      <b style="font:700 16px ${SERIF};color:${C.creme}">THE SUMMIT</b> · <a href="${SITE}/?${utm}" style="color:${C.ouro};text-decoration:none">thesummitbrasil.com.br</a> · política, economia, religião e direito<br>
      Você recebe este e-mail porque se inscreveu na newsletter do The Summit. <a href="${descadastro}" style="color:#cfc6b6">Não quero mais receber</a> · Instituto Direito de Todos
    </div>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

// ---------- Brevo ----------
async function brevo(caminho, corpo, metodo = 'POST') {
  const r = await fetch(`https://api.brevo.com/v3${caminho}`, {
    method: metodo,
    headers: { 'api-key': process.env.BREVO_API_KEY, 'content-type': 'application/json', accept: 'application/json' },
    body: corpo ? JSON.stringify(corpo) : undefined,
  });
  const t = await r.text();
  if (!r.ok) throw new Error(`Brevo ${caminho}: HTTP ${r.status} ${t.slice(0, 300)}`);
  return t ? JSON.parse(t) : {};
}

// ---------- principal ----------
const edicaoUrl = `${SITE}/edicao?utm_source=newsletter&utm_medium=email&utm_campaign=${data}`;
const cot = await cotacoes();
const assunto = `${limpa(materias[0].titulo).slice(0, 90)} | The Summit Nº ${ed.numero}`;
const nomeCampanha = `The Summit Nº ${ed.numero} (${data})`;

const enviar = tem('--enviar'), teste = tem('--teste');
const MOLDE = arg('--molde') || process.env.NEWSLETTER_MOLDE || 'edital';
const html = (MOLDE === 'edital' ? montarHtmlEdital : montarHtml)({ cot, edicaoUrl, emPrevia: !enviar && !teste });
const pasta = join(RAIZ, 'bot', 'newsletter', 'previas');
mkdirSync(pasta, { recursive: true });
const arq = join(pasta, `newsletter-${data}${MOLDE === 'edital' ? '-edital' : ''}.html`);
writeFileSync(arq, html);
console.log(`Prévia: ${arq}\nAssunto: ${assunto}\n${materias.length} matérias, ${cot.length} cotações`);

if (enviar || teste) {
  for (const s of ['BREVO_API_KEY', 'BREVO_LISTA', 'NEWSLETTER_REMETENTE']) if (!process.env[s]) { console.log(`Newsletter ainda não ligada: falta o secret ${s}. Só a prévia foi feita.`); process.exit(0); }
  // uma vez por edição: se já existe campanha enviada com este nome, não manda de novo (correções da edição)
  if (enviar) {
    // enviada ou já marcada para sair (agendada no Brevo): não cria outra
    for (const st of ['sent', 'queued', 'inProcess']) {
      const ja = await brevo(`/emailCampaigns?status=${st}&limit=50&sort=desc`, null, 'GET').catch((e) => (console.log(`Brevo (${st}): ${e.message.slice(0, 120)}`), {}));
      if ((ja.campaigns || []).some((c) => c.name === nomeCampanha)) { console.log(`Já ${st === 'sent' ? 'enviada' : 'agendada'}: ${nomeCampanha}. Nada a fazer.`); process.exit(0); }
    }
  }
  // teste: e-mail avulso (transacional) só para a equipe, igual ao da lista
  if (teste) {
    const para = String(process.env.NEWSLETTER_TESTE || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!para.length) { console.log('Falta o secret NEWSLETTER_TESTE (e-mails de teste).'); process.exit(0); }
    await brevo('/smtp/email', {
      sender: { name: 'The Summit', email: process.env.NEWSLETTER_REMETENTE },
      to: para.map((email) => ({ email })),
      subject: `[TESTE] ${assunto}`,
      htmlContent: html.replace('{{ unsubscribe }}', '#'),
    });
    console.log(`Teste enviado para ${para.length} e-mail(s).`);
    process.exit(0);
  }
  const l = await brevo(`/contacts/lists/${process.env.BREVO_LISTA}`, null, 'GET');
  if (!(l.totalSubscribers || l.uniqueSubscribers)) { console.log('A lista ainda não tem inscritos: nada a enviar.'); process.exit(0); }
  // HORA CERTA (22/12): o agendamento do GitHub atrasou a newsletter das 6h10 para 15h51 em 21/12. Agora o robô
  // chama este envio logo depois de publicar a edição; antes das 6h10 de Brasília, quem segura até 6h10 é o Brevo
  // (campanha agendada), e não o relógio do GitHub.
  const seisEDez = new Date(`${data}T06:10:00-03:00`);
  const agendar = Date.now() < seisEDez.getTime() - 60e3;
  // sem anexo: a revista fica no site (campanha com anexo tem limite de 4 MB no Brevo; erro de 30/11/2026)
  const campanha = await brevo('/emailCampaigns', {
    ...(agendar ? { scheduledAt: seisEDez.toISOString() } : {}),
    name: nomeCampanha,
    subject: assunto,
    previewText: `Hoje: ${limpa(materias[0].titulo)}`.slice(0, 140),
    sender: { name: 'The Summit', email: process.env.NEWSLETTER_REMETENTE },
    replyTo: process.env.NEWSLETTER_REMETENTE,
    htmlContent: html,
    recipients: { listIds: [Number(process.env.BREVO_LISTA)] },
  });
  if (agendar) {
    console.log(`Newsletter agendada no Brevo para ${data} às 6h10 (lista ${process.env.BREVO_LISTA}): ${nomeCampanha}.`);
  } else {
    await brevo(`/emailCampaigns/${campanha.id}/sendNow`);
    console.log(`Newsletter enviada para a lista ${process.env.BREVO_LISTA}: ${nomeCampanha}.`);
  }
}
