import { editorialResources } from '../src/draft-store.mjs';
import { validateDraftOutput, buildDraftPrompt } from '../src/editorial-drafts.mjs';

const { examples, manual } = await editorialResources();
const example = examples.find(item => item.kind === 'economia');
const brief = {
  title: example.title, source: 'Exemplo fictício', url: 'https://example.test/exemplo',
  publishedAt: '2026-12-22T12:00:00Z', excerpt: example.facts, topics: ['economia'], relevance: 3, status: 'ready',
};
const draft = validateDraftOutput(brief, { summary: example.summary, topics: ['economia'], region: 'brasil', daily: '' });
console.log('Demonstração com resposta fictícia pré-escrita. Nenhum modelo foi chamado.');
console.log(JSON.stringify(draft, null, 2));
console.log('Prompt preparado com ' + buildDraftPrompt(brief, examples, manual).length + ' caracteres.');
