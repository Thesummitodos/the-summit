// Cotações no navegador: busca /api/cotacoes, guarda o último valor válido e mostra a data e a fonte.
export type Item = { id: string; ok: boolean; nome?: string; valor?: number; data?: string; casas?: number; pre?: string; suf?: string; tipo?: string; freq?: string; mudou?: boolean; topo?: boolean; variacao?: number | null; unidade?: string; desde?: string | null; serie?: number[] };
export type Focus = { indicador: string; ano: number; mediana: number; anterior: number | null; data: string; respondentes: number; suf: string; casas: number };
export type Resp = { itens: Item[]; focus?: Focus[]; fonte?: string; atualizado?: string; atrasado?: boolean };

const CHAVE = 'ts_cotacoes2';
export const nf = (n: number, c: number) => n.toLocaleString('pt-BR', { minimumFractionDigits: c, maximumFractionDigits: c });
export const dataBR = (iso?: string | null) => { if (!iso) return ''; const [a, m, d] = iso.split('-'); return `${d}/${m}/${a}`; };
const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** data do dado: dia para séries diárias, "out/2026" para mensais */
export const quando = (x: Item) => { if (!x.data) return ''; if (x.freq !== 'm') return dataBR(x.data); const [a, m] = x.data.split('-'); return `${MESES[+m - 1]}/${a}`; };
export const fmtValor = (x: Item) => `${x.pre || ''}${nf(x.valor!, x.casas ?? 2)}${x.suf ? (x.suf.startsWith('%') ? '' : ' ') + x.suf : ''}`;
export const dir = (x: Item) => (x.variacao == null || Math.abs(x.variacao) < 1e-9 ? '' : x.variacao > 0 ? 'up' : 'dn');
export function fmtVar(x: Item) {
  if (x.variacao == null) return 'sem variação recente';
  if (Math.abs(x.variacao) < 1e-9) return x.freq === 'm' ? 'igual ao mês anterior' : 'estável';
  const s = (x.variacao > 0 ? '▲ ' : '▼ ') + nf(Math.abs(x.variacao), 2) + (x.unidade === '%' ? '%' : ' p.p.');
  if (x.mudou && x.desde) return `${s} desde ${dataBR(x.desde)}`;
  return x.freq === 'm' ? `${s} sobre o mês anterior` : s;
}

export function spark(vals: number[] | undefined, d: string, W = 300, H = 74, area = true) {
  if (!vals || vals.length < 2) return '';
  const mn = Math.min(...vals), mx = Math.max(...vals);
  const pts = vals.map((v, i) => [(i / (vals.length - 1)) * W, H - 4 - ((v - mn) / (mx - mn || 1)) * (H - 8)]);
  const p = 'M' + pts.map((q) => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join(' L');
  const cor = d === 'up' ? 'var(--verde)' : d === 'dn' ? 'var(--verm)' : 'var(--cinza)';
  const fill = d === 'up' ? 'rgba(47,107,58,.1)' : d === 'dn' ? 'rgba(179,50,31,.1)' : 'rgba(94,87,79,.08)';
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true">${area ? `<path d="${p} L${W} ${H} L0 ${H}Z" fill="${fill}"/>` : ''}<path d="${p}" fill="none" stroke="${cor}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/></svg>`;
}

let promessa: Promise<Resp | null> | null = null;
export function carregar(): Promise<Resp | null> {
  if (promessa) return promessa;
  promessa = fetch('/api/cotacoes').then((r) => (r.ok ? r.json() : Promise.reject(r.status))).then((d: Resp) => {
    if (d && d.itens && d.itens.some((i) => i.ok)) { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch {} return d; }
    throw new Error('vazio');
  }).catch(() => {
    try { const s = localStorage.getItem(CHAVE); if (s) { const d = JSON.parse(s) as Resp; d.atrasado = true; return d; } } catch {}
    return null;
  });
  return promessa;
}
