// Gera saida/index.html: foto de hoje x foto escolhida pela IA, matéria por matéria.
// Uso: node comparar.mjs resultado-gemma3-4b.json
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const arq = process.argv[2] || 'resultado-gemma3-4b.json';
const res = JSON.parse(readFileSync(join(AQUI, 'saida', arq), 'utf8'));
const modelo = arq.replace(/^resultado-|\.json$/g, '').replace(/-(\d)-/, ':$1').replace(/-/g, '.');
const esc = (s = '') => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const foto = (f, vazio) =>
  f?.img
    ? `<figure><img src="${f.img}" alt="" loading="lazy"><figcaption>${esc(f.legenda || '')}</figcaption></figure>`
    : `<div class="vazio">${vazio}</div>`;

const cartoes = res
  .map(
    (r, i) => `
<article>
  <header><span class="num">${String(i + 1).padStart(2, '0')}</span><div><p class="etq">${esc(r.etiqueta || '')}</p><h2>${esc(r.titulo)}</h2></div></header>
  <div class="par">
    <div class="lado"><p class="rot">Hoje</p>${foto(r.antes, 'Sem foto')}</div>
    <div class="lado ia"><p class="rot">Com IA${r.depois ? ` <span class="nota">nota ${r.depois.nota.toFixed(2)}</span>` : ''}</p>${foto(r.depois, 'Nenhuma foto combinou: a matéria fica sem foto')}</div>
  </div>
  <details><summary>O que a IA pensou</summary>
    <dl><dt>Cena</dt><dd>${esc(r.ia.cena)}</dd><dt>Pessoa</dt><dd>${esc(r.ia.pessoa || '—')}</dd><dt>Buscas</dt><dd>${esc(r.termos.join(' · '))}</dd><dt>3 melhores</dt><dd>${r.top.map(esc).join('<br>')}</dd></dl>
  </details>
</article>`,
  )
  .join('\n');

const html = `<title>Fotos com IA</title>
<meta name="claude:viewport-fit-sides" content="cover">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=PT+Serif:wght@400;700&family=PT+Sans+Narrow:wght@400;700&display=swap">
<style>
/* duas colunas por matéria (hoje | com IA), empilham no celular; cores e letras da revista */
:root {
  --papel: #F2EEE7; --tinta: #1A1714; --cinza: #6B645B; --linha: #D8D0C3; --vermelho: #B8321E; --cartao: #FBF9F5;
  --serif: 'PT Serif', Georgia, serif; --narrow: 'PT Sans Narrow', 'Arial Narrow', sans-serif;
}
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { --papel: #171512; --tinta: #EDE8DF; --cinza: #A39A8E; --linha: #34302A; --vermelho: #E0634C; --cartao: #1F1C18; color-scheme: dark } }
:root[data-theme="dark"] { --papel: #171512; --tinta: #EDE8DF; --cinza: #A39A8E; --linha: #34302A; --vermelho: #E0634C; --cartao: #1F1C18; color-scheme: dark }
body { background: var(--papel); color: var(--tinta); font: 16px/1.5 var(--serif); }
main { max-width: 980px; margin: 0 auto; padding-block: 28px 60px; padding-left: max(16px, env(safe-area-inset-left, 0px)); padding-right: max(16px, env(safe-area-inset-right, 0px)); display: grid; gap: 22px; }
.topo h1 { font: 700 2rem/1.1 var(--serif); margin: 0 0 6px; text-wrap: balance; }
.topo p { margin: 0; color: var(--cinza); font: 400 1rem/1.4 var(--narrow); max-width: 62ch; }
.topo .marca { font: 700 .8rem var(--narrow); letter-spacing: .14em; color: var(--vermelho); text-transform: uppercase; margin-bottom: 8px; }
article { background: var(--cartao); border-top: 3px solid var(--vermelho); padding: 16px; display: grid; gap: 12px; }
article header { display: flex; gap: 12px; align-items: baseline; }
.num { font: 700 .85rem var(--narrow); color: var(--vermelho); font-variant-numeric: tabular-nums; }
.etq { margin: 0; font: 400 .78rem var(--narrow); letter-spacing: .08em; text-transform: uppercase; color: var(--cinza); }
h2 { margin: 2px 0 0; font: 700 1.15rem/1.25 var(--serif); text-wrap: balance; }
.par { display: grid; grid-template-columns: 1fr 1fr; gap: 14px; }
.lado { min-width: 0; display: grid; gap: 6px; align-content: start; }
.rot { margin: 0; font: 700 .78rem var(--narrow); letter-spacing: .12em; text-transform: uppercase; color: var(--cinza); }
.ia .rot { color: var(--vermelho); }
.nota { font-weight: 400; letter-spacing: 0; color: var(--cinza); text-transform: none; margin-left: 6px; }
figure { margin: 0; }
figure img { display: block; width: 100%; aspect-ratio: 4 / 3; object-fit: contain; background: var(--papel); }
figcaption { font: 400 .78rem/1.3 var(--narrow); color: var(--cinza); margin-top: 4px; overflow-wrap: anywhere; }
.vazio { aspect-ratio: 4 / 3; display: grid; place-items: center; text-align: center; padding: 12px; border: 1px dashed var(--linha); color: var(--cinza); font: 400 .9rem var(--narrow); }
details { font: 400 .85rem/1.4 var(--narrow); color: var(--cinza); }
summary { cursor: pointer; color: var(--tinta); }
summary:focus-visible { outline: 2px solid var(--vermelho); outline-offset: 2px; }
dl { display: grid; grid-template-columns: max-content 1fr; gap: 4px 12px; margin: 8px 0 0; }
dt { font-weight: 700; color: var(--tinta); }
dd { margin: 0; min-width: 0; overflow-wrap: anywhere; }
@media (max-width: 560px) { .par { grid-template-columns: 1fr; } }
</style>
<main>
  <section class="topo">
    <p class="marca">Teste · Edição Nº 10</p>
    <h1>Fotos com IA local</h1>
    <p>À esquerda, a foto que o robô escolhe hoje. À direita, a escolhida com a IA (${esc(modelo)} + CLIP): a IA lê a matéria e diz o que buscar; o CLIP olha cada foto e escolhe a que mais combina. Nada disso está no ar ainda.</p>
  </section>
${cartoes}
</main>`;
writeFileSync(join(AQUI, 'saida', 'index.html'), html);
console.log(`saida/index.html (${res.length} matérias)`);
