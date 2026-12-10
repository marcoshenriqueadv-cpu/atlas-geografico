// Gráficos (d3): barras, linhas, setores (rosca), dispersão e histograma.
// Todos têm tooltip ao passar o mouse e respeitam o tema claro/escuro (cores via variáveis CSS).
import { showTip, moveTip, hideTip } from '../core/ui.js';
import { compact, num, esc } from '../core/format.js';

export const SERIES = ['--s1', '--s2', '--s3', '--s4', '--s5', '--s6', '--s7', '--s8'];
export const color = (i) => `var(${SERIES[i % SERIES.length]})`;
const OTHER = 'var(--text-muted)';

function frame(el, height, margin) {
  el.innerHTML = '';
  el.classList.add('chart');
  const width = Math.max(280, el.clientWidth || el.parentElement?.clientWidth || 600);
  const svg = d3.select(el).append('svg').attr('viewBox', `0 0 ${width} ${height}`).attr('height', height).attr('role', 'img');
  const g = svg.append('g').attr('transform', `translate(${margin.l},${margin.t})`);
  return { svg, g, w: width - margin.l - margin.r, h: height - margin.t - margin.b, width };
}
const fmtDefault = (v) => compact(v);

/**
 * Barras horizontais. data: [{id, label, value, color?, sub?}]
 * opts: {format, height, onClick, highlight}
 */
