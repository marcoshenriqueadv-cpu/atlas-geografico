// Formatação de números e unidades (pt-BR)
import { store } from './store.js';

const nf = (d) => new Intl.NumberFormat('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: 0 });
const cache = {};
export function num(v, d = 1) {
  if (v == null || !Number.isFinite(v)) return '—';
  return (cache[d] ??= nf(d)).format(v);
}

const BIG = [[1e12, 'tri'], [1e9, 'bi'], [1e6, 'mi'], [1e3, 'mil']];
export function compact(v, d = 2) {
  if (v == null || !Number.isFinite(v)) return '—';
  const a = Math.abs(v);
  for (const [k, s] of BIG) if (a >= k && (k > 1e3 || a >= 1e4)) return `${num(v / k, a / k >= 100 ? 0 : d)} ${s}`;
  return num(v, a < 10 ? 2 : a < 100 ? 1 : 0);
}

/** Formata um valor de indicador com unidade. opts.compact força notação compacta. */
export function fmt(v, ind, opts = {}) {
  if (v == null || !Number.isFinite(v)) return 'Indisponível';
  const i = typeof ind === 'string' ? store.ind[ind] : ind;
  if (!i) return num(v);
  const u = i.unit || '';
  const big = Math.abs(v) >= 1e6 && !u.startsWith('%') && i.id !== 'independence_year';
  let s;
  if (i.id === 'independence_year') s = String(v);
  else if (big || opts.compact) s = compact(v);
  else s = num(v, i.dec ?? 1);
  if (opts.noUnit) return s;
  if (u.startsWith('US$')) {
    const rest = u.slice(3).replace(/^\s*correntes/, '').trim();
    return `US$ ${s}` + (rest ? ` <span class="tiny">${rest}</span>` : '');
  }
  if (u === '%' || u.startsWith('% ')) return `${s}%` + (u.length > 2 ? ` <span class="tiny">${u.slice(2)}</span>` : '');
  if (u === 'ano' || u === 'habitantes' || u === 'pessoas') return s;
  return `${s} <span class="tiny">${u}</span>`;
}
/** Versão texto puro (sem HTML) */
export function fmtText(v, ind, opts) { return fmt(v, ind, opts).replace(/<[^>]+>/g, ''); }

export function pct(v, d = 1) { return v == null || !Number.isFinite(v) ? '—' : `${v > 0 ? '+' : ''}${num(v, d)}%`; }

export function srcLabel(srcId) { const s = store.srcById[srcId]; return s ? s.org.split(' (')[0].split(' — ')[0] : srcId; }

/** HTML com ano + fonte de um valor */
export function metaLine(val, ind) {
  if (!val) return '<span class="na">Indisponível nesta base</span>';
  const s = store.srcById[val.src];
  const y = val.year ? `${val.year}` : 's/ ano';
  return `<span>${y}</span> · <a href="#/fontes#${val.src}" title="${s ? esc(s.name) : ''}">${esc(srcLabel(val.src))}</a>`;
}

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
