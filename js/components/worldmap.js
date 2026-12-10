// Mapa-múndi interativo (d3-geo): projeções planas com zoom/arraste e globo (ortográfica) com rotação.
// Suporta coropletas, camadas sobrepostas (rios, lagos, cidades, aeroportos…), seleção e realce.
import { store } from '../core/store.js';
import { showTip, hideTip, h } from '../core/ui.js';
import { compact, esc, fmtText, num } from '../core/format.js';

export const PROJECTIONS = {
  naturalEarth: { name: 'Natural Earth', make: () => d3.geoNaturalEarth1() },
  equalEarth: { name: 'Equal Earth (áreas iguais)', make: () => d3.geoEqualEarth() },
  mercator: { name: 'Mercator', make: () => d3.geoMercator() },
  equirect: { name: 'Equirretangular', make: () => d3.geoEquirectangular() },
  orthographic: { name: 'Globo (ortográfica)', make: () => d3.geoOrthographic().clipAngle(90), globe: true },
};

const SEQ_LIGHT = ['#cce3fd', '#9dc8f7', '#6aabf1', '#338ced', '#2370cd', '#1757ac', '#0e3d7e'];
const DIV_NEG = ['#7f1d1d', '#c0392b', '#ec6b5e', '#f4a99f'];
const DIV_POS = ['#9dc8f7', '#519ced', '#2370cd', '#0e3d7e'];
const isDark = () => document.documentElement.dataset.theme !== 'light';

/**
 * Cria escala de cores para um conjunto de valores.
 * mode: 'quantile' | 'linear' | 'log' | 'auto'
 */
export function colorScale(values, { mode = 'auto', ind = null, steps = 7, diverging = null } = {}) {
  const vals = values.filter(Number.isFinite);
  if (!vals.length) return { color: () => null, legend: '' };
  const min = d3.min(vals), max = d3.max(vals);
  const div = diverging ?? (min < 0 && max > 0);
  const fmtv = (v) => (ind ? fmtText(v, ind, { compact: true }) : compact(v));
  if (div) {
    const m = Math.max(Math.abs(min), Math.abs(max));
    const sc = d3.scaleThreshold().domain([-m * 0.5, -m * 0.2, -m * 0.05, m * 0.05, m * 0.2, m * 0.5]).range([DIV_NEG[0], DIV_NEG[1], DIV_NEG[3], isDark() ? '#4a4f59' : '#e3e5e9', DIV_POS[0], DIV_POS[2], DIV_POS[3]]);
    const q = sc.domain();
    return {
      color: sc, kind: 'div',
      legend: `<div class="ramp">${sc.range().map((c) => `<i style="background:${c}"></i>`).join('')}</div><div class="ticks"><span>${fmtv(-m)}</span><span>0</span><span>${fmtv(m)}</span></div><div class="tiny">Escala divergente: vermelho = negativo, azul = positivo</div>`,
      breaks: q,
    };
  }
  if (mode === 'auto') mode = ind?.logScale && min > 0 ? 'log' : 'quantile';
  const ramp = SEQ_LIGHT;
  if (mode === 'quantile') {
    const sc = d3.scaleQuantile().domain(vals).range(ramp);
    const br = sc.quantiles();
    return {
      color: sc, kind: 'quantile',
      legend: `<div class="ramp">${ramp.map((c) => `<i style="background:${c}"></i>`).join('')}</div><div class="ticks"><span>${fmtv(min)}</span>${br.filter((_, i) => i % 2 === 1).map((b) => `<span>${fmtv(b)}</span>`).join('')}<span>${fmtv(max)}</span></div><div class="tiny">Quantis (cada cor ≈ mesmo nº de territórios)</div>`,
    };
  }
  const sc = (mode === 'log' && min > 0 ? d3.scaleSequentialLog() : d3.scaleSequential()).domain([min, max]).interpolator(d3.interpolateRgbBasis(ramp));
  const ticks = mode === 'log' && min > 0 ? [min, Math.sqrt(min * max), max] : [min, (min + max) / 2, max];
  return {
    color: sc, kind: mode,
    legend: `<div class="ramp">${d3.range(12).map((i) => `<i style="background:${d3.interpolateRgbBasis(ramp)(i / 11)}"></i>`).join('')}</div><div class="ticks">${ticks.map((t) => `<span>${fmtv(t)}</span>`).join('')}</div><div class="tiny">Escala ${mode === 'log' ? 'logarítmica' : 'linear'} contínua</div>`,
  };
}

