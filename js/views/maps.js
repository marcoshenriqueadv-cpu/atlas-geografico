// Mapas interativos: político, físico, temático (qualquer indicador, com linha do tempo), densidade,
// econômico, climático, governo, fusos horários, infraestrutura, geopolítico e cidades. Também o globo.
import { store } from '../core/store.js';
import { fmtText, esc, compact, num } from '../core/format.js';
import { indicatorPicker, downloadSVG, sourceNote, h, flag, toast, showTip, hideTip } from '../core/ui.js';
import { WorldMap, PROJECTIONS, colorScale, categoricalLegend, valueTooltip, pointsOverlay, topoOverlay } from '../components/worldmap.js';
import { color } from '../components/charts.js';
import { setParams } from '../main.js';

const MODES = {
  politico: 'Político (continentes)',
  status: 'Soberania e dependências',
  fisico: 'Físico (relevo, rios, lagos, geleiras)',
  tematico: 'Temático (qualquer indicador)',
  densidade: 'Densidade demográfica',
  economico: 'Econômico (PIB per capita)',
  idh: 'Desenvolvimento humano (IDH)',
  climatico: 'Climático (classes)',
  governo: 'Formas de governo',
  fusos: 'Fusos horários',
  infra: 'Infraestrutura (aeroportos, portos, ferrovias)',
  geopolitico: 'Geopolítico (disputas e fronteiras marítimas)',
  cidades: 'Cidades (população)',
  emissoes: 'Emissões de CO₂ per capita',
};
const LAYERS = { rios: 'Rios', lagos: 'Lagos', cidades: 'Grandes cidades', capitais: 'Capitais', disputas: 'Áreas disputadas', fronteirasMar: 'Limites marítimos', geleiras: 'Geleiras' };

