// PUBLICAR NO SITE (botão 🌐 do Telegram): transforma a edição em texto (a mesma que virou o PDF) nas páginas
// do site e grava tudo de uma vez no GitHub (um commit no main). A Cloudflare reconstrói o site sozinha em 1 a 2 min.
//   content/materias/AAAA-MM-DD-slug.md   uma por matéria (texto, foto com crédito, fontes, números, citação)
//   content/edicoes/AAAA-MM-DD.md         a edição (número, PDF, páginas ligadas às matérias)
//   public/uploads/edicoes/AAAA-MM-DD.pdf o PDF que foi para o Telegram
//   public/uploads/AAAA-MM-DD/*.jpg        as fotos principais (as mesmas da revista)
// Mesmas regras do importador do PDF (scripts/importar-edicao.mjs): editoria pela seção, sem travessão, manchete
// marcada como destaque. Publicar de novo a mesma edição atualiza os mesmos arquivos (mesmo slug).
import { createHash } from 'node:crypto';

const UA = { 'User-Agent': 'TheSummitRobo/1.0 (thesummitbrasil.com.br)' };

// ---------------------------------------------------------------- leitura da edição em texto (FORMATO-EDICAO.md)
export function lerEdicao(txt) {
  const blocos = txt.replace(/\r/g, '').split(/^=== (EDIÇÃO|MATÉRIA|AGENDA) ===\s*$/m).slice(1);
  const out = { edicao: {}, materias: [], agenda: '' };
  for (let i = 0; i < blocos.length; i += 2) {
    const tipo = blocos[i];
    const [cab, ...resto] = blocos[i + 1].split(/^---\s*$/m);
    const corpo = resto.join('---').trim();
    const campos = {};
    let lista = null;
    for (const l of cab.split('\n')) {
      if (!l.trim()) continue;
      const item = l.match(/^\s*-\s+(.*)$/);
      if (item && lista) {
        campos[lista].push(item[1].trim());
        continue;
      }
      const m = l.match(/^([a-z_]+):\s*(.*)$/);
      if (!m) continue;
      if (m[2] === '') campos[(lista = m[1])] = [];
      else {
        lista = null;
        campos[m[1]] = m[2].trim();
      }
    }
    if (tipo === 'EDIÇÃO') out.edicao = campos;
    else if (tipo === 'MATÉRIA') out.materias.push({ ...campos, corpo });
    else out.agenda = corpo;
  }
  return out;
}

const norm = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function slugify(s, max = 60) {
  let slug = norm(s).replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (slug.length > max) slug = slug.slice(0, max).replace(/-[^-]*$/, '');
  return slug || 'materia';
}
const travessao = (s = '') => String(s).replace(/\s*[—–]\s*/g, ', ').replace(/,\s*,/g, ',');
const yaml = (s = '') => JSON.stringify(String(s ?? ''));
const lista = (v) => (Array.isArray(v) ? v : v ? [v] : []);

function editoriaDe(m) {
  const t = norm(`${m.secao || ''} ${m.etiqueta || ''}`);
  if (/editorial|coluna|convidado/.test(t)) return 'colunas';
  if (/briefing/.test(t)) return /ajuste|fiscal|economia|juros|dolar|mercado/.test(t) ? 'economia' : 'politica';
  if (/rio de janeiro|^rio\b/.test(t)) return 'rio';
  if (/direito|stf/.test(t)) return 'direito';
  if (/mundo/.test(t)) return 'mundo';
  if (/religi/.test(t)) return 'religiao';
  if (/economia|mercado/.test(t)) return 'economia';
  return 'politica';
}
function autorDe(m) {
  if (m.autor) return m.autor;
  if (/editorial/i.test(m.secao || '')) return 'The Summit';
  if (/coluna/i.test(m.secao || '')) return 'Matheus Senra';
  return 'Redação The Summit';
}
// corpo do formato da revista -> Markdown do site: quadro vira intertítulo + lista; nada de travessão
function corpoDoSite(corpo) {
  return travessao(
    corpo
      .replace(/^:::quadro\s+(.*)$/gm, '## $1')
      .replace(/^:::\s*$/gm, '')
      .replace(/\n{3,}/g, '\n\n')
      .trim(),
  );
}
// "Davi Alcolumbre em reunião. Imagem: Agência Senado / Wikimedia Commons (CC BY 2.0)" -> alt + crédito
function separarLegenda(leg = '') {
  const i = leg.search(/Imagem:/i);
  if (i < 0) return { alt: leg.trim(), credito: leg ? 'Imagem: reprodução' : 'Foto a enviar' };
  return { alt: leg.slice(0, i).replace(/[.\s]+$/, '').trim(), credito: leg.slice(i).trim() };
}

