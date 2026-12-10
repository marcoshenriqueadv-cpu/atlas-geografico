// Componentes de interface reutilizáveis
import { store, norm } from './store.js';
import { esc, fmt, metaLine } from './format.js';

export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.childElementCount === 1 ? t.content.firstElementChild : t.content;
}
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

// ---------- tooltip ----------
const tip = () => document.getElementById('tooltip');
export function showTip(html, ev) {
  const t = tip();
  t.innerHTML = html;
  t.hidden = false;
  moveTip(ev);
}
export function moveTip(ev) {
  const t = tip();
  if (t.hidden || !ev) return;
  const pad = 14, w = t.offsetWidth, hh = t.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > innerWidth - 6) x = ev.clientX - w - pad;
  if (y + hh > innerHeight - 6) y = ev.clientY - hh - pad;
  t.style.left = x + 'px';
  t.style.top = y + 'px';
}
export function hideTip() { tip().hidden = true; }

export function toast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.hidden = false;
  clearTimeout(toast._t);
  toast._t = setTimeout(() => (t.hidden = true), 2600);
}

// ---------- entidades ----------
export function flag(e, cls = '') {
  if (!e?.flag) return `<span class="flag ${cls}" aria-hidden="true"></span>`;
  return `<img class="flag ${cls}" src="vendor/flags/${e.flag}.svg" alt="Bandeira de ${esc(e.name)}" loading="lazy">`;
}
export function entLink(iso, withFlag = true) {
  const e = store.ent[iso];
  if (!e) return esc(iso);
  return `<a href="#/pais/${iso}" class="ent-link">${withFlag ? flag(e) + ' ' : ''}${esc(e.name)}</a>`;
}
export function statusBadge(e) {
  const lbl = store.meta.statusLabels[e.status] || e.status;
  const cls = e.status === 'un' ? 'un' : ['partial', 'disputed', 'indeterminate', 'lease'].includes(e.status) ? 'partial' : e.status === 'dependency' ? 'dependency' : '';
  return `<span class="badge ${cls}">${esc(lbl)}</span>`;
}

export function kpi(label, value, meta = '') {
  return `<div class="kpi"><div class="lbl">${label}</div><div class="val">${value}</div><div class="meta">${meta}</div></div>`;
}

