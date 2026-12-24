import { createServer } from 'node:http';
import { readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isAllowedLocalOrigin, isHttpUrl, TOPICS, mergeCuratedNews } from './src/curation.mjs';
import { readData, prepareLocalDrafts, saveDraft, publishDraft } from './src/draft-store.mjs';
import { normalizeLink, parseIsoDate } from './src/rss.mjs';

const PORT = Number(process.env.PORT || 3000);
const root = fileURLToPath(new URL('.', import.meta.url));
const newsPath = resolve(root, 'data/news.json');
const pendingPath = resolve(root, 'data/pending.json');
const types = { '.jpg': 'image/jpeg', '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.mjs': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8' };

function readJsonBody(req, maxBytes = 1024 * 1024) {
  return new Promise((resolveBody, rejectBody) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > maxBytes) {
        rejectBody(new Error('Corpo da requisição excede o limite.'));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        resolveBody(JSON.parse(Buffer.concat(chunks).toString('utf8')));
      } catch {
        rejectBody(new Error('JSON inválido.'));
      }
    });
    req.on('error', rejectBody);
  });
}

function sendJson(res, status, payload) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

let preparingDrafts = false;

createServer(async (req, res) => {
  const pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);

  if (req.method === 'GET' && pathname === '/api/drafts') {
    try {
      const drafts = await readData('editorial-drafts.json', []);
      const briefs = await readData('editorial-briefs.json', []);
      sendJson(res, 200, { drafts, briefs: briefs.map(({ url, title, status, reason }) => ({ url, title, status, reason })) });
    } catch (error) {
      sendJson(res, 500, { error: error.message });
    }
    return;
  }

  if (req.method === 'POST' && ['/api/drafts/prepare', '/api/drafts/save', '/api/drafts/publish'].includes(pathname)) {
    if (!isAllowedLocalOrigin(req.headers, PORT)) {
      sendJson(res, 403, { error: 'Origem não autorizada para gravação local.' });
      return;
    }
    if (pathname === '/api/drafts/prepare' && preparingDrafts) {
      sendJson(res, 409, { error: 'A preparação já está em andamento.' });
      return;
    }
    try {
      if (pathname === '/api/drafts/prepare') {
        preparingDrafts = true;
        sendJson(res, 200, await prepareLocalDrafts());
      } else {
        const input = await readJsonBody(req);
        const result = pathname === '/api/drafts/save' ? await saveDraft(input) : await publishDraft(input);
        sendJson(res, 200, result);
      }
    } catch (error) {
      sendJson(res, 400, { error: error.message || 'Falha na curadoria.' });
    } finally {
      if (pathname === '/api/drafts/prepare') preparingDrafts = false;
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/api/pending') {
    if (!isAllowedLocalOrigin(req.headers, PORT)) {
      sendJson(res, 403, { error: 'Origem não autorizada para gravação local.' });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      if (!Array.isArray(payload?.items)) throw new Error('Seleção inválida.');
      const seen = new Set();
      const items = [];
      for (const raw of payload.items) {
        const title = String(raw?.title || '').trim();
        const source = String(raw?.source || '').trim();
        const url = String(raw?.url || '').trim();
        if (!title || !source || !isHttpUrl(url)) throw new Error('Título, fonte ou link inválido.');
        const key = normalizeLink(url);
        if (seen.has(key)) continue;
        seen.add(key);
        const topics = Array.isArray(raw.topics) ? [...new Set(raw.topics.filter(t => Object.hasOwn(TOPICS, t)))] : [];
        const relevance = Number(raw.relevance);
        items.push({ title, source, url, topics, relevance: Number.isInteger(relevance) && relevance >= 1 && relevance <= 5 ? relevance : 3,
          publishedAt: parseIsoDate(raw.publishedAt), daily: String(raw.daily || '').trim() });
      }
      await writeFile(pendingPath, `${JSON.stringify(items, null, 2)}\n`, 'utf8');
      sendJson(res, 200, { total: items.length });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : 'Erro ao salvar escolhas.' });
    }
    return;
  }

  if (req.method === 'POST' && pathname === '/api/curate') {
    if (!isAllowedLocalOrigin(req.headers, PORT)) {
      sendJson(res, 403, { error: 'Origem não autorizada para gravação local.' });
      return;
    }
    try {
      const payload = await readJsonBody(req);
      const existing = JSON.parse(await readFile(newsPath, 'utf8'));
      const { merged, added, skipped } = mergeCuratedNews(existing, payload?.items);
      await writeFile(newsPath, `${JSON.stringify(merged, null, 2)}\n`, 'utf8');
      sendJson(res, 200, { added, skipped, total: merged.length });
    } catch (error) {
      sendJson(res, 400, { error: error instanceof Error ? error.message : 'Erro ao salvar curadoria.' });
    }
    return;
  }

  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405);
    res.end('Método não permitido');
    return;
  }

  try {
    const file = resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
    if (!file.startsWith(root.endsWith(sep) ? root : root + sep) || !types[extname(file)]) throw new Error('Not found');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': types[extname(file)] });
    res.end(body);
  } catch {
    res.writeHead(404);
    res.end('Não encontrado');
  }
}).listen(PORT, '127.0.0.1', () => console.log(`Seu Capital em http://127.0.0.1:${PORT}`));
