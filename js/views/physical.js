// Geografia física: montanhas, rios, lagos, bacias, regiões (desertos, planícies…), oceanos e mares, vulcões, extremos
import { store, norm } from '../core/store.js';
import { num, esc, compact } from '../core/format.js';
import { entLink, sourceNote, downloadCSV, kpi } from '../core/ui.js';
import { WorldMap, topoOverlay, pointsOverlay, categoricalLegend } from '../components/worldmap.js';
import { barChart, pieChart } from '../components/charts.js';
import { setParams } from '../main.js';

const TABS = { montanhas: '⛰️ Montanhas e altitudes', extremos: '📐 Extremos por país', rios: '🌊 Rios', lagos: '💧 Lagos', bacias: '🗺️ Bacias hidrográficas', regioes: '🏜️ Desertos, cordilheiras, planícies…', oceanos: '🌐 Oceanos e mares', vulcoes: '🌋 Vulcões e riscos', clima: '🌡️ Climas' };
const CLS_PT = { 'Range/mtn': 'Cordilheira/serra', Desert: 'Deserto', Plateau: 'Planalto', Plain: 'Planície', Basin: 'Bacia', 'Island group': 'Arquipélago', Island: 'Ilha', 'Pen/cape': 'Península/cabo', Peninsula: 'Península', Geoarea: 'Área geográfica', Coast: 'Costa', Delta: 'Delta', Valley: 'Vale', Lowland: 'Planície baixa', Tundra: 'Tundra', Isthmus: 'Istmo', Foothills: 'Contraforte', Gorge: 'Desfiladeiro', Wetlands: 'Área úmida', Lake: 'Lago', ocean: 'Oceano', sea: 'Mar', gulf: 'Golfo', bay: 'Baía', strait: 'Estreito', channel: 'Canal', river: 'Estuário/rio', reef: 'Recife', sound: 'Braço de mar', mountain: 'Montanha', 'spot elevation': 'Ponto cotado', depression: 'Depressão', plateau: 'Planalto', pass: 'Passo', cape: 'Cabo' };
const pt = (c) => CLS_PT[c] || c;

export async function render(el, { params }) {
  el.dataset.title = 'Geografia física';
  const tab = TABS[params.tab] ? params.tab : 'montanhas';
  el.innerHTML = `<div class="page-head"><div><h1>Geografia física</h1><p>Relevo, hidrografia, regiões naturais, oceanos, mares, vulcões e climas — com dados do Natural Earth e do CIA World Factbook.</p></div></div>
    <div class="tabs" id="tabs">${Object.entries(TABS).map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${v}</button>`).join('')}</div><div id="body"></div>`;
  el.querySelector('#tabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) location.hash = `#/fisica?tab=${b.dataset.t}`; };
  const body = el.querySelector('#body');
  const q0 = params.q || '';
  await ({ montanhas, extremos, rios, lagos, bacias, regioes, oceanos, vulcoes, clima }[tab])(body, q0);
}

function searchBox(id, val) { return `<label class="field" style="min-width:260px"><span>Buscar</span><input type="search" id="${id}" value="${esc(val)}"></label>`; }

