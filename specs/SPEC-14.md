# SPEC-14: Agenda mensal com marca nos dias com evento

**Issue:** #14 · **PRD:** F3, F11 · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
O painel Agenda no carrossel da página inicial ainda exibe um placeholder ("Em construção." em `src/app/panels.tsx`). Pela funcionalidade F3 do PRD, o skopia precisa de um calendário mensal somente leitura com marca nos dias que têm evento, alimentado pela API v1 do kairo (`/api/v1/eventos`) via servidor (ADR 0006). O painel também precisa seguir o runtime de atualização no navegador com cache de leitura (F11, ADR 0004), o padrão de erros de integração (ADR 0007) e o layout de paisagem em 667 x 375 px sem rolagem interna (`docs/design.md`).

## Objetivo
O painel Agenda passa a exibir um calendário mensal navegável com marca nos dias que têm evento e a lista dos eventos do dia selecionado, lidos da API v1 do kairo pelo servidor e atualizados pelo runtime do navegador.

## Comportamento esperado
1. **Abertura do painel:**
   - Exibe o mês atual no fuso `America/Sao_Paulo`, com o dia de hoje selecionado por padrão.
   - O navegador consulta `GET /api/agenda?start=<AAAA-MM-01>&end=<AAAA-MM-DD>` para o mês exibido.
   - Enquanto não há dados (sem cache), a barra de status mostra `Carregando…`. Com cache de leitura no navegador, exibe o dado salvo imediatamente enquanto atualiza em segundo plano (F11).
2. **Grade mensal:**
   - Cabeçalho com o nome do mês e o ano (ex.: `Novembro 2026`) e três botões de navegação: mês anterior (`‹`), `Hoje` e próximo mês (`›`).
   - O botão `Hoje` fica desabilitado quando o mês exibido já é o mês atual e o dia selecionado já é hoje; ao ser tocado em qualquer outra situação, volta para o mês atual e seleciona hoje.
   - Grade de 7 colunas (`D`, `S`, `T`, `Q`, `Q`, `S`, `S`, de domingo a sábado) e 5 ou 6 linhas conforme o mês. Células antes do dia 1 e após o último dia ficam vazias, sem botão e sem marca.
   - Cada dia do mês é um botão com alvo mínimo de 44 px (ou área de toque confortável dentro da grade compacta respeitando `docs/design.md`), indicando visualmente:
     - **Dia com evento:** ponto/marca em `--accent` (ou `--primary-foreground`/`--foreground` quando selecionado) se existir ao menos um evento ativo (`deletedAt === null`) cujo intervalo inclua aquele dia.
     - **Dia selecionado:** destaque de seleção (`bg-muted` com borda/texto em `--accent` ou equivalente do `docs/design.md`).
     - **Dia de hoje:** indicação visual diferenciada mesmo quando outro dia está selecionado.
3. **Eventos multi-dia e casos de borda:**
   - Um evento com `startDate <= dia <= endDate` (inclusivo nas duas pontas) marca todos os dias do intervalo que pertencem ao mês exibido e aparece na lista ao selecionar qualquer um desses dias.
   - Se um evento vier com `endDate < startDate`, considera apenas `startDate` para marcação e listagem.
4. **Lista de eventos do dia selecionado (segunda coluna):**
   - Cabeçalho com a data do dia selecionado (ex.: `Hoje · 26/11` quando for hoje, ou `28/11` / dia da semana abreviado e `DD/MM`).
   - Eventos do dia ordenados por: primeiro `allDay === true` (em ordem alfabética de `title`), depois eventos com horário ordenados por `startTime` crescente (`null` por último), com desempate por `title` e `id`.
   - Cada item mostra o horário em `font-mono tabular-nums` (`Dia inteiro` se `allDay`, `HH:MM–HH:MM` se tiver `startTime` e `endTime`, ou `HH:MM` se tiver só `startTime`) e o `title` em uma linha com truncamento se exceder a largura.
   - Para evitar rolagem interna da tela quando um dia tem muitos eventos, a lista exibe até 4 itens por página, com controles de paginação (`‹` / `›` e `1 de N`) quando houver mais de 4 eventos no dia.
   - Quando o dia selecionado não tem eventos, exibe `Nenhum evento neste dia.` em `--muted-foreground`.