export async function render(el, { params, globe }) {
  el.dataset.title = globe ? 'Globo terrestre' : 'Mapas interativos';
  const state = {
    mode: MODES[params.modo] ? params.modo : 'politico', proj: params.proj || (globe ? 'orthographic' : 'naturalEarth'), ind: store.ind[params.ind] ? params.ind : 'gdp_pc',
    scale: params.escala || 'auto', year: params.ano ? +params.ano : null, layers: new Set((params.camadas || '').split(',').filter(Boolean)),
  };
  el.innerHTML = `<div class="page-head"><div><h1>${globe ? 'Globo terrestre' : 'Mapas interativos'}</h1><p>${globe ? 'Arraste para girar o globo, use a roda do mouse ou os botões para aproximar. ' : 'Arraste para mover, role para aproximar. '}Clique em um país para abrir a ficha. Escolha o tipo de mapa, a projeção e as camadas sobrepostas.</p></div></div>
    <div class="controls" id="ctl">
      <label class="field" style="min-width:260px"><span>Tipo de mapa</span><select id="mode">${Object.entries(MODES).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="field"><span>Projeção</span><select id="proj">${Object.entries(PROJECTIONS).map(([k, v]) => `<option value="${k}">${v.name}</option>`).join('')}</select></label>
      <div id="indBox" class="row"></div>
      <label class="field" id="scaleBox"><span>Escala de cores</span><select id="scale"><option value="auto">Automática</option><option value="quantile">Quantis</option><option value="linear">Linear</option><option value="log">Logarítmica</option></select></label>
      <button class="btn" id="svg">⬇ SVG</button>
    </div>
    <div class="controls" id="layersBox"><span class="tiny">Camadas:</span>${Object.entries(LAYERS).map(([k, v]) => `<label class="chk"><input type="checkbox" data-l="${k}"> ${v}</label>`).join('')}</div>
    <div class="card" style="padding:8px"><div id="map"></div>
      <div class="row mt" id="timeBox" hidden style="padding:4px 8px"><button class="btn small" id="play">▶ Animar</button><input type="range" id="yr" style="flex:1"><b id="yrLbl"></b></div></div>
    <div class="grid g2 mt"><div class="card" id="side"></div><div class="card" id="about"></div></div><div id="src"></div>`;
  const $ = (s) => el.querySelector(s);
  $('#mode').value = state.mode;
  $('#proj').value = state.proj;
  $('#scale').value = state.scale;
  for (const c of el.querySelectorAll('[data-l]')) c.checked = state.layers.has(c.dataset.l);
  const picker = indicatorPicker($('#indBox'), { value: state.ind, onChange: (v) => { state.ind = v; state.year = null; draw(); } });
  const map = new WorldMap($('#map'), { height: Math.max(460, Math.min(innerHeight - 260, 720)), projection: state.proj, onClick: (id) => (location.hash = `#/pais/${id}`) });

  $('#mode').onchange = () => { state.mode = $('#mode').value; state.year = null; draw(); };
  $('#proj').onchange = () => { state.proj = $('#proj').value; map.setProjection(state.proj); sync(); };
  $('#scale').onchange = () => { state.scale = $('#scale').value; draw(); };
  $('#layersBox').onchange = (ev) => { const l = ev.target.dataset.l; if (!l) return; ev.target.checked ? state.layers.add(l) : state.layers.delete(l); drawLayers(); sync(); };
  $('#svg').onclick = () => downloadSVG(map.svgNode(), `atlas-mapa-${state.mode}`);

  const sync = () => setParams({ modo: state.mode, proj: state.proj !== (globe ? 'orthographic' : 'naturalEarth') && state.proj, ind: state.mode === 'tematico' ? state.ind : null, escala: state.scale !== 'auto' && state.scale, ano: state.year, camadas: [...state.layers].join(',') });

  // ---------- coropleta por indicador (com ano) ----------
  let playing = null;
  async function choropleth(indId, opts = {}) {
    const ind = store.ind[indId];
    let vm = Object.fromEntries(Object.entries(store.values[indId] || {}).map(([k, v]) => [k, v[0]]));
    let yLabel = 'mais recente disponível';
    const tb = $('#timeBox');
    if (ind.series && !opts.noTime) {
      tb.hidden = false;
      const s = await store.series(indId);
      const yr = $('#yr');
      yr.min = ind.seriesMin; yr.max = ind.seriesMax; yr.step = 1;
      if (state.year && state.year >= ind.seriesMin && state.year <= ind.seriesMax) {
        vm = {};
        for (const [k, arr] of Object.entries(s)) { const p = arr.find((x) => x[0] === state.year); if (p) vm[k] = p[1]; }
        yLabel = String(state.year);
      }
      yr.value = state.year || ind.seriesMax;
      $('#yrLbl').textContent = state.year || 'Mais recente';
      yr.oninput = () => { state.year = +yr.value; draw(); };
      $('#play').onclick = () => {
        if (playing) { clearInterval(playing); playing = null; $('#play').textContent = '▶ Animar'; return; }
        state.year = ind.seriesMin;
        $('#play').textContent = '⏸ Pausar';
        playing = setInterval(() => { state.year = state.year >= ind.seriesMax ? ind.seriesMin : state.year + 1; draw(); if (!document.body.contains(el)) clearInterval(playing); }, 450);
      };
    } else tb.hidden = true;
    const vals = Object.values(vm);
    const scaleMode = opts.scale || state.scale;
    // escala fixa ao animar: usa todos os valores da série para não "piscar"
    const sc = colorScale(vals, { ind, mode: scaleMode });
    map.setFill((id) => (vm[id] == null ? null : sc.color(vm[id])), sc.legend, `${ind.name} — ${yLabel}`);
    map.setTooltip((id) => `<div class="t-title">${flag(store.ent[id])}${esc(store.name(id))}</div><div class="t-val">${vm[id] == null ? 'Indisponível' : fmtText(vm[id], ind)}</div><div class="t-sub">${esc(ind.name)} · ${yLabel === 'mais recente disponível' ? (store.value(indId, id)?.year || '') : yLabel}</div>`);
    const top = Object.entries(vm).sort((a, b) => b[1] - a[1]);
    $('#side').innerHTML = `<h3>${esc(ind.name)}</h3><p class="tiny">${esc(ind.unit)} · ${vals.length} territórios com dado · ${yLabel}</p>
      <div class="grid g2"><div><h4>Maiores</h4>${top.slice(0, 8).map(([k, v], i) => `<div class="ind-row"><div class="name">${i + 1}. <a href="#/pais/${k}">${esc(store.name(k))}</a></div><div class="value">${fmtText(v, ind, { compact: true })}</div></div>`).join('')}</div>
      <div><h4>Menores</h4>${top.slice(-8).reverse().map(([k, v], i) => `<div class="ind-row"><div class="name">${top.length - i}. <a href="#/pais/${k}">${esc(store.name(k))}</a></div><div class="value">${fmtText(v, ind, { compact: true })}</div></div>`).join('')}</div></div>
      <a class="btn small mt" href="#/rankings?ind=${indId}">Ranking completo →</a>`;
    $('#about').innerHTML = `<h3>Sobre o dado</h3><p>${esc(ind.desc || ind.name)}</p><p class="tiny">Fonte: <a href="#/fontes#${ind.source}">${esc(store.srcById[ind.source]?.org)} — ${esc(store.srcById[ind.source]?.name)}</a>${ind.series ? ` · série ${ind.seriesMin}–${ind.seriesMax}` : ''}</p>`;
    $('#src').innerHTML = sourceNote([ind.source, 'naturalearth']);
  }

  function categorical(fn, title, note) {
    $('#timeBox').hidden = true;
    const groups = {};
    for (const e of store.entities) { const g = fn(e); if (g) groups[g] = (groups[g] || 0) + 1; }
    const names = Object.keys(groups).sort((a, b) => groups[b] - groups[a]);
    const cmap = Object.fromEntries(names.map((n, i) => [n, i < 8 ? color(i) : 'var(--text-muted)']));
    map.setFill((id) => { const e = store.ent[id]; const g = e && fn(e); return g ? cmap[g] : null; }, categoricalLegend(names.map((n) => ({ label: n, color: cmap[n], n: groups[n] }))), title);
    map.setTooltip((id) => { const e = store.ent[id]; return `<div class="t-title">${flag(e)}${esc(store.name(id))}</div><div>${esc((e && fn(e)) || 'Sem classificação')}</div>`; });
    $('#side').innerHTML = `<h3>${esc(title)}</h3>${names.map((n) => `<div class="ind-row"><div class="name"><i class="sw" style="display:inline-block;width:10px;height:10px;border-radius:2px;background:${cmap[n]};margin-right:6px"></i>${esc(n)}</div><div class="value">${groups[n]}</div></div>`).join('')}`;
    $('#about').innerHTML = `<h3>Sobre o mapa</h3><p>${note}</p>`;
  }

  function plain(fill = () => 'var(--map-land)') {
    $('#timeBox').hidden = true;
    map.setFill(fill, null);
    map.setTooltip((id) => `<div class="t-title">${flag(store.ent[id])}${esc(store.name(id))}</div>`);
  }

  // ---------- camadas ----------
  async function drawLayers(extra = []) {
    map.clearOverlays();
    const L = new Set([...state.layers, ...extra]);
    if (L.has('geleiras')) map.addOverlay('glaciers', topoOverlay(await store.layer('glaciers'), 'glaciers', { fill: '#eef6fb', opacity: 0.85, stroke: 'none' }));
    if (L.has('regioesFisicas')) {
      const t = await store.layer('regions');
      const C = { Desert: '#d9b26f', 'Range/mtn': '#8b6d4f', Plateau: '#b08d6a', Plain: '#9fc27a', Basin: '#7fae8f', Tundra: '#b9c9c9', Wetlands: '#6fa58b' };
      map.addOverlay('regions', topoOverlay(t, 'regions', { fill: (d) => C[d.properties.cls] || 'none', opacity: 0.45, stroke: (d) => (C[d.properties.cls] ? C[d.properties.cls] : 'none'), width: 0.6, tooltip: (d) => (C[d.properties.cls] ? `<div class="t-title">${esc(d.properties.name)}</div><div class="t-sub">${esc(d.properties.cls)} · ${esc(d.properties.region || '')}</div>` : null) }));
      map.setLegend(categoricalLegend(Object.entries({ Desert: 'Desertos', 'Range/mtn': 'Cordilheiras', Plateau: 'Planaltos', Plain: 'Planícies', Basin: 'Bacias', Tundra: 'Tundra', Wetlands: 'Áreas úmidas' }).map(([k, v]) => ({ label: v, color: C[k] }))) + categoricalLegend([{ label: 'Rios e lagos', color: '#3d8fd6' }, { label: 'Geleiras', color: '#eef6fb' }, { label: 'Picos (▲)', color: '#c0392b' }]), 'Mapa físico');
    }
    if (L.has('lagos')) map.addOverlay('lakes', topoOverlay(await store.layer('lakes'), 'lakes', { fill: '#3d8fd6', opacity: 0.9, stroke: '#3d8fd6', width: 0.4, tooltip: (d) => (d.properties.name ? `<div class="t-title">${esc(d.properties.name)}</div><div class="t-sub">Lago</div>` : null) }));
    if (L.has('rios')) map.addOverlay('rivers', topoOverlay(await store.layer('rivers'), 'rivers', { stroke: '#3d8fd6', width: 1, opacity: 1, tooltip: (d) => (d.properties.name ? `<div class="t-title">${esc(d.properties.name)}</div><div class="t-sub">Rio</div>` : null) }));
    if (L.has('fusos')) {
      const t = await store.layer('timezones');
      map.addOverlay('tz', topoOverlay(t, 'timezones', { fill: (d) => color(((Math.round(d.properties.zone) % 8) + 8) % 8), opacity: 0.35, stroke: 'var(--text-muted)', width: 0.4, tooltip: (d) => `<div class="t-title">${esc(d.properties.name)}</div><div class="t-sub">${esc(d.properties.places || '')}</div>` }));
    }
    if (L.has('ferrovias')) map.addOverlay('rail', topoOverlay(await store.layer('railroads'), 'railroads', { stroke: 'var(--s2)', width: 0.8, opacity: 1 }));
    if (L.has('fronteirasMar')) map.addOverlay('mar', topoOverlay(await store.layer('maritime'), 'maritime', { stroke: 'var(--s7)', width: 0.8, dash: '3 2' }));
    if (L.has('antartida')) map.addOverlay('ant', topoOverlay(await store.layer('antarctic'), 'antarctic', { fill: 'var(--s4)', opacity: 0.25, stroke: 'var(--s4)', width: 0.6, tooltip: (d) => `<div class="t-title">Reivindicação antártica</div><div>${esc(d.properties.name || '')}</div><div class="t-sub">${esc(d.properties.admin || '')}</div>` }));
    if (L.has('disputas')) {
      map.addOverlay('disp', topoOverlay(await store.layer('disputed'), 'disputed', { fill: 'var(--critical)', opacity: 0.45, stroke: 'var(--critical)', width: 0.8, tooltip: (d) => `<div class="t-title">${esc(d.properties.name)}</div><div>${esc(d.properties.note || 'Área disputada')}</div>` }));
      map.addOverlay('brk', topoOverlay(await store.layer('breakaway'), 'breakaway', { fill: 'var(--serious)', opacity: 0.5, stroke: 'var(--serious)', width: 0.8, tooltip: (d) => `<div class="t-title">${esc(d.properties.name)}</div><div>${esc(d.properties.note || d.properties.type || '')}</div>` }));
    }
    if (L.has('picos')) {
      const p = await store.points('peaks');
      const rows = p.data.filter((r) => r[2] === 'mountain' && r[3] != null && r[7] <= 6);
      map.addOverlay('peaks', (g, path, m) => {
        for (const r of rows) {
          const xy = m.project(r[5], r[4]);
          if (!xy) continue;
          g.append('path').attr('d', d3.symbol(d3.symbolTriangle, 26)()).attr('transform', `translate(${xy[0]},${xy[1]})`).attr('fill', '#c0392b').attr('stroke', 'var(--surface-1)').attr('stroke-width', 0.6)
            .on('mousemove', (ev) => showTip(`<div class="t-title">▲ ${esc(r[0])}</div><div class="t-val">${num(r[3], 0)} m</div><div class="t-sub">${esc(r[6] || '')}</div>`, ev))
            .on('mouseleave', hideTip);
        }
      });
    }
    if (L.has('aeroportos')) {
      const a = await store.points('airports');
      map.addOverlay('air', pointsOverlay(a.data, { lat: (r) => r[4], lon: (r) => r[5], r: (r) => (r[3] === 'major' ? 3.2 : 2), fill: 'var(--s1)', tooltip: (r) => `<div class="t-title">✈ ${esc(r[0])}</div><div class="t-sub">IATA ${r[1] || '—'} · ICAO ${r[2] || '—'} · ${esc(r[3] || '')}</div>` }));
    }
    if (L.has('portos')) {
      const p = await store.points('ports');
      map.addOverlay('ports', pointsOverlay(p.data, { lat: (r) => r[1], lon: (r) => r[2], r: () => 2, fill: 'var(--s3)', tooltip: (r) => `<div class="t-title">⚓ ${esc(r[0])}</div><div class="t-sub">Porto</div>` }));
    }
    if (L.has('cidades') || L.has('capitais') || L.has('cidadesTodas')) {
      const c = await store.points('cities');
      let rows = c.data;
      if (L.has('cidadesTodas')) rows = rows.filter((r) => r[5] >= 300000);
      else if (L.has('cidades')) rows = rows.filter((r) => r[5] >= 2000000 || (L.has('capitais') && r[8]));
      else rows = rows.filter((r) => r[8]);
      const maxPop = 4e7;
      map.addOverlay('cities', pointsOverlay(rows.sort((a, b) => (b[5] || 0) - (a[5] || 0)), {
        lat: (r) => r[3], lon: (r) => r[4], r: (r) => Math.max(2, Math.sqrt((r[5] || 0) / maxPop) * 18), fill: (r) => (r[8] ? 'var(--s2)' : 'var(--s4)'),
        tooltip: (r) => `<div class="t-title">${r[8] ? '★ ' : ''}${esc(r[0])}</div><div>${esc(r[2] || '')}${r[2] ? ' · ' : ''}${esc(store.name(r[1]))}</div><div class="t-val">${r[5] ? compact(r[5]) + ' hab.' : 'população indisponível'}</div><div class="t-sub">Estimativa Natural Earth (área urbana; ano variável)</div>`,
        onClick: (r) => (location.hash = `#/cidades?q=${encodeURIComponent(r[0])}&pais=${r[1]}`),
      }));
    }
  }

  // ---------- desenho por modo ----------
  async function draw() {
    if (playing && !(state.mode === 'tematico' || ['densidade', 'economico', 'idh', 'emissoes'].includes(state.mode))) { clearInterval(playing); playing = null; }
    $('#indBox').hidden = state.mode !== 'tematico';
    $('#scaleBox').hidden = !['tematico', 'densidade', 'economico', 'idh', 'emissoes'].includes(state.mode);
    picker.set(state.ind);
    const extra = [];
    const m = state.mode;
    if (m === 'politico') categorical((e) => e.continent, 'Continentes', 'Divisão por continente segundo a classificação regional do pacote world-countries (Américas separadas em Norte — incluindo América Central e Caribe — e Sul). Clique em um país para ver a ficha.');
    else if (m === 'status') categorical((e) => store.meta.statusLabels[e.status], 'Situação política', 'Estados-membros da ONU (193), observadores (Vaticano e Palestina), Estados de reconhecimento limitado, territórios dependentes e áreas de soberania indeterminada (Natural Earth). Ative “Áreas disputadas” para ver disputas e regiões separatistas.');
    else if (m === 'tematico') await choropleth(state.ind);
    else if (m === 'densidade') await choropleth('density', { scale: state.scale === 'auto' ? 'quantile' : state.scale });
    else if (m === 'economico') await choropleth('gdp_pc');
    else if (m === 'idh') await choropleth('hdi', { scale: state.scale === 'auto' ? 'linear' : state.scale });
    else if (m === 'emissoes') await choropleth('co2_pc');
    else if (m === 'climatico') categorical((e) => e.climateClass, 'Classe climática predominante', 'Classificação simplificada derivada automaticamente (por palavras-chave) do texto “Climate” do CIA World Factbook. É uma aproximação didática — não substitui a classificação de Köppen. O texto original aparece na ficha de cada país (aba Geografia).');
    else if (m === 'governo') categorical((e) => e.govCat, 'Forma de governo', 'Categorias derivadas do campo “Government type” do CIA World Factbook (última edição). Territórios dependentes aparecem como categoria própria.');
    else if (m === 'fisico') {
      plain(() => (document.documentElement.dataset.theme === 'light' ? '#e9e4d8' : '#3a3a34'));
      extra.push('regioesFisicas', 'rios', 'lagos', 'geleiras', 'picos');
      $('#side').innerHTML = '<h3>Mapa físico</h3><p>Desertos, cordilheiras, planaltos e planícies (Natural Earth 1:50m), rios e lagos principais, geleiras e picos com altitude. Passe o mouse para ver nomes.</p><a class="btn small" href="#/fisica">Geografia física em detalhe →</a>';
      $('#about').innerHTML = '<h3>Sobre o mapa</h3><p class="tiny">Feições físicas do Natural Earth (domínio público). Os picos mostram os principais cumes com altitude registrada no Natural Earth.</p>';
    } else if (m === 'fusos') {
      plain(() => 'var(--map-land)');
      extra.push('fusos');
      map.setLegend(categoricalLegend(d3.range(8).map((i) => ({ label: `UTC ${i}, ${i - 8}, ${i + 8}…`, color: color(i) }))), 'Fusos horários (cores cíclicas)');
      $('#side').innerHTML = '<h3>Fusos horários</h3><p>Zonas de fuso horário nominais (Natural Earth). Passe o mouse para ver o deslocamento em relação ao UTC. Não considera horário de verão.</p>';
      $('#about').innerHTML = '';
    } else if (m === 'infra') {
      plain(() => 'var(--map-land)');
      extra.push('aeroportos', 'portos', 'ferrovias');
      map.setLegend(categoricalLegend([{ label: 'Aeroportos', color: 'var(--s1)' }, { label: 'Portos', color: 'var(--s3)' }, { label: 'Ferrovias principais', color: 'var(--s2)' }]), 'Infraestrutura de transportes');
      $('#side').innerHTML = '<h3>Infraestrutura</h3><p>Aeroportos (893), portos (1.081) e ferrovias principais do Natural Earth 1:10m. Totais nacionais de aeroportos, portos e malha ferroviária estão nos rankings da categoria Infraestrutura.</p><a class="btn small" href="#/categoria/infraestrutura">Indicadores de infraestrutura →</a>';
      $('#about').innerHTML = '';
    } else if (m === 'geopolitico') {
      categorical((e) => store.meta.statusLabels[e.status], 'Situação política', 'Em vermelho: áreas disputadas (Natural Earth, 1:10m); em laranja: regiões separatistas/de facto; em violeta tracejado: limites marítimos; em amarelo: reivindicações territoriais na Antártida.');
      extra.push('disputas', 'fronteirasMar', 'antartida');
    } else if (m === 'cidades') {
      plain(() => 'var(--map-land)');
      extra.push('cidadesTodas');
      map.setLegend(categoricalLegend([{ label: 'Capitais nacionais', color: 'var(--s2)' }, { label: 'Outras cidades (≥ 300 mil)', color: 'var(--s4)' }]) + '<div class="tiny">Tamanho do círculo ∝ população</div>', 'Cidades');
      $('#side').innerHTML = '<h3>Cidades</h3><p>Cidades com 300 mil habitantes ou mais (estimativa Natural Earth, área urbana). Clique em uma cidade para abri-la na página de cidades.</p><a class="btn small" href="#/cidades">Todas as cidades →</a>';
      $('#about').innerHTML = '';
    }
    await drawLayers(extra);
    if (!['tematico', 'densidade', 'economico', 'idh', 'emissoes', 'politico', 'status', 'climatico', 'governo', 'geopolitico'].includes(m)) $('#src').innerHTML = sourceNote(['naturalearth']);
    else if (['politico', 'status', 'climatico', 'governo', 'geopolitico'].includes(m)) $('#src').innerHTML = sourceNote(['world_countries', 'factbook', 'naturalearth']);
    sync();
  }
  draw();
}
