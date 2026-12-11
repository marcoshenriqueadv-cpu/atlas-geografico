// Jogo ATLAS: campanha por continentes, contra o relógio, desafio diário, maior ou menor,
// onde fica a capital (pontuação por distância) e mapa mudo. Progresso salvo no navegador.
import { store, prefs } from '../core/store.js';
import { esc, num, fmt } from '../core/format.js';
import { flag, toast } from '../core/ui.js';
import { WorldMap } from '../components/worldmap.js';
import { QuestionGen, loadGameData, seeded, SOVEREIGN, TYPE_LABEL } from '../game/questions.js';

// ---------------- progresso ----------------
const DEF = { xp: 0, played: 0, correct: 0, answered: 0, bestStreak: 0, stars: {}, best: {}, daily: {}, ach: {} };
const load = () => ({ ...DEF, ...prefs.get('game', {}) });
const save = (g) => prefs.set('game', g);
const levelOf = (xp) => Math.floor(Math.sqrt(xp / 150)) + 1;
const xpFor = (lvl) => (lvl - 1) ** 2 * 150;
const TITLES = ['Turista', 'Mochileiro', 'Viajante', 'Explorador', 'Navegador', 'Cartógrafo', 'Geógrafo', 'Embaixador', 'Mestre do Atlas'];
const titleOf = (lvl) => TITLES[Math.min(TITLES.length - 1, Math.floor((lvl - 1) / 3))];

const ACH = [
  ['primeira', '🎉', 'Primeiros passos', 'Termine qualquer partida'],
  ['seq10', '🔥', 'Em chamas', '10 acertos seguidos'],
  ['estrela3', '⭐', 'Perfeição', '3 estrelas em uma fase'],
  ['volta', '🌍', 'Volta ao mundo', 'Pelo menos 1 estrela em todas as fases'],
  ['mestre', '👑', 'Mestre do Atlas', '3 estrelas em todas as fases'],
  ['relampago', '⚡', 'Relâmpago', '20 acertos no contra o relógio'],
  ['analista', '📊', 'Analista', 'Sequência de 15 no maior ou menor'],
  ['aguia', '🦅', 'Olho de águia', 'Marque uma capital a menos de 50 km'],
  ['cartografo', '🗺️', 'Cartógrafo', 'Mapa mudo com ≥ 90% de acerto de primeira'],
  ['diario', '📅', 'Rotina', 'Complete um desafio diário'],
  ['diario-perfeito', '💯', 'Dia perfeito', 'Acerte tudo no desafio diário'],
  ['xp5000', '🧭', 'Experiente', 'Alcance 5.000 XP'],
];
function unlock(g, id) {
  if (g.ach[id]) return;
  g.ach[id] = new Date().toISOString().slice(0, 10);
  const a = ACH.find((x) => x[0] === id);
  toast(`${a[1]} Conquista desbloqueada: ${a[2]}`);
}
function gain(xp, { correct = 0, answered = 0, streak = 0 } = {}) {
  const g = load();
  const before = levelOf(g.xp);
  g.xp += Math.round(xp); g.correct += correct; g.answered += answered; g.played++;
  g.bestStreak = Math.max(g.bestStreak, streak);
  unlock(g, 'primeira');
  if (g.bestStreak >= 10) unlock(g, 'seq10');
  if (g.xp >= 5000) unlock(g, 'xp5000');
  const after = levelOf(g.xp);
  if (after > before) setTimeout(() => toast(`⬆️ Nível ${after} — ${titleOf(after)}!`), 600);
  save(g);
  return g;
}

// ---------------- fases da campanha ----------------
const sov = () => store.entities.filter((e) => SOVEREIGN.includes(e.status));
function levels() {
  const L = store.continents().filter((c) => sov().some((e) => e.continent === c)).map((c) => ({ id: c, name: c, pool: () => sov().filter((e) => e.continent === c) }));
  L.push({ id: 'Mundo', name: 'Mundo inteiro (final)', pool: sov });
  return L;
}
const ICON = { 'África': '🦁', 'América do Norte': '🗽', 'América do Sul': '🌎', 'Ásia': '🏯', 'Europa': '🏰', 'Oceania': '🏝️', Mundo: '🌐' };
const MIX = ['flag', 'capital', 'silhouette', 'neighbor', 'bigger', 'locate', 'flag', 'capital', 'silhouette', 'bigger'];

const MODES = {
  campanha: { icon: '🧭', name: 'Volta ao Mundo', desc: 'Campanha por continentes: 10 perguntas por fase, 3 vidas, ganhe estrelas para desbloquear a próxima.' },
  relogio: { icon: '⏱️', name: 'Contra o relógio', desc: '60 segundos. Acertos rápidos valem mais; cada erro custa 3 segundos.' },
  diario: { icon: '📅', name: 'Desafio diário', desc: 'As mesmas 8 perguntas para todo mundo hoje. Uma tentativa por dia; compartilhe o resultado.' },
  maiormenor: { icon: '📊', name: 'Maior ou menor', desc: 'O próximo país tem valor maior ou menor? Sequência infinita com dados reais.' },
  capitais: { icon: '📍', name: 'Onde fica a capital?', desc: 'Marque a capital no mapa. Quanto mais perto, mais pontos (até 1.000 por rodada).' },
  mapamudo: { icon: '🗺️', name: 'Mapa mudo', desc: 'Encontre todos os países de um continente no mapa sem nomes.' },
};

