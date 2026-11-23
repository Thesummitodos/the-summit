// Tira "fotos" (PNG) de páginas de um PDF, para conferir o visual. Só para teste.
// Uso: node testes/montador/ver-paginas.mjs "arquivo.pdf" 1 2 5
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const AQUI = dirname(fileURLToPath(import.meta.url));
const [arq, ...paginas] = process.argv.slice(2);
const doc = await getDocument({ data: new Uint8Array(readFileSync(resolve(arq))), verbosity: 0 }).promise;
const pasta = join(AQUI, 'saida', 'paginas');
mkdirSync(pasta, { recursive: true });
for (const p of paginas.length ? paginas.map(Number) : [1]) {
  const page = await doc.getPage(p);
  const vp = page.getViewport({ scale: 1.4 });
  const canvas = createCanvas(vp.width, vp.height);
  await page.render({ canvasContext: canvas.getContext('2d'), viewport: vp, canvas }).promise;
  const out = join(pasta, `pagina-${String(p).padStart(2, '0')}.png`);
  writeFileSync(out, canvas.toBuffer('image/png'));
  console.log(out);
}
