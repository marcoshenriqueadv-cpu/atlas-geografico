// Utilitários para ler e interpretar o World Factbook em JSON (factbook.json).
import { createRequire } from 'node:module';
const he = createRequire(import.meta.url)('he');

export function clean(t) {
  if (t == null) return null;
  let s = String(t)
    .replace(/<br\s*\/?>/gi, '\n')
    .replace(/<\/p>\s*<p>/gi, '\n')
    .replace(/<[^>]+>/g, '');
  s = he.decode(s).replace(/ /g, ' ').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  return s || null;
}

const norm = (k) => k.trim().toLowerCase();

// Navega no JSON do Factbook comparando chaves sem diferenciar maiúsculas/espaços.
export function node(d, path) {
  let cur = d;
  for (const p of path) {
    if (!cur || typeof cur !== 'object') return null;
    const key = Object.keys(cur).find((k) => norm(k) === norm(p));
    if (key == null) return null;
    cur = cur[key];
  }
  return cur;
}

export function text(d, path) {
  const n = node(d, path);
  if (n == null) return null;
  if (typeof n === 'string') return clean(n);
  if (n.text != null) return clean(n.text);
  return null;
}

const MULT = { trillion: 1e12, billion: 1e9, million: 1e6, thousand: 1e3 };

export function parseNum(t) {
  if (!t) return null;
  let s = t.replace(/\n/g, ' ');
  // formato "(2017 est.) 77.9": remove o parêntese inicial com o ano
  s = s.replace(/^\s*\([^)]*\)\s*/, '');
  if (/^\s*(NA|less than)\b/i.test(s)) return null;
  const m = s.match(/(-)?\s?\$?\s?(-)?(\d{1,3}(?:,\d{3})+|\d+)(\.\d+)?\s*(trillion|billion|million|thousand)?\b/i);
  if (!m) return null;
  let v = parseFloat(m[3].replace(/,/g, '') + (m[4] || ''));
  if (!Number.isFinite(v)) return null;
  if (m[1] || m[2]) v = -v;
  if (m[5]) v *= MULT[m[5].toLowerCase()];
  return v;
}

export function parseYear(t) {
  if (!t) return null;
  const re = /\b(1[89]\d\d|20\d\d)(?:\s*[-–]\s*(\d{2,4}))?\s*(?:est\.?)?\s*\)/g;
  let m, last = null;
  while ((m = re.exec(t))) last = m;
  if (!last) {
    const r2 = t.match(/\((?:[^()]*\D)?(1[89]\d\d|20\d\d)[^()]*\)/);
    return r2 ? +r2[1] : null;
  }
  if (last[2]) {
    const e = last[2];
    if (e.length === 4) return +e;
    if (e.length === 2) return +(last[1].slice(0, 2) + e);
  }
  return +last[1];
}

// Campos com chaves anuais ("Exports 2024", "Exports 2023"...).
export function series(d, path) {
  const n = node(d, path);
  if (!n || typeof n !== 'object') return [];
  const out = [];
  for (const [k, v] of Object.entries(n)) {
    const m = k.match(/(\d{4})\s*$/);
    if (!m || !v || typeof v !== 'object' || v.text == null) continue;
    const t = clean(v.text);
    const val = parseNum(t);
    if (val == null) continue;
    out.push([+m[1], val]);
  }
  return out.sort((a, b) => a[0] - b[0]);
}

// Divide "A 45%, B 30% (2020 est.)" em [{name, pct}] quando houver percentuais.
export function parsePctList(t) {
  if (!t) return null;
  const s = t.split('\n')[0].replace(/\(\d{4}[^)]*\)\s*$/, '');
  const parts = splitTop(s, /[,;]/);
  const out = [];
  for (const p of parts) {
    const m = p.match(/^\s*(.+?)\s+(<?\d+(?:\.\d+)?)%/);
    if (m) out.push({ name: m[1].replace(/\s*\(.*?\)\s*$/, '').trim(), pct: parseFloat(m[2].replace('<', '')) });
  }
  return out.length >= 2 ? out : null;
}

// split respeitando parênteses/colchetes
export function splitTop(s, sepRe) {
  const out = [];
  let depth = 0, cur = '';
  for (const ch of s) {
    if (ch === '(' || ch === '[') depth++;
    if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    if (depth === 0 && sepRe.test(ch)) { out.push(cur); cur = ''; } else cur += ch;
  }
  if (cur.trim()) out.push(cur);
  return out.map((x) => x.trim()).filter(Boolean);
}

// Achata uma ficha inteira: [[seção, [[rótulo, texto], ...]], ...]
const SKIP_SECTIONS = new Set([]);
const SKIP_FIELDS = [/^Diplomatic representation/i, /major-language sample/i, /^Flag$/i];
export function flatten(d) {
  const out = [];
  for (const [sec, body] of Object.entries(d)) {
    if (SKIP_SECTIONS.has(sec) || !body || typeof body !== 'object') continue;
    const rows = [];
    const walk = (o, label) => {
      if (!o || typeof o !== 'object') return;
      if (o.text != null) {
        const t = clean(o.text);
        if (t) rows.push([label, t]);
      }
      for (const [k, v] of Object.entries(o)) {
        if (k === 'text' || k === 'note' && typeof v === 'string') continue;
        if (SKIP_FIELDS.some((re) => re.test(k)) && !label) continue;
        if (v && typeof v === 'object') walk(v, label ? `${label} › ${k.trim()}` : k.trim());
      }
    };
    walk(body, '');
    if (rows.length) out.push([sec, rows]);
  }
  return out;
}
