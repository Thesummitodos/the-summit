// NEWSLETTER DIÁRIA DO THE SUMMIT (pedido do Henrique, 29/11/2026)
// Monta o e-mail da edição publicada no site: resumão informal de cada matéria (sem IA: usa a linha fina e o
// "por que importa" que o robô já escreveu, com frases de ligação variadas pela data), as cotações do dia
// (Banco Central, pela API do site) e o PDF da edição anexado + botão para baixar.
// Envio pelo Brevo (plano grátis: 300 e-mails/dia; o descadastro e a lista ficam com ele, como pede a LGPD).
//
//   node bot/newsletter/newsletter.mjs                    prévia da última edição (arquivo HTML, não envia)
//   node bot/newsletter/newsletter.mjs --data 2026-11-27  prévia de uma edição
//   ... --teste                                            manda só para os e-mails de NEWSLETTER_TESTE
//   ... --enviar                                           manda para a lista inteira (uma vez por edição)
//
// Secrets (GitHub → Settings → Secrets → Actions): BREVO_API_KEY, BREVO_LISTA (número da lista),
// NEWSLETTER_REMETENTE (e-mail verificado no Brevo), NEWSLETTER_TESTE (e-mails separados por vírgula).
import { readFileSync, writeFileSync, readdirSync, existsSync, statSync, mkdirSync } from 'node:fs';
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
  'Por hoje é só. A edição completa está no PDF aqui em cima. Amanhã tem mais, às 6h. 👋',
  'Fechou! Se quiser ir além, a revista inteira está anexada. Até amanhã, no mesmo horário.',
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

