// Catálogo das fontes de dados usadas pelo ATLAS DATA.
// Cada fonte tem: id, nome, organização, URL de origem, licença, edição e arquivos brutos.
// Para adicionar uma nova fonte: inclua uma entrada aqui, rode `npm run fetch` e
// trate os arquivos em scripts/build-data.mjs (ou crie um módulo próprio em scripts/).

const GH = 'https://raw.githubusercontent.com';
const NE = `${GH}/nvkelso/natural-earth-vector/master/geojson`;
const HB = `${GH}/aourednik/historical-basemaps/master/geojson`;

export const HIST_YEARS = ['bc2000', 'bc1000', 'bc500', 'bc1', '400', '800', '1000', '1200', '1279', '1492', '1500', '1530', '1600', '1650', '1700', '1715', '1783', '1800', '1815', '1880', '1900', '1914', '1920', '1930', '1938', '1945', '1960', '1994', '2000', '2010'];

export const NE_LAYERS = [
  'ne_10m_admin_0_countries', 'ne_50m_admin_0_breakaway_disputed_areas', 'ne_10m_admin_0_disputed_areas',
  'ne_50m_rivers_lake_centerlines', 'ne_50m_lakes', 'ne_50m_geography_regions_polys',
  'ne_10m_geography_regions_elevation_points', 'ne_50m_geography_marine_polys', 'ne_10m_airports',
  'ne_10m_ports', 'ne_10m_populated_places_simple', 'ne_10m_admin_1_states_provinces',
  'ne_10m_admin_0_boundary_lines_maritime_indicator', 'ne_50m_admin_0_boundary_lines_land',
  'ne_10m_time_zones', 'ne_50m_glaciated_areas', 'ne_10m_reefs', 'ne_10m_admin_0_antarctic_claims',
  'ne_10m_railroads',
];

