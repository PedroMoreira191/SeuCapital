import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { main as collectMain } from '../src/collect-rss.mjs';
import {
  collectRss,
  deduplicateItems,
  normalizeLink,
  parseRssFeed,
} from '../src/rss.mjs';

test('parseRssFeed extrai apenas título, fonte, link e data em ISO', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/">
    <channel>
      <item>
        <title><![CDATA[Dólar &amp; Ibovespa fecham em alta &#8211; veja]]></title>
        <link>https://www.infomoney.com.br/mercados/dolar-hoje/</link>
        <pubDate>Tue, 22 Dec 2026 18:00:00 +0000</pubDate>
        <description><![CDATA[<p>Texto longo que não deve ser copiado.</p>]]></description>
        <content:encoded><![CDATA[<p>Conteúdo completo proibido.</p>]]></content:encoded>
      </item>
    </channel>
  </rss>`;

  const items = parseRssFeed(xml, 'InfoMoney');
  assert.equal(items.length, 1);
  assert.deepEqual(items[0], {
    title: 'Dólar & Ibovespa fecham em alta – veja',
    source: 'InfoMoney',
    link: 'https://www.infomoney.com.br/mercados/dolar-hoje/',
    publishedAt: '2026-12-22T18:00:00.000Z',
  });
  assert.equal('description' in items[0], false);
  assert.equal('content' in items[0], false);
});

test('parseRssFeed ignora itens sem título ou link e trata data inválida como null', () => {
  const xml = `<rss><channel>
    <item><title>Sem link</title></item>
    <item><link>https://exemplo.com/a</link></item>
    <item>
      <title>Com data inválida</title>
      <link>https://exemplo.com/b</link>
      <pubDate>data-invalida</pubDate>
    </item>
  </channel></rss>`;

  const items = parseRssFeed(xml, 'Fonte');
  assert.deepEqual(items, [
    {
      title: 'Com data inválida',
      source: 'Fonte',
      link: 'https://exemplo.com/b',
      publishedAt: null,
    },
  ]);
});

test('deduplicateItems remove duplicatas por link normalizado e por título na mesma fonte', () => {
  const items = [
    {
      title: 'Notícia A',
      source: 'InfoMoney',
      link: 'https://www.infomoney.com.br/a/?utm_source=rss',
      publishedAt: '2026-12-22T10:00:00.000Z',
    },
    {
      title: 'Notícia A (cópia com barra)',
      source: 'InfoMoney',
      link: 'https://www.infomoney.com.br/a',
      publishedAt: '2026-12-22T11:00:00.000Z',
    },
    {
      title: '  notícia b  ',
      source: 'Money Times',
      link: 'https://www.moneytimes.com.br/b1/',
      publishedAt: '2026-12-22T12:00:00.000Z',
    },
    {
      title: 'Notícia B',
      source: 'Money Times',
      link: 'https://www.moneytimes.com.br/b2/',
      publishedAt: '2026-12-22T13:00:00.000Z',
    },
    {
      title: 'Notícia B',
      source: 'Agência Brasil',
      link: 'https://agenciabrasil.ebc.com.br/b/',
      publishedAt: '2026-12-22T14:00:00.000Z',
    },
  ];

  const deduped = deduplicateItems(items);
  assert.equal(deduped.length, 3);
  assert.deepEqual(
    deduped.map(i => `${i.source}:${i.link}`),
    [
      'Agência Brasil:https://agenciabrasil.ebc.com.br/b/',
      'Money Times:https://www.moneytimes.com.br/b1/',
      'InfoMoney:https://www.infomoney.com.br/a/?utm_source=rss',
    ],
  );
});

test('normalizeLink remove parâmetros de rastreamento, hash e barra final', () => {
  assert.equal(
    normalizeLink('https://WWW.InfoMoney.com.br/noticia/?utm_medium=rss&id=1#topo'),
    'https://www.infomoney.com.br/noticia?id=1',
  );
});

test('collectRss coleta múltiplas fontes e mantém resultado se uma fonte falhar', async () => {
  const sources = [
    { name: 'InfoMoney', url: 'https://infomoney.test/feed' },
    { name: 'Agência Brasil', url: 'https://agenciabrasil.test/feed' },
  ];

  const fakeFetch = async url => {
    if (url.includes('agenciabrasil')) {
      return { ok: false, status: 503 };
    }
    return {
      ok: true,
      status: 200,
      text: async () => `<rss><channel><item>
        <title>Copom mantém Selic</title>
        <link>https://infomoney.test/selic</link>
        <pubDate>Tue, 22 Dec 2026 15:00:00 +0000</pubDate>
      </item></channel></rss>`,
    };
  };

  const { items, errors } = await collectRss(sources, { fetchImpl: fakeFetch });
  assert.equal(items.length, 1);
  assert.equal(items[0].title, 'Copom mantém Selic');
  assert.equal(errors.length, 1);
  assert.equal(errors[0].source, 'Agência Brasil');
});

test('collectRss registra erro quando uma fonte responde 200 com feed vazio ou inválido', async () => {
  const sources = [{ name: 'InfoMoney', url: 'https://infomoney.test/feed' }];
  const fakeFetch = async () => ({
    ok: true,
    status: 200,
    text: async () => '<html><body>Página vazia</body></html>',
  });

  const { items, errors } = await collectRss(sources, { fetchImpl: fakeFetch });
  assert.deepEqual(items, []);
  assert.equal(errors.length, 1);
  assert.match(errors[0].message, /Feed vazio ou inválido/);
});

test('collectMain não sobrescreve o arquivo anterior quando nenhuma notícia é extraída', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'seucapital-rss-'));
  const outputPath = join(dir, 'rss.json');
  const previousContent = '[{"title":"Anterior"}]\n';
  await writeFile(outputPath, previousContent, 'utf8');

  const sources = [{ name: 'InfoMoney', url: 'https://infomoney.test/feed' }];
  const fakeFetch = async () => ({
    ok: true,
    status: 200,
    text: async () => '<rss><channel></channel></rss>',
  });

  try {
    await assert.rejects(
      () => collectMain({ outputPath, sources, collectOptions: { fetchImpl: fakeFetch } }),
      /Nenhuma notícia extraída/,
    );
    const currentContent = await readFile(outputPath, 'utf8');
    assert.equal(currentContent, previousContent);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