async function montanhas(b, q0) {
  const p = await store.points('peaks');
  const rows = p.data.map((r) => ({ name: r[0], en: r[1], cls: r[2], elev: r[3], lat: r[4], lon: r[5], region: r[6], rank: r[7] }));
  b.innerHTML = `<div class="controls">${searchBox('q', q0)}<label class="field"><span>Tipo</span><select id="cls"><option value="">Todos</option>${[...new Set(rows.map((r) => r.cls))].map((c) => `<option value="${c}">${pt(c)}</option>`).join('')}</select></label><label class="field"><span>Região</span><select id="reg"><option value="">Todas</option>${[...new Set(rows.map((r) => r.region).filter(Boolean))].sort().map((c) => `<option>${c}</option>`).join('')}</select></label><label class="field"><span>Ordem</span><select id="ord"><option value="desc">Mais altas</option><option value="asc">Mais baixas</option></select></label><button class="btn" id="csv">⬇ CSV</button></div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3>Altitudes</h3><div id="bars"></div></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>${sourceNote(['naturalearth'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 420, graticule: true, projection: 'naturalEarth' });
  map.setTooltip(() => null);
  let list = [];
  const draw = () => {
    const q = norm(b.querySelector('#q').value), cls = b.querySelector('#cls').value, reg = b.querySelector('#reg').value, ord = b.querySelector('#ord').value;
    list = rows.filter((r) => r.elev != null && (!q || norm(r.name + ' ' + r.en).includes(q)) && (!cls || r.cls === cls) && (!reg || r.region === reg)).sort((a, c) => (ord === 'desc' ? c.elev - a.elev : a.elev - c.elev));
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>#</th><th>Nome</th><th>Tipo</th><th class="num">Altitude (m)</th><th>Região</th><th>Coordenadas</th></tr></thead><tbody>${list.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(r.name)}${r.en !== r.name ? `<span class="cell-sub">${esc(r.en)}</span>` : ''}</td><td>${pt(r.cls)}</td><td class="num">${num(r.elev, 0)}</td><td>${esc(r.region || '—')}</td><td class="tiny">${num(r.lat, 2)}, ${num(r.lon, 2)}</td></tr>`).join('')}</tbody>`;
    barChart(b.querySelector('#bars'), list.slice(0, 20).map((r, i) => ({ id: r.name + i, label: r.name, value: r.elev })), { format: (v) => num(v, 0) + ' m' });
    map.clearOverlays();
    map.addOverlay('p', pointsOverlay(list, { lat: (r) => r.lat, lon: (r) => r.lon, r: (r) => (r.elev > 0 ? 1.5 + (r.elev / 8849) * 4 : 2.5), fill: (r) => (r.elev < 0 ? 'var(--s1)' : r.cls === 'mountain' ? '#c0392b' : 'var(--s4)'), tooltip: (r) => `<div class="t-title">${esc(r.name)}</div><div class="t-val">${num(r.elev, 0)} m</div><div class="t-sub">${pt(r.cls)} · ${esc(r.region || '')}</div>` }));
  };
  for (const id of ['q', 'cls', 'reg', 'ord']) b.querySelector('#' + id).addEventListener(id === 'q' ? 'input' : 'change', draw);
  b.querySelector('#csv').onclick = () => downloadCSV('atlas-altitudes', [['Nome', 'Nome (inglês)', 'Tipo', 'Altitude m', 'Região', 'Latitude', 'Longitude'], ...list.map((r) => [r.name, r.en, r.cls, r.elev, r.region, r.lat, r.lon])]);
  draw();
}

async function extremos(b) {
  const rows = store.entities.filter((e) => store.num('elev_max', e.id) != null).map((e) => ({ id: e.id, hi: e.highPoint, hiV: store.num('elev_max', e.id), lo: e.lowPoint, loV: store.num('elev_min', e.id), mean: store.num('elev_mean', e.id), range: store.num('relief_range', e.id) }));
  b.innerHTML = `<div class="grid g2"><div class="card"><h3>Pontos culminantes mais altos (por país)</h3><div id="hi"></div></div><div class="card"><h3>Pontos mais baixos (abaixo do nível do mar)</h3><div id="lo"></div></div>
    <div class="card spanall"><h3>Extremos de altitude por território</h3><div class="table-wrap"><table class="data" id="tbl"></table></div></div></div>${sourceNote(['factbook', 'calc'])}`;
  barChart(b.querySelector('#hi'), rows.slice().sort((a, c) => c.hiV - a.hiV).slice(0, 15).map((r) => ({ id: r.id, label: `${store.name(r.id)} — ${r.hi}`, value: r.hiV })), { format: (v) => num(v, 0) + ' m', onClick: (d) => (location.hash = `#/pais/${d.id}`) });
  barChart(b.querySelector('#lo'), rows.filter((r) => r.loV < 0).sort((a, c) => a.loV - c.loV).slice(0, 15).map((r) => ({ id: r.id, label: `${store.name(r.id)} — ${r.lo}`, value: r.loV })), { format: (v) => num(v, 0) + ' m', onClick: (d) => (location.hash = `#/pais/${d.id}`) });
  b.querySelector('#tbl').innerHTML = `<thead><tr><th>Território</th><th>Ponto mais alto</th><th class="num">m</th><th>Ponto mais baixo</th><th class="num">m</th><th class="num">Altitude média</th><th class="num">Amplitude</th></tr></thead><tbody>${rows.sort((a, c) => c.hiV - a.hiV).map((r) => `<tr><td>${entLink(r.id)}</td><td>${esc(r.hi || '—')}</td><td class="num">${num(r.hiV, 0)}</td><td>${esc(r.lo || '—')}</td><td class="num">${num(r.loV, 0)}</td><td class="num">${r.mean != null ? num(r.mean, 0) : '—'}</td><td class="num">${r.range != null ? num(r.range, 0) : '—'}</td></tr>`).join('')}</tbody>`;
}

