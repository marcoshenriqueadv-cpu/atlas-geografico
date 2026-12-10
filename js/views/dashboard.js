// Página inicial: painel mundial
import { store } from '../core/store.js';
import { fmt, fmtText, compact, num, esc } from '../core/format.js';
import { kpi, entLink, sourceNote, h } from '../core/ui.js';
import { WorldMap, colorScale, valueTooltip } from '../components/worldmap.js';
import { lineChart, barChart, pieChart } from '../components/charts.js';

const last = (arr) => (arr?.length ? arr[arr.length - 1] : null);

export async function render(el) {
  el.dataset.title = 'Painel mundial';
  const W = store.world.series, fb = store.world.factbook || {};
  const pop = last(W.population), gdp = last(W.gdp), co2 = last(W.co2), hdi = last(W.hdi), le = last(W.le_undp), ren = last(W.ren_elec);
  const counts = {};
  for (const e of store.entities) counts[e.status] = (counts[e.status] || 0) + 1;
  const sovereign = (counts.un || 0) + (counts.observer || 0);

  el.innerHTML = `
    <div class="page-head"><div><h1>Painel mundial</h1>
      <p>Visão geral do planeta com dados oficiais de ${store.meta.sources.length - 1} fontes abertas. Clique em qualquer país do mapa para abrir sua ficha completa, ou use a pesquisa (Ctrl+K).</p></div>
      <div class="row"><a class="btn" href="#/mapas">🗺️ Abrir mapas</a><a class="btn" href="#/comparar">⚖️ Comparar</a><a class="btn primary" href="#/quiz">🎯 Jogar</a></div></div>
    <div class="grid g4 mb">
      ${kpi('População mundial', pop ? compact(pop[1]) : '—', pop ? `${pop[0]} · Banco Mundial` : '')}
      ${kpi('PIB mundial (nominal)', gdp ? 'US$ ' + compact(gdp[1]) : '—', gdp ? `${gdp[0]} · Banco Mundial` : '')}
      ${kpi('IDH mundial', hdi ? num(hdi[1], 3) : '—', hdi ? `${hdi[0]} · PNUD` : '')}
      ${kpi('Emissões de CO₂ (fósseis)', co2 ? compact(co2[1] * 1e6) + ' t' : '—', co2 ? `${co2[0]} · Our World in Data` : '')}
      ${kpi('Expectativa de vida mundial', le ? num(le[1], 1) + ' anos' : '—', le ? `${le[0]} · PNUD` : '')}
      ${kpi('Área total do planeta', fb.area ? compact(fb.area) + ' km²' : '—', `terras: ${compact(fb.land)} km² · Factbook`)}
      ${kpi('Renováveis na eletricidade', ren ? num(ren[1], 1) + '%' : '—', ren ? `${ren[0]} · Our World in Data` : '')}
      ${kpi('Territórios na base', store.entities.length, `${sovereign} Estados ONU (193 + 2 observadores) · ${counts.dependency || 0} dependentes`)}
    </div>
    <div class="card mb"><div class="card-head"><h3>Mapa mundial</h3>
      <div class="row"><label class="field" style="min-width:220px"><select id="dashInd">
        ${['population', 'density', 'gdp_pc', 'hdi', 'life_exp', 'co2_pc', 'forest', 'internet', 'ren_elec', 'median_age', 'fertility', 'urban_pct'].map((id) => `<option value="${id}">${esc(store.ind[id]?.name)}</option>`).join('')}
      </select></label><a class="btn small" href="#/mapas">Mais mapas →</a></div></div>
      <div id="dashMap"></div></div>
    <div class="grid g2">
      <div class="card"><h3>População mundial, 1960–${pop?.[0] || ''}</h3><div id="popLine"></div><div class="src">Banco Mundial — SP.POP.TOTL</div></div>
      <div class="card"><h3>População por continente</h3><div id="contPie"></div><div class="src">Soma das populações nacionais mais recentes (Banco Mundial; Factbook para territórios ausentes)</div></div>
      <div class="card"><h3>10 países mais populosos</h3><div id="topPop"></div></div>
      <div class="card"><h3>10 maiores economias (PIB nominal)</h3><div id="topGdp"></div></div>
      <div class="card"><h3>10 maiores territórios (área)</h3><div id="topArea"></div></div>
      <div class="card"><h3>Maior IDH</h3><div id="topHdi"></div></div>
      <div class="card span2"><h3>Explore por categoria</h3><div class="grid g-auto" id="cats"></div></div>
    </div>
    ${sourceNote(['wb_pop', 'wb_gdp', 'undp_hdr', 'owid_co2', 'owid_energy', 'factbook'])}`;

  // mapa
  const map = new WorldMap(el.querySelector('#dashMap'), { height: 460, onClick: (id) => (location.hash = `#/pais/${id}`) });
  const paint = (id) => {
    const ind = store.ind[id];
    const sc = colorScale(Object.values(store.values[id]).map((v) => v[0]), { ind });
    map.setFill((iso) => { const v = store.num(id, iso); return v == null ? null : sc.color(v); }, sc.legend, `${ind.name} (${ind.unit})`);
    map.setTooltip(valueTooltip(id));
  };
  const sel = el.querySelector('#dashInd');
  sel.onchange = () => paint(sel.value);
  paint('population');

  lineChart(el.querySelector('#popLine'), [{ id: 'w', label: 'Mundo', points: W.population || [] }], { height: 260 });

  const byCont = {};
  for (const e of store.entities) { const v = store.num('population', e.id); if (v && e.continent) byCont[e.continent] = (byCont[e.continent] || 0) + v; }
  pieChart(el.querySelector('#contPie'), Object.entries(byCont).map(([label, value]) => ({ label, value })), { format: compact });

  const top = (id, n = 10, filter = (e) => ['un', 'observer', 'partial', 'sovereign_other'].includes(e.status)) => Object.entries(store.values[id] || {})
    .filter(([iso]) => store.ent[iso] && filter(store.ent[iso])).sort((a, b) => b[1][0] - a[1][0]).slice(0, n)
    .map(([iso, v]) => ({ id: iso, label: store.name(iso), value: v[0], sub: v[1] ? `Ano: ${v[1]}` : '' }));
  const go = (d) => (location.hash = `#/pais/${d.id}`);
  barChart(el.querySelector('#topPop'), top('population'), { onClick: go });
  barChart(el.querySelector('#topGdp'), top('gdp'), { onClick: go, format: (v) => 'US$ ' + compact(v) });
  barChart(el.querySelector('#topArea'), top('area'), { onClick: go, format: (v) => compact(v) + ' km²' });
  barChart(el.querySelector('#topHdi'), top('hdi'), { onClick: go, format: (v) => num(v, 3) });

  el.querySelector('#cats').innerHTML = store.meta.categories.map((c) => `<a class="kpi" href="#/categoria/${c.id}" style="text-decoration:none;color:inherit">
    <div class="val" style="font-size:1.6rem">${c.icon}</div><div style="font-weight:600">${esc(c.name)}</div><div class="meta">${store.byCategory(c.id).length} indicadores</div></a>`).join('');
}
