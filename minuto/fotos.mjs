// FOTOS DO MINUTO THE SUMMIT: para cada notícia, abre as páginas dos veículos que deram o assunto, pega a foto
// principal (og:image) na maior resolução que o site entrega e escolhe a melhor: a maior, desde que tenha pelo menos
// 800 px de largura e formato de foto (nem tira fina nem logo). Entre fotos boas parecidas, prefere a de agência
// oficial (Agência Brasil, gov.br, Senado...), que pode ser usada com crédito.
// Cada foto volta marcada: livre (agência oficial, crédito liberado) ou "com dono" (jornal, agência comercial,
// rede social): essa tem direito autoral e só deve ir para o post com licença ou autorização (Lei 9.610/98).
// Sem IA. Se qualquer coisa falhar, a notícia segue sem foto.
import { dimensoes, meta, creditoDe, livreDe, original, nomeArquivo, PROIBIDO, NAO_FOTO, UA } from '../radar/insta/foto-veiculos.mjs';

async function baixarBuf(url, max) {
  const r = await fetch(url, { headers: UA, redirect: 'follow', signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`HTTP ${r.status}`);
  const b = Buffer.from(await r.arrayBuffer());
  return { b: b.length > max ? b.subarray(0, max) : b, final: r.url };
}

// link do Google Notícias: tenta achar o endereço do veículo escondido no código do link (formato antigo)
function linkDireto(link) {
  if (!link.includes('news.google.com')) return link;
  const id = link.match(/articles\/([^?]+)/)?.[1];
  if (!id) return '';
  try {
    const txt = Buffer.from(id.replace(/-/g, '+').replace(/_/g, '/'), 'base64').toString('latin1');
    return txt.match(/https?:\/\/[^\s"'\x00-\x1f\x7f-\xff]+/)?.[0] || '';
  } catch {
    return '';
  }
}

// alguns servidores de imagem mandam versão pequena por parâmetro (?w=600, /600x400/): pede a grande
const maior = (url) =>
  original(url)
    .replace(/([?&](?:w|width|resize|fit)=)\d+(?:[,x]\d+)?/i, '$11920')
    .replace(/-\d{2,4}x\d{2,4}(\.(?:jpe?g|png|webp))/i, '$1');

const cachePagina = {};
export async function melhorFoto(g) {
  const links = [];
  const vistos = new Set();
  for (const i of g.itens) {
    const l = linkDireto(i.link);
    if (!l || vistos.has(l)) continue;
    vistos.add(l);
    links.push({ veiculo: i.veiculo, link: l });
  }
  const fotos = [];
  for (const { veiculo, link } of links.slice(0, 6)) {
    try {
      const pg = cachePagina[link] || (cachePagina[link] = (await baixarBuf(link, 800000)).b.toString('utf8'));
      let img = meta(pg, 'og:image:secure_url', 'og:image', 'twitter:image', 'twitter:image:src');
      if (!img || NAO_FOTO.test(nomeArquivo(img))) continue;
      img = new URL(img, link).href;
      let b = null;
      let usada = img;
      for (const u of [...new Set([maior(img), img])]) {
        try {
          b = (await baixarBuf(u, 12e6)).b;
          const d = dimensoes(b);
          if (b.length >= 20000 && d) {
            usada = u;
            break;
          }
        } catch {}
        b = null;
      }
      if (!b) continue;
      const dim = dimensoes(b);
      if (!dim || dim.w < 800 || dim.h / dim.w > 1.8 || dim.h / dim.w < 0.35) continue;
      const agencia = livreDe(link);
      const alt = meta(pg, 'og:image:alt', 'twitter:image:alt');
      const credito = creditoDe(pg, img, agencia);
      // livre: página de agência oficial, ou foto de agência oficial republicada por outro site (crédito diz)
      const creditoOficial = /ag[êe]ncia brasil|ag[êe]ncia senado|ag[êe]ncia c[âa]mara|c[âa]mara dos deputados|gov\.br|wikimedia|commons/i.test(credito);
      const livre = (!!agencia || creditoOficial) && !PROIBIDO.test(credito.replace(/\/arquivo/i, '')) && !PROIBIDO.test(alt);
      const ext = b[0] === 0x89 ? 'png' : b.slice(8, 12).toString() === 'WEBP' ? 'webp' : 'jpg';
      fotos.push({ b, ext, w: dim.w, h: dim.h, url: usada, veiculo, link, credito, alt, livre });
    } catch {}
  }
  if (!fotos.length) return null;
  // nota: tamanho (até 2000 px conta), boa para tela em pé/quadrada, e um bônus para foto livre
  const nota = (f) => Math.min(f.w, 2000) + (f.livre ? 400 : 0) + (f.h / f.w >= 0.6 ? 100 : 0);
  return fotos.sort((a, b) => nota(b) - nota(a))[0];
}