async function hydroList(b, q0, { list, key, unit, title, note, src, extra }) {
  b.innerHTML = `<div class="controls">${searchBox('q', q0)}<label class="field"><span>País</span><select id="pais"><option value="">Todos</option>${store.entities.slice().sort((a, c) => a.name.localeCompare(c.name, 'pt')).map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label><label class="field"><span>Ordem</span><select id="ord"><option value="desc">Maior → menor</option><option value="asc">Menor → maior</option></select></label></div>
    <div class="notice mb">${note}</div>
    <div class="grid g2"><div class="card"><h3>${title}</h3><div id="bars"></div></div><div class="card" style="padding:8px"><div id="map"></div></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>${sourceNote(src)}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 380, graticule: false });
  if (extra) await extra(map);
  const draw = () => {
    const q = norm(b.querySelector('#q').value), pais = b.querySelector('#pais').value, ord = b.querySelector('#ord').value;
    const L = list.filter((r) => (!q || norm(r.name + ' ' + (r.aliases || []).join(' ')).includes(q)) && (!pais || (Array.isArray(r.countries) ? r.countries.includes(pais) : r.countries[pais]))).sort((a, c) => (ord === 'desc' ? c[key] - a[key] : a[key] - c[key]));
    const cs = (r) => (Array.isArray(r.countries) ? r.countries : Object.keys(r.countries));
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>#</th><th>Nome (original)</th><th class="num">${unit}</th>${L[0]?.drainage !== undefined ? '<th>Vertente</th>' : ''}${L[0]?.kind !== undefined ? '<th>Água</th>' : ''}<th>Países</th></tr></thead><tbody>${L.map((r, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(r.name)}${r.aliases ? `<span class="cell-sub">também: ${esc(r.aliases.join(' · '))}</span>` : ''}</td><td class="num">${num(r[key], 0)}</td>${r.drainage !== undefined ? `<td>${esc(r.drainage)}</td>` : ''}${r.kind !== undefined ? `<td>${r.kind}</td>` : ''}<td style="white-space:normal">${cs(r).map((c) => `${entLink(c)}${!Array.isArray(r.countries) && r.countries[c] !== 'atravessa' ? ` <span class="tiny">(${r.countries[c]})</span>` : ''}`).join(', ')}</td></tr>`).join('')}</tbody>`;
    barChart(b.querySelector('#bars'), L.slice(0, 20).map((r, i) => ({ id: r.name + i, label: r.name, value: r[key], sub: cs(r).map((c) => store.name(c)).join(', ') })), { format: (v) => num(v, 0) + ' ' + unit });
    const all = new Set(L.slice(0, 1).flatMap(cs));
    const counts = {};
    L.forEach((r) => cs(r).forEach((c) => (counts[c] = (counts[c] || 0) + 1)));
    map.setFill((id) => (all.has(id) ? 'var(--s2)' : counts[id] ? 'var(--s1)' : null), categoricalLegend([{ label: `Países de: ${L[0]?.name || '—'}`, color: 'var(--s2)' }, { label: 'Outros países com itens na lista', color: 'var(--s1)' }]));
    map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div>${counts[id] || 0} itens na lista</div>`);
  };
  for (const id of ['q', 'pais', 'ord']) b.querySelector('#' + id).addEventListener(id === 'q' ? 'input' : 'change', draw);
  draw();
}

