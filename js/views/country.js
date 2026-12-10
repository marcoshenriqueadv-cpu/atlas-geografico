// Ficha completa de um país/território
import { store, prefs } from '../core/store.js';
import { fmt, fmtText, compact, num, esc } from '../core/format.js';
import { flag, statusBadge, indRow, entLink, kpi, sourceNote, toast, $$ } from '../core/ui.js';
import { WorldMap } from '../components/worldmap.js';
import { lineChart, pieChart, barChart } from '../components/charts.js';

const SECTION_PT = {
  Introduction: 'Introdução', Geography: 'Geografia', 'People and Society': 'Pessoas e sociedade', Environment: 'Meio ambiente', Government: 'Governo',
  Economy: 'Economia', Energy: 'Energia', Communications: 'Comunicações', Transportation: 'Transportes', 'Military and Security': 'Forças armadas e segurança',
  Space: 'Programa espacial', Terrorism: 'Terrorismo', 'Transnational Issues': 'Questões transnacionais',
};
const MARITIME_PT = { 'territorial sea': 'Mar territorial', 'contiguous zone': 'Zona contígua', 'exclusive economic zone': 'Zona econômica exclusiva', 'continental shelf': 'Plataforma continental' };

export async function render(el, { parts, params }) {
  const iso = parts[0];
  const e = store.ent[iso];
  if (!e) { el.innerHTML = `<div class="card"><h2>Território não encontrado</h2><p><a href="#/explorar">Ver todos os territórios</a></p></div>`; return; }
  el.dataset.title = e.name;
  const prof = await store.profile(iso);
  const D = prof?.details || {};
  const S = prof?.structured || {};
  const favs = prefs.get('favs', []);
  const isFav = favs.includes(iso);
  const sov = e.sovereign ? store.ent[e.sovereign] : null;
  const deps = store.entities.filter((x) => x.sovereign === iso);
  const tab = params.tab || 'resumo';

  el.innerHTML = `
    <div class="card mb"><div class="country-hero">
      ${flag(e, 'lg')}
      <div style="flex:1;min-width:240px"><h1>${esc(e.name)}</h1>
        <div class="sub">${esc(e.official || '')}${e.native?.length ? ' · ' + e.native.map(esc).join(' / ') : ''}</div>
        <div class="row mt" style="margin-top:8px">${statusBadge(e)}${e.continent ? `<span class="badge">${esc(e.continent)}</span>` : ''}${e.subregion && e.subregion !== e.continent ? `<span class="badge">${esc(e.subregion)}</span>` : ''}
          ${e.landlocked ? '<span class="badge">Sem litoral</span>' : ''}${e.sids ? '<span class="badge">SIDS</span>' : ''}${e.ldc ? '<span class="badge">LDC</span>' : ''}
          ${e.hdiGroup ? `<span class="badge">IDH ${{ 'Very High': 'muito alto', High: 'alto', Medium: 'médio', Low: 'baixo' }[e.hdiGroup] || e.hdiGroup}${e.hdiRank ? ' · #' + e.hdiRank : ''}</span>` : ''}
          <span class="badge">ISO ${e.id}${e.iso2 ? ' / ' + e.iso2 : ''}</span></div>
        ${sov ? `<div class="mt tiny">Território vinculado a ${entLink(sov.id)}${D.dependencyStatus ? ' — ' + esc(D.dependencyStatus.slice(0, 180)) : ''}</div>` : ''}
        ${e.partialNote ? `<div class="notice warn mt">${esc(e.partialNote)}</div>` : ''}
      </div>
      <div class="row"><button class="btn" id="fav">${isFav ? '★ Favorito' : '☆ Favoritar'}</button><a class="btn" href="#/comparar?ids=${iso}">⚖️ Comparar</a>
        <a class="btn" href="#/subdivisoes/${iso}">🧩 Subdivisões</a><button class="btn" onclick="print()">🖨️</button></div>
    </div></div>
    <div class="tabs" id="tabs">${[['resumo', 'Resumo'], ['indicadores', 'Todos os indicadores'], ['historico', 'Séries históricas'], ['sociedade', 'Sociedade'], ['economia', 'Economia e comércio'], ['politica', 'Governo e política'], ['geografia', 'Geografia'], ['factbook', 'Ficha completa (Factbook)']].map(([k, l]) => `<button data-tab="${k}" class="${k === tab ? 'active' : ''}">${l}</button>`).join('')}</div>
    <div id="tabBody"></div>`;

  el.querySelector('#fav').onclick = () => {
    const f = prefs.get('favs', []);
    const n = f.includes(iso) ? f.filter((x) => x !== iso) : [...f, iso];
    prefs.set('favs', n);
    el.querySelector('#fav').textContent = n.includes(iso) ? '★ Favorito' : '☆ Favoritar';
    toast(n.includes(iso) ? 'Adicionado aos favoritos' : 'Removido dos favoritos');
  };
  const body = el.querySelector('#tabBody');
  const show = (k) => {
    $$('#tabs button', el).forEach((b) => b.classList.toggle('active', b.dataset.tab === k));
    history.replaceState(null, '', `#/pais/${iso}${k !== 'resumo' ? '?tab=' + k : ''}`);
    ({ resumo, indicadores, historico, sociedade, economia, politica, geografia, factbook }[k])(body);
  };
  el.querySelector('#tabs').onclick = (ev) => { const b = ev.target.closest('[data-tab]'); if (b) show(b.dataset.tab); };

  // ---------------- abas ----------------
  function resumo(b) {
    const v = (id) => store.value(id, iso);
    const k = (lbl, id, extra = '') => { const x = v(id); return kpi(lbl, x ? fmt(x.v, id) : '<span class="na">Indisponível</span>', x ? `${x.year || ''} ${extra}` : ''); };
    b.innerHTML = `
      <div class="grid g4 mb">${k('População', 'population')}${k('Área total', 'area')}${k('Densidade', 'density')}${k('PIB nominal', 'gdp')}
        ${k('PIB per capita (nominal)', 'gdp_pc')}${k('IDH', 'hdi')}${k('Expectativa de vida', 'life_exp')}${k('Emissões de CO₂ per capita', 'co2_pc')}</div>
      <div class="grid g2">
        <div class="card"><h3>Localização</h3><div id="locMap"></div><p class="tiny">${esc(D.location || '')}</p></div>
        <div class="card"><h3>Dados gerais</h3><div class="kv">
          <div>Capital</div><div>${esc((e.capital || []).join(', ') || e.capitalFb || '—')}${D.capitalCoords ? ` <span class="tiny">(${esc(D.capitalCoords)})</span>` : ''}</div>
          <div>Continente / região</div><div>${esc([e.continent, e.subregion].filter(Boolean).join(' · ') || '—')}</div>
          <div>Forma de governo</div><div>${esc(e.govTypePt || e.govType || D.govTypeFull || '—')}${e.govCat ? `<div class="tiny">${esc(e.govCat)}</div>` : ''}</div>
          <div>Idiomas</div><div>${esc((e.languages || []).join(', ') || '—')}</div>
          <div>Moeda</div><div>${(e.currencies || []).map((c) => `${esc(c.name)} (${c.code}${c.symbol ? ' · ' + esc(c.symbol) : ''})`).join(', ') || '—'}</div>
          <div>Independência</div><div>${esc((D.independence || '—').split('\n')[0])}</div>
          <div>Fuso (capital)</div><div>${esc(D.timeDiff || '—')}</div>
          <div>Código telefônico / domínio</div><div>${esc(e.phone || '—')} · ${esc((e.tld || []).join(', ') || '—')}</div>
          <div>Gentílico (inglês)</div><div>${esc(e.demonym || '—')}</div>
          <div>Clima (classe derivada)</div><div>${esc(e.climateClass || '—')}</div>
          <div>Ponto mais alto</div><div>${e.highPoint ? esc(e.highPoint) + ' — ' + fmt(store.num('elev_max', iso), 'elev_max') : '—'}</div>
          <div>Ponto mais baixo</div><div>${e.lowPoint ? esc(e.lowPoint) + ' — ' + fmt(store.num('elev_min', iso), 'elev_min') : '—'}</div>
        </div></div>
        <div class="card"><h3>Fronteiras terrestres</h3><div id="bordersBox"></div></div>
        <div class="card"><h3>${deps.length ? 'Territórios dependentes' : 'Organizações (seleção)'}</h3><div id="depsBox"></div></div>
        ${D.background ? `<div class="card span2"><h3>Contexto histórico</h3><div class="text-block">${esc(D.background)}</div><div class="src">Texto original do CIA World Factbook (inglês)</div></div>` : ''}
      </div>`;
    const m = new WorldMap(b.querySelector('#locMap'), { height: 300, selected: [iso], fill: (id) => (id === iso ? 'var(--s2)' : (e.borders || []).includes(id) ? 'var(--s1)' : 'var(--map-land)'), onClick: (id) => (location.hash = `#/pais/${id}`) });
    if (store.featById[iso]) setTimeout(() => m.zoomTo(iso), 50);
    else m.setNote('Sem geometria própria neste mapa (território incluído em outro polígono ou muito pequeno).');
    store.list('borders').then((B) => {
      const mine = B.filter((x) => x.a === iso);
      const list = mine.length ? mine.map((x) => `<div class="ind-row"><div class="name">${x.b ? entLink(x.b) : esc(x.bName)}</div><div class="value">${num(x.km, 0)} km</div></div>`).join('')
        : (e.borders || []).map((b2) => `<div class="ind-row"><div class="name">${entLink(b2)}</div><div class="value"></div></div>`).join('');
      b.querySelector('#bordersBox').innerHTML = (list || '<p class="muted">Sem fronteiras terrestres (território insular ou isolado).</p>') +
        `<div class="ind-row"><div class="name">Litoral</div><div class="value">${fmt(store.num('coastline', iso), 'coastline')}</div></div>` +
        (D.maritime?.length ? `<h4 class="mt">Reivindicações marítimas</h4>` + D.maritime.map(([k2, t]) => `<div class="ind-row"><div class="name">${MARITIME_PT[k2] || k2}</div><div class="value" style="font-weight:400">${esc(t)}</div></div>`).join('') : '') +
        '<div class="src">Factbook (extensões) · world-countries (vizinhos)</div>';
    });
    store.loadOrgs().then((orgs) => {
      if (deps.length) { b.querySelector('#depsBox').innerHTML = deps.map((d) => `<div class="ind-row"><div class="name">${entLink(d.id)}</div><div class="value">${fmt(store.num('population', d.id), 'population')}</div></div>`).join(''); return; }
      const mine = orgs.filter((o) => o.members.some((m2) => m2[0] === iso));
      const key = ['UN', 'EU', 'NATO', 'G-20', 'G-7', 'BRICS', 'OECD', 'Mercosur', 'ASEAN', 'AU', 'OPEC', 'CPLP', 'C', 'Arab League', 'OAS', 'CIS', 'SCO', 'APEC', 'CELAC', 'WTO'];
      const sel = mine.filter((o) => key.includes(o.code));
      b.querySelector('#depsBox').innerHTML = sel.length ? `<div class="row">${sel.map((o) => `<a class="chip" href="#/organizacoes?org=${encodeURIComponent(o.code)}">${esc(o.name || o.code)}${o.members.find((m2) => m2[0] === iso)[1] !== 'membro' ? ` <span class="tiny">(${o.members.find((m2) => m2[0] === iso)[1]})</span>` : ''}</a>`).join('')}</div><p class="tiny mt">Participa de ${mine.length} organizações no total — veja a aba “Governo e política”.</p>` : '<p class="muted">Sem registros de participação.</p>';
    });
  }

  function indicadores(b) {
    b.innerHTML = `<div class="row mb"><input type="search" id="indFilter" placeholder="Filtrar indicadores…" style="min-width:280px"><label class="chk"><input type="checkbox" id="onlyAvail" checked> Ocultar indisponíveis</label></div><div class="grid g2" id="indGrid"></div>`;
    const draw = () => {
      const q = b.querySelector('#indFilter').value.toLowerCase();
      const only = b.querySelector('#onlyAvail').checked;
      b.querySelector('#indGrid').innerHTML = store.meta.categories.map((c) => {
        const inds = store.byCategory(c.id).filter((i) => (!q || i.name.toLowerCase().includes(q)) && (!only || store.value(i.id, iso)));
        if (!inds.length) return '';
        return `<div class="card"><h3>${c.icon} ${esc(c.name)}</h3>${inds.map((i) => indRow(i.id, iso)).join('')}</div>`;
      }).join('') || '<div class="empty">Nenhum indicador.</div>';
    };
    b.querySelector('#indFilter').oninput = draw;
    b.querySelector('#onlyAvail').onchange = draw;
    draw();
  }

  async function historico(b) {
    const avail = store.indicators.filter((i) => i.series);
    const cur = params.ind && store.ind[params.ind] ? params.ind : 'population';
    b.innerHTML = `<div class="controls"><label class="field"><span>Indicador com série</span><select id="hInd">${store.meta.categories.map((c) => {
      const items = avail.filter((i) => i.category === c.id); return items.length ? `<optgroup label="${esc(c.name)}">${items.map((i) => `<option value="${i.id}" ${i.id === cur ? 'selected' : ''}>${esc(i.name)}</option>`).join('')}</optgroup>` : '';
    }).join('')}</select></label>
      <label class="field"><span>Comparar com</span><select id="hCmp"><option value="">— nenhum —</option><option value="world">Mundo</option>${(e.borders || []).map((x) => `<option value="${x}">${esc(store.name(x))}</option>`).join('')}</select></label>
      <label class="chk"><input type="checkbox" id="hLog"> Escala log</label></div>
      <div class="card"><div id="hChart"></div><div id="hTable" class="mt"></div></div>`;
    const draw = async () => {
      const id = b.querySelector('#hInd').value, cmp = b.querySelector('#hCmp').value;
      const s = await store.series(id);
      const ind = store.ind[id];
      const series = [{ id: iso, label: e.name, points: s[iso] || [] }];
      if (cmp === 'world' && store.world.series[id]) series.push({ id: 'w', label: 'Mundo', points: store.world.series[id] });
      else if (cmp && s[cmp]) series.push({ id: cmp, label: store.name(cmp), points: s[cmp] });
      lineChart(b.querySelector('#hChart'), series, { format: (v) => fmtText(v, ind, { compact: true }), log: b.querySelector('#hLog').checked });
      const pts = s[iso] || [];
      if (pts.length > 1) {
        const [y0, v0] = pts[0], [y1, v1] = pts[pts.length - 1];
        const cagr = v0 > 0 && v1 > 0 ? (Math.pow(v1 / v0, 1 / (y1 - y0)) - 1) * 100 : null;
        b.querySelector('#hTable').innerHTML = `<div class="grid g4">${kpi(`Primeiro valor (${y0})`, fmt(v0, ind))}${kpi(`Último valor (${y1})`, fmt(v1, ind))}${kpi('Variação total', v0 ? num(((v1 - v0) / Math.abs(v0)) * 100, 1) + '%' : '—')}${kpi('Taxa média anual (CAGR)', cagr != null ? num(cagr, 2) + '% a.a.' : '—')}</div>
          <div class="src mt">${esc(ind.name)} (${esc(ind.unit)}) — fonte: ${esc(store.srcById[ind.source]?.org || ind.source)}</div>`;
      } else b.querySelector('#hTable').innerHTML = '<p class="na">Série indisponível para este território.</p>';
    };
    b.querySelector('#hInd').onchange = draw; b.querySelector('#hCmp').onchange = draw; b.querySelector('#hLog').onchange = draw;
    draw();
  }

  function pieCard(title, items, note) {
    if (!items?.length) return '';
    const id = 'p' + Math.random().toString(36).slice(2);
    setTimeout(() => { const n = document.getElementById(id); if (n) pieChart(n, items.map((x) => ({ label: x.name || x.label, value: x.pct ?? x.value })), { format: (v) => num(v, 1) + '%' }); });
    return `<div class="card"><h3>${title}</h3><div id="${id}"></div><div class="src">${note || 'CIA World Factbook — nomes no original (inglês)'}</div></div>`;
  }

  function sociedade(b) {
    const age = S.ageStructure || [];
    b.innerHTML = `<div class="grid g2">
      <div class="card"><h3>Estrutura etária</h3><div id="ageChart"></div><div class="src">CIA World Factbook</div></div>
      <div class="card"><h3>Demografia</h3>${['population', 'pop_growth', 'birth_rate', 'death_rate', 'net_migration', 'fertility', 'median_age', 'urban_pct', 'urban_pop', 'sex_ratio', 'dep_ratio'].map((i) => indRow(i, iso)).join('')}</div>
      ${pieCard('Grupos étnicos', S.ethnic)}${pieCard('Religiões', S.religions)}${pieCard('Idiomas falados', S.languages)}
      <div class="card"><h3>Saúde e educação</h3>${['life_exp', 'infant_mort', 'maternal_mort', 'physicians', 'hospital_beds', 'literacy', 'school_life', 'eys', 'mys', 'water_access', 'sanitation'].map((i) => indRow(i, iso)).join('')}</div>
      ${D.popDistribution ? `<div class="card span2"><h3>Distribuição da população</h3><p class="text-block">${esc(D.popDistribution)}</p></div>` : ''}
    </div>`;
    if (age.length) {
      const data = [];
      age.forEach((a) => { if (a.male != null) { data.push({ id: a.group + 'm', label: `${a.group} anos — homens`, value: a.male, color: 'var(--s1)' }); data.push({ id: a.group + 'f', label: `${a.group} anos — mulheres`, value: a.female, color: 'var(--s5)' }); } else data.push({ id: a.group, label: `${a.group} anos`, value: a.pct, color: 'var(--s1)' }); });
      barChart(b.querySelector('#ageChart'), data, { format: age[0].male != null ? compact : (v) => num(v, 1) + '%' });
    } else b.querySelector('#ageChart').innerHTML = '<p class="na">Indisponível.</p>';
  }

  function economia(b) {
    b.innerHTML = `<div class="grid g2">
      <div class="card"><h3>Principais indicadores</h3>${['gdp', 'gdp_ppp', 'gdp_pc', 'gdp_pc_ppp', 'gdp_growth', 'inflation', 'unemployment', 'public_debt', 'gini', 'poverty', 'labor_force'].map((i) => indRow(i, iso)).join('')}</div>
      <div class="card"><h3>Composição do PIB por setor</h3><div id="sectors"></div>
        <h3 class="mt">Comércio exterior</h3>${['exports', 'imports', 'trade_balance', 'trade_openness', 'current_account', 'reserves', 'external_debt', 'remittances'].map((i) => indRow(i, iso)).join('')}</div>
      ${pieCard('Destinos das exportações', S.exportPartners)}${pieCard('Origens das importações', S.importPartners)}
      <div class="card span2"><h3>Produtos e setores</h3><div class="kv">
        <div>Exportações — produtos</div><div>${esc(S.exportCommodities || '—')}</div><div>Importações — produtos</div><div>${esc(S.importCommodities || '—')}</div>
        <div>Produtos agrícolas</div><div>${esc(S.agriProducts || '—')}</div><div>Indústrias</div><div>${esc(S.industries || '—')}</div>
        <div>Moeda (Factbook)</div><div>${esc(D.currency || '—')}</div></div>
        ${S.economicOverview ? `<h4 class="mt">Panorama econômico</h4><p class="text-block">${esc(S.economicOverview)}</p>` : ''}<div class="src">CIA World Factbook (texto original em inglês)</div></div>
    </div>`;
    const sec = ['sector_agri', 'sector_ind', 'sector_serv'].map((i) => ({ label: store.ind[i].name.replace(/^Setor (de )?/, ''), value: store.num(i, iso) })).filter((x) => x.value != null);
    if (sec.length) pieChart(b.querySelector('#sectors'), sec, { format: (v) => num(v, 1) + '% do PIB', size: 180 }); else b.querySelector('#sectors').innerHTML = '<p class="na">Indisponível.</p>';
  }

  async function politica(b) {
    const orgs = await store.loadOrgs();
    const mine = orgs.filter((o) => o.members.some((m2) => m2[0] === iso));
    b.innerHTML = `<div class="grid g2">
      <div class="card"><h3>Sistema político</h3><div class="kv">
        <div>Forma de governo</div><div>${esc(D.govTypeFull || '—')}${e.govTypePt ? `<div class="tiny">${esc(e.govTypePt)}</div>` : ''}</div>
        <div>Chefe de Estado</div><div>${esc(D.chiefState || '—')}</div><div>Chefe de governo</div><div>${esc(D.headGov || '—')}</div>
        <div>Legislativo</div><div>${esc(D.legislature || '—')}${D.legStructure ? ` (${esc(D.legStructure)})` : ''}</div>
        <div>Sistema jurídico</div><div>${esc(D.legal || '—')}</div><div>Sufrágio</div><div>${esc(D.suffrage || '—')}</div>
        <div>Constituição</div><div>${esc(D.constitution || '—')}</div><div>Independência</div><div>${esc(D.independence || '—')}</div><div>Data nacional</div><div>${esc(D.holiday || '—')}</div>
      </div><div class="src">CIA World Factbook — cargos e datas conforme a última edição (fev/2026); podem estar desatualizados.</div></div>
      <div class="card"><h3>Divisões administrativas</h3><p class="text-block">${esc(D.adminDiv || '—')}</p><a class="btn small" href="#/subdivisoes/${iso}">Ver no mapa de subdivisões →</a>
        <h3 class="mt">Indicadores</h3>${['women_parl', 'seats_lower', 'military_exp', 'heritage_sites', 'refugees', 'idps', 'orgs_count'].map((i) => indRow(i, iso)).join('')}</div>
      <div class="card span2"><h3>Organizações internacionais (${mine.length})</h3><div class="row">${mine.map((o) => { const st = o.members.find((m2) => m2[0] === iso)[1]; return `<a class="chip" href="#/organizacoes?org=${encodeURIComponent(o.code)}" title="${esc(o.name || o.code)}">${esc(o.code)}${st !== 'membro' ? ` <span class="tiny">${esc(st)}</span>` : ''}</a>`; }).join('') || '<span class="na">Sem registros.</span>'}</div></div>
      ${S.parties ? `<div class="card span2"><h3>Partidos políticos</h3><p class="text-block">${esc(S.parties)}</p></div>` : ''}
    </div>`;
  }

  function geografia(b) {
    b.innerHTML = `<div class="grid g2">
      <div class="card"><h3>Território e relevo</h3>${['area', 'area_land', 'area_water', 'water_pct', 'coastline', 'land_boundaries', 'elev_max', 'elev_min', 'elev_mean', 'relief_range', 'borders_count'].map((i) => indRow(i, iso)).join('')}</div>
      <div class="card"><h3>Uso da terra e recursos</h3><div id="landUse"></div>${['forest', 'irrigated', 'water_renewable', 'co2_luc'].map((i) => indRow(i, iso)).join('')}</div>
      <div class="card span2"><div class="kv">
        <div>Clima</div><div>${esc(D.climate || '—')}</div><div>Relevo</div><div>${esc(D.terrain || '—')}</div>
        <div>Recursos naturais</div><div>${esc(D.resources || '—')}</div><div>Riscos naturais</div><div class="text-block">${esc(D.hazards || '—')}</div>
        <div>Questões ambientais</div><div>${esc(D.envIssues || '—')}</div><div>Comparação de área</div><div>${esc(D.areaComparative || '—')}</div>
        <div>Acordos ambientais</div><div>${esc(S.envAgreements || '—')}</div><div>Patrimônio Mundial (seleção)</div><div>${esc(S.heritage || '—')}</div>
      </div><div class="src">CIA World Factbook (texto original em inglês)</div></div></div>`;
    const lu = [['land_arable', 'Terras aráveis'], ['land_pasture', 'Pastagens'], ['forest', 'Florestas']].map(([i, l]) => ({ label: l, value: store.num(i, iso) })).filter((x) => x.value != null);
    const agri = store.num('land_agri', iso);
    if (lu.length) {
      const sum = lu.reduce((s, x) => s + x.value, 0) + (agri != null ? Math.max(0, agri - (store.num('land_arable', iso) || 0) - (store.num('land_pasture', iso) || 0)) : 0);
      if (agri != null) lu.push({ label: 'Culturas permanentes', value: Math.max(0, agri - (store.num('land_arable', iso) || 0) - (store.num('land_pasture', iso) || 0)) });
      if (sum < 100) lu.push({ label: 'Outros usos', value: 100 - sum });
      pieChart(b.querySelector('#landUse'), lu, { format: (v) => num(v, 1) + '%', size: 170 });
    }
  }

  function factbook(b) {
    if (!prof?.factbook) { b.innerHTML = '<div class="card"><p class="na">Este território não possui ficha no CIA World Factbook.</p></div>'; return; }
    b.innerHTML = `<div class="notice mb">Ficha completa do CIA World Factbook (arquivo final de fevereiro de 2026, código GEC <code>${prof.gec}</code>). Os textos estão no idioma original (inglês). Use o filtro para localizar campos.</div>
      <input type="search" id="fbq" placeholder="Filtrar campos (ex.: rivers, ports, election)…" style="min-width:320px" class="mb">
      <div id="fbBody"></div>`;
    const draw = () => {
      const q = b.querySelector('#fbq').value.toLowerCase();
      b.querySelector('#fbBody').innerHTML = prof.factbook.map(([sec, rows]) => {
        const r = rows.filter(([l, t]) => !q || l.toLowerCase().includes(q) || t.toLowerCase().includes(q));
        if (!r.length) return '';
        return `<div class="card mb fb-section"><h3>${esc(SECTION_PT[sec] || sec)} <span class="tiny">${esc(sec)}</span></h3>${r.map(([l, t]) => `<div class="fb-row"><div>${esc(l)}</div><div>${esc(t)}</div></div>`).join('')}</div>`;
      }).join('') || '<div class="empty">Nenhum campo corresponde ao filtro.</div>';
    };
    b.querySelector('#fbq').oninput = draw;
    draw();
  }

  show(tab);
  el.append(Object.assign(document.createElement('div'), { innerHTML: sourceNote(['factbook', 'wb_pop', 'wb_gdp', 'undp_hdr', 'owid_co2', 'owid_energy', 'world_countries', 'naturalearth']) }));
}
