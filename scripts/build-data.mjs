// Gera todos os dados tabulares do ATLAS DATA em data/ a partir de .cache/raw.
// Uso: npm run build:data   (depois de npm run build:geo)
//
// Saídas:
//   data/meta.json            versão, data de coleta, fontes, categorias
//   data/indicators.json      registro de indicadores (id, nome, categoria, unidade, fonte, cobertura…)
//   data/entities.json        países e territórios (metadados + atributos qualitativos)
//   data/values.json          valor mais recente de cada indicador por território: [valor, ano, fonte?]
//   data/series/<id>.json     séries históricas por território: {iso: [[ano, valor], …]}
//   data/world.json           agregados mundiais oficiais (Banco Mundial, PNUD, OWID, Factbook)
//   data/profiles/<id>.json   ficha completa do Factbook + listas estruturadas (parceiros, religiões…)
//   data/lists/*.json         rios, lagos, bacias, organizações, fronteiras, independências, oceanos, aglomerações
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync } from 'node:fs';
import { mergeDuplicates } from './lib/merge.mjs';
import { join, basename } from 'node:path';
import { createRequire } from 'node:module';
import { csvParse } from 'd3-dsv';
import { text, parseNum, parseYear, series as fbSeries, parsePctList, splitTop, flatten, clean, node } from './lib/factbook.mjs';
import { REGION_PT, SUBREGION_PT, continentOf, LANG_PT, govPt, govCategory, climateClass, ORG_PT } from './lib/i18n.mjs';
import { canon } from './lib/ids.mjs';
import { SOURCES } from './sources.config.mjs';

const require = createRequire(import.meta.url);
const RAW = process.env.RAW_DIR || '.cache/raw';
const OUT = 'data';
const FETCHED = existsSync(join(RAW, 'FETCHED_AT')) ? readFileSync(join(RAW, 'FETCHED_AT'), 'utf8').trim() : new Date().toISOString().slice(0, 10);
const readJSON = (f) => JSON.parse(readFileSync(f, 'utf8'));
const csv = (f) => csvParse(readFileSync(join(RAW, f), 'utf8'));
const write = (f, o) => { mkdirSync(join(OUT, f, '..'), { recursive: true }); writeFileSync(join(OUT, f), JSON.stringify(o)); };

// arredonda para no máximo 4 algarismos significativos "úteis" sem perder inteiros grandes
function rnd(v) {
  if (v == null || !Number.isFinite(v)) return null;
  const a = Math.abs(v);
  if (a >= 1000) return Math.round(v);
  if (a >= 100) return Math.round(v * 10) / 10;
  if (a >= 1) return Math.round(v * 1000) / 1000;
  return +v.toPrecision(4);
}

// ============================================================================
// 1. ENTIDADES
// ============================================================================
const wc = require('world-countries/countries.json');
const neTopo = readJSON('data/geo/world.json');
const neProps = Object.fromEntries(neTopo.objects.countries.geometries.map((g) => [g.id, g.properties]));
const codes = csv('ds/country-codes.csv');
const ccBy3 = Object.fromEntries(codes.filter((r) => r['ISO3166-1-Alpha-3']).map((r) => [r['ISO3166-1-Alpha-3'], r]));
const flagDir = 'node_modules/flag-icons/flags/4x3';
const flags = new Set(existsSync(flagDir) ? readdirSync(flagDir).map((f) => f.replace('.svg', '')) : []);

const SOV_FIX = { GB1: 'GBR', CH1: 'CHN', IS1: 'ISR', FR1: 'FRA', NL1: 'NLD', KA1: 'KAZ', FI1: 'FIN', DN1: 'DNK', CU1: 'CUB', US1: 'USA', AU1: 'AUS', NZ1: 'NZL' };
const DEP_SOV = { GLP: 'FRA', GUF: 'FRA', MTQ: 'FRA', MYT: 'FRA', REU: 'FRA', BES: 'NLD', BVT: 'NOR', SJM: 'NOR', CCK: 'AUS', CXR: 'AUS', TKL: 'NZL' };
const UN_OBSERVERS = new Set(['VAT', 'PSE']);
const PARTIAL = {
  UNK: 'Declarou independência da Sérvia em 2008; reconhecido por parte dos Estados-membros da ONU.',
  TWN: 'Governado pela República da China; reivindicado pela República Popular da China; reconhecimento diplomático limitado.',
  PSE: 'Estado observador na ONU; reconhecido por grande parte dos Estados-membros da ONU.',
  ESH: 'Território não autônomo segundo a ONU; disputado entre Marrocos e a Frente Polisário (RASD).',
  SOL: 'Declarou independência da Somália em 1991; reconhecimento internacional muito limitado.',
  CYN: 'Autoproclamada em 1983; reconhecida apenas pela Turquia.',
};

const ENT = new Map();
for (const c of wc) {
  const id = c.cca3;
  const ne = neProps[id];
  const por = c.translations?.por;
  const status = c.unMember ? 'un' : UN_OBSERVERS.has(id) ? 'observer' : PARTIAL[id] ? 'partial' : c.independent ? 'sovereign_other' : 'dependency';
  let sov = null;
  if (status === 'dependency') sov = DEP_SOV[id] || (ne ? SOV_FIX[ne.sov] || ne.sov : null);
  if (sov === id) sov = null;
  const cc = ccBy3[id] || {};
  ENT.set(id, {
    id, iso2: c.cca2, isoN: c.ccn3 || null, name: por?.common || c.name.common, nameEn: c.name.common, official: por?.official || c.name.official,
    native: Object.values(c.name.native || {}).map((n) => n.common).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3),
    capital: c.capital || [], region: REGION_PT[c.region] || c.region, subregion: SUBREGION_PT[c.subregion ?? ''] || c.subregion || null,
    continent: continentOf(c.region, c.subregion), latlng: c.latlng, areaWc: c.area > 0 ? c.area : null, landlocked: !!c.landlocked,
    borders: (c.borders || []).map(canon), languages: Object.values(c.languages || {}).map((l) => LANG_PT[l] || l),
    currencies: Object.entries(c.currencies || {}).map(([code, v]) => ({ code, name: v.name, symbol: v.symbol || '' })),
    tld: c.tld || [], phone: c.idd?.root ? c.idd.root + (c.idd.suffixes?.length === 1 ? c.idd.suffixes[0] : '') : null,
    independent: !!c.independent, unMember: !!c.unMember, status, sovereign: sov, partialNote: PARTIAL[id] || null,
    flag: flags.has(c.cca2.toLowerCase()) ? c.cca2.toLowerCase() : null, hasGeo: !!ne,
    m49: cc.M49 || null, ldc: cc['Least Developed Countries (LDC)'] === 'x', lldc: cc['Land Locked Developing Countries (LLDC)'] === 'x', sids: cc['Small Island Developing States (SIDS)'] === 'x',
    demonym: c.demonyms?.eng?.m || null,
  });
}
// Entidades presentes apenas no Natural Earth (sem código ISO)
const NE_TYPE_PT = { 'Sovereign country': 'partial', Disputed: 'disputed', Indeterminate: 'indeterminate', Lease: 'lease', Dependency: 'dependency', Country: 'dependency' };
const NE_CONT = { WSB: 'Ásia', ESB: 'Ásia', CNM: 'Ásia', KAB: 'Ásia', KAS: 'Ásia', PGA: 'Ásia', SCR: 'Ásia', BRT: 'África', SOL: 'África', CYN: 'Ásia', USG: 'América do Norte', BJN: 'América do Norte', SER: 'América do Norte', SPI: 'América do Sul', BRI: 'América do Sul', CSI: 'Oceania', CLP: 'América do Norte' };
for (const [id, p] of Object.entries(neProps)) {
  if (ENT.has(id)) continue;
  const status = PARTIAL[id] ? 'partial' : NE_TYPE_PT[p.type] || 'indeterminate';
  ENT.set(id, {
    id, iso2: null, isoN: null, name: p.name_pt, nameEn: p.name, official: p.name_pt, native: [], capital: [], region: null, subregion: null,
    continent: NE_CONT[id] || null, latlng: [p.ly, p.lx], areaWc: null, landlocked: false, borders: [], languages: [], currencies: [], tld: [], phone: null,
    independent: status === 'partial', unMember: false, status, sovereign: status === 'partial' ? null : SOV_FIX[p.sov] || (p.sov !== id ? p.sov : null),
    partialNote: PARTIAL[id] || null, flag: null, hasGeo: true, m49: null, ldc: false, lldc: false, sids: false, demonym: null, neOnly: true,
  });
}
// Ajustes de região para entidades NE-only
for (const e of ENT.values()) if (!e.region && e.continent) e.region = e.continent.startsWith('América') ? 'Américas' : e.continent;

