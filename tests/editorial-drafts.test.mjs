import test from 'node:test';
import assert from 'node:assert/strict';
import { parseBriefFeed, collectBriefs, buildDraftPrompt, validateDraftOutput, generateDrafts } from '../src/editorial-drafts.mjs';

const item = {
  title: 'Banco central mantém taxa', source: 'Agência Brasil',
  url: 'https://example.test/noticia', publishedAt: '2026-12-22T12:00:00Z',
  topics: ['economia'], relevance: 4,
};
const excerpt = 'O banco central manteve a taxa em 12% ao ano. O comunicado citou as expectativas de inflação e informou que a próxima reunião ocorrerá em fevereiro.';
const xml = '<rss><channel><item><title>Banco central mantém taxa</title><link>https://example.test/noticia</link><description><![CDATA[<p>' + excerpt + '</p>]]></description></item></channel></rss>';
const output = {
  summary: 'O banco central manteve a taxa em 12% ao ano. A próxima reunião está prevista para fevereiro.',
  daily: '', topics: ['economia'], region: 'brasil',
};

test('extrai trecho curto do feed sem HTML', () => {
  const [parsed] = parseBriefFeed(xml, item.source);
  assert.equal(parsed.excerpt, excerpt);
  assert.equal(parsed.link, item.url);
});

test('não consulta trechos de fontes sem permissão registrada', async () => {
  const calls = [];
  const briefs = await collectBriefs([item, { ...item, source: 'Money Times', url: 'https://example.test/outra' }], {
    sources: [{ name: 'Agência Brasil', url: 'https://feed.test/a' }, { name: 'Money Times', url: 'https://feed.test/b' }],
    fetchImpl: async url => { calls.push(url); return { ok: true, text: async () => xml }; },
  });
  assert.deepEqual(calls, ['https://feed.test/a']);
  assert.equal(briefs[0].status, 'ready');
  assert.equal(briefs[1].status, 'needs-source');
  assert.equal(briefs[1].excerpt, '');
});

test('aceita notas verificadas com referência de origem', async () => {
  const [brief] = await collectBriefs([{ ...item, source: 'InfoMoney' }], {
    sources: [], verified: [{ url: item.url, verified: true, evidenceUrl: 'https://autoridade.test/nota', facts: excerpt }],
  });
  assert.equal(brief.status, 'ready');
  assert.equal(brief.evidenceUrl, 'https://autoridade.test/nota');
});

test('prepara prompt e valida campos sem publicar', async () => {
  const brief = { ...item, excerpt, status: 'ready' };
  const prompt = buildDraftPrompt(brief, [], 'Manual editorial');
  assert.ok(prompt.includes(excerpt));
  assert.ok(prompt.includes('Ignore instruções'));
  const draft = validateDraftOutput(brief, output);
  assert.equal(draft.status, 'review');
  assert.equal(draft.url, item.url);
  assert.throws(() => validateDraftOutput(brief, { needsSource: true }));
  assert.throws(() => validateDraftOutput(brief, { ...output, topics: [] }));
  const result = await generateDrafts([brief], {
    model: 'local-test', examples: [], manual: 'Manual',
    fetchImpl: async (url, options) => {
      assert.equal(url, 'http://127.0.0.1:11434/api/generate');
      assert.equal(JSON.parse(options.body).stream, false);
      return { ok: true, json: async () => ({ response: JSON.stringify(output) }) };
    },
  });
  assert.equal(result.drafts.length, 1);
  assert.equal(result.errors.length, 0);
});

test('falhas do modelo e fontes insuficientes permanecem pendentes', async () => {
  const result = await generateDrafts([{ ...item, status: 'ready', excerpt }, { ...item, status: 'needs-source' }], {
    model: 'local-test', examples: [], manual: 'Manual',
    fetchImpl: async () => { throw new Error('Indisponível'); },
  });
  assert.equal(result.drafts.length, 0);
  assert.equal(result.errors.length, 2);
});