export async function render(el, { params }) {
  el.dataset.title = 'Jogo ATLAS';
  await loadGameData();
  const mode = MODES[params.modo] ? params.modo : null;
  if (!mode) return hub(el);
  const back = `<a class="btn" href="#/jogo">← Menu do jogo</a>`;
  el.innerHTML = `<div class="page-head"><div><h1>${MODES[mode].icon} ${MODES[mode].name}</h1><p>${MODES[mode].desc}</p></div><div class="row">${back}</div></div><div id="stage"></div>`;
  const stage = el.querySelector('#stage');
  ({ campanha, relogio, diario, maiormenor, capitais, mapamudo }[mode])(stage, params);
}

// ---------------- menu principal ----------------
function hub(el) {
  const g = load();
  const lvl = levelOf(g.xp), lo = xpFor(lvl), hi = xpFor(lvl + 1);
  const L = levels();
  const unlocked = (i) => i === 0 || (g.stars[L[i - 1].id] || 0) >= 1;
  const today = new Date().toISOString().slice(0, 10);
  el.innerHTML = `<div class="page-head"><div><h1>🎮 Jogo ATLAS</h1><p>Aprenda geografia jogando — todas as respostas vêm dos dados reais da plataforma (com fonte e ano).</p></div></div>
    <div class="card g-player"><div class="g-avatar">${lvl}</div><div style="flex:1"><div><b>Nível ${lvl}</b> · ${titleOf(lvl)}</div><div class="g-xpbar"><i style="width:${Math.min(100, ((g.xp - lo) / (hi - lo)) * 100)}%"></i></div><div class="tiny">${num(g.xp, 0)} XP · faltam ${num(hi - g.xp, 0)} para o nível ${lvl + 1}</div></div>
      <div class="g-stats"><div><b>${g.played}</b><span>partidas</span></div><div><b>${g.answered ? num((g.correct / g.answered) * 100, 0) : 0}%</b><span>acertos</span></div><div><b>${g.bestStreak}</b><span>melhor sequência</span></div><div><b>${Object.keys(g.ach).length}/${ACH.length}</b><span>conquistas</span></div></div></div>
    <h2 class="mt">Modos de jogo</h2>
    <div class="grid g3">${Object.entries(MODES).map(([k, m]) => `<a class="card g-mode" href="#/jogo?modo=${k}"><div class="g-mode-ico">${m.icon}</div><div><b>${m.name}</b><p class="muted">${m.desc}</p>${k === 'diario' ? (g.daily[today] ? `<span class="badge un">Feito hoje: ${g.daily[today].score}/${g.daily[today].n}</span>` : '<span class="badge dependency">Disponível hoje</span>') : ''}${k === 'relogio' && g.best.relogio ? `<span class="tiny">Recorde: ${g.best.relogio}</span>` : ''}${k === 'capitais' && g.best.capitais ? `<span class="tiny">Recorde: ${num(g.best.capitais, 0)} pts</span>` : ''}</div></a>`).join('')}</div>
    <h2 class="mt">Volta ao Mundo — fases</h2>
    <div class="grid g4">${L.map((lv, i) => { const s = g.stars[lv.id] || 0; const ok = unlocked(i); return `<${ok ? 'a' : 'div'} class="card g-level ${ok ? '' : 'locked'}" ${ok ? `href="#/jogo?modo=campanha&fase=${encodeURIComponent(lv.id)}"` : ''}><div class="g-mode-ico">${ok ? ICON[lv.id] || '🌐' : '🔒'}</div><b>${esc(lv.name)}</b><div class="g-stars">${[1, 2, 3].map((n) => `<span class="${n <= s ? 'on' : ''}">★</span>`).join('')}</div><div class="tiny">${ok ? `${lv.pool().length} países` : 'Ganhe 1 estrela na fase anterior'}</div></${ok ? 'a' : 'div'}>`; }).join('')}</div>
    <h2 class="mt">Conquistas</h2>
    <div class="grid g4">${ACH.map(([id, ic, n, d]) => `<div class="card g-ach ${g.ach[id] ? 'got' : ''}"><div class="g-mode-ico">${g.ach[id] ? ic : '🔒'}</div><div><b>${n}</b><div class="tiny">${d}${g.ach[id] ? ` · ${g.ach[id].split('-').reverse().join('/')}` : ''}</div></div></div>`).join('')}</div>
    <div class="row mt"><button class="btn" id="reset">Zerar progresso</button><span class="tiny">O progresso fica salvo apenas neste navegador.</span></div>`;
  el.querySelector('#reset').onclick = () => { if (confirm('Apagar todo o progresso do jogo neste navegador?')) { save({}); hub(el); } };
}

