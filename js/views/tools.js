// Calculadoras geográficas: densidade, diferença percentual, crescimento composto, projeção simples,
// distância entre capitais, "quantas vezes cabe", per capita e conversão de unidades.
import { store } from '../core/store.js';
import { num, compact, esc, fmt } from '../core/format.js';
import { flag } from '../core/ui.js';

export async function render(el) {
  el.dataset.title = 'Calculadoras';
  const opts = store.entities.slice().sort((a, b) => a.name.localeCompare(b.name, 'pt')).map((e) => `<option value="${e.id}">${esc(e.name)}</option>`).join('');
  const sel = (id, v) => `<select id="${id}">${opts}</select>`;
  el.innerHTML = `<div class="page-head"><div><h1>Calculadoras e ferramentas</h1><p>Ferramentas de cálculo que usam os dados da base (preenchimento automático) ou valores digitados por você. Resultados calculados são indicados como tal — não são estatísticas oficiais.</p></div></div>
  <div class="grid g2">
    <div class="card"><h3>📏 Densidade demográfica</h3><p class="tiny">Densidade = população ÷ área</p>
      <div class="row"><label class="field"><span>Preencher com</span>${sel('dPais')}</label></div>
      <div class="row mt"><label class="field"><span>População (hab.)</span><input type="number" id="dPop"></label><label class="field"><span>Área (km²)</span><input type="number" id="dArea"></label></div>
      <div class="kpi mt"><div class="lbl">Resultado</div><div class="val" id="dRes">—</div><div class="meta" id="dMeta"></div></div></div>

    <div class="card"><h3>％ Diferença e variação percentual</h3><p class="tiny">Variação = (B − A) ÷ |A| × 100 · Diferença relativa = |A − B| ÷ média(A, B) × 100</p>
      <div class="row"><label class="field"><span>Valor A</span><input type="number" id="pA" value="100"></label><label class="field"><span>Valor B</span><input type="number" id="pB" value="125"></label></div>
      <div class="grid g3 mt"><div class="kpi"><div class="lbl">Variação de A para B</div><div class="val" id="pVar">—</div></div><div class="kpi"><div class="lbl">Diferença relativa</div><div class="val" id="pRel">—</div></div><div class="kpi"><div class="lbl">Razão B/A</div><div class="val" id="pRat">—</div></div></div>
      <h4 class="mt">Comparar dois territórios em um indicador</h4>
      <div class="row"><label class="field"><span>A</span>${sel('cA')}</label><label class="field"><span>B</span>${sel('cB')}</label><label class="field" style="min-width:220px"><span>Indicador</span><select id="cInd">${store.indicators.map((i) => `<option value="${i.id}">${esc(i.name)}</option>`).join('')}</select></label></div>
      <div id="cRes" class="mt"></div></div>

    <div class="card"><h3>📈 Crescimento médio anual (CAGR)</h3><p class="tiny">CAGR = (valor final ÷ valor inicial)^(1 ÷ anos) − 1</p>
      <div class="row"><label class="field"><span>Valor inicial</span><input type="number" id="gV0" value="100"></label><label class="field"><span>Valor final</span><input type="number" id="gV1" value="200"></label><label class="field"><span>Anos</span><input type="number" id="gN" value="10"></label></div>
      <div class="kpi mt"><div class="lbl">Taxa média anual</div><div class="val" id="gRes">—</div><div class="meta" id="gDbl"></div></div></div>

    <div class="card"><h3>🔮 Projeção populacional simples</h3><p class="tiny">Extrapolação com taxa de crescimento constante: P(t) = P₀ × (1 + r)^t. <b>Cálculo ilustrativo — não é uma projeção oficial</b> (projeções oficiais, como as da ONU, consideram fecundidade, mortalidade e migração).</p>
      <div class="row"><label class="field"><span>Território</span>${sel('prPais')}</label><label class="field"><span>Taxa anual (%)</span><input type="number" step="0.01" id="prR"></label><label class="field"><span>Até o ano</span><input type="number" id="prY" value="2050"></label></div>
      <div class="kpi mt"><div class="lbl">População projetada</div><div class="val" id="prRes">—</div><div class="meta" id="prMeta"></div></div></div>

    <div class="card"><h3>📍 Distância entre capitais</h3><p class="tiny">Distância ortodrômica (grande círculo) pela fórmula de Haversine, raio terrestre médio 6.371 km. Usa coordenadas das cidades-capitais (Natural Earth) ou o centro do país quando indisponível.</p>
      <div class="row"><label class="field"><span>De</span>${sel('kA')}</label><label class="field"><span>Para</span>${sel('kB')}</label></div>
      <div class="kpi mt"><div class="lbl">Distância</div><div class="val" id="kRes">—</div><div class="meta" id="kMeta"></div></div></div>

    <div class="card"><h3>🧩 Quantas vezes cabe?</h3><p class="tiny">Compara a área total de dois territórios.</p>
      <div class="row"><label class="field"><span>Território maior</span>${sel('aA')}</label><label class="field"><span>Território menor</span>${sel('aB')}</label></div>
      <div class="kpi mt"><div class="val" id="aRes" style="font-size:1.2rem">—</div><div class="meta">Área total (Factbook / world-countries)</div></div></div>

    <div class="card"><h3>👤 Valor per capita</h3><p class="tiny">Valor ÷ população do território</p>
      <div class="row"><label class="field"><span>Território</span>${sel('pcPais')}</label><label class="field"><span>Valor total</span><input type="number" id="pcV" value="1000000000"></label></div>
      <div class="kpi mt"><div class="val" id="pcRes">—</div><div class="meta" id="pcMeta"></div></div></div>

    <div class="card"><h3>🔁 Conversão de unidades</h3>
      <div class="row"><label class="field"><span>Valor</span><input type="number" id="uV" value="1"></label><label class="field"><span>De</span><select id="uF"></select></label><label class="field"><span>Para</span><select id="uT"></select></label></div>
      <div class="kpi mt"><div class="val" id="uRes">—</div></div></div>
  </div>`;
  const $ = (s) => el.querySelector(s);
  const on = (ids, fn) => { ids.forEach((i) => { $(i).oninput = fn; $(i).onchange = fn; }); fn(); };
  const cities = await store.points('cities');
  const capCoord = (iso) => {
    const c = cities.data.find((r) => r[1] === iso && r[8] === 1);
    if (c) return { lat: c[3], lon: c[4], name: c[0], how: 'capital (Natural Earth)' };
    const e = store.ent[iso];
    return e?.latlng ? { lat: e.latlng[0], lon: e.latlng[1], name: 'centro aproximado', how: 'centro do território (world-countries)' } : null;
  };

  // densidade
  $('#dPais').value = 'BRA';
  const dFill = () => { const p = store.value('population', $('#dPais').value), a = store.value('area', $('#dPais').value); $('#dPop').value = p?.v ?? ''; $('#dArea').value = a?.v ?? ''; $('#dMeta').textContent = p ? `População ${p.year || ''} · área conforme base` : 'População indisponível — digite um valor'; dCalc(); };
  const dCalc = () => { const p = +$('#dPop').value, a = +$('#dArea').value; $('#dRes').textContent = p && a ? `${num(p / a, 2)} hab./km²` : '—'; };
  $('#dPais').onchange = dFill; on(['#dPop', '#dArea'], dCalc); dFill();
  // percentual
  on(['#pA', '#pB'], () => { const a = +$('#pA').value, b = +$('#pB').value; $('#pVar').textContent = a ? `${b - a >= 0 ? '+' : ''}${num(((b - a) / Math.abs(a)) * 100, 2)}%` : '—'; $('#pRel').textContent = a + b ? `${num((Math.abs(a - b) / ((Math.abs(a) + Math.abs(b)) / 2)) * 100, 2)}%` : '—'; $('#pRat').textContent = a ? `${num(b / a, 3)}×` : '—'; });
  $('#cA').value = 'BRA'; $('#cB').value = 'ARG'; $('#cInd').value = 'gdp';
  on(['#cA', '#cB', '#cInd'], () => {
    const i = $('#cInd').value, a = store.value(i, $('#cA').value), b = store.value(i, $('#cB').value);
    if (!a || !b) { $('#cRes').innerHTML = `<p class="na">Dado indisponível para ${!a ? store.name($('#cA').value) : store.name($('#cB').value)}.</p>`; return; }
    const d = ((b.v - a.v) / Math.abs(a.v)) * 100;
    $('#cRes').innerHTML = `<div class="kv"><div>${flag(store.ent[$('#cA').value])} ${esc(store.name($('#cA').value))}</div><div>${fmt(a.v, i)} <span class="tiny">(${a.year || 's/ano'})</span></div><div>${flag(store.ent[$('#cB').value])} ${esc(store.name($('#cB').value))}</div><div>${fmt(b.v, i)} <span class="tiny">(${b.year || 's/ano'})</span></div>
      <div>Variação de A para B</div><div><b>${d >= 0 ? '+' : ''}${num(d, 2)}%</b></div><div>Razão B/A</div><div><b>${num(b.v / a.v, 3)}×</b></div></div>${a.year !== b.year ? '<p class="tiny">Atenção: anos de referência diferentes.</p>' : ''}`;
  });
  // CAGR
  on(['#gV0', '#gV1', '#gN'], () => { const v0 = +$('#gV0').value, v1 = +$('#gV1').value, n = +$('#gN').value; if (v0 > 0 && v1 > 0 && n > 0) { const r = Math.pow(v1 / v0, 1 / n) - 1; $('#gRes').textContent = `${num(r * 100, 3)}% ao ano`; $('#gDbl').textContent = r > 0 ? `Tempo de duplicação nesse ritmo: ${num(Math.log(2) / Math.log(1 + r), 1)} anos` : ''; } else $('#gRes').textContent = '—'; });
  // projeção
  $('#prPais').value = 'BRA';
  const prFill = () => { const g = store.value('pop_growth', $('#prPais').value); $('#prR').value = g?.v ?? ''; prCalc(); };
  const prCalc = () => {
    const p = store.value('population', $('#prPais').value), r = +$('#prR').value / 100, y = +$('#prY').value;
    if (!p || !p.year || !Number.isFinite(r)) { $('#prRes').textContent = '—'; $('#prMeta').textContent = 'População ou taxa indisponível'; return; }
    const t = y - p.year;
    $('#prRes').textContent = `${compact(p.v * Math.pow(1 + r, t))} hab.`;
    $('#prMeta').textContent = `Base: ${compact(p.v)} hab. em ${p.year} (Banco Mundial) · taxa ${num(r * 100, 2)}% a.a. (Factbook, se não alterada) · ${t} anos`;
  };
  $('#prPais').onchange = prFill; on(['#prR', '#prY'], prCalc); prFill();
  // distância
  $('#kA').value = 'BRA'; $('#kB').value = 'PRT';
  on(['#kA', '#kB'], () => {
    const a = capCoord($('#kA').value), b = capCoord($('#kB').value);
    if (!a || !b) { $('#kRes').textContent = '—'; return; }
    const km = d3.geoDistance([a.lon, a.lat], [b.lon, b.lat]) * 6371;
    $('#kRes').textContent = `${num(km, 0)} km`;
    $('#kMeta').textContent = `${a.name} → ${b.name} · ${num(km * 0.621371, 0)} milhas · ${num(km / 1.852, 0)} milhas náuticas`;
  });
  // quantas vezes
  $('#aA').value = 'BRA'; $('#aB').value = 'PRT';
  on(['#aA', '#aB'], () => { const a = store.num('area', $('#aA').value), b = store.num('area', $('#aB').value); $('#aRes').innerHTML = a && b ? `${esc(store.name($('#aB').value))} cabe <b>${num(a / b, a / b > 10 ? 0 : 2)}</b> vezes em ${esc(store.name($('#aA').value))}<div class="tiny">${num(a, 0)} km² ÷ ${num(b, 0)} km²</div>` : 'Área indisponível'; });
  // per capita
  $('#pcPais').value = 'BRA';
  on(['#pcPais', '#pcV'], () => { const p = store.value('population', $('#pcPais').value), v = +$('#pcV').value; $('#pcRes').textContent = p ? num(v / p.v, 2) + ' por habitante' : '—'; $('#pcMeta').textContent = p ? `População: ${compact(p.v)} (${p.year || ''})` : 'População indisponível'; });
  // unidades
  const U = { 'km²': 1, 'mi²': 2.589988, 'ha': 0.01, 'acre': 0.00404686, 'm²': 1e-6, km: 1000, mi: 1609.344, 'mi náut.': 1852, m: 1, pé: 0.3048 };
  const groups = { area: ['km²', 'mi²', 'ha', 'acre', 'm²'], len: ['km', 'mi', 'mi náut.', 'm', 'pé'] };
  const all = [...groups.area, ...groups.len];
  $('#uF').innerHTML = all.map((u) => `<option>${u}</option>`).join('');
  const fillT = () => { const g = groups.area.includes($('#uF').value) ? groups.area : groups.len; const cur = $('#uT').value; $('#uT').innerHTML = g.map((u) => `<option>${u}</option>`).join(''); if (g.includes(cur)) $('#uT').value = cur; else $('#uT').value = g[1]; };
  $('#uF').addEventListener('change', fillT); fillT();
  on(['#uV', '#uF', '#uT'], () => { const v = +$('#uV').value; $('#uRes').textContent = `${num((v * U[$('#uF').value]) / U[$('#uT').value], 6)} ${$('#uT').value}`; });
}
