// Identificadores canônicos dos territórios.
// O ATLAS DATA usa o código alfa-3 (ISO 3166-1) sempre que existe; para entidades sem código ISO
// (ex.: Somalilândia, Chipre do Norte, áreas indeterminadas) usa o código ADM0_A3 do Natural Earth.
// Kosovo usa "UNK" (código do pacote world-countries); o Banco Mundial usa "XKX".

export const ALIASES = {
  KOS: 'UNK', XKX: 'UNK', XKV: 'UNK', // Kosovo
  SDS: 'SSD', PSX: 'PSE', SAH: 'ESH',
};

export function neCanonical(p) {
  const a3 = p.ADM0_A3 || p.adm0_a3;
  if (ALIASES[a3]) return ALIASES[a3];
  // ISO_A3 quando existe; caso contrário o próprio ADM0_A3 (França e Noruega têm ISO_A3 = -99 no NE,
  // mas ADM0_A3 = FRA/NOR; áreas como Baikonur ou Clipperton mantêm seu código próprio).
  const iso = p.ISO_A3;
  if (iso && iso !== '-99') return ALIASES[iso] || iso;
  return a3;
}

export function canon(code) {
  if (!code) return code;
  return ALIASES[code] || code;
}
