// Gera as camadas geográficas otimizadas (TopoJSON / JSON) em data/geo a partir de .cache/raw.
// Uso: npm run build:geo
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync, readdirSync, renameSync, rmSync, existsSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { neCanonical, canon } from './lib/ids.mjs';
import { HIST_YEARS } from './sources.config.mjs';

const RAW = process.env.RAW_DIR || '.cache/raw';
const OUT = 'data/geo';
const TMP = '.cache/tmp';
mkdirSync(OUT, { recursive: true });
mkdirSync(TMP, { recursive: true });

const ms = (args) => execFileSync('node_modules/.bin/mapshaper', ['-i', ...args, '-quiet'], { stdio: 'inherit', maxBuffer: 1 << 30 });
const ne = (n) => join(RAW, 'ne', `${n}.geojson`);
const size = (f) => (statSync(f).size / 1024).toFixed(0) + ' KB';
const readJSON = (f) => JSON.parse(readFileSync(f, 'utf8'));
const round = (v, d = 4) => Math.round(v * 10 ** d) / 10 ** d;

// Pré-processa propriedades num GeoJSON temporário (mantém só o necessário).
function rewrite(src, dest, fn) {
  const gj = readJSON(src);
  gj.features = gj.features.map((f) => ({ type: 'Feature', geometry: f.geometry, properties: fn(f.properties, f) })).filter((f) => f.properties && f.geometry);
  writeFileSync(dest, JSON.stringify(gj));
  return dest;
}

// ---------- 1. Países (admin-0) ----------
{
  const tmp = rewrite(ne('ne_10m_admin_0_countries'), join(TMP, 'countries.geojson'), (p) => ({
    id: neCanonical(p), ne: p.ADM0_A3, name: p.NAME, name_pt: p.NAME_PT || p.NAME, type: p.TYPE, sov: canon(p.SOV_A3 === 'SOL' ? 'SOL' : p.SOV_A3),
    lx: p.LABEL_X, ly: p.LABEL_Y,
  }));
  ms([tmp, '-each', 'geo_area=Math.round(this.area/1e6)', '-simplify', '7%', 'keep-shapes', 'weighting=0.7', '-o', join(OUT, 'world.json'), 'format=topojson', 'quantization=100000', 'id-field=id']);
  ms([tmp, '-simplify', '1.6%', 'keep-shapes', '-filter-fields', 'id,name', '-o', join(OUT, 'world-lite.json'), 'format=topojson', 'quantization=50000', 'id-field=id']);
  console.log('world', size(join(OUT, 'world.json')), 'lite', size(join(OUT, 'world-lite.json')));
}

// ---------- 2. Subdivisões (admin-1), um arquivo por país ----------
{
  const dir = join(OUT, 'admin1');
  if (existsSync(dir)) rmSync(dir, { recursive: true });
  mkdirSync(dir, { recursive: true });
  const tmp = rewrite(ne('ne_10m_admin_1_states_provinces'), join(TMP, 'admin1.geojson'), (p) => ({
    c: canon(p.adm0_a3), id: p.adm1_code, name: p.name || p.gn_name || p.woe_name || '—', name_pt: p.name_pt || null, type: p.type || null, type_en: p.type_en || null,
    iso: p.iso_3166_2 && !String(p.iso_3166_2).includes('~') ? p.iso_3166_2 : null, region: p.region || null, hasc: p.code_hasc || null,
    lat: p.latitude != null ? round(p.latitude, 3) : null, lon: p.longitude != null ? round(p.longitude, 3) : null, wd: p.wikidataid || null,
  }));
  ms([tmp, '-each', 'area=Math.round(this.area/1e6)', '-simplify', '6%', 'keep-shapes', 'weighting=0.7', '-split', 'c', '-o', dir + '/', 'format=topojson', 'singles', 'quantization=60000']);
  // índice de subdivisões (para busca e comparações sem carregar geometria)
  const index = {};
  let total = 0;
  for (const f of readdirSync(dir)) {
    const code = f.replace(/\.json$/, '');
    const topo = readJSON(join(dir, f));
    const layer = Object.values(topo.objects)[0];
    const rows = layer.geometries.map((g) => {
      const p = g.properties;
      return [p.id, p.name, p.name_pt && p.name_pt !== p.name ? p.name_pt : null, p.type, p.type_en, p.iso, p.region, p.area, p.lat, p.lon, p.wd];
    });
    // padroniza o nome do objeto para "admin1"
    topo.objects = { admin1: layer };
    writeFileSync(join(dir, f), JSON.stringify(topo));
    index[code] = rows;
    total += rows.length;
  }
  writeFileSync(join(OUT, 'admin1-index.json'), JSON.stringify({ fields: ['id', 'name', 'name_pt', 'type', 'type_en', 'iso', 'region', 'area_km2', 'lat', 'lon', 'wikidata'], data: index }));
  console.log('admin1', Object.keys(index).length, 'países,', total, 'subdivisões; índice', size(join(OUT, 'admin1-index.json')));
}