// ============================================================================
// 2. FACTBOOK: mapeamento GEC -> id
// ============================================================================
const fbFiles = {};
for (const dir of readdirSync(join(RAW, 'factbook'))) {
  const p = join(RAW, 'factbook', dir);
  if (!/^[a-z-]+$/.test(dir) || dir === 'meta' || !existsSync(p) || !readdirSync(p).some((f) => f.endsWith('.json'))) continue;
  for (const f of readdirSync(p)) if (/^[a-z]{2}\.json$/.test(f)) fbFiles[basename(f, '.json')] = { file: join(p, f), region: dir };
}
const gec2id = {};
for (const r of codes) if (r.FIPS && r['ISO3166-1-Alpha-3']) gec2id[r.FIPS.toLowerCase()] = canon(r['ISO3166-1-Alpha-3']);
const neFull = readJSON(join(RAW, 'ne', 'ne_10m_admin_0_countries.geojson'));
for (const f of neFull.features) {
  const p = f.properties;
  if (p.FIPS_10 && p.FIPS_10 !== '-99') {
    const id = neProps[p.ADM0_A3] ? p.ADM0_A3 : Object.keys(neProps).find((k) => neProps[k].ne === p.ADM0_A3);
    if (id && !gec2id[p.FIPS_10.toLowerCase()]) gec2id[p.FIPS_10.toLowerCase()] = id;
  }
}
Object.assign(gec2id, {
  kv: 'UNK', ri: 'SRB', mj: 'MNE', od: 'SSD', uc: 'CUW', nn: 'SXM', rn: 'MAF', tb: 'BLM', ax: 'WSB', dx: 'ESB', pg: 'PGA', ip: 'CLP', ck: 'CCK', cr: 'CSI', kt: 'CXR', sv: 'SJM',
  tw: 'TWN', wi: 'ESH', ay: 'ATA', bv: 'BVT', fs: 'ATF', hm: 'HMD', io: 'IOT', um: 'UMI', gz: null, we: null, xx: null, ee: null, pf: null, bq: null, wq: null, jn: null, nf: 'NFK',
});
const FB = {};
const fbExtra = {};
for (const [gec, { file, region }] of Object.entries(fbFiles)) {
  const d = readJSON(file);
  if (region === 'oceans') { fbExtra[gec] = { d, region }; continue; }
  const id = gec2id[gec];
  if (id && ENT.has(id)) { if (!FB[id]) FB[id] = { gec, d }; }
  else fbExtra[gec] = { d, region };
}
console.log('Factbook mapeado:', Object.keys(FB).length, '| fora do mapa:', Object.keys(fbExtra).map((g) => `${g}:${text(fbExtra[g].d, ['Government', 'Country name', 'conventional short form']) || ''}`).join(', '));

// ============================================================================
// 3. REGISTRO DE INDICADORES
// ============================================================================
const CATS = [
  { id: 'geografia', name: 'Geografia física', icon: '⛰️' },
  { id: 'demografia', name: 'Demografia', icon: '👥' },
  { id: 'economia', name: 'Economia', icon: '💹' },
  { id: 'social', name: 'Indicadores sociais', icon: '🎓' },
  { id: 'saude', name: 'Saúde', icon: '🏥' },
  { id: 'politica', name: 'Política e geopolítica', icon: '🏛️' },
  { id: 'infraestrutura', name: 'Infraestrutura e transportes', icon: '🚆' },
  { id: 'energia', name: 'Energia', icon: '⚡' },
  { id: 'comunicacoes', name: 'Telecomunicações', icon: '📡' },
  { id: 'ambiente', name: 'Meio ambiente e clima', icon: '🌿' },
];
const IND = new Map(); // id -> meta
const VAL = {}; // id -> {iso: [v, year, src?]}
const SER = {}; // id -> {iso: [[y, v]]}
function def(id, meta) { IND.set(id, { id, agg: 'none', dec: 1, better: null, ...meta }); VAL[id] ??= {}; }
function setVal(id, iso, v, year, src) {
  if (v == null || !Number.isFinite(v) || !ENT.has(iso)) return;
  const cur = VAL[id][iso];
  if (cur && cur[1] != null && year != null && cur[1] > year) return;
  VAL[id][iso] = src && src !== IND.get(id).source ? [rnd(v), year ?? null, src] : [rnd(v), year ?? null];
}
function setSeries(id, iso, arr) {
  if (!ENT.has(iso) || !arr.length) return;
  (SER[id] ??= {})[iso] = arr.map(([y, v]) => [y, rnd(v)]);
}

