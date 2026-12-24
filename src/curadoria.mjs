import { normalizeLink } from './rss.mjs';
import { suggestNews } from './editorial-selection.mjs';

const element = id => document.getElementById(id);

let rssItems = [];
let existingUrls = new Set();
let suggestionsInitialized = false;
const drafts = new Map();

function formatDate(iso) {
  if (!iso) return 'Data indisponível';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Data indisponível';
  return new Intl.DateTimeFormat('pt-BR', {
    dateStyle: 'short',
    timeStyle: 'short',
  }).format(date);
}

function setStatus(message, tone = 'info') {
  const status = element('status');
  status.textContent = message;
  status.dataset.tone = tone;
}

function getDraft(item) {
  const key = normalizeLink(item.link);
  if (!drafts.has(key)) {
    drafts.set(key, {
      selected: false,
      title: item.title,
      summary: '',
      daily: '',
      topics: [],
      relevance: 3,
      source: item.source,
      url: item.link,
      publishedAt: item.publishedAt,
    });
  }
  return drafts.get(key);
}

function updateSelectionSummary() {
  const selectedCount = [...drafts.values()].filter(d => d.selected).length;
  element('selection-count').textContent = selectedCount === 1
    ? '1 selecionada'
    : `${selectedCount} selecionadas`;
}

function renderQueue() {
  const sourceFilter = element('source-filter').value;
  const hideExisting = element('hide-existing').checked;
  const queue = element('queue');
  queue.replaceChildren();

  const visible = rssItems.filter(item => {
    if (sourceFilter && item.source !== sourceFilter) return false;
    if (hideExisting && existingUrls.has(normalizeLink(item.link))) return false;
    return true;
  });

  element('queue-empty').hidden = visible.length > 0;

  for (const item of visible) {
    const alreadyInEdition = existingUrls.has(normalizeLink(item.link));
    const draft = getDraft(item);

    const card = document.createElement('article');
    card.className = 'queue-item';

    const header = document.createElement('div');
    header.className = 'queue-header';

    const meta = document.createElement('p');
    meta.className = 'meta';
    meta.textContent = `${item.source} · ${formatDate(item.publishedAt)}`;
    header.append(meta);

    if (alreadyInEdition) {
      const badge = document.createElement('span');
      badge.className = 'badge';
      badge.textContent = 'Já na edição';
      header.append(badge);
    } else {
      const toggleLabel = document.createElement('label');
      toggleLabel.className = 'select-toggle';
      const toggle = document.createElement('input');
      toggle.type = 'checkbox';
      toggle.checked = draft.selected;
      toggleLabel.append(toggle, document.createTextNode('Selecionar para a edição'));
      header.append(toggleLabel);

      toggle.addEventListener('change', () => {
        draft.selected = toggle.checked;
        updateSelectionSummary();
      });

      const title = document.createElement('h2');
      title.textContent = item.title;
      const link = document.createElement('a');
      link.href = item.link;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = 'Abrir matéria original →';

      card.append(header, title, link);
      queue.append(card);
      continue;
    }

    const title = document.createElement('h2');
    title.textContent = item.title;
    const link = document.createElement('a');
    link.href = item.link;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    link.textContent = 'Abrir matéria original →';

    card.append(header, title, link);
    queue.append(card);
  }

  updateSelectionSummary();
}

function populateSourceFilter(items) {
  const select = element('source-filter');
  const current = select.value;
  const sources = [...new Set(items.map(item => item.source).filter(Boolean))].sort();
  select.replaceChildren();
  const allOption = document.createElement('option');
  allOption.value = '';
  allOption.textContent = 'Todas';
  select.append(allOption);
  for (const source of sources) {
    const option = document.createElement('option');
    option.value = source;
    option.textContent = source;
    option.selected = source === current;
    select.append(option);
  }
}

