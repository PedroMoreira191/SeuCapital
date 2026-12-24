# Expandir fontes RSS Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Ampliar a fila local do Seu Capital com fontes oficiais e veículos de negócios, sem publicar automaticamente.

**Architecture:** Acrescentar seis URLs ao array `DEFAULT_SOURCES` em `src/rss.mjs`, usando o parser RSS/Atom e a coleta tolerante a falhas existentes. Testes simulados cobrem configuração, Atom e duplicatas; documentação explica quais feeds entram na fila.

**Tech Stack:** JavaScript ES modules, Node.js built-ins e `node:test`; sem dependências novas.

**Spec:** `docs/superpowers/specs/2026-12-24-expand-news-sources-design.md`

## Global Constraints

- Cada item coletado contém somente `title`, `source`, `link` e `publishedAt`.
- A curadoria continua manual e a coleta não modifica `data/news.json`.
- Um feed indisponível não interrompe as demais fontes.
- Manter o projeto sem dependências externas.

## Review Focus

- Atom do BC usa `<link href>` e `<published>`; testar extração de título, URL e data sem descrição.
- A notícia pode aparecer no feed geral e no feed cripto do Investing; testar deduplicação por URL entre esses feeds.
- Uma fonte pode retornar HTTP 200 com XML vazio; manter a proteção já testada contra sobrescrever uma fila anterior.
- Uma fonte pode falhar durante coleta paralela; preservar itens das outras, coberto pelo teste existente de falha parcial.
- Nomes e URLs dos seis feeds precisam corresponder ao escopo aprovado; testar o array de fontes por igualdade.

---

### Task 1: Adicionar feeds aprovados e testes de parsing

**Files:**
- Modify: `src/rss.mjs`
- Modify: `tests/rss.test.mjs`

**Interfaces:**
- Consumes: `DEFAULT_SOURCES`, `parseRssFeed`, `collectRss` e `deduplicateItems` existentes.
- Produces: seis novas entradas em `DEFAULT_SOURCES`; nenhuma mudança na forma dos itens.

- [ ] **Step 1: Escrever testes que falham para os feeds aprovados**

Adicionar teste que compara as seis novas entradas com estes pares exatos de nome e URL:

```text
Banco Central — Notícias | https://www.bcb.gov.br/api/feed/sitebcb/sitefeeds/noticias
CVM — Decisões | https://conteudo.cvm.gov.br/cvm_institucional/feed/decisoes.xml
CVM — Legislação | https://conteudo.cvm.gov.br/cvm_institucional/feed/legislacao.xml
Forbes Brasil | https://forbes.com.br/feed/
Investing.com | https://br.investing.com/rss/news.rss
Investing.com — Cripto | https://br.investing.com/rss/news_301.rss
```

Adicionar teste de Atom com `<entry>`, `<link href="…"/>`, `<published>…</published>` e `<summary>`; esperar apenas os quatro campos públicos e data ISO. Adicionar teste de dois feeds Investing com a mesma URL normalizada e esperar um item.

- [ ] **Step 2: Rodar os testes novos e confirmar falha**

Run: `node --test tests/rss.test.mjs`
Expected: FAIL porque as seis fontes ainda não estão configuradas e as regressões novas não passam.

- [ ] **Step 3: Implementar as seis entradas em `DEFAULT_SOURCES`**

Inserir os feeds após as três fontes atuais. Não mudar o parser, o formato dos itens nem a política de deduplicação.

- [ ] **Step 4: Rodar os testes RSS e confirmar sucesso**

Run: `node --test tests/rss.test.mjs`
Expected: PASS, incluindo parsing RSS/Atom, deduplicação e tolerância a falhas.

### Task 2: Atualizar documentação e verificar coleta ao vivo

**Files:**
- Modify: `README.md`
- Modify: `docs/mvp.md`
- Local ignored output: `data/rss.json`

**Interfaces:**
- Consumes: o comando existente `npm run collect:rss`.
- Produces: documentação da lista ativa e resultado local da coleta, sem alterar a edição publicada.

- [ ] **Step 1: Atualizar a lista de fontes ativas**

No README, listar as fontes e os temas cobertos e esclarecer que a fila é local e exige seleção editorial antes de atualizar `data/news.json`. Em `docs/mvp.md`, distinguir fontes já integradas das fontes futuras ainda em avaliação.

- [ ] **Step 2: Rodar toda a suíte**

Run: `npm test`
Expected: todos os testes passam.

- [ ] **Step 3: Executar coleta ao vivo**

Run: `npm run collect:rss`
Expected: `data/rss.json` recebe itens de feeds funcionais; falhas individuais aparecem em `errors`; a edição em `data/news.json` permanece intacta.

- [ ] **Step 4: Revisar diversidade e ruído do lote**

Inspecionar quantidade por fonte, horários, itens repetidos e exemplos de títulos de cripto, economia, regulação e negócios. Registrar falhas de endpoint sem removê-los silenciosamente.
