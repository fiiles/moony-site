// Turns the stills of record.mjs --shots (app repository, docs/specs/2026-12-06-hero-loop/) into the landing pictures:
// crops the sidebar off with the crop in each language's meta.json, scales to 1440 px wide and names them per language.
//   node scripts/import-shots.mjs <stills-dir>     then: npm run shots:optimize
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const registry = JSON.parse(readFileSync(new URL('../src/locales.json', import.meta.url), 'utf8'));
const target = fileURLToPath(new URL('../public/screenshots/', import.meta.url));
const source = process.argv[2];
if (!source || !existsSync(source)) {
  console.error('usage: node scripts/import-shots.mjs <stills-dir>');
  process.exit(1);
}
/** Landing picture name → the record.mjs stage it comes from. */
const STAGES = { cashflow: 'cashflow', stocks: 'stocks-positions', projection: 'projection' };
for (const { code } of registry) {
  const dir = join(source, code);
  if (!existsSync(join(dir, 'meta.json'))) { console.log(`${code}: no stills, skipped (the English pictures stand in)`); continue; }
  const { crop } = JSON.parse(readFileSync(join(dir, 'meta.json'), 'utf8'));
  const files = readdirSync(dir);
  for (const [name, stage] of Object.entries(STAGES)) {
    const still = files.find((f) => new RegExp(`^stage-\\d+-${stage}\\.png$`).test(f));
    if (!still) throw new Error(`${code}: no ${stage} still in ${dir}`);
    const out = join(target, `${name}${code === 'en' ? '' : `-${code}`}.png`);
    execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(dir, still), '-vf', `crop=${crop.w}:${crop.h}:${crop.x}:${crop.y},scale=1440:-2:flags=lanczos`, out]);
    console.log('wrote', out);
  }
}
