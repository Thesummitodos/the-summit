// FOTOS EXTRAS (versão de TESTE): fotos do assunto para preencher o espaço em branco no fim das matérias.
//
// Busca no Wikimedia Commons (só licenças livres: CC0, domínio público, CC BY, CC BY-SA) usando o campo
// `busca_foto` da matéria (um ou mais termos separados por "|"). Baixa até 6 candidatas por matéria
// e guarda tudo em fotos-extras/ (cache.json + arquivos), para não baixar de novo a cada montagem.
// Na versão final, a ideia é somar bancos oficiais (Agência Brasil, Senado, STF etc.).

import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { createHash } from 'node:crypto';

const API = 'https://commons.wikimedia.org/w/api.php';
const UA = { 'User-Agent': 'TheSummitMontador/0.1 (teste local)' };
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

async function buscar(termo) {
  const q = new URLSearchParams({
    action: 'query', format: 'json', generator: 'search', gsrsearch: `${termo} filetype:bitmap`, gsrnamespace: '6', gsrlimit: '12',
    prop: 'imageinfo', iiprop: 'url|size|mime|extmetadata', iiurlwidth: '1280', iiextmetadatafilter: 'Artist|LicenseShortName|ObjectName',
  });
  const r = await pedir(`${API}?${q}`);
  if (!r.ok) throw new Error(`Commons respondeu ${r.status}`);
  const j = await r.json();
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
      };
    })
    .filter((f) => f.url && /jpe?g|png/.test(f.mime) && /\.(jpe?g|png)$/i.test(f.url))
    .filter((f) => LICENCA_OK.test(f.licenca) && !/\b(nc|nd)\b/i.test(f.licenca))
    .filter((f) => f.w >= 800 && f.h / f.w > 0.45 && f.h / f.w < 1.6); // nem tira panorâmica nem muito comprida
}

// devolve { índice da matéria: [{ arq, w, h, legenda }] }
export async function buscarFotosExtras(materias, pasta) {
  mkdirSync(pasta, { recursive: true });
  const arqCache = join(pasta, 'cache.json');
  const cache = existsSync(arqCache) ? JSON.parse(readFileSync(arqCache, 'utf8')) : {};
  const out = {};
  for (const [i, m] of materias.entries()) {
    const termos = (m.busca_foto || '').split('|').map((t) => t.trim()).filter(Boolean);
    if (!termos.length) continue;
    const lista = [];
    for (const termo of termos) {
      if (!cache[termo]) {
        try {
          cache[termo] = await buscar(termo);
          writeFileSync(arqCache, JSON.stringify(cache, null, 1)); // salva a cada busca
        } catch (e) {
          console.log(`Aviso: não consegui buscar foto para "${termo}" (${e.message}).`);
          continue;
        }
      }
    }
    // alterna entre os termos (1ª de cada, depois 2ª de cada...): candidatas de assuntos diferentes
    const porTermo = termos.map((t) => (cache[t] || []).map((f) => ({ ...f, termo: t })));
    for (let k = 0; k < Math.max(0, ...porTermo.map((l) => l.length)); k++)
      for (const l of porTermo) if (l[k] && !lista.some((x) => x.url === l[k].url)) lista.push(l[k]);
    out[i] = [];
    for (const f of lista) {
      if (out[i].length >= POR_MATERIA) break;
      const arq = join(pasta, createHash('md5').update(f.url).digest('hex').slice(0, 12) + (/\.png$/i.test(f.url) ? '.png' : '.jpg'));
      if (!existsSync(arq)) {
        try {
          const r = await pedir(f.url, 1); // foto recusada: pula para a próxima candidata, sem esperar
          if (!r.ok) continue;
          const dados = Buffer.from(await r.arrayBuffer());
          if (dados.length < 5000) continue; // resposta de erro, não é foto
          writeFileSync(arq, dados);
        } catch {
          continue;
        }
      }
      // nome do arquivo vira legenda: tira "_", "(cropped)", números soltos no fim e datas
      const desc = f.desc.replace(/_/g, ' ').replace(/\((cropped|crop|\d+)\)/gi, '').replace(/([\s-]+\d{1,4})+\s*$/, '').replace(/\s+/g, ' ').trim().slice(0, 90);
      out[i].push({ arq, url: f.url, w: f.w, h: f.h, termo: f.termo, desc, legenda: `${desc}${/[.!?]$/.test(desc) ? '' : '.'} Imagem: ${f.autor || 'autor desconhecido'} / Wikimedia Commons (${f.licenca})` });
    }
  }
  writeFileSync(arqCache, JSON.stringify(cache, null, 1));
  return out;
}
