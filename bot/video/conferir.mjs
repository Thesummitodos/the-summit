// CONFERÊNCIA DOS ROTEIROS DOS VÍDEOS (15/12/2026). Cada erro volta para o agente corrigir.
//   conferirRoteiro(md):   o roteiro do agente roteirista (roteiro-N.md: FALA + TELA de cada cena)
//   conferirProducao(obj): o roteiro de produção do agente animador (noticia-N.json, formato "plano"; os antigos, "lousa")

import { LISTA_CENARIOS, ESPECIAIS } from './plano/plano.mjs';
import { temIcone, ICONES_COM_TEXTO } from './icones.mjs';

const POSES = ['parado', 'andando', 'apontando', 'pensando', 'comemorando', 'preocupado', 'mao_na_cabeca', 'empurrando', 'carregando', 'segurando', 'acenando', 'explicando'];
const ONDE = Object.fromEntries(['esq_alto', 'alto', 'dir_alto', 'esq', 'centro', 'dir', 'esq_baixo', 'baixo', 'dir_baixo'].map((k) => [k, 1]));
const TIPOS = ['foto', 'rosto', 'boneco', 'personagem', 'icone', 'numero', 'grafico', 'citacao', 'texto'];
const contar = (s = '') => String(s).split(/\s+/).filter(Boolean).length;
const limpo = (s = '') => ` ${String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}%$]+/gu, ' ').trim()} `;
const ATOS = { inicio: 0, meio: 1, fim: 2 };

function proporcoes(cenas, e) {
  const atos = cenas.map((c) => c.ato);
  if (atos.some((a) => !(a in ATOS))) return e('toda cena precisa de ato: início, meio ou fim');
  if (atos.some((a, i) => i && ATOS[a] < ATOS[atos[i - 1]])) return e('os atos estão fora de ordem (primeiro todo o início, depois o meio, depois o fim)');
  const pal = { inicio: 0, meio: 0, fim: 0 };
  cenas.forEach((c) => (pal[c.ato] += contar(c.fala)));
  const tot = pal.inicio + pal.meio + pal.fim || 1;
  if (pal.inicio / tot < 0.25) e(`o início (a origem do assunto) está curto: ${Math.round((pal.inicio / tot) * 100)}% (mínimo 25%, ideal 40%)`);
  if (pal.meio / tot < 0.25) e(`o meio (a notícia de hoje) está curto: ${Math.round((pal.meio / tot) * 100)}% (mínimo 25%)`);
  if (pal.fim / tot < 0.12) e(`o fim (o que vem e como pesa no bolso) está curto: ${Math.round((pal.fim / tot) * 100)}% (mínimo 12%, ideal 20%)`);
  if (tot < 1050) e(`o vídeo ficou curto (${tot} palavras; precisa de 1.100 a 1.500): pesquise mais contexto e acrescente cenas`);
  if (tot > 1600) e(`o vídeo ficou longo (${tot} palavras; máximo ~1.500)`);
}

