// Review prompts for editorial copy. Matches require context and human review.
const patterns = [
  /\bnao (?:e|se trata de) .{1,60} (?:e|mas de)\b/g,
  /\bmais do que\b/g, /\bvai muito alem\b/g, /\bo verdadeiro significado\b/g,
  /\bseja .{1,45} ou\b/g, /\bimagine um mundo\b/g,
  /\b(?:crucial|fundamental|essencial|estrategic|transformador|inovador|disruptiv|robust|dinamic|abrangent|holistic|multifacetad|intrinsec|promissor)\w*\b/g,
  /\b(?:potencializ|impulsion|catalis|foment|otimiz|capacit|desvend|mergulh|explor|naveg|alavanc|imprescindiv)\w*\b/g,
  /\b(?:jornada|ecossistema|panorama|alicerce|pilar|ponte|catalisador|bussola|mosaico|tapeçaria|tapecaria|marco|revolucionar)\w*\b/g,
  /\b(?:romper barreiras|destravar o potencial|tracar um caminho|construir uma ponte|lancar luz sobre|virar a chave|sair da zona de conforto)\b/g,
  /\b(?:no mundo atual|em um cenario|na era digital|em um mundo em constante evolucao|diante desse cenario|nesse contexto|vale destacar que|e importante ressaltar que|cabe destacar que|de suma importancia|desempenha um papel fundamental|abre um leque de possibilidades|traz a tona|faz toda a diferenca|a chave para o sucesso)\b/g,
  /\b(?:alem disso|ademais|outrossim|nesse sentido|dessa forma|sendo assim|portanto|contudo|entretanto|consequentemente|em contrapartida|por outro lado|em ultima analise|em suma|em sintese)\b/g,
  /\b(?:realizar a implementacao|fazer uso de|no que diz respeito a|no ambito de|em termos de|abordagem abrangente e integrada|solucoes personalizadas e eficazes|resultados significativos|beneficios tangiveis|melhores praticas)\b/g,
  /\b(?:otima pergunta|excelente ponto|com certeza|fico feliz em ajudar|especialistas afirmam)\b/g,
  /\b(?:delve into|tapestry|realm|landscape|leverage|unlock|embark on|unleash|foster|robust|seamless|pivotal|crucial|nuanced|game.changer|in today.s fast.paced world|it.s important to note|a testament to|at its core|the ever.evolving landscape|not just|navigate the complexities|a multifaceted approach)\b/g,
];

export function reviewEditorialStyle(value) {
  const normalized = String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  // Preserve factual dates and place names such as Nova Ponte.
  const copy = normalized.replace(/\bnova ponte\b/g, 'nome de lugar')
    .replace(/\b(?:de|em|para|ate) marco\b/g, 'data');
  return [...new Set(patterns.flatMap(pattern => [...copy.matchAll(pattern)].map(match => match[0])))];
}