export function barChart(el, data, opts = {}) {
  const fmt = opts.format || fmtDefault;
  const rowH = opts.rowH || 22;
  const labelW = Math.min(190, Math.max(80, d3.max(data, (d) => d.label.length) * 6.6 || 80));
  const height = opts.height || data.length * rowH + 30;
  const { svg, g, w } = frame(el, height, { t: 8, r: 70, b: 22, l: labelW });
  const min = d3.min(data, (d) => d.value), max = d3.max(data, (d) => d.value);
  const x = d3.scaleLinear().domain([Math.min(0, min), Math.max(0, max)]).nice().range([0, w]);
  const y = d3.scaleBand().domain(data.map((d) => d.id)).range([0, data.length * rowH]).padding(0.22);
  g.append('g').attr('class', 'grid').attr('transform', `translate(0,${data.length * rowH})`).call(d3.axisBottom(x).ticks(5).tickSize(-data.length * rowH).tickFormat(''));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${data.length * rowH})`).call(d3.axisBottom(x).ticks(5).tickFormat((v) => compact(v)));
  const bars = g.selectAll('.bar').data(data).join('g').attr('class', 'bar').style('cursor', opts.onClick ? 'pointer' : null);
  bars.append('rect').attr('x', (d) => x(Math.min(0, d.value))).attr('y', (d) => y(d.id)).attr('height', y.bandwidth())
    .attr('width', (d) => Math.max(1, Math.abs(x(d.value) - x(0)))).attr('rx', 3)
    .attr('fill', (d) => d.color || (opts.highlight && opts.highlight.includes(d.id) ? 'var(--s2)' : 'var(--s1)'));
  bars.append('text').attr('class', 'lbl-muted').attr('x', -6).attr('y', (d) => y(d.id) + y.bandwidth() / 2).attr('dy', '0.35em').attr('text-anchor', 'end')
    .text((d) => (d.label.length > 28 ? d.label.slice(0, 27) + '…' : d.label));
  bars.append('text').attr('class', 'lbl').attr('x', (d) => (d.value >= 0 ? x(d.value) + 4 : x(0) + 4)).attr('y', (d) => y(d.id) + y.bandwidth() / 2).attr('dy', '0.35em')
    .text((d) => fmt(d.value));
  // alvo de hover = linha inteira
  bars.append('rect').attr('x', -labelW).attr('y', (d) => y(d.id)).attr('width', w + labelW + 60).attr('height', y.bandwidth()).attr('fill', 'transparent')
    .on('mousemove', (ev, d) => { showTip(`<div class="t-title">${esc(d.label)}</div><div class="t-val">${fmt(d.value)}</div>${d.sub ? `<div class="t-sub">${d.sub}</div>` : ''}`, ev); })
    .on('mouseleave', hideTip)
    .on('click', (ev, d) => opts.onClick?.(d));
  return svg.node();
}

/**
 * Linhas. series: [{id, label, points: [[x, y]]}]
 * opts: {format, height, xFormat, log, yLabel}
 */
export function lineChart(el, series, opts = {}) {
  const fmt = opts.format || fmtDefault;
  const height = opts.height || 320;
  const { svg, g, w, h } = frame(el, height, { t: 12, r: 18, b: 28, l: 64 });
  const all = series.flatMap((s) => s.points);
  if (!all.length) { el.innerHTML = '<div class="empty">Sem série histórica disponível para esta seleção.</div>'; return; }
  const x = d3.scaleLinear().domain(d3.extent(all, (p) => p[0])).range([0, w]);
  const yExt = d3.extent(all, (p) => p[1]);
  const useLog = opts.log && yExt[0] > 0;
  const y = (useLog ? d3.scaleLog() : d3.scaleLinear()).domain(useLog ? yExt : [Math.min(0, yExt[0]), yExt[1]]).nice().range([h, 0]);
  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(5).tickSize(-w).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(5, useLog ? '~s' : undefined).tickFormat((v) => compact(v)));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${h})`).call(d3.axisBottom(x).ticks(Math.min(10, w / 70)).tickFormat(opts.xFormat || d3.format('d')));
  const line = d3.line().x((p) => x(p[0])).y((p) => y(p[1])).defined((p) => p[1] != null && (!useLog || p[1] > 0));
  series.forEach((s, i) => {
    g.append('path').datum(s.points).attr('fill', 'none').attr('stroke', s.color || color(i)).attr('stroke-width', 2).attr('stroke-linejoin', 'round').attr('d', line);
    if (series.length <= 4 && s.points.length) {
      const last = s.points[s.points.length - 1];
      g.append('circle').attr('cx', x(last[0])).attr('cy', y(last[1])).attr('r', 3.5).attr('fill', s.color || color(i)).attr('stroke', 'var(--surface-1)').attr('stroke-width', 2);
    }
  });
  // crosshair
  const hover = g.append('line').attr('class', 'hover-line').attr('y1', 0).attr('y2', h).style('display', 'none');
  const dots = g.append('g');
  g.append('rect').attr('width', w).attr('height', h).attr('fill', 'transparent')
    .on('mousemove', (ev) => {
      const [mx] = d3.pointer(ev);
      const xv = Math.round(x.invert(mx));
      hover.attr('x1', x(xv)).attr('x2', x(xv)).style('display', null);
      const rows = series.map((s, i) => ({ s, i, p: s.points.find((p) => p[0] === xv) })).filter((r) => r.p).sort((a, b) => b.p[1] - a.p[1]);
      dots.selectAll('circle').data(rows).join('circle').attr('r', 4).attr('cx', (r) => x(r.p[0])).attr('cy', (r) => y(r.p[1])).attr('fill', (r) => r.s.color || color(r.i)).attr('stroke', 'var(--surface-1)').attr('stroke-width', 2);
      showTip(`<div class="t-title">${opts.xFormat ? opts.xFormat(xv) : xv}</div>` + rows.slice(0, 12).map((r) => `<div><i style="display:inline-block;width:9px;height:9px;border-radius:2px;background:${r.s.color || color(r.i)};margin-right:5px"></i>${esc(r.s.label)}: <b>${fmt(r.p[1])}</b></div>`).join(''), ev);
    })
    .on('mouseleave', () => { hover.style('display', 'none'); dots.selectAll('*').remove(); hideTip(); });
  if (series.length > 1) legend(el, series.map((s, i) => ({ label: s.label, color: s.color || color(i) })));
  return svg.node();
}

