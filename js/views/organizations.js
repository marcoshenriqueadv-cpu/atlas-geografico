// Organizações internacionais: lista, membros, mapa e comparação agregada
import { store, norm } from '../core/store.js';
import { num, esc, fmt } from '../core/format.js';
import { entLink, sourceNote, downloadCSV, kpi } from '../core/ui.js';
import { WorldMap, categoricalLegend } from '../components/worldmap.js';
import { barChart } from '../components/charts.js';
import { setParams } from '../main.js';

const CORE = ['membro', 'membro não regional', 'de facto member', 'permanent', 'temporary', 'regional'];
const isMember = (st) => CORE.includes(st) || /^\d{4}$/.test(st);

export async function render(el, { params }) {
  el.dataset.title = 'Organizações internacionais';
  const orgs = await store.loadOrgs();
  let cur = orgs.find((o) => o.code === params.org) || null;
  el.innerHTML = `<div class="page-head"><div><h1>Organizações internacionais</h1><p>${orgs.length} organizações e acordos com a participação de cada território, segundo o campo “International organization participation” do CIA World Factbook. Escolha uma para ver membros, mapa e indicadores agregados.</p></div></div>
    <div class="grid" style="grid-template-columns:minmax(260px,330px) 1fr;align-items:start">
      <div class="card"><input type="search" id="q" placeholder="Filtrar organizações (sigla ou nome)…" style="width:100%"><div id="list" style="max-height:70vh;overflow:auto;margin-top:8px"></div></div>
      <div id="detail"></div></div>${sourceNote(['factbook'])}`;
  const $ = (s) => el.querySelector(s);
  const drawList = () => {
    const q = norm($('#q').value);
    $('#list').innerHTML = orgs.filter((o) => !q || norm(o.code + ' ' + (o.name || '')).includes(q)).sort((a, b) => b.members.length - a.members.length)
      .map((o) => `<a href="#/organizacoes?org=${encodeURIComponent(o.code)}" data-code="${esc(o.code)}" class="ind-row" style="display:flex;justify-content:space-between;text-decoration:none;${cur?.code === o.code ? 'background:var(--surface-2)' : ''}"><span><b>${esc(o.code)}</b>${o.name && o.name !== o.code ? `<span class="cell-sub">${esc(o.name)}</span>` : ''}</span><span class="tiny">${o.members.length}</span></a>`).join('');
  };
  $('#q').oninput = drawList;
  $('#list').onclick = (ev) => { const a = ev.target.closest('[data-code]'); if (!a) return; ev.preventDefault(); cur = orgs.find((o) => o.code === a.dataset.code); setParams({ org: cur.code }); drawList(); detail(); };
  function detail() {
    const d = $('#detail');
    if (!cur) {
      d.innerHTML = `<div class="card"><h3>Maiores organizações por número de participantes</h3><div id="top"></div></div>`;
      barChart(d.querySelector('#top'), orgs.slice().sort((a, b) => b.members.length - a.members.length).slice(0, 25).map((o) => ({ id: o.code, label: o.name && o.name !== o.code ? `${o.code} — ${o.name}` : o.code, value: o.members.length })), { format: (v) => num(v, 0), onClick: (x) => { cur = orgs.find((o) => o.code === x.id); setParams({ org: cur.code }); drawList(); detail(); } });
      return;
    }
    const mem = cur.members.filter((m) => store.ent[m[0]]);
    const full = mem.filter((m) => isMember(m[1]));
    const st = Object.fromEntries(mem.map((m) => [m[0], m[1]]));
    const sum = (id) => { let s = 0, n = 0; full.forEach((m) => { const v = store.num(id, m[0]); if (v != null) { s += v; n++; } }); return { s, n }; };
    const pop = sum('population'), gdp = sum('gdp'), area = sum('area');
    const ws = store.world?.series?.population; const wpop = ws?.length ? ws[ws.length - 1][1] : null;
    const statuses = [...new Set(mem.map((m) => m[1]))];
    const COLORS = ['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)'];
    const colOf = (s) => (isMember(s) ? COLORS[0] : COLORS[1 + (statuses.filter((x) => !isMember(x)).indexOf(s) % 7)]);
    d.innerHTML = `<div class="card"><h2 style="margin:0">${esc(cur.code)}</h2><p class="muted">${esc(cur.name && cur.name !== cur.code ? cur.name : 'Nome por extenso não traduzido — sigla conforme o Factbook')}</p>
      <div class="grid g4">${kpi('Participantes', mem.length)}${kpi('Membros plenos', full.length)}${kpi('População somada', pop.n ? fmt(pop.s, store.ind.population, { compact: true }) : '—', `${pop.n} membros com dado${wpop ? ` · ${num((pop.s / wpop) * 100, 1)}% do mundo` : ''}`)}${kpi('PIB somado', gdp.n ? fmt(gdp.s, store.ind.gdp, { compact: true }) : '—', `${gdp.n} membros com dado`)}</div>
      <div class="mt" id="map"></div></div>
      <div class="grid g2 mt"><div class="card"><h3>Membros por população</h3><div id="bp"></div></div><div class="card"><h3>Membros por PIB</h3><div id="bg"></div></div></div>
      <div class="card mt"><div class="card-head"><h3>Participantes (${mem.length})</h3><div class="row"><a class="btn" href="#/tabela?status=all&group=org:${encodeURIComponent(cur.code)}">Abrir na tabela</a><a class="btn" href="#/rankings?status=all&group=org:${encodeURIComponent(cur.code)}">Ranking do grupo</a><button class="btn" id="csv">⬇ CSV</button></div></div>
      <div class="table-wrap"><table class="data"><thead><tr><th>Território</th><th>Participação</th><th class="num">População</th><th class="num">PIB (US$)</th><th class="num">Área (km²)</th></tr></thead><tbody>
      ${mem.sort((a, b) => store.name(a[0]).localeCompare(store.name(b[0]), 'pt')).map((m) => `<tr><td>${entLink(m[0])}</td><td>${esc(m[1])}</td><td class="num">${fmtN('population', m[0])}</td><td class="num">${fmtN('gdp', m[0], true)}</td><td class="num">${fmtN('area', m[0])}</td></tr>`).join('')}</tbody></table></div>
      <p class="tiny">Somas consideram apenas membros plenos com dado disponível. Área somada: ${area.n ? num(area.s, 0) + ' km²' : '—'}.</p></div>`;
    const map = new WorldMap(d.querySelector('#map'), { height: 380, fill: (id) => (st[id] ? colOf(st[id]) : null), onClick: (id) => (location.hash = `#/pais/${id}`) });
    map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div>${st[id] ? esc(st[id]) : 'Não participa'}</div>`);
    map.setLegend(categoricalLegend([{ label: 'Membro', color: COLORS[0], n: full.length }, ...statuses.filter((s) => !isMember(s)).map((s) => ({ label: s, color: colOf(s), n: mem.filter((m) => m[1] === s).length }))]));
    const bars = (id, ind) => full.map((m) => ({ id: m[0], label: store.name(m[0]), value: store.num(ind, m[0]) })).filter((x) => x.value != null).sort((a, b) => b.value - a.value).slice(0, 15);
    barChart(d.querySelector('#bp'), bars('bp', 'population'), { format: (v) => fmt(v, store.ind.population, { compact: true }).replace(/<[^>]+>/g, ''), onClick: (x) => (location.hash = `#/pais/${x.id}`) });
    barChart(d.querySelector('#bg'), bars('bg', 'gdp'), { format: (v) => fmt(v, store.ind.gdp, { compact: true }).replace(/<[^>]+>/g, ''), onClick: (x) => (location.hash = `#/pais/${x.id}`) });
    d.querySelector('#csv').onclick = () => downloadCSV(`atlas-org-${cur.code}`, [['ISO3', 'Território', 'Participação', 'População', 'PIB US$', 'Área km²'], ...mem.map((m) => [m[0], store.name(m[0]), m[1], store.num('population', m[0]), store.num('gdp', m[0]), store.num('area', m[0])])]);
  }
  drawList();
  detail();
}

function fmtN(ind, iso, compact) {
  const v = store.num(ind, iso);
  return v == null ? '<span class="na">indisponível</span>' : compact ? fmt(v, store.ind[ind], { compact: true, noUnit: true }) : num(v, 0);
}
