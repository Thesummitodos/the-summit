import { getCollection, type CollectionEntry } from 'astro:content';
import { existsSync } from 'node:fs';

export type Materia = CollectionEntry<'materias'>;
export type Edicao = CollectionEntry<'edicoes'> & { numeroCalc: number };
export type Video = CollectionEntry<'videos'>;

export const TZ = 'America/Sao_Paulo';

export const ED: Record<string, { nome: string; desc: string }> = {
  politica: { nome: 'Política', desc: 'Congresso, governo, STF e TSE: o que decidiram e o que muda.' },
  economia: { nome: 'Economia', desc: 'Mercado, empresas, juros e contas públicas, com o número principal em destaque.' },
  direito: { nome: 'Direito', desc: 'Supremo, tribunais e leis, com linha do tempo e contexto.' },
  religiao: { nome: 'Religião', desc: 'Vaticano e religião no debate público, a partir de fontes oficiais.' },
  mundo: { nome: 'Mundo', desc: 'O que acontece lá fora e tem impacto no Brasil e no Rio.' },
  rio: { nome: 'Rio', desc: 'Estado, Prefeitura e cultura: o que afeta o carioca.' },
  colunas: { nome: 'Colunas e convidados', desc: 'Análise e entrevistas na edição.' },
};

const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
const DIAS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

/** Partes da data no fuso de São Paulo. */
export function partes(d: Date) {
  const f = new Intl.DateTimeFormat('en-CA', { timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false, weekday: 'short' });
  const p: Record<string, string> = {};
  f.formatToParts(d).forEach((x) => (p[x.type] = x.value));
  const wd = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
  return { ano: +p.year, mes: +p.month, dia: +p.day, hora: +p.hour % 24, min: +p.minute, semana: wd };
}

/** Datas sem hora (edições) são tratadas como dia civil, sem fuso. */
export function partesDia(d: Date) {
  return { ano: d.getUTCFullYear(), mes: d.getUTCMonth() + 1, dia: d.getUTCDate(), semana: d.getUTCDay() };
}

export const fmtDia = (d: Date) => { const p = partesDia(d); return `${p.dia} de ${MESES[p.mes - 1]} de ${p.ano}`; };
export const fmtDiaCurto = (d: Date) => { const p = partesDia(d); return `${String(p.dia).padStart(2, '0')}/${String(p.mes).padStart(2, '0')}/${p.ano}`; };
export const fmtData = (d: Date) => { const p = partes(d); return `${p.dia} de ${MESES[p.mes - 1]} de ${p.ano}`; };
export const fmtDataHora = (d: Date) => { const p = partes(d); return `${p.dia} de ${MESES[p.mes - 1]} de ${p.ano}, ${p.hora}h${String(p.min).padStart(2, '0')}`; };
export const diaSemana = (d: Date) => DIAS[partes(d).semana];
export const isoDia = (d: Date) => { const p = partesDia(d); return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`; };
export function hojeISO(agora = new Date()) { const p = partes(agora); return `${p.ano}-${String(p.mes).padStart(2, '0')}-${String(p.dia).padStart(2, '0')}`; }

export function tempoLeitura(m: Materia) {
  if (m.data.tempo_leitura) return m.data.tempo_leitura;
  const palavras = (m.body || '').split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.round(palavras / 200));
}

export const url = (m: Materia) => `/materia/${m.id}`;

/** Retrato do autor em public/uploads/autores/nome-do-autor.jpg (ou '' se não houver). */
export const slugNome = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
export function fotoAutor(nome?: string | null) {
  if (!nome) return '';
  const s = slugNome(nome);
  for (const x of ['jpg', 'jpeg', 'png', 'webp']) if (existsSync(`public/uploads/autores/${s}.${x}`)) return `/uploads/autores/${s}.${x}`;
  return '';
}
/** Foto da matéria. Coluna sem foto usa o retrato do colunista. Nunca aponta para arquivo que não existe. */
export function fotoDe(m: Materia): { arquivo: string; credito: string; alt: string } | null {
  const img = m.data.imagem;
  const arq = img?.arquivo || '';
  if (arq && (!arq.startsWith('/') || existsSync(`public${decodeURI(arq)}`))) return { arquivo: arq, credito: img?.credito && !/a enviar|a definir/i.test(img.credito) ? img.credito : '', alt: img?.alt || m.data.titulo };
  const retrato = m.data.editoria === 'colunas' ? fotoAutor(m.data.autor) : '';
  return retrato ? { arquivo: retrato, credito: '', alt: m.data.autor || '' } : null;
}
export const temFoto = (m: Materia) => !!fotoDe(m);

/** Todas as matérias publicadas, mais recentes primeiro. */
export async function getMaterias(): Promise<Materia[]> {
  const all = await getCollection('materias', (m) => m.data.status === 'publicado');
  return all.sort((a, b) => b.data.data_publicacao.getTime() - a.data.data_publicacao.getTime());
}

/** Edições publicadas com data até hoje (fuso de São Paulo), mais recentes primeiro, com número calculado. */
export async function getEdicoes(agora = new Date()): Promise<Edicao[]> {
  const hoje = hojeISO(agora);
  const all = (await getCollection('edicoes', (e) => e.data.status === 'publicado'))
    .filter((e) => isoDia(e.data.data) <= hoje || e.data.antecipada)
    .sort((a, b) => a.data.data.getTime() - b.data.data.getTime());
  // Número: o informado; se vazio, o anterior + 1 (ou a posição na lista).
  let ultimo = 0;
  const comNumero = all.map((e, i) => {
    const n = e.data.numero || (ultimo ? ultimo + 1 : i + 1);
    ultimo = n;
    return Object.assign(e, { numeroCalc: n }) as Edicao;
  });
  return comNumero.reverse();
}

export async function getEdicaoVigente(agora = new Date()) {
  return (await getEdicoes(agora))[0] || null;
}

export async function getVideos(): Promise<Video[]> {
  const all = await getCollection('videos', (v) => v.data.status === 'publicado');
  return all.sort((a, b) => b.data.data.getTime() - a.data.data.getTime());
}

export async function getConfig() {
  const c = await getCollection('config');
  return c[0].data;
}

/** Matérias dentro da janela de frescor. */
export function frescas(ms: Materia[], dias: number, agora = new Date()) {
  const lim = agora.getTime() - dias * 864e5;
  return ms.filter((m) => m.data.data_publicacao.getTime() >= lim);
}

/** Manchete: destaque=true com menor ordem_destaque; sem marcação, a mais recente. */
export function escolherManchete(ms: Materia[]) {
  const d = ms.filter((m) => m.data.destaque).sort((a, b) => a.data.ordem_destaque - b.data.ordem_destaque || b.data.data_publicacao.getTime() - a.data.data_publicacao.getTime());
  return d[0] || ms[0] || null;
}

/** Autores com página própria (pessoas). Redação e "The Summit" não têm. */
const SEM_PAGINA = ['redacao the summit', 'the summit', 'redacao'];
export function autorSlug(nome: string): string | null {
  const s = (nome || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  if (!s || SEM_PAGINA.includes(s)) return null;
  return s.replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
}
