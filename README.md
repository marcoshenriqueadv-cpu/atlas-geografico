# 🌍 ATLAS DATA — Plataforma Mundial de Dados (v1.0)

Plataforma interativa para explorar, consultar, comparar e visualizar dados geográficos, demográficos, econômicos, sociais, políticos, de infraestrutura, energia e meio ambiente de **269 países e territórios**, com mapas, globo, rankings, gráficos, tabelas, ferramentas de análise, mapas históricos e um modo de desafios.

**Princípio central: nenhuma estatística é inventada.** Todo valor vem de uma fonte pública identificada e mostra **valor, unidade, ano de referência e fonte**. Quando um dado não existe, a interface mostra **“indisponível”**. Dados calculados (ex.: densidade) e classificações aproximadas são sinalizados como tal.

## Como usar

O site é estático (HTML + JavaScript, sem etapa de build no navegador). Os dados já gerados estão em `data/`.

```bash
npm run serve          # http://localhost:8080  (ou: python3 -m http.server 8080)
```

> É preciso servir por HTTP (abrir o `index.html` direto do disco não funciona, pois os dados são carregados via `fetch`).

## O que há na versão 1.0

| Seção | Rota | Destaques |
|---|---|---|
| Painel mundial | `#/` | KPIs mundiais com séries, mapa, maiores/menores, destaques |
| Explorar territórios | `#/explorar` | Cartões/lista com filtros por continente, sub-região, status e grupos (PMA, sem litoral, PEID, IDH, organizações) |
| Ficha do país | `#/pais/BRA` | Resumo, todos os indicadores com ano/fonte/posição, histórico (gráficos de séries), sociedade, economia, política, geografia, texto integral do Factbook |
| Mapas interativos / Globo | `#/mapas`, `#/globo` | 14 tipos de mapa (político, status, físico, temático com qualquer indicador, densidade, econômico, IDH, climático, governo, fusos, infraestrutura, geopolítico, cidades, emissões), 5 projeções, camadas (rios, lagos, cidades, capitais, disputas, limites marítimos, geleiras…), animação temporal, exportação SVG |
| Comparar | `#/comparar` | Até 8 territórios, diferença % em relação ao primeiro, gráficos, CSV |
| Rankings | `#/rankings` | Qualquer indicador, crescente/decrescente, filtros, ano da série, estatísticas, histograma, mapa, CSV |
| Gráficos | `#/graficos` | Barras, linhas, setores, dispersão (com correlação de Pearson e Spearman), histograma, agregados por continente |
| Tabelas personalizadas | `#/tabela` | Escolha colunas, ordene, filtre, totais, exporte CSV |
| Calculadoras | `#/ferramentas` | Densidade, diferença %, comparação de territórios, CAGR, projeção ilustrativa, distância entre capitais, “quantas vezes cabe”, per capita, conversão de unidades |
| Categorias de dados | `#/categoria/<id>` | Geografia, demografia, economia, social, saúde, política, infraestrutura, energia, telecomunicações, ambiente |
| Subdivisões | `#/subdivisoes/BRA` | 4.596 estados/províncias/regiões (admin-1) em 251 países, mapa, tabela, comparação, área calculada |
| Cidades | `#/cidades` | 7.342 localidades (Natural Earth) + 449 aglomerações urbanas (Factbook), maiores e menores |
| Geografia física | `#/fisica` | Montanhas e altitudes, extremos por país, rios, lagos, bacias, desertos/cordilheiras/planícies, oceanos e mares, vulcanismo, climas |
| Geopolítica | `#/geopolitica` | Status de soberania, dependências, reconhecimento limitado, áreas disputadas, enclaves/exclaves, independências, fronteiras terrestres, Antártida |
| Organizações | `#/organizacoes` | 234 organizações, membros, mapa, população/PIB somados |
| Mapas históricos | `#/historia` | 30 épocas de 2000 a.C. a 2010, animação, busca de entidades |
| Jogo ATLAS | `#/jogo` | Campanha “Volta ao Mundo” por continentes (vidas, estrelas, desbloqueio), contra o relógio, desafio diário com resultado compartilhável, maior ou menor em sequência, “onde fica a capital?” (pontos pela distância), mapa mudo; XP, níveis e 12 conquistas salvos no navegador |
| Catálogo / Fontes | `#/dados`, `#/fontes` | Todos os 173 indicadores com cobertura e anos; fontes, licenças e metodologia |

Também: busca global (Ctrl+K ou `/`) por país, subdivisão, cidade, montanha, rio, lago, organização, região física, mar e indicador; favoritos; território aleatório; tema claro/escuro; todas as visões são endereçáveis por URL (compartilháveis).

## Fontes de dados

