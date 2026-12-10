// Camada de dados: carrega os arquivos de data/ sob demanda e oferece consultas.
// Toda a aplicação acessa os dados por aqui — para adicionar uma nova categoria basta
// gerar novos indicadores em data/indicators.json + data/values.json (ver README).

const cache = new Map();
async function getJSON(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(path).then((r) => {
      if (!r.ok) throw new Error(`Falha ao carregar ${path} (${r.status})`);
      return r.json();
    }).catch((e) => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

export const store = {
  meta: null, indicators: [], ind: {}, entities: [], ent: {}, values: {}, world: null, topo: null,
  catById: {}, srcById: {},

  async init() {
    const [meta, indicators, entities, values, world, topo] = await Promise.all([
      getJSON('data/meta.json'), getJSON('data/indicators.json'), getJSON('data/entities.json'),
      getJSON('data/values.json'), getJSON('data/world.json'), getJSON('data/geo/world.json'),
    ]);
    Object.assign(this, { meta, indicators, entities, values, world, topo });
    this.ind = Object.fromEntries(indicators.map((i) => [i.id, i]));
    this.ent = Object.fromEntries(entities.map((e) => [e.id, e]));
    this.catById = Object.fromEntries(meta.categories.map((c) => [c.id, c]));
    this.srcById = Object.fromEntries(meta.sources.map((s) => [s.id, s]));
    // geometria por id
    this.features = topojson.feature(topo, topo.objects.countries).features;
    this.featById = Object.fromEntries(this.features.map((f) => [f.id, f]));
    this.borderMesh = topojson.mesh(topo, topo.objects.countries, (a, b) => a !== b);
  },

  /** Valor mais recente: {v, year, src} ou null quando indisponível. */
  value(indId, iso) {
    const r = this.values[indId]?.[iso];
    if (!r) return null;
    return { v: r[0], year: r[1], src: r[2] || this.ind[indId]?.source };
  },
  num(indId, iso) { return this.values[indId]?.[iso]?.[0] ?? null; },

  /** Séries históricas de um indicador: {iso: [[ano, valor]]} */
  series(indId) {
    if (!this.ind[indId]?.series) return Promise.resolve({});
    return getJSON(`data/series/${indId}.json`);
  },
  profile(iso) { if (this.ent[iso] && !this.ent[iso].fb) return Promise.resolve(null); return getJSON(`data/profiles/${iso}.json`).catch(() => null); },
  admin1Index() { return getJSON('data/geo/admin1-index.json'); },
  admin1(iso) { return getJSON(`data/geo/admin1/${iso}.json`); },
  layer(name) { return getJSON(`data/geo/${name}.json`); },
  points(name) { return getJSON(`data/geo/${name}.json`); },
  list(name) { return getJSON(`data/lists/${name}.json`); },
  hist(year) { return getJSON(`data/geo/hist/${year}.json`); },

  byCategory(cat) { return this.indicators.filter((i) => i.category === cat); },

  /** Filtro comum de entidades. f = {continent, subregion, status, group, q, onlyGeo, ids} */
  filterEntities(f = {}) {
    return this.entities.filter((e) => {
      if (f.ids && !f.ids.includes(e.id)) return false;
      if (f.continent && e.continent !== f.continent) return false;
      if (f.subregion && e.subregion !== f.subregion) return false;
      if (f.status) {
        if (f.status === 'sovereign' && !['un', 'observer', 'partial', 'sovereign_other'].includes(e.status)) return false;
        else if (f.status !== 'sovereign' && e.status !== f.status) return false;
      }
      if (f.group === 'ldc' && !e.ldc) return false;
      if (f.group === 'lldc' && !e.lldc) return false;
      if (f.group === 'sids' && !e.sids) return false;
      if (f.group === 'landlocked' && !e.landlocked) return false;
      if (f.group?.startsWith('hdi:') && e.hdiGroup !== f.group.slice(4)) return false;
      if (f.group?.startsWith('org:') && !(this._orgMembers?.[f.group.slice(4)]?.has(e.id))) return false;
      if (f.q) { const q = norm(f.q); if (!norm(e.name).includes(q) && !norm(e.nameEn).includes(q) && e.id.toLowerCase() !== q) return false; }
      return true;
    });
  },
  async loadOrgs() {
    if (this._orgs) return this._orgs;
    this._orgs = await this.list('organizations');
    this._orgMembers = Object.fromEntries(this._orgs.map((o) => [o.code, new Set(o.members.filter((m) => !['observador', 'parceiro', 'candidato'].includes(m[1])).map((m) => m[0]))]));
    return this._orgs;
  },
  continents() { return [...new Set(this.entities.map((e) => e.continent).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')); },
  subregions(continent) { return [...new Set(this.entities.filter((e) => !continent || e.continent === continent).map((e) => e.subregion).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'pt')); },
  name(iso) { return this.ent[iso]?.name || iso; },
};

export function norm(s) {
  return String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
}

// Favoritos e preferências persistidos no navegador
export const prefs = {
  get(k, d) { try { const v = localStorage.getItem('atlas:' + k); return v == null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem('atlas:' + k, JSON.stringify(v)); } catch { /* sem armazenamento */ } },
};
