// Geopolítica e soberania: status dos territórios, dependências, reconhecimento limitado,
// áreas disputadas, enclaves/exclaves, independências, fronteiras terrestres e reivindicações antárticas.
import { store, norm } from '../core/store.js';
import { num, esc } from '../core/format.js';
import { entLink, statusBadge, sourceNote, downloadCSV, kpi, flag } from '../core/ui.js';
import { WorldMap, topoOverlay, categoricalLegend } from '../components/worldmap.js';
import { barChart, pieChart } from '../components/charts.js';

const TABS = { soberania: '🏛️ Soberania e status', dependencias: '🏝️ Territórios dependentes', disputas: '⚔️ Disputas territoriais', enclaves: '🧩 Enclaves e exclaves', independencias: '📅 Independências', fronteiras: '🧱 Fronteiras terrestres', antartida: '🧊 Antártida' };
const STATUS_COLORS = { un: 'var(--s1)', observer: 'var(--s3)', partial: 'var(--s2)', sovereign_other: 'var(--s7)', dependency: 'var(--s4)', disputed: 'var(--s8)', indeterminate: 'var(--s8)', lease: 'var(--s5)' };

// Lista curada de enclaves/exclaves bem conhecidos (fatos geográficos, sem estatísticas).
const ENCLAVES = [
  { kind: 'Estado enclave', name: 'Lesoto', of: 'LSO', in: 'ZAF', note: 'País inteiramente cercado pela África do Sul.' },
  { kind: 'Estado enclave', name: 'San Marino', of: 'SMR', in: 'ITA', note: 'País inteiramente cercado pela Itália.' },
  { kind: 'Estado enclave', name: 'Vaticano', of: 'VAT', in: 'ITA', note: 'Cercado pela cidade de Roma (Itália).' },
  { kind: 'Exclave', name: 'Kaliningrado', of: 'RUS', in: 'POL / LTU', note: 'Oblast russo separado do restante da Rússia, entre Polônia e Lituânia.' },
  { kind: 'Exclave', name: 'Cabinda', of: 'AGO', in: 'COD / COG', note: 'Província angolana separada pelo corredor da RD Congo junto ao rio Congo.' },
  { kind: 'Exclave', name: 'Naquichevão', of: 'AZE', in: 'ARM / IRN / TUR', note: 'República autônoma do Azerbaijão separada pelo território armênio.' },
  { kind: 'Exclave', name: 'Oecusse', of: 'TLS', in: 'IDN', note: 'Região de Timor-Leste cercada pelo Timor Ocidental (Indonésia) e pelo mar.' },
  { kind: 'Exclave', name: 'Musandam', of: 'OMN', in: 'ARE', note: 'Península de Omã separada pelos Emirados Árabes Unidos.' },
  { kind: 'Exclave', name: 'Madha', of: 'OMN', in: 'ARE', note: 'Enclave omanense dentro dos EAU — que contém, por sua vez, o contra-enclave emiradense de Nahwa.' },
  { kind: 'Exclave', name: 'Alasca', of: 'USA', in: 'CAN', note: 'Estado dos EUA separado do território contíguo pelo Canadá (exclave com acesso ao mar).' },
  { kind: 'Exclave', name: 'Ceuta e Melilla', of: 'ESP', in: 'MAR', note: 'Cidades autônomas espanholas na costa norte da África.' },
  { kind: 'Enclave/Exclave', name: 'Llívia', of: 'ESP', in: 'FRA', note: 'Município espanhol cercado por território francês, nos Pireneus.' },
  { kind: 'Enclave/Exclave', name: 'Baarle-Hertog', of: 'BEL', in: 'NLD', note: 'Dezenas de enclaves belgas na Holanda, com contra-enclaves holandeses (Baarle-Nassau).' },
  { kind: 'Enclave/Exclave', name: 'Büsingen am Hochrhein', of: 'DEU', in: 'CHE', note: 'Município alemão cercado pela Suíça.' },
  { kind: 'Enclave/Exclave', name: "Campione d'Italia", of: 'ITA', in: 'CHE', note: 'Município italiano cercado pela Suíça (cantão de Ticino).' },
  { kind: 'Exclave prático', name: 'Point Roberts', of: 'USA', in: 'CAN', note: 'Ponta de península dos EUA acessível por terra apenas pelo Canadá.' },
  { kind: 'Exclave prático', name: 'Northwest Angle', of: 'USA', in: 'CAN', note: 'Parte de Minnesota acessível por terra apenas pelo Canadá.' },
  { kind: 'Exclave', name: 'Akrotiri e Dhekelia', of: 'GBR', in: 'CYP', note: 'Áreas de bases soberanas britânicas em Chipre.' },
  { kind: 'Exclave', name: 'Guiana Francesa', of: 'FRA', in: 'BRA / SUR', note: 'Região ultramarina — parte integral da França e da União Europeia na América do Sul.' },
];

