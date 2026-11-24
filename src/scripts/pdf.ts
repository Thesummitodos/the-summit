// Renderização de PDF no navegador (pdf.js): capa automática (página 1), contagem de páginas e leitor.
import * as pdfjs from 'pdfjs-dist';
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
pdfjs.GlobalWorkerOptions.workerSrc = workerUrl;

const docs = new Map<string, Promise<any>>();
export function abrir(url: string) {
  if (!docs.has(url)) docs.set(url, pdfjs.getDocument({ url }).promise);
  return docs.get(url)!;
}
export async function paginas(url: string) {
  try { return (await abrir(url)).numPages as number; } catch { return 0; }
}
export async function render(url: string, n: number, canvas: HTMLCanvasElement, largura: number) {
  const doc = await abrir(url);
  const pg = await doc.getPage(n);
  const base = pg.getViewport({ scale: 1 });
  // nitidez: desenha com folga (no mínimo o dobro do tamanho na tela) e o navegador reduz, deixando letra e foto nítidas
  // mesmo em tela comum ou com zoom; teto de 2.900 px de largura para não pesar no celular
  const dpr = window.devicePixelRatio || 1;
  const fator = Math.min(Math.max(dpr * 1.5, 2), 4);
  const px = Math.min(largura * fator, 2900);
  const vp = pg.getViewport({ scale: px / base.width });
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
  await pg.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
}
export async function capa(url: string, el: HTMLElement) {
  try {
    const cv = document.createElement('canvas');
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Capa da edição');
    await render(url, 1, cv, Math.max(320, el.clientWidth || 340));
    el.replaceWith(cv);
  } catch { el.textContent = 'Capa indisponível'; }
}
