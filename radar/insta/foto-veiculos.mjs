// FOTOS DOS VEÍCULOS QUE DERAM A MESMA NOTÍCIA (pedido do Henrique, 26/11): abre a página de cada veículo
// (campo links_veiculos da matéria) e pega a foto de compartilhamento (og:image), a descrição dela e o crédito.
//
//  - Agência oficial que permite reprodução com crédito (Agência Brasil, Senado, Câmara, gov.br, STF...):
//    a foto É a foto da notícia, entra direto na revista com o crédito ("Foto: Fulano/Agência Brasil").
//    Foto de agência estrangeira ou com "proibida reprodução" (Reuters, AFP, Getty, Folhapress...) não entra.
//  - Veículo comercial (Folha, G1, Estadão...): a foto tem dono e NUNCA é publicada. Serve só de REFERÊNCIA:
//    o CLIP compara cada foto livre do Commons com ela e escolhe a mais parecida (mesma pessoa, mesmo lugar,
//    mesma cena), e a descrição dela diz quem aparece (vira busca).
// Sem IA de texto: só download e comparação de imagem. Se qualquer coisa falhar, devolve vazio.
import { writeFileSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const UA = { 'user-agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36', 'accept-language': 'pt-BR,pt;q=0.9' };
const LIVRES = [
  [/agenciabrasil\.ebc\.com\.br/, 'Agência Brasil'],
  [/senado\.leg\.br/, 'Agência Senado'],
  [/camara\.leg\.br/, 'Câmara dos Deputados'],
  [/\.gov\.br/, 'Governo Federal'],
  [/stf\.jus\.br/, 'STF'],
  [/stj\.jus\.br/, 'STJ'],
  [/tse\.jus\.br/, 'TSE'],
  [/cnj\.jus\.br/, 'CNJ'],
];
const livreDe = (link) => (/\/(audios?|videos?|radio|tv|podcasts?)\//i.test(link) ? null : LIVRES.find(([re]) => re.test(link))?.[1] || null);
// crédito de quem não libera (mesmo dentro de site oficial)
const PROIBIDO = /reuters|afp|\bap\b|associated press|getty|efe\b|ansa|epa\b|proibid|reprodu[çc][ãa]o|direitos reservados|folhapress|estad[ãa]o conte[úu]do|ag[êe]ncia o globo|shutterstock|istock/i;
// imagem que não é foto da notícia (logo, imagem padrão do site)
const NAO_FOTO = /logo|default|placeholder|padrao|padr%C3%A3o|share|og-image|og_image|icone|icon|favicon|sem-imagem|no-image|marca|brand|avatar/i;

const limpar = (s = '') =>
  String(s)
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#0?39;|&apos;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/\s+/g, ' ')
    .trim();
const meta = (html, ...nomes) => {
  for (const n of nomes) {
    const re1 = new RegExp(`<meta[^>]+(?:property|name)=["']${n}["'][^>]*content=["']([^"']+)`, 'i');
    const re2 = new RegExp(`<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["']${n}["']`, 'i');
    const v = html.match(re1)?.[1] || html.match(re2)?.[1];
    if (v) return limpar(v);
  }
  return '';
};

// largura e altura sem abrir a imagem inteira (JPEG, PNG, WebP)
function dimensoes(b) {
  if (b[0] === 0x89 && b[1] === 0x50) return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
  if (b.slice(0, 4).toString() === 'RIFF' && b.slice(8, 12).toString() === 'WEBP') {
    const tipo = b.slice(12, 16).toString();
    if (tipo === 'VP8X') return { w: 1 + b.readUIntLE(24, 3), h: 1 + b.readUIntLE(27, 3) };
    if (tipo === 'VP8 ') return { w: b.readUInt16LE(26) & 0x3fff, h: b.readUInt16LE(28) & 0x3fff };
    if (tipo === 'VP8L') return { w: 1 + (((b[22] & 0x3f) << 8) | b[21]), h: 1 + (((b[24] & 0x0f) << 10) | (b[23] << 2) | ((b[22] & 0xc0) >> 6)) };
  }
  if (b[0] === 0xff && b[1] === 0xd8) {
    let i = 2;
    while (i < b.length - 9) {
      if (b[i] !== 0xff) return null;
      const marca = b[i + 1];
      const tam = b.readUInt16BE(i + 2);
      if ((marca >= 0xc0 && marca <= 0xc3) || (marca >= 0xc5 && marca <= 0xc7) || (marca >= 0xc9 && marca <= 0xcb) || (marca >= 0xcd && marca <= 0xcf)) return { h: b.readUInt16BE(i + 5), w: b.readUInt16BE(i + 7) };
      i += 2 + tam;
    }
  }
  return null;
}

async function baixar(url, max = 900000) {
  const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  return b.length > max ? b.subarray(0, max) : b;
}

// crédito da foto escrito na página ("Foto: Marcelo Camargo/Agência Brasil"). Procura primeiro perto do nome do
// arquivo da foto (a página tem outras fotos, de outros créditos); senão, o primeiro crédito da agência
const RE_CRED = /(?:Fotos?|Imagem|Cr[ée]dito)\s*:\s*([A-ZÀ-Ý][^<>"\n]{2,80}?)\s*(?:<|"|\n|\)|$)/;
const nomeArquivo = (url) => decodeURIComponent(url.split('?')[0].split('/').pop() || '').replace(/\.\w+$/, '').replace(/_\d+$/, '');
function creditoDe(html, img, agencia) {
  const nome = nomeArquivo(img);
  const i = nome.length >= 6 ? html.indexOf(nome) : -1;
  const perto = i >= 0 ? html.slice(i, i + 1500).match(RE_CRED) : null;
  if (perto) return limpar(perto[1]).replace(/[.;,]\s*$/, '');
  const marca = agencia ? new RegExp(agencia.split(' ').pop(), 'i') : null;
  for (const m of html.matchAll(new RegExp(RE_CRED.source, 'g'))) if (!marca || marca.test(m[1])) return limpar(m[1]).replace(/[.;,]\s*$/, '');
  return '';
}
// site oficial que põe uma imagem padrão no compartilhamento (Câmara): a foto do texto, a que está logo antes
// do crédito da própria agência
function fotoDoTexto(html, link, agencia) {
  const marca = new RegExp(`(?:Fotos?|Imagem)\\s*:\\s*[^<>"\\n]{2,60}${agencia.split(' ').pop()}`, 'i');
  const m = html.match(marca);
  if (!m) return '';
  const antes = html.slice(Math.max(0, m.index - 2500), m.index);
  const imgs = [...antes.matchAll(/<img[^>]+(?:data-src|src)=["']([^"']+\.(?:jpe?g|png|webp)[^"']*)["']/gi)].map((x) => x[1]);
  const src = imgs.filter((s) => !NAO_FOTO.test(nomeArquivo(s))).at(-1);
  return src ? new URL(src, link).href : '';
}
// o servidor de imagens da EBC entrega um recorte (".../1600x800/https://...original.jpg"): usa a original
const original = (url) => url.match(/\/\d+x\d+\/(https?:\/\/.+)$/)?.[1] || url;

const cache = {};
// devolve { livre, referencias, pistas } para uma matéria
export async function fotosDosVeiculos(m, pasta) {
  const out = { livre: null, referencias: [], pistas: [] };
  const links = (m.links_veiculos || []).map((l) => {
    const [fonte, link] = l.split('|').map((s) => s.trim());
    return { fonte, link };
  }).filter((l) => /^https?:/.test(l.link || ''));
  if (!links.length) return out;
  const dir = join(pasta, 'veiculos');
  mkdirSync(dir, { recursive: true });
  // agências livres primeiro (a foto delas pode entrar direto)
  links.sort((a, b) => !!livreDe(b.link) - !!livreDe(a.link));
  for (const { fonte, link } of links.slice(0, 5)) {
    try {
      const pg = cache[link] || (cache[link] = (await baixar(link, 700000)).toString('utf8'));
      const agencia = livreDe(link);
      let img = meta(pg, 'og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src');
      // (o filtro de "imagem padrão" olha só o nome do arquivo: o caminho da Agência Brasil tem "default")
      if (img && NAO_FOTO.test(nomeArquivo(img))) img = '';
      let doTexto = false;
      if (!img && agencia) [img, doTexto] = [fotoDoTexto(pg, link, agencia), true];
      if (!img) continue;
      img = new URL(img, link).href;
      // (a descrição do compartilhamento é de outra imagem quando a foto veio do meio do texto)
      const alt = doTexto ? '' : meta(pg, 'og:image:alt', 'twitter:image:alt');
      const arq = join(dir, createHash('md5').update(img).digest('hex').slice(0, 12) + (/\.png(\?|$)/i.test(img) ? '.png' : /\.webp(\?|$)/i.test(img) ? '.webp' : '.jpg'));
      if (!existsSync(arq)) {
        // a original (sem o recorte do servidor de imagens) e, se não vier, a do compartilhamento
        let b = null;
        for (const u of [...new Set([original(img), img])]) {
          try {
            b = await baixar(u, 6e6);
            if (b.length >= 15000) break;
          } catch {}
          b = null;
        }
        if (!b) continue; // ícone ou imagem de erro
        writeFileSync(arq, b);
      }
      const dim = dimensoes(readFileSync(arq));
      if (!dim || dim.w < 500 || dim.h / dim.w > 1.6 || dim.h / dim.w < 0.4) continue;
      if (alt) out.pistas.push(alt);
      const credito = creditoDe(pg, img, agencia);
      // a descrição também conta: a Agência Brasil republica foto da Reuters ("Notas de dólar... REUTERS/Fulano")
      if (agencia && !out.livre && !PROIBIDO.test(credito) && !PROIBIDO.test(alt)) {
        const quem = credito ? (new RegExp(agencia.split(' ').pop(), 'i').test(credito) ? credito : `${credito}/${agencia}`) : agencia;
        const desc = (alt || m.titulo).replace(/[.\s]+$/, '').slice(0, 140);
        out.livre = { arq, url: img, titulo: `veiculo:${img}`, w: dim.w, h: dim.h, termo: `veiculo:${fonte}`, desc, legenda: `${desc}. Foto: ${quem}`, fonte: agencia };
        console.log(`Foto do veículo: "${m.titulo.slice(0, 55)}" -> foto da ${agencia} (${quem})`);
      } else out.referencias.push(arq);
    } catch {}
  }
  return out;
}

// usados também pelo Minuto The Summit (minuto/fotos.mjs)
export { dimensoes, meta, creditoDe, livreDe, original, nomeArquivo, PROIBIDO, NAO_FOTO, UA };