| Fonte | Uso | Licença |
|---|---|---|
| CIA World Factbook (arquivo final, fev/2026) | ~120 indicadores e textos descritivos | Domínio público |
| Banco Mundial (WDI) via DataHub | População 1960–2025, PIB, inflação | CC BY 4.0 |
| PNUD — Human Development Report | IDH, IDHAD, IDG, IDG(D), anos de estudo, expectativa de vida | CC BY 3.0 IGO |
| Our World in Data | CO₂ e gases de efeito estufa, energia e eletricidade | CC BY 4.0 |
| Natural Earth | Geometria de países, subdivisões, disputas, rios, lagos, montanhas, mares, cidades, aeroportos, portos, ferrovias, fusos | Domínio público |
| world-countries (npm) | Nomes em português, capitais, idiomas, moedas, vizinhos, status | ODbL 1.0 |
| DataHub country-codes | Códigos ISO/M49/FIPS, grupos (PMA, PEID, sem litoral) | ODC-PDDL |
| Historical Basemaps (A. Ourednik) | Fronteiras históricas | GPL-3.0 |
| flag-icons | Bandeiras SVG | MIT |

Detalhes, edições e notas: página **Fontes e metodologia** (`#/fontes`).

## Limitações conhecidas (honestas)

- **Municípios (admin-2)** e **população por subdivisão** não estão disponíveis nesta versão; a área das subdivisões é calculada a partir da geometria.
- **Biodiversidade, áreas protegidas, poluição do ar, desmatamento medido por satélite e redes de metrô** não têm fonte aberta integrada; aparecem como indisponíveis. Para desmatamento há a aproximação “CO₂ de mudança de uso da terra” (OWID), rotulada.
- **Classes climáticas** e **categorias de governo** são derivadas por palavras-chave dos textos do Factbook (aproximação sinalizada); não é a classificação de Köppen.
- **Projeção populacional** da calculadora é ilustrativa (taxa constante), não a projeção oficial da ONU.
- Textos descritivos do Factbook estão no original em inglês.
- Fronteiras seguem o Natural Earth (visão *de facto*); não representam posição política.

## Arquitetura

```
index.html                 casca da aplicação (barra superior, menu lateral, área de visão)
css/app.css                tema claro/escuro, layout, componentes
js/main.js                 roteador por hash, menu, busca global, tema
js/core/store.js           camada de dados (carregamento sob demanda + consultas/filtros)
js/core/format.js          formatação de números/unidades/fonte/ano (pt-BR)
js/core/ui.js              componentes de UI (seletores, filtros, KPIs, linhas de indicador, CSV/SVG)
js/components/charts.js    gráficos d3 (barras, linhas, setores, dispersão, histograma)
js/components/worldmap.js  mapa/globo d3 (projeções, zoom, camadas, escalas de cor, legendas)
js/views/*.js              uma visão por rota (carregadas sob demanda)
data/                      dados gerados (JSON): entidades, indicadores, valores, séries, perfis, listas, geometria
vendor/                    d3, topojson-client e bandeiras (sem CDN — funciona offline)
scripts/                   pipeline de dados (Node)
```

### Regerar os dados

```bash
npm install
npm run fetch      # baixa as fontes para .cache/raw (GitHub/npm)
npm run build      # vendor + geometria (mapshaper) + dados
npm test           # verificações de integridade dos dados + todas as rotas no navegador (Playwright, se instalado)
```

### Adicionar um indicador ou uma categoria

1. **Categoria nova:** acrescente `{id, name, icon}` em `CATS` de `scripts/build-data.mjs` — ela aparece automaticamente no menu, na busca, nos seletores e ganha página própria (`#/categoria/<id>`).
2. **Indicador do Factbook:** adicione uma linha ao array `FBI` (`[id, caminho no JSON do Factbook, categoria, nome, unidade, casas decimais, opções]`).
3. **Indicador de outra fonte:** registre a fonte em `scripts/sources.config.mjs` (com URL, licença e edição), baixe-a em `fetch-sources.mjs` e use `def(id, {...})` + `setVal(id, iso, valor, ano)` (e `SER[id]` para séries) em `build-data.mjs`.
4. Rode `npm run build:data`. O indicador passa a existir em rankings, mapas temáticos, tabelas, comparação, gráficos, fichas e catálogo, sem alterar o front-end.

Formato: `data/values.json[indicador][ISO3] = [valor, ano, fonteOpcional]`; séries em `data/series/<indicador>.json = {ISO3: [[ano, valor], …]}`.

### Identificadores

Códigos ISO 3166-1 alfa-3. Territórios sem ISO usam o código `ADM0_A3` do Natural Earth (ex.: Kosovo = `UNK`, Somalilândia = `SOL`, Chipre do Norte = `CYN`).

## Licença

Código: MIT. Os dados mantêm as licenças das respectivas fontes (tabela acima); a camada de mapas históricos é GPL-3.0.
