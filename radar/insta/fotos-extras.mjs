// FOTOS DO ASSUNTO (sem IA): escolhe a foto principal e as fotos extras de cada matéria no Wikimedia Commons
// (só licenças livres: CC0, domínio público, CC BY, CC BY-SA), usando o campo `busca_foto` (termos separados por "|").
// Usado pela revista (montador) e pelos posts/vídeos do radar.
//
// Regras (pedido do Henrique, 23/11):
//  1. FOTO CERTA: a foto precisa ter no nome ou na descrição as palavras do termo buscado (o Commons devolve
//     muita coisa solta), e os termos são ordenados pelo que aparece na manchete e na descrição da foto
//     pedida: "Galípolo critica..." pega o retrato do Galípolo antes do prédio do Banco Central.
//     Termo que não tem nada a ver com a matéria não vira foto principal. Sem foto certa = sem foto.
//  2. SEM REPETIDA na edição: uma foto só aparece uma vez, e fotos da mesma série ("Plenário 01" e
//     "Plenário 02", ou a mesma foto "cropped") contam como repetidas.
//  3. SEM PARECIDA: cada foto tem uma impressão digital visual (dHash); a mesma imagem em outra resolução
//     ou quase igual é descartada.
//
// Guarda tudo na pasta dada (cache.json com as buscas, hashes.json com as impressões digitais, e os JPGs).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';
import jpeg from 'jpeg-js';
import { PNG } from 'pngjs';
import { fotosDosVeiculos } from './foto-veiculos.mjs';

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'User-Agent': 'TheSummitMontador/0.2 (thesummitbrasil.com.br)' };
const LICENCA_OK = /^(cc0|public domain|pd|cc by(-sa)? [\d.]+)/i;
const POR_MATERIA = 6;

const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
// pedido ao Commons com calma: 1,5 s entre pedidos e nova tentativa quando ele pede para esperar (429)
let ultimo = 0;
async function pedir(url, tentativas = 5) {
  for (let t = 0; t < tentativas; t++) {
    const espera = ultimo + 1500 - Date.now();
    if (espera > 0) await pausa(espera);
    ultimo = Date.now();
    let r;
    try {
      r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(20000) }); // nunca espera mais de 20 s
    } catch {
      continue; // demorou demais ou caiu a conexão: tenta de novo
    }
    if (r.status !== 429 && r.status < 500) return r;
    if (t === tentativas - 1) return r; // última tentativa: devolve a recusa, quem chamou pula essa foto
    await pausa(Number(r.headers.get('retry-after')) * 1000 || 5000 * (t + 1));
  }
  throw new Error('Commons pediu para esperar demais');
}

const limparHTML = (s = '') => s.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#039;/g, "'").replace(/\s+/g, ' ').trim();
const norm = (s = '') => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