// ---------- 3. Camadas físicas, geopolíticas e de infraestrutura ----------
const layers = [
  ['rivers', ne('ne_50m_rivers_lake_centerlines'), (p) => ({ name: p.name_pt || p.name || null, name_en: p.name_en || p.name || null, rank: p.scalerank, cls: p.featurecla }), ['-simplify', '25%'], 'rivers'],
  ['lakes', ne('ne_50m_lakes'), (p) => ({ name: p.name_pt || p.name || null, name_en: p.name_en || p.name || null, rank: p.scalerank }), ['-simplify', '20%', 'keep-shapes'], 'lakes'],
  ['regions', ne('ne_50m_geography_regions_polys'), (p) => (p.FEATURECLA === 'Continent' ? null : { name: p.NAME_PT || p.NAME, name_en: p.NAME_EN || p.NAME, cls: p.FEATURECLA, region: p.REGION, rank: p.SCALERANK }), ['-simplify', '15%', 'keep-shapes'], 'regions'],
  ['marine', ne('ne_50m_geography_marine_polys'), (p) => ({ name: p.name_pt || p.name, name_en: p.name_en || p.name, cls: p.featurecla, rank: p.scalerank }), ['-simplify', '15%', 'keep-shapes'], 'marine'],
  ['disputed', ne('ne_10m_admin_0_disputed_areas'), (p) => ({ name: p.NAME_PT || p.BRK_NAME, name_en: p.BRK_NAME, note: p.NOTE_BRK, admin: canon(p.ADM0_A3), type: p.TYPE, group: p.BRK_GROUP }), ['-simplify', '15%', 'keep-shapes'], 'disputed'],
  ['breakaway', ne('ne_50m_admin_0_breakaway_disputed_areas'), (p) => ({ name: p.NAME_PT || p.BRK_NAME, name_en: p.BRK_NAME, note: p.NOTE_BRK, admin: canon(p.ADM0_A3), type: p.TYPE }), ['-simplify', '30%', 'keep-shapes'], 'breakaway'],
  ['maritime', ne('ne_10m_admin_0_boundary_lines_maritime_indicator'), (p) => ({ cls: p.featurecla || null }), ['-simplify', '20%'], 'maritime'],
  ['boundaries', ne('ne_50m_admin_0_boundary_lines_land'), (p) => ({ cls: p.FEATURECLA || p.featurecla || null, l: p.ADM0_LEFT || null, r: p.ADM0_RIGHT || null }), ['-simplify', '30%'], 'boundaries'],
  ['timezones', ne('ne_10m_time_zones'), (p) => ({ zone: p.zone, name: p.time_zone, places: p.places }), ['-simplify', '4%', 'keep-shapes'], 'timezones'],
  ['glaciers', ne('ne_50m_glaciated_areas'), (p) => ({ name: p.name || null }), ['-simplify', '15%', 'keep-shapes'], 'glaciers'],
  ['reefs', ne('ne_10m_reefs'), () => ({}), ['-simplify', '10%'], 'reefs'],
  ['antarctic', ne('ne_10m_admin_0_antarctic_claims'), (p) => ({ name: p.BRK_NAME || p.NAME || p.name, admin: p.ADMIN || p.SOVEREIGNT || null, note: p.NOTE_BRK || null }), ['-simplify', '15%', 'keep-shapes'], 'antarctic'],
  ['railroads', ne('ne_10m_railroads'), (p) => (p.scalerank <= 8 ? { rank: p.scalerank } : null), ['-simplify', '3%', '-dissolve', 'rank'], 'railroads'],
];
for (const [name, src, fn, simp, obj] of layers) {
  const tmp = rewrite(src, join(TMP, `${name}.geojson`), fn);
  ms([tmp, ...simp, '-rename-layers', obj, '-o', join(OUT, `${name}.json`), 'format=topojson', 'quantization=50000']);
  console.log(name, size(join(OUT, `${name}.json`)));
}

