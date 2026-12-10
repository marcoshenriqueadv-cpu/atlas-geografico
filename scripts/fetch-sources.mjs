// Baixa todas as fontes brutas para .cache/raw (não versionado).
// Uso: npm run fetch   (requer acesso a raw.githubusercontent.com e github.com)
import { mkdirSync, existsSync, writeFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { dirname, join } from 'node:path';
import { SOURCES } from './sources.config.mjs';

const RAW = process.env.RAW_DIR || '.cache/raw';
const force = process.argv.includes('--force');

async function download(url, dest) {
  if (existsSync(dest) && !force) return 'cache';
  mkdirSync(dirname(dest), { recursive: true });
  for (let attempt = 1; attempt <= 4; attempt++) {
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      writeFileSync(dest, Buffer.from(await res.arrayBuffer()));
      return 'ok';
    } catch (e) {
      if (attempt === 4) return `ERRO ${e.message}`;
      await new Promise(r => setTimeout(r, 1000 * 2 ** attempt));
    }
  }
}

for (const src of SOURCES) {
  if (!src.fetch) continue;
  if (src.fetch.git) {
    const dir = join(RAW, src.fetch.dir);
    if (!existsSync(dir)) execFileSync('git', ['clone', '--depth', '1', src.fetch.git, dir], { stdio: 'inherit' });
    else if (force) execFileSync('git', ['-C', dir, 'pull', '--ff-only'], { stdio: 'inherit' });
    console.log(`[${src.id}] git ok`);
  }
  for (const [url, rel] of src.fetch.files || []) {
    const st = await download(url, join(RAW, rel));
    console.log(`[${src.id}] ${rel}: ${st}`);
  }
}
writeFileSync(join(RAW, 'FETCHED_AT'), new Date().toISOString().slice(0, 10));
