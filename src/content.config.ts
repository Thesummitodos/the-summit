import { defineCollection } from 'astro:content';
import { glob, file } from 'astro/loaders';
import { z } from 'astro/zod';

export const EDITORIAS = ['politica', 'economia', 'direito', 'religiao', 'mundo', 'rio', 'colunas'] as const;

const materias = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/materias', generateId: ({ data, entry }) => String(data.slug || entry.replace(/\.md$/, '').replace(/^\d{4}-\d{2}-\d{2}-/, '')) }),
  schema: z.object({
    titulo: z.string(),
    slug: z.string(),
    linha_fina: z.string().default(''),
    editoria: z.enum(EDITORIAS),
    tag: z.string().default(''),
    data_publicacao: z.coerce.date(),
    edicao: z.coerce.date().optional().nullable(),
    autor: z.string().default('Redação The Summit'),
    tempo_leitura: z.coerce.number().optional().nullable(),
    status: z.enum(['rascunho', 'publicado']).default('rascunho'),
    destaque: z.boolean().default(false),
    ordem_destaque: z.coerce.number().default(0),
    ao_vivo: z.boolean().default(false),
    imagem: z.object({
      arquivo: z.string().optional().nullable().default(''),
      credito: z.string().optional().nullable().default('Foto a enviar'),
      alt: z.string().optional().nullable().default(''),
    }).optional().nullable(),
    video: z.string().optional().nullable().default(''),
    legenda_video: z.string().optional().nullable().default(''),
    fontes: z.array(z.string()).default([]),
    por_que_importa: z.string().default(''),
    numeros: z.array(z.object({ valor: z.string(), legenda: z.string() })).optional().nullable().default([]),
    citacao: z.object({ texto: z.string(), autor: z.string().optional().nullable() }).optional().nullable(),
    linha_do_tempo: z.array(z.object({ data: z.string(), texto: z.string() })).optional().nullable().default([]),
    relacionadas: z.array(z.string()).optional().nullable().default([]),
  }),
});

const edicoes = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/edicoes', generateId: ({ entry }) => entry.replace(/\.md$/, '') }),
  schema: z.object({
    data: z.coerce.date(),
    numero: z.coerce.number().optional().nullable(),
    pdf: z.string(),
    capa: z.string().optional().nullable().default(''),
    paginas_total: z.coerce.number().optional().nullable(),
    paginas: z.array(z.object({ pagina: z.coerce.number(), titulo: z.string(), materia: z.string().optional().nullable() })).optional().nullable().default([]),
    status: z.enum(['rascunho', 'publicado']).default('publicado'),
    // publicada pelo robô na véspera: já aparece como a edição atual, sem esperar a data (pedido do Henrique, 09/12)
    antecipada: z.boolean().optional().nullable(),
  }),
});

const videos = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './content/videos', generateId: ({ entry }) => entry.replace(/\.md$/, '') }),
  schema: z.object({
    titulo: z.string(),
    arquivo: z.string(),
    legenda: z.string().optional().nullable().default(''),
    editoria: z.string().optional().nullable().default(''),
    duracao: z.string().optional().nullable().default(''),
    data: z.coerce.date(),
    materia: z.string().optional().nullable().default(''),
    credito: z.string().optional().nullable().default(''),
    status: z.enum(['rascunho', 'publicado']).default('publicado'),
  }),
});

const config = defineCollection({
  loader: file('./content/config/site.yml'),
  schema: z.object({
    whatsapp: z.string().default(''),
    newsletter: z.string().default(''),
    newsletter_form: z.string().default(''),
    newsletter_campo: z.string().default('email'),
    instagram: z.string().default(''),
    email_contato: z.string().default(''),
    janela_frescor_dias: z.coerce.number().default(2),
    quem_somos_titulo: z.string(),
    lema: z.string(),
    quem_somos_texto: z.string(),
    responsavel: z.string(),
    ligacao: z.string(),
    compromisso: z.string(),
    topicos: z.array(z.object({ rotulo: z.string(), link: z.string() })).default([]),
    sobremesa: z.array(z.object({ titulo: z.string(), texto: z.string() })).default([]),
  }),
});

export const collections = { materias, edicoes, videos, config };
