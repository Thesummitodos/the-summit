// MOLDE "EDITAL" (modelo B, escolhido pelo Henrique em 11/12/2026): a edição em formato de newsletter longa, uma
// coluna centralizada em A4, no visual do site (creme, preto e vermelho; PT Serif no texto e nos títulos, PT Sans
// Narrow nas etiquetas). Ordem: topo, abertura, "Na edição de hoje", "Giro rápido", as matérias separadas por
// "• • • •" (foto com crédito, parágrafos com o começo em negrito, quadro de contexto, números), "Aspas do dia",
// "Foto do dia", agenda, fontes, "Sua voz" (perguntas ao leitor), "até amanhã" e a arte da semana na última página.
// Montado por montar.mjs (MOLDE=edital, o padrão): as fotos e o texto vêm de lá; aqui só o desenho.

import { existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// retrato do colunista (o mesmo do site: public/uploads/autores/nome-do-autor.jpg), pequeno ao lado do nome
const SITE = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const slugAutor = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const retratoDe = (autor) => ['jpg', 'jpeg', 'png'].map((x) => join(SITE, 'public', 'uploads', 'autores', `${slugAutor(autor)}.${x}`)).find(existsSync);

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];

const CSS = `@page{size:A4;margin:14mm 0}
*{box-sizing:border-box;margin:0;padding:0}
body{background:#fff;font:400 10.5pt/1.62 "PT Serif",Georgia,serif;color:#191612;-webkit-print-color-adjust:exact;print-color-adjust:exact}
.col{width:150mm;margin:0 auto}
strong,b{font-weight:700}
.topo{text-align:center;padding:0 0 4mm;border-bottom:.8pt solid #191612;margin-bottom:6mm}
.marca{font:700 28pt/1 "PT Serif",serif;letter-spacing:1pt}
.dt{display:flex;justify-content:space-between;font:400 8.5pt "PT Sans Narrow",sans-serif;color:#5E574F;border-top:.8pt solid #d9d2c5;margin-top:3mm;padding-top:2mm}.dt b{color:#191612}
.card{background:#F2EEE7;padding:7mm 7mm 5mm;margin-bottom:6mm}
.card:not(.mat){break-inside:avoid}
.card.colu{break-before:page;break-inside:avoid} /* coluna: sempre numa página só, começando no alto */
.kick{font:700 8.5pt "PT Sans Narrow",sans-serif;color:#B3321F;margin-bottom:1.5mm;text-align:center;break-after:avoid}
.card h2{font:700 18pt/1.18 "PT Serif",serif;margin-bottom:3mm;text-align:center;break-after:avoid}
.abre h1{font:700 20pt/1.15 "PT Serif",serif;margin-bottom:3mm;text-align:center}
.abre p{font-size:11.5pt;color:#4a443d;text-align:center}.ass{margin-top:3mm;font:700 8.5pt "PT Sans Narrow",sans-serif;color:#B3321F;text-align:center}
.sum{padding:0 0 6mm}.sum h3{font:700 9pt "PT Sans Narrow",sans-serif;border-top:2.5pt solid #191612;padding-top:2mm;margin-bottom:1mm}
.sum ol{list-style:none;counter-reset:n}.sum li{counter-increment:n;padding:2mm 0;border-bottom:.6pt solid #d9d2c5;font-weight:700;display:flex;gap:3mm}
.sum li::before{content:counter(n);color:#B3321F;font:700 13pt/1 "PT Serif",serif;width:5mm;flex:none}
.cab{break-inside:avoid}
.fina{text-align:center;color:#4a443d;font-size:10.5pt;margin:0 4mm 4mm}
.autor{text-align:center;font:700 8.5pt "PT Sans Narrow",sans-serif;color:#5E574F;margin:-2mm 0 4mm}
.assin{display:flex;align-items:center;justify-content:center;gap:3mm;margin:-1mm 0 4mm}
.assin img{width:12mm;height:12mm;border-radius:50%;object-fit:cover;display:block}
.assin div{font:700 8.5pt/1.3 "PT Sans Narrow",sans-serif;color:#5E574F;text-align:left}.assin div span{display:block;font-weight:400}
figure{margin:0 0 4mm}figure img{width:100%;display:block;max-height:105mm;object-fit:cover}
figcaption{font:400 7.5pt "PT Sans Narrow",sans-serif;color:#5E574F;text-align:right;margin-top:1.5mm}
.mat p{margin-bottom:3mm;break-inside:avoid}
.mat p strong:first-child::before{content:"";display:inline-block;width:5pt;height:5pt;background:#B3321F;margin:0 5pt 1.5pt 0}
.mat p.pergunta strong::before{display:none}
ul,ol{margin:0 0 3mm 5mm}li{margin-bottom:1.5mm;break-inside:avoid}li::marker{color:#B3321F}
.quadro{border-left:2.5pt solid #E2A23B;background:#fff;padding:3mm 4mm;margin:0 0 3mm;font-size:10pt;break-inside:avoid}
.quadro h4{font:700 9pt "PT Sans Narrow",sans-serif;margin-bottom:1mm}.quadro ul{margin-bottom:0}.quadro p{margin-bottom:1mm}
.nums{display:grid;grid-template-columns:repeat(auto-fit,minmax(30mm,1fr));border-top:2.5pt solid #191612;margin:1mm 0 4mm;break-inside:avoid}
.nums div{padding:2.5mm 2mm;border-right:.6pt solid #d9d2c5}.nums div:last-child{border:0}
.nums b{display:block;font:700 13pt/1.15 "PT Serif",serif;font-variant-numeric:tabular-nums}.nums span{display:block;font:400 8pt/1.3 "PT Sans Narrow",sans-serif;color:#5E574F;margin-top:1mm}
.comp{font:400 7.5pt "PT Sans Narrow",sans-serif;text-align:right;color:#5E574F;margin-top:2mm}
.sep{text-align:center;letter-spacing:4pt;margin:2mm 0 6mm;font-size:9pt;color:#B3321F}
.aspas,.fotodia{break-inside:avoid;margin-bottom:6mm;text-align:center}
.aq{font:700 40pt/.6 "PT Serif",serif;color:#B3321F;margin-top:4mm}
.aspas blockquote{font:italic 400 14pt/1.45 "PT Serif",serif;margin:2mm 8mm 3mm}.aspas cite{font:700 9pt "PT Sans Narrow",sans-serif;color:#5E574F;font-style:normal}
.fotodia img{width:100%;display:block;max-height:110mm;object-fit:cover;margin:2mm 0}.fotodia p{font-size:9pt;text-align:left}
.giro ul{margin-top:2mm}
.opina{margin-top:4mm;display:flex;flex-wrap:wrap;gap:2mm;align-items:center}.opina b{width:100%;font:700 10pt "PT Serif",serif}
.opina span{border:.8pt solid #191612;padding:1mm 3mm;font:400 9pt "PT Sans Narrow",sans-serif;white-space:nowrap}
.leitor{margin-top:4mm;padding:3mm 4mm;border:1pt dashed #191612}.leitor b{display:block;font-size:9.5pt}.leitor span{font-size:9pt}
.fim .siga{color:#E2A23B;text-align:left;margin-bottom:2mm}.fim .vant{list-style:none;margin:4mm 0}.fim .vant li{color:#F2EEE7;padding:1.5mm 0;border-top:.6pt solid #3a342d}.fim .vant li::before{content:"";display:inline-block;width:5pt;height:5pt;background:#B3321F;margin:0 5pt 1.5pt 0}
.fim .cta{background:#B3321F;color:#fff;font:700 15pt/1.25 "PT Serif",serif;padding:4mm 5mm;margin-top:2mm}.fim .cta span{display:block;font:400 9pt "PT Sans Narrow",sans-serif;color:#F2EEE7;margin-top:1mm}
.fim{background:#191612;color:#F2EEE7;padding:8mm 7mm;break-inside:avoid}.fim h2{font:700 22pt "PT Serif",serif}.fim p{color:#cfc6b6}
.rod{margin-top:5mm;padding-top:3mm;border-top:.6pt solid #3a342d;display:flex;gap:4mm;align-items:baseline;font:400 8pt "PT Sans Narrow",sans-serif;color:#cfc6b6}.rod .marca{font-size:14pt;color:#F2EEE7}
.nq{white-space:nowrap}
/* última página: arte da semana (4 por mês, caneca) */
.arte{break-before:page;width:150mm;margin:0 auto}
.arte .as{height:205mm;overflow:hidden}.arte .as svg{display:block;width:100%;height:100%}
.arte .pe{background:#191612;color:#F2EEE7;padding:5mm 6mm;display:flex;gap:5mm;align-items:center}
.arte .n{font:700 30pt/1 "PT Serif",serif;color:#E2A23B;white-space:nowrap}.arte .n span{font-size:15pt;color:#cfc6b6}
.arte .rot{font:700 8pt "PT Sans Narrow",sans-serif;color:#E2A23B}.arte .t{font:700 12.5pt/1.25 "PT Serif",serif;margin:1mm 0}.arte .s{font:400 8.5pt "PT Sans Narrow",sans-serif;color:#cfc6b6}
`;