5. **Navegação entre meses:**
   - Ao tocar em `‹` (mês anterior) ou `›` (próximo mês), o mês exibido muda e o painel assina a fonte correspondente àquele `AAAA-MM`.
   - Ao navegar para o mês atual pelas setas, o dia selecionado passa a ser hoje; ao navegar para qualquer outro mês, o dia selecionado passa a ser o dia `1` daquele mês.
6. **Endpoint `GET /api/agenda`:**
   - Protegido por sessão (`requireSession()`): sem sessão retorna `401` `{ "error": "unauthorized" }` com `Cache-Control: no-store`.
   - Aceita `start` e `end` (`AAAA-MM-DD`). Se ambos forem omitidos, usa o 1º e o último dia do mês atual em `America/Sao_Paulo`.
   - Se apenas um for enviado, se o formato/data for inválido (ex.: `2026-02-30`), se `end < start` ou se o intervalo exceder 366 dias, retorna `400` `{ "error": "invalid_request" }` com `Cache-Control: no-store`.
   - Chama `kairoClient.listEvents({ start, end }, { signal })`, descarta eventos com `deletedAt !== null` e devolve `200` `{ events: AgendaEvent[], syncedAt }` com `Cache-Control: no-store`.
   - Erros do kairo seguem a tabela do ADR 0007 (`403 kairo_unauthorized`, `503 kairo_not_configured`, `429 kairo_rate_limited`, `502 kairo_unavailable`, `502 kairo_invalid_response`, `500 internal`).
7. **Estados de erro e barra de status (F11 / ADR 0007):**
   - Rodapé com `SourceStatus` e, em falha, mensagem e ação:
     - `401 unauthorized` → `Sessão encerrada.` + link `Entrar` (`/login`)
     - `403 kairo_unauthorized` → `Token do kairo recusado.` + botão `Tentar de novo`
     - `503 kairo_not_configured` → `Kairo não configurado.` + botão `Tentar de novo`
     - `429 kairo_rate_limited` → `Limite do kairo atingido.` (sem botão)
     - `502 kairo_unavailable` → `O kairo não respondeu.` + botão `Tentar de novo`
     - `502 kairo_invalid_response` → `Resposta inesperada do kairo.` + botão `Tentar de novo`

## Telas
### agenda
**Rota:** `/` (painel `Agenda` no carrossel)

**O que aparece:**
- Coluna esquerda: cabeçalho do mês (`Novembro 2026`), botões `‹`, `Hoje`, `›`, cabeçalho dos dias da semana (`D S T Q Q S S`) e grade mensal com os dias do mês e marca nos dias que têm evento.
- Coluna direita: data do dia selecionado, lista paginada de eventos do dia (horário em fonte mono + título) ou mensagem de dia vazio.
- Rodapé: `SourceStatus` (estado da atualização no runtime) e, quando houver falha, mensagem de erro em `--destructive` e ação (`Entrar` ou `Tentar de novo`).

