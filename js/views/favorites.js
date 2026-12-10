// Favoritos salvos neste navegador
import { store, prefs } from '../core/store.js';
import { esc, fmt } from '../core/format.js';
import { flag, statusBadge } from '../core/ui.js';

export async function render(el) {
  el.dataset.title = 'Favoritos';
  const draw = () => {
    const favs = prefs.get('favs', []).filter((id) => store.ent[id]);
    el.innerHTML = `<div class="page-head"><div><h1>★ Favoritos</h1><p>Territórios marcados como favoritos (salvos apenas neste navegador).</p></div>${favs.length ? `<div class="row"><a class="btn" href="#/comparar?ids=${favs.slice(0, 8).join(',')}">⚖️ Comparar favoritos</a><a class="btn" href="#/tabela?ids=${favs.join(",")}">▦ Abrir em tabela</a><button class="btn" id="clr">Limpar</button></div>` : ''}</div>
      ${favs.length ? `<div class="grid g3">${favs.map((id) => { const e = store.ent[id]; return `<div class="card"><div class="row" style="justify-content:space-between"><a href="#/pais/${id}" style="font-size:1.1rem">${flag(e)} <b>${esc(e.name)}</b></a><button class="btn" data-rm="${id}" title="Remover">✕</button></div><div class="mt">${statusBadge(e)}</div><div class="kv mt"><div>População</div><div>${store.num('population', id) != null ? fmt(store.num('population', id), store.ind.population, { compact: true }) : '<span class="na">indisponível</span>'}</div><div>Área</div><div>${store.num('area', id) != null ? fmt(store.num('area', id), store.ind.area) : '<span class="na">indisponível</span>'}</div><div>PIB</div><div>${store.num('gdp', id) != null ? fmt(store.num('gdp', id), store.ind.gdp, { compact: true }) : '<span class="na">indisponível</span>'}</div></div></div>`; }).join('')}</div>` : `<div class="card"><p>Você ainda não tem favoritos. Abra a ficha de um país e clique em “☆ Favoritar”.</p><a class="btn primary" href="#/explorar">Explorar países</a></div>`}`;
    el.querySelectorAll('[data-rm]').forEach((b) => (b.onclick = () => { prefs.set('favs', prefs.get('favs', []).filter((x) => x !== b.dataset.rm)); draw(); }));
    const c = el.querySelector('#clr'); if (c) c.onclick = () => { prefs.set('favs', []); draw(); };
  };
  draw();
}
