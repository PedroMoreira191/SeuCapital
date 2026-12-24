import { buildEdition } from './news.mjs';

const topics = { acoes: 'Ações', cripto: 'Cripto', 'renda-fixa': 'Renda fixa', economia: 'Economia', empresas: 'Empresas', exterior: 'Exterior' };
const element = id => document.getElementById(id);
let articles = [];
let selected = [];
try {
  const stored = JSON.parse(localStorage.getItem('seu-capital-topics') || '[]');
  if (Array.isArray(stored)) selected = stored.filter(topic => Object.hasOwn(topics, topic));
} catch { /* Preferências indisponíveis */ }

element('date').textContent = new Intl.DateTimeFormat('pt-BR', {
  dateStyle: 'long', timeZone: 'America/Sao_Paulo',
}).format(new Date());

for (const [value, label] of Object.entries(topics)) {
  const wrapper = document.createElement('label');
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.value = value;
  input.checked = selected.includes(value);
  wrapper.append(input, document.createTextNode(' ' + label));
  element('topics').append(wrapper);
  input.addEventListener('change', () => {
    selected = [...element('topics').querySelectorAll('input:checked')].map(item => item.value);
    try {
      localStorage.setItem('seu-capital-topics', JSON.stringify(selected));
      element('saved').textContent = 'Preferências salvas neste navegador.';
    } catch {
      element('saved').textContent = 'Não foi possível salvar as preferências neste navegador.';
    }
    render();
  });
}

function textElement(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

function story(item, { lead = false, brief = false } = {}) {
  const card = document.createElement('article');
  card.className = lead ? 'featured-story' : brief ? 'brief-story' : 'edition-story';
  const copy = document.createElement('div');
  copy.className = 'story-copy';
  const label = item.topics?.map(topic => topics[topic]).filter(Boolean).join(' · ');
  copy.append(textElement('p', [label, item.source].filter(Boolean).join(' | '), 'meta'));
  const heading = document.createElement('h3');
  const link = document.createElement('a');
  link.href = item.url;
  link.textContent = item.title;
  heading.append(link);
  copy.append(heading);
  if (!brief) copy.append(textElement('p', item.summary, 'story-summary'));
  if (!brief && item.daily) copy.append(textElement('p', 'No cotidiano · ' + item.daily, 'daily'));
  if (item.coverage?.length) {
    const related = document.createElement('p');
    related.className = 'coverage';
    related.append(document.createTextNode('Também sobre o assunto · '));
    item.coverage.forEach((entry, index) => {
      if (index) related.append(document.createTextNode(' · '));
      const relatedLink = document.createElement('a');
      relatedLink.href = entry.url;
      relatedLink.textContent = entry.source;
      related.append(relatedLink);
    });
    copy.append(related);
  }
  card.append(copy);
  if (lead && typeof item.image?.src === 'string' && item.image.src.startsWith('./assets/') &&
      item.image.sourceUrl?.startsWith('https://') && item.image.licenseUrl?.startsWith('https://')) {
    const figure = document.createElement('figure');
    const image = document.createElement('img');
    image.src = item.image.src;
    image.alt = item.image.alt || '';
    image.fetchPriority = 'high';
    image.addEventListener('error', () => {
      figure.remove();
      card.classList.remove('with-photo');
    }, { once: true });
    const caption = document.createElement('figcaption');
    caption.append(document.createTextNode((item.image.caption || '') + ' · '));
    for (const [index, [label, url]] of [[item.image.credit, item.image.sourceUrl], [item.image.license, item.image.licenseUrl]].entries()) {
      if (index) caption.append(document.createTextNode(' · '));
      const credit = document.createElement('a');
      credit.href = url;
      credit.textContent = label;
      caption.append(credit);
    }
    figure.append(image, caption);
    card.append(figure);
    card.classList.add('with-photo');
  }
  return card;
}

function section(title, className, items, options = {}) {
  const section = document.createElement('section');
  section.className = className;
  section.append(textElement('h2', title, 'section-heading'));
  const list = document.createElement('div');
  list.className = 'section-stories';
  items.forEach(item => list.append(story(item, options)));
  section.append(list);
  return section;
}

function render() {
  const route = location.hash.slice(1) || 'inicio';
  const home = route === 'inicio' || !['brasil', 'mundo', 'para-voce', ...Object.keys(topics)].includes(route);
  const personal = route === 'para-voce';
  const edition = buildEdition(articles);
  element('heading').classList.toggle('visually-hidden', home);
  element('heading').textContent = home ? 'Edição do mercado' : personal ? 'Para você' :
    route === 'brasil' ? 'Brasil' : route === 'mundo' ? 'Mundo' : topics[route];
  element('intro').hidden = !personal;
  element('intro').textContent = 'Acompanhe as notícias dos temas que escolher.';
  element('preferences').hidden = !personal;
  element('invite').hidden = !home;
  document.querySelectorAll('nav a').forEach(link => {
    if (link.hash === (home ? '#inicio' : '#' + route)) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  const news = element('news');
  news.replaceChildren();
  let count = 0;
  if (home && edition.highlights.length) {
    const highlights = document.createElement('section');
    highlights.className = 'highlights';
    highlights.append(textElement('h2', 'Destaques', 'section-heading'));
    const layout = document.createElement('div');
    layout.className = 'highlights-layout';
    layout.append(story(edition.highlights[0], { lead: true }));
    const secondary = document.createElement('div');
    secondary.className = 'secondary-highlights';
    edition.highlights.slice(1).forEach(item => secondary.append(story(item, { brief: true })));
    layout.append(secondary);
    highlights.append(layout);
    news.append(highlights);
    count += edition.highlights.length;
    for (const [title, className, items] of [
      ['Principais notícias', 'top-stories', edition.top],
      ['Brasil', 'regional-stories', edition.brasil],
      ['Mundo', 'regional-stories', edition.exterior],
    ]) {
      if (!items.length) continue;
      news.append(section(title, className, items, { brief: true }));
      count += items.length;
    }
  } else if (!home) {
    const items = edition.all.filter(item => personal
      ? selected.some(topic => item.topics?.includes(topic))
      : route === 'brasil' || route === 'mundo'
        ? item.region === (route === 'mundo' ? 'exterior' : 'brasil')
        : item.topics?.includes(route));
    items.forEach(item => news.append(story(item)));
    count = items.length;
  }
  element('empty').hidden = count > 0;
  element('empty').textContent = personal && !selected.length
    ? 'Selecione seus temas para ver as notícias.'
    : 'Nenhuma notícia das últimas 24 horas nesta seção.';
}

addEventListener('hashchange', render);
try {
  const response = await fetch('./data/news.json');
  if (!response.ok) throw new Error('Falha ao carregar a edição');
  articles = await response.json();
  render();
} catch {
  element('empty').hidden = false;
  element('empty').textContent = 'Não foi possível carregar esta edição. Recarregue a página para tentar novamente.';
}
