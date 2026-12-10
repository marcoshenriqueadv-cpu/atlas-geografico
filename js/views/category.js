// Página de categoria: todos os indicadores de um tema com mapa, ranking e totais mundiais
import { store } from '../core/store.js';
import { fmtText, esc, num, compact } from '../core/format.js';
import { flag, sourceNote, kpi } from '../core/ui.js';
import { WorldMap, colorScale, valueTooltip } from '../components/worldmap.js';
import { barChart, lineChart } from '../components/charts.js';
import { setParams } from '../main.js';

const INTRO = {
  geografia: 'Área, litoral, fronteiras, altitudes, uso da terra e outros atributos físicos de cada território.',
  demografia: 'População, densidade, crescimento, natalidade, mortalidade, migração, estrutura etária, urbanização, refugiados.',
  economia: 'PIB nominal e por PPC, PIB per capita, inflação, desemprego, dívida, comércio exterior, setores econômicos.',
  social: 'IDH e componentes, educação, alfabetização, desigualdade, pobreza, água potável e saneamento.',
  saude: 'Expectativa de vida, mortalidade infantil e materna, médicos, leitos, obesidade, tabaco, gastos em saúde.',
  politica: 'Independência, participação em organizações, parlamento, gastos militares e patrimônio mundial.',
  infraestrutura: 'Aeroportos, helipontos, portos, ferrovias e marinha mercante.',
  energia: 'Produção e consumo de energia e eletricidade, matriz elétrica, renováveis, petróleo, gás e carvão.',
  comunicacoes: 'Telefonia fixa e móvel, internet e banda larga.',
  ambiente: 'Emissões de CO₂ e outros gases, florestas, água, resíduos, poluição do ar e indicadores ambientais.',
};
const WORLD_SERIES = { demografia: 'population', economia: 'gdp', social: 'hdi', saude: 'le_undp', ambiente: 'co2', energia: 'ren_elec' };

export async function render(el, { parts, params }) {
  const cat = store.catById[parts[0]];
  if (!cat) { el.innerHTML = '<div class="card">Categoria não encontrada.</div>'; return; }
  el.dataset.title = cat.name;
  const inds = store.byCategory(cat.id);
  let cur = inds.find((i) => i.id === params.ind) || inds.sort((a, b) => b.coverage - a.coverage)[0];
  inds.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  const ws = WORLD_SERIES[cat.id] && store.world.series[WORLD_SERIES[cat.id]];
  el.innerHTML = `<div class="page-head"><div><h1>${cat.icon} ${esc(cat.name)}</h1><p>${INTRO[cat.id] || ''} ${inds.length} indicadores nesta categoria.</p></div></div>
    <div class="grid g3"><div class="card" style="grid-row:span 2"><h3>Indicadores</h3><input type="search" id="f" placeholder="Filtrar…" style="width:100%" class="mb"><div id="list" style="max-height:900px;overflow:auto"></div></div>
      <div class="card span2"><div class="card-head"><h3 id="ttl"></h3><div class="row"><a class="btn small" id="toRank">Ranking</a><a class="btn small" id="toMap">Mapa</a><a class="btn small" id="toChart">Gráfico</a></div></div><div id="info" class="tiny mb"></div><div id="map"></div><div class="grid g3 mt" id="stats"></div></div>
      <div class="card span2"><div class="grid g2"><div><h3>Maiores valores</h3><div id="top"></div></div><div><h3>Menores valores</h3><div id="bottom"></div></div></div></div>
      ${ws ? `<div class="card spanall"><h3>Série mundial: ${esc(store.ind[WORLD_SERIES[cat.id]].name)}</h3><div id="wline"></div></div>` : ''}
    </div><div id="src"></div>`;
  const $ = (s) => el.querySelector(s);
  const map = new WorldMap($('#map'), { height: 380, graticule: false, onClick: (id) => (location.hash = `#/pais/${id}`) });
  const drawList = () => {
    const q = $('#f').value.toLowerCase();
    $('#list').innerHTML = inds.filter((i) => !q || i.name.toLowerCase().includes(q)).map((i) => `<a href="#" data-id="${i.id}" style="display:block;padding:6px 8px;border-radius:6px;${i.id === cur.id ? 'background:var(--accent-soft);font-weight:600' : 'color:var(--text-secondary)'}">${esc(i.name)}<span class="tiny" style="display:block">${esc(i.unit)} · ${i.coverage} territórios${i.series ? ' · série' : ''}</span></a>`).join('');
  };
  $('#f').oninput = drawList;
  $('#list').onclick = (ev) => { const a = ev.target.closest('[data-id]'); if (a) { ev.preventDefault(); cur = store.ind[a.dataset.id]; draw(); } };
  function draw() {
    setParams({ ind: cur.id });
    drawList();
    const vals = Object.entries(store.values[cur.id] || {}).filter(([k]) => !['indeterminate', 'lease'].includes(store.ent[k]?.status));
    $('#ttl').textContent = cur.name;
    $('#info').innerHTML = `${esc(cur.unit)} · Fonte: <a href="#/fontes#${cur.source}">${esc(store.srcById[cur.source]?.org)}</a>${cur.yearMax ? ` · anos de referência ${cur.yearMin === cur.yearMax ? cur.yearMax : cur.yearMin + '–' + cur.yearMax}` : ''}${cur.desc ? '<br>' + esc(cur.desc) : ''}`;
    $('#toRank').href = `#/rankings?ind=${cur.id}`; $('#toMap').href = `#/mapas?modo=tematico&ind=${cur.id}`; $('#toChart').href = `#/graficos?tipo=barras&ind=${cur.id}`;
    const sc = colorScale(vals.map((v) => v[1][0]), { ind: cur });
    map.setFill((id) => { const v = store.num(cur.id, id); return v == null ? null : sc.color(v); }, sc.legend, cur.unit);
    map.setTooltip(valueTooltip(cur.id));
    const nums = vals.map((v) => v[1][0]).sort((a, b) => a - b);
    $('#stats').innerHTML = kpi('Territórios com dado', vals.length, `de ${store.entities.length}`) + kpi('Mediana', fmtText(d3.median(nums), cur, { compact: true })) + (cur.agg === 'sum' ? kpi('Soma (territórios)', fmtText(d3.sum(nums), cur, { compact: true })) : kpi('Média simples', fmtText(d3.mean(nums), cur, { compact: true })));
    const sorted = vals.sort((a, b) => b[1][0] - a[1][0]);
    const row = ([k, v], i, n) => ({ id: k, label: store.name(k), value: v[0], sub: v[1] ? `Ano ${v[1]}` : '' });
    barChart($('#top'), sorted.slice(0, 10).map(row), { format: (v) => fmtText(v, cur, { compact: true }), onClick: (d) => (location.hash = `#/pais/${d.id}`) });
    barChart($('#bottom'), sorted.slice(-10).reverse().map(row), { format: (v) => fmtText(v, cur, { compact: true }), onClick: (d) => (location.hash = `#/pais/${d.id}`) });
    $('#src').innerHTML = sourceNote([cur.source]);
  }
  if (ws) lineChart($('#wline'), [{ id: 'w', label: 'Mundo', points: ws }], { height: 240, format: (v) => fmtText(v, WORLD_SERIES[cat.id], { compact: true }) });
  draw();
}
