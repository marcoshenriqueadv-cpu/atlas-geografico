// Copia as bibliotecas de execução (d3, topojson-client) e as bandeiras SVG para vendor/.
// O site final é 100% estático e não depende de CDN.
import { cpSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
mkdirSync('vendor/flags', { recursive: true });
copyFileSync('node_modules/d3/dist/d3.min.js', 'vendor/d3.min.js');
copyFileSync('node_modules/topojson-client/dist/topojson-client.min.js', 'vendor/topojson-client.min.js');
for (const f of readdirSync('node_modules/flag-icons/flags/4x3')) copyFileSync(`node_modules/flag-icons/flags/4x3/${f}`, `vendor/flags/${f}`);
copyFileSync('node_modules/flag-icons/LICENSE', 'vendor/flags/LICENSE');
copyFileSync('node_modules/d3/LICENSE', 'vendor/d3.LICENSE');
console.log('vendor ok');
