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
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const vp = pg.getViewport({ scale: (largura / base.width) * dpr });
  canvas.width = Math.floor(vp.width); canvas.height = Math.floor(vp.height);
  await pg.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport: vp }).promise;
}
export async function capa(url: string, el: HTMLElement) {
  try {
    const cv = document.createElement('canvas');
    cv.setAttribute('role', 'img'); cv.setAttribute('aria-label', 'Capa da edição');
    await render(url, 1, cv, Math.max(240, el.clientWidth || 300));
    el.replaceWith(cv);
  } catch { el.textContent = 'Capa indisponível'; }
}
