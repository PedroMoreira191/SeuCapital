import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isAllowedLocalOrigin,
  isHttpUrl,
  mergeCuratedNews,
  slugify,
  validateCuratedItem,
} from '../src/curation.mjs';

test('slugify gera identificador ASCII limpo', () => {
  assert.equal(slugify('Dólar fecha em alta & Selic sobe!'), 'dolar-fecha-em-alta-selic-sobe');
  assert.equal(slugify(''), 'noticia');
});

test('validateCuratedItem valida campos obrigatórios e omite daily vazio', () => {
  const valid = validateCuratedItem({
    title: '  Copom mantém Selic  ',
    summary: 'Taxa permanece inalterada.',
    source: 'InfoMoney',
    url: 'https://www.infomoney.com.br/selic',
    topics: ['economia', 'renda-fixa', 'invalido'],
    publishedAt: '2026-12-22T18:00:00.000Z',
    relevance: 5,
    daily: '   ',
  });

  assert.deepEqual(valid, {
    title: 'Copom mantém Selic',
    summary: 'Taxa permanece inalterada.',
    source: 'InfoMoney',
    url: 'https://www.infomoney.com.br/selic',
    topics: ['economia', 'renda-fixa'],
    publishedAt: '2026-12-22T18:00:00.000Z',
    relevance: 5,
  });
  assert.equal('daily' in valid, false);

  assert.throws(
    () => validateCuratedItem({ title: 'Sem resumo', source: 'InfoMoney', url: 'https://a.com', topics: ['economia'], relevance: 3 }),
    /Resumo obrigatório/,
  );
  assert.throws(
    () => validateCuratedItem({ title: 'Sem tema', summary: 'Ok', source: 'InfoMoney', url: 'https://a.com', topics: [], relevance: 3 }),
    /Selecione ao menos um tema/,
  );
});

test('mergeCuratedNews preserva edição existente, evita URL duplicada e gera ID único', () => {
  const existing = [
    {
      id: 'copom-mantem-selic',
      title: 'Copom mantém Selic',
      summary: 'Resumo existente.',
      source: 'Agência Brasil',
      url: 'https://agenciabrasil.ebc.com.br/selic/',
      topics: ['economia'],
      publishedAt: '2026-12-22',
      relevance: 5,
    },
  ];

  const incoming = [
    {
      title: 'Copom mantém Selic (duplicada)',
      summary: 'Não deve entrar porque URL é igual.',
      source: 'Agência Brasil',
      url: 'https://agenciabrasil.ebc.com.br/selic?utm_source=rss',
      topics: ['economia'],
      publishedAt: '2026-12-22T18:00:00.000Z',
      relevance: 4,
    },
    {
      title: 'Copom mantém Selic',
      summary: 'Nova cobertura de outra fonte.',
      daily: 'Financiamentos seguem com juros altos.',
      source: 'InfoMoney',
      url: 'https://www.infomoney.com.br/copom-selic',
      topics: ['economia', 'renda-fixa'],
      publishedAt: '2026-12-22T19:00:00.000Z',
      relevance: 5,
    },
  ];

  const { merged, added, skipped } = mergeCuratedNews(existing, incoming);
  assert.equal(added, 1);
  assert.equal(skipped, 1);
  assert.equal(merged.length, 2);
  assert.deepEqual(merged[0], existing[0]);
  assert.equal(merged[1].id, 'copom-mantem-selic-2');
  assert.equal(merged[1].daily, 'Financiamentos seguem com juros altos.');
});

test('isHttpUrl e validateCuratedItem aceitam apenas links HTTP/HTTPS', () => {
  assert.equal(isHttpUrl('https://www.infomoney.com.br/a'), true);
  assert.equal(isHttpUrl('http://agenciabrasil.ebc.com.br/b'), true);
  assert.equal(isHttpUrl('javascript:alert(1)'), false);
  assert.equal(isHttpUrl('file:///etc/passwd'), false);
  assert.equal(isHttpUrl('data:text/html,oi'), false);
  assert.equal(isHttpUrl('/caminho-relativo'), false);

  assert.throws(
    () => validateCuratedItem({
      title: 'Link inseguro',
      summary: 'Resumo',
      source: 'Fonte',
      url: 'javascript:alert(1)',
      topics: ['economia'],
      relevance: 3,
    }),
    /Link HTTP\/HTTPS inválido/,
  );
});

test('isAllowedLocalOrigin bloqueia origens externas, ausentes ou cross-site', () => {
  assert.equal(isAllowedLocalOrigin({ origin: 'http://127.0.0.1:3000' }, 3000), true);
  assert.equal(isAllowedLocalOrigin({ origin: 'http://localhost:3000', 'sec-fetch-site': 'same-origin' }, 3000), true);
  assert.equal(isAllowedLocalOrigin({ origin: 'https://externo.com' }, 3000), false);
  assert.equal(isAllowedLocalOrigin({ origin: 'http://127.0.0.1:9999' }, 3000), false);
  assert.equal(isAllowedLocalOrigin({ origin: 'null' }, 3000), false);
  assert.equal(isAllowedLocalOrigin({}, 3000), false);
  assert.equal(isAllowedLocalOrigin({ origin: 'http://127.0.0.1:3000', 'sec-fetch-site': 'cross-site' }, 3000), false);
});


test('bloqueia expressões editoriais sinalizadas antes de publicar', () => {
  assert.throws(() => validateCuratedItem({
    title: 'Decisão de juros', summary: 'Vale destacar que a taxa caiu.',
    source: 'Fonte', url: 'https://example.test/noticia', topics: ['economia'], relevance: 3,
  }), /expressões sinalizadas/);
});
