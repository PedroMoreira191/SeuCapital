export const DEFAULT_SOURCES = [
  {
    name: 'InfoMoney',
    url: 'https://www.infomoney.com.br/feed/',
  },
  {
    name: 'Money Times',
    url: 'https://www.moneytimes.com.br/feed/',
  },
  {
    name: 'Agência Brasil',
    url: 'https://agenciabrasil.ebc.com.br/rss/economia/feed.xml',
  },
  {
    name: 'Banco Central — Notícias',
    url: 'https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias',
  },
  {
    name: 'CVM — Decisões',
    url: 'https://conteudo.cvm.gov.br/cvm_institucional/feed/decisoes.xml',
  },
  {
    name: 'CVM — Legislação',
    url: 'https://conteudo.cvm.gov.br/cvm_institucional/feed/legislacao.xml',
  },
  {
    name: 'Forbes Brasil',
    url: 'https://forbes.com.br/feed/',
  },
  {
    name: 'Investing.com',
    url: 'https://br.investing.com/rss/news.rss',
  },
  {
    name: 'Investing.com — Cripto',
    url: 'https://br.investing.com/rss/news_301.rss',
  },
];

const NAMED_ENTITIES = {
  amp: '&',
  lt: '<',
  gt: '>',
  quot: '"',
  apos: "'",
  nbsp: ' ',
};

const TRACKING_PARAMS = new Set(['fbclid', 'gclid', 'mc_cid', 'mc_eid']);

/**
 * Decodes CDATA wrappers and common XML/HTML entities in a text value.
 */
export function decodeText(raw) {
  if (!raw) return '';
  const withoutCdata = raw.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1');
  return withoutCdata
    .replace(/&#(\d+);/g, (_, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&([a-zA-Z]+);/g, (match, name) => NAMED_ENTITIES[name] ?? match)
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Extracts the inner text of the first matching XML tag.
 */
function extractTag(block, tagNames) {
  for (const tag of tagNames) {
    const match = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'));
    if (match) return decodeText(match[1]);
  }
  return '';
}

/**
 * Extracts the article link from an RSS <item> or Atom <entry> block.
 */
function extractLink(block) {
  const tagLink = extractTag(block, ['link']);
  if (tagLink) return tagLink;
  const atomMatch = block.match(/<link\b[^>]*\bhref=["']([^"']+)["'][^>]*\/?>/i);
  return atomMatch ? decodeText(atomMatch[1]) : '';
}

/**
 * Parses a date string into an ISO 8601 timestamp, or returns null if invalid.
 */
export function parseIsoDate(rawDate) {
  if (!rawDate) return null;
  const parsed = new Date(rawDate);
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

/**
 * Parses RSS/Atom XML into minimal items containing only title, source, link, and publishedAt.
 * Full article bodies (description, content:encoded) are intentionally ignored.
 */
export function parseRssFeed(xml, source) {
  if (!xml || typeof xml !== 'string') return [];
  const blocks = xml.match(/<(?:item|entry)\b[^>]*>[\s\S]*?<\/(?:item|entry)>/gi) ?? [];
  const items = [];

  for (const block of blocks) {
    const title = extractTag(block, ['title']);
    const link = extractLink(block);
    if (!title || !link) continue;

    const rawDate = extractTag(block, ['pubDate', 'dc:date', 'published', 'updated']);
    const publishedAt = parseIsoDate(rawDate);
    items.push({ title, source, link, publishedAt });
  }

  return items;
}

/**
 * Normalizes a URL for deduplication by removing tracking params, hash, and trailing slash.
 */
export function normalizeLink(rawLink) {
  try {
    const url = new URL(rawLink.trim());
    url.hash = '';
    for (const key of [...url.searchParams.keys()]) {
      if (key.startsWith('utm_') || TRACKING_PARAMS.has(key)) {
        url.searchParams.delete(key);
      }
    }
    const pathname = url.pathname.replace(/\/+$/, '') || '/';
    return `${url.protocol}//${url.host.toLowerCase()}${pathname}${url.search}`;
  } catch {
    return rawLink.trim().toLowerCase();
  }
}

/**
 * Removes duplicate items by normalized link or (source + normalized title),
 * and sorts by publishedAt descending.
 */
export function deduplicateItems(items) {
  const seenLinks = new Set();
  const seenTitles = new Set();
  const result = [];

  for (const item of items) {
    const linkKey = normalizeLink(item.link);
    const titleKey = `${item.source.toLowerCase()}::${item.title.toLowerCase().replace(/\s+/g, ' ').trim()}`;
    if (seenLinks.has(linkKey) || seenTitles.has(titleKey)) continue;

    seenLinks.add(linkKey);
    seenTitles.add(titleKey);
    result.push(item);
  }

  return result.sort((a, b) => {
    const timeA = a.publishedAt ? Date.parse(a.publishedAt) : -Infinity;
    const timeB = b.publishedAt ? Date.parse(b.publishedAt) : -Infinity;
    return timeB - timeA;
  });
}

/**
 * Fetches and parses a single RSS feed with timeout and polite User-Agent.
 */
export async function fetchFeed(source, { fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  const response = await fetchImpl(source.url, {
    headers: {
      'User-Agent': 'SeuCapital-RSS/1.0 (+https://github.com)',
      Accept: 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    },
    signal: AbortSignal.timeout(timeoutMs),
  });

  if (!response.ok) {
    throw new Error(`HTTP ${response.status} ao buscar ${source.name} (${source.url})`);
  }

  const xml = await response.text();
  const items = parseRssFeed(xml, source.name);
  if (items.length === 0) {
    throw new Error(`Feed vazio ou inválido em ${source.name} (${source.url})`);
  }
  return items;
}

/**
 * Collects RSS items from all configured sources, returning deduplicated items and any errors.
 */
export async function collectRss(sources = DEFAULT_SOURCES, options = {}) {
  const results = await Promise.allSettled(
    sources.map(source => fetchFeed(source, options)),
  );

  const collected = [];
  const errors = [];

  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      collected.push(...result.value);
    } else {
      errors.push({
        source: sources[index].name,
        url: sources[index].url,
        message: result.reason instanceof Error ? result.reason.message : String(result.reason),
      });
    }
  });

  return {
    items: deduplicateItems(collected),
    errors,
  };
}