export function categoricalLegend(items) {
  return `<div class="items">${items.map((it) => `<span><i class="sw" style="background:${it.color}"></i>${esc(it.label)}${it.n != null ? ` <span class="tiny">(${it.n})</span>` : ''}</span>`).join('')}</div>`;
}

export class WorldMap {
  constructor(el, opts = {}) {
    this.el = el;
    this.opts = { projection: 'naturalEarth', height: 520, graticule: true, ...opts };
    this.fill = opts.fill || (() => 'var(--map-land)');
    this.tooltip = opts.tooltip || ((id) => `<div class="t-title">${esc(store.name(id))}</div>`);
    this.overlays = [];
    this.selected = new Set(opts.selected || []);
    this.rotate = [-10, -10, 0];
    this.features = opts.features || store.features;
    this.build();
  }

  build() {
    this.el.innerHTML = '';
    this.el.classList.add('map-box');
    this.el.style.height = typeof this.opts.height === 'number' ? this.opts.height + 'px' : this.opts.height;
    this.width = this.el.clientWidth || 900;
    this.height = this.el.clientHeight || this.opts.height;
    this.svg = d3.select(this.el).append('svg').attr('viewBox', `0 0 ${this.width} ${this.height}`).attr('preserveAspectRatio', 'xMidYMid meet');
    this.root = this.svg.append('g');
    this.gSphere = this.root.append('g');
    this.gLand = this.root.append('g');
    this.gOver = this.root.append('g');
    this.legendEl = h('<div class="legend" hidden></div>');
    this.noteEl = h('<div class="map-note"></div>');
    const ctrl = h(`<div class="map-ctrl"><button title="Aproximar">+</button><button title="Afastar">−</button><button title="Visão inicial">⟲</button></div>`);
    this.el.append(ctrl, this.legendEl, this.noteEl);
    const [bIn, bOut, bReset] = ctrl.querySelectorAll('button');
    bIn.onclick = () => this.zoomBy(1.6);
    bOut.onclick = () => this.zoomBy(1 / 1.6);
    bReset.onclick = () => this.reset();
    this.setProjection(this.opts.projection);
  }

  setProjection(name) {
    this.projName = name;
    const P = PROJECTIONS[name] || PROJECTIONS.naturalEarth;
    this.globe = !!P.globe;
    this.projection = P.make();
    if (this.globe) {
      this.projection.rotate(this.rotate).fitExtent([[10, 10], [this.width - 10, this.height - 10]], { type: 'Sphere' });
    } else {
      this.projection.fitExtent([[8, 8], [this.width - 8, this.height - 8]], name === 'mercator' ? { type: 'Feature', geometry: { type: 'Polygon', coordinates: [[[-179, -60], [179, -60], [179, 80], [-179, 80], [-179, -60]]] } } : { type: 'Sphere' });
    }
    this.baseScale = this.projection.scale();
    this.path = d3.geoPath(this.projection);
    this.k = 1;
    this.draw();
    this.setupInteraction();
  }

  draw() {
    const path = this.path;
    this.gSphere.selectAll('*').remove();
    this.gSphere.append('path').datum({ type: 'Sphere' }).attr('class', 'sphere').attr('d', path);
    if (this.opts.graticule) this.gSphere.append('path').datum(d3.geoGraticule10()).attr('class', 'graticule').attr('d', path);
    const sel = this.gLand.selectAll('path.country').data(this.features, (d) => d.id);
    sel.join('path').attr('class', (d) => 'country' + (this.selected.has(d.id) ? ' sel' : '')).attr('d', path)
      .attr('fill', (d) => this.fill(d.id, d) || 'var(--map-nodata)')
      .on('mousemove', (ev, d) => { const t = this.tooltip(d.id, d); if (t) showTip(t, ev); })
      .on('mouseleave', hideTip)
      .on('click', (ev, d) => { if (this._dragged) return; this.opts.onClick?.(d.id, d, ev); });
    this.gLand.selectAll('path.country.sel').raise();
    this.redrawOverlays();
  }