// ------------------------------------------------------------ roteiro do roteirista
export function conferirRoteiro(md) {
  const erros = [];
  const e = (m) => erros.push(m);
  if (/[—–]/.test(md)) e('tem travessão (— ou –): troque por vírgula, ponto ou dois-pontos');
  const campo = (nome) => md.match(new RegExp(`^${nome}:\\s*(.+)$`, 'mi'))?.[1]?.trim() || '';
  const tit = campo('TÍTULO DO YOUTUBE');
  if (!tit || tit.length > 100) e('TÍTULO DO YOUTUBE vazio ou com mais de 100 caracteres');
  if (!campo('DESCRIÇÃO')) e('falta DESCRIÇÃO');
  const mini = campo('MINIATURA');
  if (!/texto:\s*\S/.test(mini) || !/(pessoa|foto):\s*[^|\s]/.test(mini)) e('MINIATURA precisa de texto e de pessoa ou foto (a miniatura sempre tem foto de verdade)');
  const txtMini = (mini.match(/texto:\s*([^|]+)/)?.[1] || '').replace(/[*/]/g, ' ').trim().split(/\s+/).filter(Boolean);
  if (txtMini.length > 4) e(`MINIATURA: o texto tem ${txtMini.length} palavras; o padrão novo pede 2 a 4 (ex.: "ELE / *SOLTOU?*")`);
  if (!/modelo:\s*(alerta|veredito|absurdo|detalhe|confronto)/.test(mini)) e('MINIATURA precisa de "modelo: alerta|veredito|absurdo|detalhe|confronto"');
  if (!/cenas:\s*\d/.test(campo('SHORT'))) e('SHORT precisa de "cenas: 1, 12, ..."');
  const fontes = (md.split(/^## Fontes/m)[1] || '').split(/^## /m)[0].match(/https?:\/\/\S+/g) || [];
  if (fontes.length < 4) e(`liste pelo menos 4 fontes com url em "## Fontes" (achei ${fontes.length})`);
  const blocos = md.split(/^### /m).slice(1);
  const cenas = blocos.map((b, i) => {
    const cab = b.split('\n')[0];
    const [, ato = '', cap = ''] = cab.split('·').map((x) => x.trim());
    const fala = b.match(/^FALA:\s*([\s\S]*?)(?=^TELA:|$(?![\s\S]))/m)?.[1]?.replace(/\s+/g, ' ').trim() || '';
    const tela = b.match(/^TELA:\s*([\s\S]*?)(?=^### |$(?![\s\S]))/m)?.[1]?.replace(/\s+/g, ' ').trim() || '';
    const a = ato.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    if (!fala) e(`cena ${i + 1}: falta FALA`);
    else if (contar(fala) > 45) e(`cena ${i + 1}: FALA longa demais (${contar(fala)} palavras; até ~30)`);
    if (!cap) e(`cena ${i + 1}: falta o capítulo no título ("### N · ato · capítulo")`);
    if (!/^\[[^\]]+\]/.test(tela)) e(`cena ${i + 1}: a TELA tem que começar com o cenário entre colchetes: [${LISTA_CENARIOS.join('], [')}]`);
    else if (!LISTA_CENARIOS.includes(limpo(tela.match(/^\[([^\]]+)\]/)[1]).trim()) && !/^\[(QUADRO NOVO|MESMO QUADRO|VISÃO GERAL)\]/i.test(tela)) e(`cena ${i + 1}: cenário ${tela.match(/^\[[^\]]+\]/)[0]} não existe (use ${LISTA_CENARIOS.join(', ')})`);
    else if (tela.length < 40) e(`cena ${i + 1}: TELA curta demais; descreva o que aparece, onde e em que palavra`);
    return { ato: a, fala, tela };
  });
  if (cenas.length < 40 || cenas.length > 80) e(`precisa de 45 a 75 cenas (tem ${cenas.length})`);
  proporcoes(cenas, e);
  const fotos = cenas.filter((c) => /\b(foto|retrato)/i.test(c.tela)).length;
  if (fotos < 8) e(`poucas fotos: só ${fotos} cenas pedem foto ou retrato (mínimo 8, ideal 10 a 20). Lugar, prédio ou pessoa pública citados pedem foto`);
  const planta = cenas.filter((c) => /^\[planta\]/i.test(c.tela)).length, novo = !/^\[QUADRO NOVO\]/i.test(cenas[0]?.tela || '');
  if (novo && cenas.length && (planta / cenas.length < 0.3 || planta / cenas.length > 0.7)) e(`alterne os cenários: ${planta} de ${cenas.length} cenas em [planta] (o certo é de 30% a 70%)`);
  return erros;
}

// ------------------------------------------------------------ roteiro de produção do animador
export function conferirProducao(r) {
  const erros = [];
  const e = (m) => erros.push(m);
  if (/[—–]/.test(JSON.stringify(r))) e('tem travessão (— ou –)');
  if (!['plano', 'lousa'].includes(r.formato)) e('falta "formato": "plano"');
  const plano = r.formato === 'plano';
  if (!r.youtube?.titulo || r.youtube.titulo.length > 100) e('youtube.titulo vazio ou com mais de 100 caracteres');
  if (!r.youtube?.descricao) e('falta youtube.descricao');
  if (!r.miniatura?.texto || !(r.miniatura.pessoa || r.miniatura.foto)) e('miniatura precisa de texto e de pessoa ou foto');
  const palMini = String(r.miniatura?.texto || '').replace(/[*/]/g, ' ').trim().split(/\s+/).filter(Boolean).length;
  if (palMini > 4) e(`miniatura.texto tem ${palMini} palavras; o padrão novo pede 2 a 4`);
  if (!['alerta', 'veredito', 'absurdo', 'detalhe', 'confronto'].includes(r.miniatura?.modelo)) e('miniatura.modelo precisa ser alerta, veredito, absurdo, detalhe ou confronto');
  if (!Array.isArray(r.fontes) || r.fontes.filter((x) => x.url).length < 3) e('liste pelo menos 3 fontes (com url) em "fontes"');
  const cenas = Array.isArray(r.cenas) ? r.cenas : [];
  if (cenas.length < 40 || cenas.length > 80) e(`precisa de 40 a 80 cenas (tem ${cenas.length})`);
  if (cenas.filter((c) => c.capitulo).length < cenas.length) e('preencha "capitulo" em todas as cenas');
  proporcoes(cenas, e);
  const ids = new Set();
  let fotos = 0, textos = 0;
  cenas.forEach((c, i) => {
    const E = (m) => e(`cena ${i}: ${m}`);
    const fala = limpo(c.fala);
    if (!c.fala) E('fala vazia');
    else if (contar(c.fala) > 45) E('fala longa demais (até ~30 palavras)');
    if (c.cenario && !LISTA_CENARIOS.includes(c.cenario)) E(`cenário "${c.cenario}" não existe (${LISTA_CENARIOS.join(', ')})`);
    if (plano && !c.cenario) E('falta "cenario"');
    const els = Array.isArray(c.elementos) ? c.elementos : [];
    if (c.quadro !== 'geral' && !els.length) E('sem elementos: toda cena mostra alguma coisa');
    if (plano && els.length > 5) E(`${els.length} elementos: o máximo é 5 (ideal 1 a 3)`);
    if (plano && els.filter((x) => x?.boneco || x?.personagem).length > 2) E('no máximo 2 pessoas por cena');
    const temEm = (em, onde) => {
      if (!em) return E(`${onde} sem "em"`);
      if (!fala.includes(limpo(em))) E(`${onde}: "em" = "${em}" não está na fala desta cena`);
    };
    els.forEach((el, j) => {
      const nome = `elemento ${el?.id || j}`;
      const tipos = TIPOS.filter((k) => el?.[k] != null && el?.[k] !== false);
      if (tipos.length !== 1) return E(`${nome}: tem que ter exatamente um tipo (${TIPOS.join(', ')}); tem ${tipos.join(', ') || 'nenhum'}`);
      if (!el.id || /\s/.test(el.id)) E(`${nome}: falta "id" (sem espaço)`);
      else if (ids.has(el.id)) E(`${nome}: id repetido (cada id é único no vídeo)`);
      ids.add(el.id);
      temEm(el.em, nome);
      if (!ONDE[el.onde]) E(`${nome}: "onde" inválido (${Object.keys(ONDE).join(', ')})`);
      if (el.tam && !['p', 'm', 'g'].includes(el.tam)) E(`${nome}: "tam" é p, m ou g`);
      if (el.boneco && !POSES.includes(el.boneco)) E(`${nome}: pose "${el.boneco}" não existe (${POSES.join(', ')})`);
      if (el.icone && !temIcone(el.icone) && !ESPECIAIS.includes(el.icone) && !ICONES_COM_TEXTO.includes(el.icone)) E(`${nome}: ícone "${el.icone}" não existe`);
      if (el.item && !temIcone(el.item) && !['carne', 'recibo'].includes(el.item)) E(`${nome}: item "${el.item}" não é um ícone`);
      if (el.texto != null && contar(String(el.texto).replace(/\*/g, '')) > 6) E(`${nome}: texto longo (até 5 palavras): mostre com desenho`);
      if (el.grafico && !(el.grafico.pontos || []).length) E(`${nome}: gráfico sem pontos`);
      if (el.balao) temEm(el.balao.em, `${nome} (balão)`);
      if (el.vai_para) { temEm(el.vai_para.em, `${nome} (vai_para)`); if (!ONDE[el.vai_para.onde]) E(`${nome}: vai_para.onde inválido`); }
      if (el.foto || el.rosto) fotos++;
      if (el.texto != null) textos++;
    });
    (c.setas || []).forEach((s, j) => {
      if (!ids.has(s.de) || !ids.has(s.para)) E(`seta ${j}: "de"/"para" tem que ser id de elemento desta cena ou de antes`);
      temEm(s.em, `seta ${j}`);
    });
    (c.marcas || []).forEach((m, j) => {
      if (!ids.has(m.alvo)) E(`marca ${j}: "alvo" tem que ser id de elemento desta cena ou de antes`);
      if (m.tipo && !['circulo', 'x', 'sublinha'].includes(m.tipo)) E(`marca ${j}: tipo é circulo, x ou sublinha`);
      temEm(m.em, `marca ${j}`);
    });
  });
  if (fotos < 8) e(`poucas fotos e retratos: ${fotos} (mínimo 8, ideal 10 a 20)`);
  const naPlanta = cenas.filter((c) => c.cenario === 'planta').length;
  if (plano && cenas.length && (naPlanta / cenas.length < 0.25 || naPlanta / cenas.length > 0.75)) e(`alterne os cenários: ${naPlanta} de ${cenas.length} cenas em "planta" (o certo é de 30% a 70%)`);
  if (textos > Math.ceil(cenas.length / 4)) e(`texto demais na tela: ${textos} elementos "texto" (máximo 1 a cada 4 cenas): troque por desenho, foto ou número`);
  // duração estimada do short (2,6 palavras por segundo + 1 s por cena)
  const sc = (r.short?.cenas || []).filter((i) => cenas[i]);
  const dur = sc.reduce((s, i) => s + contar(cenas[i].fala) / 2.6 + 1, 0);
  if (!sc.length) e('short.cenas vazio');
  else if (dur > 52) e(`o short passa de 50 s (estimado ${Math.round(dur)} s): tire cenas de short.cenas`);
  return erros;
}