**Ações:**
- Tocar em um dia do mês → seleciona o dia e atualiza a lista de eventos da coluna direita (voltando para a página 1 da lista).
- Tocar em `‹` ou `›` → muda para o mês anterior ou próximo, busca/exibe os eventos daquele mês e seleciona o dia `1` (ou hoje, se voltar ao mês atual).
- Tocar em `Hoje` → volta ao mês atual e seleciona o dia de hoje.
- Tocar em `‹` / `›` da lista de eventos (quando > 4 eventos no dia) → muda a página da lista do dia selecionado.
- Tocar em `Tentar de novo` (em erro recuperável) → dispara nova busca da fonte do mês exibido.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Mês atual com eventos em vários dias (incluindo hoje e evento multi-dia) | sim |
| vazio | Mês sem eventos retornados pelo kairo | sim |
| erro | Kairo responde 503 ou 502 na busca inicial sem cache | sim |
| carregando | Busca inicial em andamento antes da resposta do servidor | não — dura menos que a captura |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `GET /api/agenda` sem sessão responde `401` `{ "error": "unauthorized" }` com `Cache-Control: no-store`. | unitário + e2e |
| CA2 | `GET /api/agenda` sem query busca o mês atual em `America/Sao_Paulo`, descarta itens com `deletedAt !== null` e retorna `{ events, syncedAt }`; com `start` e `end` válidos repassa o intervalo a `listEvents`. | unitário |
| CA3 | `GET /api/agenda` com `start`/`end` malformados, data inexistente, `end < start` ou intervalo > 366 dias responde `400` `{ "error": "invalid_request" }`. | unitário |
| CA4 | `GET /api/agenda` mapeia falhas do `KairoError` para os status e códigos do ADR 0007 (`403 kairo_unauthorized`, `503 kairo_not_configured`, `429 kairo_rate_limited`, `502 kairo_unavailable`, `502 kairo_invalid_response`). | unitário |
| CA5 | A lógica pura da agenda gera a grade mensal correta (incluindo fevereiro bissexto e meses de 5 e 6 semanas), marca dias de eventos de 1 dia e multi-dia (`startDate <= dia <= endDate`, inclusivo) e trata `endDate < startDate` considerando só `startDate`. | unitário |
| CA6 | A ordenação de eventos do dia coloca `allDay: true` primeiro (por título), depois eventos com horário por `startTime` crescente (`null` por último), e a paginação limita a 4 itens por página. | unitário |
| CA7 | No painel Agenda em 667 x 375 px, o mês atual abre com hoje selecionado, os dias com evento exibem marca, e a coluna da direita lista os eventos do dia selecionado sem rolagem interna da tela. | e2e |
| CA8 | Tocar em outro dia atualiza a lista de eventos; dias sem evento mostram `Nenhum evento neste dia.`; títulos com HTML/script (ex.: `<script>alert(1)</script>`) aparecem como texto literal sem execução. | e2e |
| CA9 | Tocar em `›` / `‹` navega para o próximo mês / mês anterior, busca os eventos do mês na API e atualiza a grade; tocar em `Hoje` retorna ao mês atual selecionando hoje. | e2e |
| CA10 | Com `cache: true` e `refreshPolicies.agenda` (5 min / 15 min), uma falha do kairo após carga prévia mantém os dados em cache visíveis e exibe estado `Desatualizado`/`Erro`; sem cache, exibe a mensagem de erro correspondente (`Token do kairo recusado.`, `O kairo não respondeu.`, `Limite do kairo atingido.` sem botão, ou `Sessão encerrada.` com link `Entrar`). | e2e |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o skopia tem usuário único e `/api/agenda` não recebe ID de recurso; duplo envio — o painel Agenda é somente leitura, sem criação ou alteração de dados.