function montarHtml({ cot, pdfUrl, pdfMb, emPrevia, anexo = true }) {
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
  <!-- PDF -->
  <tr><td style="padding:18px 28px 8px" align="center">
    <a href="${pdfUrl}" style="display:inline-block;background:${C.ouro};color:${C.preto};font:700 14px/1 ${SANS};letter-spacing:.09em;text-transform:uppercase;text-decoration:none;padding:15px 22px">📕 Baixar a revista completa (PDF${pdfMb ? `, ${pdfMb} MB` : ''})</a>
    ${anexo ? `<div style="font:13px/1.4 ${SERIF};color:${C.cinza};margin-top:8px">O PDF também vai anexado neste e-mail.</div>` : ''}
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
const pdfUrl = `${SITE}${encodeURI(ed.pdf || `/uploads/edicoes/${data}.pdf`)}`;
const pdfLocal = join(RAIZ, 'public', ed.pdf || `/uploads/edicoes/${data}.pdf`);
const pdfMb = existsSync(pdfLocal) ? (statSync(pdfLocal).size / 1048576).toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : '';
const cot = await cotacoes();
const assunto = `☕ ${limpa(materias[0].titulo).slice(0, 90)} | The Summit Nº ${ed.numero}`;
const nomeCampanha = `The Summit Nº ${ed.numero} (${data})`;

const enviar = tem('--enviar'), teste = tem('--teste');
const html = montarHtml({ cot, pdfUrl, pdfMb, emPrevia: !enviar && !teste });
const pasta = join(RAIZ, 'bot', 'newsletter', 'previas');
mkdirSync(pasta, { recursive: true });
const arq = join(pasta, `newsletter-${data}.html`);
writeFileSync(arq, html);
console.log(`Prévia: ${arq}\nAssunto: ${assunto}\n${materias.length} matérias, ${cot.length} cotações, PDF ${pdfMb || '?'} MB`);

if (enviar || teste) {
  for (const s of ['BREVO_API_KEY', 'BREVO_LISTA', 'NEWSLETTER_REMETENTE']) if (!process.env[s]) { console.log(`Newsletter ainda não ligada: falta o secret ${s}. Só a prévia foi feita.`); process.exit(0); }
  // uma vez por edição: se já existe campanha enviada com este nome, não manda de novo (correções da edição)
  if (enviar) {
    const ja = await brevo('/emailCampaigns?status=sent&limit=50&sort=desc', null, 'GET');
    if ((ja.campaigns || []).some((c) => c.name === nomeCampanha)) { console.log(`Já enviada: ${nomeCampanha}. Nada a fazer.`); process.exit(0); }
  }
  // teste: e-mail avulso (transacional) só para a equipe, igual ao da lista, com o PDF anexado
  if (teste) {
    const para = String(process.env.NEWSLETTER_TESTE || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!para.length) { console.log('Falta o secret NEWSLETTER_TESTE (e-mails de teste).'); process.exit(0); }
    await brevo('/smtp/email', {
      sender: { name: 'The Summit', email: process.env.NEWSLETTER_REMETENTE },
      to: para.map((email) => ({ email })),
      subject: `[TESTE] ${assunto}`,
      htmlContent: html.replace('{{ unsubscribe }}', '#'),
      attachment: [{ url: pdfUrl, name: `The Summit N${ed.numero} (${data}).pdf` }],
    });
    console.log(`Teste enviado para ${para.length} e-mail(s), com o PDF.`);
    process.exit(0);
  } else {
    const l = await brevo(`/contacts/lists/${process.env.BREVO_LISTA}`, null, 'GET');
    if (!(l.totalSubscribers || l.uniqueSubscribers)) { console.log('A lista ainda não tem inscritos: nada a enviar.'); process.exit(0); }
  }
  // o Brevo baixa o PDF do site para anexar; só anexa se couber. Campanha com anexo tem limite de 4 MB
  // somando o anexo e o texto (erro de 30/11/2026 com PDF de 8,4 MB), então o teto é 3,5 MB.
  const maxMb = Number(process.env.NEWSLETTER_ANEXO_MAX_MB || 3.5);
  let anexar = !pdfMb || parseFloat(pdfMb.replace(',', '.')) <= maxMb;
  // logo depois do "Publicar", o site ainda está atualizando (1 a 2 min): espera o PDF estar no ar
  for (let t = 0; anexar && t < 20; t++) {
    const ok = await fetch(pdfUrl, { method: 'HEAD' }).then((r) => r.ok).catch(() => false);
    if (ok) break;
    if (t === 19) { anexar = false; console.log('O PDF não apareceu no site em 5 min: vai só o botão.'); }
    else await new Promise((r) => setTimeout(r, 15000));
  }
  const criar = (comAnexo) => brevo('/emailCampaigns', {
    name: teste ? `[TESTE] ${nomeCampanha} ${new Date().toISOString().slice(11, 16)}` : nomeCampanha,
    subject: assunto,
    previewText: `Hoje: ${limpa(materias[0].titulo)}`.slice(0, 140),
    sender: { name: 'The Summit', email: process.env.NEWSLETTER_REMETENTE },
    replyTo: process.env.NEWSLETTER_REMETENTE,
    htmlContent: montarHtml({ cot, pdfUrl, pdfMb, emPrevia: false, anexo: comAnexo }),
    recipients: { listIds: [Number(process.env.BREVO_LISTA)] },
    ...(comAnexo ? { attachmentUrl: pdfUrl } : {}),
  });
  let campanha;
  try { campanha = await criar(anexar); }
  catch (e) {
    // se o Brevo recusar por causa do anexo (tamanho), manda sem anexo, só com o botão de baixar
    if (!anexar || !/4MB|attachment/i.test(e.message)) throw e;
    console.log(`Brevo recusou o anexo (${e.message.slice(0, 120)}): vai só o botão.`);
    anexar = false;
    campanha = await criar(false);
  }
  if (teste) {
    const para = String(process.env.NEWSLETTER_TESTE || '').split(',').map((s) => s.trim()).filter(Boolean);
    if (!para.length) { console.log('Falta o secret NEWSLETTER_TESTE (e-mails de teste).'); process.exit(0); }
    await brevo(`/emailCampaigns/${campanha.id}/sendTest`, { emailTo: para });
    console.log(`Teste enviado para ${para.length} e-mail(s). Campanha ${campanha.id} fica como rascunho no Brevo.`);
  } else {
    await brevo(`/emailCampaigns/${campanha.id}/sendNow`);
    console.log(`Newsletter enviada para a lista ${process.env.BREVO_LISTA}: ${nomeCampanha}${anexar ? ' (com PDF anexado)' : ' (PDF grande demais: só o botão de baixar)'}.`);
  }
}