// ---------- 3a. Factbook ----------
// [id, caminho, categoria, nome, unidade, casas, opções]
const FBI = [
  ['area', ['Geography', 'Area', 'total'], 'geografia', 'Área total', 'km²', 0, { agg: 'sum', desc: 'Área total (terra + águas interiores).' }],
  ['area_land', ['Geography', 'Area', 'land'], 'geografia', 'Área terrestre', 'km²', 0, { agg: 'sum' }],
  ['area_water', ['Geography', 'Area', 'water'], 'geografia', 'Área de águas interiores', 'km²', 0, { agg: 'sum' }],
  ['coastline', ['Geography', 'Coastline'], 'geografia', 'Extensão do litoral', 'km', 0, { agg: 'sum' }],
  ['land_boundaries', ['Geography', 'Land boundaries', 'total'], 'geografia', 'Fronteiras terrestres (extensão total)', 'km', 0],
  ['elev_max', ['Geography', 'Elevation', 'highest point'], 'geografia', 'Altitude máxima', 'm', 0, { label: true }],
  ['elev_min', ['Geography', 'Elevation', 'lowest point'], 'geografia', 'Altitude mínima', 'm', 0, { label: true }],
  ['elev_mean', ['Geography', 'Elevation', 'mean elevation'], 'geografia', 'Altitude média', 'm', 0],
  ['land_agri', ['Geography', 'Land use', 'agricultural land'], 'geografia', 'Terras agrícolas', '% do território', 1],
  ['land_arable', ['Geography', 'Land use', 'agricultural land: arable land'], 'geografia', 'Terras aráveis', '% do território', 1],
  ['land_pasture', ['Geography', 'Land use', 'agricultural land: permanent pasture'], 'geografia', 'Pastagens permanentes', '% do território', 1],
  ['irrigated', ['Geography', 'Irrigated land'], 'geografia', 'Terras irrigadas', 'km²', 0, { agg: 'sum' }],
  ['forest', ['Geography', 'Land use', 'forest'], 'ambiente', 'Cobertura florestal', '% do território', 1, { better: 1 }],
  ['pop_fb', ['People and Society', 'Population', 'total'], 'demografia', 'População (estimativa Factbook)', 'habitantes', 0, { agg: 'sum' }],
  ['median_age', ['People and Society', 'Median age', 'total'], 'demografia', 'Idade mediana', 'anos', 1],
  ['pop_growth', ['People and Society', 'Population growth rate'], 'demografia', 'Crescimento populacional', '% ao ano', 2],
  ['birth_rate', ['People and Society', 'Birth rate'], 'demografia', 'Taxa de natalidade', 'nascimentos/1.000 hab.', 1],
  ['death_rate', ['People and Society', 'Death rate'], 'demografia', 'Taxa de mortalidade', 'óbitos/1.000 hab.', 1],
  ['net_migration', ['People and Society', 'Net migration rate'], 'demografia', 'Saldo migratório', 'migrantes/1.000 hab.', 2],
  ['fertility', ['People and Society', 'Total fertility rate'], 'demografia', 'Taxa de fecundidade', 'filhos por mulher', 2],
  ['urban_pct', ['People and Society', 'Urbanization', 'urban population'], 'demografia', 'População urbana', '% da população', 1],
  ['urbanization_rate', ['People and Society', 'Urbanization', 'rate of urbanization'], 'demografia', 'Taxa de urbanização', '% ao ano', 2],
  ['age_0_14', ['People and Society', 'Age structure', '0-14 years'], 'demografia', 'População de 0 a 14 anos', '% da população', 1],
  ['age_15_64', ['People and Society', 'Age structure', '15-64 years'], 'demografia', 'População de 15 a 64 anos', '% da população', 1],
  ['age_65', ['People and Society', 'Age structure', '65 years and over'], 'demografia', 'População com 65 anos ou mais', '% da população', 1],
  ['dep_ratio', ['People and Society', 'Dependency ratios', 'total dependency ratio'], 'demografia', 'Razão de dependência total', 'dependentes/100 em idade ativa', 1],
  ['sex_ratio', ['People and Society', 'Sex ratio', 'total population'], 'demografia', 'Razão de sexo', 'homens por mulher', 2],
  ['life_exp', ['People and Society', 'Life expectancy at birth', 'total population'], 'saude', 'Expectativa de vida ao nascer', 'anos', 1, { better: 1 }],
  ['life_exp_m', ['People and Society', 'Life expectancy at birth', 'male'], 'saude', 'Expectativa de vida — homens', 'anos', 1, { better: 1 }],
  ['life_exp_f', ['People and Society', 'Life expectancy at birth', 'female'], 'saude', 'Expectativa de vida — mulheres', 'anos', 1, { better: 1 }],
  ['infant_mort', ['People and Society', 'Infant mortality rate', 'total'], 'saude', 'Mortalidade infantil', 'óbitos/1.000 nascidos vivos', 1, { better: -1 }],
  ['maternal_mort', ['People and Society', 'Maternal mortality ratio'], 'saude', 'Mortalidade materna', 'óbitos/100.000 nascidos vivos', 0, { better: -1 }],
  ['water_access', ['People and Society', 'Drinking water source', 'improved: total'], 'social', 'Acesso a água potável (fonte melhorada)', '% da população', 1, { better: 1 }],
  ['sanitation', ['People and Society', 'Sanitation facility access', 'improved: total'], 'social', 'Acesso a saneamento (instalação melhorada)', '% da população', 1, { better: 1 }],
  ['physicians', ['People and Society', 'Physician density'], 'saude', 'Densidade de médicos', 'médicos/1.000 hab.', 2, { better: 1 }],
  ['hospital_beds', ['People and Society', 'Hospital bed density'], 'saude', 'Leitos hospitalares', 'leitos/1.000 hab.', 1, { better: 1 }],
  ['health_exp', ['People and Society', 'Health expenditure', 'Health expenditure (as % of GDP)'], 'saude', 'Gasto com saúde', '% do PIB', 1],
  ['obesity', ['People and Society', 'Obesity - adult prevalence rate'], 'saude', 'Obesidade em adultos', '% dos adultos', 1, { better: -1 }],
  ['tobacco', ['People and Society', 'Tobacco use', 'total'], 'saude', 'Uso de tabaco', '% dos adultos', 1, { better: -1 }],
  ['alcohol', ['People and Society', 'Alcohol consumption per capita', 'total'], 'saude', 'Consumo de álcool per capita', 'litros de álcool puro', 2],
  ['underweight', ['People and Society', 'Children under the age of 5 years underweight'], 'saude', 'Crianças < 5 anos abaixo do peso', '%', 1, { better: -1 }],
  ['edu_exp', ['People and Society', 'Education expenditure', 'Education expenditure (% GDP)'], 'social', 'Gasto com educação', '% do PIB', 1],
  ['literacy', ['People and Society', 'Literacy', 'total population'], 'social', 'Taxa de alfabetização', '% (15 anos ou mais)', 1, { better: 1 }],
  ['literacy_m', ['People and Society', 'Literacy', 'male'], 'social', 'Alfabetização — homens', '%', 1, { better: 1 }],
  ['literacy_f', ['People and Society', 'Literacy', 'female'], 'social', 'Alfabetização — mulheres', '%', 1, { better: 1 }],
  ['school_life', ['People and Society', 'School life expectancy (primary to tertiary education)', 'total'], 'social', 'Expectativa de vida escolar', 'anos', 0, { better: 1 }],
  ['gdp_ppp', ['Economy', 'Real GDP (purchasing power parity)'], 'economia', 'PIB por paridade de poder de compra (PPC)', 'US$ (PPC)', 0, { series: true, agg: 'sum' }],
  ['gdp_growth', ['Economy', 'Real GDP growth rate'], 'economia', 'Crescimento real do PIB', '% ao ano', 1, { series: true }],
  ['gdp_pc_ppp', ['Economy', 'Real GDP per capita'], 'economia', 'PIB per capita (PPC)', 'US$ (PPC)', 0, { series: true, better: 1 }],
  ['gdp_fx_fb', ['Economy', 'GDP (official exchange rate)'], 'economia', 'PIB nominal (câmbio oficial, Factbook)', 'US$', 0, { agg: 'sum' }],
  ['sector_agri', ['Economy', 'GDP - composition, by sector of origin', 'agriculture'], 'economia', 'Setor agropecuário', '% do PIB', 1],
  ['sector_ind', ['Economy', 'GDP - composition, by sector of origin', 'industry'], 'economia', 'Setor industrial', '% do PIB', 1],
  ['sector_serv', ['Economy', 'GDP - composition, by sector of origin', 'services'], 'economia', 'Setor de serviços', '% do PIB', 1],
  ['industrial_growth', ['Economy', 'Industrial production growth rate'], 'economia', 'Crescimento da produção industrial', '%', 1],
  ['labor_force', ['Economy', 'Labor force'], 'economia', 'Força de trabalho', 'pessoas', 0, { agg: 'sum' }],
  ['unemployment', ['Economy', 'Unemployment rate'], 'economia', 'Taxa de desemprego', '%', 1, { series: true, better: -1 }],
  ['youth_unemp', ['Economy', 'Youth unemployment rate (ages 15-24)', 'total'], 'economia', 'Desemprego juvenil (15–24 anos)', '%', 1, { better: -1 }],
  ['poverty', ['Economy', 'Population below poverty line'], 'social', 'População abaixo da linha de pobreza (definição nacional)', '%', 1, { better: -1 }],
  ['gini', ['Economy', 'Gini Index coefficient - distribution of family income'], 'social', 'Índice de Gini (desigualdade de renda)', 'índice 0–100', 1, { series: true, better: -1 }],
  ['income_top10', ['Economy', 'Household income or consumption by percentage share', 'highest 10%'], 'social', 'Parcela da renda dos 10% mais ricos', '%', 1],
  ['income_low10', ['Economy', 'Household income or consumption by percentage share', 'lowest 10%'], 'social', 'Parcela da renda dos 10% mais pobres', '%', 1],
  ['remittances', ['Economy', 'Remittances'], 'economia', 'Remessas recebidas', '% do PIB', 1, { series: true }],
  ['budget_rev', ['Economy', 'Budget', 'revenues'], 'economia', 'Receitas do orçamento', 'US$', 0],
  ['budget_exp', ['Economy', 'Budget', 'expenditures'], 'economia', 'Despesas do orçamento', 'US$', 0],
  ['public_debt', ['Economy', 'Public debt'], 'economia', 'Dívida pública', '% do PIB', 1, { series: true }],
  ['tax_rev', ['Economy', 'Taxes and other revenues'], 'economia', 'Impostos e outras receitas', '% do PIB', 1],
  ['current_account', ['Economy', 'Current account balance'], 'economia', 'Saldo em conta corrente', 'US$', 0, { series: true }],
  ['exports', ['Economy', 'Exports'], 'economia', 'Exportações', 'US$', 0, { series: true, agg: 'sum' }],
  ['imports', ['Economy', 'Imports'], 'economia', 'Importações', 'US$', 0, { series: true, agg: 'sum' }],
  ['reserves', ['Economy', 'Reserves of foreign exchange and gold'], 'economia', 'Reservas internacionais (divisas e ouro)', 'US$', 0, { series: true }],
  ['external_debt', ['Economy', 'Debt - external'], 'economia', 'Dívida externa', 'US$', 0, { series: true }],
  ['electrification', ['Energy', 'Electricity access', 'electrification - total population'], 'energia', 'Acesso à eletricidade', '% da população', 1, { better: 1 }],
  ['elec_capacity', ['Energy', 'Electricity', 'installed generating capacity'], 'energia', 'Capacidade instalada de geração elétrica', 'kW', 0, { agg: 'sum' }],
  ['elec_consumption', ['Energy', 'Electricity', 'consumption'], 'energia', 'Consumo de eletricidade', 'kWh', 0, { agg: 'sum' }],
  ['src_fossil', ['Energy', 'Electricity generation sources', 'fossil fuels'], 'energia', 'Fontes fósseis (capacidade instalada)', '%', 1],
  ['src_nuclear', ['Energy', 'Electricity generation sources', 'nuclear'], 'energia', 'Nuclear (capacidade instalada)', '%', 1],
  ['src_solar', ['Energy', 'Electricity generation sources', 'solar'], 'energia', 'Solar (capacidade instalada)', '%', 1],
  ['src_wind', ['Energy', 'Electricity generation sources', 'wind'], 'energia', 'Eólica (capacidade instalada)', '%', 1],
  ['src_hydro', ['Energy', 'Electricity generation sources', 'hydroelectricity'], 'energia', 'Hidrelétrica (capacidade instalada)', '%', 1],
  ['src_biomass', ['Energy', 'Electricity generation sources', 'biomass and waste'], 'energia', 'Biomassa e resíduos (capacidade instalada)', '%', 1],
  ['src_geothermal', ['Energy', 'Electricity generation sources', 'geothermal'], 'energia', 'Geotérmica (capacidade instalada)', '%', 1],
  ['nuclear_reactors', ['Energy', 'Nuclear energy', 'Number of operational nuclear reactors'], 'energia', 'Reatores nucleares em operação', 'reatores', 0, { agg: 'sum' }],
  ['oil_production', ['Energy', 'Petroleum', 'total petroleum production'], 'energia', 'Produção de petróleo', 'barris/dia', 0, { agg: 'sum' }],
  ['oil_reserves', ['Energy', 'Petroleum', 'crude oil estimated reserves'], 'energia', 'Reservas de petróleo bruto', 'barris', 0, { agg: 'sum' }],
  ['gas_production', ['Energy', 'Natural gas', 'production'], 'energia', 'Produção de gás natural', 'm³', 0, { agg: 'sum' }],
  ['gas_reserves', ['Energy', 'Natural gas', 'proven reserves'], 'energia', 'Reservas provadas de gás natural', 'm³', 0, { agg: 'sum' }],
  ['coal_production', ['Energy', 'Coal', 'production'], 'energia', 'Produção de carvão', 't', 0, { agg: 'sum' }],
  ['coal_reserves', ['Energy', 'Coal', 'proven reserves'], 'energia', 'Reservas provadas de carvão', 't', 0, { agg: 'sum' }],
  ['fixed_lines', ['Communications', 'Telephones - fixed lines', 'subscriptions per 100 inhabitants'], 'comunicacoes', 'Linhas telefônicas fixas', 'por 100 hab.', 0],
  ['mobile', ['Communications', 'Telephones - mobile cellular', 'subscriptions per 100 inhabitants'], 'comunicacoes', 'Assinaturas de telefonia móvel', 'por 100 hab.', 0],
  ['internet', ['Communications', 'Internet users', 'percent of population'], 'comunicacoes', 'Usuários de internet', '% da população', 0, { better: 1 }],
  ['broadband', ['Communications', 'Broadband - fixed subscriptions', 'subscriptions per 100 inhabitants'], 'comunicacoes', 'Banda larga fixa', 'assinaturas por 100 hab.', 0, { better: 1 }],
  ['airports', ['Transportation', 'Airports'], 'infraestrutura', 'Aeroportos e aeródromos', 'unidades', 0, { agg: 'sum' }],
  ['heliports', ['Transportation', 'Heliports'], 'infraestrutura', 'Helipontos', 'unidades', 0, { agg: 'sum' }],
  ['railways', ['Transportation', 'Railways', 'total'], 'infraestrutura', 'Malha ferroviária', 'km', 0, { agg: 'sum' }],
  ['roadways', ['Transportation', 'Roadways', 'total'], 'infraestrutura', 'Malha rodoviária', 'km', 0, { agg: 'sum' }],
  ['waterways', ['Transportation', 'Waterways'], 'infraestrutura', 'Hidrovias', 'km', 0, { agg: 'sum' }],
  ['ports', ['Transportation', 'Ports', 'total ports'], 'infraestrutura', 'Portos', 'unidades', 0, { agg: 'sum' }],
  ['ports_large', ['Transportation', 'Ports', 'large'], 'infraestrutura', 'Portos de grande porte', 'unidades', 0, { agg: 'sum' }],
  ['merchant_marine', ['Transportation', 'Merchant marine', 'total'], 'infraestrutura', 'Marinha mercante', 'navios', 0, { agg: 'sum' }],
  ['military_exp', ['Military and Security', 'Military expenditures'], 'politica', 'Gastos militares', '% do PIB', 1, { series: true }],
  ['pm25', ['Environment', 'Particulate matter emissions'], 'ambiente', 'Material particulado (PM2,5)', 'µg/m³', 1, { better: -1 }],
  ['waste', ['Environment', 'Waste and recycling', 'municipal solid waste generated annually'], 'ambiente', 'Resíduos sólidos urbanos gerados', 't/ano', 0, { agg: 'sum' }],
  ['recycling', ['Environment', 'Waste and recycling', 'percent of municipal solid waste recycled'], 'ambiente', 'Resíduos urbanos reciclados', '%', 1, { better: 1 }],
  ['water_renewable', ['Environment', 'Total renewable water resources'], 'ambiente', 'Recursos hídricos renováveis', 'm³', 0, { agg: 'sum' }],
  ['water_wd_mun', ['Environment', 'Total water withdrawal', 'municipal'], 'ambiente', 'Captação de água — uso municipal', 'm³', 0, { agg: 'sum' }],
  ['water_wd_ind', ['Environment', 'Total water withdrawal', 'industrial'], 'ambiente', 'Captação de água — uso industrial', 'm³', 0, { agg: 'sum' }],
  ['water_wd_agr', ['Environment', 'Total water withdrawal', 'agricultural'], 'ambiente', 'Captação de água — uso agrícola', 'm³', 0, { agg: 'sum' }],
  ['methane_agri', ['Environment', 'Methane emissions', 'agriculture'], 'ambiente', 'Emissões de metano — agricultura', 'kt', 1, { agg: 'sum' }],
  ['geoparks', ['Environment', 'Geoparks', 'total global geoparks and regional networks'], 'ambiente', 'Geoparques mundiais (UNESCO)', 'unidades', 0, { agg: 'sum' }],
  ['heritage_sites', ['Government', 'National heritage', 'total World Heritage Sites'], 'politica', 'Sítios do Patrimônio Mundial', 'sítios', 0, { agg: 'sum' }],
  ['women_parl', ['Government', 'Legislative branch - lower chamber', 'percentage of women in chamber'], 'politica', 'Mulheres na câmara baixa/única', '% das cadeiras', 1],
  ['seats_lower', ['Government', 'Legislative branch - lower chamber', 'number of seats'], 'politica', 'Cadeiras na câmara baixa/única', 'cadeiras', 0],
  ['refugees', ['Transnational Issues', 'Refugees and internally displaced persons', 'refugees'], 'demografia', 'Refugiados acolhidos', 'pessoas', 0, { agg: 'sum' }],
  ['idps', ['Transnational Issues', 'Refugees and internally displaced persons', 'IDPs'], 'demografia', 'Deslocados internos', 'pessoas', 0, { agg: 'sum' }],
  ['stateless', ['Transnational Issues', 'Refugees and internally displaced persons', 'stateless persons'], 'demografia', 'Apátridas', 'pessoas', 0, { agg: 'sum' }],
];
const labels = {}; // id -> {iso: label} (ex.: nome do ponto mais alto)
for (const [id, path, cat, name, unit, dec, opts = {}] of FBI) {
  def(id, { name, category: cat, unit, dec, source: 'factbook', agg: opts.agg || 'none', better: opts.better ?? null, desc: opts.desc || null, fbPath: path.join(' › ') });
  for (const [iso, { d }] of Object.entries(FB)) {
    if (opts.series) {
      const s = fbSeries(d, path);
      if (s.length) { setSeries(id, iso, s); const [y, v] = s[s.length - 1]; setVal(id, iso, v, y); }
      continue;
    }
    const t = text(d, path);
    if (!t) continue;
    let v = parseNum(t);
    if (['refugees', 'idps', 'stateless'].includes(id) && /\(\D/.test(t.split(/\d/)[0] || '')) v = null; // formato "refugees (country of origin)"
    if (opts.label && v != null) {
      const lab = t.replace(/\s*-?\d[\d,.]*\s*m\b.*$/s, '').trim();
      if (lab) (labels[id] ??= {})[iso] = lab;
    }
    setVal(id, iso, v, parseYear(t));
  }
}

// ---------- 3b. Banco Mundial ----------
function wbSeries(file, valueCol, id) {
  const rows = csv(file);
  const by = {};
  for (const r of rows) {
    const iso = canon(r['Country Code']);
    const v = parseFloat(r[valueCol]);
    if (!Number.isFinite(v)) continue;
    (by[iso] ??= []).push([+r.Year, v]);
  }
  for (const arr of Object.values(by)) arr.sort((a, b) => a[0] - b[0]);
  return by;
}
const WB_AGG = { WLD: 'Mundo' };
const worldAgg = {};
def('population', { name: 'População total', category: 'demografia', unit: 'habitantes', dec: 0, source: 'wb_pop', agg: 'sum', desc: 'Estimativa de meio de ano. Para territórios fora da base do Banco Mundial usa-se a estimativa do Factbook (indicado na fonte do valor).' });
const popS = wbSeries('ds/population.csv', 'Value');
for (const [iso, arr] of Object.entries(popS)) {
  if (WB_AGG[iso]) worldAgg.population = arr;
  setSeries('population', iso, arr);
  const [y, v] = arr[arr.length - 1];
  setVal('population', iso, v, y);
}
def('gdp', { name: 'PIB nominal', category: 'economia', unit: 'US$ correntes', dec: 0, source: 'wb_gdp', agg: 'sum', desc: 'Produto Interno Bruto a preços correntes em dólares americanos. Territórios ausentes no Banco Mundial usam o PIB a câmbio oficial do Factbook.' });
const gdpS = wbSeries('ds/gdp.csv', 'Value');
for (const [iso, arr] of Object.entries(gdpS)) {
  if (WB_AGG[iso]) worldAgg.gdp = arr;
  setSeries('gdp', iso, arr);
  const [y, v] = arr[arr.length - 1];
  setVal('gdp', iso, v, y);
}
def('inflation', { name: 'Inflação (preços ao consumidor)', category: 'economia', unit: '% ao ano', dec: 1, source: 'wb_cpi', desc: 'Variação anual do índice de preços ao consumidor.' });
const cpiS = wbSeries('ds/inflation-consumer.csv', 'Inflation');
for (const [iso, arr] of Object.entries(cpiS)) {
  if (WB_AGG[iso]) worldAgg.inflation = arr;
  setSeries('inflation', iso, arr);
  const [y, v] = arr[arr.length - 1];
  setVal('inflation', iso, v, y);
}
// complementos do Factbook
for (const [iso, { d }] of Object.entries(FB)) {
  if (!VAL.population[iso]) { const t = text(d, ['People and Society', 'Population', 'total']); const v = parseNum(t); if (v) setVal('population', iso, v, parseYear(t), 'factbook'); }
  if (!VAL.gdp[iso]) { const t = text(d, ['Economy', 'GDP (official exchange rate)']); const v = parseNum(t); if (v) setVal('gdp', iso, v, parseYear(t), 'factbook'); }
  if (!VAL.inflation[iso]) { const s = fbSeries(d, ['Economy', 'Inflation rate (consumer prices)']); if (s.length) setVal('inflation', iso, s[s.length - 1][1], s[s.length - 1][0], 'factbook'); }
}

// ---------- 3c. PNUD (IDH) ----------
const HDI_IND = {
  hdi: ['Índice de Desenvolvimento Humano (IDH)', 'social', 'índice 0–1', 3, 1],
  ihdi: ['IDH ajustado à desigualdade (IDHAD)', 'social', 'índice 0–1', 3, 1],
  gdi: ['Índice de Desenvolvimento de Gênero (IDG)', 'social', 'razão IDH fem./masc.', 3, null],
  gii: ['Índice de Desigualdade de Gênero (IDGI)', 'social', 'índice 0–1 (maior = mais desigual)', 3, -1],
  phdi: ['IDH ajustado às pressões planetárias (IDHP)', 'ambiente', 'índice 0–1', 3, 1],
  expected_years_schooling: ['Anos esperados de escolaridade', 'social', 'anos', 1, 1],
  mean_years_schooling: ['Média de anos de estudo', 'social', 'anos', 1, 1],
  life_expectancy: ['Expectativa de vida ao nascer (PNUD)', 'saude', 'anos', 1, 1],
  gni_per_capita: ['Renda nacional bruta per capita (PPC 2021)', 'economia', 'US$ PPC 2021', 0, 1],
};
const hdiMap = { life_expectancy: 'le_undp', expected_years_schooling: 'eys', mean_years_schooling: 'mys', gni_per_capita: 'gni_pc' };
for (const [k, [name, cat, unit, dec, better]] of Object.entries(HDI_IND)) def(hdiMap[k] || k, { name, category: cat, unit, dec, better, source: 'undp_hdr' });
{
  const by = {};
  for (const r of csv('ds/hdi.csv')) {
    const id = hdiMap[r.indicator] || r.indicator;
    if (!IND.has(id)) continue;
    const iso = r.entity_type === 'world' ? 'WORLD' : r.entity_type === 'country' ? canon(r.iso3) : null;
    if (!iso) continue;
    ((by[id] ??= {})[iso] ??= []).push([+r.year, +r.value]);
  }
  for (const [id, m] of Object.entries(by)) for (const [iso, arr] of Object.entries(m)) {
    arr.sort((a, b) => a[0] - b[0]);
    if (iso === 'WORLD') { worldAgg[id] = arr; continue; }
    setSeries(id, iso, arr);
    setVal(id, iso, arr[arr.length - 1][1], arr[arr.length - 1][0]);
  }
}
const hdiGroups = {};
for (const r of csv('ds/hdi-countries.csv')) if (r.entity_type === 'country') hdiGroups[canon(r.iso3)] = { group: r.hdi_group, rank: r.hdi_rank ? +r.hdi_rank : null };

// ---------- 3d. Our World in Data ----------
function owid(file, specs, minYear) {
  const rows = csv(file);
  const by = {};
  for (const r of rows) {
    const y = +r.year;
    if (y < minYear) continue;
    const iso = r.country === 'World' ? 'WORLD' : r.iso_code && !r.iso_code.startsWith('OWID') ? canon(r.iso_code) : r.iso_code === 'OWID_KOS' ? 'UNK' : null;
    if (!iso) continue;
    for (const [col] of specs) {
      const v = parseFloat(r[col]);
      if (Number.isFinite(v)) ((by[col] ??= {})[iso] ??= []).push([y, v]);
    }
  }
  for (const [col, id, name, cat, unit, dec, opts = {}] of specs) {
    def(id, { name, category: cat, unit, dec, source: file.includes('co2') ? 'owid_co2' : 'owid_energy', agg: opts.agg || 'none', better: opts.better ?? null, desc: opts.desc || null });
    for (const [iso, arr] of Object.entries(by[col] || {})) {
      arr.sort((a, b) => a[0] - b[0]);
      if (iso === 'WORLD') { worldAgg[id] = arr; continue; }
      setSeries(id, iso, arr);
      setVal(id, iso, arr[arr.length - 1][1], arr[arr.length - 1][0]);
    }
  }
}
owid('ds/owid-co2-data.csv', [
  ['co2', 'co2', 'Emissões de CO₂ (fósseis e indústria)', 'ambiente', 'Mt CO₂', 1, { agg: 'sum', better: -1, desc: 'Emissões territoriais anuais de CO₂ de combustíveis fósseis e indústria (exclui mudança de uso da terra).' }],
  ['co2_per_capita', 'co2_pc', 'Emissões de CO₂ per capita', 'ambiente', 't CO₂ por pessoa', 2, { better: -1 }],
  ['cumulative_co2', 'co2_cum', 'Emissões acumuladas de CO₂ (desde 1750)', 'ambiente', 'Mt CO₂', 0, { agg: 'sum' }],
  ['share_global_co2', 'co2_share', 'Participação nas emissões globais de CO₂', 'ambiente', '%', 2, { agg: 'sum' }],
  ['co2_per_gdp', 'co2_gdp', 'Intensidade de carbono da economia', 'ambiente', 'kg CO₂ por US$ (PPC)', 3, { better: -1 }],
  ['consumption_co2_per_capita', 'co2_cons_pc', 'CO₂ baseado no consumo, per capita', 'ambiente', 't CO₂ por pessoa', 2],
  ['land_use_change_co2', 'co2_luc', 'CO₂ da mudança de uso da terra (proxy de desmatamento)', 'ambiente', 'Mt CO₂', 1, { agg: 'sum', desc: 'Emissões líquidas de CO₂ por mudança no uso da terra e florestas; valores altos indicam desmatamento/conversão de vegetação. Indicador indireto.' }],
  ['total_ghg', 'ghg', 'Emissões totais de gases de efeito estufa', 'ambiente', 'Mt CO₂e', 1, { agg: 'sum' }],
  ['ghg_per_capita', 'ghg_pc', 'Gases de efeito estufa per capita', 'ambiente', 't CO₂e por pessoa', 2],
  ['methane', 'methane', 'Emissões de metano', 'ambiente', 'Mt CO₂e', 1, { agg: 'sum' }],
  ['nitrous_oxide', 'n2o', 'Emissões de óxido nitroso', 'ambiente', 'Mt CO₂e', 2, { agg: 'sum' }],
  ['temperature_change_from_ghg', 'temp_contrib', 'Contribuição ao aquecimento global', 'ambiente', '°C', 4, { agg: 'sum' }],
], 1900);
owid('ds/owid-energy-data.csv', [
  ['primary_energy_consumption', 'energy_primary', 'Consumo de energia primária', 'energia', 'TWh', 0, { agg: 'sum' }],
  ['energy_per_capita', 'energy_pc', 'Consumo de energia per capita', 'energia', 'kWh por pessoa', 0],
  ['electricity_generation', 'elec_gen', 'Geração de eletricidade', 'energia', 'TWh', 1, { agg: 'sum' }],
  ['per_capita_electricity', 'elec_pc', 'Geração de eletricidade per capita', 'energia', 'kWh por pessoa', 0],
  ['renewables_share_elec', 'ren_elec', 'Renováveis na geração elétrica', 'energia', '% da eletricidade', 1, { better: 1 }],
  ['renewables_share_energy', 'ren_energy', 'Renováveis na energia primária', 'energia', '% da energia primária', 1, { better: 1 }],
  ['low_carbon_share_elec', 'lowc_elec', 'Baixo carbono na geração elétrica', 'energia', '% da eletricidade', 1, { better: 1 }],
  ['fossil_share_elec', 'fossil_elec', 'Fósseis na geração elétrica', 'energia', '% da eletricidade', 1],
  ['coal_share_elec', 'coal_elec', 'Carvão na geração elétrica', 'energia', '% da eletricidade', 1],
  ['gas_share_elec', 'gas_elec', 'Gás na geração elétrica', 'energia', '% da eletricidade', 1],
  ['oil_share_elec', 'oil_elec', 'Petróleo na geração elétrica', 'energia', '% da eletricidade', 1],
  ['nuclear_share_elec', 'nuclear_elec', 'Nuclear na geração elétrica', 'energia', '% da eletricidade', 1],
  ['hydro_share_elec', 'hydro_elec', 'Hidrelétrica na geração elétrica', 'energia', '% da eletricidade', 1],
  ['solar_share_elec', 'solar_elec', 'Solar na geração elétrica', 'energia', '% da eletricidade', 1],
  ['wind_share_elec', 'wind_elec', 'Eólica na geração elétrica', 'energia', '% da eletricidade', 1],
  ['carbon_intensity_elec', 'carbon_int_elec', 'Intensidade de carbono da eletricidade', 'energia', 'gCO₂ por kWh', 0, { better: -1 }],
  ['solar_electricity', 'solar_twh', 'Geração solar', 'energia', 'TWh', 2, { agg: 'sum' }],
  ['wind_electricity', 'wind_twh', 'Geração eólica', 'energia', 'TWh', 2, { agg: 'sum' }],
  ['hydro_electricity', 'hydro_twh', 'Geração hidrelétrica', 'energia', 'TWh', 2, { agg: 'sum' }],
  ['nuclear_electricity', 'nuclear_twh', 'Geração nuclear', 'energia', 'TWh', 2, { agg: 'sum' }],
], 1965);

// ---------- 3e. Indicadores calculados ----------
const areaOf = (iso) => VAL.area[iso]?.[0] ?? null;
for (const e of ENT.values()) {
  // área: Factbook; complemento world-countries; complemento geometria Natural Earth
  if (!VAL.area[e.id]) {
    if (e.areaWc) setVal('area', e.id, e.areaWc, null, 'world_countries');
    else if (neProps[e.id]?.geo_area) setVal('area', e.id, neProps[e.id].geo_area, null, 'calc');
  }
}
def('density', { name: 'Densidade demográfica', category: 'demografia', unit: 'hab./km²', dec: 1, source: 'calc', desc: 'Calculada: População total ÷ Área total (km²). Usa o ano mais recente da população.' });
def('pop_share', { name: 'Participação na população mundial', category: 'demografia', unit: '% do mundo', dec: 3, source: 'calc', agg: 'sum', desc: 'Calculada: População ÷ População mundial (Banco Mundial, mesmo ano) × 100.' });
def('urban_pop', { name: 'População urbana (absoluta)', category: 'demografia', unit: 'habitantes', dec: 0, source: 'calc', agg: 'sum', desc: 'Calculada: População total × % urbana (Factbook).' });
def('gdp_pc', { name: 'PIB per capita nominal', category: 'economia', unit: 'US$ correntes', dec: 0, source: 'calc', better: 1, desc: 'Calculado: PIB nominal ÷ População do mesmo ano (Banco Mundial).' });
def('gdp_share', { name: 'Participação no PIB mundial', category: 'economia', unit: '% do mundo', dec: 3, source: 'calc', agg: 'sum', desc: 'Calculada: PIB nominal ÷ PIB mundial (Banco Mundial, mesmo ano) × 100.' });
def('trade_balance', { name: 'Saldo comercial', category: 'economia', unit: 'US$', dec: 0, source: 'calc', desc: 'Calculado: Exportações − Importações (Factbook, mesmo ano).' });
def('trade_openness', { name: 'Abertura comercial', category: 'economia', unit: '% do PIB', dec: 1, source: 'calc', desc: 'Calculada: (Exportações + Importações) ÷ PIB nominal × 100 (anos mais recentes disponíveis).' });
def('water_pct', { name: 'Proporção de águas interiores', category: 'geografia', unit: '% da área', dec: 2, source: 'calc', desc: 'Calculada: Área de águas ÷ Área total × 100.' });
def('coast_ratio', { name: 'Litoral por área', category: 'geografia', unit: 'm de costa por km²', dec: 2, source: 'calc', desc: 'Calculado: Litoral (km) × 1000 ÷ Área total (km²).' });
def('borders_count', { name: 'Número de países vizinhos (fronteira terrestre)', category: 'geografia', unit: 'países', dec: 0, source: 'world_countries' });
def('relief_range', { name: 'Amplitude altimétrica', category: 'geografia', unit: 'm', dec: 0, source: 'calc', desc: 'Calculada: Altitude máxima − Altitude mínima (Factbook).' });
def('independence_year', { name: 'Ano de independência', category: 'politica', unit: 'ano', dec: 0, source: 'factbook', desc: 'Ano extraído do campo "Independence" do Factbook; alguns países indicam datas tradicionais ou de unificação.' });
def('orgs_count', { name: 'Participação em organizações internacionais', category: 'politica', unit: 'organizações', dec: 0, source: 'factbook', desc: 'Número de organizações listadas no campo "International organization participation" (inclui observador/associado).' });
def('co2_per_km2', { name: 'Emissões de CO₂ por área', category: 'ambiente', unit: 't CO₂ por km²', dec: 1, source: 'calc', desc: 'Calculado: Emissões de CO₂ (OWID) × 10⁶ ÷ Área total.' });
def('elec_pc_fb', { name: 'Consumo de eletricidade per capita', category: 'energia', unit: 'kWh por pessoa', dec: 0, source: 'calc', desc: 'Calculado: Consumo de eletricidade (Factbook) ÷ População.' });

const yearVal = (sid, iso, y) => SER[sid]?.[iso]?.find((p) => p[0] === y)?.[1];
const wPop = Object.fromEntries(worldAgg.population || []);
const wGdp = Object.fromEntries(worldAgg.gdp || []);
for (const e of ENT.values()) {
  const iso = e.id;
  const pop = VAL.population[iso];
  const area = areaOf(iso);
  if (pop && area) setVal('density', iso, pop[0] / area, pop[1]);
  if (pop && pop[1] && wPop[pop[1]] && !pop[2]) setVal('pop_share', iso, (pop[0] / wPop[pop[1]]) * 100, pop[1]);
  if (pop && VAL.urban_pct[iso]) setVal('urban_pop', iso, (pop[0] * VAL.urban_pct[iso][0]) / 100, pop[1]);
  // séries de densidade e PIB per capita
  if (SER.population?.[iso] && area) setSeries('density', iso, SER.population[iso].map(([y, v]) => [y, v / area]));
  if (SER.gdp?.[iso] && SER.population?.[iso]) {
    const s = SER.gdp[iso].map(([y, v]) => { const p = yearVal('population', iso, y); return p ? [y, v / p] : null; }).filter(Boolean);
    if (s.length) { setSeries('gdp_pc', iso, s); setVal('gdp_pc', iso, s[s.length - 1][1], s[s.length - 1][0]); }
    const g = SER.gdp[iso].map(([y, v]) => (wGdp[y] ? [y, (v / wGdp[y]) * 100] : null)).filter(Boolean);
    if (g.length) { setSeries('gdp_share', iso, g); setVal('gdp_share', iso, g[g.length - 1][1], g[g.length - 1][0]); }
  } else if (VAL.gdp[iso] && pop) setVal('gdp_pc', iso, VAL.gdp[iso][0] / pop[0], VAL.gdp[iso][1], 'calc');
  const ex = SER.exports?.[iso], im = SER.imports?.[iso];
  if (ex && im) {
    const s = ex.map(([y, v]) => { const i = im.find((p) => p[0] === y); return i ? [y, v - i[1]] : null; }).filter(Boolean);
    if (s.length) { setSeries('trade_balance', iso, s); setVal('trade_balance', iso, s[s.length - 1][1], s[s.length - 1][0]); }
  }
  if (VAL.exports[iso] && VAL.imports[iso] && VAL.gdp[iso]) setVal('trade_openness', iso, ((VAL.exports[iso][0] + VAL.imports[iso][0]) / VAL.gdp[iso][0]) * 100, VAL.gdp[iso][1]);
  if (VAL.area_water[iso] && area && VAL.area_water[iso][0] <= area) setVal('water_pct', iso, (VAL.area_water[iso][0] / area) * 100, null);
  if (VAL.coastline[iso] != null && area >= 10) setVal('coast_ratio', iso, (VAL.coastline[iso][0] * 1000) / area, null);
  if (!e.neOnly && e.status !== 'indeterminate') setVal('borders_count', iso, e.borders.length, null);
  if (VAL.elev_max[iso] && VAL.elev_min[iso]) setVal('relief_range', iso, VAL.elev_max[iso][0] - VAL.elev_min[iso][0], null);
  if (VAL.co2[iso] && area) setVal('co2_per_km2', iso, (VAL.co2[iso][0] * 1e6) / area, VAL.co2[iso][1]);
  if (VAL.elec_consumption[iso] && pop) setVal('elec_pc_fb', iso, VAL.elec_consumption[iso][0] / pop[0], VAL.elec_consumption[iso][1]);
}

// ============================================================================
// 4. ATRIBUTOS QUALITATIVOS, LISTAS E FICHAS
// ============================================================================
const fbName2id = {};
for (const [iso, { d }] of Object.entries(FB)) {
  for (const k of ['conventional short form', 'local short form']) { const n = text(d, ['Government', 'Country name', k]); if (n && n !== 'none') fbName2id[n.toLowerCase()] = iso; }
  fbName2id[ENT.get(iso).nameEn.toLowerCase()] = iso;
}
Object.assign(fbName2id, {
  'democratic republic of the congo': 'COD', 'republic of the congo': 'COG', 'congo, democratic republic of the': 'COD', 'congo, republic of the': 'COG', 'the gambia': 'GMB', gambia: 'GMB',
  'the bahamas': 'BHS', 'korea, north': 'PRK', 'north korea': 'PRK', 'korea, south': 'KOR', 'south korea': 'KOR', burma: 'MMR', 'czechia': 'CZE', 'turkey (turkiye)': 'TUR', turkey: 'TUR', 'turkiye': 'TUR',
  'cote d\'ivoire': 'CIV', "côte d'ivoire": 'CIV', 'timor-leste': 'TLS', 'west bank': 'PSE', 'gaza strip': 'PSE', 'holy see (vatican city)': 'VAT', 'holy see': 'VAT', usa: 'USA', 'us': 'USA', uk: 'GBR',
  'eswatini': 'SWZ', 'cabo verde': 'CPV', 'micronesia, federated states of': 'FSM', 'russia': 'RUS', 'macau': 'MAC', 'hong kong': 'HKG', 'french guiana': 'GUF', 'svalbard': 'SJM',
  'guantanamo bay naval base': 'USG', 'kosovo': 'UNK', 'western sahara': 'ESH', 'israel': 'ISR', 'vietnam': 'VNM', 'laos': 'LAO', 'syria': 'SYR', 'iran': 'IRN', 'moldova': 'MDA',
});
const nameToId = (n) => {
  if (!n) return null;
  const k = n.trim().toLowerCase().replace(/\s+/g, ' ');
  return fbName2id[k] || [...ENT.values()].find((e) => e.nameEn.toLowerCase() === k)?.id || null;
};

const rivers = {}, lakes = {}, watersheds = {}, orgs = {}, borders = [], urban = [], indep = [], volcanoes = [], profilesDir = join(OUT, 'profiles');
if (existsSync(profilesDir)) rmSync(profilesDir, { recursive: true });
mkdirSync(profilesDir, { recursive: true });

function parsePartners(t) { return parsePctList(t)?.map((p) => ({ ...p, id: nameToId(p.name) })) || null; }

for (const e of ENT.values()) {
  const fb = FB[e.id];
  e.hdiGroup = hdiGroups[e.id]?.group || null;
  e.hdiRank = hdiGroups[e.id]?.rank || null;
  if (labels.elev_max?.[e.id]) e.highPoint = labels.elev_max[e.id];
  if (labels.elev_min?.[e.id]) e.lowPoint = labels.elev_min[e.id];
  if (!fb) continue;
  const d = fb.d;
  e.fb = fb.gec;
  const g = (...p) => text(d, p);
  const govFull = g('Government', 'Government type');
  e.govType = govFull && govFull.length <= 160 ? govFull : null;
  e.govTypePt = govPt(govFull);
  e.govCat = govCategory(govFull);
  const climate = g('Geography', 'Climate');
  e.climateClass = climateClass(climate);
  e.capitalFb = g('Government', 'Capital', 'name');
  const hazards = g('Geography', 'Natural hazards');
  // textos longos ficam na ficha (profiles/<id>.json), carregada sob demanda
  const details = {
    govTypeFull: govFull, climate, terrain: g('Geography', 'Terrain'), resources: g('Geography', 'Natural resources'), hazards,
    envIssues: g('Environment', 'Environmental issues'), capitalCoords: g('Government', 'Capital', 'geographic coordinates'),
    timeDiff: g('Government', 'Capital', 'time difference'), adminDiv: g('Government', 'Administrative divisions'), legal: g('Government', 'Legal system'),
    suffrage: g('Government', 'Suffrage'), chiefState: g('Government', 'Executive branch', 'chief of state'), headGov: g('Government', 'Executive branch', 'head of government'),
    legislature: g('Government', 'Legislative branch', 'legislature name') || g('Government', 'Legislative branch', 'description'),
    legStructure: g('Government', 'Legislative branch', 'legislative structure'), independence: g('Government', 'Independence'), holiday: g('Government', 'National holiday'),
    constitution: g('Government', 'Constitution', 'history'), dependencyStatus: g('Government', 'Dependency status'), location: g('Geography', 'Location'),
    areaComparative: g('Geography', 'Area - comparative'), currency: g('Economy', 'Exchange rates', 'Currency'), background: g('Introduction', 'Background'),
    maritime: ['territorial sea', 'contiguous zone', 'exclusive economic zone', 'continental shelf'].map((k) => [k, g('Geography', 'Maritime claims', k)]).filter((x) => x[1]),
    population: g('People and Society', 'Population', 'total'), popDistribution: g('People and Society', 'Population distribution'),
  };
  e.independenceText = details.independence;
  const iy = details.independence?.match(/\b(1\d{3}|20\d\d|[1-9]\d{2})\b/);
  if (iy && !/^none/i.test(details.independence)) {
    const from = details.independence.match(/\(from ([^)]+)\)/)?.[1] || null;
    setVal('independence_year', e.id, +iy[1], null);
    indep.push({ id: e.id, year: +iy[1], text: details.independence.split('\n')[0], from });
  }
  // organizações
  const op = g('Government', 'International organization participation');
  if (op) {
    const list = splitTop(op.split('\n')[0], /,/);
    let count = 0;
    for (const raw of list) {
      const m = raw.match(/^([^()]+?)\s*(?:\(([^)]+)\))?$/);
      if (!m) continue;
      const code = m[1].trim();
      if (!code || code.length > 30) continue;
      const note = (m[2] || '').toLowerCase();
      const status = /observer/.test(note) ? 'observador' : /associate/.test(note) ? 'associado' : /partner/.test(note) ? 'parceiro' : /suspended/.test(note) ? 'suspenso' : /candidate/.test(note) ? 'candidato' : /nonregional/.test(note) ? 'membro não regional' : note ? note : 'membro';
      (orgs[code] ??= []).push([e.id, status]);
      count++;
    }
    setVal('orgs_count', e.id, count, null);
  }
  // fronteiras com extensão
  const bc = g('Geography', 'Land boundaries', 'border countries');
  if (bc) {
    for (const part of splitTop(bc.split('\n')[0], /;/)) {
      const m = part.match(/^(.+?)\s+([\d,.]+)\s*km/);
      if (!m) continue;
      const other = nameToId(m[1].replace(/\(.*?\)/g, '').trim());
      borders.push({ a: e.id, b: other, bName: m[1].trim(), km: parseFloat(m[2].replace(/,/g, '')) });
    }
  }
  // rios
  const rv = g('Geography', 'Major rivers (by length in km)');
  if (rv) {
    for (const part of splitTop(rv.split('\n')[0].replace(/\s*note.*$/i, ''), /;/)) {
      const m = part.match(/^(.+?)(?:\s*\((?:shared with )?([^)]*)\))?\s*-\s*([\d,]+)\s*km/i);
      if (!m) continue;
      const nm = m[1].replace(/\s+river\s+(mouth|source)$/i, '').replace(/\s+(mouth|source)$/i, '').trim();
      const role = /mouth/i.test(m[1]) ? 'foz' : /source/i.test(m[1]) ? 'nascente' : null;
      const key = nm.toLowerCase();
      const r = (rivers[key] ??= { name: nm, length: 0, countries: {} });
      r.length = Math.max(r.length, parseFloat(m[3].replace(/,/g, '')));
      r.countries[e.id] = role || r.countries[e.id] || 'atravessa';
      for (const sh of (m[2] || '').split(/,| and /)) {
        const sm = sh.match(/^\s*(.+?)\s*(?:\[(s|m)\])?\s*$/);
        const oid = sm && nameToId(sm[1]);
        if (oid && !r.countries[oid]) r.countries[oid] = sm[2] === 's' ? 'nascente' : sm[2] === 'm' ? 'foz' : 'atravessa';
      }
    }
  }
  // lagos
  const lk = node(d, ['Geography', 'Major lakes (area sq km)']);
  if (lk && typeof lk === 'object') {
    for (const [kind, v] of Object.entries(lk)) {
      if (!v?.text) continue;
      for (const part of splitTop(clean(v.text).split('\n')[0], /;/)) {
        const m = part.match(/^(.+?)(?:\s*\((?:shared with )?([^)]*)\))?\s*-\s*([\d,]+)\s*sq km/i);
        if (!m) continue;
        const nm = m[1].trim();
        const L = (lakes[nm.toLowerCase()] ??= { name: nm, area: 0, kind: /salt/i.test(kind) ? 'salgado' : 'doce', countries: [] });
        L.area = Math.max(L.area, parseFloat(m[3].replace(/,/g, '')));
        if (!L.countries.includes(e.id)) L.countries.push(e.id);
        for (const sh of (m[2] || '').split(/,| and /)) { const oid = nameToId(sh); if (oid && !L.countries.includes(oid)) L.countries.push(oid); }
      }
    }
  }
  // bacias
  const ws = node(d, ['Geography', 'Major watersheds (area sq km)']);
  if (ws && typeof ws === 'object') {
    for (const [drain, v] of Object.entries(ws)) {
      if (!v?.text) continue;
      for (const part of splitTop(clean(v.text), /,/)) {
        const m = part.match(/^(.+?)\s*\(([\d,]+)\s*sq km\)/);
        if (!m) continue;
        const nm = m[1].trim();
        const W = (watersheds[nm.toLowerCase()] ??= { name: nm, area: 0, drainage: drain.replace(/ drainage$/i, ''), countries: [] });
        W.area = Math.max(W.area, parseFloat(m[2].replace(/,/g, '')));
        if (!W.countries.includes(e.id)) W.countries.push(e.id);
      }
    }
  }
  // aglomerações urbanas
  const ua = g('People and Society', 'Major urban areas - population');
  if (ua) {
    const year = parseYear(ua);
    for (const part of splitTop(ua.split('\n')[0].replace(/\(\d{4}\)\s*$/, ''), /,/)) {
      const m = part.match(/^([\d.,]+)\s*(million|thousand)?\s+(.+?)(?:\s*\(capital\))?\s*$/i);
      if (!m) continue;
      const v = parseFloat(m[1].replace(/,/g, '')) * (m[2]?.toLowerCase() === 'million' ? 1e6 : m[2] ? 1e3 : 1);
      urban.push({ country: e.id, name: m[3].replace(/\(capital\)/i, '').trim(), pop: Math.round(v), capital: /capital/i.test(part), year });
    }
  }
  // vulcões (texto do Factbook)
  if (hazards && /volcan/i.test(hazards)) {
    const vtxt = hazards.match(/volcanism:\s*([\s\S]+)$/i)?.[1] || null;
    volcanoes.push({ id: e.id, text: vtxt ? vtxt.trim() : hazards });
  }
  // ficha completa + listas estruturadas
  const structured = {
    ethnic: parsePctList(g('People and Society', 'Ethnic groups')),
    religions: parsePctList(g('People and Society', 'Religions')),
    languages: parsePctList(g('People and Society', 'Languages', 'Languages') || g('People and Society', 'Languages')),
    exportPartners: parsePartners(g('Economy', 'Exports - partners')),
    importPartners: parsePartners(g('Economy', 'Imports - partners')),
    exportCommodities: g('Economy', 'Exports - commodities'),
    importCommodities: g('Economy', 'Imports - commodities'),
    agriProducts: g('Economy', 'Agricultural products'),
    industries: g('Economy', 'Industries'),
    economicOverview: g('Economy', 'Economic overview'),
    ageStructure: ['0-14 years', '15-64 years', '65 years and over'].map((k) => {
      const t = g('People and Society', 'Age structure', k);
      if (!t) return null;
      const m = t.match(/male\s+([\d,]+)\s*\/\s*female\s+([\d,]+)/i);
      return { group: k.replace(' years and over', '+').replace(' years', ''), pct: parseNum(t), male: m ? +m[1].replace(/,/g, '') : null, female: m ? +m[2].replace(/,/g, '') : null };
    }).filter(Boolean),
    heritage: g('Government', 'National heritage', 'selected World Heritage Site locales'),
    envAgreements: g('Environment', 'International environmental agreements', 'party to'),
    parties: g('Government', 'Political parties'),
  };
  write(`profiles/${e.id}.json`, { id: e.id, gec: fb.gec, details, structured, factbook: flatten(d) });
  delete e.independenceText;
}

