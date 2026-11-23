// Junta a receita de redação (cabeçalho + formato do montador + exemplo real) num arquivo só,
// RECEITA-REDACAO.md, que o Matheus coloca uma vez nas instruções do projeto "The Summit · Redação" no Claude.
import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const cab = readFileSync(join(AQUI, 'RECEITA-REDACAO-cabecalho.md'), 'utf8').trim();
let formato = readFileSync(join(AQUI, '..', 'montador', 'FORMATO-EDICAO.md'), 'utf8');
formato = formato
  .slice(formato.indexOf('## 1.'))
  .replace(/\n## O que o programa faz sozinho[\s\S]*$/, '')
  .replace(/^- Coluna: .*\n/m, '')
  .replace(/Editorial, Brasil, Rio de Janeiro, Direito, Economia e Mercados, Mundo, Religião, Briefing, Convidado ou Coluna/, 'Editorial, Brasil, Rio de Janeiro, Direito, Economia e Mercados, Mundo, Religião ou Briefing')
  .replace(/^## /gm, '### ');
const exemplo = readFileSync(join(AQUI, '_exemplo.txt'), 'utf8').trim();

const receita = `${cab}

## Formato do arquivo

O arquivo tem blocos. Cada bloco começa com uma linha de marcação (\`=== EDIÇÃO ===\`, \`=== MATÉRIA ===\`, \`=== AGENDA ===\`). Dentro de cada bloco vêm os campos (\`campo: valor\`, um por linha), depois uma linha só com \`---\`, e depois o texto.

${formato.trim()}

## Exemplo real de matéria da revista (siga o tom e a estrutura)

\`\`\`
${exemplo}
\`\`\`
`;
writeFileSync(join(AQUI, 'RECEITA-REDACAO.md'), receita);
console.log(`RECEITA-REDACAO.md: ${receita.length} caracteres`);