// ---------------- motor de pergunta ----------------
/** Mostra uma pergunta. onDone(correct, secondsUsed, timedOut) */
function ask(box, q, { time = 0, onDone, zoomPool = null }) {
  box.innerHTML = `<div class="g-q"><div class="g-tag">${TYPE_LABEL[q.type] || ''}</div><div class="g-prompt">${q.prompt}</div>${q.visual ? `<div class="g-visual">${q.visual}</div>` : ''}${time ? '<div class="g-timer"><i></i></div>' : ''}<div class="g-body"></div><div class="g-fb"></div></div>`;
  const body = box.querySelector('.g-body'), fb = box.querySelector('.g-fb'), bar = box.querySelector('.g-timer i');
  const t0 = performance.now();
  let done = false, iv = null, reveal = () => {};
  const finish = (ok, timedOut = false) => {
    if (done) return;
    done = true; clearInterval(iv);
    reveal(ok);
    fb.innerHTML = `<div class="${ok ? 'good' : 'bad'} g-verdict">${ok ? '✅ Correto!' : timedOut ? '⏱️ Tempo esgotado!' : '❌ Errou!'}</div><div class="g-explain">${q.explain}</div>`;
    onDone(ok, (performance.now() - t0) / 1000, timedOut);
  };
  if (q.kind === 'choice') {
    const wrap = document.createElement('div'); wrap.className = 'quiz-opts';
    const btns = q.options.map((o) => { const b = document.createElement('button'); b.innerHTML = o.label; b.onclick = () => { if (done) return; b.classList.add(o.correct ? 'right' : 'wrong'); finish(o.correct); }; wrap.append(b); return b; });
    reveal = () => btns.forEach((b, i) => { if (q.options[i].correct) b.classList.add('right'); b.disabled = true; });
    body.append(wrap);
  } else if (q.kind === 'map') {
    const mdiv = document.createElement('div'); body.append(mdiv);
    let clicked = null;
    const map = new WorldMap(mdiv, { height: 400, graticule: false, tooltip: () => null, onClick: (id) => { if (done) return; clicked = id; finish(id === q.target); } });
    if (zoomPool) map.fitFeatures(areaOf(zoomPool));
    reveal = (ok) => {
      map.setFill((x) => (x === q.target ? 'var(--good)' : x === clicked ? 'var(--critical)' : 'var(--map-land)'));
      map.setTooltip((x) => `<div class="t-title">${esc(store.name(x))}</div>`);
      if (!ok) map.zoomTo(q.target);
    };
  }
  if (time) iv = setInterval(() => {
    if (!box.isConnected) { clearInterval(iv); return; }
    const f = 1 - (performance.now() - t0) / 1000 / time;
    bar.style.width = Math.max(0, f * 100) + '%';
    bar.classList.toggle('low', f < 0.3);
    if (f <= 0) finish(false, true);
  }, 100);
  return { stop: () => { done = true; clearInterval(iv); } };
}

const points = (ok, used, time, streak) => (ok ? 100 + Math.round(50 * Math.max(0, 1 - used / time)) + 10 * Math.min(streak, 10) : 0);

