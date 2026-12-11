// Testes de fumaça: integridade dos dados gerados e (se houver Playwright) carga de todas as rotas.
// Uso: npm test        (com o servidor desligado; o teste sobe um servidor próprio na porta 8099)
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const J = (p) => JSON.parse(readFileSync(join(ROOT, p), 'utf8'));
let fails = 0, checks = 0;
const ok = (cond, msg) => { checks++; if (!cond) { fails++; console.error('✗', msg); } };

// ---------- dados ----------
const meta = J('data/meta.json'), inds = J('data/indicators.json'), ents = J('data/entities.json'), vals = J('data/values.json');
const entIds = new Set(ents.map((e) => e.id));
const srcIds = new Set(meta.sources.map((s) => s.id));
const catIds = new Set(meta.categories.map((c) => c.id));
ok(ents.length >= 250, `entidades: ${ents.length}`);
ok(ents.filter((e) => e.status === 'un').length >= 193, 'membros da ONU ≥ 193');
ok(new Set(ents.map((e) => e.id)).size === ents.length, 'ids de entidade únicos');
for (const i of inds) {
  ok(catIds.has(i.category), `categoria desconhecida em ${i.id}`);
  ok(srcIds.has(i.source), `fonte desconhecida em ${i.id}`);
  ok(vals[i.id], `sem valores: ${i.id}`);
  if (i.series) ok(existsSync(join(ROOT, `data/series/${i.id}.json`)), `série ausente: ${i.id}`);
  for (const [iso, r] of Object.entries(vals[i.id] || {})) {
    ok(entIds.has(iso), `${i.id}: entidade desconhecida ${iso}`);
    ok(Number.isFinite(r[0]), `${i.id}/${iso}: valor não numérico`);
    ok(r[1] == null || (r[1] >= 1700 && r[1] <= 2030), `${i.id}/${iso}: ano suspeito ${r[1]}`);
    if (r[2]) ok(srcIds.has(r[2]), `${i.id}/${iso}: fonte ${r[2]}`);
  }
}
// sanidade de valores conhecidos (ordem de grandeza)
const v = (ind, iso) => vals[ind]?.[iso]?.[0];
ok(v('population', 'CHN') > 1.3e9 && v('population', 'CHN') < 1.5e9, 'população da China plausível');
ok(v('area', 'RUS') > 1.6e7 && v('area', 'RUS') < 1.8e7, 'área da Rússia plausível');
ok(v('population', 'BRA') > 1.9e8 && v('population', 'BRA') < 2.3e8, 'população do Brasil plausível');
ok(!v('density', 'XXX'), 'sem entidade inexistente');
// geometria
const topo = J('data/geo/world.json');
const geomIds = topo.objects.countries.geometries.map((g) => g.id);
ok(new Set(geomIds).size === geomIds.length, 'ids de geometria únicos');
ok(geomIds.filter((id) => entIds.has(id)).length >= 240, 'geometrias ligadas a entidades');
ok(readdirSync(join(ROOT, 'data/geo/admin1')).length > 200, 'arquivos de subdivisões');
// listas
for (const l of ['rivers', 'lakes', 'watersheds', 'organizations', 'borders', 'urban-areas', 'independence', 'volcanism', 'oceans']) ok(J(`data/lists/${l}.json`).length > 0, `lista ${l}`);
// rotas → módulos
const mainJs = readFileSync(join(ROOT, 'js/main.js'), 'utf8');
for (const m of mainJs.matchAll(/\['[^']*', '([a-z]+)'/g)) ok(existsSync(join(ROOT, `js/views/${m[1]}.js`)), `view ausente: ${m[1]}`);
console.log(`dados: ${checks - fails}/${checks} verificações OK`);

// ---------- navegador ----------
let pw = null;
try { pw = createRequire(import.meta.url)('playwright'); } catch { try { pw = createRequire(join(process.env.NODE_PATH || '', 'x'))('playwright'); } catch { /* sem playwright */ } }
if (!pw) { console.log('Playwright não encontrado — testes de navegador ignorados.'); finish(); }
else {
  const srv = spawn(process.execPath, [join(ROOT, 'scripts/serve.mjs')], { env: { ...process.env, PORT: '8099' }, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));
  const routes = ['', 'explorar', 'mapas', 'globo', 'mapas?modo=tematico&ind=gdp_pc', 'comparar?ids=BRA,ARG,CHL', 'rankings?ind=life_exp', 'graficos?tipo=dispersao', 'tabela', 'ferramentas', 'categoria/ambiente', 'subdivisoes', 'subdivisoes/USA', 'cidades', 'fisica', 'fisica?tab=oceanos', 'geopolitica', 'geopolitica?tab=disputas', 'organizacoes?org=EU', 'historia', 'jogo', 'jogo?modo=campanha&fase=%C3%81frica', 'jogo?modo=relogio', 'jogo?modo=diario', 'jogo?modo=maiormenor', 'jogo?modo=capitais', 'jogo?modo=mapamudo&cont=Oceania', 'quiz', 'dados', 'fontes', 'favoritos', 'pais/BRA', 'pais/BRA?tab=historico', 'pais/UNK', 'pais/GRL', 'aleatorio'];
  const b = await pw.chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 860 } });
  const errs = [];
  p.on('pageerror', (e) => errs.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error') errs.push(m.text()); });
  for (const r of routes) {
    await p.goto(`http://localhost:8099/#/${r}`);
    await p.waitForTimeout(1500);
    const txt = await p.locator('#view').innerText();
    checks++;
    if (errs.length || txt.length < 50 || /Não foi possível|Erro ao carregar/.test(txt)) { fails++; console.error('✗ rota', r, errs.splice(0).join(' | ')); } else console.log('✓ rota', r || '(painel)');
  }
  // busca global
  await p.fill('#globalSearch', 'paris');
  await p.waitForTimeout(800);
  ok((await p.locator('#searchResults').innerText()).toLowerCase().includes('paris'), 'busca global encontra Paris');
  await b.close();
  srv.kill();
  finish();
}
function finish() { console.log(fails ? `FALHOU: ${fails} de ${checks}` : `OK: ${checks} verificações`); process.exit(fails ? 1 : 0); }