async function buscar(termo) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: `${termo} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '20',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName|ObjectName|ImageDescription',
  });
  const r = await pedir(`${API}?${q}`);
  if (!r.ok) throw new Error(`Commons respondeu ${r.status}`);
  const j = await r.json();
  // às vezes o Commons responde "espere" (erro dentro de uma resposta normal): não guardar como "sem foto"
  if (j.error) throw new Error(`Commons: ${j.error.code || 'erro'}`);
  return Object.values(j.query?.pages || {})
    .sort((a, b) => a.index - b.index)
    .map((p) => {
      const i = p.imageinfo?.[0] || {};
      const md = i.extmetadata || {};
      return {
        titulo: p.title,
        url: (i.thumburl || '').split('?')[0], // a miniatura vem com "?utm_..." no fim
        w: i.thumbwidth,
        h: i.thumbheight,
        mime: i.mime,
        licenca: limparHTML(md.LicenseShortName?.value),
        autor: limparHTML(md.Artist?.value).slice(0, 45),
        desc: limparHTML(md.ObjectName?.value) || p.title.replace(/^File:/, '').replace(/\.\w+$/, ''),
        descLonga: limparHTML(md.ImageDescription?.value).slice(0, 400),
      };
    })
    .filter((f) => f.url && /jpe?g|png/.test(f.mime) && /\.(jpe?g|png)$/i.test(f.url))
    .filter((f) => LICENCA_OK.test(f.licenca) && !/\b(nc|nd)\b/i.test(f.licenca))
    .filter((f) => f.w >= 800 && f.h / f.w > 0.45 && f.h / f.w < 1.6) // nem tira panorâmica nem muito comprida
    .filter((f) => !/\b(logo\w*|logomarca|logotipo|map|mapa|flag|bandeira|coat of arms|brasão|diagram|chart|gr[aá]fico|screenshot|seal|selo|drawing|desenho|painting|pintura|engraving|gravura|sketch|plan|planta|elevation)\b/i.test(f.titulo))
    // nada de imagem antiga (foto ou desenho de antes de 1950) para notícia de hoje
    .filter((f) => !/\b(1[0-8]\d\d|19[0-4]\d)\b/.test(f.titulo));
}

// ------------------------------------------------------------ 1. foto certa

const GENERICAS = new Set(['of', 'the', 'and', 'in', 'at', 'de', 'da', 'do', 'dos', 'das', 'e', 'em', 'no', 'na', 'a', 'o', 'brazil', 'brasil', 'brazilian', 'brasileiro', 'brasileira', 'federal', 'national', 'nacional', 'city', 'cidade', 'photo', 'foto', 'file']);
const palavrasDe = (s) => norm(s).split(/[^a-z0-9]+/).filter((w) => (w.length >= 3 || /\d/.test(w)) && !GENERICAS.has(w));
// termo em inglês (como o Commons chama) <-> palavra em português (como a matéria fala)
const SINONIMOS = {
  senate: ['senado', 'senador', 'senadores'], chamber: ['camara'], deputies: ['deputados', 'deputado', 'camara'], supreme: ['supremo', 'stf'],
  court: ['tribunal', 'corte', 'stf', 'stj', 'tse'], central: ['central'], bank: ['banco'], congress: ['congresso'], stock: ['bolsa', 'ibovespa', 'acoes'],
  exchange: ['bolsa', 'cambio', 'dolar'], pope: ['papa', 'leao', 'pontifice'], leo: ['leao'], swiss: ['suica'], guard: ['guarda'], vatican: ['vaticano', 'papa'], white: ['branca'], house: ['casa', 'camara'],
  headquarters: ['sede'], palace: ['palacio'], president: ['presidente'], minister: ['ministro', 'ministra'], ministry: ['ministerio'], city: ['prefeitura'],
  hall: ['prefeitura', 'plenario'], plenary: ['plenario'], electoral: ['eleitoral', 'tse'], justice: ['justica'], finance: ['fazenda'], treasury: ['tesouro', 'fazenda'],
};
// o inverso (português -> inglês), para o termo em português achar foto com nome em inglês
const REVERSO = {};
for (const [en, pts] of Object.entries(SINONIMOS)) for (const pt of pts) (REVERSO[pt] ||= []).push(en);
const variantes = (w) => [w, ...(SINONIMOS[w] || []), ...(REVERSO[w] || [])];
const naMateria = (w, texto) => texto.includes(w) || (SINONIMOS[w] || []).some((s) => texto.includes(s));
// nota do termo para esta matéria: palavras do termo que aparecem na manchete (3), na descrição da foto pedida (2)
// ou no resumo (1). Nome de pessoa que está na manchete ganha um extra.
// nome de lugar sozinho não é assunto ("Rio de Janeiro" trazia foto de sala de apartamento)
const LUGARES = new Set(['rio', 'janeiro', 'sao', 'paulo', 'brasilia', 'df', 'mundo', 'world']);
// nome de pessoa: 2 a 4 palavras com maiúscula e nenhuma palavra de instituição ou lugar
const NAO_PESSOA = /\b(guard|guarda|court|corte|senate|senado|palace|pal[áa]cio|bank|banco|house|casa|chamber|c[âa]mara|congress|congresso|stock|exchange|bolsa|headquarters|sede|city|cidade|strip|faixa|federal|national|nacional|ministry|minist[ée]rio|tribunal|supremo|supreme|square|pra[çc]a|cathedral|catedral|bas[íi]lica|church|igreja|university|universidade|hall|tower|torre|bridge|ponte|airport|aeroporto|port|porto|river|island|ilha|street|avenue|avenida|building|edif[íi]cio|assembly|council|conselho|union|uni[ãa]o|party|partido|company|empresa|group|grupo)\b/i;
export const ehPessoa = (termo) => /^\p{Lu}[\p{Ll}'-]+(\s(de |da |do |dos )?\p{Lu}[\p{Ll}'-]+){1,3}$/u.test(termo.trim()) && !NAO_PESSOA.test(termo);
// Só vale termo que está NA MANCHETE, ou a PESSOA da foto pedida ("O prefeito do Rio, Eduardo Cavaliere").
// Termo que só aparece no resumo (Guarda Suíça, Bengasi) não é o foco da notícia: nota 0, não vira foto.
function notaDoTermo(termo, m) {
  const pal = palavrasDe(termo).filter((w) => !LUGARES.has(w));
  if (!pal.length) return 0;
  const tit = norm(m.titulo);
  const fotoPedida = norm(String(m.foto || '').split('|')[0]);
  const naManchete = pal.filter((w) => naMateria(w, tit)).length;
  const pessoa = ehPessoa(termo);
  // CONTEXTO (pedido do Henrique, 13/12: "Delivery e apps mais caros" saiu com foto de cédula, porque "iFood"
  // não estava no título e foi descartado): termo pedido que está na descrição da foto, na linha fina, no resumo
  // ou no texto também vale, com nota menor que o da manchete. Assim a foto fala do que a matéria fala.
  if (!naManchete && !(pessoa && naMateria(pal.at(-1), fotoPedida))) {
    const contexto = norm(`${m.linha_fina || ''} ${m.chamada_insta || ''} ${m.em_uma_linha || ''} ${m.resumo || ''} ${String(m.corpo || '').slice(0, 3000)}`);
    const naFoto = pal.filter((w) => naMateria(w, fotoPedida)).length;
    const noTexto = pal.filter((w) => naMateria(w, contexto)).length;
    if (!naFoto && !noTexto) return 0;
    return Math.min(1.4, (naFoto * 2 + noTexto) / pal.length / 2);
  }
  let nota = (naManchete * 3 + pal.filter((w) => !naMateria(w, tit) && naMateria(w, fotoPedida)).length * 2) / pal.length;
  // sobrenome ou apelido na manchete ("diz Galípolo", "Lula exonera") vale o nome inteiro
  if (pessoa && pal.slice(1).some((w) => naMateria(w, tit))) nota = 3;
  if (pessoa || /\b(pope|papa)\b/i.test(termo)) nota += 1.5; // retrato de quem é a notícia vem antes do prédio
  return nota;
}
// 2ª TENTATIVA (pedido do Henrique, 23/11: "tem que ter sempre imagem, mas nunca fora do assunto"): quando
// não há foto do fato em si, vale a foto do protagonista ou do lugar do assunto. Ex.: ataque na Ucrânia sem
// foto do ataque -> o presidente da Ucrânia -> a guerra na Ucrânia -> Kiev. Nunca foto genérica da editoria.
// (Só líderes com mandato certo até 2027; nos outros países, o lugar.)
const TEMAS = [
  // apps e delivery antes de tudo: é o assunto que se vê na rua (entregador), não a moeda nem o ministério
  [/delivery|entregador|entrega por app|aplicativos? de (comida|entrega|transporte)|\bapps?\b|ifood|uber|rappi|big techs?|marketplace/i, ['Entregador de Ifood', 'Entregador de app', 'Uber app smartphone']],
  [/ucr[âa]nia|ucraniano|kiev|zelensk/i, ['Volodymyr Zelenskyy', 'Russian invasion of Ukraine', 'Kyiv']],
  [/r[úu]ssia|russo|russa|putin|kremlin|moscou/i, ['Vladimir Putin', 'Moscow Kremlin']],
  [/\bgaza\b|palestin|hamas/i, ['Gaza Strip destruction', 'Gaza City']],
  [/israel|israelense|netanyahu/i, ['Knesset', 'Jerusalem']],
  [/\bira\b|iranian|teera/i, ['Tehran', 'Azadi Tower']],
  [/l[íi]bano|hezbollah/i, ['Beirut']],
  [/s[íi]ria|s[íi]rio/i, ['Damascus']],
  [/l[íi]bia|l[íi]bio|bengasi|tr[íi]poli/i, ['Tripoli Libya', 'Benghazi']],
  [/\beua\b|estados unidos|americano|trump|casa branca|washington/i, ['Donald Trump', 'White House']],
  [/china|chin[êe]s|xi jinping|pequim/i, ['Xi Jinping', 'Great Hall of the People']],
  [/argentin|milei|buenos aires/i, ['Javier Milei', 'Casa Rosada']],
  [/fran[çc]a|franc[êe]s|macron|paris/i, ['Emmanuel Macron', 'Élysée Palace']],
  [/venezuel|caracas/i, ['Caracas']],
  [/alemanha|alem[ãa]o|berlim/i, ['Reichstag building']],
  [/reino unido|brit[âa]nic|londres/i, ['Palace of Westminster']],
  [/\botan\b|\bnato\b/i, ['NATO headquarters']],
  [/\bonu\b|na[çc][õo]es unidas/i, ['United Nations General Assembly hall']],
  [/papa|vaticano|le[ãa]o xiv|igreja cat[óo]lica/i, ['Pope Leo XIV', "St. Peter's Basilica"]],
  [/infla[çc][ãa]o|juros|selic|copom|boletim focus|banco central|galípolo|galipolo/i, ['Banco Central do Brasil', 'Gabriel Galípolo']],
  [/d[óo]lar|c[âa]mbio/i, ['Brazilian real banknotes', 'Banco Central do Brasil']],
  [/ibovespa|bolsa de valores|\bbolsa (sobe|cai|fecha|recua|avanca)|\bacoes (da|do|de empresas|sobem|caem|dispar|recu|subi)|\bb3\b/i, ['Bolsa de Valores de São Paulo']],
  [/petr[óo]leo|petrobras/i, ['Petrobras headquarters', 'oil platform Petrobras']],
  [/ajuste fiscal|or[çc]amento|arcabou[çc]o|meta fiscal|haddad|fazenda/i, ['Ministério da Fazenda Brasília', 'Fernando Haddad']],
  [/combust[íi]ve|gasolina|etanol|diesel|posto de gasolina/i, ['Posto de combustível Petrobras', 'Posto de gasolina', 'Posto Petrobras']],
  [/\boab\b|ordem dos advogados/i, ['Ordem dos Advogados do Brasil', 'Conselho Federal da OAB']],
  [/\binss\b|\bbpc\b|aposentadoria|previd[êe]ncia/i, ['Instituto Nacional do Seguro Social', 'INSS agência']],
  [/escala 5x2|escala 6x1|jornada de trabalho|carteira assinada|trabalhador/i, ['Carteira de Trabalho', 'Ministério do Trabalho e Emprego']],
  [/\bstf\b|supremo|moraes|fachin|flavio dino|gilmar/i, ['Supreme Federal Court of Brazil']],
  [/\btse\b|elei[çc][ãa]o|eleitoral|urna/i, ['Tribunal Superior Eleitoral', 'Brazilian electronic voting machine']],
  [/senado|senador/i, ['Federal Senate of Brazil plenary']],
  [/c[âa]mara dos deputados|deputad|hugo motta/i, ['Chamber of Deputies of Brazil plenary', 'Hugo Motta']],
  [/congresso/i, ['National Congress of Brazil']],
  [/\blula\b|planalto|governo federal|presidente da rep[úu]blica/i, ['Luiz Inácio Lula da Silva', 'Palácio do Planalto']],
  [/bolsonaro/i, ['Jair Bolsonaro']],
  [/prefeitura do rio|cavaliere|rio de janeiro|carioca/i, ['Eduardo Cavaliere', 'Palácio da Cidade Rio de Janeiro']],
  [/pol[íi]cia federal|\bpf\b/i, ['Polícia Federal do Brasil']],
  [/temporal|enchente|chuva|inunda/i, ['Brazil flood']],
  // SAÚDE (14/12: o post da mpox saiu sem foto): doença = a foto do vírus/mosquito, vacina = a vacinação
  [/\bmpox\b|monkeypox|vari[óo]la dos macacos/i, ['Monkeypox virus', 'Mpox vaccine', 'Vaccination Brazil']],
  [/dengue|chikungunya|\bzika\b|aedes/i, ['Aedes aegypti', 'Dengue virus']],
  [/covid|coronav[íi]rus|sars-cov/i, ['SARS-CoV-2', 'Vaccination Brazil']],
  [/gripe|influenza|h1n1|h5n1/i, ['Influenza virus', 'Vaccination Brazil']],
  [/sarampo/i, ['Measles virus', 'Vaccination Brazil']],
  [/vacina|vacina[çc][ãa]o|imuniza/i, ['Vaccination Brazil', 'Vaccine vial']],
  [/hospital|\bsus\b|sa[úu]de p[úu]blica|minist[ée]rio da sa[úu]de|epidemia|surto|v[íi]rus/i, ['Hospital Brazil', 'Ministério da Saúde Brasília']],
];
// RETRATO DE QUEM NÃO ESTÁ NA NOTÍCIA (13/12: a matéria da escala 5x2 saiu com o retrato do ministro André
// Mendonça, que nem é citado): foto de pessoa só se o nome dela estiver no título, na linha fina ou no texto.
const CARGO = /\b(ministr[oa]|senador[a]?|deputad[oa]|presidente|governador[a]?|prefeit[oa]|secret[áa]ri[oa]|juiz[a]?|desembargador[a]?|procurador[a]?|portrait|retrato|3x4|headshot)\b/i;
const NAO_NOME = new Set(['ministro', 'ministra', 'senador', 'senadora', 'deputado', 'deputada', 'presidente', 'governador', 'governadora', 'prefeito', 'prefeita', 'supremo', 'tribunal', 'federal', 'brasil', 'brazil', 'imagem', 'foto', 'portrait', 'retrato', 'outubro', 'novembro', 'dezembro', 'janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'sessão', 'plenário', 'posse', 'cerimônia', 'senado', 'câmara', 'congresso', 'palácio', 'planalto']);
export function retratoDeOutro(f, m) {
  const desc = `${f.desc || ''} ${String(f.titulo || '').replace(/^File:/, '')}`;
  if (!CARGO.test(desc)) return false;
  const nomes = [...desc.matchAll(/\p{Lu}[\p{Ll}'-]{3,}/gu)].map((x) => x[0]).filter((w) => !NAO_NOME.has(w.toLowerCase()));
  if (!nomes.length) return false;
  const texto = norm(`${m.titulo} ${m.linha_fina || ''} ${m.resumo || ''} ${m.foto || ''} ${m.busca_foto || ''} ${String(m.corpo || '').slice(0, 4000)}`);
  return !nomes.some((w) => new RegExp(`(^|[^a-z])${norm(w)}([^a-z]|$)`).test(texto));
}

export function termosDeTema(m) {
  // compara sem acento ("Irã" vira "ira"): assim as palavras inteiras funcionam ("gratificações" não é "ações")
  const texto = norm(`${m.titulo} ${m.linha_fina || ''} ${m.subtitulo || ''} ${String(m.foto || '').split('|')[0]}`);
  // o que aparece na MANCHETE vem primeiro; depois o que só aparece no resumo
  const daManchete = TEMAS.filter(([re]) => re.test(norm(m.titulo || ''))).flatMap(([, t]) => t);
  const doResto = TEMAS.filter(([re]) => re.test(texto)).flatMap(([, t]) => t);
  return [...new Set([...daManchete, ...doResto])];
}

export function termosOrdenados(m) {
  const termos = [...new Set(String(m.busca_foto || '').split('|').map((t) => t.trim()).filter(Boolean))];
  // o assunto da MANCHETE (tema: entregador para "delivery", STF para "Supremo"...) vem antes de termo que só
  // aparece no texto: a foto mostra o que o título promete
  const temasManchete = TEMAS.filter(([re]) => re.test(norm(m.titulo || ''))).flatMap(([, t]) => t).filter((t) => !termos.includes(t));
  const notas = [...termos.map((t, k) => ({ t, nota: notaDoTermo(t, m), k })), ...temasManchete.map((t, k) => ({ t, nota: 2, k: 100 + k }))];
  // termo sem nada a ver com a matéria sai (se algum outro tiver); empate fica na ordem pedida
  return notas.filter((x) => x.nota > 0).sort((a, b) => b.nota - a.nota || a.k - b.k).map((x) => x.t);
}
const BICHO = /(^|[^a-z])(bird|birds|vulture|passaro|urubu|zoo|zoologico|vogelpark|tierpark|wildlife|animal|animais|insect|inseto|beetle|butterfly|borboleta|moth|spider|aranha|fish|peixe|parrot|papagaio|cat|gato|dog|cachorro|horse|cavalo|snake|cobra|frog|sapo|lizard|flower|flor|orchid|orquidea|fungus|mushroom|cogumelo|specimen|sarcoramphus|koenigsgeier|konigsgeier|te papa|tongarewa|maori|montage|collage|montagem)([^a-z]|$)/;
// a foto é do termo? o nome ou a descrição da foto têm as palavras dele (nome de pessoa: basta o sobrenome)
export function relevante(f, termo) {
  const pal = palavrasDe(termo);
  if (!pal.length) return false;
  const texto = norm(`${f.titulo} ${f.desc} ${f.descLonga || ''}`);
  // bicho e planta com o mesmo nome do assunto (ex.: "papa" = urubu-rei, Sarcoramphus papa) não servem,
  // a não ser que o próprio termo fale de bicho
  if (BICHO.test(texto) && !BICHO.test(norm(termo))) return false;
  // a foto pode estar em português ("Plenário do Senado") e o termo em inglês ("Federal Senate"), ou o contrário
  const tem = (w) => variantes(w).some((x) => new RegExp(`(^|[^a-z0-9])${x}`).test(texto));
  if (ehPessoa(termo)) return tem(pal.at(-1));
  // a palavra principal ("Palácio" em "Palácio da Cidade Rio de Janeiro") tem que estar: "Museu da Cidade do Rio" não serve
  const principal = pal.find((w) => !LUGARES.has(w));
  if (principal && !tem(principal)) return false;
  const achadas = pal.filter(tem).length;
  return pal.length <= 2 ? achadas === pal.length : achadas / pal.length >= 0.6;
}

// ------------------------------------------------------------ 2 e 3. sem repetida, sem parecida

// nome da foto sem extensão, "(cropped)", números, datas e pontuação: fotos da mesma série ficam iguais
export const chaveNome = (f) =>
  norm(String(f.titulo || f.desc || '').replace(/^File:/, '').replace(/\.\w+$/, ''))
    .replace(/\((cropped|crop|recorte|editada?|edited|\d+)\)/g, ' ')
    .replace(/\d+/g, ' ')
    .replace(/[^a-z]+/g, ' ')
    .trim();

// impressão digital visual (dHash 64 bits): a imagem reduzida a 9x8 tons de cinza; cada bit diz se o
// ponto é mais claro que o vizinho da direita. Mesma foto em outra resolução = mesma impressão.
export function impressao(arq) {
  try {
    const buf = readFileSync(arq);
    const png = buf[0] === 0x89 && buf[1] === 0x50;
    const img = png ? PNG.sync.read(buf) : jpeg.decode(buf, { useTArray: true, formatAsRGBA: true, maxMemoryUsageInMB: 1024 });
    const { width: W, height: H, data } = img;
    const cinza = new Float64Array(9 * 8);
    const cont = new Uint32Array(9 * 8);
    const passo = Math.max(1, Math.floor(Math.min(W, H) / 300)); // não precisa ler todos os pontos
    for (let y = 0; y < H; y += passo)
      for (let x = 0; x < W; x += passo) {
        const i = (y * W + x) * 4;
        const c = Math.min(8, Math.floor((x * 9) / W)) + Math.min(7, Math.floor((y * 8) / H)) * 9;
        cinza[c] += data[i] * 0.299 + data[i + 1] * 0.587 + data[i + 2] * 0.114;
        cont[c]++;
      }
    let bits = '';
    for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) bits += cinza[y * 9 + x] / cont[y * 9 + x] > cinza[y * 9 + x + 1] / cont[y * 9 + x + 1] ? '1' : '0';
    return bits;
  } catch {
    return null;
  }
}
const distancia = (a, b) => {
  let d = 0;
  for (let i = 0; i < 64; i++) if (a[i] !== b[i]) d++;
  return d;
};

// registro das fotos já usadas (na edição ou na rodada): url, nome da série e impressão digital
export class FotosUsadas {
  constructor(pasta) {
    this.urls = new Set();
    this.nomes = new Set();
    this.hashes = [];
    this.arqHashes = pasta ? join(pasta, 'hashes.json') : null;
    this.cacheHash = this.arqHashes && existsSync(this.arqHashes) ? JSON.parse(readFileSync(this.arqHashes, 'utf8')) : {};
  }
  hash(arq) {
    if (!(arq in this.cacheHash)) this.cacheHash[arq] = impressao(arq);
    return this.cacheHash[arq];
  }
  repetida(f) {
    if (f.url && this.urls.has(f.url)) return true;
    const nome = f.titulo ? chaveNome(f) : '';
    if (nome.length >= 6 && this.nomes.has(nome)) return true;
    const h = f.arq && this.hash(f.arq);
    return !!h && this.hashes.some((x) => distancia(x, h) <= 10);
  }
  usar(f) {
    if (f.url) this.urls.add(f.url);
    if (f.titulo) this.nomes.add(chaveNome(f));
    const h = f.arq && this.hash(f.arq);
    if (h) this.hashes.push(h);
  }
  salvar() {
    if (this.arqHashes) writeFileSync(this.arqHashes, JSON.stringify(this.cacheHash));
  }
}

// ------------------------------------------------------------ principal

// devolve { índice da matéria: [principal, ...extras] } com { arq, url, w, h, termo, desc, legenda }.
// opções: usadas = FotosUsadas já com as fotos da edição (ex.: as do site); pular = Set de índices que já têm
// foto principal (só recebem extras).
export async function buscarFotosExtras(materias, pasta, { usadas = null, pular = new Set(), porMateria = POR_MATERIA } = {}) {
  mkdirSync(pasta, { recursive: true });
  const arqCache = join(pasta, 'cache.json');
  const cache = existsSync(arqCache) ? JSON.parse(readFileSync(arqCache, 'utf8')) : {};
  const reg = usadas || new FotosUsadas(pasta);
  if (!reg.arqHashes) Object.assign(reg, { arqHashes: join(pasta, 'hashes.json') });

  // candidatas de uma lista de termos (só as fotos que são mesmo do termo). alternar = 1ª de cada termo, depois
  // 2ª de cada... (variedade nas extras); sem alternar = todas do 1º termo, depois do 2º (ordem de preferência)
  async function montarLista(termos, alternar = true) {
    for (const termo of termos) {
      if (!cache[termo]?.length) {
        try {
          cache[termo] = await buscar(termo);
          writeFileSync(arqCache, JSON.stringify(cache, null, 1)); // salva a cada busca
        } catch (e) {
          console.log(`Aviso: não consegui buscar foto para "${termo}" (${e.message}).`);
        }
      }
    }
    const porTermo = termos.map((t) => (cache[t] || []).filter((f) => relevante(f, t)).map((f) => ({ ...f, termo: t })));
    const lista = [];
    const por = (f) => !lista.some((x) => x.url === f.url) && lista.push(f);
    if (alternar) for (let k = 0; k < Math.max(0, ...porTermo.map((l) => l.length)); k++) for (const l of porTermo) l[k] && por(l[k]);
    else porTermo.flat().forEach(por);
    return lista;
  }
  // 1ª tentativa: termos que estão na manchete (o fato em si)
  const candidatas = [];
  for (const m of materias) {
    const termos = termosOrdenados(m);
    candidatas.push({ termos, m, lista: await montarLista(termos) });
  }

  async function baixar(f) {
    const arq = join(pasta, createHash('md5').update(f.url).digest('hex').slice(0, 12) + (/\.png$/i.test(f.url) ? '.png' : '.jpg'));
    if (!existsSync(arq)) {
      // 1º o servidor de imagens; se ele recusar (bloqueia o IP quando há pedidos demais), o thumb.php do
      // próprio Commons, que entrega a mesma foto em 1280 px
      const pagina = f.titulo && `https://commons.wikimedia.org/w/thumb.php?f=${encodeURIComponent(f.titulo.replace(/^File:/, '').replace(/ /g, '_'))}&w=1280`;
      let ok = false;
      for (const url of [f.url, pagina].filter(Boolean)) {
        try {
          const r = await pedir(url, 1); // foto recusada: tenta o outro caminho ou pula, sem esperar
          if (!r.ok) continue;
          const dados = Buffer.from(await r.arrayBuffer());
          if (dados.length < 5000) continue; // resposta de erro, não é foto
          writeFileSync(arq, dados);
          ok = true;
          break;
        } catch {}
      }
      if (!ok) return null;
    }
    // nome do arquivo vira legenda: tira "_", "(cropped)", números soltos no fim e datas
    const desc = f.desc.replace(/_/g, ' ').replace(/\((cropped|crop|\d+)\)/gi, '').replace(/([\s-]+\d{1,4})+\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 90);
    return { arq, url: f.url, titulo: f.titulo, w: f.w, h: f.h, termo: f.termo, desc, legenda: `${desc}${/[.!?]$/.test(desc) ? '' : '.'} Imagem: ${f.autor || 'autor desconhecido'} / Wikimedia Commons (${f.licenca})` };
  }
  // pega a próxima candidata da lista que não seja repetida nem parecida com nada já usado.
  // Foto principal: cada assunto (termo) dá foto principal a uma matéria só (Câmara 3 vezes = 3 fotos parecidas)
  const termosPrincipais = new Set();
  async function proxima(c, principal = false) {
    while (c.lista.length) {
      const f = c.lista.shift();
      if (principal && termosPrincipais.has(norm(f.termo))) continue;
      if (reg.repetida(f)) continue;
      // foto de cédula/moeda só para matéria que fala de dinheiro em si (dólar, real, câmbio)
      if (principal && c.m && /banknote|obverse|reverse|c[ée]dula|coin\b|moeda/i.test(`${f.titulo} ${f.desc}`) && !/d[óo]lar|c[âa]mbio|\breal\b|moeda|c[ée]dula|dinheiro/i.test(`${c.m.titulo} ${c.m.linha_fina || ''}`)) continue;
      if (c.m && retratoDeOutro(f, c.m)) continue;
      const b = await baixar(f);
      if (!b || reg.repetida(b)) continue;
      if (principal && ia && !(await ia.fiscal(b.arq))) {
        console.log(`IA das fotos (fiscal): recusei "${(b.titulo || '').slice(5, 70)}" (parece gráfico, documento ou pintura).`);
        continue;
      }
      reg.usar(b);
      return b;
    }
    return null;
  }

  // IA local (só com IA_FOTOS=1 e o Ollama ligado, ver bot/ia-fotos/escolher.mjs): escolhe a foto principal
  // olhando a imagem de verdade. Se falhar, a matéria segue pelo jeito de sempre logo abaixo.
  let ia = null;
  // IA_FOTOS: '1' = modelo de texto + CLIP escolhem; 'clip' = só CLIP escolhe; 'fiscal' = escolha de sempre,
  // e o CLIP recusa foto principal que pareça gráfico/documento/pintura
  const modoIA = process.env.IA_FOTOS || '';
  if (['1', 'clip', 'fiscal'].includes(modoIA)) {
    try {
      ia = await import('../../bot/ia-fotos/escolher.mjs');
      if (!(await ia.iaDisponivel())) ia = null;
    } catch (e) {
      console.log(`IA das fotos: não carregou (${e.message.slice(0, 100)}); uso a escolha de sempre.`);
      ia = null;
    }
  }
  const buscarCache = async (termo) => {
    if (!cache[termo]?.length) {
      cache[termo] = await buscar(termo);
      writeFileSync(arqCache, JSON.stringify(cache, null, 1));
    }
    return cache[termo];
  };

  const out = {};
  // 1º a foto principal de cada matéria (notícias antes de editorial, briefing e coluna, que repetem o assunto),
  // depois as extras: assim uma extra nunca "rouba" a foto principal de outra matéria
  const ordem = materias.map((m, i) => i).sort((a, b) => /editorial|briefing|coluna|convidado/i.test(materias[a].secao || '') - /editorial|briefing|coluna|convidado/i.test(materias[b].secao || ''));
  for (const i of ordem) {
    out[i] = [];
    if (pular.has(i)) continue;
    // 1º as fotos dos veículos que deram a notícia (foto-veiculos.mjs): a da agência oficial entra direto;
    // as dos outros veículos viram referência para o CLIP escolher a foto livre mais parecida
    let fv = null;
    if (materias[i].links_veiculos?.length) {
      try {
        fv = await fotosDosVeiculos(materias[i], pasta);
      } catch (e) {
        console.log(`Fotos dos veículos: erro em "${materias[i].titulo.slice(0, 50)}" (${e.message.slice(0, 80)}).`);
      }
      if (fv?.livre && !reg.repetida(fv.livre) && (!ia || (await ia.fiscal(fv.livre.arq)))) {
        reg.usar(fv.livre);
        out[i].push(fv.livre);
        termosPrincipais.add(norm(fv.livre.termo));
        continue;
      }
    }
    const comReferencia = !!(fv?.referencias?.length || fv?.pistas?.length);
    if (ia && (modoIA !== 'fiscal' || comReferencia)) {
      try {
        const t0 = Date.now();
        const ordemIA = await ia.escolherPrincipal(materias[i], { buscar: buscarCache, repetida: (f) => reg.repetida(f), termosDeTema, ehPessoa, pasta, referencias: fv?.referencias || [], pistas: fv?.pistas || [] });
        let p = null;
        for (const f of ordemIA) {
          const b = await baixar(f);
          if (b && !reg.repetida(b)) {
            reg.usar(b);
            p = { ...b, ia: true };
            break;
          }
        }
        if (p) {
          out[i].push(p);
          termosPrincipais.add(norm(p.termo));
          continue;
        }
        if (Date.now() - t0 > 240000) ia = null; // lento demais (mais de 4 min numa matéria): desliga nesta rodada
      } catch (e) {
        console.log(`IA das fotos: erro em "${materias[i].titulo.slice(0, 50)}" (${e.message.slice(0, 100)}); uso a escolha de sempre.`);
      }
    }
    // a foto principal não sai da lista de candidatas de assunto já usado; as extras ainda podem usar as que sobraram
    const guardadas = candidatas[i].lista.filter((f) => termosPrincipais.has(norm(f.termo)));
    const p = await proxima(candidatas[i], true);
    candidatas[i].lista.push(...guardadas.filter((f) => !candidatas[i].lista.includes(f)));
    if (p) {
      out[i].push(p);
      termosPrincipais.add(norm(p.termo));
    }
  }
  // 2ª tentativa, só para quem ficou sem foto: protagonista ou lugar do assunto (termosDeTema) e os outros
  // termos pedidos, nessa ordem. A foto ainda precisa ser do termo, e nunca repetida nem parecida.
  for (const i of ordem) {
    if (out[i].length || pular.has(i)) continue;
    const m = materias[i];
    const termos = [...new Set([...termosDeTema(m), ...String(m.busca_foto || '').split('|').map((t) => t.trim()).filter(Boolean)])];
    if (!termos.length) continue;
    const c = { termos, m, lista: await montarLista(termos, false) };
    const p = await proxima(c, true);
    if (p) {
      out[i].push(p);
      termosPrincipais.add(norm(p.termo));
      candidatas[i] = c; // as extras continuam do mesmo assunto
    } else console.log(`Aviso: nenhuma foto do assunto para "${m.titulo.slice(0, 60)}".`);
  }
  // extras só para quem tem foto principal (a do Commons ou a própria): matéria sem foto certa fica sem foto
  for (let volta = 1; volta < porMateria; volta++)
    for (const i of ordem) {
      if (!out[i].length && !pular.has(i)) continue;
      const e = await proxima(candidatas[i]);
      if (e) out[i].push(e);
    }
  writeFileSync(arqCache, JSON.stringify(cache, null, 1));
  reg.salvar();
  return out;
}
