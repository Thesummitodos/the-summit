// TROCAR POSTS DA FILA DO DIA (pedido do Henrique, 23/12/2026).
//
// Para quando a edição já saiu, alguns posts já foram ao ar e a gente quer trocar os que AINDA NÃO foram por
// outros (naquele dia: três notícias do Rio no lugar das notícias nacionais que estavam agendadas para 15h, 18h
// e 21h). Sem isto, a única saída seria refazer a edição inteira, que já está publicada no site.
//
// Ele lê um pedido de troca gravado no próprio repositório (bot/robo/troca-fila.json, ou o caminho passado como
// argumento), tira da fila as chaves pedidas (só as que ainda NÃO foram postadas) e põe os itens novos nos
// horários que vagaram. Não mexe em nada que já foi ao ar: a chave postada continua marcada e nunca volta.
//
// Formato do pedido:
// {
//   "dia": "2026-12-23",
//   "base": "https://thesummitbrasil.com.br/insta/2026-12-23-rio",   // pasta pública das imagens
//   "remover": ["2026-12-23/noticia-3", "2026-12-23/noticia-4", "2026-12-23/noticia-5"],
//   "itens": [
//     { "chave": "2026-12-23/rio-1", "titulo": "...", "imagens": ["rio-1-1.jpg", "rio-1-2.jpg", "rio-1-3.jpg"],
//       "legenda": "...", "quando": "2026-12-23T18:00:00.000Z" }
//   ]
// }
// "quando" pode faltar: aí o item herda o horário do post que ele substitui, na mesma ordem.
//
// Uso:  node bot/robo/trocar-posts.mjs [arquivo] [--seco]
//       --seco mostra o que faria e não grava nada no Gist.

import { readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AQUI = dirname(fileURLToPath(import.meta.url));
const fila = await import(pathToFileURL(join(AQUI, 'instagram-fila.mjs')).href);

const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const SECO = process.argv.includes('--seco');
const ARQ = resolve(args[0] || join(AQUI, 'troca-fila.json'));

if (!existsSync(ARQ)) {
  console.log(`Nada a trocar: não achei ${ARQ}.`);
  process.exit(0);
}
const pedido = JSON.parse(readFileSync(ARQ, 'utf8'));
if (!pedido.itens?.length && !pedido.remover?.length) {
  console.log('Nada a trocar: o pedido não tem "itens" nem "remover".');
  process.exit(0);
}

// imagem pode vir como nome de arquivo (vira base/nome) ou como endereço completo
const url = (img) => (/^https?:\/\//.test(img) ? img : `${(pedido.base || '').replace(/\/$/, '')}/${img}`);

const r = await fila.atualizarFila((f) => {
  f.itens ||= [];
  f.postados ||= {};
  const remover = pedido.remover || [];
  const jaForam = remover.filter((k) => f.postados[k]);
  const tirados = f.itens.filter((i) => remover.includes(i.chave) && !f.postados[i.chave]);
  const horarios = tirados.map((i) => i.quando).sort();
  f.itens = f.itens.filter((i) => !tirados.includes(i));

  const novos = pedido.itens.map((it, k) => ({
    chave: it.chave,
    tipo: it.tipo || 'noticia',
    quando: it.quando || horarios[k] || horarios.at(-1) || new Date().toISOString(),
    titulo: it.titulo,
    imagens: (it.imagens || []).map(url),
    legenda: it.legenda || '',
  }));
  // item com chave já postada não entra de novo (regra de ouro da fila: nunca postar a mesma coisa duas vezes)
  const repetidos = novos.filter((i) => f.postados[i.chave]);
  f.itens = [...f.itens, ...novos.filter((i) => !f.postados[i.chave])];
  f.itens.sort((a, b) => Date.parse(a.quando) - Date.parse(b.quando));
  return { tirados, jaForam, novos, repetidos };
}, SECO);

console.log(`Tirados da fila: ${r.tirados.map((i) => i.chave).join(', ') || 'nenhum'}`);
if (r.jaForam.length) console.log(`Já tinham ido ao ar (deixei como estão): ${r.jaForam.join(', ')}`);
for (const i of r.novos) console.log(`Entrou: ${i.quando}  ${i.chave}  ${i.titulo}`);
if (r.repetidos.length) console.log(`Ignorados porque a chave já foi postada: ${r.repetidos.map((i) => i.chave).join(', ')}`);