  setupInteraction() {
    this.svg.on('.zoom', null).on('.drag', null);
    if (this.globe) {
      const self = this;
      let v0, r0, q0;
      this.svg.call(d3.drag().on('start', function (ev) {
        self._dragged = false;
        v0 = versor.cartesian(self.projection.invert(d3.pointer(ev, this)) || [0, 0]);
        r0 = self.projection.rotate();
        q0 = versor(r0);
      }).on('drag', function (ev) {
        self._dragged = true;
        const p = self.projection.rotate(r0).invert(d3.pointer(ev, this));
        if (!p) return;
        const v1 = versor.cartesian(p);
        const q1 = versor.multiply(q0, versor.delta(v0, v1));
        self.rotate = versor.rotation(q1);
        self.projection.rotate(self.rotate);
        self.fastRedraw();
      }).on('end', () => { setTimeout(() => (self._dragged = false), 0); self.draw(); }));
      this.svg.on('wheel', (ev) => { ev.preventDefault(); this.zoomBy(ev.deltaY < 0 ? 1.15 : 1 / 1.15); }, { passive: false });
      this.root.attr('transform', null);
    } else {
      this.zoom = d3.zoom().scaleExtent([1, 60]).translateExtent([[-this.width * 0.2, -this.height * 0.2], [this.width * 1.2, this.height * 1.2]])
        .on('start', () => (this._dragged = false))
        .on('zoom', (ev) => {
          if (ev.sourceEvent?.type === 'mousemove') this._dragged = true;
          this.k = ev.transform.k;
          this.root.attr('transform', ev.transform);
          this.rescalePoints();
        })
        .on('end', () => setTimeout(() => (this._dragged = false), 0));
      this.svg.call(this.zoom).on('dblclick.zoom', null);
    }
  }

  fastRedraw() {
    const path = this.path;
    this.gSphere.selectAll('path').attr('d', path);
    this.gLand.selectAll('path.country').attr('d', path);
    this.redrawOverlays();
  }

  zoomBy(f) {
    if (this.globe) {
      const s = Math.max(this.baseScale * 0.6, Math.min(this.baseScale * 30, this.projection.scale() * f));
      this.projection.scale(s);
      this.k = s / this.baseScale;
      this.draw();
    } else this.svg.transition().duration(300).call(this.zoom.scaleBy, f);
  }

  reset() {
    if (this.globe) { this.rotate = [-10, -10, 0]; this.setProjection('orthographic'); }
    else this.svg.transition().duration(400).call(this.zoom.transform, d3.zoomIdentity);
  }

  zoomTo(id) {
    const f = this.features.find((x) => x.id === id) || store.featById[id];
    if (!f) return;
    if (this.globe) {
      const c = d3.geoCentroid(f);
      this.rotate = [-c[0], -c[1], 0];
      this.projection.rotate(this.rotate);
      this.draw();
      return;
    }
    const [[x0, y0], [x1, y1]] = this.path.bounds(f);
    const k = Math.min(40, 0.85 / Math.max((x1 - x0) / this.width, (y1 - y0) / this.height));
    const t = d3.zoomIdentity.translate(this.width / 2, this.height / 2).scale(k).translate(-(x0 + x1) / 2, -(y0 + y1) / 2);
    this.svg.transition().duration(600).call(this.zoom.transform, t);
  }