// ---------- 4. Pontos (cidades, picos, aeroportos, portos) como JSON compacto ----------
{
  const pts = (file, fields, fn) => {
    const gj = readJSON(ne(file));
    const data = gj.features.map((f) => fn(f.properties, f.geometry.coordinates)).filter(Boolean);
    return { fields, data };
  };
  const cities = pts('ne_10m_populated_places_simple', ['name', 'country', 'admin1', 'lat', 'lon', 'pop_max', 'pop_min', 'class', 'capital', 'megacity', 'worldcity'], (p) => [
    p.name, canon(p.adm0_a3), p.adm1name || null, round(p.latitude, 3), round(p.longitude, 3), p.pop_max > 0 ? p.pop_max : null, p.pop_min > 0 ? p.pop_min : null,
    p.featurecla, p.adm0cap ? 1 : 0, p.megacity ? 1 : 0, p.worldcity ? 1 : 0,
  ]);
  writeFileSync(join(OUT, 'cities.json'), JSON.stringify(cities));
  const peaks = pts('ne_10m_geography_regions_elevation_points', ['name', 'name_en', 'cls', 'elevation_m', 'lat', 'lon', 'region', 'rank'], (p, c) => [
    p.name_pt || p.name, p.name_en || p.name, p.featurecla, p.elevation ?? null, round(c[1], 3), round(c[0], 3), p.region || null, p.scalerank,
  ]);
  writeFileSync(join(OUT, 'peaks.json'), JSON.stringify(peaks));
  const airports = pts('ne_10m_airports', ['name', 'iata', 'icao', 'type', 'lat', 'lon', 'rank'], (p, c) => [
    p.name_pt || p.name_en || p.name, p.iata_code || null, p.gps_code || null, p.type, round(c[1], 3), round(c[0], 3), p.scalerank,
  ]);
  writeFileSync(join(OUT, 'airports.json'), JSON.stringify(airports));
  const ports = pts('ne_10m_ports', ['name', 'lat', 'lon', 'rank'], (p, c) => [p.name, round(c[1], 3), round(c[0], 3), p.scalerank]);
  writeFileSync(join(OUT, 'ports.json'), JSON.stringify(ports));
  console.log('pontos: cidades', cities.data.length, 'elevações', peaks.data.length, 'aeroportos', airports.data.length, 'portos', ports.data.length);
}

// ---------- 5. Mapas históricos ----------
{
  const dir = join(OUT, 'hist');
  mkdirSync(dir, { recursive: true });
  for (const y of HIST_YEARS) {
    const src = join(RAW, 'hist', `world_${y}.geojson`);
    if (!existsSync(src)) continue;
    const tmp = rewrite(src, join(TMP, `hist_${y}.geojson`), (p) => (p.NAME || p.SUBJECTO ? { name: p.NAME || null, subj: p.SUBJECTO || null, part: p.PARTOF || null, prec: p.BORDERPRECISION ?? null } : { name: null }));
    ms([tmp, '-simplify', '12%', 'keep-shapes', '-rename-layers', 'hist', '-o', join(dir, `${y}.json`), 'format=topojson', 'quantization=40000']);
  }
  console.log('hist', readdirSync(dir).length, 'épocas');
}
rmSync(TMP, { recursive: true, force: true });
