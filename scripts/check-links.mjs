// Audita os links internos do site gerado (dist/): nenhum href="#" solto e nenhum link interno quebrado.
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, relative } from 'node:path';

const DIST = new URL('../dist/', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const arquivos = [];
(function anda(d) { for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? anda(p) : p.endsWith('.html') && arquivos.push(p); } })(DIST);

function existe(path) {
  const p = decodeURIComponent(path.split('?')[0].split('#')[0]).replace(/\/$/, '');
  if (p === '') return existsSync(join(DIST, 'index.html'));
  if (p.startsWith('/api/')) return true; // Pages Functions
  return [p, p + '.html', join(p, 'index.html')].some((c) => existsSync(join(DIST, c)));
}

let erros = 0, total = 0;
for (const f of arquivos) {
  const html = readFileSync(f, 'utf8');
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const m of html.matchAll(/\s(?:href|src)="([^"]*)"/g)) {
    const u = m[1]; total++;
    if (u === '#' || u === '') { console.log(`✗ ${relative(DIST, f)}: link vazio "${u}"`); erros++; continue; }
    if (/^(https?:|mailto:|tel:|data:|blob:)/.test(u) || u.startsWith('//')) continue;
    if (u.startsWith('#')) { if (!ids.has(u.slice(1))) { console.log(`✗ ${relative(DIST, f)}: âncora inexistente ${u}`); erros++; } continue; }
    if (u.startsWith('/') && !existe(u)) { console.log(`✗ ${relative(DIST, f)}: link quebrado ${u}`); erros++; }
  }
}
console.log(`\n${arquivos.length} páginas, ${total} links verificados, ${erros} problema(s).`);
process.exit(erros ? 1 : 0);