async function rios(b, q0) {
  const list = await store.list('rivers');
  await hydroList(b, q0, { list, key: 'length', unit: 'km', title: 'Maiores rios (comprimento)', src: ['factbook', 'naturalearth'], note: `${list.length} grandes rios listados no campo “Major rivers (by length in km)” do CIA World Factbook. O comprimento é o informado pela fonte (os valores variam entre fontes conforme o critério de medição). Entre parênteses: nascente/foz quando indicadas.`, extra: async (m) => m.addOverlay('r', topoOverlay(await store.layer('rivers'), 'rivers', { stroke: '#3d8fd6', width: 0.9 })) });
}
async function lagos(b, q0) {
  const list = await store.list('lakes');
  await hydroList(b, q0, { list, key: 'area', unit: 'km²', title: 'Maiores lagos (área)', src: ['factbook', 'naturalearth'], note: `${list.length} lagos listados no campo “Major lakes (area sq km)” do Factbook, com classificação de água doce/salgada.`, extra: async (m) => m.addOverlay('l', topoOverlay(await store.layer('lakes'), 'lakes', { fill: '#3d8fd6', opacity: 0.9 })) });
}
async function bacias(b, q0) {
  const list = await store.list('watersheds');
  await hydroList(b, q0, { list, key: 'area', unit: 'km²', title: 'Maiores bacias hidrográficas (área)', src: ['factbook'], note: `${list.length} bacias hidrográficas do campo “Major watersheds (area sq km)” do Factbook, agrupadas pela vertente oceânica de drenagem (ou bacia endorreica, “Internal”).` });
}