// ---------------- campanha ----------------
function campanha(stage, params) {
  const L = levels();
  const g0 = load();
  const idx = Math.max(0, L.findIndex((l) => l.id === params.fase));
  const lv = L[idx];
  if (idx > 0 && !(g0.stars[L[idx - 1].id] >= 1)) { stage.innerHTML = `<div class="card">🔒 Esta fase ainda está bloqueada. <a href="#/jogo">Voltar</a></div>`; return; }
  const pool = lv.pool();
  const gen = new QuestionGen(pool);
  const types = gen.shuffle(MIX);
  const N = types.length, TIME = 20;
  const st = { i: 0, correct: 0, lives: 3, score: 0, streak: 0, best: 0, log: [] };
  stage.innerHTML = `<div class="card g-hud"><span>${ICON[lv.id] || '🌐'} <b>${esc(lv.name)}</b></span><span id="hq"></span><span id="hl"></span><span id="hs"></span></div><div class="card quiz-card mt" id="box"></div><div class="row mt" style="justify-content:center"><button class="btn primary" id="nx" hidden>Próxima →</button></div>`;
  const $ = (s) => stage.querySelector(s);
  const hud = () => { $('#hq').textContent = `Pergunta ${Math.min(st.i + 1, N)}/${N}`; $('#hl').textContent = '❤️'.repeat(st.lives) + '🖤'.repeat(3 - st.lives); $('#hs').innerHTML = `<b>${num(st.score, 0)}</b> pts · 🔥 ${st.streak}`; };
  const next = () => {
    $('#nx').hidden = true;
    if (st.i >= N || st.lives <= 0) return end();
    hud();
    const q = gen.make(types[st.i]);
    ask($('#box'), q, { time: q.kind === 'map' ? 30 : TIME, zoomPool: lv.id === 'Mundo' ? null : pool, onDone: (ok, used) => {
      st.i++;
      if (ok) { st.correct++; st.streak++; st.best = Math.max(st.best, st.streak); st.score += points(true, used, q.kind === 'map' ? 30 : TIME, st.streak); } else { st.lives--; st.streak = 0; }
      st.log.push(ok);
      hud();
      $('#nx').hidden = false;
      $('#nx').textContent = st.i >= N || st.lives <= 0 ? 'Ver resultado →' : 'Próxima →';
      $('#nx').focus();
    } });
  };
  $('#nx').onclick = next;
  function end() {
    const stars = st.lives <= 0 ? 0 : st.correct >= 10 ? 3 : st.correct >= 8 ? 2 : st.correct >= 6 ? 1 : 0;
    const g = gain(st.score + stars * 100, { correct: st.correct, answered: st.log.length, streak: st.best });
    const prev = g.stars[lv.id] || 0;
    if (stars > prev) g.stars[lv.id] = stars;
    if (stars === 3) unlock(g, 'estrela3');
    if (L.every((l) => (g.stars[l.id] || 0) >= 1)) unlock(g, 'volta');
    if (L.every((l) => (g.stars[l.id] || 0) >= 3)) unlock(g, 'mestre');
    save(g);
    const nextLv = L[idx + 1];
    stage.innerHTML = `<div class="card quiz-card"><div class="g-big">${stars ? '🏆' : st.lives <= 0 ? '💔' : '😅'}</div><h2>${st.lives <= 0 ? 'Fim das vidas!' : stars ? 'Fase concluída!' : 'Quase lá!'}</h2>
      <div class="g-stars big">${[1, 2, 3].map((n) => `<span class="${n <= stars ? 'on' : ''}">★</span>`).join('')}</div>
      <p>${st.correct} de ${st.log.length} acertos · <b>${num(st.score, 0)}</b> pontos · +${num(st.score + stars * 100, 0)} XP</p><div class="g-grid">${st.log.map((ok) => (ok ? '🟩' : '🟥')).join('')}</div>
      <p class="tiny">1 estrela: 6 acertos · 2 estrelas: 8 · 3 estrelas: 10 (sem perder todas as vidas)</p>
      <div class="row" style="justify-content:center"><a class="btn" href="#/jogo">Menu</a><button class="btn" id="again">↻ Jogar de novo</button>${nextLv && (g.stars[lv.id] || 0) >= 1 ? `<a class="btn primary" href="#/jogo?modo=campanha&fase=${encodeURIComponent(nextLv.id)}">Próxima fase: ${esc(nextLv.name)} →</a>` : ''}</div></div>`;
    stage.querySelector('#again').onclick = () => campanha(stage, params);
  }
  next();
}

// ---------------- contra o relógio ----------------
function relogio(stage) {
  const gen = new QuestionGen(sov());
  const TYPES = ['flag', 'capital', 'continent', 'silhouette', 'flag', 'capital'];
  let end = 0, score = 0, streak = 0, best = 0, answered = 0, timer = null, cur = null;
  stage.innerHTML = `<div class="card quiz-card"><div class="g-big">⏱️</div><p>Bandeiras, capitais, silhuetas e continentes. Quantos você acerta em 60 segundos?</p><button class="btn primary" id="go">Começar</button></div>`;
  stage.querySelector('#go').onclick = start;
  function start() {
    score = 0; streak = 0; best = 0; answered = 0; end = performance.now() + 60000;
    stage.innerHTML = `<div class="card g-hud"><span>⏱️ <b id="tl">60</b> s</span><span>Acertos: <b id="sc">0</b></span><span>🔥 <b id="sk">0</b></span></div><div class="g-timer big"><i id="tb"></i></div><div class="card quiz-card mt" id="box"></div>`;
    timer = setInterval(tick, 100);
    next();
  }
  function tick() {
    if (!stage.isConnected) return clearInterval(timer);
    const left = (end - performance.now()) / 1000;
    stage.querySelector('#tl').textContent = Math.max(0, Math.ceil(left));
    stage.querySelector('#tb').style.width = Math.max(0, (left / 60) * 100) + '%';
    if (left <= 0) finish();
  }
  function next() {
    const q = gen.make(gen.pick(TYPES));
    cur = ask(stage.querySelector('#box'), q, { onDone: (ok) => {
      answered++;
      if (ok) { score++; streak++; best = Math.max(best, streak); } else { streak = 0; end -= 3000; }
      stage.querySelector('#sc').textContent = score; stage.querySelector('#sk').textContent = streak;
      setTimeout(() => { if (performance.now() < end && stage.isConnected) next(); }, ok ? 450 : 1300);
    } });
  }
  function finish() {
    clearInterval(timer); cur?.stop();
    const g = gain(score * 60, { correct: score, answered, streak: best });
    const rec = score > (g.best.relogio || 0);
    if (rec) g.best.relogio = score;
    if (score >= 20) unlock(g, 'relampago');
    save(g);
    stage.innerHTML = `<div class="card quiz-card"><div class="g-big">${rec ? '🥇' : '⏱️'}</div><h2>${score} acertos em 60 s</h2><p>${rec ? 'Novo recorde!' : `Recorde: ${g.best.relogio}`} · melhor sequência ${best} · +${score * 60} XP</p><div class="row" style="justify-content:center"><a class="btn" href="#/jogo">Menu</a><button class="btn primary" id="again">↻ De novo</button></div></div>`;
    stage.querySelector('#again').onclick = start;
  }
}

