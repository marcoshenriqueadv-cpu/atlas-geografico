// Construtor de gráficos: barras, linhas (séries históricas), setores, dispersão/bolhas e histograma
import { store } from '../core/store.js';
import { fmtText, esc, num, compact } from '../core/format.js';
import { indicatorPicker, entityPicker, filterBar, downloadSVG, downloadCSV, sourceNote, h } from '../core/ui.js';
import { barChart, lineChart, pieChart, scatterChart, histogram } from '../components/charts.js';
import { setParams } from '../main.js';

const TYPES = { barras: 'Barras (ranking)', linhas: 'Linhas (evolução histórica)', setores: 'Setores (participação)', dispersao: 'Dispersão / bolhas (correlação)', histograma: 'Histograma (distribuição)', continentes: 'Barras por continente (agregado)' };

export async function render(el, { params }) {
  el.dataset.title = 'Gráficos';
  const state = {
    type: TYPES[params.tipo] ? params.tipo : 'barras', ind: store.ind[params.ind] ? params.ind : 'population', x: store.ind[params.x] ? params.x : 'gdp_pc', y: store.ind[params.y] ? params.y : 'life_exp', r: store.ind[params.r] ? params.r : 'population',
    ids: (params.ids || 'BRA,USA,CHN,IND,DEU,NGA').split(',').filter((x) => store.ent[x]), n: +params.n || 15, order: params.ordem || 'desc', status: params.status || 'sovereign', continent: params.continent, subregion: params.subregion, group: params.group,
    logX: params.logx !== '0', logY: params.logy === '1', color: params.cor || 'continent',
  };
  el.innerHTML = `<div class="page-head"><div><h1>Gráficos dinâmicos</h1><p>Monte gráficos de barras, linhas, setores, dispersão, histograma e agregados por continente com qualquer indicador. Passe o mouse para ver valores; exporte em SVG ou CSV.</p></div></div>
    <div class="controls"><label class="field" style="min-width:250px"><span>Tipo de gráfico</span><select id="type">${Object.entries(TYPES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label><div id="opts" class="row"></div></div>
    <div class="controls" id="filters"></div>
    <div class="card"><div class="card-head"><h3 id="ttl"></h3><div class="row"><button class="btn small" id="svg">⬇ SVG</button><button class="btn small" id="csv">⬇ CSV</button></div></div><div id="chart"></div><div id="note" class="tiny mt"></div></div><div id="src"></div>`;
  const $ = (s) => el.querySelector(s);
  $('#type').value = state.type;
  $('#type').onchange = () => { state.type = $('#type').value; build(); };
  await filterBar($('#filters'), state, () => draw());
  let csvRows = [];
  $('#svg').onclick = () => { const s = $('#chart svg'); if (s) downloadSVG(s, `atlas-grafico-${state.type}`); };
  $('#csv').onclick = () => downloadCSV(`atlas-grafico-${state.type}`, csvRows);

  function build() {
    const o = $('#opts');
    o.innerHTML = '';
    const t = state.type;
    if (t === 'dispersao') {
      indicatorPicker(o, { label: 'Eixo X', value: state.x, onChange: (v) => { state.x = v; draw(); } });
      indicatorPicker(o, { label: 'Eixo Y', value: state.y, onChange: (v) => { state.y = v; draw(); } });
      indicatorPicker(o, { label: 'Tamanho (bolha)', value: state.r, onChange: (v) => { state.r = v; draw(); }, filter: (i) => i.agg === 'sum' });
      o.append(h(`<div class="row"><label class="chk"><input type="checkbox" id="lx"> X log</label><label class="chk"><input type="checkbox" id="ly"> Y log</label>
        <label class="field" style="min-width:150px"><span>Cor por</span><select id="cor"><option value="continent">Continente</option><option value="hdi">Faixa de IDH</option><option value="none">Sem cor</option></select></label></div>`));
      $('#lx').checked = state.logX; $('#ly').checked = state.logY; $('#cor').value = state.color;
      $('#lx').onchange = (e) => { state.logX = e.target.checked; draw(); };
      $('#ly').onchange = (e) => { state.logY = e.target.checked; draw(); };
      $('#cor').onchange = (e) => { state.color = e.target.value; draw(); };
    } else {
      indicatorPicker(o, { value: state.ind, onChange: (v) => { state.ind = v; draw(); }, filter: t === 'linhas' ? (i) => i.series : t === 'setores' || t === 'continentes' ? (i) => i.agg === 'sum' : null });
      if (t === 'linhas') entityPicker(o, { values: state.ids, max: 8, onChange: (v) => { state.ids = v; draw(); } });
      if (t === 'barras' || t === 'setores') {
        o.append(h(`<div class="row"><label class="field" style="min-width:90px"><span>Quantidade</span><select id="n"><option>5</option><option>10</option><option>15</option><option>20</option><option>30</option><option>50</option></select></label>
          ${t === 'barras' ? '<label class="field" style="min-width:140px"><span>Ordem</span><select id="ord"><option value="desc">Maior → menor</option><option value="asc">Menor → maior</option></select></label>' : ''}</div>`));
        $('#n').value = String(state.n);
        $('#n').onchange = (e) => { state.n = +e.target.value; draw(); };
        if ($('#ord')) { $('#ord').value = state.order; $('#ord').onchange = (e) => { state.order = e.target.value; draw(); }; }
      }
      if (t === 'linhas') { o.append(h('<label class="chk"><input type="checkbox" id="ly"> Escala log</label>')); $('#ly').checked = state.logY; $('#ly').onchange = (e) => { state.logY = e.target.checked; draw(); }; }
      if (state.type === 'setores' && store.ind[state.ind].agg !== 'sum') state.ind = 'population';
      if (state.type === 'continentes' && store.ind[state.ind].agg !== 'sum') state.ind = 'population';
      if (state.type === 'linhas' && !store.ind[state.ind].series) state.ind = 'population';
    }
    $('#filters').hidden = t === 'linhas';
    draw();
  }

  const pool = () => new Set(store.filterEntities({ ...state, status: state.status === 'all' ? undefined : state.status }).map((e) => e.id));

  async function draw() {
    setParams({ tipo: state.type, ind: state.ind, x: state.x, y: state.y, r: state.r, ids: state.type === 'linhas' ? state.ids.join(',') : null, n: state.n, ordem: state.order !== 'desc' && state.order, status: state.status, continent: state.continent, subregion: state.subregion, group: state.group, logx: state.logX ? null : '0', logy: state.logY ? '1' : null, cor: state.color !== 'continent' && state.color });
    const t = state.type, ch = $('#chart'), ind = store.ind[state.ind];
    const P = pool();
    const vals = Object.entries(store.values[state.ind] || {}).filter(([k]) => P.has(k)).map(([k, v]) => ({ id: k, label: store.name(k), value: v[0], year: v[1] }));
    let srcs = [ind?.source];
    $('#note').textContent = '';
    if (t === 'barras') {
      vals.sort((a, b) => (state.order === 'desc' ? b.value - a.value : a.value - b.value));
      const d = vals.slice(0, state.n);
      $('#ttl').textContent = `${ind.name} (${ind.unit})`;
      barChart(ch, d.map((x) => ({ ...x, sub: x.year ? `Ano ${x.year}` : '' })), { format: (v) => fmtText(v, ind, { compact: true }), onClick: (x) => (location.hash = `#/pais/${x.id}`) });
      csvRows = [['ISO3', 'Território', ind.name, 'Ano'], ...d.map((x) => [x.id, x.label, x.value, x.year])];
    } else if (t === 'setores') {
      vals.sort((a, b) => b.value - a.value);
      const top = vals.slice(0, state.n);
      const rest = vals.slice(state.n).reduce((s, x) => s + x.value, 0);
      $('#ttl').textContent = `Participação em ${ind.name} — ${state.n} maiores + demais`;
      const items = [...top.map((x) => ({ label: x.label, value: x.value })), ...(rest > 0 ? [{ label: `Demais (${vals.length - top.length})`, value: rest }] : [])];
      pieChart(ch, items.length > 8 ? items : items, { format: (v) => fmtText(v, ind, { compact: true }), size: 300 });
      $('#note').textContent = 'Fatias além da 7ª são agrupadas em “Outros” para manter a leitura. Use barras para ver todos os valores.';
      csvRows = [['Território', ind.name], ...items.map((x) => [x.label, x.value])];
    } else if (t === 'continentes') {
      const agg = {};
      for (const x of vals) { const c = store.ent[x.id].continent; if (c) agg[c] = (agg[c] || 0) + x.value; }
      const d = Object.entries(agg).sort((a, b) => b[1] - a[1]).map(([c, v]) => ({ id: c, label: c, value: v }));
      $('#ttl').textContent = `${ind.name} por continente (soma)`;
      barChart(ch, d, { format: (v) => fmtText(v, ind, { compact: true }) });
      $('#note').textContent = `Soma dos valores mais recentes dos ${vals.length} territórios com dado na seleção. Territórios sem dado não entram na soma.`;
      csvRows = [['Continente', ind.name], ...d.map((x) => [x.label, x.value])];
    } else if (t === 'histograma') {
      $('#ttl').textContent = `Distribuição de ${ind.name}`;
      histogram(ch, vals.map((x) => x.value), { height: 360, log: ind.logScale && vals.every((x) => x.value > 0) });
      $('#note').textContent = `${vals.length} territórios. ${ind.logScale ? 'Eixo horizontal em escala logarítmica.' : ''}`;
      csvRows = [['ISO3', 'Território', ind.name], ...vals.map((x) => [x.id, x.label, x.value])];
    } else if (t === 'linhas') {
      const s = await store.series(state.ind);
      $('#ttl').textContent = `${ind.name} (${ind.unit}) — evolução`;
      const series = state.ids.map((id) => ({ id, label: store.name(id), points: s[id] || [] }));
      lineChart(ch, series, { height: 420, format: (v) => fmtText(v, ind, { compact: true }), log: state.logY });
      const missing = series.filter((x) => !x.points.length).map((x) => x.label);
      $('#note').textContent = missing.length ? `Sem série disponível para: ${missing.join(', ')}.` : '';
      const years = [...new Set(series.flatMap((x) => x.points.map((p) => p[0])))].sort();
      csvRows = [['Ano', ...series.map((x) => x.label)], ...years.map((y) => [y, ...series.map((x) => x.points.find((p) => p[0] === y)?.[1] ?? '')])];
    } else if (t === 'dispersao') {
      const ix = store.ind[state.x], iy = store.ind[state.y], ir = store.ind[state.r];
      srcs = [ix.source, iy.source, ir.source];
      const hdiG = { 'Very High': 'IDH muito alto', High: 'IDH alto', Medium: 'IDH médio', Low: 'IDH baixo' };
      const pts = [...P].map((id) => ({ id, label: store.name(id), x: store.num(state.x, id), y: store.num(state.y, id), r: store.num(state.r, id), group: state.color === 'continent' ? store.ent[id].continent : state.color === 'hdi' ? hdiG[store.ent[id].hdiGroup] || 'Sem IDH' : null }))
        .filter((p) => p.x != null && p.y != null);
      $('#ttl').textContent = `${iy.name} × ${ix.name}`;
      const groups = state.color === 'hdi' ? ['IDH muito alto', 'IDH alto', 'IDH médio', 'IDH baixo', 'Sem IDH'] : state.color === 'continent' ? store.continents() : [null];
      scatterChart(ch, pts, { xLabel: `${ix.name} (${ix.unit})`, yLabel: `${iy.name} (${iy.unit})`, xLog: state.logX, yLog: state.logY, groups, fx: (v) => fmtText(v, ix, { compact: true }), fy: (v) => fmtText(v, iy, { compact: true }), fr: (v) => fmtText(v, ir, { compact: true }), onClick: (p) => (location.hash = `#/pais/${p.id}`) });
      // correlação de Pearson (e de Spearman) sobre os pontos visíveis
      const xs = pts.map((p) => (state.logX && p.x > 0 ? Math.log10(p.x) : p.x)), ys = pts.map((p) => (state.logY && p.y > 0 ? Math.log10(p.y) : p.y));
      const pear = corr(xs, ys);
      const rank = (a) => { const s = a.map((v, i) => [v, i]).sort((p, q) => p[0] - q[0]); const r = []; s.forEach(([, i], k) => (r[i] = k)); return r; };
      const spear = corr(rank(pts.map((p) => p.x)), rank(pts.map((p) => p.y)));
      $('#note').innerHTML = `${pts.length} territórios com os dois indicadores. Correlação de Pearson${state.logX || state.logY ? ' (sobre eixos em log)' : ''}: <b>${num(pear, 3)}</b> · Spearman (postos): <b>${num(spear, 3)}</b>. Correlação não implica causalidade. As cores são agrupadas por ${state.color === 'hdi' ? 'faixa de IDH' : 'continente'} — passe o mouse para identificar cada ponto.`;
      csvRows = [['ISO3', 'Território', ix.name, iy.name, ir.name], ...pts.map((p) => [p.id, p.label, p.x, p.y, p.r])];
    }
    $('#src').innerHTML = sourceNote(srcs.filter(Boolean));
  }
  build();
}

function corr(a, b) {
  const n = a.length;
  if (n < 3) return NaN;
  const ma = d3.mean(a), mb = d3.mean(b);
  let sab = 0, saa = 0, sbb = 0;
  for (let i = 0; i < n; i++) { const da = a[i] - ma, db = b[i] - mb; sab += da * db; saa += da * da; sbb += db * db; }
  return sab / Math.sqrt(saa * sbb);
}