async function regioes(b, q0) {
  const t = await store.layer('regions');
  const fc = topojson.feature(t, t.objects.regions);
  const classes = [...new Set(fc.features.map((f) => f.properties.cls))];
  const C = { Desert: '#d9b26f', 'Range/mtn': '#8b6d4f', Plateau: '#b08d6a', Plain: '#9fc27a', Basin: '#7fae8f', Tundra: '#b9c9c9', Wetlands: '#6fa58b' };
  b.innerHTML = `<div class="controls">${searchBox('q', q0)}<label class="field"><span>Tipo</span><select id="cls"><option value="">Todos</option>${classes.map((c) => `<option value="${c}">${pt(c)}</option>`).join('')}</select></label></div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3>Tipos de feição</h3><div id="pie"></div></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>${sourceNote(['naturalearth', 'calc'])}<p class="tiny">Áreas calculadas a partir da geometria Natural Earth 1:50m (aproximadas; limites de regiões naturais são convencionais).</p>`;
  fc.features.forEach((f) => (f.properties.area = d3.geoArea(f) * 6371 ** 2));
  const map = new WorldMap(b.querySelector('#map'), { height: 440, graticule: false });
  map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div>`);
  const counts = {};
  fc.features.forEach((f) => (counts[f.properties.cls] = (counts[f.properties.cls] || 0) + 1));
  pieChart(b.querySelector('#pie'), Object.entries(counts).map(([k, v]) => ({ label: pt(k), value: v })), { format: (v) => num(v, 0) });
  const draw = () => {
    const q = norm(b.querySelector('#q').value), cls = b.querySelector('#cls').value;
    const L = fc.features.filter((f) => (!cls || f.properties.cls === cls) && (!q || norm(f.properties.name + ' ' + f.properties.name_en).includes(q))).sort((a, c) => c.properties.area - a.properties.area);
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>#</th><th>Nome</th><th>Tipo</th><th>Região</th><th class="num">Área calc. (km²)</th></tr></thead><tbody>${L.map((f, i) => `<tr><td class="rank">${i + 1}</td><td>${esc(f.properties.name)}${f.properties.name_en !== f.properties.name ? `<span class="cell-sub">${esc(f.properties.name_en)}</span>` : ''}</td><td>${pt(f.properties.cls)}</td><td>${esc(f.properties.region || '—')}</td><td class="num">${num(f.properties.area, 0)}</td></tr>`).join('')}</tbody>`;
    map.clearOverlays();
    map.addOverlay('reg', (g, path) => {
      g.selectAll('path').data(L).join('path').attr('d', path).attr('fill', (f) => C[f.properties.cls] || 'var(--s7)').attr('fill-opacity', 0.55).attr('stroke', (f) => C[f.properties.cls] || 'var(--s7)').style('vector-effect', 'non-scaling-stroke')
        .on('mousemove', (ev, f) => import('../core/ui.js').then((u) => u.showTip(`<div class="t-title">${esc(f.properties.name)}</div><div>${pt(f.properties.cls)}</div><div class="t-sub">${num(f.properties.area, 0)} km² (calc.)</div>`, ev)))
        .on('mouseleave', () => import('../core/ui.js').then((u) => u.hideTip()));
    });
  };
  b.querySelector('#q').oninput = draw; b.querySelector('#cls').onchange = draw;
  draw();
}

