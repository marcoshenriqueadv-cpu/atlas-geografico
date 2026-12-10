// Catálogo de indicadores: todos os dados disponíveis, cobertura, anos e fontes
import { store, norm } from '../core/store.js';
import { num, esc } from '../core/format.js';
import { downloadCSV, kpi } from '../core/ui.js';
import { setParams } from '../main.js';

export async function render(el, { params }) {
  el.dataset.title = 'Catálogo de indicadores';
  const I = store.indicators;
  const total = store.entities.length;
  el.innerHTML = `<div class="page-head"><div><h1>Catálogo de indicadores</h1><p>Todos os ${I.length} indicadores da plataforma, com unidade, cobertura (quantos territórios têm dado), anos de referência, existência de série histórica e fonte. Clique num indicador para abrir o ranking.</p></div></div>
    <div class="grid g4 mb">${kpi('Indicadores', I.length)}${kpi('Com série histórica', I.filter((i) => i.series).length)}${kpi('Categorias', store.meta.categories.length)}${kpi('Territórios', total)}</div>
    <div class="controls"><label class="field" style="min-width:260px"><span>Buscar</span><input type="search" id="q" value="${esc(params.q || '')}" placeholder="nome, descrição, id…"></label>
      <label class="field"><span>Categoria</span><select id="cat"><option value="">Todas</option>${store.meta.categories.map((c) => `<option value="${c.id}">${c.icon} ${esc(c.name)}</option>`).join('')}</select></label>
      <label class="field"><span>Fonte</span><select id="src"><option value="">Todas</option>${store.meta.sources.map((s) => `<option value="${s.id}">${esc(s.org.split(' (')[0])}</option>`).join('')}</select></label>
      <label class="field"><span>Série histórica</span><select id="ser"><option value="">Indiferente</option><option value="1">Só com série</option></select></label><button class="btn" id="csv">⬇ CSV</button></div>
    <div class="card"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>`;
  const $ = (s) => el.querySelector(s);
  $('#cat').value = params.cat || '';
  let L = I;
  const draw = () => {
    const q = norm($('#q').value), cat = $('#cat').value, src = $('#src').value, ser = $('#ser').value;
    setParams({ q: $('#q').value, cat });
    L = I.filter((i) => (!cat || i.category === cat) && (!src || i.source === src) && (!ser || i.series) && (!q || norm(`${i.id} ${i.name} ${i.desc || ''} ${i.fbPath || ''}`).includes(q)));
    $('#tbl').innerHTML = `<thead><tr><th>Indicador</th><th>Categoria</th><th>Unidade</th><th class="num">Cobertura</th><th>Ano(s) do dado</th><th>Série</th><th>Fonte</th></tr></thead><tbody>${L.map((i) => `<tr><td><a href="#/rankings?ind=${i.id}"><b>${esc(i.name)}</b></a><span class="cell-sub">${esc(i.desc || i.fbPath || '')} <code>${i.id}</code></span></td><td>${esc(store.catById[i.category]?.name || i.category)}</td><td>${esc(i.unit || '—')}</td><td class="num">${i.coverage} <span class="tiny">(${num((i.coverage / total) * 100, 0)}%)</span></td><td>${i.yearMin ? (i.yearMin === i.yearMax ? i.yearMin : `${i.yearMin}–${i.yearMax}`) : '—'}</td><td>${i.series ? `${i.seriesMin}–${i.seriesMax}` : '—'}</td><td><a href="#/fontes#${i.source}">${esc(store.srcById[i.source]?.org.split(' (')[0] || i.source)}</a></td></tr>`).join('')}</tbody>`;
  };
  for (const id of ['q', 'cat', 'src', 'ser']) $('#' + id).addEventListener(id === 'q' ? 'input' : 'change', draw);
  $('#csv').onclick = () => downloadCSV('atlas-catalogo', [['id', 'Indicador', 'Categoria', 'Unidade', 'Cobertura', 'Ano mín', 'Ano máx', 'Série de', 'Série até', 'Fonte', 'Descrição'], ...L.map((i) => [i.id, i.name, i.category, i.unit, i.coverage, i.yearMin, i.yearMax, i.seriesMin, i.seriesMax, i.source, i.desc || i.fbPath])]);
  draw();
}
