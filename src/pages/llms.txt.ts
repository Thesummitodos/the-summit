import { getMaterias, getEdicoes, getConfig, ED, url, fmtDia } from '../lib/site';

export async function GET({ site }: { site: URL }) {
  const [ms, eds, cfg] = await Promise.all([getMaterias(), getEdicoes(), getConfig()]);
  const abs = (p: string) => new URL(p, site).href;
  const linhas = [
    '# The Summit (The Summit Brasil)',
    '',
    '> The Summit, também chamado The Summit Brasil, é uma revista informativa diária brasileira de política, economia, religião e direito, com notícias do Brasil e do mundo. A edição sai toda manhã, às 6h, com o resumo do dia anterior, o contexto e o "por que importa" de cada fato, e lista as fontes no fim de cada matéria. É ligada ao Instituto Direito de Todos (IDT) e tem como fundador e editor Matheus Senra.',
    '',
    `Idioma: português do Brasil. Site: ${abs('/')}`,
    cfg.instagram ? `Instagram: ${cfg.instagram}` : '',
    '',
    '## Seções',
    ...Object.entries(ED).map(([k, v]) => `- [${v.nome}](${abs('/editoria/' + k)}): ${v.desc}`),
    `- [Cotações](${abs('/cotacoes')}): dólar, bolsa, juros e outros indicadores do mercado.`,
    '',
    '## Edições',
    `- [Edição de hoje](${abs('/edicao')}): o PDF completo da edição mais recente.`,
    `- [Arquivo de edições](${abs('/edicoes')}): todas as edições anteriores.`,
    ...eds.slice(0, 10).map((e) => `- [Edição Nº ${e.numeroCalc}, ${fmtDia(e.data.data)}](${abs('/edicoes/' + e.id)})`),
    '',
    '## Matérias recentes',
    ...ms.slice(0, 30).map((m) => `- [${m.data.titulo}](${abs(url(m))}): ${m.data.linha_fina}`),
    '',
    '## Outros',
    `- [Quem somos](${abs('/#quem-somos')})`,
    `- [RSS](${abs('/rss.xml')})`,
    `- [Sitemap](${abs('/sitemap-index.xml')})`,
    '',
  ];
  return new Response(linhas.filter((l, i, a) => !(l === '' && a[i - 1] === '')).join('\n'), { headers: { 'Content-Type': 'text/plain; charset=utf-8' } });
}
