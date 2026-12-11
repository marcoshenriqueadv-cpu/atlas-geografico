// ATLAS DATA — inicialização, roteamento (hash), menu lateral e pesquisa global.
import { store, prefs, norm } from './core/store.js';
import { esc } from './core/format.js';
import { h, $, flag, toast } from './core/ui.js';

// Registro de rotas: [padrão, módulo, rótulo do menu, ícone, grupo]. Novas páginas entram aqui.
const ROUTES = [
  ['', 'dashboard', 'Painel mundial', '🌐', 'Visão geral'],
  ['explorar', 'explore', 'Explorar territórios', '🗂️', 'Visão geral'],
  ['mapas', 'maps', 'Mapas interativos', '🗺️', 'Visão geral'],
  ['globo', 'maps', 'Globo terrestre', '🌍', 'Visão geral'],
  ['comparar', 'compare', 'Comparar países', '⚖️', 'Análise'],
  ['rankings', 'rankings', 'Rankings', '🏆', 'Análise'],
  ['graficos', 'charts', 'Gráficos', '📈', 'Análise'],
  ['tabela', 'table', 'Tabelas personalizadas', '📋', 'Análise'],
  ['ferramentas', 'tools', 'Calculadoras', '🧮', 'Análise'],
  ['categoria', 'category', null, null, null],
  ['subdivisoes', 'subdivisions', 'Estados e províncias', '🧩', 'Escalas'],
  ['cidades', 'cities', 'Cidades', '🏙️', 'Escalas'],
  ['fisica', 'physical', 'Geografia física', '⛰️', 'Temas'],
  ['geopolitica', 'geopolitics', 'Geopolítica e soberania', '🏛️', 'Temas'],
  ['organizacoes', 'organizations', 'Organizações internacionais', '🤝', 'Temas'],
  ['historia', 'history', 'Mapas históricos', '📜', 'Temas'],
  ['jogo', 'game', 'Jogo ATLAS', '🎮', 'Jogo'],
  ['quiz', 'game', null, null, null],
  ['dados', 'catalog', 'Catálogo de indicadores', '🗃️', 'Sobre os dados'],
  ['fontes', 'sources', 'Fontes e metodologia', '📚', 'Sobre os dados'],
  ['pais', 'country', null, null, null],
  ['favoritos', 'favorites', null, null, null],
  ['aleatorio', 'random', null, null, null],
];

function renderNav() {
  const nav = document.getElementById('sidebar');
  let html = '', group = null;
  for (const [path, , label, icon, grp] of ROUTES) {
    if (path === 'categoria') {
      html += `<div class="nav-group">Categorias de dados</div>` + store.meta.categories.map((c) => `<a href="#/categoria/${c.id}" data-path="categoria/${c.id}"><span class="ico">${c.icon}</span>${esc(c.name)}</a>`).join('');
      group = 'cat';
      continue;
    }
    if (!label) continue;
    if (grp !== group) { html += `<div class="nav-group">${grp}</div>`; group = grp; }
    html += `<a href="#/${path}" data-path="${path}"><span class="ico">${icon}</span>${label}</a>`;
  }
  html += `<div class="nav-group">ATLAS DATA v${store.meta.version}</div><div class="tiny" style="padding:0 10px">${store.meta.counts.entities} territórios · ${store.meta.counts.indicators} indicadores · ${store.meta.counts.series} séries históricas. Dados coletados em ${store.meta.fetched}.</div>`;
  nav.innerHTML = html;
}

function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [pathPart, query = ''] = raw.split('?');
  const parts = pathPart.split('/').filter(Boolean).map(decodeURIComponent);
  const params = Object.fromEntries(new URLSearchParams(query));
  return { parts, params, path: parts[0] || '' };
}

let current = null;
async function route() {
  const { parts, params, path } = parseHash();
  const r = ROUTES.find((x) => x[0] === path) || ROUTES[0];
  const view = document.getElementById('view');
  document.body.classList.remove('menu-open');
  for (const a of document.querySelectorAll('.sidebar a')) {
    const p = a.dataset.path;
    a.classList.toggle('active', p === (path === 'categoria' ? `categoria/${parts[1]}` : path));
  }
  const token = (current = Symbol());
  try {
    const mod = await import(`./views/${r[1]}.js`);
    if (token !== current) return;
    view.innerHTML = '';
    const el = h('<div class="page"></div>');
    view.append(el);
    if (path !== 'mapas' || !params.keep) window.scrollTo(0, 0);
    await mod.render(el, { parts: parts.slice(1), params, path, globe: path === 'globo' });
    document.title = (el.dataset.title ? el.dataset.title + ' · ' : '') + 'ATLAS DATA';
  } catch (e) {
    console.error(e);
    view.innerHTML = `<div class="card"><h2>Ops — algo deu errado</h2><p class="muted">${esc(e.message)}</p><p><a href="#/">Voltar ao painel</a></p></div>`;
  }
}

