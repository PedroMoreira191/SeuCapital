const rules = {
  economia: [/\b(selic|copom|fed|juros|inflaç[aã]o|ipca|pib|d[oó]lar|c[aâ]mbio|fiscal|economia|banco central)\b/iu],
  acoes: [/\b(bolsa|ibovespa|aç[õo]es|b3|nasdaq|s&p|wall street|dividendos|jcp)\b/iu],
  'renda-fixa': [/\b(tesouro|selic|cdi|cdb|deb[eê]ntures?|renda fixa|juros)\b/iu],
  cripto: [/\b(bitcoin|cripto(?:moedas|ativos)?|ethereum|blockchain)\b/iu],
  empresas: [/\b(balanços?|lucro|receita|aquisiç[aã]o|empresa|companhia|resultados|dividendos|jcp|fus[aã]o)\b/iu],
  exterior: [/\b(eua|china|fed|europa|global|internacional|guerra|petr[oó]leo|wall street|nasdaq)\b/iu],
};

const strongSignals = /\b(copom|selic|fed|ipca|pib|ibovespa|inflaç[aã]o|juros|balanços?|fus[aã]o|aquisiç[aã]o|jcp)\b/iu;
const excluded = /\b(loteria|hor[oó]scopo|bbb|futebol|celebridade|reality show)\b/iu;

export function suggestNews(items, { now = new Date(), limit = 8, existingUrls = [] } = {}) {
  const existing = new Set(existingUrls);
  const start = now.getTime() - 24 * 60 * 60 * 1000;
  const candidates = [];
  for (const item of items) {
    const title = String(item.title || '');
    const date = Date.parse(item.publishedAt);
    if (!item.link || existing.has(item.link) || !Number.isFinite(date) ||
        date < start || date > now.getTime() || excluded.test(title)) continue;
    const topics = Object.entries(rules)
      .filter(([, patterns]) => patterns.some(pattern => pattern.test(title)))
      .map(([topic]) => topic);
    if (!topics.length) continue;
    const relevance = Math.min(5, 2 + topics.length + (strongSignals.test(title) ? 1 : 0));
    candidates.push({ item, topics, relevance, date });
  }
  candidates.sort((a, b) => b.relevance - a.relevance || b.date - a.date);

  const selected = [];
  const titles = new Set();
  const links = new Set(existing);
  const sourceCounts = new Map();
  for (const candidate of candidates) {
    const { item } = candidate;
    const titleKey = item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
    if (titles.has(titleKey) || links.has(item.link) || (sourceCounts.get(item.source) || 0) >= 4) continue;
    titles.add(titleKey);
    links.add(item.link);
    sourceCounts.set(item.source, (sourceCounts.get(item.source) || 0) + 1);
    selected.push(candidate);
    if (selected.length >= limit) break;
  }
  return selected;
}