// ---------------------------------------------------------------- downloads
async function baixar(url, tentativas = 3) {
  for (let t = 0; t < tentativas; t++) {
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (r.ok) {
        const b = Buffer.from(await r.arrayBuffer());
        if (b.length > 3000) return b;
      }
      if (r.status !== 429 && r.status < 500) return null;
    } catch {}
    await new Promise((ok) => setTimeout(ok, 3000 * (t + 1)));
  }
  return null;
}
// foto do Commons: o servidor de imagens; se recusar, o thumb.php do próprio Commons (mesma foto, 1280 px)
async function baixarFoto(f) {
  if (f.url) {
    const b = await baixar(f.url, 2);
    if (b) return b;
  }
  if (f.titulo) return baixar(`https://commons.wikimedia.org/w/thumb.php?f=${encodeURIComponent(f.titulo.replace(/^File:/, '').replace(/ /g, '_'))}&w=1280`);
  return null;
}

// ---------------------------------------------------------------- monta os arquivos
// txt = edição em texto (já com colunas, número e data do robô); resumo = JSON do montador (página e foto de
// cada matéria); pdf = Buffer do PDF. Devolve { arquivos: [{ caminho, conteudo }], dataIso, manchete, avisos }.
// ocupados = slugs que já existem no site em OUTRAS datas (o endereço /materia/slug é único)
export async function arquivosDaEdicao({ txt, resumo, pdf, ocupados = new Set() }) {
  const ed = lerEdicao(txt);
  const [dd, mm, aa] = String(ed.edicao.data || '').split('/');
  if (!aa) throw new Error('a edição não tem data (dd/mm/aaaa)');
  const dataIso = `${aa}-${mm}-${dd}`;
  const doResumo = new Map((resumo?.materias || []).map((m) => [m.titulo, m]));
  const arquivos = [];
  const avisos = [];

  // manchete: a matéria (não opinião) cujo título mais se parece com a manchete da capa
  const palavras = (s) => new Set(norm(s).split(/[^a-z0-9]+/).filter((w) => w.length > 3));
  const capa = palavras(ed.edicao.capa_manchete || '');
  let manchete = null;
  let melhor = -1;
  for (const m of ed.materias) {
    if (editoriaDe(m) === 'colunas' || /briefing/i.test(m.secao || '')) continue;
    const p = [...palavras(`${m.titulo} ${m.linha_fina || ''}`)].filter((w) => capa.has(w)).length;
    if (p > melhor) [melhor, manchete] = [p, m];
  }

  const usados = new Set(ocupados);
  const slugs = [];
  const paginas = [{ pagina: 1, titulo: 'Capa' }, { pagina: 2, titulo: 'Sumário' }];
  const fotosFeitas = new Map();
  for (const [i, m] of ed.materias.entries()) {
    let base = slugify(m.titulo);
    if (/editorial/i.test(m.secao || '') && !base.startsWith('editorial')) base = 'editorial-' + base;
    if (/coluna/i.test(m.secao || '') && !base.startsWith('coluna')) base = 'coluna-' + base;
    let slug = base;
    for (let k = 2; usados.has(slug); k++) slug = `${base}-${k}`;
    usados.add(slug);
    slugs.push(slug);
    const r = doResumo.get(m.titulo) || {};
    if (r.pagina) paginas.push({ pagina: r.pagina, titulo: `${m.secao || 'Matéria'}: ${m.titulo}`, materia: slug });

    // foto: a mesma da revista (Commons, retrato do colunista ou foto que já estava no site)
    let imagem = { arquivo: '', ...separarLegenda('') };
    if (r.foto_site) imagem = { arquivo: r.foto_site.startsWith('/') ? r.foto_site : '/' + r.foto_site, ...separarLegenda(r.foto_legenda || '') };
    else if (r.foto_url || r.foto_titulo) {
      const chave = r.foto_url || r.foto_titulo;
      let caminho = fotosFeitas.get(chave);
      if (!caminho) {
        const b = await baixarFoto({ url: r.foto_url, titulo: r.foto_titulo });
        if (b) {
          const nome = `${slugify(r.foto_desc || m.titulo, 40)}-${createHash('md5').update(chave).digest('hex').slice(0, 6)}${/\.png$/i.test(r.foto_url || '') ? '.png' : '.jpg'}`;
          caminho = `/uploads/${dataIso}/${nome}`;
          arquivos.push({ caminho: `public${caminho}`, conteudo: b });
          fotosFeitas.set(chave, caminho);
        } else avisos.push(`sem foto (não consegui baixar): ${m.titulo.slice(0, 60)}`);
      }
      if (caminho) imagem = { arquivo: caminho, ...separarLegenda(r.foto_legenda || '') };
    }

    const numeros = lista(m.numeros)
      .map((n) => n.split('|').map((x) => x.trim()))
      .filter(([v, l]) => v && l)
      .slice(0, 4);
    const [citTexto, citAutor] = String(m.citacao || '').split('|').map((x) => x.trim());
    const fontes = lista(m.fontes).map(travessao);
    const corpo = corpoDoSite(m.corpo || '');
    const porQue = m.em_uma_linha || (corpo.match(/## O que muda agora\n+([^\n]+)/)?.[1] || '').match(/^.*?[.!?](?=\s|$)/)?.[0] || '';
    if (fontes.length < 2 && editoriaDe(m) !== 'colunas') avisos.push(`menos de 2 fontes: ${m.titulo.slice(0, 60)}`);
    // horário: 06:30 para a 1ª, 1 min a menos por matéria (mantém a ordem da revista no site)
    const hora = `06:${String(Math.max(0, 30 - i)).padStart(2, '0')}`;
    const fm = [
      '---',
      `titulo: ${yaml(travessao(m.titulo))}`,
      `slug: ${slug}`,
      `linha_fina: ${yaml(travessao(m.linha_fina || ''))}`,
      `editoria: ${editoriaDe(m)}`,
      `tag: ${yaml(m.etiqueta || m.secao || '')}`,
      `data_publicacao: ${dataIso}T${hora}:00-03:00`,
      `edicao: ${dataIso}`,
      `autor: ${yaml(autorDe(m))}`,
      'status: publicado',
      `destaque: ${m === manchete}`,
      `ordem_destaque: ${m === manchete ? 1 : 0}`,
      'ao_vivo: false',
      'imagem:',
      `  arquivo: ${yaml(imagem.arquivo)}`,
      `  credito: ${yaml(imagem.credito)}`,
      `  alt: ${yaml(imagem.alt)}`,
      `fontes: ${JSON.stringify(fontes)}`,
      `por_que_importa: ${yaml(travessao(porQue))}`,
      numeros.length ? 'numeros:' : 'numeros: []',
      ...numeros.flatMap(([v, l]) => [`  - valor: ${yaml(v)}`, `    legenda: ${yaml(l)}`]),
      ...(citTexto ? ['citacao:', `  texto: ${yaml(travessao(citTexto))}`, `  autor: ${yaml(citAutor || '')}`] : []),
      '---',
      '',
    ];
    arquivos.push({ caminho: `content/materias/${dataIso}-${slug}.md`, conteudo: fm.join('\n') + corpo + '\n' });
  }

  // edição: PDF + páginas
  const total = resumo?.paginas_total || null;
  arquivos.push({ caminho: `public/uploads/edicoes/${dataIso}.pdf`, conteudo: pdf });
  const linhasPag = paginas
    .sort((a, b) => a.pagina - b.pagina)
    .map((p) => `  - pagina: ${p.pagina}\n    titulo: ${yaml(p.titulo)}${p.materia ? `\n    materia: ${p.materia}` : ''}`);
  arquivos.push({
    caminho: `content/edicoes/${dataIso}.md`,
    conteudo: ['---', `data: ${dataIso}`, `numero: ${Number(ed.edicao.numero) || ''}`, `pdf: /uploads/edicoes/${dataIso}.pdf`, 'capa: ""', ...(total ? [`paginas_total: ${total}`] : []), 'status: publicado', 'antecipada: true', 'paginas:', ...linhasPag, '---', ''].join('\n'),
  });
  return { arquivos, dataIso, numero: ed.edicao.numero, manchete: manchete?.titulo, slugManchete: manchete ? slugs[ed.materias.indexOf(manchete)] : null, qtd: ed.materias.length, avisos };
}

// ---------------------------------------------------------------- grava no GitHub (um commit só)
// repo = "dono/nome", token com permissão de escrita. Fotos e PDF vão como blobs base64.
export async function gravarNoGitHub({ repo, token, arquivos, mensagem, ramo = 'main', apagar = [] }) {
  const api = async (caminho, corpo, metodo = corpo ? 'POST' : 'GET') => {
    for (let t = 0; ; t++) {
      const r = await fetch(`https://api.github.com/repos/${repo}${caminho}`, {
        method: metodo,
        headers: { authorization: `Bearer ${token}`, accept: 'application/vnd.github+json', 'user-agent': 'the-summit-robo', ...(corpo ? { 'content-type': 'application/json' } : {}) },
        body: corpo ? JSON.stringify(corpo) : undefined,
        signal: AbortSignal.timeout(60000),
      }).catch((e) => ({ ok: false, status: 0, text: async () => e.message }));
      if (r.ok) return r.json();
      if (t < 3 && (r.status === 0 || r.status >= 500)) {
        await new Promise((ok) => setTimeout(ok, 3000 * (t + 1)));
        continue;
      }
      throw new Error(`GitHub ${metodo} ${caminho}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    }
  };
  const tree = [];
  for (const a of arquivos) {
    const b = Buffer.isBuffer(a.conteudo) ? a.conteudo : Buffer.from(String(a.conteudo), 'utf8');
    const blob = await api('/git/blobs', { content: b.toString('base64'), encoding: 'base64' });
    tree.push({ path: a.caminho, mode: '100644', type: 'blob', sha: blob.sha });
  }
  // arquivos que saem no mesmo commit (ex.: imagens antigas do Instagram em public/insta)
  for (const c of apagar) tree.push({ path: c, mode: '100644', type: 'blob', sha: null });
  // o Matheus pode ter publicado algo pelo painel no meio tempo: tenta de novo em cima do main mais novo
  for (let t = 0; ; t++) {
    const ref = await api(`/git/ref/heads/${ramo}`);
    const pai = await api(`/git/commits/${ref.object.sha}`);
    const arvore = await api('/git/trees', { base_tree: pai.tree.sha, tree });
    const commit = await api('/git/commits', { message: mensagem, tree: arvore.sha, parents: [ref.object.sha] });
    try {
      await api(`/git/refs/heads/${ramo}`, { sha: commit.sha, force: false }, 'PATCH');
      return commit.sha;
    } catch (e) {
      if (t < 2 && /422|409/.test(e.message)) continue;
      throw e;
    }
  }
}
