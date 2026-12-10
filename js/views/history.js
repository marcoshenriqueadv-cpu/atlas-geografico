// Mapas históricos: fronteiras aproximadas em 30 épocas (Historical Basemaps, GPL-3.0)
import { store, norm } from '../core/store.js';
import { num, esc } from '../core/format.js';
import { sourceNote, downloadSVG } from '../core/ui.js';
import { WorldMap, categoricalLegend } from '../components/worldmap.js';
import { setParams } from '../main.js';

const YEARS = ['bc2000', 'bc1000', 'bc500', 'bc1', '400', '800', '1000', '1200', '1279', '1492', '1500', '1530', '1600', '1650', '1700', '1715', '1783', '1800', '1815', '1880', '1900', '1914', '1920', '1930', '1938', '1945', '1960', '1994', '2000', '2010'];
const label = (y) => (y.startsWith('bc') ? `${num(+y.slice(2), 0)} a.C.` : `${y}`);
const PREC = { 1: 'aproximada', 2: 'moderadamente precisa', 3: 'precisa' };
const PALETTE = ['#257de0', '#f47230', '#00b894', '#f2a600', '#ee7fac', '#008a17', '#6a4ce2', '#ec4647', '#7fb3ef', '#f7a27a', '#66d4bd', '#f6c75c'];