/** Linha de indicador com valor, ano, fonte e posição no ranking */
export function indRow(indId, iso, opts = {}) {
  const i = store.ind[indId];
  if (!i) return '';
  const val = store.value(indId, iso);
  const r = val ? rankOf(indId, iso) : null;
  const pctPos = r ? (1 - (r.rank - 1) / Math.max(1, r.total - 1)) * 100 : 0;
  return `<div class="ind-row">
    <div class="name"><a href="#/rankings?ind=${indId}" title="${esc(i.desc || i.name)}">${esc(opts.label || i.name)}</a></div>
    <div class="value">${val ? fmt(val.v, i) : '<span class="na">Indisponível</span>'}</div>
    ${val && !opts.noBar ? `<div class="rankbar" title="Posição ${r.rank} de ${r.total}"><i style="width:${pctPos}%"></i></div>` : ''}
    <div class="meta">${metaLine(val, i)}${r ? `<span>#${r.rank} de ${r.total}</span>` : ''}</div>
  </div>`;
}

const rankCache = {};
export function rankOf(indId, iso) {
  let rk = rankCache[indId];
  if (!rk) {
    const vals = store.values[indId] || {};
    const arr = Object.entries(vals).filter(([k]) => store.ent[k] && !['indeterminate', 'lease'].includes(store.ent[k].status)).sort((a, b) => b[1][0] - a[1][0]);
    rk = rankCache[indId] = { pos: Object.fromEntries(arr.map(([k], idx) => [k, idx + 1])), total: arr.length };
  }
  return rk.pos[iso] ? { rank: rk.pos[iso], total: rk.total } : null;
}

// ---------- seletor de indicador (com busca, agrupado por categoria) ----------
export function indicatorPicker(container, { value, onChange, filter, label = 'Indicador' } = {}) {
  const el = h(`<label class="field picker" style="min-width:280px"><span>${label}</span><input type="text" autocomplete="off" placeholder="Buscar indicador…"><div class="picker-list" hidden></div></label>`);
  const input = $('input', el), list = $('.picker-list', el);
  let cur = value;
  const setLabel = () => { input.value = cur ? store.ind[cur]?.name || cur : ''; };
  setLabel();
  const opts = () => store.indicators.filter((i) => !filter || filter(i));
  const render = (q = '') => {
    const nq = norm(q);
    let html = '';
    for (const c of store.meta.categories) {
      const items = opts().filter((i) => i.category === c.id && (!nq || norm(i.name).includes(nq) || norm(i.unit).includes(nq) || i.id.includes(nq)));
      if (!items.length) continue;
      html += `<div class="grp">${c.icon} ${esc(c.name)}</div>` + items.map((i) => `<div class="opt${i.id === cur ? ' active' : ''}" data-id="${i.id}">${esc(i.name)}<small>${esc(i.unit)}</small></div>`).join('');
    }
    list.innerHTML = html || '<div class="opt">Nenhum indicador</div>';
  };
  input.addEventListener('focus', () => { input.select(); render(); list.hidden = false; });
  input.addEventListener('input', () => { render(input.value); list.hidden = false; });
  input.addEventListener('blur', () => setTimeout(() => { list.hidden = true; setLabel(); }, 180));
  list.addEventListener('mousedown', (ev) => {
    const o = ev.target.closest('.opt[data-id]');
    if (!o) return;
    cur = o.dataset.id;
    setLabel();
    list.hidden = true;
    onChange?.(cur);
  });
  input.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') { const first = $('.opt[data-id]', list); if (first) { cur = first.dataset.id; setLabel(); list.hidden = true; input.blur(); onChange?.(cur); } }
  });
  container.append(el);
  return { set(v) { cur = v; setLabel(); }, get: () => cur };
}

// ---------- seletor de territórios (multi) ----------
export function entityPicker(container, { values = [], onChange, max = 12, label = 'Territórios', placeholder = 'Adicionar país ou território…' } = {}) {
  const el = h(`<div class="field picker" style="flex:1;min-width:280px"><span>${label}</span>
    <div class="row chips"></div><input type="text" placeholder="${placeholder}" autocomplete="off"><div class="picker-list" hidden></div></div>`);
  const input = $('input', el), list = $('.picker-list', el), chips = $('.chips', el);
  let cur = [...values];
  const renderChips = () => {
    chips.innerHTML = cur.map((id) => `<span class="chip">${flag(store.ent[id])} ${esc(store.name(id))} <button data-rm="${id}" title="Remover">✕</button></span>`).join('');
  };
  const render = (q) => {
    const nq = norm(q);
    const items = store.entities.filter((e) => !cur.includes(e.id) && (!nq || norm(e.name).includes(nq) || norm(e.nameEn).includes(nq) || e.id.toLowerCase() === nq)).slice(0, 40);
    list.innerHTML = items.map((e) => `<div class="opt" data-id="${e.id}">${flag(e)} ${esc(e.name)}<small>${e.continent || ''}</small></div>`).join('') || '<div class="opt">Nada encontrado</div>';
  };
  chips.addEventListener('click', (ev) => { const b = ev.target.closest('[data-rm]'); if (b) { cur = cur.filter((x) => x !== b.dataset.rm); renderChips(); onChange?.(cur); } });
  input.addEventListener('focus', () => { render(input.value); list.hidden = false; });
  input.addEventListener('input', () => { render(input.value); list.hidden = false; });
  input.addEventListener('blur', () => setTimeout(() => (list.hidden = true), 180));
  const add = (id) => { if (cur.length >= max) return toast(`Máximo de ${max} territórios`); cur.push(id); input.value = ''; renderChips(); onChange?.(cur); };
  list.addEventListener('mousedown', (ev) => { const o = ev.target.closest('.opt[data-id]'); if (o) { ev.preventDefault(); add(o.dataset.id); render(''); } });
  input.addEventListener('keydown', (ev) => { if (ev.key === 'Enter') { const o = $('.opt[data-id]', list); if (o) add(o.dataset.id); render(''); } });
  renderChips();
  container.append(el);
  return { get: () => cur, set(v) { cur = [...v]; renderChips(); } };
}

// ---------- barra de filtros comum ----------
export async function filterBar(container, state, onChange, { showGroups = true } = {}) {
  const orgs = await store.loadOrgs();
  const topOrgs = ['UN', 'EU', 'NATO', 'G-20', 'G-7', 'BRICS', 'OECD', 'Mercosur', 'ASEAN', 'AU', 'OPEC', 'CPLP', 'C', 'Arab League', 'OAS', 'CIS', 'SCO', 'APEC', 'ECOWAS', 'SADC', 'CARICOM', 'GCC', 'OIC', 'CELAC', 'EAEU', 'PIF'];
  const el = h(`<div class="row" style="gap:10px;flex-wrap:wrap">
    <label class="field"><span>Continente</span><select data-k="continent"><option value="">Todos</option>${store.continents().map((c) => `<option>${c}</option>`).join('')}</select></label>
    <label class="field"><span>Sub-região</span><select data-k="subregion"><option value="">Todas</option></select></label>
    <label class="field"><span>Situação</span><select data-k="status">
      <option value="">Todos os territórios</option><option value="sovereign">Estados soberanos (todos)</option><option value="un">Membros da ONU (193)</option>
      <option value="observer">Observadores da ONU</option><option value="partial">Reconhecimento limitado</option><option value="dependency">Territórios dependentes</option>
      <option value="indeterminate">Áreas indeterminadas/disputadas</option></select></label>
    ${showGroups ? `<label class="field"><span>Grupo / organização</span><select data-k="group"><option value="">Nenhum</option>
      <optgroup label="Grupos ONU"><option value="ldc">Países menos desenvolvidos (LDC)</option><option value="lldc">Sem litoral em desenvolvimento (LLDC)</option><option value="sids">Pequenos Estados insulares (SIDS)</option><option value="landlocked">Sem litoral (todos)</option></optgroup>
      <optgroup label="Desenvolvimento humano (PNUD)"><option value="hdi:Very High">IDH muito alto</option><option value="hdi:High">IDH alto</option><option value="hdi:Medium">IDH médio</option><option value="hdi:Low">IDH baixo</option></optgroup>
      <optgroup label="Organizações (membros plenos)">${topOrgs.filter((c) => orgs.find((o) => o.code === c)).map((c) => { const o = orgs.find((x) => x.code === c); return `<option value="org:${c}">${esc(o.name || c)} (${c})</option>`; }).join('')}</optgroup>
    </select></label>` : ''}
  </div>`);
  const sub = $('[data-k=subregion]', el);
  const fillSub = () => { sub.innerHTML = '<option value="">Todas</option>' + store.subregions(state.continent).map((s) => `<option>${s}</option>`).join(''); sub.value = state.subregion || ''; };
  for (const s of $$('select', el)) {
    s.value = state[s.dataset.k] || '';
    s.addEventListener('change', () => {
      state[s.dataset.k] = s.value || undefined;
      if (s.dataset.k === 'continent') { state.subregion = undefined; fillSub(); }
      onChange(state);
    });
  }
  fillSub();
  container.append(el);
  return el;
}

// ---------- exportações ----------
export function downloadCSV(name, rows) {
  const csv = rows.map((r) => r.map((c) => {
    const s = c == null ? '' : String(c);
    return /[",;\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  }).join(',')).join('\n');
  download(name.endsWith('.csv') ? name : name + '.csv', new Blob(['﻿' + csv], { type: 'text/csv;charset=utf-8' }));
}
export function downloadSVG(svgEl, name) {
  const clone = svgEl.cloneNode(true);
  const cs = getComputedStyle(document.documentElement);
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
  // resolve variáveis CSS para cores fixas
  clone.querySelectorAll('*').forEach((n) => {
    for (const a of ['fill', 'stroke']) {
      const v = n.getAttribute(a);
      if (v && v.startsWith('var(')) n.setAttribute(a, cs.getPropertyValue(v.slice(4, -1)).trim());
    }
  });
  const style = `<style>text{font-family:system-ui,sans-serif;font-size:11px;fill:${cs.getPropertyValue('--text-secondary')}}.country{stroke:${cs.getPropertyValue('--map-stroke')};stroke-width:.4}</style>`;
  const src = new XMLSerializer().serializeToString(clone).replace(/>/, '>' + style);
  download(name + '.svg', new Blob([src], { type: 'image/svg+xml' }));
}
export function download(name, blob) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

export function sourceNote(ids) {
  return `<div class="src mt">Fontes: ${[...new Set(ids)].map((id) => { const s = store.srcById[id]; return s ? `<a href="#/fontes#${id}">${esc(s.org)} — ${esc(s.name)}</a>` : id; }).join(' · ')}. Dados coletados em ${store.meta.fetched}.</div>`;
}

export function debounce(fn, ms = 200) { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; }