export async function render(el, { params }) {
  el.dataset.title = 'Geopolítica';
  const tab = TABS[params.tab] ? params.tab : 'soberania';
  el.innerHTML = `<div class="page-head"><div><h1>Geopolítica e soberania</h1><p>Quem governa o quê: países soberanos, territórios dependentes, reconhecimento limitado, disputas, enclaves, independências e fronteiras.</p></div></div>
    <div class="tabs" id="tabs">${Object.entries(TABS).map(([k, v]) => `<button data-t="${k}" class="${k === tab ? 'active' : ''}">${v}</button>`).join('')}</div><div id="body"></div>`;
  el.querySelector('#tabs').onclick = (ev) => { const b = ev.target.closest('[data-t]'); if (b) location.hash = `#/geopolitica?tab=${b.dataset.t}`; };
  const body = el.querySelector('#body');
  await ({ soberania, dependencias, disputas, enclaves, independencias, fronteiras, antartida }[tab])(body, params);
}

function soberania(b) {
  const counts = {};
  store.entities.forEach((e) => (counts[e.status] = (counts[e.status] || 0) + 1));
  const L = store.meta.statusLabels;
  const sov = store.entities.filter((e) => ['un', 'observer', 'partial', 'sovereign_other'].includes(e.status));
  b.innerHTML = `<div class="grid g4 mb">${kpi('Estados-membros da ONU', counts.un || 0)}${kpi('Observadores da ONU', counts.observer || 0, 'Santa Sé (Vaticano) e Palestina')}${kpi('Reconhecimento limitado', counts.partial || 0)}${kpi('Territórios dependentes', counts.dependency || 0)}</div>
    <div class="notice mb">Contagem usada nesta plataforma: <b>195 países</b> = 193 membros da ONU + 2 observadores (Santa Sé e Palestina). Observação: a base contém ${counts.un} entidades com status de membro da ONU porque alguns membros aparecem também como territórios de geometria própria; o status vem do pacote <i>world-countries</i> e do Natural Earth. Kosovo, Taiwan, Saara Ocidental, Somalilândia e Chipre do Norte aparecem como reconhecimento limitado.</div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3>Entidades por status</h3><div id="pie"></div></div>
    <div class="card spanall"><h3>Reconhecimento limitado, soberania indeterminada e áreas arrendadas</h3><div class="table-wrap"><table class="data"><thead><tr><th>Território</th><th>Status</th><th>Observação da fonte</th></tr></thead><tbody>
      ${store.entities.filter((e) => ['partial', 'observer', 'indeterminate', 'lease', 'disputed', 'sovereign_other'].includes(e.status)).map((e) => `<tr><td>${entLink(e.id)}</td><td>${statusBadge(e)}</td><td class="tiny" style="white-space:normal">${e.sovereign ? `Soberania/administração: ${entLink(e.sovereign)}` : ''}</td></tr>`).join('')}</tbody></table></div></div></div>
    ${sourceNote(['world_countries', 'naturalearth', 'factbook'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 440, fill: (id) => (id === 'ATA' ? 'var(--map-land)' : STATUS_COLORS[store.ent[id]?.status] || null), onClick: (id) => (location.hash = `#/pais/${id}`) });
  map.setTooltip((id) => { const e = store.ent[id]; if (id === 'ATA') return `<div class="t-title">${esc(e.name)}</div><div>Regida pelo Tratado da Antártida (reivindicações congeladas)</div>`; return e ? `<div class="t-title">${esc(e.name)}</div><div>${esc(L[e.status] || e.status)}</div>${e.sovereign ? `<div class="t-sub">Vinculado a: ${esc(store.name(e.sovereign))}</div>` : ''}` : null; });
  map.setLegend(categoricalLegend(Object.keys(counts).map((k) => ({ label: L[k] || k, color: STATUS_COLORS[k] }))));
  pieChart(b.querySelector('#pie'), Object.entries(counts).map(([k, v]) => ({ label: L[k] || k, value: v, color: STATUS_COLORS[k] })), { format: (v) => num(v, 0) });
  void sov;
}

