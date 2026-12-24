# Seu Capital

Portal de curadoria de notícias do mercado financeiro brasileiro e internacional.

O site público é uma página estática com notícias da edição e seleção de temas no navegador. A curadoria e os rascunhos são ferramentas locais.

## Documentação

- [Especificação do MVP](docs/mvp.md)
- [Regras de colaboração](AGENTS.md)

## Estado atual

Versão local com notícias, filtros por tema e preferências salvas no navegador.

## Executar

Requer Node.js. Na pasta do projeto, execute `npm start` e abra http://127.0.0.1:3000.

Execute `npm test` para verificar a seleção de notícias e o coletor RSS. Não há dependências externas.

## Coletor RSS local

Para atualizar a fila local de manchetes sem copiar descrições ou matérias completas nem alterar a edição em `data/news.json`, execute:

```sh
npm run collect:rss
```

O coletor acompanha InfoMoney, Money Times, Agência Brasil (Economia), Banco Central (notícias), CVM (decisões e legislação), Forbes Brasil e Investing.com (geral e cripto). Ele grava somente `title`, `source`, `link` e `publishedAt`, remove duplicatas e ordena das mais recentes para as mais antigas. A coleta preenche `data/rss.json`; as notícias só entram na edição depois da seleção e revisão editorial local.

## Curadoria local

Para revisar as notícias coletadas e adicioná-las manualmente à edição em `data/news.json`:

1. Atualize a fila RSS com `npm run collect:rss`.
2. Inicie o servidor local com `npm start`.
3. Abra http://127.0.0.1:3000/curadoria.html no navegador.
4. Marque as notícias desejadas, escreva o resumo editorial, escolha os temas, defina a relevância (1 a 5) e, se quiser, preencha “No cotidiano”.
5. Clique em **Salvar aprovadas em data/news.json**.

A interface funciona apenas em `127.0.0.1:3000`, preserva os itens já existentes em `data/news.json` e não faz commits nem publicação automática no GitHub.
# Seleção automática na curadoria

A página de curadoria sugere até oito notícias das últimas 24 horas a partir de `data/rss.json`. A seleção usa palavras dos títulos para identificar temas e atribuir relevância, evita links já incluídos e limita a quatro sugestões por fonte.

As sugestões aparecem ao abrir a página. Use **Selecionar sugestões** para solicitá-las novamente. Você pode alterar a seleção, os temas e a relevância. O resumo editorial continua sendo preenchido antes de salvar. O campo “No cotidiano” é opcional.



## Seleção para edição posterior

1. Atualize a fila com `npm run collect:rss`.
2. Inicie o servidor com `npm start` e abra http://127.0.0.1:3000/curadoria.html.
3. Marque as notícias desejadas ou use as sugestões e revise a seleção.
4. Clique em **Salvar minhas escolhas**. A seleção fica em `data/pending.json` e reaparece ao abrir a curadoria.

Salvar escolhas não altera a edição em `data/news.json`. Quando estiver pronto, avise para preparar os resumos e incluir as notícias na edição local. A publicação remota depende do fluxo de hospedagem.

## Referências editoriais

O [manual editorial](docs/manual-editorial.md) orienta os resumos. O banco em `data/editorial-examples.json` contém exemplos fictícios por tipo de notícia. A função `selectEditorialExamples` em `src/editorial-examples.mjs` seleciona referências para uso em rascunhos. A geração automática ainda não está conectada à curadoria.

## Preparação de rascunhos

O fluxo de revisão está em [Rascunhos](http://127.0.0.1:3000/rascunhos.html). Consulte [o guia de operação](docs/rascunhos.md) para usar o Codex ou um modelo local opcional. A aprovação na página atualiza a edição local.

## Preparar publicação no GitHub Pages

O site público usa uma lista explícita de arquivos. `npm run build:pages` monta `dist/` com a página principal, estilos, código de leitura, imagens e `data/news.json`. As páginas `curadoria.html` e `rascunhos.html`, o servidor local e os arquivos `data/pending.json` e `data/rss.json` ficam fora do artefato.

O workflow `.github/workflows/pages.yml` publica `dist/` quando há push para `main` ou quando iniciado manualmente. Na primeira publicação, configure **Settings → Pages → Build and deployment → Source: GitHub Actions** no repositório.