/** Atualiza a query string sem recarregar a página */
export function setParams(params, replace = true) {
  const { parts } = parseHash();
  const q = new URLSearchParams(Object.entries(params).filter(([, v]) => v != null && v !== '' && v !== false)).toString();
  const hash = `#/${parts.map(encodeURIComponent).join('/')}${q ? '?' + q : ''}`;
  if (replace) history.replaceState(null, '', hash); else history.pushState(null, '', hash);
}

// ---------------- pesquisa global ----------------
let searchIndex = null, extraLoaded = false;
function baseIndex() {
  const idx = [];
  for (const e of store.entities) idx.push({ t: 'Países e territórios', label: e.name, sub: `${e.nameEn !== e.name ? e.nameEn + ' · ' : ''}${e.continent || ''}`, href: `#/pais/${e.id}`, keys: norm([e.name, e.nameEn, e.official, e.id, e.iso2, ...(e.capital || []), ...(e.native || [])].join(' ')), e, w: 3 });
  for (const e of store.entities) for (const c of e.capital || []) idx.push({ t: 'Capitais', label: c, sub: `Capital de ${e.name}`, href: `#/pais/${e.id}`, keys: norm(c), e, w: 2 });
  for (const i of store.indicators) idx.push({ t: 'Indicadores', label: i.name, sub: store.catById[i.category]?.name, href: `#/rankings?ind=${i.id}`, keys: norm(i.name + ' ' + i.unit + ' ' + i.id), w: 2 });
  for (const c of store.meta.categories) idx.push({ t: 'Categorias', label: c.name, sub: 'Categoria de dados', href: `#/categoria/${c.id}`, keys: norm(c.name), w: 2 });
  for (const [path, , label] of ROUTES) if (label) idx.push({ t: 'Ferramentas', label, sub: 'Página', href: `#/${path}`, keys: norm(label), w: 1 });
  return idx;
}
async function loadExtra() {
  if (extraLoaded) return;
  extraLoaded = true;
  const [adm, cities, peaks, rivers, lakes, orgs, regions, marine, oceans] = await Promise.all([
    store.admin1Index(), store.points('cities'), store.points('peaks'), store.list('rivers'), store.list('lakes'), store.loadOrgs(), store.layer('regions'), store.layer('marine'), store.list('oceans'),
  ]);
  for (const [iso, rows] of Object.entries(adm.data)) for (const r of rows) searchIndex.push({ t: 'Estados, províncias e regiões', label: r[2] || r[1], sub: `${r[3] || r[4] || 'Subdivisão'} · ${store.name(iso)}`, href: `#/subdivisoes/${iso}?sel=${encodeURIComponent(r[0])}`, keys: norm(`${r[1]} ${r[2] || ''} ${r[5] || ''}`), w: 1 });
  for (const c of cities.data) searchIndex.push({ t: 'Cidades', label: c[0], sub: `${c[2] ? c[2] + ' · ' : ''}${store.name(c[1])}${c[5] ? ' · ' + Intl.NumberFormat('pt-BR', { notation: 'compact' }).format(c[5]) + ' hab.' : ''}`, href: `#/cidades?q=${encodeURIComponent(c[0])}&pais=${c[1]}`, keys: norm(c[0]), w: c[8] ? 1.5 : 0.8 + Math.min(0.6, (c[5] || 0) / 2e7) });
  for (const p of peaks.data) searchIndex.push({ t: 'Montanhas e relevo', label: p[0], sub: `${p[3] != null ? p[3] + ' m · ' : ''}${p[6] || ''}`, href: `#/fisica?tab=montanhas&q=${encodeURIComponent(p[0])}`, keys: norm(p[0] + ' ' + p[1]), w: 1 });
  for (const r of rivers) searchIndex.push({ t: 'Rios', label: r.name, sub: `${r.length.toLocaleString('pt-BR')} km`, href: `#/fisica?tab=rios&q=${encodeURIComponent(r.name)}`, keys: norm(r.name), w: 1.2 });
  for (const l of lakes) searchIndex.push({ t: 'Lagos', label: l.name, sub: `${l.area.toLocaleString('pt-BR')} km²`, href: `#/fisica?tab=lagos&q=${encodeURIComponent(l.name)}`, keys: norm(l.name), w: 1 });
  for (const o of orgs) searchIndex.push({ t: 'Organizações', label: o.name ? `${o.name} (${o.code})` : o.code, sub: `${o.members.length} participantes`, href: `#/organizacoes?org=${encodeURIComponent(o.code)}`, keys: norm(o.code + ' ' + (o.name || '')), w: 1.1 });
  for (const f of regions.objects.regions.geometries) searchIndex.push({ t: 'Regiões físicas', label: f.properties.name, sub: f.properties.cls, href: `#/fisica?tab=regioes&q=${encodeURIComponent(f.properties.name)}`, keys: norm(f.properties.name + ' ' + f.properties.name_en), w: 1 });
  for (const f of marine.objects.marine.geometries) searchIndex.push({ t: 'Oceanos e mares', label: f.properties.name, sub: f.properties.cls, href: `#/fisica?tab=oceanos&q=${encodeURIComponent(f.properties.name)}`, keys: norm(f.properties.name + ' ' + f.properties.name_en), w: 1.2 });
  for (const o of oceans) searchIndex.push({ t: 'Oceanos e mares', label: o.namePt, sub: 'Oceano', href: `#/fisica?tab=oceanos`, keys: norm(o.namePt + ' ' + o.name), w: 2 });
}