async function dependencias(b) {
  const deps = store.entities.filter((e) => e.status === 'dependency' || (e.sovereign && e.status !== 'un'));
  const by = {};
  deps.forEach((e) => (by[e.sovereign || '—'] ??= []).push(e));
  const profs = await Promise.all(deps.map((e) => store.profile(e.id)));
  const depText = Object.fromEntries(deps.map((e, i) => [e.id, profs[i]?.details?.dependencyStatus]));
  b.innerHTML = `<div class="grid g2"><div class="card"><h3>Territórios por país soberano/administrador</h3><div id="bars"></div></div><div class="card" style="padding:8px"><div id="map"></div></div></div>
    ${Object.entries(by).sort((a, c) => c[1].length - a[1].length).map(([s, arr]) => `<div class="card mt"><h3>${s === '—' ? 'Sem soberano definido' : entLink(s)} <span class="muted">(${arr.length})</span></h3><div class="table-wrap"><table class="data"><thead><tr><th>Território</th><th>Status</th><th class="num">População</th><th class="num">Área (km²)</th><th>Status de dependência (Factbook, original)</th></tr></thead><tbody>
      ${arr.map((e) => `<tr><td>${entLink(e.id)}</td><td>${statusBadge(e)}</td><td class="num">${store.num('population', e.id) != null ? num(store.num('population', e.id), 0) : '<span class="na">indisponível</span>'}</td><td class="num">${store.num('area', e.id) != null ? num(store.num('area', e.id), 0) : '<span class="na">indisponível</span>'}</td><td class="tiny" style="white-space:normal;max-width:520px">${esc(depText[e.id] || '—')}</td></tr>`).join('')}</tbody></table></div></div>`).join('')}
    ${sourceNote(['world_countries', 'factbook', 'wb_pop'])}`;
  barChart(b.querySelector('#bars'), Object.entries(by).filter(([s]) => s !== '—').map(([s, arr]) => ({ id: s, label: store.name(s), value: arr.length, sub: arr.map((e) => e.name).join(', ') })).sort((a, c) => c.value - a.value), { format: (v) => num(v, 0), onClick: (d) => (location.hash = `#/pais/${d.id}`) });
  const sovs = Object.keys(by);
  const map = new WorldMap(b.querySelector('#map'), { height: 400, fill: (id) => (store.ent[id]?.sovereign && store.ent[id].status !== 'un' ? 'var(--s4)' : sovs.includes(id) ? 'var(--s1)' : null), onClick: (id) => (location.hash = `#/pais/${id}`) });
  map.setLegend(categoricalLegend([{ label: 'Território dependente/associado', color: 'var(--s4)' }, { label: 'País soberano/administrador', color: 'var(--s1)' }]));
  map.setTooltip((id) => { const e = store.ent[id]; return e ? `<div class="t-title">${esc(e.name)}</div>${e.sovereign ? `<div>Vinculado a ${esc(store.name(e.sovereign))}</div>` : by[id] ? `<div>${by[id].length} territórios vinculados</div>` : ''}` : null; });
}

