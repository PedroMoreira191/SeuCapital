import test from 'node:test';
import assert from 'node:assert/strict';
import { selectNews, groupCoverage, buildEdition } from '../src/news.mjs';

const articles = [
  { id: 'a', topics: ['acoes'], publishedAt: '2026-12-10T12:00:00Z', relevance: 3 },
  { id: 'b', topics: ['cripto'], publishedAt: '2026-12-10T14:00:00Z', relevance: 5 },
  { id: 'c', topics: ['acoes', 'economia'], publishedAt: '2026-12-09T10:00:00Z', relevance: 4 },
];
const now = new Date('2026-12-10T15:00:00Z');

test('início mostra as últimas 24 horas por relevância', () => {
  assert.deepEqual(selectNews(articles, { now }).map(a => a.id), ['b', 'a']);
});

test('para você inclui apenas temas selecionados', () => {
  assert.deepEqual(selectNews(articles, { now, topics: ['acoes'] }).map(a => a.id), ['a']);
});

test('notícias futuras e datas inválidas são excluídas', () => {
  const invalid = [
    { id: 'future', publishedAt: '2026-12-11T00:00:00Z' },
    { id: 'invalid', publishedAt: 'unknown' },
  ];
  assert.deepEqual(selectNews(invalid, { now }), []);
});


test('agrupa coberturas editoriais mantendo links distintos', () => {
  const grouped = groupCoverage([
    { id: 'a', title: 'Petróleo sobe', storyGroup: 'petroleo', url: 'https://a.test', source: 'A' },
    { id: 'b', title: 'Alta do petróleo', storyGroup: 'petroleo', url: 'https://b.test', source: 'B' },
    { id: 'c', title: 'Outra notícia', url: 'https://c.test', source: 'C' },
  ]);
  assert.equal(grouped.length, 2);
  assert.equal(grouped[0].coverage[0].url, 'https://b.test');
});

test('edição separa destaques e seções sem repetir notícias', () => {
  const input = Array.from({ length: 12 }, (_, index) => ({
    id: String(index), title: 'Notícia ' + index, url: 'https://example.test/' + index,
    region: index % 2 ? 'brasil' : 'exterior', relevance: 3,
    publishedAt: '2026-12-10T14:00:00Z', featured: index === 8,
  }));
  const edition = buildEdition(input, now);
  assert.equal(edition.highlights[0].id, '8');
  assert.equal(edition.highlights.length, 3);
  const ids = [...edition.highlights, ...edition.top, ...edition.brasil, ...edition.exterior].map(x => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(edition.brasil.every(x => x.region === 'brasil'));
  assert.ok(edition.exterior.every(x => x.region === 'exterior'));
});
