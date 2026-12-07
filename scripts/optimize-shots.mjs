// Run after replacing a landing picture (public/screenshots/<name>.png for English, <name>-<code>.png for another language).
// Writes each picture's 720 px wide copy (<name>[-<code>]-720.png) and a WebP twin of both. Requires cwebp, and sips or ImageMagick.
// PNG files stay as fallbacks. A language without its own picture shows the English one (src/lib/shots.ts).
import { existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../public/screenshots/', import.meta.url));
const registry = JSON.parse(readFileSync(new URL('../src/locales.json', import.meta.url), 'utf8'));
const NAMES = ['cashflow', 'stocks', 'projection', 'phone-overview'];

function copy720(stem) {
  try {
    execFileSync('sips', ['--resampleWidth', '720', `${stem}.png`, '--out', `${stem}-720.png`], { stdio: 'ignore' });
  } catch {
    execFileSync('magick', [`${stem}.png`, '-resize', '720x', `${stem}-720.png`]);
  }
}

let count = 0;
for (const name of NAMES) {
  for (const { code } of registry) {
    const stem = dir + name + (code === 'en' ? '' : `-${code}`);
    if (!existsSync(`${stem}.png`)) continue;
    copy720(stem);
    for (const size of ['', '-720']) execFileSync('cwebp', ['-quiet', '-q', '88', '-m', '6', `${stem}${size}.png`, '-o', `${stem}${size}.webp`]);
    count++;
  }
}
console.log(`screenshots: ${count} pictures, each with a 720 px copy and WebP twins`);
