// Grava a cópia das cotações do Banco Central que o site usa quando o BC recusa a Cloudflare.
//   public/dados/cotacoes.json      resumo de todas as séries (faixa do topo, painel da home, tabelas)
//   public/dados/series/<id>.json   até 10 anos de pontos de cada série (gráficos das páginas de cotação)
// Roda no GitHub (workflow cotacoes.yml) e também no PC: node scripts/cotacoes-copia.mjs
// Usa as mesmas funções de functions/api/cotacoes.js. Série que falhar mantém a cópia anterior.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { buscaResumos, buscaHistorico, IDS } from '../functions/api/cotacoes.js';

const DIR = new URL('../public/dados/', import.meta.url);
mkdirSync(new URL('series/', DIR), { recursive: true });

const ler = (u) => { try { return JSON.parse(readFileSync(u, 'utf8')); } catch { return null; } };

// resumo: o que falhar agora fica com o valor da cópia anterior
const antes = ler(new URL('cotacoes.json', DIR));
const velho = new Map((antes?.itens || []).filter((i) => i.ok).map((i) => [i.id, i]));
const itens = (await buscaResumos()).map((i) => (i.ok || !velho.has(i.id) ? i : velho.get(i.id)));
const ok = itens.filter((i) => i.ok).length;
if (!ok) throw new Error('Banco Central não respondeu nenhuma série');
writeFileSync(new URL('cotacoes.json', DIR), JSON.stringify({ itens }) + '\n');
console.log(`resumo: ${ok} de ${itens.length} séries`);

// histórico de cada série, uma por vez (o BC recusa muitos pedidos juntos)
let falhas = 0;
for (const id of IDS) {
  const arq = new URL(`series/${id}.json`, DIR);
  try {
    const pontos = await buscaHistorico(id);
    if (!pontos.length) throw new Error('vazio');
    writeFileSync(arq, JSON.stringify({ id, pontos }) + '\n');
    console.log(`${id}: ${pontos.length} pontos, último ${pontos[pontos.length - 1].d}`);
  } catch (e) {
    falhas++;
    console.log(`${id}: falhou (${e.message})${existsSync(arq) ? ', mantém a cópia anterior' : ''}`);
  }
}
if (falhas === IDS.length) throw new Error('nenhum histórico baixado');