const semMd = (s = '') => String(s).replace(/\*\*(.+?)\*\*/g, '$1').replace(/\*([^*]+)\*/g, '$1');

// ed: edição lida (lerEdicao); f: funções do montador (esc, inline, par, corpoHTML, fotoDe, extraDe, arteDaSemana, resumida)
function assinatura(autor, esc = (s) => s) {
  const r = retratoDe(autor);
  if (!r) return `<div class="autor">por ${esc(autor)}</div>`;
  const desc = /matheus/i.test(autor) ? 'fundador e editor do The Summit' : 'colunista do The Summit';
  return `<div class="assin"><img src="${pathToFileURL(r).href}" alt="${esc(autor)}"><div>por ${esc(autor)}<span>${desc} · Imagem: reprodução</span></div></div>`;
}

export function htmlEdital(ed, f) {
  const { edicao: e, materias, agenda } = ed;
  const [d, mes, a] = (e.data || '').split('/').map(Number);
  const dia = new Date(Date.UTC(a, mes - 1, d, 12));
  const palavras = materias.reduce((s, m) => s + (m.corpo || '').split(/\s+/).length, 0);
  const minutos = Math.max(3, Math.round(palavras / 220));
  const { esc, inline, par } = f;

  // abertura: escrita pelo Claude (abertura_titulo / abertura no bloco EDIÇÃO) ou, sem ela, as manchetes do dia
  const tituloAbre = e.abertura_titulo || 'bom dia';
  const textoAbre = e.abertura
    ? inline(e.abertura)
    : `bom dia. ${esc(materias.slice(0, 3).map((m) => semMd(m.titulo).replace(/[.:].*$/, '')).join('; '))}. tudo o que mexe no seu bolso e nos seus direitos, em ${minutos} minutos.`;

  const giro = (e.chamadas || []).map((c) => (par(c, 1) ? `<li><strong>${esc(par(c, 0))}:</strong> ${inline(par(c, 1))}</li>` : `<li>${inline(c)}</li>`)).join('');

  let aspas = null; // a 1ª citação da edição
  let fotoDia = null; // a 1ª foto extra que sobrou (com legenda)
  const blocos = materias.map((m, i) => {
    const ehColuna = /coluna|convidado|editorial/i.test(m.secao || '');
    if (!aspas && m.citacao && par(m.citacao, 0)) aspas = { t: par(m.citacao, 0), q: par(m.citacao, 1) };
    const ft = f.fotoDe(m);
    if (!fotoDia) {
      const x = f.extraDe(i);
      if (x) fotoDia = x;
    }
    const nums = (m.numeros || []).filter((n) => par(n, 0)).slice(0, 4);
    const corpo = f.resumida(m) && m.corpoResumo ? m.corpoResumo : m.corpo || '';
    return `<section class="card mat${ehColuna ? ' colu' : ''}" data-mat="${i}">
<div class="cab"><div class="kick">${esc([m.secao, m.etiqueta].filter(Boolean).join(' · '))}</div><h2>${inline(m.titulo)}</h2>
${m.linha_fina ? `<p class="fina">${inline(m.linha_fina)}</p>` : ''}${ehColuna && m.autor ? assinatura(m.autor, esc) : ''}
${ft ? `<figure><img src="${ft.src}">${ft.legenda ? `<figcaption>${ft.legenda}</figcaption>` : ''}</figure>` : ''}</div>
${nums.length ? `<div class="nums">${nums.map((n) => `<div><b>${esc(par(n, 0))}</b><span>${esc(par(n, 1))}</span></div>`).join('')}</div>` : ''}
${f.corpoHTML(corpo).join('\n')}
${f.resumida(m) && m.cortou ? `<p><strong>Continua no site:</strong> thesummitbrasil.com.br</p>` : ''}
<div class="comp">thesummitbrasil.com.br</div></section><div class="sep">• • • •</div>`;
  });

  const listaAgenda = (agenda || '').split('\n').filter((l) => /^\s*-\s/.test(l)).map((l) => `<li>${inline(l.replace(/^\s*-\s+/, ''))}</li>`).join('');
  const fontes = [...new Set(materias.flatMap((m) => (m.fontes || []).map((x) => x.split(':')[0].trim())))].filter(Boolean);
  const logo = 'THE SUMMIT';

  return `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8">
<link href="https://fonts.googleapis.com/css2?family=PT+Serif:ital,wght@0,400;0,700;1,400;1,700&family=PT+Sans+Narrow:wght@400;700&display=block" rel="stylesheet">
<style>${CSS}</style></head><body><div class="col">
<header class="topo"><div class="marca">${logo}</div><div class="dt"><b>Nº ${esc(e.numero)} · ${esc(e.data)}</b><span>${DIAS[dia.getUTCDay()]}, ${d} de ${MESES[mes - 1]} de ${a} · tempo de leitura: ${minutos} minutos</span></div></header>
<section class="card abre"><h1>${esc(tituloAbre)}</h1><p>${textoAbre}</p><div class="ass">Redação The Summit</div></section>
<section class="sum"><h3>Na edição de hoje</h3><ol>${materias.map((m) => `<li><span>${inline(m.titulo)}</span></li>`).join('')}</ol></section>
${giro ? `<section class="card giro"><div class="kick">Giro rápido</div><h2>O que você precisa saber</h2><ul>${giro}</ul></section><div class="sep">• • • •</div>` : ''}
${blocos.join('\n')}
${aspas ? `<section class="aspas"><div class="kick">Aspas do dia</div><div class="aq">“</div><blockquote>${inline(aspas.t)}</blockquote>${aspas.q ? `<cite>${esc(aspas.q)}</cite>` : ''}</section><div class="sep">• • • •</div>` : ''}
${fotoDia ? `<section class="fotodia"><div class="kick">Foto do dia</div><img src="${fotoDia.src}"><p>${fotoDia.legenda}</p></section><div class="sep">• • • •</div>` : ''}
${listaAgenda ? `<section class="card"><div class="kick">Serviço</div><h2>Agenda de amanhã</h2><ul>${listaAgenda}</ul></section>` : ''}
${fontes.length ? `<section class="card"><div class="kick">Fontes</div><p>${esc(fontes.join(', '))}. Cada número desta edição foi conferido em pelo menos duas fontes.</p></section>` : ''}
<section class="card"><div class="kick">Sua voz</div><h2>O leitor também escreve aqui</h2>
<div class="opina"><b>Na sua visão, a edição de hoje foi imparcial?</b><span>Sim, foi imparcial</span><span>Não, puxou para a esquerda</span><span>Não, puxou para a direita</span></div>
<div class="opina"><b>O que você achou da edição de hoje?</b><span>Ótima</span><span>Boa</span><span>Mediana</span><span>Ruim</span></div>
<div class="leitor"><b>Opinião do leitor</b><span>Responda no Instagram @thesummitodos: o melhor comentário sobre esta edição sai na próxima.</span></div></section>
<section class="fim"><div class="kick siga">Siga o The Summit</div><h2>Notícia nova todo dia</h2>
<p>O que mexe no seu bolso e nos seus direitos, explicado em poucos minutos e conferido em pelo menos duas fontes.</p>
<ul class="vant"><li>Às 6h: a edição no site, no seu e-mail e o carrossel no Instagram</li><li>Ao longo do dia: cada notícia explicada num post</li><li>Nos stories: o resumo do dia em um minuto</li></ul>
<div class="cta">Siga @thesummitodos e ative as notificações<span>Gostou? Mande esta edição para quem precisa saber.</span></div>
<div class="rod"><span class="marca">${logo}</span><span>thesummitbrasil.com.br · @thesummitodos · até amanhã</span></div></section>
</div>
</body></html>`;
}
