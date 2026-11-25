// TESTE NA NUVEM (workflow ia-fotos-teste.yml): escolhe a foto principal de cada matéria da Nº 10 do jeito de
// sempre e com a IA, pelo mesmo caminho que o robô usa (radar/insta/fotos-extras.mjs), e mostra lado a lado
// com o tempo de cada um. Uso: node bot/ia-fotos/teste-nuvem.mjs [edicao.txt]
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buscarFotosExtras } from '../../radar/insta/fotos-extras.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const arq = process.argv[2] || join(AQUI, 'edicao-10.txt');

function lerEdicao(txt) {
  const out = [];
  for (const bloco of txt.replace(/\r/g, '').split(/^=== MATÉRIA ===\s*$/m).slice(1)) {
    const [cab, ...resto] = bloco.split(/^=== (AGENDA|EDIÇÃO) ===/m)[0].split(/^---\s*$/m);
    const m = { corpo: resto.join('---').trim() };
    for (const l of cab.split('\n')) {
      const k = l.match(/^(\w+):\s*(.*)$/);
      if (k) m[k[1]] = k[2].trim();
    }
    out.push(m);
  }
  return out;
}
const materias = lerEdicao(readFileSync(arq, 'utf8'));

async function rodada(nome, ia) {
  if (ia) process.env.IA_FOTOS = ia;
  else delete process.env.IA_FOTOS;
  const t0 = Date.now();
  const r = await buscarFotosExtras(materias, join(AQUI, 'saida', nome), { porMateria: 1 });
  return { r, s: (Date.now() - t0) / 1000 };
}

// MODO=clip (só CLIP) ou MODO=1 (modelo de texto + CLIP; IA_MODELO escolhe o modelo)
const sempre = await rodada('sempre', false);
const comIA = await rodada(`ia-${process.env.MODO || '1'}-${process.env.IA_MODELO || ''}`.replace(/[:.]/g, '-'), process.env.MODO || '1');
console.log(`\n### Modo ${process.env.MODO || '1'} ${process.env.IA_MODELO || ''}`);
const pasta = join(AQUI, 'saida', 'comparar');
mkdirSync(pasta, { recursive: true });
let html = '<meta charset="utf-8"><title>Fotos: sempre x IA</title><style>body{font:14px sans-serif;margin:16px}td{vertical-align:top;padding:6px;border-bottom:1px solid #ccc}img{max-width:300px}</style><table><tr><th>Matéria</th><th>Jeito de sempre</th><th>Com IA</th></tr>';
console.log('\n================ RESULTADO ================');
let iguais = 0;
let semFotoA = 0;
let semFotoB = 0;
materias.forEach((m, i) => {
  const a = sempre.r[i]?.[0];
  const b = comIA.r[i]?.[0];
  if (!a) semFotoA++;
  if (!b) semFotoB++;
  if (a && b && a.url === b.url) iguais++;
  console.log(`${String(i + 1).padStart(2)}. ${m.titulo.slice(0, 70)}\n    sempre: ${a ? a.titulo.slice(5, 80) : '(sem foto)'}\n    com IA: ${b ? `${b.titulo.slice(5, 80)}${b.ia ? '' : '  [escolha de sempre]'}` : '(sem foto)'}`);
  const img = (f, k) => {
    if (!f) return '(sem foto)';
    const n = `${k}${i}.jpg`;
    copyFileSync(f.arq, join(pasta, n));
    return `<img src="${n}"><br>${f.titulo.slice(5)}`;
  };
  html += `<tr><td><b>${m.titulo}</b><br>${m.etiqueta || ''}</td><td>${img(a, 'a')}</td><td>${img(b, 'b')}</td></tr>`;
});
writeFileSync(join(pasta, 'index.html'), html + '</table>');
console.log(`\n${materias.length} matérias. Jeito de sempre: ${sempre.s.toFixed(0)} s, ${semFotoA} sem foto. Com IA: ${comIA.s.toFixed(0)} s, ${semFotoB} sem foto. Mesma foto nos dois: ${iguais}.`);