  fitFeatures(fc) {
    // ajusta a projeção (sem zoom) para um conjunto de feições — usado nos mapas de subdivisões.
    // Gira a projeção para o centro das feições (evita cortes no antimeridiano, ex.: Rússia, Fiji).
    const c = d3.geoCentroid(fc);
    if (!this.globe && this.projection.rotate) this.projection.rotate([-c[0], 0]);
    else if (this.globe) { this.rotate = [-c[0], -c[1], 0]; this.projection.rotate(this.rotate); }
    this.projection.fitExtent([[12, 12], [this.width - 12, this.height - 12]], fc);
    this.baseScale = this.projection.scale();
    this.draw();
    this.setupInteraction();
  }

  setFill(fn, legendHtml, title) {
    this.fill = fn;
    this.gLand.selectAll('path.country').attr('fill', (d) => fn(d.id, d) || 'var(--map-nodata)');
    this.setLegend(legendHtml, title);
  }
  setLegend(html, title) {
    if (!html) { this.legendEl.hidden = true; return; }
    this.legendEl.hidden = false;
    this.legendEl.innerHTML = (title ? `<div class="ttl">${esc(title)}</div>` : '') + html + `<div class="tiny" style="margin-top:3px"><i class="sw" style="background:var(--map-nodata)"></i>Sem dado / indisponível</div>`;
  }
  setNote(t) { this.noteEl.textContent = t || ''; this.noteEl.hidden = !t; }
  setTooltip(fn) { this.tooltip = fn; }
  setSelected(ids) {
    this.selected = new Set(ids);
    this.gLand.selectAll('path.country').classed('sel', (d) => this.selected.has(d.id));
    this.gLand.selectAll('path.country.sel').raise();
  }

  /** Camada sobreposta: draw(g, path, map) é chamada a cada redesenho */
  addOverlay(id, draw) {
    this.removeOverlay(id);
    const g = this.gOver.append('g').attr('data-ov', id);
    const ov = { id, g, draw };
    this.overlays.push(ov);
    draw(g, this.path, this);
    this.rescalePoints();
  }
  removeOverlay(id) {
    this.overlays = this.overlays.filter((o) => { if (o.id === id) { o.g.remove(); return false; } return true; });
  }
  clearOverlays() { this.overlays.forEach((o) => o.g.remove()); this.overlays = []; }
  redrawOverlays() {
    for (const o of this.overlays) { o.g.selectAll('*').remove(); o.draw(o.g, this.path, this); }
    this.rescalePoints();
  }
  rescalePoints() {
    const k = this.globe ? 1 : this.k;
    this.gOver.selectAll('circle[data-r]').attr('r', function () { return +this.dataset.r / Math.sqrt(k); }).attr('stroke-width', 0.8 / k);
    this.gOver.selectAll('text.map-label').style('font-size', `${11 / k}px`);
  }
  /** projeta lon/lat respeitando o hemisfério visível no globo */
  project(lon, lat) {
    if (this.globe) {
      const r = this.projection.rotate();
      if (d3.geoDistance([lon, lat], [-r[0], -r[1]]) > Math.PI / 2) return null;
    }
    return this.projection([lon, lat]);
  }
  svgNode() { return this.svg.node(); }
}

// ---------- utilitários de camadas comuns ----------
export function pointsOverlay(rows, { lon, lat, r = () => 3, fill = 'var(--s2)', tooltip, onClick, stroke = 'var(--surface-1)' }) {
  return (g, path, map) => {
    for (const row of rows) {
      const p = map.project(lon(row), lat(row));
      if (!p) continue;
      const c = g.append('circle').attr('cx', p[0]).attr('cy', p[1]).attr('data-r', r(row)).attr('r', r(row)).attr('fill', typeof fill === 'function' ? fill(row) : fill).attr('fill-opacity', 0.85).attr('stroke', stroke);
      if (tooltip) c.on('mousemove', (ev) => showTip(tooltip(row), ev)).on('mouseleave', hideTip);
      if (onClick) c.style('cursor', 'pointer').on('click', () => onClick(row));
    }
  };
}

