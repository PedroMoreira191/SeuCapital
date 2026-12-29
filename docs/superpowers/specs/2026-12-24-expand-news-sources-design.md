# Design: ampliar fontes do Seu Capital

## Intenção

Ampliar a fila de notícias para cobrir mais temas financeiros e econômicos, mantendo a escolha e a publicação das matérias sob curadoria manual.

## Escopo do piloto

Manter InfoMoney, Money Times e Agência Brasil e acrescentar seis feeds:

- Banco Central: notícias e notas gerais (`sitefeeds/noticias`).
- CVM: decisões do colegiado e legislação (`decisoes.xml`, `legislacao.xml`).
- Forbes Brasil: feed geral.
- Investing.com: notícias gerais e notícias de cripto (`news.rss`, `news_301.rss`).

O coletor guarda somente título, fonte, link e data. Não usa descrições ou texto integral. A página de curadoria continua sendo o lugar de selecionar matérias; o RSS ampliado não publica nada automaticamente. A edição pública permanece estática e só muda quando matérias são aprovadas localmente e a atualização é enviada ao GitHub.

## Fora do piloto

- Feed da B3: o endpoint encontrado é de suporte técnico a sistemas de negociação e contém comunicados antigos, então não amplia a cobertura editorial pretendida.
- IBGE: não foi possível confirmar um feed utilizável para a editoria econômica nesta pesquisa.
- Outros feeds da Investing.com, automação de resumos e mudança na seleção da página pública.

## Abordagens consideradas

1. Só fontes oficiais: BC e CVM. Maior proporção de dados primários, com menos notícias de negócios e setores.
2. Só veículos: Forbes e Investing.com. Mais variedade editorial, com mais itens fora do foco para filtrar.
3. **Piloto misto, escolhido:** fontes oficiais para decisões e dados econômicos, mais Forbes e Investing.com para negócios, mercados e cripto. Equilibra variedade com informação primária e permite medir ruído antes de adicionar novos feeds.

## Comportamento e validação

- Falha em um feed não interrompe a coleta dos demais.
- Duplicatas são removidas por URL normalizada e pela regra atual de título/fonte.
- As matérias permanecem na fila de curadoria, sujeitas a relevância e revisão editorial antes da edição.
- Testes usam respostas RSS/Atom simuladas e cobrem parsing dos feeds adicionados, deduplicação e falha parcial.
- A verificação manual confirma que cada URL responde com XML/Atom válido e títulos recentes.

## Fontes consultadas

- Banco Central: <https://www.bcb.gov.br/acessoinformacao/rss>
- CVM: <https://conteudo.cvm.gov.br/cvm_institucional/feed.html>
- Forbes Brasil: <https://forbes.com.br/faq/> e <https://forbes.com.br/feed/>
- Investing.com: <https://br.investing.com/webmaster-tools/rss>