export const SOURCES = [
  {
    id: 'factbook', name: 'The World Factbook (arquivo final)', org: 'CIA — Central Intelligence Agency (EUA)',
    url: 'https://github.com/factbook/factbook.json', origin: 'https://www.cia.gov/the-world-factbook/',
    license: 'Domínio público', edition: 'Arquivo final publicado em fev/2026 (estimativas majoritariamente 2023–2025)',
    note: 'A publicação foi encerrada pela CIA em fevereiro de 2026; os dados representam a última edição disponível. Textos descritivos estão no idioma original (inglês).',
    fetch: { git: 'https://github.com/factbook/factbook.json', dir: 'factbook' },
  },
  {
    id: 'wb_pop', name: 'Population, total (SP.POP.TOTL)', org: 'Banco Mundial — World Development Indicators',
    url: 'https://github.com/datasets/population', origin: 'https://data.worldbank.org/indicator/SP.POP.TOTL',
    license: 'CC BY 4.0 (Banco Mundial) / ODC-PDDL (pacote DataHub)', edition: 'Série 1960–2025',
    fetch: { files: [[`${GH}/datasets/population/main/data/population.csv`, 'ds/population.csv']] },
  },
  {
    id: 'wb_gdp', name: 'GDP, current US$ (NY.GDP.MKTP.CD)', org: 'Banco Mundial — World Development Indicators',
    url: 'https://github.com/datasets/gdp', origin: 'https://data.worldbank.org/indicator/NY.GDP.MKTP.CD',
    license: 'CC BY 4.0 (Banco Mundial) / ODC-PDDL (pacote DataHub)', edition: 'Série 1960–2024',
    fetch: { files: [[`${GH}/datasets/gdp/main/data/gdp.csv`, 'ds/gdp.csv']] },
  },
  {
    id: 'wb_cpi', name: 'Inflation, consumer prices (FP.CPI.TOTL.ZG)', org: 'Banco Mundial — World Development Indicators',
    url: 'https://github.com/datasets/inflation', origin: 'https://data.worldbank.org/indicator/FP.CPI.TOTL.ZG',
    license: 'CC BY 4.0 (Banco Mundial) / ODC-PDDL (pacote DataHub)', edition: 'Série anual',
    fetch: { files: [[`${GH}/datasets/inflation/main/data/inflation-consumer.csv`, 'ds/inflation-consumer.csv']] },
  },
  {
    id: 'undp_hdr', name: 'Human Development Report 2025 — índices compostos', org: 'PNUD — Programa das Nações Unidas para o Desenvolvimento',
    url: 'https://github.com/datasets/human-development-index', origin: 'https://hdr.undp.org/data-center/documentation-and-downloads',
    license: 'CC BY 3.0 IGO', edition: 'Série completa mais recente do pacote DataHub (anos 1990–2025 na coleta)',
    note: 'O PNUD recalcula toda a série a cada relatório; não compare com valores de outras edições. A documentação do pacote cita o HDR 2025, mas os arquivos coletados já trazem anos até 2025 — a edição exata deve ser conferida na fonte.',
    fetch: { files: [[`${GH}/datasets/human-development-index/main/data/hdi.csv`, 'ds/hdi.csv'], [`${GH}/datasets/human-development-index/main/data/countries.csv`, 'ds/hdi-countries.csv']] },
  },
  {
    id: 'owid_co2', name: 'CO₂ and Greenhouse Gas Emissions', org: 'Our World in Data (dados do Global Carbon Project e outros)',
    url: 'https://github.com/owid/co2-data', origin: 'https://ourworldindata.org/co2-and-greenhouse-gas-emissions',
    license: 'CC BY 4.0', edition: 'Versão do repositório na data de coleta',
    fetch: { files: [[`${GH}/owid/co2-data/master/owid-co2-data.csv`, 'ds/owid-co2-data.csv']] },
  },
  {
    id: 'owid_energy', name: 'Energy dataset', org: 'Our World in Data (dados do Energy Institute, Ember e outros)',
    url: 'https://github.com/owid/energy-data', origin: 'https://ourworldindata.org/energy',
    license: 'CC BY 4.0', edition: 'Versão do repositório na data de coleta',
    fetch: { files: [[`${GH}/owid/energy-data/master/owid-energy-data.csv`, 'ds/owid-energy-data.csv']] },
  },
  {
    id: 'country_codes', name: 'Comprehensive country codes', org: 'DataHub (ISO 3166, M49/ONU, FIPS, ITU…)',
    url: 'https://github.com/datasets/country-codes', origin: 'https://datahub.io/core/country-codes',
    license: 'ODC-PDDL', edition: 'Versão do repositório na data de coleta',
    fetch: { files: [[`${GH}/datasets/country-codes/main/data/country-codes.csv`, 'ds/country-codes.csv']] },
  },
  {
    id: 'world_countries', name: 'world-countries', org: 'Mohammed Le Doze e colaboradores (pacote npm)',
    url: 'https://github.com/mledoze/countries', origin: 'https://www.npmjs.com/package/world-countries',
    license: 'ODbL 1.0', edition: 'v5.1.0',
    note: 'Nomes em português, capitais, idiomas, moedas, fronteiras terrestres (lista de vizinhos), códigos e situação de independência.',
  },
  {
    id: 'naturalearth', name: 'Natural Earth (vetores 1:10m e 1:50m)', org: 'Natural Earth / NACIS',
    url: 'https://github.com/nvkelso/natural-earth-vector', origin: 'https://www.naturalearthdata.com/',
    license: 'Domínio público', edition: 'v5.x (repositório na data de coleta)',
    note: 'Geometria de países, subdivisões (admin-1), áreas disputadas, rios, lagos, montanhas, mares, aeroportos, portos, ferrovias, fusos horários e cidades. A população das cidades é a estimativa do próprio Natural Earth (ano variável).',
    fetch: { files: NE_LAYERS.map(l => [`${NE}/${l}.geojson`, `ne/${l}.geojson`]) },
  },
  {
    id: 'hist_basemaps', name: 'Historical Basemaps', org: 'André Ourednik e colaboradores',
    url: 'https://github.com/aourednik/historical-basemaps', origin: 'https://github.com/aourednik/historical-basemaps',
    license: 'GPL-3.0', edition: 'Repositório na data de coleta',
    note: 'Fronteiras históricas aproximadas; a precisão varia por época e região (campo BORDERPRECISION).',
    fetch: { files: HIST_YEARS.map(y => [`${HB}/world_${y}.geojson`, `hist/world_${y}.geojson`]) },
  },
  {
    id: 'flag_icons', name: 'flag-icons', org: 'Panayiotis Lipiridis e colaboradores',
    url: 'https://github.com/lipis/flag-icons', origin: 'https://flagicons.lipis.dev/', license: 'MIT', edition: 'npm',
  },
  {
    id: 'calc', name: 'Indicadores calculados', org: 'Cálculo ATLAS DATA',
    url: '', origin: '', license: '—', edition: '—',
    note: 'Indicadores calculados (ex.: densidade = população ÷ área; área de subdivisões a partir da geometria). A fórmula aparece na descrição de cada indicador.',
  },
];