/** Setores (rosca). items: [{label, value}] — mais de 7 fatias são agrupadas em "Outros". */
export function pieChart(el, items, opts = {}) {
  const fmt = opts.format || ((v) => num(v, 1));
  let data = items.filter((d) => d.value > 0).sort((a, b) => b.value - a.value);
  if (data.length > 8) {
    const rest = data.slice(7).reduce((s, d) => s + d.value, 0);
    data = [...data.slice(0, 7), { label: 'Outros', value: rest, other: true }];
  }
  const size = opts.size || 220;
  el.innerHTML = '';
  el.classList.add('chart');
  const wrap = d3.select(el).append('div').attr('class', 'row').style('align-items', 'center').style('gap', '16px').style('flex-wrap', 'nowrap');
  const svg = wrap.append('svg').attr('viewBox', `0 0 ${size} ${size}`).style('width', size + 'px').style('flex', 'none');
  const g = svg.append('g').attr('transform', `translate(${size / 2},${size / 2})`);
  const total = d3.sum(data, (d) => d.value);
  const arc = d3.arc().innerRadius(size * 0.28).outerRadius(size / 2 - 4).cornerRadius(3).padAngle(0.012);
  g.selectAll('path').data(d3.pie().sort(null).value((d) => d.value)(data)).join('path').attr('d', arc)
    .attr('fill', (d, i) => (d.data.other ? OTHER : d.data.color || color(i))).attr('stroke', 'var(--surface-1)').attr('stroke-width', 2)
    .on('mousemove', (ev, d) => showTip(`<div class="t-title">${esc(d.data.label)}</div><div class="t-val">${fmt(d.data.value)}</div><div class="t-sub">${num((d.data.value / total) * 100, 1)}% do total exibido</div>`, ev))
    .on('mouseleave', hideTip);
  if (opts.center) g.append('text').attr('text-anchor', 'middle').attr('dy', '0.35em').attr('class', 'lbl').style('font-size', '13px').text(opts.center);
  const leg = wrap.append('div').style('font-size', '.82rem').style('min-width', '0');
  data.forEach((d, i) => {
    leg.append('div').style('display', 'flex').style('gap', '6px').style('padding', '2px 0').html(`<i style="flex:none;width:10px;height:10px;margin-top:5px;border-radius:2px;background:${d.other ? OTHER : d.color || color(i)}"></i><span style="color:var(--text-secondary)">${esc(d.label)}</span><b style="margin-left:auto;padding-left:8px">${fmt(d.value)}</b>`);
  });
  return svg.node();
}

/**
 * Dispersão / bolhas. points: [{id, label, x, y, r?, group?}]
 * opts: {xLabel, yLabel, xLog, yLog, fx, fy, fr, groups:[names], onClick}
 */