// oceanos
const oceans = Object.entries(fbExtra).filter(([, v]) => v.region === 'oceans').map(([gec, { d }]) => {
  const t = (...p) => text(d, p);
  return {
    gec, name: t('Government', 'Country name', 'conventional short form') || gec, area: parseNum(t('Geography', 'Area', 'total')), coastline: parseNum(t('Geography', 'Coastline')),
    location: t('Geography', 'Location'), climate: t('Geography', 'Climate'), deepest: t('Geography', 'Elevation', 'lowest point'), meanDepth: t('Geography', 'Elevation', 'mean depth'),
    volume: t('Geography', 'Ocean volume', 'ocean volume'), volumePct: t('Geography', 'Ocean volume', 'percent of World Ocean total volume'), currents: t('Geography', 'Major ocean currents'),
    resources: t('Geography', 'Natural resources'), hazards: t('Geography', 'Natural hazards'), env: t('Environment', 'Environmental issues'), background: t('Introduction', 'Background'), note: t('Geography', 'Geography - note'),
  };
});
const OCEAN_PT = { 'Arctic Ocean': 'Oceano Ártico', 'Atlantic Ocean': 'Oceano Atlântico', 'Indian Ocean': 'Oceano Índico', 'Pacific Ocean': 'Oceano Pacífico', 'Southern Ocean': 'Oceano Austral' };
const OCEAN_GEC = { oo: 'Southern Ocean', xo: 'Indian Ocean', xq: 'Arctic Ocean', zh: 'Atlantic Ocean', zn: 'Pacific Ocean' };
oceans.forEach((o) => { if (OCEAN_GEC[o.name]) o.name = OCEAN_GEC[o.name]; o.namePt = OCEAN_PT[o.name] || o.name; });