async function disputas(b, params) {
  const [dis, brk] = await Promise.all([store.layer('disputed'), store.layer('breakaway')]);
  const rows = [...topojson.feature(dis, dis.objects.disputed).features.map((f) => ({ ...f.properties, layer: 'Área disputada', f })), ...topojson.feature(brk, brk.objects.breakaway).features.map((f) => ({ ...f.properties, layer: 'Área separatista/disputada', f }))];
  rows.forEach((r) => (r.area = d3.geoArea(r.f) * 6371 ** 2));
  b.innerHTML = `<div class="notice mb">Polígonos de áreas disputadas, separatistas e de soberania contestada do Natural Earth (visão “de facto” da fonte; a inclusão de uma área não representa posição desta plataforma). A observação “Admin. by / Claimed by” está no original. Áreas calculadas a partir da geometria (aproximadas).</div>
    <div class="controls"><label class="field" style="min-width:260px"><span>Buscar</span><input type="search" id="q" value="${esc(params.q || '')}"></label><button class="btn" id="csv">⬇ CSV</button></div>
    <div class="card" style="padding:8px"><div id="map"></div></div>
    <div class="card mt"><div class="table-wrap"><table class="data" id="tbl"></table></div></div>${sourceNote(['naturalearth', 'calc'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 480, fill: () => 'var(--map-land)' });
  let L = rows;
  const draw = () => {
    const q = norm(b.querySelector('#q').value);
    L = rows.filter((r) => !q || norm(`${r.name} ${r.name_en} ${r.note} ${store.name(r.admin)}`).includes(q)).sort((a, c) => c.area - a.area);
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>Área</th><th>Camada</th><th>Administrada por</th><th>Situação (original)</th><th class="num">Área calc. (km²)</th></tr></thead><tbody>${L.map((r, i) => `<tr data-i="${i}" style="cursor:pointer"><td>${esc(r.name)}${r.name_en && r.name_en !== r.name ? `<span class="cell-sub">${esc(r.name_en)}</span>` : ''}</td><td>${r.layer}</td><td>${r.admin ? entLink(r.admin) : '—'}</td><td class="tiny">${esc(r.note || r.type || '—')}</td><td class="num">${num(r.area, 0)}</td></tr>`).join('')}</tbody>`;
    map.clearOverlays();
    map.addOverlay('d', (g, path) => g.selectAll('path').data(L).join('path').attr('d', (r) => path(r.f)).attr('fill', (r) => (r.layer === 'Área disputada' ? 'var(--s2)' : 'var(--s8)')).attr('fill-opacity', 0.7).attr('stroke', 'var(--surface-1)').style('vector-effect', 'non-scaling-stroke')
      .on('mousemove', (ev, r) => import('../core/ui.js').then((u) => u.showTip(`<div class="t-title">${esc(r.name)}</div><div>${esc(r.note || r.type || '')}</div><div class="t-sub">${num(r.area, 0)} km² (calc.)</div>`, ev)))
      .on('mouseleave', () => import('../core/ui.js').then((u) => u.hideTip())));
    map.setLegend(categoricalLegend([{ label: 'Área disputada', color: 'var(--s2)' }, { label: 'Área separatista/contestada', color: 'var(--s8)' }]));
  };
  b.querySelector('#q').oninput = draw;
  b.querySelector('#tbl').onclick = (ev) => { const tr = ev.target.closest('tr[data-i]'); if (tr && !ev.target.closest('a')) { const r = L[+tr.dataset.i]; const [[x0, y0], [x1, y1]] = map.path.bounds(r.f); const k = Math.min(40, 0.6 / Math.max((x1 - x0) / map.width, (y1 - y0) / map.height)); map.svg.transition().duration(600).call(map.zoom.transform, d3.zoomIdentity.translate(map.width / 2, map.height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2)); b.querySelector('#map').scrollIntoView({ behavior: 'smooth' }); } };
  b.querySelector('#csv').onclick = () => downloadCSV('atlas-areas-disputadas', [['Nome', 'Nome (inglês)', 'Camada', 'Administração', 'Situação', 'Área calc. km²'], ...L.map((r) => [r.name, r.name_en, r.layer, r.admin, r.note || r.type, Math.round(r.area)])]);
  draw();
}

