// Comparar países/territórios lado a lado
import { store } from '../core/store.js';
import { fmt, fmtText, num, esc, compact } from '../core/format.js';
import { flag, entityPicker, downloadCSV, sourceNote, h } from '../core/ui.js';
import { lineChart, barChart, color } from '../components/charts.js';
import { WorldMap } from '../components/worldmap.js';
import { setParams } from '../main.js';

export async function render(el, { params }) {
  el.dataset.title = 'Comparar países';
  let ids = (params.ids || 'BRA,ARG,USA,CHN').split(',').filter((x) => store.ent[x]);
  let hist = store.ind[params.hist]?.series ? params.hist : 'population';
  el.innerHTML = `<div class="page-head"><div><h1>Comparar países e territórios</h1><p>Selecione até 8 territórios. A tabela mostra todos os indicadores com o maior valor em destaque e a diferença percentual em relação ao primeiro território (referência).</p></div></div>
    <div class="controls" id="ctl"></div>
    <div class="row mb" id="presets"></div>
    <div class="grid g2 mb"><div class="card"><h3>Mapa da seleção</h3><div id="map"></div></div>
      <div class="card"><div class="card-head"><h3>Série histórica</h3><select id="hist"></select></div><div id="line"></div></div></div>
    <div class="card"><div class="card-head"><h3>Tabela comparativa</h3><div class="row"><input type="search" id="f" placeholder="Filtrar indicador…"><label class="chk"><input type="checkbox" id="hideEmpty" checked> Ocultar linhas sem dados</label><button class="btn small" id="csv">⬇ CSV</button></div></div>
      <div class="table-wrap" style="max-height:none"><table class="data" id="tbl"></table></div></div><div id="src"></div>`;
  entityPicker(el.querySelector('#ctl'), { values: ids, max: 8, onChange: (v) => { ids = v; draw(); } });
  const presets = [['Brasil e vizinhos', ['BRA', ...(store.ent.BRA.borders || [])].slice(0, 8)], ['BRICS', ['BRA', 'RUS', 'IND', 'CHN', 'ZAF']], ['G7', ['USA', 'JPN', 'DEU', 'GBR', 'FRA', 'ITA', 'CAN']], ['Lusófonos', ['BRA', 'PRT', 'AGO', 'MOZ', 'CPV', 'GNB', 'STP', 'TLS']], ['Gigantes territoriais', ['RUS', 'CAN', 'CHN', 'USA', 'BRA', 'AUS', 'IND', 'ARG']], ['Mais populosos', ['IND', 'CHN', 'USA', 'IDN', 'PAK', 'NGA', 'BRA', 'BGD']]];
  el.querySelector('#presets').innerHTML = '<span class="tiny">Seleções rápidas:</span>' + presets.map(([n], i) => `<button class="btn small" data-p="${i}">${n}</button>`).join('');
  el.querySelector('#presets').onclick = (ev) => { const b = ev.target.closest('[data-p]'); if (b) { location.hash = `#/comparar?ids=${presets[b.dataset.p][1].join(',')}`; } };
  const hs = el.querySelector('#hist');
  hs.innerHTML = store.indicators.filter((i) => i.series).map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join('');
  hs.value = hist;
  hs.onchange = () => { hist = hs.value; drawLine(); setParams({ ids: ids.join(','), hist }); };
  el.querySelector('#f').oninput = drawTable;
  el.querySelector('#hideEmpty').onchange = drawTable;
  const map = new WorldMap(el.querySelector('#map'), { height: 300, graticule: false });

  async function drawLine() {
    const s = await store.series(hist);
    const ind = store.ind[hist];
    lineChart(el.querySelector('#line'), ids.map((id, i) => ({ id, label: store.name(id), points: s[id] || [], color: color(i) })), { height: 280, format: (v) => fmtText(v, ind, { compact: true }), log: ind.logScale });
  }
  function drawTable() {
    const q = el.querySelector('#f').value.toLowerCase();
    const hide = el.querySelector('#hideEmpty').checked;
    let html = `<thead><tr><th>Indicador</th>${ids.map((id, i) => `<th class="num"><span style="display:inline-block;width:8px;height:8px;border-radius:2px;background:${color(i)};margin-right:4px"></span>${flag(store.ent[id])} ${esc(store.name(id))}</th>`).join('')}</tr></thead><tbody>`;
    for (const c of store.meta.categories) {
      const inds = store.byCategory(c.id).filter((i) => !q || i.name.toLowerCase().includes(q));
      const rowsHtml = inds.map((i) => {
        const vals = ids.map((id) => store.value(i.id, id));
        if (hide && vals.every((v) => !v)) return '';
        const nums = vals.map((v) => v?.v).filter((v) => v != null);
        const max = Math.max(...nums), min = Math.min(...nums);
        const ref = vals[0]?.v;
        return `<tr><td><a href="#/rankings?ind=${i.id}">${esc(i.name)}</a><span class="cell-sub">${esc(i.unit)}</span></td>${vals.map((v, k) => {
          if (!v) return '<td class="num"><span class="na">indisponível</span></td>';
          const best = nums.length > 1 && v.v === max;
          const diff = k > 0 && ref != null && ref !== 0 ? ((v.v - ref) / Math.abs(ref)) * 100 : null;
          return `<td class="num" style="${best ? 'font-weight:700;color:var(--accent)' : ''}${nums.length > 1 && v.v === min ? ';color:var(--text-secondary)' : ''}">${fmt(v.v, i, { compact: Math.abs(v.v) >= 1e6 })}<span class="cell-sub">${v.year || ''}${diff != null ? ` · ${diff > 0 ? '+' : ''}${num(diff, Math.abs(diff) < 10 ? 1 : 0)}% vs ${store.ent[ids[0]].iso2 || ids[0]}` : ''}</span></td>`;
        }).join('')}</tr>`;
      }).join('');
      if (rowsHtml) html += `<tr><td colspan="${ids.length + 1}" style="background:var(--surface-2);font-weight:600">${c.icon} ${esc(c.name)}</td></tr>` + rowsHtml;
    }
    // atributos qualitativos
    const qual = [['Capital', (e) => (e.capital || []).join(', ')], ['Forma de governo', (e) => e.govTypePt || e.govType], ['Clima (classe)', (e) => e.climateClass], ['Idiomas', (e) => (e.languages || []).join(', ')], ['Moeda', (e) => (e.currencies || []).map((c) => c.code).join(', ')], ['Situação', (e) => store.meta.statusLabels[e.status]]];
    html += `<tr><td colspan="${ids.length + 1}" style="background:var(--surface-2);font-weight:600">📝 Atributos</td></tr>` + qual.map(([l, f]) => `<tr><td>${l}</td>${ids.map((id) => `<td style="white-space:normal;max-width:240px">${esc(f(store.ent[id]) || '—')}</td>`).join('')}</tr>`).join('');
    el.querySelector('#tbl').innerHTML = html + '</tbody>';
  }
  function draw() {
    setParams({ ids: ids.join(','), hist: hist !== 'population' && hist });
    const idx = Object.fromEntries(ids.map((id, i) => [id, i]));
    map.setFill((id) => (idx[id] != null ? color(idx[id]) : 'var(--map-land)'));
    map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div>`);
    drawLine();
    drawTable();
    el.querySelector('#src').innerHTML = sourceNote(['wb_pop', 'wb_gdp', 'factbook', 'undp_hdr', 'owid_co2', 'owid_energy', 'calc']);
  }
  el.querySelector('#csv').onclick = () => downloadCSV(`comparacao-${ids.join('-')}`, [['Indicador', 'Unidade', ...ids.flatMap((id) => [store.name(id), 'Ano'])], ...store.indicators.map((i) => [i.name, i.unit, ...ids.flatMap((id) => { const v = store.value(i.id, id); return [v?.v ?? '', v?.year ?? '']; })])]);
  draw();
}