// ---------------- desafio diário ----------------
function diario(stage) {
  const today = new Date().toISOString().slice(0, 10);
  const g0 = load();
  const done = g0.daily[today];
  const share = (d) => `ATLAS DATA — Desafio diário ${today.split('-').reverse().join('/')}\n${d.grid} ${d.score}/${d.n}`;
  const showDone = (d) => {
    stage.innerHTML = `<div class="card quiz-card"><div class="g-big">📅</div><h2>Desafio de hoje: ${d.score}/${d.n}</h2><div class="g-grid">${d.grid}</div><p class="muted">Volte amanhã para um novo desafio (as perguntas mudam a cada dia).</p><div class="row" style="justify-content:center"><a class="btn" href="#/jogo">Menu</a><button class="btn primary" id="cp">📋 Copiar resultado</button></div>
      <h3 class="mt">Histórico</h3><div class="tiny">${Object.entries(load().daily).sort().reverse().slice(0, 14).map(([k, v]) => `${k.split('-').reverse().join('/')}: ${v.grid} ${v.score}/${v.n}`).join('<br>')}</div></div>`;
    stage.querySelector('#cp').onclick = () => navigator.clipboard?.writeText(share(d)).then(() => toast('Resultado copiado!'), () => toast(share(d)));
  };
  if (done) return showDone(done);
  const rand = seeded('atlas-' + today);
  const gen = new QuestionGen(sov().slice().sort((a, b) => a.id.localeCompare(b.id)), rand);
  const types = gen.shuffle(['flag', 'capital', 'silhouette', 'neighbor', 'bigger', 'locate', 'continent', 'bigger']);
  const qs = types.map((t) => gen.make(t));
  const log = [];
  let i = 0, score = 0, pts = 0, streak = 0;
  stage.innerHTML = `<div class="card g-hud"><span>📅 ${today.split('-').reverse().join('/')}</span><span id="hq"></span><span id="hs"></span></div><div class="card quiz-card mt" id="box"></div><div class="row mt" style="justify-content:center"><button class="btn primary" id="nx" hidden>Próxima →</button></div>`;
  const $ = (s) => stage.querySelector(s);
  const next = () => {
    $('#nx').hidden = true;
    if (i >= qs.length) {
      const d = { score, n: qs.length, grid: log.map((ok) => (ok ? '🟩' : '🟥')).join('') };
      const g = gain(pts + 150, { correct: score, answered: qs.length, streak });
      g.daily[today] = d;
      unlock(g, 'diario');
      if (score === qs.length) unlock(g, 'diario-perfeito');
      save(g);
      return showDone(d);
    }
    $('#hq').textContent = `Pergunta ${i + 1}/${qs.length}`; $('#hs').textContent = `${score} acertos`;
    const q = qs[i];
    ask($('#box'), q, { time: q.kind === 'map' ? 30 : 20, onDone: (ok, used) => {
      i++; log.push(ok);
      if (ok) { score++; streak++; pts += points(true, used, 20, streak); } else streak = 0;
      $('#hs').textContent = `${score} acertos`;
      $('#nx').hidden = false; $('#nx').textContent = i >= qs.length ? 'Ver resultado →' : 'Próxima →';
    } });
  };
  $('#nx').onclick = next;
  next();
}

