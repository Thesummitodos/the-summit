// REDATOR AUTOMÁTICO DA REVISTA (sem IA, sem Claude, sem custo).
//
// Pedido do Henrique (23/11): o próprio robô pega os textos das agências e reescreve "com variáveis", isto é,
// formas diferentes de dizer a mesma coisa, desenvolvendo o assunto de forma mais longa e explicada.
//
// Como funciona (tudo por regras, sem inventar fato):
//  1. Base: o texto de quem PERMITE reprodução com crédito (Agência Brasil, Agência Senado, Agência Câmara,
//     gov.br, tribunais, Banco Central). Dos jornais privados só entram citações curtas, entre aspas, com o nome.
//  2. Reescrita com variáveis: atribuição dita de vários jeitos, verbos trocados (disse, afirmou, declarou...),
//     conectivos entre parágrafos, citações reorganizadas e intertítulos escolhidos pelo conteúdo do trecho.
//  3. Desenvolvimento: quadro com os pontos principais, 4 números, citação, quem noticiou, trechos curtos de
//     outros veículos e "O que muda agora" montado com as frases sobre os próximos passos.
//  4. Edição: capa, chamadas, matérias, Briefing em perguntas (o assunto principal), Mercado, agenda.
// A escolha das variáveis é sorteada com semente (número da edição + título): cada edição muda, mas a
// mesma edição sai sempre igual se for montada de novo.
//
// Sai no mesmo formato de texto que o Claude entregava (bot/montador/FORMATO-EDICAO.md).

const NOME_ED = { politica: 'Brasil', economia: 'Economia e Mercados', direito: 'Direito', rio: 'Rio de Janeiro', mundo: 'Mundo', religiao: 'Religião' };
const ORDEM = ['politica', 'rio', 'direito', 'economia', 'mundo', 'religiao'];
// quem permite reprodução com crédito (texto pode ser usado como base)
const LIVRES = [
  [/agenciabrasil\.ebc\.com\.br/, 'Agência Brasil'],
  [/senado\.leg\.br/, 'Agência Senado'],
  [/camara\.leg\.br/, 'Agência Câmara'],
  [/\.gov\.br/, 'Governo Federal'],
  [/stf\.jus\.br/, 'STF'],
  [/stj\.jus\.br/, 'STJ'],
  [/tse\.jus\.br/, 'TSE'],
  [/cnj\.jus\.br/, 'CNJ'],
  [/bcb\.gov\.br/, 'Banco Central'],
];
// (página de áudio ou vídeo da agência tem só uma frase de texto: não serve de base)
export const fonteLivre = (link = '') => (/\/(audios?|videos?|radio|tv|podcasts?)\//i.test(link) ? null : LIVRES.find(([re]) => re.test(link))?.[1] || null);

// ------------------------------------------------------------ sorteio com semente

function sorteio(semente) {
  let s = 0;
  for (const c of String(semente)) s = (Math.imul(s, 31) + c.charCodeAt(0)) >>> 0;
  const r = () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  r.um = (lista) => lista[Math.floor(r() * lista.length)];
  r.chance = (p) => r() < p;
  return r;
}

// ------------------------------------------------------------ texto

// limpa o texto: sem travessão, aspas retas viram curvas, sem espaço antes de pontuação ou dentro de parênteses/aspas
const semTravessao = (s) =>
  s
    .replace(/\s*[—–]\s*/g, ', ')
    .replace(/"([^"]{2,})"/g, '“$1”')
    .replace(/“\s+/g, '“')
    .replace(/\s+”/g, '”')
    .replace(/\(\s+/g, '(')
    .replace(/\s+([.,;:!?)])/g, '$1')
    .replace(/,\s*,/g, ',')
    .replace(/\s{2,}/g, ' ');
// legenda de foto que os sites colam no começo do resumo: "Jensen Huang em foto de... Reuters/Evan Vucci O presidente..."
const semLegendaFoto = (s = '') =>
  s
    .replace(/^.{0,280}?\b[\p{Lu}][\p{L}.]+(?: [\p{Lu}][\p{L}.]+)*\s?\/\s?[\p{Lu}][\p{L}.]+(?: [\p{Lu}][\p{L}.]+)*\s+(?=[\p{Lu}][\p{Ll}])/u, '')
    .trim();
