import { TOPICS } from './curation.mjs';
import { reviewEditorialStyle } from './editorial-style.mjs';

const status = document.getElementById('draft-status');
const list = document.getElementById('drafts');
const briefs = document.getElementById('briefs');

function node(tag, text) {
  const element = document.createElement(tag);
  if (text) element.textContent = text;
  return element;
}

async function request(path, data) {
  const response = await fetch('./api/drafts' + path, data ? {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(data),
  } : { cache: 'no-store' });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'Falha na revisão.');
  return result;
}

function field(form, label, value, multiline = false) {
  const wrapper = node('label', label);
  const input = node(multiline ? 'textarea' : 'input');
  if (multiline) input.rows = label === 'Resumo' ? 5 : 2;
  input.value = value || '';
  wrapper.append(input);
  form.append(wrapper);
  return input;
}

function renderDraft(draft) {
  const form = node('form');
  form.append(node('h2', draft.title));
  const published = new Date(draft.publishedAt);
  if (!Number.isNaN(published.getTime())) {
    form.append(node('p', 'Publicado na fonte em ' + new Intl.DateTimeFormat('pt-BR', {
      dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Sao_Paulo',
    }).format(published)));
  }
  if (draft.storyGroup) form.append(node('p', 'Cobertura agrupada · ' + draft.storyGroup));
  const source = node('a', 'Consultar fonte · ' + draft.source);
  source.href = draft.url;
  source.target = '_blank';
  source.rel = 'noopener noreferrer';
  form.append(source);
  if (draft.evidenceUrl?.startsWith('https://') && draft.evidenceUrl !== draft.url) {
    const evidence = node('a', 'Consultar fonte dos fatos');
    evidence.href = draft.evidenceUrl;
    evidence.target = '_blank';
    evidence.rel = 'noopener noreferrer';
    form.append(evidence);
  }
  const title = field(form, 'Título', draft.title);
  const summary = field(form, 'Resumo', draft.summary, true);
  const daily = field(form, 'No cotidiano (opcional)', draft.daily, true);
  const topics = node('fieldset');
  topics.append(node('legend', 'Temas'));
  for (const [value, label] of Object.entries(TOPICS)) {
    const wrapper = node('label');
    const input = node('input');
    input.type = 'checkbox';
    input.value = value;
    input.checked = draft.topics.includes(value);
    wrapper.append(input, document.createTextNode(' ' + label));
    topics.append(wrapper);
  }
  form.append(topics);
  const regionLabel = node('label', 'Região');
  const region = node('select');
  for (const [value, label] of [['', 'Sem classificação'], ['brasil', 'Brasil'], ['exterior', 'Exterior']]) {
    const option = node('option', label);
    option.value = value;
    option.selected = draft.region === value;
    region.append(option);
  }
  regionLabel.append(region);
  form.append(regionLabel);
  const relevanceLabel = node('label', 'Relevância');
  const relevance = node('select');
  for (let n = 1; n <= 5; n++) {
    const option = node('option', String(n));
    option.value = String(n);
    option.selected = draft.relevance === n;
    relevance.append(option);
  }
  relevanceLabel.append(relevance);
  form.append(relevanceLabel);
  const warning = node('p');
  warning.className = 'warning';
  const check = () => {
    const flags = reviewEditorialStyle([title.value, summary.value, daily.value].join(' '));
    warning.textContent = flags.length ? 'Revisar expressões · ' + flags.join(', ') : 'Confira os fatos na matéria original.';
  };
  form.addEventListener('input', check);
  check();
  form.append(warning);
  const buttons = node('div');
  buttons.className = 'buttons';
  const save = node('button', 'Salvar revisão');
  const publish = node('button', 'Aprovar para a edição');
  save.type = publish.type = 'button';
  buttons.append(save, publish);
  form.append(buttons);
  form.addEventListener('submit', event => event.preventDefault());
  const submit = async action => {
    save.disabled = publish.disabled = true;
    try {
      const result = await request('/' + action, {
        url: draft.url, title: title.value, summary: summary.value, daily: daily.value,
        topics: [...topics.querySelectorAll('input:checked')].map(input => input.value),
        region: region.value, relevance: Number(relevance.value),
      });
      status.textContent = action === 'publish' ? 'Notícia adicionada à edição local.' : 'Revisão salva.';
      if (action === 'publish') await load(false);
      else check();
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = publish.disabled = false;
    }
  };
  save.addEventListener('click', () => submit('save'));
  publish.addEventListener('click', () => submit('publish'));
  return form;
}

async function load(showStatus = true) {
  const result = await request('');
  list.replaceChildren(...result.drafts.map(renderDraft));
  briefs.replaceChildren();
  const pending = result.briefs.filter(brief => !result.drafts.some(draft => draft.url === brief.url));
  if (pending.length) {
    briefs.append(node('p', 'Referências sem rascunho'));
    for (const brief of pending) briefs.append(node('p', brief.title + ' · ' +
      (brief.status === 'ready' ? 'Referência disponível para redação.' : brief.reason)));
  }
  if (showStatus) status.textContent = result.drafts.length + ' rascunho(s) para revisão.';
}
load().catch(error => { status.textContent = error.message; });
