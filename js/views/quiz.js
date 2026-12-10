// Desafios (modo jogo): bandeiras, capitais, "maior ou menor" com dados reais e localização no mapa.
import { store, prefs } from '../core/store.js';
import { esc, fmt } from '../core/format.js';
import { flag, entLink } from '../core/ui.js';
import { WorldMap } from '../components/worldmap.js';
import { setParams } from '../main.js';

const MODES = {
  bandeira: { name: '🏳️ Bandeiras', desc: 'Qual país tem esta bandeira?' },
  capital: { name: '🏙️ Capitais', desc: 'Qual é a capital deste país?' },
  maior: { name: '📊 Maior ou menor', desc: 'Qual dos dois tem o maior valor? Dados reais, com ano e fonte.' },
  mapa: { name: '🗺️ Onde fica?', desc: 'Clique no país indicado no mapa.' },
  continente: { name: '🌍 Continente', desc: 'Em que continente fica este território?' },
};
const HL_INDS = ['population', 'area', 'gdp', 'gdp_pc', 'life_exp', 'density', 'hdi', 'co2_pc', 'elev_max', 'coastline', 'median_age', 'internet', 'urban_pct', 'fertility', 'ren_elec', 'elec_pc'];
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => a.map((x) => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map((p) => p[1]);

export async function render(el, { params }) {
  el.dataset.title = 'Desafios';
  const mode = MODES[params.modo] ? params.modo : 'bandeira';
  const level = params.nivel || 'todos';
  const pool0 = store.entities.filter((e) => ['un', 'observer'].includes(e.status) || (level === 'todos' && e.status === 'partial'));
  const pool = level === 'todos' || level === 'facil' ? pool0 : pool0.filter((e) => e.continent === level);
  const easy = (arr) => (level === 'facil' ? arr.filter((e) => (store.num('population', e.id) || 0) > 2e7) : arr);
  const hsKey = `quiz:hs:${mode}`;
  let score = 0, streak = 0, total = 0, best = prefs.get(hsKey, 0), locked = false;
  el.innerHTML = `<div class="page-head"><div><h1>Desafios</h1><p>Teste seus conhecimentos com os dados reais da plataforma. Seu recorde fica salvo neste navegador.</p></div></div>
    <div class="tabs">${Object.entries(MODES).map(([k, m]) => `<a href="#/quiz?modo=${k}&nivel=${level}" class="${k === mode ? 'active' : ''}">${m.name}</a>`).join('')}</div>
    <div class="controls"><label class="field"><span>Conjunto</span><select id="lvl"><option value="todos">Todos os países</option><option value="facil">Fácil (países > 20 mi hab.)</option>${store.continents().map((c) => `<option value="${c}">${c}</option>`).join('')}</select></label></div>
    <div class="card quiz-card"><div class="quiz-score"><span>Pontos: <b id="sc">0</b>/<b id="tt">0</b></span><span>Sequência: <b id="st">0</b></span><span>Recorde: <b id="hs">${best}</b></span></div><p class="muted">${MODES[mode].desc}</p><div id="q"></div><div id="fb" class="mt"></div><button class="btn primary mt" id="nx" hidden>Próxima →</button></div>`;
  const $ = (s) => el.querySelector(s);
  $('#lvl').value = level;
  $('#lvl').onchange = () => { location.hash = `#/quiz?modo=${mode}&nivel=${$('#lvl').value}`; };
  const upd = () => { $('#sc').textContent = score; $('#tt').textContent = total; $('#st').textContent = streak; $('#hs').textContent = best; };
  const answer = (ok, msg) => {
    locked = true; total++;
    if (ok) { score++; streak++; if (streak > best) { best = streak; prefs.set(hsKey, best); } } else streak = 0;
    $('#fb').innerHTML = `<div class="${ok ? 'good' : 'bad'}" style="font-size:1.1rem">${ok ? '✅ Correto!' : '❌ Não foi dessa vez.'}</div><div class="mt">${msg}</div>`;
    $('#nx').hidden = false; upd();
  };
  const opts = (correct, others, lbl, onPick) => {
    const all = shuffle([correct, ...others]);
    const box = document.createElement('div'); box.className = 'quiz-opts';
    all.forEach((o) => { const b = document.createElement('button'); b.innerHTML = lbl(o); b.onclick = () => { if (locked) return; box.querySelectorAll('button').forEach((x, i) => x.classList.add(all[i] === correct ? 'right' : x === b ? 'wrong' : 'z')); onPick(o === correct); }; box.append(b); });
    return box;
  };
  const distractors = (e, n, f = () => true) => shuffle(pool0.filter((x) => x.id !== e.id && f(x))).slice(0, n);

  function next() {
    locked = false; $('#fb').innerHTML = ''; $('#nx').hidden = true;
    const q = $('#q'); q.innerHTML = '';
    const P = easy(pool);
    if (mode === 'bandeira') {
      const e = pick(P.filter((x) => x.flag));
      q.innerHTML = `<img class="quiz-flag" src="vendor/flags/${e.flag}.svg" alt="Bandeira para adivinhar">`;
      q.append(opts(e, distractors(e, 3, (x) => x.flag && x.continent === e.continent).concat(distractors(e, 3)).filter((v, i, a) => a.indexOf(v) === i).slice(0, 3), (o) => esc(o.name), (ok) => answer(ok, `É a bandeira de ${entLink(e.id)}.`)));
    } else if (mode === 'capital') {
      const e = pick(P.filter((x) => x.capital?.length));
      const d = distractors(e, 3, (x) => x.capital?.length && x.continent === e.continent);
      q.innerHTML = `<div class="quiz-q">${flag(e)} <b>${esc(e.name)}</b></div>`;
      q.append(opts(e, d.length === 3 ? d : distractors(e, 3, (x) => x.capital?.length), (o) => esc(o.capital[0]), (ok) => answer(ok, `A capital de ${entLink(e.id)} é <b>${esc(e.capital.join(' / '))}</b>.`)));
    } else if (mode === 'continente') {
      const e = pick(P);
      q.innerHTML = `<div class="quiz-q">${flag(e)} <b>${esc(e.name)}</b></div>`;
      const conts = store.continents();
      q.append(opts(e.continent, shuffle(conts.filter((c) => c !== e.continent)).slice(0, 3), esc, (ok) => answer(ok, `${entLink(e.id)} fica em <b>${esc(e.continent)}</b> (${esc(e.subregion || '')}).`)));
    } else if (mode === 'maior') {
      const inds = HL_INDS.filter((i) => store.ind[i]);
      let ind, a, b, va, vb, tries = 0;
      do { ind = pick(inds); a = pick(P); b = pick(P); va = store.value(ind, a.id); vb = store.value(ind, b.id); tries++; } while ((a === b || !va || !vb || va.v === vb.v) && tries < 200);
      const I = store.ind[ind];
      q.innerHTML = `<div class="quiz-q">Quem tem maior <b>${esc(I.name)}</b>?</div>`;
      const win = va.v > vb.v ? a : b;
      q.append(opts(win, [win === a ? b : a], (o) => `${flag(o)} ${esc(o.name)}`, (ok) => answer(ok, `${entLink(a.id)}: <b>${fmt(va.v, I)}</b> (${va.year})<br>${entLink(b.id)}: <b>${fmt(vb.v, I)}</b> (${vb.year})<br><span class="tiny">Fonte: ${esc(store.srcById[va.src]?.org || va.src)} · <a href="#/rankings?ind=${ind}">ver ranking</a></span>`)));
    } else if (mode === 'mapa') {
      const e = pick(P.filter((x) => store.featById[x.id] && (store.num('area', x.id) || 0) > (level === 'facil' ? 2e5 : 2e3)));
      q.innerHTML = `<div class="quiz-q">Onde fica <b>${flag(e)} ${esc(e.name)}</b>?</div><div id="qm" style="text-align:left"></div>`;
      let map;
      map = new WorldMap(q.querySelector('#qm'), { height: 440, graticule: false, tooltip: () => null, onClick: (id) => {
        if (locked) return;
        const ok = id === e.id;
        map.setFill((x) => (x === e.id ? 'var(--good)' : x === id ? 'var(--critical)' : 'var(--map-land)'));
        if (!ok) map.zoomTo(e.id);
        answer(ok, ok ? `Isso! Este é ${entLink(e.id)}.` : `Você clicou em ${entLink(id)}. ${entLink(e.id)} está destacado em verde.`);
      } });
    }
  }
  $('#nx').onclick = next;
  setParams({ modo: mode, nivel: level });
  next();
}