## Fora de escopo
- Criar, editar ou excluir eventos pelo skopia (PRD "Fora de escopo").
- Visualização semanal, diária ou agenda do painel Hoje (fica para a issue #13).
- Exibição de descrições longas ou links externos de eventos dentro do painel.

## Desenho técnico
**Arquivos e módulos:**
- `src/app/api/agenda/route.ts` — route handler `GET /api/agenda` com `requireSession()`, validação de `KairoDateRange` e mapeamento de erros do ADR 0007.
- `src/app/api/agenda/route.test.ts` — testes unitários do route handler.
- `src/lib/agenda/types.ts` — tipos `AgendaEvent` e `AgendaResponse`.
- `src/lib/agenda/calendar.ts` — funções puras: `monthRange(month)`, `shiftMonth(month, delta)`, `monthGrid(month)`, `eventsForDay(events, date)`, `daysWithEvents(events, month)`, `paginateDayEvents(events, page)` e formatação de horário/cabeçalho em `America/Sao_Paulo`.
- `src/lib/agenda/calendar.test.ts` — testes unitários das regras puras e casos de borda.
- `src/lib/agenda/fetch-agenda.ts` — busca de `GET /api/agenda` traduzindo `401`/`403` em `AgendaUnauthorizedError` (`session` | `integration`) e demais falhas em `AgendaFetchError` (ADR 0007).
- `src/lib/agenda/fetch-agenda.test.ts` — testes unitários do fetcher.
- `src/lib/agenda/source.ts` — `getAgendaSource(month)` usando `defineSource` com `key: "agenda-<AAAA-MM>"`, `refreshPolicies.agenda` (5 min / 15 min) e `cache: true`, memoizado em `Map` no módulo.
- `src/components/agenda/agenda-panel.tsx` — componente cliente do painel Agenda com grade mensal, lista paginada do dia selecionado, navegação de meses e rodapé com `SourceStatus` e tratamento de falhas.
- `src/app/panels.tsx` — substituir `<SamplePanel title="Agenda" />` por `<AgendaPanel />`.
- `e2e/fake-kairo.ts` e `e2e/kairo.ts` — suporte a `GET /api/v1/eventos`, `eventsStatus` e helper `kairoEvent`.
- `e2e/agenda.spec.ts` — testes ponta a ponta do painel Agenda em 667 x 375 px (e alimentação de `make screenshots` quando o alvo estiver disponível).

**Dados:** nenhuma alteração de banco de dados.

**Interfaces:**
- `GET /api/agenda?start=AAAA-MM-DD&end=AAAA-MM-DD` → `200 { events: AgendaEvent[], syncedAt: string }` ou `{ error: string }` (`400`, `401`, `403`, `429`, `502`, `503`, `500`).
- `AgendaEvent`: `{ id, title, allDay, startDate, startTime, endDate, endTime }`.
- `getAgendaSource(month: string): Source<AgendaResponse>`.

**Decisões:**
- Exibição dos eventos do dia em duas colunas (grade mensal ao lado da lista de eventos do dia selecionado, iniciando em hoje) — o painel precisa caber em 667 x 375 px com leitura de relance e sem rolagem da tela (`docs/prd.md` RNF Tela; `docs/design.md`) (recomendação da triagem). Alternativa descartada: exibir títulos de eventos dentro das células da grade mensal, o que não cabe na altura de 375 px.
- Navegação de meses e consulta ao servidor via `GET /api/agenda` aceitando o intervalo do mês exibido (com padrão para o mês atual) e botões de mês anterior, próximo e hoje — `kairoClient.listEvents` exige `KairoDateRange` (`src/lib/kairo/client.ts`) e segue o padrão de erros do ADR 0007 (recomendação da triagem). Alternativa descartada: buscar um intervalo fixo de 366 dias uma única vez, o que impediria navegar além do intervalo fixo.
- Cache de leitura no runtime com `cache: true` em `getAgendaSource(month)` usando `refreshPolicies.agenda` (5 min / 15 min) e chave `agenda-<AAAA-MM>` memoizada por mês — a F11 do PRD prevê abrir com dado antigo e segue o mesmo padrão de Tarefas (`src/lib/tasks/source.ts`), mantendo cada mês isolado no cache e preservando a identidade do `Source` para o `useSource` (recomendação da triagem). Alternativa descartada: `cache: false`.
- Paginação de 4 eventos por página na lista do dia selecionado — garante que dias com muitos eventos não gerem rolagem interna da tela em 667 x 375 px, seguindo o mesmo padrão de paginação de Tarefas (`src/components/tasks/tasks-panel.tsx`). Alternativa descartada: barra de rolagem interna na lista do dia, que viola o `docs/design.md`.

**Fontes da documentação:**
- `next` 16.4.6 — versão verificada em `package.json`; segue o mesmo padrão de Route Handlers já existente em `src/app/api/tasks/route.ts`.
- `react` 19.3.1 — versão verificada em `package.json`; conhecimento do modelo.
- `@playwright/test` 1.65.1 — versão verificada em `package.json`; conhecimento do modelo.
- `gh` 2.105.0 — `gh issue view --help`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `src/app/api/agenda/route.test.ts`: cobre CA1, CA2, CA3 e CA4 (sessão ausente, intervalo padrão e customizado, validação de datas/intervalo > 366 dias, filtro `deletedAt`, mapeamento de todos os códigos `KairoError`).
  - `src/lib/agenda/calendar.test.ts`: cobre CA5 e CA6 (grade de 5 e 6 semanas, fevereiro bissexto, eventos de 1 dia e multi-dia, `endDate < startDate`, ordenação `allDay` + `startTime` + título, paginação de 4 itens).
  - `src/lib/agenda/fetch-agenda.test.ts`: cobre tradução de `401`/`403` para `AgendaUnauthorizedError` (`session` vs `integration`) e erros `AgendaFetchError`.
- **Ponta a ponta (`make e2e`):**
  - `e2e/agenda.spec.ts`: cobre CA1, CA7, CA8, CA9 e CA10 contra o kairo falso em 667 x 375 px (abertura no mês atual com hoje selecionado, marcas nos dias com evento inclusive multi-dia, troca de dia, dia vazio, sanitização/renderização literal de HTML no título, navegação `‹` / `›` / `Hoje`, cache em falha e mensagens de erro/sessão encerrada).

## Passos de produção
nenhum.

## Riscos e dúvidas
- O espaço vertical em 667 x 375 px é restrito para uma grade mensal de 6 semanas mais cabeçalho e rodapé; o tamanho dos botões de dia e os espaçamentos devem ser ajustados mantendo legibilidade e sem overflow vertical.

## Histórico
- 2026-11-26: criação.
- 2026-11-26: aprovada.
