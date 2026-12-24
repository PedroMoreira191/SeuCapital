import { readFile } from 'node:fs/promises';
import { reviewEditorialStyle } from '../src/editorial-style.mjs';

let findings = 0;
function review(location, text) {
  const matches = reviewEditorialStyle(text);
  if (!matches.length) return;
  findings++;
  console.log(`${location}: ${matches.join(', ')}`);
}

for (const file of ['data/news.json', 'data/editorial-examples.json']) {
  const items = JSON.parse(await readFile(new URL('../' + file, import.meta.url), 'utf8'));
  for (const item of items) {
    for (const field of ['title', 'summary', 'daily']) review(`${file} ${item.id} ${field}`, item[field]);
    for (const field of ['alt', 'caption']) review(`${file} ${item.id} image.${field}`, item.image?.[field]);
  }
}

for (const file of ['index.html', 'curadoria.html', 'rascunhos.html']) {
  const html = await readFile(new URL('../' + file, import.meta.url), 'utf8');
  const visibleText = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, '')
    .replace(/<[^>]+>/g, ' ');
  review(file, visibleText);
}

console.log(findings ? `${findings} campo(s) para revisar.` : 'Nenhuma expressão sinalizada nos textos verificados.');
if (findings) process.exitCode = 1;
