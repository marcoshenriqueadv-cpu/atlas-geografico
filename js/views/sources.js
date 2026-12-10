// Fontes e metodologia
import { store } from '../core/store.js';
import { esc } from '../core/format.js';

export async function render(el) {
  el.dataset.title = 'Fontes e metodologia';
  const M = store.meta;
  const byS = {};
  store.indicators.forEach((i) => (byS[i.source] = (byS[i.source] || 0) + 1));
  el.innerHTML = `<div class="page-head"><div><h1>Fontes e metodologia</h1><p>ATLAS DATA v${esc(M.version)} · dados coletados em ${esc(M.fetched)} · compilação em ${esc(M.built)}.</p></div></div>
    <div class="card"><h3>Princípios</h3><ul>
      <li><b>Nenhuma estatística inventada.</b> Todo valor numérico vem de uma fonte pública identificada; quando não existe, a interface mostra <span class="na">indisponível</span>.</li>
      <li><b>Cada dado tem valor, unidade, ano de referência e fonte</b>. Indicadores com série histórica permitem comparar anos (aba “Histórico” da ficha do país, rankings por ano, gráficos de linha).</li>
      <li><b>Dados derivados são marcados.</b> Indicadores calculados (ex.: densidade = população ÷ área; participação no total mundial; área de subdivisões e de regiões naturais a partir da geometria) indicam a fórmula e a fonte “Cálculo ATLAS DATA”.</li>
      <li><b>Prioridade de fontes:</b> quando um indicador existe em mais de uma fonte, usa-se a série internacional padronizada (Banco Mundial, PNUD, OWID) e, na ausência do país nela, o CIA World Factbook — a fonte efetivamente usada aparece ao lado de cada valor.</li>
      <li><b>Textos descritivos</b> (clima, relevo, recursos naturais, riscos, sistema político etc.) são exibidos no original em inglês do Factbook para não introduzir erros de tradução; rótulos e classificações foram traduzidos.</li>
      <li><b>Classificações aproximadas</b>: classes climáticas e categorias de forma de governo são derivadas por palavras-chave dos textos da fonte e estão sinalizadas como tal.</li>
      <li><b>Geografia política</b>: as fronteiras seguem o Natural Earth (visão <i>de facto</i>), com camadas específicas para áreas disputadas. Isto não representa posição política da plataforma.</li>
    </ul></div>
    <div class="card mt"><h3>Limitações conhecidas desta versão (1.0)</h3><ul>
      <li>Subdivisões: estão disponíveis as de 1º nível (estados, províncias, regiões — ${'4.596'} unidades) com área calculada; municípios (2º nível) e população por subdivisão não estão disponíveis.</li>
      <li>Biodiversidade, áreas protegidas, desmatamento anual medido por satélite, poluição do ar e redes de metrô não têm fonte aberta acessível nesta compilação — aparecem como indisponíveis. Para desmatamento usa-se como aproximação as emissões de CO₂ por mudança de uso da terra (OWID/Global Carbon Project), devidamente rotulada.</li>
      <li>Projeções populacionais da ferramenta são ilustrativas (crescimento constante), não as projeções oficiais da ONU (World Population Prospects).</li>
      <li>O CIA World Factbook encerrou a publicação em fevereiro de 2026; os anos de referência variam por país (indicados ao lado de cada valor).</li>
      <li>Mapas históricos têm precisão variável (indicada em cada polígono).</li>
    </ul></div>
    <h2 class="mt">Fontes (${M.sources.length})</h2>
    <div class="grid g2">${M.sources.map((s) => `<div class="card" id="${s.id}"><h3>${esc(s.name)}</h3><div class="kv"><div>Organização</div><div>${esc(s.org)}</div>
      ${s.origin ? `<div>Origem</div><div><a href="${esc(s.origin)}" target="_blank" rel="noopener">${esc(s.origin)}</a></div>` : ''}${s.url ? `<div>Obtido de</div><div><a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.url)}</a></div>` : ''}
      <div>Licença</div><div>${esc(s.license)}</div><div>Edição</div><div>${esc(s.edition || '—')}</div><div>Indicadores</div><div>${byS[s.id] ? `<a href="#/dados?q=&cat=">${byS[s.id]}</a>` : '—'}</div><div>Coleta</div><div>${esc(M.fetched)}</div></div>${s.note ? `<p class="tiny mt">${esc(s.note)}</p>` : ''}</div>`).join('')}</div>
    <div class="card mt"><h3>Como atualizar os dados</h3><p>Execute <code>npm run fetch</code> (baixa as fontes) e <code>npm run build</code> (gera <code>data/</code>). Para adicionar uma nova categoria ou indicador, veja o README do projeto.</p></div>`;
  const id = location.hash.split('#')[2];
  if (id) setTimeout(() => el.querySelector('#' + CSS.escape(id))?.scrollIntoView({ behavior: 'smooth' }), 50);
}
