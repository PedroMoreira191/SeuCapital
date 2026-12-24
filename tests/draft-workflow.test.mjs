import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, cp, mkdir, writeFile, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'node:net';
import { spawn } from 'node:child_process';
import { once } from 'node:events';

async function freePort() {
  const server = createServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const port = server.address().port;
  await new Promise(resolve => server.close(resolve));
  return port;
}

test('fluxo local prepara, revisa e publica apenas após aprovação', async () => {
  const root = await mkdtemp(join(tmpdir(), 'seu-capital-test-'));
  let child;
  const read = async name => JSON.parse(await readFile(join(root, 'data', name), 'utf8'));
  const write = async (name, value) => writeFile(join(root, 'data', name), JSON.stringify(value));
  try {
    await cp(new URL('../src/', import.meta.url), join(root, 'src'), { recursive: true });
    await cp(new URL('../server.mjs', import.meta.url), join(root, 'server.mjs'));
    await mkdir(join(root, 'data'));
    await mkdir(join(root, 'docs'));
    await cp(new URL('../docs/manual-editorial.md', import.meta.url), join(root, 'docs/manual-editorial.md'));
    await cp(new URL('../data/editorial-examples.json', import.meta.url), join(root, 'data/editorial-examples.json'));
    const url = 'https://example.test/noticia';
    const pending = [{ title: 'Banco central mantém taxa', source: 'InfoMoney', url,
      publishedAt: '2026-12-22T12:00:00Z', topics: ['economia'], relevance: 4 }];
    await write('pending.json', pending);
    await write('news.json', []);
    await write('editorial-verified.json', [{ url, verified: true, evidenceUrl: 'https://authority.test/nota',
      facts: 'A autoridade manteve a taxa em 12% ao ano. O comunicado informou que a próxima reunião ocorrerá em fevereiro e mencionou expectativas de inflação.' }]);
    const store = await import(pathToFileURL(join(root, 'src/draft-store.mjs')));
    const prepared = await store.prepareLocalDrafts('');
    assert.equal(prepared.briefs, 1);
    assert.deepEqual(await read('news.json'), []);
    await store.importDrafts([{ url, summary: 'A autoridade manteve a taxa em 12% ao ano. A próxima reunião está prevista para fevereiro.',
      topics: ['economia'], region: 'brasil', daily: '' }]);
    const port = await freePort();
    child = spawn(process.execPath, ['server.mjs'], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: ['ignore', 'pipe', 'pipe'] });
    await once(child.stdout, 'data');
    const origin = 'http://127.0.0.1:' + port;
    const post = (path, body) => fetch(origin + path, {
      method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const { drafts } = await (await fetch(origin + '/api/drafts')).json();
    assert.equal(drafts.length, 1);
    assert.equal((await read('news.json')).length, 0);
    const edited = { ...drafts[0], relevance: 5 };
    assert.equal((await post('/api/drafts/save', edited)).status, 200);
    assert.equal((await read('news.json')).length, 0);
    assert.equal((await post('/api/drafts/publish', edited)).status, 200);
    assert.equal((await read('news.json'))[0].relevance, 5);
    assert.deepEqual(await read('pending.json'), []);
    assert.deepEqual(await read('editorial-drafts.json'), []);
  } finally {
    if (child && child.exitCode === null) {
      child.kill();
      await once(child, 'exit');
    }
    await rm(root, { recursive: true, force: true });
  }
});