function search(q) {
  const nq = norm(q);
  if (!nq) return [];
  const res = [];
  for (const it of searchIndex) {
    const i = it.keys.indexOf(nq);
    if (i < 0) continue;
    const starts = i === 0 || it.keys[i - 1] === ' ';
    const exact = norm(it.label) === nq;
    res.push({ it, score: it.w + (starts ? 2 : 0) + (exact ? 5 : 0) - it.label.length / 100 });
  }
  return res.sort((a, b) => b.score - a.score).map((r) => r.it);
}

function setupSearch() {
  const input = document.getElementById('globalSearch');
  const box = document.getElementById('searchResults');
  let active = 0, items = [];
  const renderRes = () => {
    const q = input.value;
    const res = search(q);
    const groups = {};
    for (const r of res) (groups[r.t] ??= []).length < 6 && groups[r.t].push(r);
    items = Object.values(groups).flat();
    if (!q.trim()) { box.hidden = true; return; }
    box.innerHTML = items.length ? Object.entries(groups).map(([g, arr]) => `<div class="grp">${g}</div>` + arr.map((r) => `<a href="${r.href}" data-i="${items.indexOf(r)}">${r.e ? flag(r.e) : ''}<span>${esc(r.label)}</span><span class="sub">${esc(r.sub || '')}</span></a>`).join('')).join('')
      : `<div class="empty">Nada encontrado para “${esc(q)}”.</div>`;
    active = 0;
    box.querySelector('a')?.classList.add('active');
    box.hidden = false;
  };
  input.addEventListener('focus', async () => { await loadExtra(); if (input.value) renderRes(); });
  input.addEventListener('input', renderRes);
  input.addEventListener('keydown', (ev) => {
    const links = [...box.querySelectorAll('a')];
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      ev.preventDefault();
      links[active]?.classList.remove('active');
      active = (active + (ev.key === 'ArrowDown' ? 1 : -1) + links.length) % links.length;
      links[active]?.classList.add('active');
      links[active]?.scrollIntoView({ block: 'nearest' });
    } else if (ev.key === 'Enter') { if (links[active]) { location.hash = links[active].getAttribute('href'); box.hidden = true; input.blur(); } }
    else if (ev.key === 'Escape') { box.hidden = true; input.blur(); }
  });
  input.addEventListener('blur', () => setTimeout(() => (box.hidden = true), 200));
  box.addEventListener('mousedown', (ev) => ev.preventDefault());
  box.addEventListener('click', () => { box.hidden = true; input.value = ''; input.blur(); });
  document.addEventListener('keydown', (ev) => {
    if ((ev.ctrlKey || ev.metaKey) && ev.key.toLowerCase() === 'k') { ev.preventDefault(); input.focus(); }
    if (ev.key === '/' && document.activeElement === document.body) { ev.preventDefault(); input.focus(); }
  });
}

function setupTheme() {
  const t = prefs.get('theme', matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark');
  document.documentElement.dataset.theme = t;
  document.getElementById('themeToggle').onclick = () => {
    const n = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = n;
    prefs.set('theme', n);
    route(); // redesenha mapas/gráficos com a paleta do tema
  };
  document.getElementById('menuToggle').onclick = () => document.body.classList.toggle('menu-open');
}

async function boot() {
  setupTheme();
  try {
    await store.init();
  } catch (e) {
    document.getElementById('view').innerHTML = `<div class="card"><h2>Não foi possível carregar os dados</h2><p class="muted">${esc(e.message)}</p>
      <p>O ATLAS DATA precisa ser servido por HTTP (não abre via <code>file://</code>). Rode <code>npm run serve</code> ou <code>python3 -m http.server</code> na pasta do projeto.</p></div>`;
    return;
  }
  renderNav();
  searchIndex = baseIndex();
  setupSearch();
  window.addEventListener('hashchange', route);
  route();
}
boot();
export { toast };