// ---------------- maior ou menor ----------------
const HL = ['population', 'area', 'gdp', 'gdp_pc', 'hdi', 'life_exp', 'density', 'co2_pc', 'elev_max', 'median_age', 'internet', 'fertility'];
function maiormenor(stage, params) {
  const inds = HL.filter((i) => store.ind[i]);
  let ind = inds.includes(params.ind) ? params.ind : 'population';
  stage.innerHTML = `<div class="controls"><label class="field"><span>Indicador</span><select id="ind">${inds.map((i) => `<option value="${i}">${esc(store.ind[i].name)}</option>`).join('')}</select></label><span class="tiny" id="rec"></span></div><div id="play"></div>`;
  const sel = stage.querySelector('#ind'); sel.value = ind;
  sel.onchange = () => { ind = sel.value; history.replaceState(null, '', `#/jogo?modo=maiormenor&ind=${ind}`); start(); };
  function start() {
    const g = load();
    const I = store.ind[ind];
    stage.querySelector('#rec').textContent = `Recorde neste indicador: ${g.best['hl:' + ind] || 0}`;
    const pool = sov().filter((e) => store.num(ind, e.id) != null);
    const pick = (not) => { let e; do e = pool[Math.floor(Math.random() * pool.length)]; while (e === not || store.num(ind, e.id) === store.num(ind, not?.id)); return e; };
    let a = pick(), b = pick(a), streak = 0;
    const card = (e, show) => { const v = store.value(ind, e.id); return `<div class="g-hl-card">${flag(e, 'g-flag sm')}<h3>${esc(e.name)}</h3>${show ? `<div class="g-hl-val">${fmt(v.v, I)}</div><div class="tiny">${v.year ?? ''} · ${esc(store.srcById[v.src]?.org.split(' (')[0] || '')}</div>` : `<div class="g-hl-val">?</div><div class="row" style="justify-content:center"><button class="btn primary" data-g="up">⬆ Maior</button><button class="btn primary" data-g="down">⬇ Menor</button></div>`}</div>`; };
    const draw = (revealB = false) => {
      stage.querySelector('#play').innerHTML = `<div class="card g-hud"><span><b>${esc(I.name)}</b> (${esc(I.unit || '')})</span><span>Sequência: <b>${streak}</b></span></div><div class="g-hl mt">${card(a, true)}<div class="g-vs">VS</div>${card(b, revealB)}</div><div class="g-fb" id="fb"></div>`;
      stage.querySelectorAll('[data-g]').forEach((btn) => (btn.onclick = () => guess(btn.dataset.g)));
    };
    const guess = (dir) => {
      const va = store.num(ind, a.id), vb = store.num(ind, b.id);
      const ok = dir === 'up' ? vb >= va : vb <= va;
      draw(true);
      const fb = stage.querySelector('#fb');
      if (ok) {
        streak++;
        fb.innerHTML = `<div class="good g-verdict">✅ Isso! ${esc(b.name)} tem valor ${vb > va ? 'maior' : 'menor'}.</div>`;
        setTimeout(() => { if (!stage.isConnected) return; a = b; b = pick(a); draw(); }, 1300);
      } else {
        const g = gain(streak * 40, { correct: streak, answered: streak + 1, streak });
        const rec = streak > (g.best['hl:' + ind] || 0);
        if (rec) g.best['hl:' + ind] = streak;
        if (streak >= 15) unlock(g, 'analista');
        save(g);
        fb.innerHTML = `<div class="card quiz-card mt"><div class="bad g-verdict">❌ Fim de jogo!</div><p>Sequência: <b>${streak}</b>${rec ? ' — novo recorde!' : ''} · +${streak * 40} XP</p><div class="row" style="justify-content:center"><a class="btn" href="#/jogo">Menu</a><button class="btn primary" id="again">↻ De novo</button><a class="btn" href="#/rankings?ind=${ind}">Ver ranking completo</a></div></div>`;
        fb.querySelector('#again').onclick = start;
      }
    };
    draw();
  }
  start();
}

