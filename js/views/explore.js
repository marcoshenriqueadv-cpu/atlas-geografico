// Explorar todos os territórios (grade/lista com filtros)
import { store } from '../core/store.js';
import { fmt, esc } from '../core/format.js';
import { flag, statusBadge, filterBar, downloadCSV, h } from '../core/ui.js';
import { setParams } from '../main.js';

export async function render(el, { params }) {
  el.dataset.title = 'Explorar territórios';
  const state = { continent: params.continent, subregion: params.subregion, status: params.status, group: params.group, q: params.q, sort: params.sort || 'name', view: params.view || 'grid' };
  el.innerHTML = `<div class="page-head"><div><h1>Explorar territórios</h1><p>Todos os ${store.entities.length} países, territórios dependentes, Estados de reconhecimento limitado e áreas de soberania indeterminada da base. Filtre por continente, situação política, grupos da ONU, faixa de IDH ou organização.</p></div></div>
    <div class="controls" id="ctl"></div><div class="row between mb"><div id="count" class="muted"></div>
    <div class="row"><div class="seg" id="viewSeg"><button data-v="grid">▦ Cartões</button><button data-v="list">☰ Lista</button></div><button class="btn small" id="csv">⬇ CSV</button></div></div><div id="out"></div>`;
  const ctl = el.querySelector('#ctl');
  await filterBar(ctl, state, () => draw());
  const extra = h(`<div class="row"><label class="field"><span>Buscar</span><input type="search" id="q" placeholder="Nome ou código" value="${esc(state.q || '')}"></label>
    <label class="field"><span>Ordenar por</span><select id="sort"><option value="name">Nome (A–Z)</option><option value="population">População</option><option value="area">Área</option><option value="gdp">PIB</option><option value="hdi">IDH</option><option value="density">Densidade</option></select></label></div>`);
  ctl.append(extra);
  el.querySelector('#sort').value = state.sort;
  el.querySelector('#q').oninput = (ev) => { state.q = ev.target.value; draw(); };
  el.querySelector('#sort').onchange = (ev) => { state.sort = ev.target.value; draw(); };
  el.querySelector('#viewSeg').onclick = (ev) => { const b = ev.target.closest('[data-v]'); if (b) { state.view = b.dataset.v; draw(); } };
  let list = [];
  el.querySelector('#csv').onclick = () => downloadCSV('atlas-territorios', [['ISO3', 'Nome', 'Nome (inglês)', 'Continente', 'Sub-região', 'Situação', 'Capital', 'População', 'Área km²', 'PIB US$', 'IDH'],
    ...list.map((e) => [e.id, e.name, e.nameEn, e.continent, e.subregion, store.meta.statusLabels[e.status], (e.capital || []).join('; '), store.num('population', e.id), store.num('area', e.id), store.num('gdp', e.id), store.num('hdi', e.id)])]);

  function draw() {
    setParams({ continent: state.continent, subregion: state.subregion, status: state.status, group: state.group, q: state.q, sort: state.sort !== 'name' && state.sort, view: state.view !== 'grid' && state.view });
    el.querySelectorAll('#viewSeg button').forEach((b) => b.classList.toggle('active', b.dataset.v === state.view));
    list = store.filterEntities(state);
    if (state.sort === 'name') list.sort((a, b) => a.name.localeCompare(b.name, 'pt'));
    else list.sort((a, b) => (store.num(state.sort, b.id) ?? -Infinity) - (store.num(state.sort, a.id) ?? -Infinity));
    el.querySelector('#count').textContent = `${list.length} territórios`;
    const out = el.querySelector('#out');
    if (state.view === 'grid') {
      out.innerHTML = `<div class="grid g-auto">${list.map((e) => `<a class="card" href="#/pais/${e.id}" style="color:inherit;text-decoration:none">
        <div class="row" style="flex-wrap:nowrap">${flag(e, 'md')}<div style="min-width:0"><div style="font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(e.name)}</div><div class="tiny">${esc((e.capital || [])[0] || e.continent || '')}</div></div></div>
        <div class="mt" style="margin-top:8px">${statusBadge(e)}</div>
        <div class="tiny mt" style="margin-top:6px">👥 ${fmt(store.num('population', e.id), 'population', { compact: true })} · 📐 ${fmt(store.num('area', e.id), 'area', { compact: true }).replace(/<[^>]+>/g, '')}</div></a>`).join('')}</div>`;
    } else {
      out.innerHTML = `<div class="table-wrap"><table class="data"><thead><tr><th></th><th>Território</th><th>Continente</th><th>Situação</th><th>Capital</th><th class="num">População</th><th class="num">Área (km²)</th><th class="num">IDH</th></tr></thead><tbody>
        ${list.map((e) => `<tr><td>${flag(e)}</td><td><a href="#/pais/${e.id}">${esc(e.name)}</a></td><td>${esc(e.continent || '')}</td><td>${statusBadge(e)}</td><td>${esc((e.capital || []).join(', '))}</td>
        <td class="num">${fmt(store.num('population', e.id), 'population', { noUnit: true })}</td><td class="num">${fmt(store.num('area', e.id), 'area', { noUnit: true })}</td><td class="num">${fmt(store.num('hdi', e.id), 'hdi', { noUnit: true })}</td></tr>`).join('')}</tbody></table></div>`;
    }
  }
  draw();
}
