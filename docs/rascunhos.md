# Rascunhos editoriais

A curadoria salva as escolhas em data/pending.json. A preparação consulta referências e mantém os rascunhos separados da edição. A notícia só entra em data/news.json após aprovação na página de revisão.

## Uso local

1. Inicie o servidor com npm start e abra http://127.0.0.1:3000/curadoria.html.
2. Salve as escolhas e clique em Preparar escolhas salvas.
3. Abra Rascunhos para revisar o texto quando houver rascunhos disponíveis. Confira a fonte, ajuste os campos e clique em Aprovar para a edição.

Sem um modelo local configurado, a preparação salva referências em data/editorial-briefs.json. Avise o Codex para pesquisar as fontes pendentes e redigir os rascunhos. Não há chamada a uma API paga.

## Redação pelo Codex

As referências de fontes sem permissão registrada precisam de apuração. Registre notas factuais próprias em data/editorial-verified.json, com os campos url (link da notícia selecionada), evidenceUrl (fonte consultada), facts e verified (true após conferência). Execute npm run prepare:briefs novamente.

Prepare data/editorial-output.json como uma lista de objetos com url, summary, topics, region e daily opcional. A URL deve corresponder à referência pronta. Execute npm run import:drafts. Os rascunhos aparecem na página de revisão. O comando preserva rascunhos já existentes para a mesma URL.

## Modelo local opcional

Com Ollama instalado e em execução, informe um modelo já instalado ao iniciar o servidor:

    SEU_CAPITAL_MODEL=nome-do-modelo npm start

A preparação usa apenas o endereço local 127.0.0.1:11434. O modelo precisa caber na memória do computador. Nenhum modelo é instalado ou baixado pelo projeto. O comando npm run generate:drafts também prepara os rascunhos pelo terminal.

Respostas incompletas e falhas ficam pendentes. A revisão humana continua necessária para conferir os fatos e a redação.

## Fontes e permissões

O coletor de trechos consulta apenas o feed da Agência Brasil. A EBC permite uso jornalístico de conteúdo próprio com crédito. Material de agências parceiras exige autorização. Confira a autoria de cada item.

Os trechos de InfoMoney e Money Times não são coletados por esse fluxo sem autorização registrada. O Money Times restringe a reprodução nos seus termos. Para essas notícias, registre fatos verificados em uma fonte autorizada.

- https://agenciabrasil.ebc.com.br/feed/
- https://acessoainformacao.ebc.com.br/perguntas-frequentes
- https://www.moneytimes.com.br/termos-de-uso/

Os arquivos locais de referências e rascunhos ficam fora do Git. Revise a publicação remota separadamente.

## Verificação

Execute npm test e npm run review:editorial. Para ver uma demonstração com dados fictícios, execute npm run demo:drafts. A demonstração usa uma resposta pré-escrita e não altera a edição.