// Factbook "World"
const fbWorld = fbExtra.xx?.d;
const world = {
  series: worldAgg,
  factbook: fbWorld ? {
    area: parseNum(text(fbWorld, ['Geography', 'Area', 'total'])), land: parseNum(text(fbWorld, ['Geography', 'Area', 'land'])), water: parseNum(text(fbWorld, ['Geography', 'Area', 'water'])),
    coastline: parseNum(text(fbWorld, ['Geography', 'Coastline'])), population: parseNum(text(fbWorld, ['People and Society', 'Population', 'total'])),
    populationYear: parseYear(text(fbWorld, ['People and Society', 'Population', 'total'])),
    lifeExp: parseNum(text(fbWorld, ['People and Society', 'Life expectancy at birth', 'total population'])), lifeExpYear: parseYear(text(fbWorld, ['People and Society', 'Life expectancy at birth', 'total population'])),
    gdpPpp: fbSeries(fbWorld, ['Economy', 'Real GDP (purchasing power parity)']), elevHigh: text(fbWorld, ['Geography', 'Elevation', 'highest point']), elevLow: text(fbWorld, ['Geography', 'Elevation', 'lowest point']),
    background: text(fbWorld, ['Introduction', 'Background']), urban: text(fbWorld, ['People and Society', 'Urbanization', 'urban population']),
    birthRate: text(fbWorld, ['People and Society', 'Birth rate']), deathRate: text(fbWorld, ['People and Society', 'Death rate']), growth: text(fbWorld, ['People and Society', 'Population growth rate']),
    fertility: text(fbWorld, ['People and Society', 'Total fertility rate']), literacy: text(fbWorld, ['People and Society', 'Literacy', 'total population']),
    majorUrban: text(fbWorld, ['People and Society', 'Major urban areas - population']), climate: text(fbWorld, ['Geography', 'Climate']),
  } : null,
};

