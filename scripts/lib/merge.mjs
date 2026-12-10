// Funde entradas duplicadas de rios/lagos que aparecem com nomes locais diferentes
// em cada país do Factbook (ex.: "An Nīl (Nile)" e "Nile"). Critério: mesma medida
// (comprimento/área) E (países em comum OU um nome contém o outro).
const base = (n) => (n.match(/\(([^)]+)\)\s*$/)?.[1] || n).toLowerCase().replace(/\s+(river|lake)$/i, '').trim();
const cs = (r) => (Array.isArray(r.countries) ? r.countries : Object.keys(r.countries));

const clean = (n) => n.replace(/\s*\([^)]*shared with[^)]*\)/i, '').replace(/\s*-\s*[\d,]+\s*$/, '').replace(/\*+$/, '').trim();

export function mergeDuplicates(list, key) {
  const out = [];
  for (const r0 of list) {
    const r = { ...r0, name: clean(r0.name) };
    const twin = out.find((o) => o[key] === r[key] && (cs(o).some((c) => cs(r).includes(c)) || base(o.name) === base(r.name) || base(o.name).includes(base(r.name)) || base(r.name).includes(base(o.name))));
    if (!twin) { out.push({ ...r, countries: Array.isArray(r.countries) ? [...r.countries] : { ...r.countries }, aliases: [] }); continue; }
    // nome canônico: o mais curto, sem parênteses
    const names = [twin.name, r.name, ...twin.aliases];
    const plain = names.filter((n) => !n.includes('(')).sort((a, b) => a.length - b.length);
    const canon = plain[0] || names.sort((a, b) => a.length - b.length)[0];
    twin.aliases = [...new Set(names.filter((n) => n !== canon))];
    twin.name = canon;
    if (Array.isArray(twin.countries)) { for (const c of r.countries) if (!twin.countries.includes(c)) twin.countries.push(c); }
    else for (const [c, role] of Object.entries(r.countries)) if (!twin.countries[c] || twin.countries[c] === 'atravessa') twin.countries[c] = role;
  }
  for (const o of out) if (!o.aliases.length) delete o.aliases;
  return out;
}
