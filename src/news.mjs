export function selectNews(articles, { now = new Date(), topics = [] } = {}) {
  const end = now.getTime();
  const start = end - 24 * 60 * 60 * 1000;
  return articles.filter(article => {
    const published = Date.parse(article.publishedAt);
    return published >= start && published <= end &&
      (!topics.length || topics.some(topic => article.topics?.includes(topic)));
  }).sort((a, b) => (b.relevance ?? 0) - (a.relevance ?? 0) ||
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
}

/** Group explicitly related coverage and exact normalized headline matches. */
export function groupCoverage(articles) {
  const groups = new Map();
  for (const article of articles) {
    const titleKey = String(article.title || '').normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const key = article.storyGroup ? 'group:' + article.storyGroup : 'title:' + (titleKey || article.id);
    if (!groups.has(key)) groups.set(key, { ...article, coverage: [] });
    else {
      const primary = groups.get(key);
      if (article.url !== primary.url && !primary.coverage.some(entry => entry.url === article.url)) {
        primary.coverage.push({ title: article.title, source: article.source, url: article.url });
      }
    }
  }
  return [...groups.values()];
}

/** Divide the edition into non-overlapping editorial sections. */
export function buildEdition(articles, now = new Date()) {
  const ranked = selectNews(articles, { now }).sort((a, b) =>
    Number(Boolean(b.featured)) - Number(Boolean(a.featured)) ||
    (b.relevance ?? 0) - (a.relevance ?? 0) ||
    Date.parse(b.publishedAt) - Date.parse(a.publishedAt));
  const grouped = groupCoverage(ranked);
  const highlights = grouped.slice(0, 3);
  const top = grouped.slice(3, 7);
  const remaining = grouped.slice(7);
  return {
    all: grouped, highlights, top,
    brasil: remaining.filter(item => item.region === 'brasil').slice(0, 6),
    exterior: remaining.filter(item => item.region === 'exterior').slice(0, 6),
  };
}