// ============================================================================
// 5. COBERTURA, LIMPEZA E SAÍDA
// ============================================================================
const indicators = [];
for (const [id, m] of IND) {
  const vals = VAL[id] || {};
  const n = Object.keys(vals).length;
  if (n < 15) { IND.delete(id); delete VAL[id]; delete SER[id]; console.log('descartado (baixa cobertura):', id, n); continue; }
  const years = Object.values(vals).map((v) => v[1]).filter((y) => y != null);
  const s = SER[id];
  let sMin = null, sMax = null;
  if (s) for (const arr of Object.values(s)) { sMin = Math.min(sMin ?? 9999, arr[0][0]); sMax = Math.max(sMax ?? 0, arr[arr.length - 1][0]); }
  const allVals = Object.values(vals).map((v) => v[0]);
  const positive = allVals.every((v) => v > 0);
  const ratio = positive ? Math.max(...allVals) / Math.min(...allVals) : 0;
  indicators.push({ ...m, coverage: n, yearMin: years.length ? Math.min(...years) : null, yearMax: years.length ? Math.max(...years) : null, series: !!s, seriesMin: sMin, seriesMax: sMax, logScale: ratio > 1000 });
}
for (const [id, s] of Object.entries(SER)) write(`series/${id}.json`, s);

const entities = [...ENT.values()].map((e) => { const { areaWc, neOnly, ...rest } = e; return Object.fromEntries(Object.entries(rest).filter(([, v]) => v != null && !(Array.isArray(v) && !v.length))); });

