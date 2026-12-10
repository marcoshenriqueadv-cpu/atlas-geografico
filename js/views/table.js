// Construtor de tabelas personalizadas
import { store } from '../core/store.js';
import { fmt, esc, num } from '../core/format.js';
import { flag, indicatorPicker, filterBar, downloadCSV, sourceNote, h } from '../core/ui.js';
import { setParams } from '../main.js';

const PRESETS = {
  'Visão geral': ['population', 'area', 'density', 'gdp', 'gdp_pc', 'hdi', 'life_exp'],
  Demografia: ['population', 'pop_growth', 'birth_rate', 'death_rate', 'fertility', 'median_age', 'urban_pct', 'net_migration'],
  Economia: ['gdp', 'gdp_ppp', 'gdp_pc', 'gdp_growth', 'inflation', 'unemployment', 'public_debt', 'exports', 'imports'],
  Social: ['hdi', 'literacy', 'eys', 'mys', 'water_access', 'sanitation', 'gini', 'internet'],
  Ambiente: ['co2', 'co2_pc', 'forest', 'ren_elec', 'ghg', 'pm25', 'co2_luc'],
  Infraestrutura: ['airports', 'railways', 'ports', 'electrification', 'elec_capacity', 'mobile', 'broadband'],
};

export async function render(el, { params }) {
  el.dataset.title = 'Tabelas personalizadas';
  const state = { cols: (params.cols || PRESETS['Visão geral'].join(',')).split(',').filter((c) => store.ind[c]), continent: params.continent, subregion: params.subregion, status: params.status || (params.ids ? 'all' : 'sovereign'), group: params.group, ids: params.ids ? params.ids.split(',') : undefined, sort: params.sort || 'population', dir: params.dir || 'desc', showYear: params.anos === '1', totals: true };
  el.innerHTML = `<div class="page-head"><div><h1>Tabelas personalizadas</h1><p>Monte sua própria tabela: escolha as colunas (indicadores), filtre os territórios, ordene clicando no cabeçalho e exporte em CSV.</p></div></div>
    <div class="controls" id="ctl"></div><div class="controls" id="cols"></div>
    <div class="row between mb"><div class="row" id="presets"></div><div class="row"><label class="chk"><input type="checkbox" id="yr"> Mostrar ano de referência</label><button class="btn small" id="csv">⬇ Exportar CSV</button></div></div>
    <div class="table-wrap" style="max-height:75vh"><table class="data" id="tbl"></table></div><div id="src"></div>`;
  await filterBar(el.querySelector('#ctl'), state, draw);
  const colsBox = el.querySelector('#cols');
  const chips = h('<div class="row" style="flex:1"></div>');
  colsBox.append(chips);
  indicatorPicker(colsBox, { label: 'Adicionar coluna', onChange: (id) => { if (!state.cols.includes(id)) state.cols.push(id); draw(); } });
  chips.onclick = (ev) => { const b = ev.target.closest('[data-rm]'); if (b) { state.cols = state.cols.filter((c) => c !== b.dataset.rm); draw(); } };
  el.querySelector('#presets').innerHTML = '<span class="tiny">Modelos:</span>' + Object.keys(PRESETS).map((k) => `<button class="btn small" data-p="${k}">${k}</button>`).join('');
  el.querySelector('#presets').onclick = (ev) => { const b = ev.target.closest('[data-p]'); if (b) { state.cols = [...PRESETS[b.dataset.p]]; draw(); } };
  el.querySelector('#yr').checked = state.showYear;
  el.querySelector('#yr').onchange = (ev) => { state.showYear = ev.target.checked; draw(); };
  el.querySelector('#tbl').addEventListener('click', (ev) => {
    const th = ev.target.closest('th[data-k]');
    if (!th) return;
    if (state.sort === th.dataset.k) state.dir = state.dir === 'desc' ? 'asc' : 'desc'; else { state.sort = th.dataset.k; state.dir = th.dataset.k === 'name' ? 'asc' : 'desc'; }
    draw();
  });
  let rows = [];
  function draw() {
    setParams({ cols: state.cols.join(','), continent: state.continent, subregion: state.subregion, status: state.status, group: state.group, sort: state.sort, dir: state.dir, anos: state.showYear ? '1' : '', ids: state.ids?.join(',') });
    chips.innerHTML = '<span class="tiny">Colunas:</span>' + state.cols.map((c) => `<span class="chip">${esc(store.ind[c].name)} <button data-rm="${c}">✕</button></span>`).join('');
    rows = store.filterEntities({ ...state, status: state.status === 'all' ? undefined : state.status });
    const key = state.sort;
    const val = (e) => (key === 'name' ? e.name : store.num(key, e.id));
    rows.sort((a, b) => {
      const va = val(a), vb = val(b);
      if (key === 'name') return state.dir === 'asc' ? va.localeCompare(vb, 'pt') : vb.localeCompare(va, 'pt');
      if (va == null) return 1; if (vb == null) return -1;
      return state.dir === 'asc' ? va - vb : vb - va;
    });
    const arrow = (k) => (state.sort === k ? `class="sorted${k === 'name' ? '' : ' num'}" data-dir="${state.dir === 'asc' ? '▲' : '▼'}"` : k === 'name' ? '' : 'class="num"');
    const totals = state.cols.map((c) => { const i = store.ind[c]; if (i.agg !== 'sum') return null; let s = 0, n = 0; for (const e of rows) { const v = store.num(c, e.id); if (v != null) { s += v; n++; } } return n ? s : null; });
    el.querySelector('#tbl').innerHTML = `<thead><tr><th>#</th><th data-k="name" ${arrow('name')}>Território</th>${state.cols.map((c) => `<th data-k="${c}" ${arrow(c)} title="${esc(store.ind[c].desc || '')}">${esc(store.ind[c].name)}<br><span class="tiny">${esc(store.ind[c].unit)}</span></th>`).join('')}</tr></thead>
      <tbody>${rows.map((e, i) => `<tr><td class="rank">${i + 1}</td><td>${flag(e)} <a href="#/pais/${e.id}">${esc(e.name)}</a></td>${state.cols.map((c) => { const v = store.value(c, e.id); return `<td class="num">${v ? fmt(v.v, c, { noUnit: true }) : '<span class="na">—</span>'}${state.showYear && v ? `<span class="cell-sub">${v.year || 's/ano'}</span>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody>
      <tfoot><tr><td></td><td><b>Soma da seleção</b> <span class="tiny">(somente indicadores somáveis)</span></td>${totals.map((t, k) => `<td class="num"><b>${t == null ? '' : fmt(t, state.cols[k], { noUnit: true })}</b></td>`).join('')}</tr></tfoot>`;
    el.querySelector('#src').innerHTML = sourceNote(state.cols.map((c) => store.ind[c].source)) + '<p class="tiny">“—” = dado indisponível para o território na base.</p>';
  }
  el.querySelector('#csv').onclick = () => downloadCSV('atlas-tabela', [['ISO3', 'Território', ...state.cols.flatMap((c) => [`${store.ind[c].name} (${store.ind[c].unit})`, 'Ano'])], ...rows.map((e) => [e.id, e.name, ...state.cols.flatMap((c) => { const v = store.value(c, e.id); return [v?.v ?? '', v?.year ?? '']; })])]);
  draw();
}
