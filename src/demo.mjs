// Exemplos fictícios. Os horários relativos servem apenas à demonstração.
export function demoNews(now = new Date()) {
  const entries = [
    ['juros', 'Mercado acompanha perspectivas para os juros', 'Economistas revisam projeções para a trajetória dos juros no Brasil.', 'Mudanças nos juros podem afetar o crédito e a renda fixa.', ['economia', 'renda-fixa'], 5, 1],
    ['acoes', 'Balanços corporativos entram no radar dos investidores', 'Empresas apresentam seus resultados e expectativas para o próximo período.', 'Margens e receitas ajudam a avaliar o desempenho das companhias.', ['acoes', 'empresas'], 4, 3],
    ['exterior', 'Bolsas internacionais aguardam novos indicadores', 'Investidores acompanham dados de atividade nas principais economias.', 'Os dados podem influenciar a disposição global para assumir riscos.', ['exterior', 'economia'], 3, 5],
    ['cripto', 'Mercado de criptoativos acompanha movimento de liquidez', 'Os ativos digitais oscilam com as condições financeiras globais.', 'A liquidez pode influenciar a volatilidade dos criptoativos.', ['cripto'], 2, 7]
  ];
  return entries.map(([id, title, summary, impact, topics, relevance, hours]) => ({
    id, title, summary, impact, topics, relevance,
    source: 'Exemplo fictício', publishedAt: new Date(now.getTime() - hours * 3600000).toISOString()
  }));
}