export function topoOverlay(topo, obj, { cls = '', stroke = 'none', fill = 'none', width = 1, opacity = 1, tooltip, dash = null }) {
  const fc = topojson.feature(topo, topo.objects[obj]);
  return (g, path) => {
    g.selectAll('path').data(fc.features).join('path').attr('d', path).attr('class', cls)
      .attr('fill', typeof fill === 'function' ? (d) => fill(d) : fill).attr('fill-opacity', opacity)
      .attr('stroke', typeof stroke === 'function' ? (d) => stroke(d) : stroke).attr('stroke-width', width).attr('stroke-dasharray', dash).style('vector-effect', 'non-scaling-stroke')
      .style('pointer-events', tooltip ? 'all' : 'none')
      .on('mousemove', tooltip ? (ev, d) => { const t = tooltip(d); if (t) showTip(t, ev); } : null)
      .on('mouseleave', tooltip ? hideTip : null);
  };
}

export function valueTooltip(indId) {
  const ind = store.ind[indId];
  return (id) => {
    const e = store.ent[id];
    const v = store.value(indId, id);
    return `<div class="t-title">${e?.flag ? `<img class="flag" src="vendor/flags/${e.flag}.svg">` : ''}${esc(store.name(id))}</div>
      <div class="t-val">${v ? fmtText(v.v, ind) : 'Indisponível'}</div><div class="t-sub">${esc(ind?.name || '')}${v?.year ? ' · ' + v.year : ''}</div>`;
  };
}

// ---------- versor (rotação suave do globo — Mike Bostock, ISC) ----------
const versor = (() => {
  const { acos, asin, atan2, cos, max, min, PI, sin, sqrt } = Math;
  const radians = PI / 180, degrees = 180 / PI;
  function versor(e) {
    const l = (e[0] / 2) * radians, sl = sin(l), cl = cos(l), p = (e[1] / 2) * radians, sp = sin(p), cp = cos(p), g = (e[2] / 2) * radians, sg = sin(g), cg = cos(g);
    return [cl * cp * cg + sl * sp * sg, sl * cp * cg - cl * sp * sg, cl * sp * cg + sl * cp * sg, cl * cp * sg - sl * sp * cg];
  }
  versor.cartesian = (e) => { const l = e[0] * radians, p = e[1] * radians, cp = cos(p); return [cp * cos(l), cp * sin(l), sin(p)]; };
  versor.rotation = (q) => [atan2(2 * (q[0] * q[1] + q[2] * q[3]), 1 - 2 * (q[1] * q[1] + q[2] * q[2])) * degrees, asin(max(-1, min(1, 2 * (q[0] * q[2] - q[3] * q[1])))) * degrees, atan2(2 * (q[0] * q[3] + q[1] * q[2]), 1 - 2 * (q[2] * q[2] + q[3] * q[3])) * degrees];
  versor.delta = (v0, v1, alpha = 1) => {
    const w = [v0[1] * v1[2] - v0[2] * v1[1], v0[2] * v1[0] - v0[0] * v1[2], v0[0] * v1[1] - v0[1] * v1[0]], l = sqrt(w[0] * w[0] + w[1] * w[1] + w[2] * w[2]);
    if (!l) return [1, 0, 0, 0];
    const t = (alpha * acos(max(-1, min(1, v0[0] * v1[0] + v0[1] * v1[1] + v0[2] * v1[2])))) / 2, s = sin(t);
    return [cos(t), (w[2] / l) * s, (-w[1] / l) * s, (w[0] / l) * s];
  };
  versor.multiply = (q0, q1) => [q0[0] * q1[0] - q0[1] * q1[1] - q0[2] * q1[2] - q0[3] * q1[3], q0[0] * q1[1] + q0[1] * q1[0] + q0[2] * q1[3] - q0[3] * q1[2], q0[0] * q1[2] - q0[1] * q1[3] + q0[2] * q1[0] + q0[3] * q1[1], q0[0] * q1[3] + q0[1] * q1[2] - q0[2] * q1[1] + q0[3] * q1[0]];
  return versor;
})();
export { num };
