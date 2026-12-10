// Rankings personalizados
import { store } from '../core/store.js';
import { fmt, fmtText, num, esc, compact, metaLine } from '../core/format.js';
import { flag, indicatorPicker, filterBar, downloadCSV, sourceNote, h } from '../core/ui.js';
import { barChart, histogram } from '../components/charts.js';
import { WorldMap, colorScale, valueTooltip } from '../components/worldmap.js';
import { setParams } from '../main.js';

export async function render(el, { params }) {
  el.dataset.title = 'Rankings';
  const state = { ind: store.ind[params.ind] ? params.ind : 'population', order: params.order || 'desc', n: +params.n || 25, continent: params.continent, subregion: params.subregion, status: params.status || 'sovereign', group: params.group, year: params.year || '' };
  el.innerHTML = `<div class="page-head"><div><h1>Rankings</h1><p>Escolha qualquer indicador, filtre por região ou grupo e ordene do maior para o menor (ou vice-versa). Cada valor mostra ano de referência e fonte.</p></div></div>
    <div class="controls" id="ctl"></div><div id="info" class="mb"></div>
    <div class="grid g2"><div class="card"><div class="card-head"><h3 id="ttl"></h3><button class="btn small" id="csv">⬇ CSV</button></div><div class="table-wrap" style="max-height:640px"><table class="data" id="tbl"></table></div></div>
    <div class="stack"><div class="card"><h3>Gráfico de barras</h3><div id="bars"></div></div><div class="card"><h3>Mapa</h3><div id="map"></div></div><div class="card"><h3>Distribuição</h3><div id="hist"></div><div id="stats" class="tiny"></div></div></div></div>
    <div id="src"></div>`;
  const ctl = el.querySelector('#ctl');
  indicatorPicker(ctl, { value: state.ind, onChange: (v) => { state.ind = v; state.year = ''; drawYears(); draw(); } });
  const ctl2 = h(`<div class="row"><label class="field"><span>Ordem</span><select id="order"><option value="desc">Maior → menor</option><option value="asc">Menor → maior</option></select></label>
    <label class="field" style="min-width:90px"><span>Mostrar</span><select id="n"><option>10</option><option>25</option><option>50</option><option>100</option><option value="999">Todos</option></select></label>
    <label class="field" style="min-width:110px"><span>Ano</span><select id="year"></select></label></div>`);
  ctl.append(ctl2);
  await filterBar(ctl, state, () => draw());
  el.querySelector('#order').value = state.order;
  el.querySelector('#n').value = String(state.n);
  el.querySelector('#order').onchange = (e) => { state.order = e.target.value; draw(); };
  el.querySelector('#n').onchange = (e) => { state.n = +e.target.value; draw(); };
  el.querySelector('#year').onchange = (e) => { state.year = e.target.value; draw(); };
  const map = new WorldMap(el.querySelector('#map'), { height: 300, graticule: false, onClick: (id) => (location.hash = `#/pais/${id}`) });
  let rows = [];

  async function drawYears() {
    const ind = store.ind[state.ind];
    const sel = el.querySelector('#year');
    if (ind.series) {
      const yrs = [];
      for (let y = ind.seriesMax; y >= ind.seriesMin; y--) yrs.push(y);
      sel.innerHTML = `<option value="">Mais recente</option>` + yrs.map((y) => `<option>${y}</option>`).join('');
      sel.disabled = false;
    } else { sel.innerHTML = '<option value="">Mais recente</option>'; sel.disabled = true; }
    sel.value = state.year;
  }

  async function getValues() {
    if (!state.year) return Object.fromEntries(Object.entries(store.values[state.ind] || {}).map(([k, v]) => [k, { v: v[0], year: v[1], src: v[2] || store.ind[state.ind].source }]));
    const s = await store.series(state.ind);
    const out = {};
    for (const [k, arr] of Object.entries(s)) { const p = arr.find((x) => x[0] === +state.year); if (p) out[k] = { v: p[1], year: p[0], src: store.ind[state.ind].source }; }
    return out;
  }

  async function draw() {
    const ind = store.ind[state.ind];
    setParams({ ind: state.ind, order: state.order !== 'desc' && state.order, n: state.n !== 25 && state.n, continent: state.continent, subregion: state.subregion, status: state.status !== 'sovereign' ? state.status || 'all' : null, group: state.group, year: state.year });
    const vals = await getValues();
    const allowed = new Set(store.filterEntities({ ...state, status: state.status === 'all' ? undefined : state.status }).map((e) => e.id));
    const all = Object.entries(vals).filter(([k]) => allowed.has(k)).map(([k, v]) => ({ id: k, ...v }));
    all.sort((a, b) => (state.order === 'desc' ? b.v - a.v : a.v - b.v));
    rows = all;
    const shown = all.slice(0, state.n);
    const missing = [...allowed].filter((k) => !vals[k]).length;
    el.querySelector('#ttl').textContent = `${ind.name} — ${state.order === 'desc' ? 'maiores' : 'menores'} valores`;
    el.querySelector('#info').innerHTML = `<div class="notice"><b>${esc(ind.name)}</b> · unidade: ${esc(ind.unit)} · fonte principal: <a href="#/fontes#${ind.source}">${esc(store.srcById[ind.source]?.org || ind.source)}</a>${ind.desc ? '<br>' + esc(ind.desc) : ''}<br><span class="tiny">${all.length} territórios com dado na seleção · ${missing} sem dado disponível (não aparecem no ranking)${ind.series ? ` · série histórica ${ind.seriesMin}–${ind.seriesMax}` : ''}</span></div>`;
    const total = all.reduce((s, r) => s + r.v, 0);
    el.querySelector('#tbl').innerHTML = `<thead><tr><th>#</th><th>Território</th><th class="num">Valor</th>${ind.agg === 'sum' ? '<th class="num">% da seleção</th>' : ''}<th>Ano</th><th>Fonte</th></tr></thead><tbody>${shown.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${flag(store.ent[r.id])} <a href="#/pais/${r.id}">${esc(store.name(r.id))}</a></td><td class="num">${fmt(r.v, ind)}</td>${ind.agg === 'sum' ? `<td class="num">${num((r.v / total) * 100, 2)}%</td>` : ''}<td>${r.year || '—'}</td><td class="tiny">${esc(store.srcById[r.src]?.org.split(' (')[0].split(' — ')[0] || r.src)}</td></tr>`).join('')}</tbody>`;
    barChart(el.querySelector('#bars'), shown.slice(0, 30).map((r) => ({ id: r.id, label: store.name(r.id), value: r.v, sub: r.year ? `Ano ${r.year}` : '' })), { format: (v) => fmtText(v, ind, { compact: true }), onClick: (d) => (location.hash = `#/pais/${d.id}`) });
    const sc = colorScale(all.map((r) => r.v), { ind });
    const vm = Object.fromEntries(all.map((r) => [r.id, r.v]));
    map.setFill((id) => (vm[id] == null ? null : sc.color(vm[id])), sc.legend, ind.unit);
    map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div class="t-val">${vm[id] == null ? 'Indisponível' : fmtText(vm[id], ind)}</div>`);
    histogram(el.querySelector('#hist'), all.map((r) => r.v), { log: ind.logScale && all.every((r) => r.v > 0) });
    const sorted = all.map((r) => r.v).sort((a, b) => a - b);
    if (sorted.length) {
      const mean = d3.mean(sorted), med = d3.median(sorted), sd = d3.deviation(sorted);
      el.querySelector('#stats').innerHTML = `n = ${sorted.length} · média ${fmtText(mean, ind, { compact: true })} · mediana ${fmtText(med, ind, { compact: true })} · desvio-padrão ${sd ? compact(sd) : '—'} · mín ${fmtText(sorted[0], ind, { compact: true })} · máx ${fmtText(sorted[sorted.length - 1], ind, { compact: true })}${ind.agg === 'sum' ? ` · soma ${fmtText(total, ind, { compact: true })}` : ''}`;
    }
    el.querySelector('#src').innerHTML = sourceNote([ind.source, ...new Set(all.map((r) => r.src))]);
  }
  el.querySelector('#csv').onclick = () => { const ind = store.ind[state.ind]; downloadCSV(`ranking-${state.ind}`, [['Posição', 'ISO3', 'Território', `${ind.name} (${ind.unit})`, 'Ano', 'Fonte'], ...rows.map((r, i) => [i + 1, r.id, store.name(r.id), r.v, r.year, store.srcById[r.src]?.org || r.src])]); };
  await drawYears();
  draw();
}
