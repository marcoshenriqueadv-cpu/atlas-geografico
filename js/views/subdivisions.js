// Subdivisões administrativas de 1º nível (estados, províncias, regiões, departamentos…)
import { store, norm } from '../core/store.js';
import { num, esc, compact } from '../core/format.js';
import { flag, downloadCSV, sourceNote, entLink, kpi, $$ } from '../core/ui.js';
import { WorldMap, colorScale, categoricalLegend } from '../components/worldmap.js';
import { barChart, pieChart, color } from '../components/charts.js';
import { setParams } from '../main.js';

const F = { id: 0, name: 1, name_pt: 2, type: 3, type_en: 4, iso: 5, region: 6, area: 7, lat: 8, lon: 9, wd: 10 };

export async function render(el, { parts, params }) {
  const idx = await store.admin1Index();
  const iso = parts[0];
  if (!iso || !idx.data[iso]) return overview(el, idx, params);
  const e = store.ent[iso];
  el.dataset.title = `Subdivisões — ${e?.name || iso}`;
  const rows = idx.data[iso];
  const topo = await store.admin1(iso);
  const fc = topojson.feature(topo, topo.objects.admin1);
  fc.features.forEach((f) => (f.id = f.properties.id));
  const byId = Object.fromEntries(rows.map((r) => [r[F.id], r]));
  const types = {};
  rows.forEach((r) => { const t = r[F.type] || r[F.type_en] || 'Subdivisão'; types[t] = (types[t] || 0) + 1; });
  const regions = [...new Set(rows.map((r) => r[F.region]).filter(Boolean))];
  let selected = params.sel ? params.sel.split(',') : [];
  let mode = params.cor || 'area';
  const totalArea = rows.reduce((s, r) => s + (r[F.area] || 0), 0);

  el.innerHTML = `<div class="page-head"><div><h1>${flag(e, 'md')} Subdivisões — ${esc(e?.name || iso)}</h1><p>${rows.length} subdivisões de 1º nível (${Object.entries(types).map(([t, n]) => `${n} ${esc(t)}`).join(', ')}). Clique no mapa ou na tabela para selecionar e comparar.</p></div>
      <div class="row"><a class="btn" href="#/subdivisoes">← Todos os países</a><a class="btn" href="#/pais/${iso}">Ficha do país</a></div></div>
    <div class="notice mb">Geometria e atributos: Natural Earth 1:10m (admin-1). <b>Área calculada</b> a partir da geometria (aproximação; pode diferir da área oficial). População e outros dados estatísticos por subdivisão <b>não estão disponíveis nesta versão</b>; a estrutura está pronta para recebê-los (ver README).</div>
    <div class="grid g4 mb">${kpi('Subdivisões', rows.length)}${kpi('Tipos', Object.keys(types).length)}${kpi('Maior (área calc.)', esc(maxBy(rows, F.area)?.[F.name] || '—'), compact(maxBy(rows, F.area)?.[F.area]) + ' km²')}${kpi('Menor (área calc.)', esc(minBy(rows, F.area)?.[F.name] || '—'), num(minBy(rows, F.area)?.[F.area], 0) + ' km²')}</div>
    <div class="controls"><label class="field"><span>Colorir por</span><select id="cor"><option value="area">Área calculada</option><option value="type">Tipo de subdivisão</option>${regions.length ? '<option value="region">Região</option>' : ''}</select></label>
      <label class="field"><span>Buscar</span><input type="search" id="q" placeholder="Nome ou código"></label><button class="btn" id="clear">Limpar seleção</button><button class="btn" id="csv">⬇ CSV</button></div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div>
      <div class="card"><h3>Seleção / comparação</h3><div id="cmp"><p class="muted">Clique em subdivisões no mapa ou na tabela para compará-las.</p></div></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>
    <div class="grid g2 mt"><div class="card"><h3>Área por subdivisão (calculada)</h3><div id="bars"></div></div><div class="card"><h3>${regions.length ? 'Área por região' : 'Tipos de subdivisão'}</h3><div id="pie"></div></div></div>
    ${sourceNote(['naturalearth', 'calc'])}`;
  const $ = (s) => el.querySelector(s);
  $('#cor').value = mode;
  const map = new WorldMap($('#map'), { height: 520, features: fc.features, graticule: false, projection: 'naturalEarth',
    onClick: (id) => toggle(id),
    tooltip: (id) => { const r = byId[id]; return r ? `<div class="t-title">${esc(r[F.name_pt] || r[F.name])}</div><div>${esc(r[F.type] || '')}${r[F.type_en] && r[F.type_en] !== r[F.type] ? ` (${esc(r[F.type_en])})` : ''}</div><div class="t-val">${num(r[F.area], 0)} km²</div><div class="t-sub">${r[F.iso] || ''}${r[F.region] ? ' · ' + esc(r[F.region]) : ''} · área calculada</div>` : ''; } });
  map.fitFeatures(fc);
  map.setSelected(selected);

  function paint() {
    if (mode === 'area') {
      const sc = colorScale(rows.map((r) => r[F.area]), { mode: 'quantile' });
      map.setFill((id) => (byId[id] ? sc.color(byId[id][F.area]) : null), sc.legend, 'Área calculada (km²)');
    } else {
      const key = mode === 'type' ? F.type : F.region;
      const groups = [...new Set(rows.map((r) => r[key] || '—'))];
      const cm = Object.fromEntries(groups.map((g, i) => [g, i < 8 ? color(i) : 'var(--text-muted)']));
      map.setFill((id) => cm[byId[id]?.[key] || '—'], categoricalLegend(groups.slice(0, 16).map((g) => ({ label: g, color: cm[g] }))), mode === 'type' ? 'Tipo' : 'Região');
    }
  }
  function toggle(id) {
    selected = selected.includes(id) ? selected.filter((x) => x !== id) : [...selected, id];
    map.setSelected(selected);
    drawCmp();
    drawTable();
    setParams({ sel: selected.join(','), cor: mode !== 'area' && mode });
  }
  function drawCmp() {
    const sel = selected.map((id) => byId[id]).filter(Boolean);
    if (!sel.length) { $('#cmp').innerHTML = '<p class="muted">Clique em subdivisões no mapa ou na tabela para compará-las.</p>'; return; }
    const base = sel[0][F.area];
    $('#cmp').innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th>Subdivisão</th><th>Tipo</th><th class="num">Área (km²)</th><th class="num">% do país</th><th class="num">vs. 1ª</th></tr></thead><tbody>
      ${sel.map((r, i) => `<tr><td>${esc(r[F.name_pt] || r[F.name])}<span class="cell-sub">${r[F.iso] || ''}</span></td><td>${esc(r[F.type] || '—')}</td><td class="num">${num(r[F.area], 0)}</td><td class="num">${num((r[F.area] / totalArea) * 100, 2)}%</td><td class="num">${i ? (r[F.area] >= base ? '+' : '') + num(((r[F.area] - base) / base) * 100, 1) + '%' : '—'}</td></tr>`).join('')}
      </tbody></table></div><div id="cmpBars" class="mt"></div>`;
    barChart($('#cmpBars'), sel.map((r) => ({ id: r[F.id], label: r[F.name_pt] || r[F.name], value: r[F.area] })), { format: (v) => num(v, 0) + ' km²' });
  }
  let sortK = F.area, dir = -1;
  function drawTable() {
    const q = norm($('#q').value);
    const list = rows.filter((r) => !q || norm(r[F.name] + ' ' + (r[F.name_pt] || '') + ' ' + (r[F.iso] || '')).includes(q)).sort((a, b) => {
      const va = a[sortK], vb = b[sortK];
      if (typeof va === 'number' || typeof vb === 'number') return ((va ?? -1) - (vb ?? -1)) * dir;
      return String(va ?? '').localeCompare(String(vb ?? ''), 'pt') * dir;
    });
    const th = (k, l, n) => `<th data-k="${k}" class="${n ? 'num' : ''}${sortK === k ? ' sorted' : ''}" data-dir="${dir > 0 ? '▲' : '▼'}">${l}</th>`;
    $('#tbl').innerHTML = `<thead><tr><th></th>${th(F.name, 'Nome')}${th(F.type, 'Tipo')}${th(F.iso, 'ISO 3166-2')}${th(F.region, 'Região')}${th(F.area, 'Área calc. (km²)', 1)}<th class="num">% do país</th><th>Coordenadas</th></tr></thead><tbody>
      ${list.map((r) => `<tr data-id="${r[F.id]}" style="cursor:pointer${selected.includes(r[F.id]) ? ';background:var(--accent-soft)' : ''}"><td>${selected.includes(r[F.id]) ? '✔' : ''}</td><td>${esc(r[F.name])}${r[F.name_pt] ? `<span class="cell-sub">${esc(r[F.name_pt])}</span>` : ''}</td><td>${esc(r[F.type] || '—')}</td><td>${r[F.iso] || '—'}</td><td>${esc(r[F.region] || '—')}</td><td class="num">${num(r[F.area], 0)}</td><td class="num">${num((r[F.area] / totalArea) * 100, 2)}%</td><td class="tiny">${r[F.lat] != null ? `${num(r[F.lat], 2)}, ${num(r[F.lon], 2)}` : '—'}</td></tr>`).join('')}</tbody>`;
  }
  $('#tbl').addEventListener('click', (ev) => {
    const th = ev.target.closest('th[data-k]');
    if (th) { const k = +th.dataset.k; dir = sortK === k ? -dir : k === F.area ? -1 : 1; sortK = k; drawTable(); return; }
    const tr = ev.target.closest('tr[data-id]');
    if (tr) toggle(tr.dataset.id);
  });
  $('#q').oninput = drawTable;
  $('#cor').onchange = () => { mode = $('#cor').value; paint(); setParams({ sel: selected.join(','), cor: mode !== 'area' && mode }); };
  $('#clear').onclick = () => { selected = []; map.setSelected([]); drawCmp(); drawTable(); setParams({}); };
  $('#csv').onclick = () => downloadCSV(`subdivisoes-${iso}`, [['Código NE', 'Nome', 'Nome PT', 'Tipo', 'Tipo (inglês)', 'ISO 3166-2', 'Região', 'Área calculada km²', 'Latitude', 'Longitude', 'Wikidata'], ...rows]);
  paint(); drawCmp(); drawTable();
  const sorted = [...rows].sort((a, b) => b[F.area] - a[F.area]);
  barChart($('#bars'), sorted.slice(0, 25).map((r) => ({ id: r[F.id], label: r[F.name_pt] || r[F.name], value: r[F.area] })), { format: (v) => compact(v) + ' km²', onClick: (d) => toggle(d.id) });
  if (regions.length) { const ag = {}; rows.forEach((r) => { if (r[F.region]) ag[r[F.region]] = (ag[r[F.region]] || 0) + r[F.area]; }); pieChart($('#pie'), Object.entries(ag).map(([label, value]) => ({ label, value })), { format: (v) => compact(v) + ' km²' }); }
  else pieChart($('#pie'), Object.entries(types).map(([label, value]) => ({ label, value })), { format: (v) => num(v, 0) });
}

const maxBy = (rows, k) => rows.reduce((m, r) => (!m || r[k] > m[k] ? r : m), null);
const minBy = (rows, k) => rows.reduce((m, r) => (!m || r[k] < m[k] ? r : m), null);

function overview(el, idx, params) {
  el.dataset.title = 'Estados e províncias';
  const all = [];
  for (const [iso, rows] of Object.entries(idx.data)) for (const r of rows) all.push([iso, ...r]);
  const counts = Object.entries(idx.data).map(([iso, rows]) => ({ iso, n: rows.length })).filter((x) => store.ent[x.iso]).sort((a, b) => b.n - a.n);
  el.innerHTML = `<div class="page-head"><div><h1>Estados, províncias e regiões</h1><p>${all.length.toLocaleString('pt-BR')} subdivisões administrativas de 1º nível em ${counts.length} países e territórios (Natural Earth admin-1). Escolha um país para ver o mapa, ou pesquise e compare subdivisões do mundo inteiro.</p></div></div>
    <div class="controls"><label class="field"><span>Abrir país</span><select id="go"><option value="">Escolha…</option>${counts.slice().sort((a, b) => store.name(a.iso).localeCompare(store.name(b.iso), 'pt')).map((c) => `<option value="${c.iso}">${esc(store.name(c.iso))} (${c.n})</option>`).join('')}</select></label>
      <label class="field" style="min-width:280px"><span>Pesquisar subdivisão no mundo</span><input type="search" id="q" placeholder="Ex.: Minas Gerais, Bavaria, Ontario…"></label>
      <label class="field"><span>Continente</span><select id="cont"><option value="">Todos</option>${store.continents().map((c) => `<option>${c}</option>`).join('')}</select></label></div>
    <div class="grid g2"><div class="card"><h3>Maiores subdivisões do mundo (área calculada)</h3><div id="big"></div></div>
      <div class="card"><h3>Países com mais subdivisões de 1º nível</h3><div id="cnt"></div></div>
      <div class="card spanall"><h3 id="resT">Resultados</h3><div class="table-wrap"><table class="data" id="res"></table></div></div></div>
    ${sourceNote(['naturalearth', 'calc'])}`;
  const $ = (s) => el.querySelector(s);
  $('#go').onchange = () => { if ($('#go').value) location.hash = `#/subdivisoes/${$('#go').value}`; };
  const draw = () => {
    const q = norm($('#q').value), c = $('#cont').value;
    const list = all.filter((r) => (!c || store.ent[r[0]]?.continent === c) && (!q || norm(r[2] + ' ' + (r[3] || '') + ' ' + (r[6] || '')).includes(q))).sort((a, b) => b[8] - a[8]);
    $('#resT').textContent = `${list.length.toLocaleString('pt-BR')} subdivisões ${q ? `para “${$('#q').value}”` : ''}`;
    $('#res').innerHTML = `<thead><tr><th>#</th><th>Subdivisão</th><th>País</th><th>Tipo</th><th>ISO 3166-2</th><th class="num">Área calc. (km²)</th></tr></thead><tbody>${list.slice(0, 300).map((r, i) => `<tr><td class="rank">${i + 1}</td><td><a href="#/subdivisoes/${r[0]}?sel=${encodeURIComponent(r[1])}">${esc(r[3] || r[2])}</a></td><td>${entLink(r[0])}</td><td>${esc(r[4] || '—')}</td><td>${r[6] || '—'}</td><td class="num">${num(r[8], 0)}</td></tr>`).join('')}</tbody>`;
    barChart($('#big'), list.slice(0, 15).map((r) => ({ id: r[0] + r[1], label: `${r[3] || r[2]} (${store.ent[r[0]]?.iso2 || r[0]})`, value: r[8], iso: r[0], sid: r[1] })), { format: (v) => compact(v) + ' km²', onClick: (d) => (location.hash = `#/subdivisoes/${d.iso}?sel=${encodeURIComponent(d.sid)}`) });
  };
  $('#q').oninput = draw; $('#cont').onchange = draw;
  if (params.q) $('#q').value = params.q;
  barChart($('#cnt'), counts.slice(0, 15).map((c) => ({ id: c.iso, label: store.name(c.iso), value: c.n })), { format: (v) => num(v, 0), onClick: (d) => (location.hash = `#/subdivisoes/${d.id}`) });
  draw();
}
