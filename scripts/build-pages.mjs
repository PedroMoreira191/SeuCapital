import { cp, mkdir, rm } from 'node:fs/promises';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = resolve(root, 'dist');
const publicFiles = [
  'index.html',
  'styles.css',
  'src/app.mjs',
  'src/news.mjs',
  'data/news.json',
  'assets',
];

await rm(output, { recursive: true, force: true });
await mkdir(output, { recursive: true });
for (const file of publicFiles) {
  await cp(resolve(root, file), resolve(output, file), { recursive: true });
}

console.log(`Site público preparado em dist/ (${publicFiles.length} entradas).`);