async function loadData() {
  const [rssRes, newsRes, pendingRes] = await Promise.all([
    fetch('./data/rss.json'),
    fetch('./data/news.json'),
    fetch('./data/pending.json', { cache: 'no-store' }),
  ]);
  if (!rssRes.ok) throw new Error('Não foi possível ler data/rss.json. Execute npm run collect:rss.');
  if (!newsRes.ok) throw new Error('Não foi possível ler data/news.json.');

  if (!pendingRes.ok) throw new Error('Não foi possível ler data/pending.json.');
  const pending = await pendingRes.json();
  rssItems = await rssRes.json();
  const existingNews = await newsRes.json();
  existingUrls = new Set(existingNews.map(item => normalizeLink(item.url || '')));
  for (const saved of pending) {
    if (existingUrls.has(normalizeLink(saved.url))) continue;
    let item = rssItems.find(entry => normalizeLink(entry.link) === normalizeLink(saved.url));
    if (!item) {
      item = { title: saved.title, source: saved.source, link: saved.url, publishedAt: saved.publishedAt };
      rssItems.push(item);
    }
    Object.assign(getDraft(item), saved, { selected: true });
  }
  populateSourceFilter(rssItems);
  if (!suggestionsInitialized) {
    setStatus(pending.length
      ? 'Escolhas salvas carregadas. Você pode alterá-las e salvar novamente.'
      : 'Selecione notícias ou use o botão de sugestões.');
    suggestionsInitialized = true;
  }
  renderQueue();
}

function applySuggestions() {
  const normalized = rssItems.map(item => ({ ...item, link: normalizeLink(item.link) }));
  const suggestions = suggestNews(normalized, { existingUrls: [...existingUrls] });
  // Mantém escolhas e textos já editados pelo usuário.
  for (const { item, topics, relevance } of suggestions) {
    const original = rssItems.find(entry => normalizeLink(entry.link) === item.link);
    if (!original) continue;
    const draft = getDraft(original);
    if (!draft.selected) {
      draft.selected = true;
      if (!draft.topics.length) draft.topics = topics;
      draft.relevance = relevance;
    }
  }
  setStatus(suggestions.length
    ? `${suggestions.length} sugestão(ões) selecionada(s). Revise as escolhas e salve quando estiver pronto.`
    : 'Nenhuma notícia recente corresponde aos critérios de sugestão.');
}

element('suggest-button').addEventListener('click', () => {
  applySuggestions();
  renderQueue();
});

element('source-filter').addEventListener('change', renderQueue);
element('hide-existing').addEventListener('change', renderQueue);

element('save-button').addEventListener('click', async () => {
  const selected = [...drafts.values()].filter(d => d.selected);
  const button = element('save-button');
  button.disabled = true;
  setStatus('Salvando suas escolhas...');

  try {
    const response = await fetch('./api/pending', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ items: selected }),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Falha ao salvar escolhas.');
    setStatus(`${result.total} escolha(s) salva(s) em data/pending.json. Avise quando quiser preparar a edição.`);
  } catch (error) {
    setStatus(error instanceof Error ? error.message : 'Erro ao salvar.', 'error');
  } finally {
    button.disabled = false;
  }
});

element('prepare-button').addEventListener('click', async () => {
  const button = element('prepare-button');
  button.disabled = true;
  setStatus('Consultando os feeds para as escolhas salvas...');
  try {
    const response = await fetch('./api/drafts/prepare', { method: 'POST' });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Falha na preparação.');
    setStatus(result.briefs === 0 ? 'Salve uma seleção antes de preparar.' :
      result.modelConfigured
        ? result.added + ' rascunho(s) criado(s). Consulte Rascunhos. ' + result.errors.length + ' item(ns) pendente(s).'
        : 'Referências salvas em data/editorial-briefs.json. Sem modelo local configurado, avise o Codex para redigir os rascunhos.');
  } catch (error) {
    setStatus(error.message || 'Falha na preparação.', 'error');
  } finally {
    button.disabled = false;
  }
});

loadData().catch(error => {
  setStatus(error instanceof Error ? error.message : 'Erro ao carregar dados.', 'error');
  element('queue-empty').hidden = false;
});