function enclaves(b) {
  b.innerHTML = `<div class="notice mb">Seleção curada de casos conhecidos (não é uma lista exaustiva — existem centenas de pequenos enclaves, sobretudo na Europa e na Ásia Central). Um <b>enclave</b> é um território cercado por outro Estado; um <b>exclave</b> é uma parte de um Estado separada do território principal.</div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><div class="table-wrap"><table class="data"><thead><tr><th>Caso</th><th>Tipo</th><th>Pertence a</th><th>Cercado por / separado por</th></tr></thead><tbody>
    ${ENCLAVES.map((x) => `<tr><td><b>${esc(x.name)}</b><span class="cell-sub">${esc(x.note)}</span></td><td>${x.kind}</td><td>${entLink(x.of)}</td><td>${x.in.split(' / ').map((c) => entLink(c)).join(', ')}</td></tr>`).join('')}</tbody></table></div></div></div>
    <div class="card mt"><h3>Países sem litoral (landlocked)</h3><p class="tiny">Segundo o pacote world-countries. Liechtenstein e Uzbequistão são duplamente sem litoral (cercados apenas por países sem litoral).</p><div>${store.entities.filter((e) => e.landlocked).sort((a, c) => a.name.localeCompare(c.name, 'pt')).map((e) => entLink(e.id)).join(' · ')}</div></div>`;
  const of = new Set(ENCLAVES.map((x) => x.of));
  const host = new Set(ENCLAVES.flatMap((x) => x.in.split(' / ')));
  const map = new WorldMap(b.querySelector('#map'), { height: 440, fill: (id) => (of.has(id) ? 'var(--s2)' : host.has(id) ? 'var(--s1)' : null), onClick: (id) => (location.hash = `#/pais/${id}`) });
  map.setLegend(categoricalLegend([{ label: 'Possui enclave/exclave da lista', color: 'var(--s2)' }, { label: 'Cerca/separa o caso', color: 'var(--s1)' }]));
  map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div>${ENCLAVES.filter((x) => x.of === id || x.in.includes(id)).map((x) => `<div>${esc(x.name)}</div>`).join('')}`);
}

async function independencias(b) {
  const ind = (await store.list('independence')).filter((x) => store.ent[x.id]);
  const dec = {};
  ind.filter((x) => x.year >= 1700).forEach((x) => { const d = Math.floor(x.year / 10) * 10; dec[d] = (dec[d] || 0) + 1; });
  b.innerHTML = `<div class="notice mb">Ano de independência extraído do campo “Independence” do CIA World Factbook (${ind.length} territórios). Quando a fonte lista várias datas (países sem data oficial), usa-se a primeira, e o texto completo aparece na tabela. Isto é uma simplificação: consulte o texto original.</div>
    <div class="grid g2"><div class="card"><h3>Independências por década (desde 1700)</h3><div id="dec"></div></div><div class="card" style="padding:8px"><div id="map"></div></div></div>
    <div class="card mt"><div class="controls"><label class="field"><span>Ordem</span><select id="ord"><option value="asc">Mais antigas</option><option value="desc">Mais recentes</option></select></label><button class="btn" id="csv">⬇ CSV</button></div><div class="table-wrap"><table class="data" id="tbl"></table></div></div>${sourceNote(['factbook'])}`;
  const D = Object.entries(dec).map(([k, v]) => ({ id: k, label: `${k}s`, value: v })).sort((a, c) => a.id - c.id);
  barChart(b.querySelector('#dec'), D, { format: (v) => num(v, 0), rowH: 16, highlight: D.slice().sort((a, c) => c.value - a.value).slice(0, 1).map((d) => d.id) });
  const yr = Object.fromEntries(ind.map((x) => [x.id, x.year]));
  const RAMP = ['#cce3fd', '#99c8fb', '#5ca7f5', '#2a84e8', '#1565c0', '#0e4f9e', '#0e3d7e'];
  const scale = d3.scaleSequential(d3.interpolateRgbBasis(RAMP)).domain([1800, 2011]);
  const map = new WorldMap(b.querySelector('#map'), { height: 420, fill: (id) => (yr[id] == null ? null : yr[id] < 1800 ? '#5d6b7a' : scale(yr[id])), onClick: (id) => (location.hash = `#/pais/${id}`) });
  map.setLegend(`<div class="ramp">${d3.range(12).map((i) => `<i style="background:${scale(1800 + (i / 11) * 211)}"></i>`).join('')}</div><div class="ticks"><span>1800</span><span>1900</span><span>2011</span></div><div class="tiny"><i class="sw" style="background:#5d6b7a"></i>antes de 1800</div>`, 'Ano de independência');
  map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div class="t-val">${yr[id] ?? 'Sem data (dependência ou indisponível)'}</div>`);
  const draw = () => {
    const ord = b.querySelector('#ord').value;
    const L = ind.slice().sort((a, c) => (ord === 'asc' ? a.year - c.year : c.year - a.year));
    b.querySelector('#tbl').innerHTML = `<thead><tr><th>Ano</th><th>Território</th><th>Texto da fonte (original)</th></tr></thead><tbody>${L.map((x) => `<tr><td class="num">${x.year}</td><td>${entLink(x.id)}</td><td class="tiny" style="white-space:normal;max-width:700px">${esc(x.text)}</td></tr>`).join('')}</tbody>`;
    b.querySelector('#csv').onclick = () => downloadCSV('atlas-independencias', [['ISO3', 'Território', 'Ano', 'Texto Factbook'], ...L.map((x) => [x.id, store.name(x.id), x.year, x.text])]);
  };
  b.querySelector('#ord').onchange = draw;
  draw();
}

async function fronteiras(b, params) {
  const bor = await store.list('borders');
  const total = {};
  bor.forEach((x) => { total[x.a] = (total[x.a] || 0) + (x.km || 0); });
  const nb = {};
  bor.forEach((x) => (nb[x.a] = (nb[x.a] || 0) + 1));
  const pairs = new Map();
  bor.forEach((x) => { if (!x.b || !x.km) return; const k = [x.a, x.b].sort().join('-'); if (!pairs.has(k)) pairs.set(k, x); });
  const P = [...pairs.values()].sort((a, c) => c.km - a.km);
  b.innerHTML = `<div class="notice mb">Comprimentos das fronteiras terrestres segundo o campo “Land boundaries” do CIA World Factbook (km). Fronteiras marítimas: veja a camada “Limites marítimos” em <a href="#/mapas?modo=politico&camadas=fronteirasMar">Mapas</a>.</div>
    <div class="controls"><label class="field" style="min-width:240px"><span>Território</span><select id="sel"><option value="">— escolha para ver os vizinhos —</option>${store.entities.filter((e) => nb[e.id]).sort((a, c) => a.name.localeCompare(c.name, 'pt')).map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('')}</select></label><button class="btn" id="csv">⬇ CSV</button></div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3 id="ttl"></h3><div id="bars"></div></div>
    <div class="card"><h3>Mais vizinhos terrestres</h3><div id="nb"></div></div><div class="card"><h3>Maiores fronteiras compartilhadas</h3><div id="pairs"></div></div></div>${sourceNote(['factbook'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 400, onClick: (id) => { if (nb[id]) { b.querySelector('#sel').value = id; draw(); } } });
  barChart(b.querySelector('#nb'), Object.entries(nb).sort((a, c) => c[1] - a[1]).slice(0, 15).map(([k, v]) => ({ id: k, label: store.name(k), value: v })), { format: (v) => num(v, 0) });
  barChart(b.querySelector('#pairs'), P.slice(0, 15).map((x) => ({ id: x.a + x.b, label: `${store.name(x.a)} – ${store.name(x.b)}`, value: x.km })), { format: (v) => num(v, 0) + ' km' });
  const draw = () => {
    const s = b.querySelector('#sel').value;
    if (!s) {
      b.querySelector('#ttl').textContent = 'Maiores extensões de fronteira terrestre total';
      barChart(b.querySelector('#bars'), Object.entries(total).sort((a, c) => c[1] - a[1]).slice(0, 15).map(([k, v]) => ({ id: k, label: store.name(k), value: v })), { format: (v) => num(v, 0) + ' km', onClick: (d) => { b.querySelector('#sel').value = d.id; draw(); } });
      const sc = d3.scaleSequential(d3.interpolateRgbBasis(['#cce3fd', '#5ca7f5', '#1565c0', '#0e3d7e'])).domain([1, 14]);
      map.setFill((id) => (nb[id] ? sc(nb[id]) : store.ent[id] ? 'var(--map-land)' : null), `<div class="ramp">${d3.range(1, 15).map((i) => `<i style="background:${sc(i)}"></i>`).join('')}</div><div class="ticks"><span>1</span><span>7</span><span>14</span></div>`, 'Nº de vizinhos terrestres');
      map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div><div>${nb[id] || 0} vizinhos terrestres</div>${total[id] ? `<div class="t-sub">${num(total[id], 0)} km de fronteira</div>` : ''}`);
      return;
    }
    const mine = bor.filter((x) => x.a === s);
    b.querySelector('#ttl').innerHTML = `Fronteiras de ${esc(store.name(s))} — ${num(total[s], 0)} km com ${mine.length} vizinho(s)`;
    barChart(b.querySelector('#bars'), mine.slice().sort((a, c) => (c.km || 0) - (a.km || 0)).map((x, i) => ({ id: (x.b || x.bName) + i, label: x.b ? store.name(x.b) : x.bName, value: x.km || 0 })), { format: (v) => num(v, 0) + ' km' });
    const ids = new Set(mine.map((x) => x.b));
    map.setFill((id) => (id === s ? 'var(--s2)' : ids.has(id) ? 'var(--s1)' : 'var(--map-land)'), categoricalLegend([{ label: store.name(s), color: 'var(--s2)' }, { label: 'Vizinhos', color: 'var(--s1)' }]));
    map.setTooltip((id) => { const x = mine.find((m) => m.b === id); return `<div class="t-title">${esc(store.name(id))}</div>${x ? `<div class="t-val">${num(x.km, 0)} km</div>` : ''}`; });
    map.zoomTo(s);
  };
  b.querySelector('#sel').onchange = draw;
  b.querySelector('#csv').onclick = () => downloadCSV('atlas-fronteiras', [['ISO3 A', 'Território A', 'ISO3 B', 'Território B', 'km'], ...bor.map((x) => [x.a, store.name(x.a), x.b, x.b ? store.name(x.b) : x.bName, x.km])]);
  if (params.pais && nb[params.pais]) b.querySelector('#sel').value = params.pais;
  draw();
}

async function antartida(b) {
  const t = await store.layer('antarctic');
  const fc = topojson.feature(t, t.objects.antarctic);
  b.innerHTML = `<div class="notice mb">Reivindicações territoriais na Antártida (camada Natural Earth). O Tratado da Antártida (1959) congela essas reivindicações: não são reconhecidas internacionalmente de forma geral. Arraste o globo para girar.</div>
    <div class="grid g2"><div class="card" style="padding:8px"><div id="map"></div></div><div class="card"><h3>Reivindicações (${fc.features.length})</h3><div class="table-wrap"><table class="data"><thead><tr><th>Nome (fonte)</th><th class="num">Área calc. (km²)</th></tr></thead><tbody>${fc.features.map((f) => `<tr><td>${esc(f.properties.name)}</td><td class="num">${num(d3.geoArea(f) * 6371 ** 2, 0)}</td></tr>`).join('')}</tbody></table></div>
    <p class="tiny mt">Áreas calculadas a partir dos polígonos (incluem sobreposições entre reivindicações de Argentina, Chile e Reino Unido).</p></div></div>${sourceNote(['naturalearth', 'calc'])}`;
  const map = new WorldMap(b.querySelector('#map'), { height: 520, projection: 'orthographic', graticule: true });
  map.rotate = [0, 90, 0];
  map.projection.rotate(map.rotate);
  map.draw();
  const color = d3.scaleOrdinal(['var(--s1)', 'var(--s2)', 'var(--s3)', 'var(--s4)', 'var(--s5)', 'var(--s6)', 'var(--s7)', 'var(--s8)']);
  map.addOverlay('a', (g, path) => g.selectAll('path').data(fc.features).join('path').attr('d', path).attr('fill', (f, i) => color(i)).attr('fill-opacity', 0.45).attr('stroke', (f, i) => color(i)).style('vector-effect', 'non-scaling-stroke')
    .on('mousemove', (ev, f) => import('../core/ui.js').then((u) => u.showTip(`<div class="t-title">${esc(f.properties.name)}</div>`, ev)))
    .on('mouseleave', () => import('../core/ui.js').then((u) => u.hideTip())));
  void flag;
}
