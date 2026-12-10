// Cidades: maiores e menores, capitais, aglomerações urbanas, mapa de pontos
import { store, norm } from '../core/store.js';
import { num, esc, compact } from '../core/format.js';
import { flag, entLink, downloadCSV, sourceNote, kpi } from '../core/ui.js';
import { WorldMap, pointsOverlay } from '../components/worldmap.js';
import { barChart } from '../components/charts.js';
import { setParams } from '../main.js';

const CLS = { 'Admin-0 capital': 'Capital nacional', 'Admin-0 capital alt': 'Capital (sede alternativa)', 'Admin-1 capital': 'Capital regional', 'Admin-0 region capital': 'Capital de território', 'Admin-1 region capital': 'Capital regional', 'Populated place': 'Localidade', 'Scientific station': 'Estação científica', 'Meteorological Station': 'Estação meteorológica', 'Historic place': 'Lugar histórico' };

export async function render(el, { params }) {
  el.dataset.title = 'Cidades';
  const [pts, urban] = await Promise.all([store.points('cities'), store.list('urban-areas')]);
  const C = pts.data.map((r, i) => ({ i, name: r[0], c: r[1], adm1: r[2], lat: r[3], lon: r[4], pop: r[5], popMin: r[6], cls: r[7], cap: r[8], mega: r[9] }));
  const state = { q: params.q || '', pais: params.pais || '', cont: params.cont || '', order: params.ordem || 'desc', only: params.so || '', src: params.fonte || 'ne' };
  el.innerHTML = `<div class="page-head"><div><h1>Cidades do mundo</h1><p>${C.length.toLocaleString('pt-BR')} localidades do Natural Earth (com estimativas de população) e ${urban.length} grandes aglomerações urbanas do CIA World Factbook. Ordene do maior para o menor ou vice-versa, filtre por país ou continente.</p></div></div>
    <div class="tabs" id="tabs"><button data-s="ne">Cidades (Natural Earth)</button><button data-s="fb">Aglomerações urbanas (Factbook)</button></div>
    <div class="controls"><label class="field" style="min-width:220px"><span>Buscar cidade</span><input type="search" id="q" value="${esc(state.q)}"></label>
      <label class="field"><span>País</span><select id="pais"><option value="">Todos</option>${store.entities.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Continente</span><select id="cont"><option value="">Todos</option>${store.continents().map((c) => `<option>${c}</option>`).join('')}</select></label>
      <label class="field"><span>Ordem</span><select id="ord"><option value="desc">Mais populosas</option><option value="asc">Menos populosas</option><option value="name">Nome (A–Z)</option></select></label>
      <label class="field" id="onlyBox"><span>Tipo</span><select id="only"><option value="">Todas</option><option value="cap">Só capitais nacionais</option><option value="adm1">Só capitais regionais</option><option value="mega">Megacidades (≥ 10 mi)</option></select></label>
      <button class="btn" id="csv">⬇ CSV</button></div>
    <div class="grid g4 mb" id="kpis"></div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3 id="barT"></h3><div id="bars"></div></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>
    <div id="srcN"></div>`;
  const $ = (s) => el.querySelector(s);
  $('#pais').value = state.pais; $('#cont').value = state.cont; $('#ord').value = state.order; $('#only').value = state.only;
  const map = new WorldMap($('#map'), { height: 440, graticule: false, onClick: (id) => { state.pais = id; $('#pais').value = id; draw(); } });
  map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div class="t-sub">Clique para filtrar as cidades deste país</div>`);
  for (const k of ['q', 'pais', 'cont', 'ord', 'only']) $('#' + k).addEventListener(k === 'q' ? 'input' : 'change', () => { state.q = $('#q').value; state.pais = $('#pais').value; state.cont = $('#cont').value; state.order = $('#ord').value; state.only = $('#only').value; draw(); });
  $('#tabs').onclick = (ev) => { const b = ev.target.closest('[data-s]'); if (b) { state.src = b.dataset.s; draw(); } };
  let list = [];
  function draw() {
    setParams({ q: state.q, pais: state.pais, cont: state.cont, ordem: state.order !== 'desc' && state.order, so: state.only, fonte: state.src !== 'ne' && state.src });
    el.querySelectorAll('#tabs button').forEach((b) => b.classList.toggle('active', b.dataset.s === state.src));
    $('#onlyBox').hidden = state.src !== 'ne';
    const q = norm(state.q);
    if (state.src === 'ne') {
      list = C.filter((c) => (!q || norm(c.name).includes(q)) && (!state.pais || c.c === state.pais) && (!state.cont || store.ent[c.c]?.continent === state.cont)
        && (!state.only || (state.only === 'cap' && c.cap) || (state.only === 'adm1' && /Admin-1/.test(c.cls)) || (state.only === 'mega' && c.pop >= 1e7)));
    } else {
      list = urban.map((u) => ({ name: u.name, c: u.country, pop: u.pop, cap: u.capital, year: u.year })).filter((c) => (!q || norm(c.name).includes(q)) && (!state.pais || c.c === state.pais) && (!state.cont || store.ent[c.c]?.continent === state.cont));
    }
    if (state.order === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    else list.sort((a, b) => (state.order === 'desc' ? (b.pop || 0) - (a.pop || 0) : (a.pop ?? Infinity) - (b.pop ?? Infinity)));
    const withPop = list.filter((c) => c.pop);
    $('#kpis').innerHTML = kpi('Cidades na seleção', list.length.toLocaleString('pt-BR')) + kpi('Com população conhecida', withPop.length.toLocaleString('pt-BR')) + kpi('Maior', esc(withPop.slice().sort((a, b) => b.pop - a.pop)[0]?.name || '—'), withPop.length ? compact(Math.max(...withPop.map((c) => c.pop))) + ' hab.' : '') + kpi('Soma das populações', compact(withPop.reduce((s, c) => s + c.pop, 0)), 'áreas urbanas podem se sobrepor');
    $('#tbl').innerHTML = `<thead><tr><th>#</th><th>Cidade</th><th>País</th>${state.src === 'ne' ? '<th>Região (admin-1)</th><th>Categoria</th><th class="num">População (máx.)</th><th class="num">População (mín.)</th><th>Coord.</th>' : '<th class="num">População da aglomeração</th><th>Ano</th>'}</tr></thead><tbody>
      ${list.slice(0, 500).map((c, i) => `<tr><td class="rank">${i + 1}</td><td>${c.cap ? '★ ' : ''}${esc(c.name)}</td><td>${entLink(c.c)}</td>${state.src === 'ne' ? `<td>${esc(c.adm1 || '—')}</td><td class="tiny">${esc(CLS[c.cls] || c.cls)}</td><td class="num">${c.pop ? num(c.pop, 0) : '<span class="na">indisponível</span>'}</td><td class="num">${c.popMin ? num(c.popMin, 0) : '—'}</td><td class="tiny">${num(c.lat, 2)}, ${num(c.lon, 2)}</td>` : `<td class="num">${num(c.pop, 0)}</td><td>${c.year || '—'}</td>`}</tr>`).join('')}</tbody>`;
    if (list.length > 500) $('#tbl').insertAdjacentHTML('beforeend', `<tfoot><tr><td colspan="8" class="tiny">Mostrando 500 de ${list.length}. Use filtros ou exporte o CSV para ver todas.</td></tr></tfoot>`);
    $('#barT').textContent = state.order === 'asc' ? 'Menos populosas (com dado)' : 'Mais populosas';
    const bars = (state.order === 'asc' ? withPop.slice(0, 20) : withPop.slice().sort((a, b) => b.pop - a.pop).slice(0, 20));
    barChart($('#bars'), bars.map((c, i) => ({ id: c.name + i, label: `${c.name} (${store.ent[c.c]?.iso2 || c.c})`, value: c.pop })), { format: (v) => compact(v) });
    map.setFill((id) => (state.pais === id ? 'var(--s2)' : 'var(--map-land)'));
    if (state.pais && store.featById[state.pais]) map.zoomTo(state.pais);
    map.clearOverlays();
    if (state.src === 'ne') map.addOverlay('c', pointsOverlay(list.filter((c) => c.pop).slice(0, 2500), { lat: (c) => c.lat, lon: (c) => c.lon, r: (c) => Math.max(1.6, Math.sqrt(c.pop / 4e7) * 16), fill: (c) => (c.cap ? 'var(--s2)' : 'var(--s1)'), tooltip: (c) => `<div class="t-title">${c.cap ? '★ ' : ''}${esc(c.name)}</div><div>${esc(c.adm1 || '')} · ${esc(store.name(c.c))}</div><div class="t-val">${compact(c.pop)} hab.</div><div class="t-sub">Estimativa Natural Earth</div>` }));
    $('#srcN').innerHTML = state.src === 'ne' ? sourceNote(['naturalearth']) + '<p class="tiny">A população das localidades é a estimativa incluída no Natural Earth (campos POP_MAX/POP_MIN — área urbana e município, respectivamente), com anos de referência variados. Use como ordem de grandeza.</p>' : sourceNote(['factbook']) + '<p class="tiny">Aglomerações urbanas (“Major urban areas — population”) do CIA World Factbook, ano indicado por linha.</p>';
  }
  $('#csv').onclick = () => downloadCSV('atlas-cidades', state.src === 'ne' ? [['Cidade', 'ISO3', 'País', 'Admin-1', 'Categoria', 'Pop. máx.', 'Pop. mín.', 'Latitude', 'Longitude'], ...list.map((c) => [c.name, c.c, store.name(c.c), c.adm1, c.cls, c.pop, c.popMin, c.lat, c.lon])] : [['Aglomeração', 'ISO3', 'País', 'População', 'Ano'], ...list.map((c) => [c.name, c.c, store.name(c.c), c.pop, c.year])]);
  draw();
}
