// Território aleatório
import { store } from '../core/store.js';

export async function render(el) {
  const pool = store.entities.filter((e) => e.hasGeo !== false);
  const e = pool[Math.floor(Math.random() * pool.length)];
  location.replace(`#/pais/${e.id}`);
}
