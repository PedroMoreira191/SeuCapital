import { normalizeLink, parseIsoDate } from './rss.mjs';
import { reviewEditorialStyle } from './editorial-style.mjs';

export const TOPICS = {
  acoes: 'Ações',
  cripto: 'Cripto',
  'renda-fixa': 'Renda fixa',
  economia: 'Economia',
  empresas: 'Empresas',
  exterior: 'Exterior',
};

/**
 * Converts a title into a URL-safe ASCII slug for article IDs.
 */
export function slugify(text) {
  const base = String(text || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 48)
    .replace(/-+$/, '');
  return base || 'noticia';
}

/**
 * Generates a unique ID that does not collide with usedIds.
 */
export function uniqueId(baseSlug, usedIds) {
  let candidate = baseSlug;
  let counter = 2;
  while (usedIds.has(candidate)) {
    candidate = `${baseSlug}-${counter}`;
    counter += 1;
  }
  usedIds.add(candidate);
  return candidate;
}

/**
 * Checks whether a URL uses http: or https: protocol.
 */
export function isHttpUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || '').trim());
    return parsed.protocol === 'http:' || parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Verifies that a local write request originates from the local server itself.
 */
export function isAllowedLocalOrigin(headers = {}, port = 3000) {
  const fetchSite = String(headers['sec-fetch-site'] || '').toLowerCase();
  if (fetchSite === 'cross-site') return false;

  const origin = headers.origin;
  if (!origin) return false;

  try {
    const parsed = new URL(origin);
    const allowedHosts = new Set([`127.0.0.1:${port}`, `localhost:${port}`]);
    return parsed.protocol === 'http:' && allowedHosts.has(parsed.host.toLowerCase());
  } catch {
    return false;
  }
}

/**
 * Validates and normalizes a single curated news item before saving.
 */
export function validateCuratedItem(raw) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('Item de curadoria inválido.');
  }

  const title = String(raw.title || '').trim();
  const summary = String(raw.summary || '').trim();
  const source = String(raw.source || '').trim();
  const url = String(raw.url || raw.link || '').trim();
  const daily = String(raw.daily || '').trim();
  const topics = Array.isArray(raw.topics)
    ? [...new Set(raw.topics.filter(topic => Object.hasOwn(TOPICS, topic)))]
    : [];
  const relevance = Number(raw.relevance);

  if (!title) throw new Error('Título obrigatório.');
  if (!summary) throw new Error(`Resumo obrigatório para "${title}".`);
  if (!source) throw new Error(`Fonte obrigatória para "${title}".`);
  if (!url || !isHttpUrl(url)) {
    throw new Error(`Link HTTP/HTTPS inválido para "${title}".`);
  }
  if (!topics.length) throw new Error(`Selecione ao menos um tema para "${title}".`);
  if (!Number.isInteger(relevance) || relevance < 1 || relevance > 5) {
    throw new Error(`Relevância deve ser entre 1 e 5 para "${title}".`);
  }

  const styleFlags = reviewEditorialStyle([title, summary, daily].join(' '));
  if (styleFlags.length) throw new Error('Revise as expressões sinalizadas: ' + styleFlags.join(', '));

  const publishedAt = parseIsoDate(raw.publishedAt) || new Date().toISOString();

  const item = {
    title,
    summary,
    source,
    url,
    topics,
    publishedAt,
    relevance,
  };

  if (raw.region === 'brasil' || raw.region === 'exterior') item.region = raw.region;
  if (typeof raw.storyGroup === 'string' && raw.storyGroup.trim()) item.storyGroup = raw.storyGroup.trim();
  if (raw.featured === true) item.featured = true;

  if (daily) {
    item.daily = daily;
  }

  return item;
}

/**
 * Appends validated curated items to existingNews without modifying or overwriting
 * existing entries, skipping items whose normalized URL already exists.
 */
export function mergeCuratedNews(existingNews, incomingItems) {
  const existing = Array.isArray(existingNews) ? existingNews : [];
  if (!Array.isArray(incomingItems) || incomingItems.length === 0) {
    throw new Error('Selecione ao menos uma notícia para salvar.');
  }

  const usedIds = new Set(existing.map(item => item.id).filter(Boolean));
  const seenUrls = new Set(existing.map(item => normalizeLink(item.url || '')));
  const addedItems = [];
  let skipped = 0;

  for (const raw of incomingItems) {
    const validated = validateCuratedItem(raw);
    const urlKey = normalizeLink(validated.url);
    if (seenUrls.has(urlKey)) {
      skipped += 1;
      continue;
    }

    seenUrls.add(urlKey);
    const id = uniqueId(slugify(validated.title), usedIds);
    addedItems.push({ id, ...validated });
  }

  return {
    merged: [...existing, ...addedItems],
    added: addedItems.length,
    skipped,
  };
}