// artigo do veículo: "a Folha", "o G1"
const FEM = /^(Folha|BBC|CNN|Reuters|Agência|Câmara|Gazeta|Revista|Veja|Exame|Band|Record|Globo|Rádio|TV|Jovem Pan|Al Jazeera)/;
const art = (f) => (FEM.test(f) ? 'a' : 'o');
const no = (f) => (FEM.test(f) ? 'na' : 'no');
// o que não é texto da notícia: créditos, "Edição:", "Leia também", legendas de foto, endereços
const LIXO = /^(edi[çc][ãa]o|reportagem|texto|foto|fotos|imagem|v[íi]deo|arte|colabora[çc][ãa]o)\s*:|leia (tamb[ée]m|mais)|saiba mais|acesse|clique|inscreva|whatsapp|telegram|siga a ag[êe]ncia|newsletter|cookie|todos os direitos|^\s*https?:|\/ag[êe]ncia (brasil|senado|c[âa]mara)$|^[\p{Lu}][\p{L}]+ [\p{Lu}][\p{L}]+\/[\p{Lu}]|navegador|formul[áa]rio|fale conosco|javascript|compartilh|copiar link|publicidade|assine|baixe o app|receba as not[íi]cias|reprodu[çc][ãa]o (autorizada|permitida)|^fonte:/iu;
export function paragrafos(texto = '') {
  return texto
    .split(/\n{2,}|\r\n\r\n/)
    .map((p) => semTravessao(p.replace(/\s+/g, ' ').trim()))
    .filter((p) => p.length >= 60 && !LIXO.test(p) && /[.!?”"]$/.test(p));
}
const ABREV = /\b(Sr|Sra|Dr|Dra|Prof|Profa|Gen|Cel|Dep|Sen|Min|art|inc|nº|n\.º|p|pág|aprox)\.$/i;
export function frases(par) {
  const pedacos = par.split(/(?<=[.!?”"])\s+(?=[“"]?[\p{Lu}\d])/u);
  const out = [];
  for (const p of pedacos) {
    if (out.length && ABREV.test(out.at(-1))) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  return out.map((f) => f.trim()).filter(Boolean);
}
// primeira letra minúscula, menos quando a frase começa com nome próprio ou sigla
const ABRE_COMUM = /^(O|A|Os|As|Um|Uma|Uns|Umas|Em|No|Na|Nos|Nas|Nesta|Neste|Nessa|Nesse|Com|Para|Após|Apesar|Antes|Depois|De|Do|Da|Dos|Das|Por|Pelo|Pela|Segundo|Conforme|Ao|À|Aos|Às|Se|Até|Desde|Durante|Entre|Sobre|Sem|Mas|E|Já|Ainda|Também|Hoje|Ontem|Amanhã|Esse|Essa|Este|Esta|Isso|Isto|Cerca|Mais|Menos|Outro|Outra|Outros|Outras|Cada|Todo|Toda|Todos|Todas|Nenhum|Nenhuma|Quem|Quando|Onde|Como)\b/;
// cargos no começo da frase também ficam minúsculos ("Presidente do Banco Central afirma" -> "presidente do...")
const CARGO = /^(Presidente|Ministro|Ministra|Governador|Governadora|Prefeito|Prefeita|Deputado|Deputada|Senador|Senadora|Relator|Relatora|Papa|Juiz|Juíza|Diretor|Diretora|Secretário|Secretária|Líder|Governo|Polícia|Justiça|Tribunal|Banco)\b(?! [\p{Lu}][\p{Ll}]+ [\p{Lu}])/u;
const minuscula = (s) => (ABRE_COMUM.test(s) || CARGO.test(s) ? s[0].toLowerCase() + s.slice(1) : s);
const maiuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const semPonto = (s) => s.replace(/[.!?]+$/, '');
const curto = (s, n) => (s.length <= n ? s : s.slice(0, s.lastIndexOf(' ', n - 3)).replace(/[,;:.]+$/, '') + '...');
// palavras que dizem do que a matéria trata (para tirar parágrafo de outro assunto que veio junto na página)
const chaves = (s) => new Set((s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').match(/[a-z0-9]{5,}/g) || []).filter((w) => !/^(sobre|entre|ainda|segundo|quando|depois|antes|tambem|disse|afirmou|nesta|neste|segunda|terca|quarta|quinta|sexta|sabado|domingo|feira|porque|pelos|pelas|outros|outras|sendo|seria|podem|devem)$/.test(w)));

// verbos e expressões que podem variar (sempre com o mesmo sentido)
const VARIA = [
  [/\bafirmou\b/, ['afirmou', 'disse', 'declarou']],
  [/\bdisse\b/, ['disse', 'afirmou', 'declarou']],
  [/\bdestacou\b/, ['destacou', 'ressaltou', 'enfatizou']],
  [/\bressaltou\b/, ['ressaltou', 'destacou', 'frisou']],
  [/\bexplicou\b/, ['explicou', 'detalhou']],
  [/\binformou\b/, ['informou', 'comunicou']],
  [/\banunciou\b/, ['anunciou', 'divulgou']],
  [/\bDe acordo com\b/, ['De acordo com', 'Segundo', 'Conforme']],
  [/\bde acordo com\b/, ['de acordo com', 'segundo', 'conforme']],
  [/\baproximadamente\b/, ['aproximadamente', 'cerca de']],
  [/\bno entanto\b/i, ['no entanto', 'porém', 'contudo']],
];
function variar(f, r) {
  for (const [re, opcoes] of VARIA) if (re.test(f) && r.chance(0.6)) return f.replace(re, r.um(opcoes));
  return f;
}
// citação no começo da frase: “...”, disse Fulano. -> Para Fulano, “...”. / Fulano disse: “...”.
function reorganizarCitacao(f, r) {
  const m = f.match(/^“([^”]{25,400})”,?\s+(disse|afirmou|declarou|destacou|ressaltou|explicou|avaliou)\s+(.+?)\.$/);
  if (!m || !r.chance(0.5)) return f;
  const [, q, verbo, quemBruto] = m;
  // só quando quem fala é um nome curto ("Motta", "o ministro Haddad"), sem "em suas redes sociais" etc.
  const quem = quemBruto.replace(/\s+(em|ao|à|durante|nas?|nos?|após|segundo|enquanto)\s.*$/i, '').trim();
  if (quem !== quemBruto || quem.split(' ').length > 6) return f;
  const q2 = q.replace(/[.]$/, '');
  return r.um([`Para ${quem}, “${q2}”.`, `${maiuscula(quem)} ${verbo}: “${q2}.”`]);
}
// atribuição do primeiro parágrafo, de vários jeitos
function atribuir(f, fonte, r) {
  if (/segundo|de acordo com|conforme|informou|informa/i.test(f.slice(0, 80))) return f;
  const a = art(fonte);
  const fim = [() => `${semPonto(f)}, informou ${a} ${fonte}.`, () => `${semPonto(f)}, segundo ${a} ${fonte}.`];
  // crédito no começo só quando dá para pôr a 1ª palavra em minúscula com certeza ("O", "A", "Presidente"...)
  if (!ABRE_COMUM.test(f) && !CARGO.test(f)) return r.um(fim)();
  return r.um([() => `Segundo ${a} ${fonte}, ${minuscula(f)}`, () => `De acordo com ${a} ${fonte}, ${minuscula(f)}`, ...fim])();
}
// conectivo no começo do parágrafo, escolhido pelo que ele diz (nunca o mesmo duas vezes na matéria)
function conectar(p, r, usados) {
  if (/^[“"]|^(Além|Na prática|Vale|Também|Outro|Em paralelo|Por outro|Já |Ainda|Segundo|De acordo|Conforme|Para )/.test(p) || !ABRE_COMUM.test(p)) return p;
  const contexto = /\b(em 20\d\d|no ano passado|desde|anteriormente|em \w+ de 20\d\d|há \d+ anos)\b/i.test(p);
  const lista = (contexto ? ['Vale lembrar que', 'Para entender o contexto,', 'Antes disso,'] : ['Além disso,', 'Outro ponto é que', 'Na prática,', 'Também', 'Em paralelo,']).filter((c) => !usados.has(c));
  if (!lista.length) return p;
  const c = r.um(lista);
  usados.add(c);
  return `${c} ${minuscula(p)}`;
}

// ------------------------------------------------------------ peças da matéria

const RE_NUM = /(R\$\s?\d[\d.,]*\s?(?:trilh(?:ão|ões)|bilh(?:ão|ões)|milh(?:ão|ões)|mil|bi|mi)?|US\$\s?\d[\d.,]*\s?(?:trilh(?:ão|ões)|bilh(?:ão|ões)|milh(?:ão|ões)|mil)?|\d+(?:,\d+)?\s?%|\b\d{1,3}(?:\.\d{3})+\b|\b\d+(?:,\d+)?\s(?:mil|milh(?:ão|ões)|bilh(?:ão|ões))\b)/;
const compactar = (v) => v.replace(/\s?bilh(ão|ões)/, ' bi').replace(/\s?milh(ão|ões)/, ' mi').replace(/\s?trilh(ão|ões)/, ' tri').replace(/\s+/g, ' ').trim();
function numerosDe(lista) {
  const out = [];
  for (const f of lista) {
    const m = f.match(RE_NUM);
    if (!m) continue;
    const valor = compactar(m[1]);
    if (out.some((x) => x.valor === valor) || /^\d{4}$/.test(valor)) continue;
    // legenda: o nome da coisa medida, logo antes do número ("superávit primário de R$ 18,7 bi") ou logo
    // depois ("2 milhões de pessoas"). Número sem legenda boa fica de fora (melhor 2 bons que 4 estranhos).
    const VERBO = /^(se|para|contra|chegar|atingir|passar|ficar|ser|é|foi|ter|terá|deve|pode|poderá|vai|cerca|mais|menos|até|com|que|economizar|alcançar|somar|totalizar|atual|atuais)$/i;
    const PONTA = /^(de|em|do|da|dos|das|no|na|nos|nas|ao|à|aos|para|por|pelo|pela|a|o|os|as|e|um|uma|cerca|que|com)$/i;
    const limparPontas = (ws) => {
      while (ws.length && (PONTA.test(ws[0]) || VERBO.test(ws[0]) || /(ar|er|ir)$/.test(ws[0]))) ws.shift();
      while (ws.length && (PONTA.test(ws.at(-1)) || VERBO.test(ws.at(-1)))) ws.pop();
      return ws;
    };
    const antes = limparPontas(f.slice(0, m.index).split(/[,.;:(“]/).pop().trim().split(/\s+/).slice(-5));
    const depois = limparPontas(f.slice(m.index + m[1].length).replace(/^[\s,]+/, '').split(/[,.;:(“]/)[0].split(/\s+/).slice(0, 5));
    // legenda boa: 2 a 6 palavras, sem número, sem "esse/isso/não", com pelo menos uma palavra de verdade (5+ letras)
    const boa = (ws) =>
      ws.length >= 2 && ws.length <= 6 && !ws.some((w) => /\d/.test(w)) && !/^(de|em|para|contra)$/i.test(ws[0]) &&
      !ws.some((w) => /^(esse|essa|este|esta|isso|isto|aquele|aquela|não|anterior|atual|atuais|mesmo|mesma)$/i.test(w)) && ws.some((w) => w.length >= 5) &&
      !/(rem|ram|riam|ndo)$/i.test(ws.at(-1)); // termina em verbo ("dispararem", "subiram"): não é nome de coisa
    const ws = boa(antes) ? antes : boa(depois) ? depois : null;
    if (!ws) continue;
    out.push({ valor, legenda: maiuscula(ws.join(' ')) });
    if (out.length >= 4) break;
  }
  return out;
}
function citacaoDe(lista) {
  for (const f of lista) {
    const q = f.match(/“([^”]{25,220})”/);
    if (!q) continue;
    const depois = f.slice(q.index + q[0].length).match(/^,?\s*(?:disse|afirmou|declarou|destacou|ressaltou|explicou|avaliou|completou)\s+(?:o |a )?([^,.;]+(?:,\s*[\p{Lu}][\p{L}]+(?:\s[\p{Lu}][\p{L}]+)+)?)/u);
    const antes = f.slice(0, q.index).match(/([\p{Lu}][\p{L}]+(?:\s(?:de |da |do )?[\p{Lu}][\p{L}]+)+)[^“]{0,60}(?:disse|afirmou|declarou|destacou|ressaltou):?\s*$/u);
    let quem = depois?.[1] || antes?.[1];
    if (!quem) continue;
    // "Motta em suas redes sociais" -> "Motta"; "o ministro durante o evento" -> "o ministro"
    quem = quem.replace(/\s+(em|ao|à|durante|nas?|nos?|pelas?|pelos?|após|depois|antes|segundo|enquanto|neste|nesta)\s.*$/i, '').trim();
    if (!quem || quem.split(' ').length > 9) continue;
    // fica com o nome (ex.: "o presidente da Câmara, Hugo Motta" -> "Hugo Motta, presidente da Câmara")
    const nome = quem.match(/([\p{Lu}][\p{L}]+(?:\s(?:de |da |do |dos )?[\p{Lu}][\p{L}]+)+)\s*$/u)?.[1];
    const cargo = nome ? quem.replace(nome, '').replace(/^(o|a)\s+/i, '').replace(/[,\s]+$/, '') : '';
    quem = nome ? (cargo && cargo.length < 50 ? `${nome}, ${cargo}` : nome) : quem;
    return { texto: q[1].replace(/[.]$/, ''), autor: quem.trim() };
  }
  return null;
}
const PROXIMOS = /\b(deve|deverá|deverão|vai|vão|irá|irão|segue para|siga|seguirá|próxim[oa]s?|ainda precisa|precisará|a partir de|entra em vigor|entrará|prazo|será votad|será analisad|aguarda|depende|dependerá|sanção|sancionad)\b/i;
// assunto paralelo que a agência junta no fim da página ("Em alusão ao...", "O Plenário pode votar ainda...")
const OUTRO_ASSUNTO = /\b(pode votar ainda|tamb[ée]m (est[áa]|est[ãa]o) na pauta|outros? (projetos?|itens|propostas) (na|da) pauta|em outra frente|ainda na pauta|em alus[ãa]o ao|na mesma sess[ãa]o, (os|as) (deputados|senadores))/i;
const INTERTITULOS = [
  [/\b(prevê|estabelece|determina|proposta|projeto|texto|medida|regra)\b/i, ['O que diz a proposta', 'O que prevê o texto', 'Os pontos da medida']],
  [/“/, ['O que disseram', 'As declarações', 'O que diz quem decide']],
  [/R\$|%|\bmil\b|milh|bilh/, ['Os números', 'O tamanho da conta', 'Em números']],
  [/\b(em 20\d\d|no ano passado|desde|anteriormente|há \d+ anos)\b/i, ['Como chegamos aqui', 'O contexto', 'Entenda o caso']],
  [/\b(decis|julg|tribunal|ministro relator|votaram)\w*/i, ['A decisão', 'O que foi decidido', 'O julgamento']],
  [/./, ['Os detalhes', 'Entenda', 'Mais detalhes', 'O que se sabe']],
];
// (cada tipo de intertítulo uma vez só por matéria: "O que diz a proposta" e "O que prevê o texto" são o mesmo)
function intertitulo(p, usados, r) {
  for (const [re, ops] of INTERTITULOS) {
    if (!re.test(p) || usados.has(ops)) continue;
    usados.add(ops);
    return r.um(ops);
  }
  return null;
}
// chapéu: "Brasil · Senado"
const TEMAS_ETQ = [
  [/senado/i, 'Senado'], [/c[âa]mara dos deputados|deputad|\bc[âa]mara\b/i, 'Câmara'], [/\bstf\b|supremo/i, 'STF'], [/\btse\b|elei[çc]/i, 'Eleições'],
  [/banco central|selic|copom|juros/i, 'Banco Central'], [/d[óo]lar|c[âa]mbio/i, 'Câmbio'], [/ibovespa|bolsa|a[çc][õo]es/i, 'Bolsa'], [/infla[çc]/i, 'Inflação'],
  [/ajuste fiscal|or[çc]amento|arcabou[çc]o/i, 'Contas públicas'], [/papa|vaticano|le[ãa]o xiv/i, 'Vaticano'], [/ucr[âa]nia|r[úu]ssia/i, 'Guerra na Ucrânia'],
  [/gaza|israel|ir[ãa]\b|l[íi]bano/i, 'Oriente Médio'], [/trump|eua|estados unidos/i, 'Estados Unidos'], [/prefeitura|cavaliere/i, 'Prefeitura'], [/pol[íi]cia federal|\bpf\b/i, 'Polícia Federal'],
  [/\blula\b|planalto/i, 'Governo'], [/bolsonaro/i, 'Bolsonaro'],
];
const temaDe = (t) => TEMAS_ETQ.find(([re]) => re.test(t))?.[1] || (t.match(/(?<!^)\b[\p{Lu}][\p{L}]{3,}/u)?.[0] ?? 'Destaque');

// ------------------------------------------------------------ uma matéria

// n = notícia da seleção { titulo, editoria, fontes, resumo, links }; textos = [{ fonte, link, texto }]
export function escreverMateria(n, textos, semente, { termosFoto = [] } = {}) {
  const r = sorteio(`${semente}|${n.titulo}`);
  const livres = textos.filter((t) => fonteLivre(t.link) && paragrafos(t.texto).length >= 2).sort((a, b) => b.texto.length - a.texto.length);
  const outros = textos.filter((t) => !fonteLivre(t.link));
  const base = livres[0];
  const nomeBase = base ? (fonteLivre(base.link) === 'Governo Federal' ? base.fonte : fonteLivre(base.link)) : null;
  const secao = NOME_ED[n.editoria] || 'Brasil';
  const usadosTit = new Set();
  const corpo = [];
  let todas = [];

  const usadosCon = new Set();
  let daBase = []; // frases do texto-base (as únicas usadas para "O que muda agora")
  if (base) {
    // só parágrafos do assunto: a página da agência às vezes junta outro tema no fim (ex.: pauta do dia)
    const todos = paragrafos(base.texto).slice(0, 14);
    const tema = chaves(`${n.titulo} ${todos[0] || ''}`);
    const corte = todos.findIndex((p, i) => i >= 2 && OUTRO_ASSUNTO.test(p));
    const pars = (corte > 0 ? todos.slice(0, corte) : todos).filter((p, i) => i < 2 || [...chaves(p)].filter((w) => tema.has(w)).length >= 1).slice(0, 12);
    todas = pars.flatMap(frases);
    daBase = todas.slice(1);
    pars.forEach((p, i) => {
      let fs = frases(p).map((f) => reorganizarCitacao(variar(f, r), r));
      if (i === 0) fs[0] = atribuir(fs[0], nomeBase, r);
      let txt = fs.join(' ');
      if (i >= 2 && r.chance(0.35)) txt = conectar(txt, r, usadosCon);
      // intertítulo a cada 3 parágrafos, escolhido pelo assunto do trecho
      if (i > 0 && i % 3 === 2 && pars.length > 3) {
        const t = intertitulo(p, usadosTit, r);
        if (t) corpo.push(`## ${t}`);
      }
      corpo.push(txt);
    });
    // um segundo texto livre (outra agência) entra como complemento
    const segundo = livres[1];
    if (segundo) {
      const nome2 = fonteLivre(segundo.link);
      const extra = paragrafos(segundo.texto).filter((p) => !pars.some((q) => q.slice(0, 60) === p.slice(0, 60))).slice(0, 2);
      if (extra.length) {
        corpo.push(`## ${r.um(['Outros detalhes', 'O que mais se sabe', 'Mais informações'])}`);
        extra.forEach((p, i) => corpo.push(i === 0 ? atribuir(p, nome2, r) : p));
        todas.push(...extra.flatMap(frases));
      }
    }
  } else {
    // sem agência livre: nota com o resumo (linha fina do veículo) e citações curtas, entre aspas e com o nome
    let resumo = semTravessao(semLegendaFoto((n.resumo || '').replace(/\s+/g, ' ').trim()));
    if (resumo && !/[.!?”]$/.test(resumo)) resumo += '.';
    const f1 = frases(resumo)[0];
    const fonte1 = n.fontes[0];
    if (f1) corpo.push(atribuir(f1, fonte1, r));
    todas = frases(resumo);
  }

  // citações curtas de outros veículos (até 2), entre aspas e com o nome: desenvolvem o assunto sem copiar texto
  const trechos = [];
  for (const t of outros) {
    const f = paragrafos(t.texto).flatMap(frases).find((x) => x.length > 60 && x.length < 260 && (RE_NUM.test(x) || /“/.test(x) || PROXIMOS.test(x)) && !todas.some((y) => y.slice(0, 50) === x.slice(0, 50)));
    if (f) trechos.push({ fonte: t.fonte, f });
    if (trechos.length >= 2) break;
  }
  if (trechos.length) {
    corpo.push(`## ${r.um(['A repercussão', 'O que outros veículos destacam', 'Na imprensa'].filter((t) => !corpo.includes(`## ${t}`)))}`);
    for (const { fonte, f } of trechos) {
      // aspas dentro da citação viram simples (‘ ’), para não ter aspas dentro de aspas
      const q = semPonto(f.replace(/“/g, '‘').replace(/”/g, '’'));
      const A = maiuscula(art(fonte));
      corpo.push(r.um([`${A} ${fonte} destacou: “${q}.”`, `Segundo ${art(fonte)} ${fonte}, “${minuscula(q)}.”`, `${maiuscula(no(fonte))} ${fonte}, o registro é de que “${minuscula(q)}.”`]));
    }
    todas.push(...trechos.map((t) => t.f));
  }

  // quem noticiou (fato verdadeiro: quantos e quais veículos deram)
  const nV = n.fontes.length;
  if (nV >= 2)
    corpo.push(
      r.um([
        `O assunto foi destaque em ${nV} veículos acompanhados pela redação, entre eles ${n.fontes.slice(0, 4).join(', ')}.`,
        `${nV} veículos noticiaram o caso ao longo do dia, entre eles ${n.fontes.slice(0, 4).join(', ')}.`,
        `A notícia apareceu em ${nV} veículos, como ${n.fontes.slice(0, 4).join(', ')}.`,
      ]),
    );

  // quadro com os pontos principais: frases inteiras e curtas do texto-base, com número ou decisão
  const pontos = daBase.filter((f) => f.length <= 190 && !/[“”]/.test(f) && (RE_NUM.test(f) || /\b(aprov|decid|determin|prevê|anunci|rejeit|vot|cria|proíbe|autoriza)\w*/i.test(f))).slice(0, 5);
  if (pontos.length >= 3) {
    corpo.push(`:::quadro ${r.um(['Os pontos principais', 'Em resumo', 'O essencial'])}`);
    for (const f of pontos) {
      const num = f.match(RE_NUM)?.[1];
      corpo.push(num ? `- **${compactar(num)}.** ${maiuscula(semPonto(f))}.` : `- ${maiuscula(semPonto(f))}.`);
    }
    corpo.push(':::');
  }

  // o que muda agora: frases do texto-base sobre os próximos passos (nunca a abertura de novo)
  const prox = daBase.filter((f) => PROXIMOS.test(f) && !/[“”]/.test(f) && f !== todas[0]).slice(-2);
  if (prox.length) {
    corpo.push('## O que muda agora');
    corpo.push(prox.map((f, i) => (i === 0 ? `${r.um(['Daqui para a frente,', 'O próximo passo:', 'Na sequência,', 'Agora,'])} ${minuscula(f)}` : f)).join(' '));
  } else if (corpo.filter((p) => !p.startsWith('##') && !p.startsWith(':::') && !p.startsWith('- ')).length >= 4) {
    // matéria longa sem próximo passo dito pela fonte: fecha avisando que a revista acompanha (nunca inventa)
    corpo.push('## O que muda agora');
    corpo.push(r.um(['O The Summit acompanha os desdobramentos e volta ao assunto nas próximas edições.', 'A revista segue acompanhando o caso e traz as novidades nas próximas edições.']));
  }

  const lead = todas[0] || n.titulo;
  // linha fina: a 2ª frase, se for informativa; senão a abertura até a primeira oração
  const leadCurto = (lead.match(/^.{60,170}?(?=, (que|com|onde|segundo|após|o que)\b)/)?.[0] || curto(semPonto(lead), 190))
    .replace(/\.\.\.$/, '')
    .replace(/[,;\s]+(que|com|e|de|do|da|dos|das|em|no|na|para|por|o|a|os|as|um|uma)$/i, '')
    .replace(/[,;]$/, '');
  const linhaFina = semPonto(todas[1] && todas[1].length >= 70 && todas[1].length < 240 && !/[“”]/.test(todas[1]) ? todas[1] : leadCurto);
  const numeros = numerosDe(todas);
  const cit = citacaoDe(todas);
  // "Em uma linha" (vira destaque grande na revista): só se disser algo além do título
  const emUma = semPonto(prox.find((f) => f.length <= 200) || (lead.length <= 200 ? lead : ''));
  const fontes = [
    ...(base ? [`${nomeBase}: texto da reportagem (base desta matéria)`] : []),
    ...livres.slice(1, 2).map((t) => `${fonteLivre(t.link)}: informações complementares`),
    ...trechos.map((t) => `${t.fonte}: trecho citado`),
    `Radar The Summit: ${nV} ${nV === 1 ? 'veículo noticiou' : 'veículos noticiaram'} (${n.fontes.slice(0, 5).join(', ')})`,
  ];
  const campos = [
    `secao: ${secao}`,
    `etiqueta: ${secao} · ${TEMAS_ETQ.find(([re]) => re.test(n.titulo))?.[1] || temaDe(`${n.titulo} ${lead}`)}`,
    `titulo: ${semTravessao(n.titulo)}`,
    `linha_fina: ${linhaFina}`,
    'autor: Redação The Summit',
    `foto: ${curto(semPonto(n.titulo), 90)} | Imagem: a definir`,
    ...(termosFoto.length ? [`busca_foto: ${termosFoto.join(' | ')}`] : []),
    ...(numeros.length ? ['numeros:', ...numeros.map((x) => `- ${x.valor} | ${x.legenda}`)] : []),
    ...(cit ? [`citacao: ${cit.texto} | ${cit.autor}`] : []),
    ...(emUma && emUma !== semPonto(n.titulo) ? [`em_uma_linha: ${emUma}.`] : []),
    `chamada_insta: ${curto(semPonto(n.titulo), 110)}`,
    'fontes:',
    ...fontes.map((f) => `- ${f}`),
  ];
  return { texto: `=== MATÉRIA ===\n${campos.join('\n')}\n---\n${corpo.join('\n\n')}\n`, numeros, lead, prox, cit, secao, base: !!base };
}

// ------------------------------------------------------------ briefing e mercado

// o assunto principal em perguntas (só com o que a matéria já tem)
function escreverBriefing(n, m, semente) {
  const r = sorteio(`${semente}|briefing`);
  const q = [];
  q.push(`## 1. ${r.um(['O que aconteceu?', 'Qual é a notícia?'])}`, m.lead);
  if (m.numeros.length) q.push(`## 2. ${r.um(['Quais são os números?', 'Quanto está em jogo?'])}`, m.numeros.map((x) => `${x.legenda}: ${x.valor}.`).join(' '));
  if (m.cit) q.push(`## ${q.length / 2 + 1}. ${r.um(['Quem disse o quê?', 'O que dizem os envolvidos?'])}`, `${m.cit.autor.split(',')[0]} resumiu assim: “${m.cit.texto}.”`);
  q.push(`## ${q.length / 2 + 1}. ${r.um(['Quem noticiou?', 'Por que é o assunto do dia?'])}`, `Foi a notícia com mais repercussão do dia: ${n.fontes.length} veículos deram, entre eles ${n.fontes.slice(0, 4).join(', ')}.`);
  q.push(`## ${q.length / 2 + 1}. ${r.um(['E agora?', 'O que vem pela frente?'])}`, m.prox.length ? m.prox.join(' ') : 'Os próximos passos ainda não foram anunciados. O The Summit acompanha.');
  return `=== MATÉRIA ===\nsecao: Briefing\netiqueta: Briefing · ${m.secao}\ntitulo: ${semTravessao(n.titulo).replace(/[.]$/, '')}, em ${Math.floor(q.length / 2)} perguntas\nlinha_fina: O assunto que mais repercutiu, explicado em perguntas e respostas\nautor: Redação The Summit\nfontes:\n- Radar The Summit: ${n.fontes.slice(0, 5).join(', ')}\n- Matéria desta edição\n---\n${q.join('\n\n')}\n`;
}

// linhas do mercado (as mesmas do pedido: "| Indicador | Valor | Variação | Fonte |")
function escreverMercado(linhas, semente) {
  const r = sorteio(`${semente}|mercado`);
  const dados = {};
  for (const l of linhas) {
    const c = l.split('|').map((x) => x.trim());
    if (c.length >= 5 && !/indispon/.test(c[2])) dados[c[1]] = { valor: c[2], variacao: c[3], fonte: c[4] };
  }
  const p = [];
  const sobe = (v) => /^\+/.test(v || '');
  const pct = (v) => (v || '').replace(/^[+-]/, '').split(' ')[0];
  const dol = dados['Dólar comercial'] || dados['Dólar PTAX (venda)'];
  if (dol) p.push(`${r.um(['O dólar comercial terminou o dia cotado a', 'A moeda americana fechou a', 'O dólar encerrou a sessão em'])} ${dol.valor.replace(/(\d),(\d{2})\d+/, '$1,$2')}, ${sobe(dol.variacao) ? r.um(['alta de', 'valorização de', 'avanço de']) : r.um(['queda de', 'recuo de', 'baixa de'])} ${pct(dol.variacao)}.`);
  const ptax = dados['Dólar PTAX (venda)'];
  if (ptax && dol !== ptax) p.push(`${r.um(['A taxa PTAX, calculada pelo Banco Central e usada como referência em contratos,', 'A PTAX, referência oficial do Banco Central,'])} ficou em ${ptax.valor.replace(/(\d),(\d{2})\d+/, '$1,$2')}.`);
  const ibov = dados['Ibovespa'];
  if (ibov) p.push(`${r.um(['Na bolsa, o Ibovespa', 'O Ibovespa, principal índice da B3,', 'Na B3, o Ibovespa'])} ${sobe(ibov.variacao) ? r.um(['subiu', 'avançou']) : r.um(['caiu', 'recuou'])} ${pct(ibov.variacao)} e ${r.um(['fechou aos', 'terminou em'])} ${ibov.valor}.`);
  const selic = dados['Selic (meta)'];
  const ipca = dados['IPCA em 12 meses'];
  if (selic) p.push(`${r.um(['A taxa básica de juros, a Selic, segue em', 'A Selic, a taxa básica de juros, está em'])} ${selic.valor}${ipca ? `, ${r.um(['enquanto a inflação medida pelo IPCA acumula', 'com a inflação oficial (IPCA) em'])} ${ipca.valor} em 12 meses` : ''}.`);
  if (!p.length) return '';
  p.push(r.um(['Os números são do fechamento do dia, segundo o Banco Central e as cotações de mercado.', 'Os valores são os do fechamento, com dados do Banco Central e das cotações de mercado.']));
  const nums = [dol && `- ${dol.valor.replace(/(\d),(\d{2})\d+/, '$1,$2')} | Dólar no fechamento`, ibov && `- ${ibov.valor.replace(' pontos', '')} | Pontos do Ibovespa`, selic && `- ${selic.valor.replace(' ao ano', '')} | Selic ao ano`, ipca && `- ${ipca.valor} | IPCA em 12 meses`].filter(Boolean);
  return `=== MATÉRIA ===\nsecao: Economia e Mercados\netiqueta: Economia e Mercados · Fechamento\ntitulo: ${dol ? `Dólar fecha a ${dol.valor.replace(/(\d),(\d{2})\d+/, '$1,$2')}${ibov ? ` e Ibovespa ${sobe(ibov.variacao) ? 'sobe' : 'cai'} ${pct(ibov.variacao)}` : ''}` : 'O fechamento do mercado'}\nlinha_fina: ${r.um(['Os números do dia no câmbio, na bolsa e nos juros', 'Câmbio, bolsa, juros e inflação no fechamento do dia'])}\nautor: Redação The Summit\nbusca_foto: Bolsa de Valores de São Paulo | Banco Central do Brasil\nnumeros:\n${nums.join('\n')}\nfontes:\n- Banco Central: PTAX, Selic e IPCA\n- Cotações de mercado: dólar comercial e Ibovespa\n---\n${p.join('\n\n')}\n`;
}

// ------------------------------------------------------------ a edição inteira

// ed = { numero, data, dia_coberto }; noticias = selecionadas; textos[k] = textos da notícia k
export function escreverEdicao({ ed, noticias, textos, mercado = [], agenda = [], termosFoto = () => [] }) {
  const semente = `${ed.numero}-${ed.data}`;
  const ordem = noticias.map((n, k) => ({ n, k })).sort((a, b) => ORDEM.indexOf(a.n.editoria) - ORDEM.indexOf(b.n.editoria));
  const materias = ordem.map(({ n, k }) => ({ n, m: escreverMateria(n, textos[k] || [], semente, { termosFoto: termosFoto(n.titulo) }) }));
  // assunto principal (capa e Briefing): mais veículos, com bônus para texto de agência (rende mais) e para
  // assunto brasileiro (política e economia), como as edições do Claude faziam
  const peso = (x) => x.n.fontes.length + (x.m.base ? 3 : 0) + (['politica', 'economia'].includes(x.n.editoria) ? 2 : 0);
  const principal = [...materias].sort((a, b) => peso(b) - peso(a))[0];
  const blocoMercado = escreverMercado(mercado, semente);
  // matéria de mercado entra junto das de economia
  const texto = [];
  let mercadoPosto = !blocoMercado;
  for (const x of materias) {
    if (!mercadoPosto && x.n.editoria !== 'politica' && x.n.editoria !== 'rio' && x.n.editoria !== 'direito') {
      texto.push(blocoMercado);
      mercadoPosto = true;
    }
    texto.push(x.m.texto);
  }
  if (!mercadoPosto) texto.push(blocoMercado);
  if (principal) texto.push(escreverBriefing(principal.n, principal.m, semente));

  // chamadas da capa: uma por seção, com o título até o ";" (curto e inteiro)
  const chamadas = [];
  const rotulo = (s) => s.replace('Economia e Mercados', 'Economia').replace('Rio de Janeiro', 'Rio');
  for (const x of materias) {
    const sec = rotulo(x.m.secao);
    if (x === principal || chamadas.some((c) => c.startsWith(`${sec} |`))) continue;
    const t = semPonto(x.n.titulo.split(/;\s/)[0]);
    chamadas.push(`${sec} | ${t.length <= 90 ? t : curto(t, 90)}`);
    if (chamadas.length >= 4) break;
  }
  const destaque = principal?.m.numeros[0]?.valor || '';
  const cab = [
    '=== EDIÇÃO ===',
    `numero: ${ed.numero}`,
    `data: ${ed.data}`,
    `dia_coberto: ${ed.dia_coberto}`,
    ...(destaque && destaque.length <= 12 ? [`capa_destaque: ${destaque}`] : []),
    // manchete da capa curta (a capa tem pouco espaço): a 1ª parte do título, até o ";" ou ":"
    `capa_manchete: ${(() => {
      const t = semTravessao(semPonto(principal?.n.titulo || 'As notícias do dia, explicadas'));
      const p = t.split(/;\s|:\s/)[0];
      return p.length >= 20 && p.length <= 80 ? p : t.length <= 80 ? t : curto(t, 80);
    })()}`,
    `capa_foto: ${curto(semPonto(principal?.n.titulo || ''), 90)} | Imagem: a definir`,
    'chamadas:',
    ...chamadas.map((c) => `- ${c}`),
    '---',
  ].join('\n');
  const blocoAgenda = `=== AGENDA ===\n---\n${(agenda.length ? agenda.map((l) => (l.length > 180 ? curto(l, 180) : l)) : ['- Sem eventos principais marcados.']).join('\n')}\n`;
  return [cab, ...texto, blocoAgenda].join('\n\n');
}
