// CLIP: dá uma nota de "quanto esta foto combina com este texto" (o modelo olha a imagem de verdade).
// Roda no processador, sem placa de vídeo. O modelo é baixado uma vez e fica em cache na pasta "modelos".
import { AutoTokenizer, AutoProcessor, CLIPTextModelWithProjection, CLIPVisionModelWithProjection, RawImage, env } from '@huggingface/transformers';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

env.cacheDir = join(dirname(fileURLToPath(import.meta.url)), 'modelos');
const NOME = process.env.CLIP_MODELO || 'Xenova/clip-vit-base-patch16';

let tok, proc, mTexto, mImagem;
async function carregar() {
  if (mTexto) return;
  tok = await AutoTokenizer.from_pretrained(NOME);
  proc = await AutoProcessor.from_pretrained(NOME);
  mTexto = await CLIPTextModelWithProjection.from_pretrained(NOME, { dtype: 'q8' });
  mImagem = await CLIPVisionModelWithProjection.from_pretrained(NOME, { dtype: 'q8' });
}

const normal = (v) => {
  const n = Math.hypot(...v);
  return v.map((x) => x / n);
};

// vetores dos textos (em inglês: o CLIP foi treinado em inglês)
export async function vetoresTexto(textos) {
  await carregar();
  const { text_embeds: e } = await mTexto(tok(textos, { padding: true, truncation: true }));
  const d = e.dims[1];
  return textos.map((_, i) => normal(Array.from(e.data.slice(i * d, (i + 1) * d))));
}

// vetor de uma imagem (arquivo local)
export async function vetorImagem(arq) {
  await carregar();
  const { image_embeds: e } = await mImagem(await proc(await RawImage.read(arq)));
  return normal(Array.from(e.data));
}

export const parecido = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
