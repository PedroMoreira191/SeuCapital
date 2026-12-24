import { readFile, writeFile, rename } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { resolve } from 'node:path';
import { collectBriefs, generateDrafts, validateDraftOutput } from './editorial-drafts.mjs';
import { normalizeLink } from './rss.mjs';
import { mergeCuratedNews } from './curation.mjs';
import { reviewEditorialStyle } from './editorial-style.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const path = name => resolve(root, 'data', name);

export async function readData(name, fallback) {
  try { return JSON.parse(await readFile(path(name), 'utf8')); }
  catch (error) {
    if (error.code === 'ENOENT' && fallback !== undefined) return fallback;
    throw error;
  }
}

export async function writeData(name, value) {
  const target = path(name);
  const temporary = target + '.tmp';
  await writeFile(temporary, JSON.stringify(value, null, 2) + '\n', 'utf8');
  await rename(temporary, target);
}

export async function prepareBriefs() {
  const pending = await readData('pending.json');
  if (!pending.length) {
    await writeData('editorial-briefs.json', []);
    return [];
  }
  const verified = await readData('editorial-verified.json', []);
  const briefs = await collectBriefs(pending, { verified });
  await writeData('editorial-briefs.json', briefs);
  return briefs;
}

export async function editorialResources() {
  const examples = await readData('editorial-examples.json');
  const manual = await readFile(resolve(root, 'docs/manual-editorial.md'), 'utf8');
  return { examples, manual };
}

export async function storeDrafts(incoming) {
  const existing = await readData('editorial-drafts.json', []);
  const urls = new Set(existing.map(item => normalizeLink(item.url)));
  const added = incoming.filter(item => {
    const key = normalizeLink(item.url);
    if (urls.has(key)) return false;
    urls.add(key);
    return true;
  });
  await writeData('editorial-drafts.json', [...existing, ...added]);
  return added.length;
}

export async function prepareLocalDrafts(model = process.env.SEU_CAPITAL_MODEL) {
  const briefs = await prepareBriefs();
  if (!briefs.length || !model) return { briefs: briefs.length, added: 0, errors: [], modelConfigured: Boolean(model) };
  const existing = await readData('editorial-drafts.json', []);
  const existingUrls = new Set(existing.map(item => normalizeLink(item.url)));
  const remaining = briefs.filter(item => !existingUrls.has(normalizeLink(item.url)));
  const resources = await editorialResources();
  const { drafts, errors } = await generateDrafts(remaining, { model, ...resources });
  const added = await storeDrafts(drafts);
  return { briefs: briefs.length, added, errors, modelConfigured: true };
}

// Imports reviewed or Codex-written output against the saved source briefs.
export async function importDrafts(outputs) {
  if (!Array.isArray(outputs)) throw new Error('A saída deve ser uma lista JSON.');
  const briefs = await readData('editorial-briefs.json');
  const drafts = outputs.map(output => {
    const brief = briefs.find(item => normalizeLink(item.url) === normalizeLink(output.url || ''));
    if (!brief || brief.status !== 'ready') throw new Error('Notícia sem referência suficiente: ' + output.url);
    const draft = validateDraftOutput(brief, output);
    if (typeof output.title === 'string' && output.title.trim()) draft.title = output.title.trim();
    if (Number.isInteger(output.relevance) && output.relevance >= 1 && output.relevance <= 5) draft.relevance = output.relevance;
    if (typeof output.storyGroup === 'string' && output.storyGroup.trim()) draft.storyGroup = output.storyGroup.trim();
    draft.reviewFlags = reviewEditorialStyle([draft.title, draft.summary, draft.daily].join(' '));
    return draft;
  });
  return storeDrafts(drafts);
}

export async function saveDraft(input) {
  const drafts = await readData('editorial-drafts.json', []);
  const key = normalizeLink(input?.url || '');
  const index = drafts.findIndex(item => normalizeLink(item.url) === key);
  if (index < 0) throw new Error('Rascunho não encontrado.');
  const draft = drafts[index];
  const updated = validateDraftOutput(draft, input);
  if (draft.storyGroup) updated.storyGroup = draft.storyGroup;
  updated.title = String(input.title || draft.title).trim();
  const relevance = Number(input.relevance);
  if (Number.isInteger(relevance) && relevance >= 1 && relevance <= 5) updated.relevance = relevance;
  updated.reviewFlags = reviewEditorialStyle([updated.title, updated.summary, updated.daily].join(' '));
  drafts[index] = updated;
  await writeData('editorial-drafts.json', drafts);
  return updated;
}

export async function publishDraft(input) {
  const drafts = await readData('editorial-drafts.json', []);
  const key = normalizeLink(input?.url || '');
  const draft = drafts.find(item => normalizeLink(item.url) === key);
  if (!draft) throw new Error('Rascunho não encontrado.');
  const item = { ...draft };
  for (const field of ['title', 'summary', 'daily', 'topics', 'region', 'relevance']) {
    if (Object.hasOwn(input, field)) item[field] = input[field];
  }
  const flags = reviewEditorialStyle([item.title, item.summary, item.daily].join(' '));
  if (flags.length) throw new Error('Revise as expressões sinalizadas: ' + flags.join(', '));
  const news = await readData('news.json');
  const { merged, added, skipped } = mergeCuratedNews(news, [item]);
  await writeData('news.json', merged);
  await writeData('editorial-drafts.json', drafts.filter(entry => normalizeLink(entry.url) !== key));
  const pending = await readData('pending.json');
  await writeData('pending.json', pending.filter(entry => normalizeLink(entry.url) !== key));
  const briefs = await readData('editorial-briefs.json', []);
  await writeData('editorial-briefs.json', briefs.filter(entry => normalizeLink(entry.url) !== key));
  return { added, skipped, total: merged.length };
}