export async function render(el, { params }) {
  el.dataset.title = 'Mapas históricos';
  let idx = Math.max(0, YEARS.indexOf(params.ano || '1914'));
  el.innerHTML = `<div class="page-head"><div><h1>Mapas históricos</h1><p>Fronteiras políticas aproximadas do mundo em ${YEARS.length} momentos, de 2000 a.C. a 2010. Passe o mouse para ver a entidade; use a busca para localizar um império ou reino.</p></div></div>
    <div class="controls"><button class="btn" id="prev">◀</button><label class="field" style="flex:1;min-width:260px"><span>Época: <b id="yl"></b></span><input type="range" id="yr" min="0" max="${YEARS.length - 1}" value="${idx}"></label><button class="btn" id="next">▶</button><button class="btn" id="play">⏵ Animar</button>
      <label class="field"><span>Colorir por</span><select id="mode"><option value="ent">Entidade</option><option value="prec">Precisão da fronteira</option></select></label>
      <label class="field" style="min-width:200px"><span>Buscar entidade</span><input type="search" id="q" placeholder="ex.: Roman, Ottoman, Inca…" value="${esc(params.q || '')}"></label>
      <label class="field"><span>Projeção</span><select id="proj"><option value="naturalEarth">Natural Earth</option><option value="equalEarth">Equal Earth</option><option value="orthographic">Globo</option></select></label><button class="btn" id="svg">⬇ SVG</button></div>
    <div class="card" style="padding:8px"><div id="map"></div></div>
    <div class="grid g2 mt"><div class="card"><h3>Entidades nesta época (<span id="n"></span>)</h3><div id="ents" style="max-height:360px;overflow:auto;columns:2;font-size:13px"></div></div>
    <div class="card"><h3>Sobre estes mapas</h3><p>Os polígonos vêm do projeto <b>Historical Basemaps</b> (A. Ourednik e colaboradores, GPL-3.0). Os nomes das entidades estão no original (inglês). Fronteiras pré-modernas eram frequentemente difusas; o campo de precisão indica: 1 = aproximada, 2 = moderadamente precisa, 3 = precisa (fronteiras legais internacionais).</p>
    <p class="tiny">Use estes mapas para visualização e ensino, não como referência jurídica. A linha de costa é moderna. Áreas sem polígono não significam ausência de povos — apenas que não há entidade política mapeada na fonte.</p></div></div>${sourceNote(['hist_basemaps'])}`;
  const $ = (s) => el.querySelector(s);
  const map = new WorldMap($('#map'), { height: 540, features: [], graticule: true });
  $('#proj').onchange = () => { map.setProjection($('#proj').value); };
  let feats = [];
  const colorOf = new Map();
  const col = (name) => { if (!colorOf.has(name)) { let h = 0; for (const c of name) h = (h * 31 + c.charCodeAt(0)) >>> 0; colorOf.set(name, PALETTE[h % PALETTE.length]); } return colorOf.get(name); };
  async function load() {
    const y = YEARS[idx];
    $('#yl').textContent = label(y); $('#yr').value = idx;
    setParams({ ano: y, q: $('#q').value || undefined }, true);
    const t = await store.hist(y);
    if (YEARS[idx] !== y) return;
    feats = topojson.feature(t, t.objects.hist).features.filter((f) => f.geometry);
    feats.forEach((f, i) => (f.id = 'h' + i));
    paint();
  }
  function paint() {
    const q = norm($('#q').value);
    const mode = $('#mode').value;
    const match = (f) => !q || norm(`${f.properties.name} ${f.properties.subj} ${f.properties.part}`).includes(q);
    map.features = feats;
    map.fill = (id, f) => { if (!f?.properties.name) return 'var(--map-nodata)'; if (q && !match(f)) return 'var(--map-land)'; return mode === 'prec' ? ['#e3e5e9', '#99c8fb', '#2a84e8', '#0e3d7e'][f.properties.prec || 0] : col(f.properties.subj || f.properties.name); };
    map.setTooltip((id, f) => (f?.properties.name ? `<div class="t-title">${esc(f.properties.name)}</div>${f.properties.subj && f.properties.subj !== f.properties.name ? `<div>Subordinado a: ${esc(f.properties.subj)}</div>` : ''}${f.properties.part && f.properties.part !== f.properties.name ? `<div class="t-sub">Parte de: ${esc(f.properties.part)}</div>` : ''}<div class="t-sub">${label(YEARS[idx])} · fronteira ${PREC[f.properties.prec] || 'sem indicação de precisão'}</div>` : null));
    map.draw();
    map.setLegend(mode === 'prec' ? categoricalLegend([1, 2, 3].map((p) => ({ label: `${p} — ${PREC[p]}`, color: ['#e3e5e9', '#99c8fb', '#2a84e8', '#0e3d7e'][p] }))) : q ? categoricalLegend([{ label: `Corresponde a “${$('#q').value}”`, color: 'var(--s1)' }]) : '', mode === 'prec' ? 'Precisão da fronteira' : '');
    const names = [...new Set(feats.filter(match).map((f) => f.properties.name).filter(Boolean))].sort();
    $('#n').textContent = names.length;
    $('#ents').innerHTML = names.map((n) => `<div><i class="sw" style="background:${col(feats.find((f) => f.properties.name === n)?.properties.subj || n)}"></i>${esc(n)}</div>`).join('') || '<p class="muted">Nenhuma entidade corresponde.</p>';
  }
  $('#yr').oninput = () => { idx = +$('#yr').value; load(); };
  $('#prev').onclick = () => { idx = Math.max(0, idx - 1); load(); };
  $('#next').onclick = () => { idx = Math.min(YEARS.length - 1, idx + 1); load(); };
  $('#mode').onchange = paint;
  $('#q').oninput = () => { setParams({ ano: YEARS[idx], q: $('#q').value || undefined }, true); paint(); };
  let timer = null;
  $('#play').onclick = () => {
    if (timer) { clearInterval(timer); timer = null; $('#play').textContent = '⏵ Animar'; return; }
    $('#play').textContent = '⏸ Pausar';
    timer = setInterval(() => { if (!document.body.contains(el) || !$('#play')) { clearInterval(timer); return; } idx = (idx + 1) % YEARS.length; load(); }, 1600);
  };
  $('#svg').onclick = () => downloadSVG(map.svgNode(), `atlas-historico-${YEARS[idx]}`);
  await load();
}
