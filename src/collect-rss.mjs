import { writeFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { collectRss, DEFAULT_SOURCES } from './rss.mjs';

const __dirname = dirname(fileURLToPath(import.meta.url));
const DEFAULT_OUTPUT = resolve(__dirname, '../data/rss.json');

export async function main({
  outputPath = DEFAULT_OUTPUT,
  sources = DEFAULT_SOURCES,
  collectOptions = {},
} = {}) {
  const { items, errors } = await collectRss(sources, collectOptions);

  for (const err of errors) {
    console.warn(`[aviso] ${err.source}: ${err.message}`);
  }

  if (items.length === 0) {
    throw new Error('Nenhuma notícia extraída; mantendo a coleta anterior intacta.');
  }

  await writeFile(outputPath, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
  console.log(`${items.length} itens salvos em ${outputPath}`);
  return items;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main().catch(error => {
    console.error(`[erro] ${error.message}`);
    process.exitCode = 1;
  });
}