const meta = {
  name: 'ATLAS DATA', version: '1.0.0', built: new Date().toISOString().slice(0, 10), fetched: FETCHED,
  categories: CATS, sources: SOURCES.map(({ fetch, ...s }) => s),
  statusLabels: { un: 'Estado-membro da ONU', observer: 'Estado observador da ONU', partial: 'Reconhecimento limitado', sovereign_other: 'Soberano (fora da ONU)', dependency: 'Território dependente', disputed: 'Território disputado', indeterminate: 'Área de soberania indeterminada', lease: 'Área arrendada' },
  counts: { entities: entities.length, indicators: indicators.length, series: Object.keys(SER).length },
};
write('meta.json', meta);
write('indicators.json', indicators);
write('entities.json', entities);
write('values.json', VAL);
write('world.json', world);
write('lists/rivers.json', mergeDuplicates(Object.values(rivers).sort((a, b) => b.length - a.length), 'length'));
write('lists/lakes.json', mergeDuplicates(Object.values(lakes).sort((a, b) => b.area - a.area), 'area'));
write('lists/watersheds.json', Object.values(watersheds).sort((a, b) => b.area - a.area));
write('lists/organizations.json', Object.entries(orgs).map(([code, members]) => ({ code, name: ORG_PT[code] || null, members })).sort((a, b) => b.members.length - a.members.length));
write('lists/borders.json', borders);
write('lists/urban-areas.json', urban.sort((a, b) => b.pop - a.pop));
write('lists/independence.json', indep.sort((a, b) => a.year - b.year));
write('lists/volcanism.json', volcanoes);
write('lists/oceans.json', oceans);

console.log(`entidades ${entities.length} | indicadores ${indicators.length} | séries ${Object.keys(SER).length} | rios ${Object.keys(rivers).length} | lagos ${Object.keys(lakes).length} | bacias ${Object.keys(watersheds).length} | organizações ${Object.keys(orgs).length} | fronteiras ${borders.length} | aglomerações ${urban.length} | oceanos ${oceans.length}`);
