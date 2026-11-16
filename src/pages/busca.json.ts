import { getMaterias, ED, url } from '../lib/site';
export async function GET() {
  const ms = await getMaterias();
  const idx = ms.map((m) => ({
    u: url(m), t: m.data.titulo, f: m.data.linha_fina, g: m.data.tag || ED[m.data.editoria].nome,
    i: m.data.imagem?.arquivo || '', b: (m.body || '').replace(/[#*_>`\[\]()]/g, ' ').replace(/\s+/g, ' ').slice(0, 4000),
  }));
  return new Response(JSON.stringify(idx), { headers: { 'Content-Type': 'application/json; charset=utf-8' } });
}
