import rss from '@astrojs/rss';
import type { APIContext } from 'astro';
import { getMaterias, url } from '../lib/site';
export async function GET(context: APIContext) {
  const ms = await getMaterias();
  return rss({
    title: 'The Summit', description: 'Política, economia, religião e direito, temas juntos e misturados.',
    site: context.site!, customData: '<language>pt-br</language>',
    items: ms.slice(0, 50).map((m) => ({ title: m.data.titulo, description: m.data.linha_fina, pubDate: m.data.data_publicacao, link: url(m), categories: [m.data.editoria] })),
  });
}