// ---------------- onde fica a capital ----------------
function haversine(a, b) {
  const R = 6371, r = Math.PI / 180;
  const dLat = (b[1] - a[1]) * r, dLon = (b[0] - a[0]) * r;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(a[1] * r) * Math.cos(b[1] * r) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
async function capitais(stage) {
  const pts = await store.points('cities');
  const F = Object.fromEntries(pts.fields.map((f, i) => [f, i]));
  const caps = {};
  for (const r of pts.data) if (r[F.capital] && store.ent[r[F.country]] && SOVEREIGN.includes(store.ent[r[F.country]].status) && !caps[r[F.country]]) caps[r[F.country]] = { name: r[F.name], lat: r[F.lat], lon: r[F.lon] };
  const ids = Object.keys(caps);
  const ROUNDS = 5;
  let round = 0, total = 0, bestKm = Infinity;
  const results = [];
  stage.innerHTML = `<div class="card g-hud"><span id="hr"></span><span id="ht"></span></div><div class="card mt"><div class="g-prompt" id="pr"></div><div class="tiny">Use a roda do mouse ou os botões +/− para aproximar; arraste para mover; clique para marcar.</div><div id="pm" class="map-box" style="height:460px"></div><div class="g-fb" id="fb"></div><div class="row" style="justify-content:center"><button class="btn primary" id="nx" hidden>Próxima →</button></div></div>`;
  const $ = (s) => stage.querySelector(s);
  const box = $('#pm');
  const W = box.clientWidth || 900, H = 460;
  const proj = d3.geoNaturalEarth1().fitExtent([[6, 6], [W - 6, H - 6]], { type: 'Sphere' });
  const path = d3.geoPath(proj);
  const svg = d3.select(box).append('svg').attr('viewBox', `0 0 ${W} ${H}`);
  const g = svg.append('g');
  g.append('path').datum({ type: 'Sphere' }).attr('class', 'sphere').attr('d', path);
  g.append('g').selectAll('path').data(store.features).join('path').attr('class', 'country').attr('d', path).attr('fill', 'var(--map-land)').style('pointer-events', 'none');
  const marks = g.append('g');
  let k = 1;
  const zoom = d3.zoom().scaleExtent([1, 40]).on('zoom', (ev) => { k = ev.transform.k; g.attr('transform', ev.transform); marks.selectAll('circle').attr('r', 6 / k).attr('stroke-width', 2 / k); marks.selectAll('line').attr('stroke-width', 2 / k); marks.selectAll('text').style('font-size', `${12 / k}px`); });
  svg.call(zoom);
  const ctrl = document.createElement('div'); ctrl.className = 'map-ctrl'; ctrl.innerHTML = '<button>+</button><button>−</button><button>⟲</button>';
  box.append(ctrl);
  const [bi, bo, br] = ctrl.querySelectorAll('button');
  bi.onclick = () => svg.transition().call(zoom.scaleBy, 1.8); bo.onclick = () => svg.transition().call(zoom.scaleBy, 1 / 1.8); br.onclick = () => svg.transition().call(zoom.transform, d3.zoomIdentity);
  let target = null, locked = true;
  const used = new Set();
  svg.on('click', (ev) => {
    if (locked) return;
    const [x, y] = d3.pointer(ev, g.node());
    const ll = proj.invert([x, y]);
    if (!ll || !Number.isFinite(ll[0])) return;
    locked = true;
    const c = caps[target];
    const km = haversine(ll, [c.lon, c.lat]);
    const sc = Math.round(1000 * Math.exp(-km / 1200));
    total += sc; bestKm = Math.min(bestKm, km);
    results.push({ id: target, km, sc });
    const p1 = [x, y], p2 = proj([c.lon, c.lat]);
    marks.append('line').attr('x1', p1[0]).attr('y1', p1[1]).attr('x2', p2[0]).attr('y2', p2[1]).attr('stroke', 'var(--text-secondary)').attr('stroke-dasharray', '4 3').attr('stroke-width', 2 / k);
    marks.append('circle').attr('cx', p1[0]).attr('cy', p1[1]).attr('r', 6 / k).attr('fill', 'var(--critical)').attr('stroke', '#fff').attr('stroke-width', 2 / k);
    marks.append('circle').attr('cx', p2[0]).attr('cy', p2[1]).attr('r', 6 / k).attr('fill', 'var(--good)').attr('stroke', '#fff').attr('stroke-width', 2 / k);
    marks.append('text').attr('x', p2[0] + 8 / k).attr('y', p2[1]).attr('class', 'lbl').style('font-size', `${12 / k}px`).text(c.name);
    $('#fb').innerHTML = `<div class="${km < 300 ? 'good' : km < 1500 ? '' : 'bad'} g-verdict">${km < 50 ? '🎯 Na mosca!' : km < 300 ? '👏 Muito perto!' : km < 1500 ? '👍 Razoável' : '🙈 Longe…'} ${num(km, 0)} km de distância · +${sc} pts</div><div class="tiny">${esc(c.name)} — coordenadas do Natural Earth (${num(c.lat, 2)}, ${num(c.lon, 2)})</div>`;
    $('#ht').innerHTML = `Total: <b>${num(total, 0)}</b> pts`;
    $('#nx').hidden = false; $('#nx').textContent = round >= ROUNDS ? 'Ver resultado →' : 'Próxima →';
  });
  const next = () => {
    $('#nx').hidden = true; $('#fb').innerHTML = '';
    if (round >= ROUNDS) return end();
    round++;
    marks.selectAll('*').remove();
    svg.call(zoom.transform, d3.zoomIdentity);
    do target = ids[Math.floor(Math.random() * ids.length)]; while (used.has(target));
    used.add(target);
    const e = store.ent[target];
    $('#hr').textContent = `Rodada ${round}/${ROUNDS}`; $('#ht').innerHTML = `Total: <b>${num(total, 0)}</b> pts`;
    $('#pr').innerHTML = `Onde fica <b>${esc(caps[target].name)}</b>, capital de ${flag(e)} ${esc(e.name)}?`;
    locked = false;
  };
  $('#nx').onclick = next;
  function end() {
    const gm = gain(total / 5, { correct: results.filter((r) => r.km < 500).length, answered: ROUNDS });
    const rec = total > (gm.best.capitais || 0);
    if (rec) gm.best.capitais = total;
    if (bestKm < 50) unlock(gm, 'aguia');
    save(gm);
    stage.innerHTML = `<div class="card quiz-card"><div class="g-big">📍</div><h2>${num(total, 0)} de ${num(ROUNDS * 1000, 0)} pontos</h2><p>${rec ? 'Novo recorde!' : `Recorde: ${num(gm.best.capitais, 0)}`} · +${Math.round(total / 5)} XP</p>
      <table class="data" style="margin:0 auto"><thead><tr><th>Capital</th><th class="num">Distância</th><th class="num">Pontos</th></tr></thead><tbody>${results.map((r) => `<tr><td>${flag(store.ent[r.id])} ${esc(caps[r.id].name)}</td><td class="num">${num(r.km, 0)} km</td><td class="num">${r.sc}</td></tr>`).join('')}</tbody></table>
      <div class="row mt" style="justify-content:center"><a class="btn" href="#/jogo">Menu</a><button class="btn primary" id="again">↻ De novo</button></div></div>`;
    stage.querySelector('#again').onclick = () => capitais(stage);
  }
  next();
}

// ---------------- mapa mudo ----------------
function mapamudo(stage, params) {
  const conts = store.continents().filter((c) => sov().some((e) => e.continent === c));
  const cont = conts.includes(params.cont) ? params.cont : null;
  if (!cont) {
    const g = load();
    stage.innerHTML = `<div class="grid g3">${conts.map((c) => `<a class="card g-level" href="#/jogo?modo=mapamudo&cont=${encodeURIComponent(c)}"><div class="g-mode-ico">${ICON[c] || '🌐'}</div><b>${esc(c)}</b><div class="tiny">${targetsOf(c).length} países${g.best['mapa:' + c] != null ? ` · melhor: ${g.best['mapa:' + c]}%` : ''}</div></a>`).join('')}</div>`;
    return;
  }
  const targets = d3.shuffle(targetsOf(cont).slice());
  const res = {};
  let i = 0, tries = 0, t0 = performance.now(), timer = null;
  stage.innerHTML = `<div class="card g-hud"><span>${ICON[cont] || ''} <b>${esc(cont)}</b></span><span id="hp"></span><span>⏱️ <b id="tm">0:00</b></span><button class="btn" id="skip">Pular</button></div>
    <div class="card mt"><div class="g-prompt" id="pr"></div><div id="mm"></div><div class="row tiny mt"><span>🟩 de primeira</span><span>🟨 2ª tentativa</span><span>🟧 3ª tentativa</span><span>🟥 não encontrado</span></div></div>`;
  const $ = (s) => stage.querySelector(s);
  const COL = { 1: 'var(--good)', 2: '#f2a600', 3: '#f47230', 0: 'var(--critical)' };
  const tset = new Set(targets.map((e) => e.id));
  const map = new WorldMap($('#mm'), { height: 520, graticule: false, tooltip: (id) => (res[id] != null ? `<div class="t-title">${esc(store.name(id))}</div>` : null), fill: (id) => (res[id] != null ? COL[res[id]] : tset.has(id) ? 'var(--map-land)' : 'var(--map-nodata)'), onClick: (id) => click(id) });
  map.fitFeatures(areaOf(targets));
  const refill = () => map.setFill((id) => (res[id] != null ? COL[res[id]] : tset.has(id) ? 'var(--map-land)' : 'var(--map-nodata)'));
  const prompt = () => { const e = targets[i]; $('#pr').innerHTML = `Clique em: <b>${flag(e)} ${esc(e.name)}</b> ${tries ? `<span class="bad tiny">(tentativa ${tries + 1}/3)</span>` : ''}`; $('#hp').textContent = `${i}/${targets.length} encontrados`; };
  timer = setInterval(() => { if (!stage.isConnected) return clearInterval(timer); const s = Math.floor((performance.now() - t0) / 1000); $('#tm').textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; }, 500);
  function advance(score) {
    res[targets[i].id] = score;
    i++; tries = 0; refill();
    if (i >= targets.length) return end();
    prompt();
  }
  function click(id) {
    if (i >= targets.length || res[id] != null) return;
    if (!tset.has(id)) { toast(`${store.name(id)} não faz parte deste desafio`); return; }
    if (id === targets[i].id) return advance(tries + 1);
    tries++;
    toast(`Não — esse é ${store.name(id)}`);
    if (tries >= 3) { advance(0); return; }
    prompt();
  }
  $('#skip').onclick = () => { if (i < targets.length) advance(0); };
  function end() {
    clearInterval(timer);
    const secs = Math.round((performance.now() - t0) / 1000);
    const first = Object.values(res).filter((v) => v === 1).length;
    const found = Object.values(res).filter((v) => v > 0).length;
    const pct = Math.round((first / targets.length) * 100);
    const g = gain(first * 30 + (found - first) * 10, { correct: first, answered: targets.length });
    const rec = pct > (g.best['mapa:' + cont] ?? -1);
    if (rec) g.best['mapa:' + cont] = pct;
    if (pct >= 90) unlock(g, 'cartografo');
    save(g);
    $('#pr').innerHTML = `<div class="g-verdict">${pct >= 90 ? '🏆' : '🗺️'} ${first} de ${targets.length} de primeira (${pct}%) · ${found} encontrados · ${Math.floor(secs / 60)} min ${secs % 60} s${rec ? ' · novo recorde!' : ''}</div><div class="row mt"><a class="btn" href="#/jogo?modo=mapamudo">Outro continente</a><button class="btn primary" id="again">↻ De novo</button></div>`;
    $('#again').onclick = () => mapamudo(stage, params);
    map.setTooltip((id) => `<div class="t-title">${esc(store.name(id))}</div>`);
  }
  prompt();
}
function targetsOf(cont) { return sov().filter((e) => e.continent === cont && store.featById[e.id] && e.latlng && (store.num('area', e.id) || 0) >= 250); }

/** Área para enquadrar um conjunto de países: a geometria de cada um, ou só o seu ponto
 *  central quando o país tem partes muito espalhadas (ex.: Rússia, territórios ultramarinos). */
function areaOf(list) {
  const feats = list.map((e) => {
    const f = store.featById[e.id];
    if (f) { const [[x0, y0], [x1, y1]] = d3.geoBounds(f); if (x1 >= x0 && x1 - x0 < 60 && y1 - y0 < 45) return f; }
    return e.latlng ? { type: 'Feature', geometry: { type: 'Point', coordinates: [e.latlng[1], e.latlng[0]] } } : null;
  }).filter(Boolean);
  return { type: 'FeatureCollection', features: feats };
}
