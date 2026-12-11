// Gerador de perguntas do Jogo ATLAS. Todas as respostas vêm dos dados reais da plataforma.
import { store } from '../core/store.js';
import { esc, fmt } from '../core/format.js';
import { flag } from '../core/ui.js';

/** Gerador pseudoaleatório com semente (mulberry32) — usado no desafio diário. */
export function seeded(str) {
  let a = 0;
  for (const c of String(str)) a = (Math.imul(a ^ c.charCodeAt(0), 2654435761) + 1) >>> 0;
  return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const SOVEREIGN = ['un', 'observer', 'partial'];
export const BIG_INDS = ['population', 'area', 'gdp', 'gdp_pc', 'life_exp', 'hdi', 'density', 'co2_pc', 'elev_max', 'median_age', 'urban_pct', 'internet', 'coastline', 'fertility'];
export const TYPE_LABEL = { flag: 'Bandeira', capital: 'Capital', silhouette: 'Silhueta', continent: 'Continente', neighbor: 'Fronteira', bigger: 'Dados', locate: 'Mapa' };

let _neighbors = null;
export async function loadGameData() {
  if (_neighbors) return;
  const bor = await store.list('borders');
  _neighbors = {};
  for (const b of bor) if (b.b && store.ent[b.a] && store.ent[b.b]) {
    (_neighbors[b.a] ??= new Set()).add(b.b);
    (_neighbors[b.b] ??= new Set()).add(b.a);
  }
}
export const neighbors = (id) => _neighbors?.[id] || new Set();

const silCache = new Map();
/** Silhueta de um país (projeção azimutal centrada nele), ou null se a forma não serve (partes muito espalhadas). */
export function silhouette(id, w = 280, h = 200) {
  if (silCache.has(id)) return silCache.get(id);
  const f = store.featById[id];
  let out = null;
  if (f) {
    const [[x0, y0], [x1, y1]] = d3.geoBounds(f);
    const span = (x1 >= x0 ? x1 - x0 : 360 + x1 - x0);
    if (span < 70 && y1 - y0 < 50) {
      const c = d3.geoCentroid(f);
      const proj = d3.geoAzimuthalEqualArea().rotate([-c[0], -c[1]]).fitExtent([[10, 10], [w - 10, h - 10]], f);
      out = `<svg class="g-sil" viewBox="0 0 ${w} ${h}" role="img" aria-label="Silhueta do país"><path d="${d3.geoPath(proj)(f)}"/></svg>`;
    }
  }
  silCache.set(id, out);
  return out;
}

export class QuestionGen {
  /** pool: entidades elegíveis; rand: função aleatória; world: pool para distratores */
  constructor(pool, rand = Math.random, world = null) {
    this.pool = pool;
    this.world = world || store.entities.filter((e) => SOVEREIGN.includes(e.status));
    this.rand = rand;
    this.used = new Set();
  }
  pick(arr) { return arr[Math.floor(this.rand() * arr.length)]; }
  shuffle(arr) { return arr.map((x) => [this.rand(), x]).sort((a, b) => a[0] - b[0]).map((p) => p[1]); }
  /** escolhe uma entidade ainda não usada que satisfaça f */
  target(f = () => true) {
    let c = this.pool.filter((e) => f(e) && !this.used.has(e.id));
    if (!c.length) c = this.pool.filter(f);
    if (!c.length) return null;
    const e = this.pick(c);
    this.used.add(e.id);
    return e;
  }
  /** n distratores: prefere o mesmo continente (mais difícil), completa com o mundo */
  distract(e, n, f = () => true, sameCont = true) {
    const ok = (x) => x.id !== e.id && f(x);
    let a = this.shuffle(this.world.filter((x) => ok(x) && (!sameCont || x.continent === e.continent)));
    if (a.length < n) a = a.concat(this.shuffle(this.world.filter((x) => ok(x) && !a.includes(x))));
    return a.slice(0, n);
  }
  choice(correct, wrongs, label) {
    return this.shuffle([{ ...correct, correct: true }, ...wrongs.map((w) => ({ ...w, correct: false }))]).map((o) => ({ ...o, label: label(o) }));
  }

  make(type) {
    for (let i = 0; i < 25; i++) { const q = this[type]?.(); if (q) return { type, ...q }; }
    return { type: 'flag', ...this.flag() };
  }

  flag() {
    const e = this.target((x) => x.flag);
    if (!e) return null;
    const opts = this.choice({ id: e.id }, this.distract(e, 3, (x) => x.flag).map((x) => ({ id: x.id })), (o) => esc(store.name(o.id)));
    return { kind: 'choice', target: e.id, prompt: 'De qual país é esta bandeira?', visual: `<img class="g-flag" src="vendor/flags/${e.flag}.svg" alt="Bandeira a identificar">`, options: opts, explain: `É a bandeira de <b>${esc(e.name)}</b>.` };
  }
  capital() {
    const e = this.target((x) => x.capital?.length);
    if (!e) return null;
    const seen = new Set([e.capital[0]]);
    const w = this.distract(e, 8, (x) => x.capital?.length).filter((x) => !seen.has(x.capital[0]) && seen.add(x.capital[0])).slice(0, 3);
    const opts = this.choice({ id: e.id, cap: e.capital[0] }, w.map((x) => ({ id: x.id, cap: x.capital[0] })), (o) => esc(o.cap));
    return { kind: 'choice', target: e.id, prompt: `Qual é a capital de <b>${flag(e)} ${esc(e.name)}</b>?`, options: opts, explain: `A capital de ${esc(e.name)} é <b>${esc(e.capital.join(' / '))}</b>.${e.capital.length > 1 ? ' (mais de uma sede de governo)' : ''}` };
  }
  silhouette() {
    const e = this.target((x) => silhouette(x.id));
    if (!e) return null;
    const opts = this.choice({ id: e.id }, this.distract(e, 3).map((x) => ({ id: x.id })), (o) => esc(store.name(o.id)));
    return { kind: 'choice', target: e.id, prompt: 'De qual país é esta silhueta?', visual: silhouette(e.id), options: opts, explain: `É ${flag(e)} <b>${esc(e.name)}</b>.` };
  }
  continent() {
    const e = this.target((x) => x.continent);
    if (!e) return null;
    const conts = store.continents().filter((c) => c !== e.continent && c !== 'Antártida');
    const opts = this.shuffle([{ id: e.continent, correct: true }, ...this.shuffle(conts).slice(0, 3).map((c) => ({ id: c, correct: false }))]).map((o) => ({ ...o, label: esc(o.id) }));
    return { kind: 'choice', target: e.id, prompt: `Em que continente fica <b>${flag(e)} ${esc(e.name)}</b>?`, options: opts, explain: `${esc(e.name)} fica em <b>${esc(e.continent)}</b>${e.subregion && e.subregion !== e.continent ? ` (${esc(e.subregion)})` : ''}.` };
  }
  neighbor() {
    const e = this.target((x) => neighbors(x.id).size > 0);
    if (!e) return null;
    const nb = [...neighbors(e.id)].filter((id) => store.ent[id]);
    if (!nb.length) return null;
    const right = this.pick(nb);
    const w = this.distract(e, 3, (x) => !neighbors(e.id).has(x.id));
    const opts = this.choice({ id: right }, w.map((x) => ({ id: x.id })), (o) => `${flag(store.ent[o.id])} ${esc(store.name(o.id))}`);
    return { kind: 'choice', target: e.id, prompt: `Qual destes faz fronteira terrestre com <b>${flag(e)} ${esc(e.name)}</b>?`, options: opts, explain: `Vizinhos de ${esc(e.name)}: ${nb.map((id) => esc(store.name(id))).join(', ')}.` };
  }
  bigger() {
    const ind = this.pick(BIG_INDS.filter((i) => store.ind[i]));
    const I = store.ind[ind];
    const cand = this.shuffle(this.pool.filter((x) => store.num(ind, x.id) != null));
    const picked = [];
    for (const c of cand) { if (picked.every((p) => store.num(ind, p.id) !== store.num(ind, c.id))) picked.push(c); if (picked.length === 4) break; }
    if (picked.length < 4) return null;
    const best = picked.reduce((a, b) => (store.num(ind, b.id) > store.num(ind, a.id) ? b : a));
    const opts = picked.map((x) => ({ id: x.id, correct: x === best, label: `${flag(x)} ${esc(x.name)}` }));
    const lines = picked.slice().sort((a, b) => store.num(ind, b.id) - store.num(ind, a.id)).map((x) => { const v = store.value(ind, x.id); return `${esc(x.name)}: <b>${fmt(v.v, I)}</b> <span class="tiny">(${v.year ?? 's/ano'})</span>`; });
    return { kind: 'choice', target: best.id, prompt: `Qual destes tem <b>maior ${esc(I.name.toLowerCase())}</b>?`, options: opts, explain: lines.join('<br>') + `<div class="tiny">Fonte: ${esc(store.srcById[I.source]?.org || I.source)}</div>` };
  }
  locate() {
    const e = this.target((x) => store.featById[x.id] && (store.num('area', x.id) || 0) > 9000);
    if (!e) return null;
    return { kind: 'map', target: e.id, prompt: `Clique no mapa: onde fica <b>${flag(e)} ${esc(e.name)}</b>?`, explain: `Este é ${esc(e.name)} (${esc(e.subregion || e.continent || '')}).` };
  }
}
