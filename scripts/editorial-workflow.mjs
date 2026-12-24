import { readData, prepareBriefs, prepareLocalDrafts, importDrafts } from '../src/draft-store.mjs';

try {
  const action = process.argv[2];
  if (action === 'briefs') {
    const briefs = await prepareBriefs();
    console.log(briefs.length + ' referência(s), ' + briefs.filter(item => item.status === 'ready').length + ' com trecho disponível.');
  } else if (action === 'generate') {
    if (!process.env.SEU_CAPITAL_MODEL) throw new Error('Configure SEU_CAPITAL_MODEL para usar o Ollama local.');
    const result = await prepareLocalDrafts();
    console.log(JSON.stringify(result, null, 2));
  } else if (action === 'import') {
    const added = await importDrafts(await readData('editorial-output.json'));
    console.log(added + ' rascunho(s) importado(s).');
  } else throw new Error('Ação inválida.');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
}