export function scatterChart(el, points, opts = {}) {
  const height = opts.height || 420;
  const { svg, g, w, h } = frame(el, height, { t: 12, r: 20, b: 44, l: 70 });
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y) && (!opts.xLog || p.x > 0) && (!opts.yLog || p.y > 0));
  if (!pts.length) { el.innerHTML = '<div class="empty">Sem dados suficientes para os dois indicadores.</div>'; return; }
  const x = (opts.xLog ? d3.scaleLog() : d3.scaleLinear()).domain(d3.extent(pts, (p) => p.x)).nice().range([0, w]);
  const y = (opts.yLog ? d3.scaleLog() : d3.scaleLinear()).domain(d3.extent(pts, (p) => p.y)).nice().range([h, 0]);
  const rMax = d3.max(pts, (p) => p.r || 0);
  const r = rMax ? d3.scaleSqrt().domain([0, rMax]).range([2.5, 26]) : () => 5;
  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(6).tickSize(-w).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(6, opts.yLog ? '~s' : undefined).tickFormat((v) => compact(v)));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${h})`).call(d3.axisBottom(x).ticks(6, opts.xLog ? '~s' : undefined).tickFormat((v) => compact(v)));
  g.append('text').attr('class', 'lbl-muted').attr('x', w).attr('y', h + 36).attr('text-anchor', 'end').text(opts.xLabel || '');
  g.append('text').attr('class', 'lbl-muted').attr('x', 0).attr('y', -2).text(opts.yLabel || '');
  const groups = opts.groups || [...new Set(pts.map((p) => p.group))];
  const gi = (grp) => Math.max(0, groups.indexOf(grp));
  g.selectAll('circle').data(pts.sort((a, b) => (b.r || 0) - (a.r || 0))).join('circle')
    .attr('cx', (p) => x(p.x)).attr('cy', (p) => y(p.y)).attr('r', (p) => r(p.r || 0))
    .attr('fill', (p) => color(gi(p.group))).attr('fill-opacity', 0.75).attr('stroke', 'var(--surface-1)').attr('stroke-width', 1.5)
    .style('cursor', opts.onClick ? 'pointer' : null)
    .on('mousemove', (ev, p) => showTip(`<div class="t-title">${esc(p.label)}</div><div>${esc(opts.xLabel || 'x')}: <b>${(opts.fx || compact)(p.x)}</b></div><div>${esc(opts.yLabel || 'y')}: <b>${(opts.fy || compact)(p.y)}</b></div>${p.r ? `<div class="t-sub">Tamanho: ${(opts.fr || compact)(p.r)}</div>` : ''}${p.group ? `<div class="t-sub">${esc(p.group)}</div>` : ''}`, ev))
    .on('mouseleave', hideTip)
    .on('click', (ev, p) => opts.onClick?.(p));
  // rótulos dos maiores pontos
  const top = [...pts].sort((a, b) => (b.r || 0) - (a.r || 0)).slice(0, opts.labelTop ?? 8);
  g.selectAll('.plabel').data(top).join('text').attr('class', 'lbl').attr('x', (p) => x(p.x) + r(p.r || 0) + 3).attr('y', (p) => y(p.y)).attr('dy', '0.35em').style('font-size', '10px').text((p) => p.label);
  if (groups.length > 1 && groups[0] != null) legend(el, groups.map((gname, i) => ({ label: gname, color: color(i) })));
  return svg.node();
}

/** Histograma de distribuição. values: number[] */
export function histogram(el, values, opts = {}) {
  const height = opts.height || 240;
  const { svg, g, w, h } = frame(el, height, { t: 10, r: 12, b: 30, l: 44 });
  const vals = values.filter((v) => Number.isFinite(v) && (!opts.log || v > 0)).map((v) => (opts.log ? Math.log10(v) : v));
  if (!vals.length) return;
  const x = d3.scaleLinear().domain(d3.extent(vals)).nice().range([0, w]);
  const bins = d3.bin().domain(x.domain()).thresholds(x.ticks(opts.bins || 20))(vals);
  const y = d3.scaleLinear().domain([0, d3.max(bins, (b) => b.length)]).nice().range([h, 0]);
  g.append('g').attr('class', 'grid').call(d3.axisLeft(y).ticks(4).tickSize(-w).tickFormat(''));
  g.append('g').attr('class', 'axis').call(d3.axisLeft(y).ticks(4));
  g.append('g').attr('class', 'axis').attr('transform', `translate(0,${h})`).call(d3.axisBottom(x).ticks(6).tickFormat((v) => compact(opts.log ? 10 ** v : v)));
  g.selectAll('rect').data(bins).join('rect').attr('x', (b) => x(b.x0) + 1).attr('width', (b) => Math.max(0, x(b.x1) - x(b.x0) - 2)).attr('y', (b) => y(b.length)).attr('height', (b) => h - y(b.length)).attr('rx', 2).attr('fill', 'var(--s1)')
    .on('mousemove', (ev, b) => showTip(`<div class="t-title">${compact(opts.log ? 10 ** b.x0 : b.x0)} – ${compact(opts.log ? 10 ** b.x1 : b.x1)}</div><div class="t-val">${b.length} territórios</div>`, ev))
    .on('mouseleave', hideTip);
  return svg.node();
}

export function legend(el, items) {
  const d = document.createElement('div');
  d.className = 'chart-legend';
  d.innerHTML = items.map((it) => `<span><i style="background:${it.color}"></i>${esc(it.label)}</span>`).join('');
  el.append(d);
}

document.addEventListener('mousemove', (ev) => moveTip(ev), { passive: true });