async function oceanos(b, q0) {
  const [oc, t] = await Promise.all([store.list('oceans'), store.layer('marine')]);
  const fc = topojson.feature(t, t.objects.marine);
  b.innerHTML = `<div class="grid g2">${oc.sort((a, c) => (c.area || 0) - (a.area || 0)).map((o) => `<div class="card"><h3>${esc(o.namePt)}</h3><div class="kv">
      <div>Área</div><div>${o.area ? num(o.area, 0) + ' km²' : '—'}</div><div>Litoral</div><div>${o.coastline ? num(o.coastline, 0) + ' km' : '—'}</div>
      <div>Ponto mais profundo</div><div>${esc(o.deepest || '—')}</div><div>Profundidade média</div><div>${esc(o.meanDepth || '—')}</div><div>Volume</div><div>${esc(o.volume || '—')}${o.volumePct ? ` (${esc(o.volumePct)})` : ''}</div>
      <div>Correntes</div><div>${esc(o.currents || '—')}</div><div>Recursos</div><div>${esc(o.resources || '—')}</div><div>Riscos</div><div>${esc(o.hazards || '—')}</div></div></div>`).join('')}
    <div class="card"><h3>Área dos oceanos</h3><div id="ocBars"></div></div></div>
    <div class="card mt"><div class="card-head"><h3>Mares, golfos, baías e estreitos (${fc.features.length})</h3>${searchBox('q', q0)}</div><div class="grid g2"><div id="map"></div><div class="table-wrap" style="max-height:440px"><table class="data" id="tbl"></table></div></div></div>
    ${sourceNote(['factbook', 'naturalearth', 'calc'])}<p class="tiny">Áreas de mares calculadas a partir dos polígonos Natural Earth 1:50m (limites convencionais, aproximados). Textos dos oceanos no original do Factbook (inglês).</p>`;
  barChart(b.querySelector('#ocBars'), oc.filter((o) => o.area).map((o) => ({ id: o.gec, label: o.namePt, value: o.area })), { format: (v) => compact(v) + ' km²' });
  fc.features.forEach((f) => (f.properties.area = d3.geoArea(f) * 6371 ** 2));
  const map = new WorldMap(b.querySelector('#map'), { height: 440, graticule: true });
  map.setTooltip(() => null);
  const draw = () => {
    const q = norm(b.querySelector('#q').value);
    const L = fc.features.filter((f) => !q || norm(f.properties.name + ' ' + f.properties.name_en).includes(q)).sort((a, c) => c.properties.area - a.properties.area);
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>Nome</th><th>Tipo</th><th class="num">Área calc. (km²)</th></tr></thead><tbody>${L.map((f) => `<tr><td>${esc(f.properties.name)}</td><td>${pt(f.properties.cls)}</td><td class="num">${num(f.properties.area, 0)}</td></tr>`).join('')}</tbody>`;
    map.clearOverlays();
    map.addOverlay('m', (g, path) => g.selectAll('path').data(L).join('path').attr('d', path).attr('fill', 'var(--s1)').attr('fill-opacity', 0.35).attr('stroke', 'var(--s1)').style('vector-effect', 'non-scaling-stroke')
      .on('mousemove', (ev, f) => import('../core/ui.js').then((u) => u.showTip(`<div class="t-title">${esc(f.properties.name)}</div><div>${pt(f.properties.cls)} · ${num(f.properties.area, 0)} km²</div>`, ev)))
      .on('mouseleave', () => import('../core/ui.js').then((u) => u.hideTip())));
  };
  b.querySelector('#q').oninput = draw;
  draw();
}

async function vulcoes(b) {
  const v = await store.list('volcanism');
  const ids = new Set(v.map((x) => x.id));
  b.innerHTML = `<div class="notice mb">Esta versão não traz um catálogo global de vulcões individuais (como o do Smithsonian Global Volcanism Program). Abaixo estão os ${v.length} territórios cujo campo “Natural hazards” do Factbook menciona vulcanismo, com o texto da fonte (inglês), e os riscos naturais de todos os países na ficha de cada um.</div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card" style="max-height:480px;overflow:auto"><div id="list"></div></div></div>${sourceNote(['factbook'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 460, fill: (id) => (ids.has(id) ? '#c0392b' : 'var(--map-land)'), onClick: (id) => (location.hash = `#/pais/${id}`) });
  map.setLegend(categoricalLegend([{ label: 'Factbook menciona vulcanismo', color: '#c0392b' }]));
  b.querySelector('#list').innerHTML = v.sort((a, c) => store.name(a.id).localeCompare(store.name(c.id), 'pt')).map((x) => `<div class="ind-row" style="display:block"><div><b>${entLink(x.id)}</b></div><div class="tiny" style="white-space:pre-line">${esc(x.text)}</div></div>`).join('');
}

async function clima(b) {
  const groups = {};
  store.entities.forEach((e) => { if (e.climateClass) (groups[e.climateClass] ??= []).push(e.id); });
  b.innerHTML = `<div class="notice mb">Classes climáticas simplificadas, derivadas automaticamente por palavras-chave do texto “Climate” do CIA World Factbook. Servem para exploração; para análise climática rigorosa use a classificação de Köppen-Geiger. Veja o texto original na ficha de cada país (aba Geografia).</div>
    <div class="grid g2"><div class="card"><h3>Territórios por classe</h3><div id="pie"></div></div><div class="card"><a class="btn" href="#/mapas?modo=climatico">Ver mapa climático →</a><div class="mt">${Object.entries(groups).sort((a, c) => c[1].length - a[1].length).map(([k, arr]) => `<h4>${esc(k)} (${arr.length})</h4><div class="tiny">${arr.map((id) => entLink(id, false)).join(', ')}</div>`).join('')}</div></div></div>${sourceNote(['factbook'])}`;
  pieChart(b.querySelector('#pie'), Object.entries(groups).map(([k, v]) => ({ label: k, value: v.length })), { format: (v) => num(v, 0) });
}
