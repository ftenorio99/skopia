# SPEC-15: Tarefas: lista e filtros (próximas, sem data, concluídas)

**Issue:** #15 · **PRD:** F4 (item 11 do fatiamento); usa os estados de F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
A F4 do PRD pede, no painel Tarefas, a "lista de tarefas do kairo com filtros (próximas, sem data, concluídas)". Hoje o painel "Tarefas" de `src/app/panels.tsx` é um painel de exemplo ("Em construção."). O cliente da API v1 do kairo já existe no servidor (SPEC-11, `src/lib/kairo/`), e o runtime de atualização já existe no navegador (SPEC-9, `src/lib/runtime/` e `src/components/runtime/`), com a política `tasks` de 1 min e velho em 3 min. Esta issue é o primeiro painel com dado real: liga os dois por um route handler protegido (ADR 0006) e define como as falhas chegam ao painel ([ADR 0007](../docs/adr/0007-respostas-dos-route-handlers-de-integracao.md)). A #16 (SPEC-16) acrescenta depois o botão de concluir e o link de criar tarefa sobre a lista daqui.

## Objetivo
O painel Tarefas mostra, só para leitura, as tarefas do kairo nos filtros "Próximas", "Sem data" e "Concluídas", com contadores e paginação, atualizado pela fonte `tasks` do runtime e com os estados da F11 visíveis, inclusive com a lista antiga do cache quando o kairo falha.

## Comportamento esperado

**Fluxo de dados**
1. Com o painel Tarefas atual e a aba visível, o navegador busca `GET /api/tasks` a cada 1 min (fonte `tasks`, `refreshPolicies.tasks`). Com outro painel na tela, nenhuma busca.
2. O route handler confere a sessão, chama o kairo (`listTasks()` e `listLists()`, em paralelo), junta o nome da lista em cada tarefa e responde só os campos que o painel usa.
3. A resposta vai para o cache de leitura (`cache: true`). Ao abrir o app, o painel mostra a última lista do cache antes de a busca terminar.

**Filtros** (o cálculo de "hoje" usa a data local em `America/Sao_Paulo`, não o fuso do aparelho)

| Filtro | Tarefas | Ordem |
|---|---|---|
| Próximas (padrão ao abrir) | Abertas (`completedAt` nulo) com `dueDate`: atrasadas (`dueDate` antes de hoje), de hoje (`dueDate` igual a hoje) e futuras | `dueDate` crescente; no mesmo dia, `createdAt` crescente; empate, `id` crescente |
| Sem data | Abertas com `dueDate` nulo | `createdAt` crescente; empate, `id` crescente |
| Concluídas | Com `completedAt` preenchido, no máximo as 50 de conclusão mais recente | `completedAt` decrescente; empate, `id` crescente |

- Uma tarefa de hoje com `dueTime` já passado continua "Hoje", não "Atrasada": a fronteira é só a data.
- A marcação "Atrasada"/"Hoje" é recalculada a cada render do painel, que acontece pelo menos a cada busca (1 min com o painel visível).
- Cada recorrente aparece uma vez, pela ocorrência atual (`listTasks()` sem intervalo).
- Tarefas com `deletedAt` preenchido não aparecem. Uma tarefa cuja lista não existe, ou foi excluída, aparece sem nome de lista.
- O filtro escolhido não é guardado: ao recarregar ou remontar o painel, volta a "Próximas".

**Cabeçalho dos filtros:** três botões no topo do painel, com o nome e o contador ("Próximas 5", "Sem data 2", "Concluídas 12"). O filtro atual tem `aria-pressed="true"`, fundo `--muted` e texto `--accent`. Com mais de 50 concluídas no kairo, o contador mostra "50+". Sem dado (carregando pela primeira vez ou falha sem cache), os botões mostram só o nome.

**Item** (uma linha de título e uma linha de detalhe, altura mínima de 48 px):
- Título em 14 px, numa linha só, cortado com reticências, e o título completo no atributo `title`.
- Detalhe em 12 px, `--muted-foreground`, com as partes separadas por " · ":

  | Tarefa | Detalhe |
  |---|---|
  | Atrasada | "Atrasada · 20/11" (com hora: "Atrasada · 20/11 09:00") |
  | De hoje | "Hoje" (com hora: "Hoje · 14:30") |
  | Futura | "28/11" (com hora: "28/11 14:30") |
  | Sem data | só o nome da lista, ou nada |
  | Concluída | "Concluída 25/11", com a data de `completedAt` convertida para `America/Sao_Paulo` |

  - Data de outro ano que o de hoje vai com o ano: "05/01/2027".
  - O nome da lista, quando houver, é a última parte ("Hoje · 14:30 · Casa").
  - "Atrasada" e "Hoje" em peso 600 e `--foreground`; sem cor própria, porque o `docs/design.md` reserva `--destructive` para erro e `--accent` para estado ativo.
- À direita do item há um espaço para ações, vazio nesta issue, que a #16 preenche com o botão de concluir.

**Paginação:** 4 itens por página. Com até 4 tarefas no filtro, sem controles de página. Com 5 ou mais, a barra de baixo mostra "Página anterior" (‹), "1 de 2" e "Próxima página" (›), cada um com alvo de 44 px; o anterior fica desabilitado na primeira página e o próximo, na última. Trocar de filtro volta à página 1. Se uma atualização deixar menos páginas que a atual, o painel vai para a última página que existe.

**Lista vazia** (com dado carregado): "Nenhuma tarefa próxima.", "Nenhuma tarefa sem data." ou "Nenhuma tarefa concluída.", em 14 px `--muted-foreground`. Sem dado ainda (carregando ou falha sem cache), não aparece mensagem de lista vazia.

**Barra de baixo:** paginação à esquerda e, à direita, o `SourceStatus` da fonte seguido, quando houver, da mensagem de falha (14 px, `--destructive`, `role="alert"`) e da ação:

| Situação | Estado do runtime | Mensagem | Ação |
|---|---|---|---|
| Sessão do skopia ausente ou expirada (`401 unauthorized`) | sem autorização | "Sessão encerrada." | link fantasma "Entrar", para `/login` |
| Kairo recusou o token (`403 kairo_unauthorized`) | sem autorização | "Token do kairo recusado." | botão fantasma "Tentar de novo" (`refresh`) |
| Kairo sem configuração (`503 kairo_not_configured`) | erro | "Kairo não configurado." | "Tentar de novo" |
| Limite do kairo (`429 kairo_rate_limited`) | erro | "Limite do kairo atingido." | nenhuma: o runtime tenta de novo no próximo intervalo |
| Kairo fora do ar ou tempo limite do cliente (`502 kairo_unavailable`) | erro | "O kairo não respondeu." | "Tentar de novo" |
| Resposta do kairo fora do contrato (`502 kairo_invalid_response`) | erro | "Resposta inesperada do kairo." | "Tentar de novo" |
| Outra falha (tempo limite do runtime, `500 internal`, corpo inválido) | erro | nenhuma: só o `SourceStatus` ("Erro ao atualizar") | "Tentar de novo" |

Em toda falha, a última lista (da memória ou do cache) continua visível, com os filtros e os contadores dela. A mensagem some quando uma busca dá certo.

**Tela:** em 667 x 375 px, o painel inteiro (filtros, 4 itens, barra de baixo com paginação, estado, mensagem e ação) cabe sem rolagem e sem cobrir as setas e os pontos do carrossel nem o link "Configurações". O título "Tarefas" do painel fica só para leitores de tela (`sr-only`), como `h2`.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `GET /api/tasks` sem sessão (o `requireSession()` lança) responde `401` com `{ "error": "unauthorized" }` e `Cache-Control: no-store`, sem chamar o kairo | unitário: `src/app/api/tasks/route.test.ts`, com `requireSession` e cliente do kairo falsos |
| CA2 | Com sessão, o handler chama `listTasks` e `listLists` uma vez cada, com o `signal` da requisição, e responde `200` com `{ tasks, completedTruncated, syncedAt }` (o `syncedAt` do `listTasks`) e `Cache-Control: no-store`; cada item tem só `id`, `title`, `dueDate`, `dueTime`, `listName`, `repeat`, `completedAt` e `createdAt`; `listName` é o `name` da lista do `listId`, e `null` com `listId` nulo, sem lista correspondente ou com a lista excluída; tarefas com `deletedAt` preenchido ficam de fora | unitário: `route.test.ts` |
| CA3 | Limite das concluídas: com 50 concluídas, as 50 vêm e `completedTruncated` é `false`; com 51, vêm as 50 de `completedAt` mais recente e `completedTruncated` é `true`; com 0, `false`; as abertas nunca são cortadas (200 abertas vêm as 200) | unitário: `route.test.ts` |
| CA4 | Falhas: `KairoError` `unauthorized` → `403 kairo_unauthorized`; `not_configured` → `503 kairo_not_configured`; `rate_limited` → `429 kairo_rate_limited`; `unavailable` → `502 kairo_unavailable`; `invalid_response` e `invalid_request` → `502 kairo_invalid_response`; erro que não é `KairoError` → `500 internal`; falha em só uma das duas chamadas já dá a resposta de erro; o corpo de toda falha é só `{ "error": <código> }`, com `Cache-Control: no-store`, e não contém o token de teste | unitário: `route.test.ts` |
| CA5 | `fetchTasks(signal)` chama `/api/tasks` com o `signal`; `200` com `tasks` em array devolve o corpo; `401` lança `TasksUnauthorizedError` com `origin: "session"` e `403` com `{ error: "kairo_unauthorized" }` lança `TasksUnauthorizedError` com `origin: "integration"`, os dois `instanceof UnauthorizedError`; `403` com outro corpo dá `origin: "session"`; outro status lança `TasksFetchError` com o `code` do corpo (sem o prefixo) ou `"unknown"` se o corpo não for JSON com `error` em texto; `200` sem `tasks` em array lança `TasksFetchError` `"invalid_body"` | unitário: `src/lib/tasks/fetch-tasks.test.ts`, com `fetch` falso |
| CA6 | A fonte `tasksSource` tem `key: "tasks"`, `intervalMs` 60 000, `staleAfterMs` 180 000 (os de `refreshPolicies.tasks`) e `cache: true`, e usa `fetchTasks` | unitário: `src/lib/tasks/source.test.ts` |
| CA7 | `todayInSaoPaulo(now)` dá `2026-11-25` para `2026-11-26T02:59:59Z` e `2026-11-26` para `2026-11-26T03:00:00Z`; `groupTasks(tasks, today)` com hoje `2026-11-26` põe em "Próximas" as abertas de `2026-11-25` (marcada atrasada), `2026-11-26` (hoje, inclusive com `dueTime` `00:01`) e `2026-11-27` (futura); em "Sem data" as abertas sem `dueDate`; em "Concluídas" as com `completedAt`, com ou sem `dueDate` | unitário: `src/lib/tasks/group.test.ts` |
| CA8 | Ordem: "Próximas" por `dueDate` crescente, no mesmo dia por `createdAt` crescente e depois `id` (duas tarefas do mesmo dia com horas `18:00` e `08:00` saem pela criação, não pela hora); "Sem data" por `createdAt` e `id`; "Concluídas" por `completedAt` decrescente e `id` | unitário: `group.test.ts` |
| CA9 | `taskDetail` (ou o item renderizado) dá exatamente: "Atrasada · 20/11", "Atrasada · 20/11 09:00", "Hoje", "Hoje · 14:30", "28/11", "28/11 14:30", "05/01/2027" para data de outro ano, "Concluída 25/11" para `completedAt` `2026-11-26T02:30:00Z`, "Hoje · 14:30 · Casa" com lista e só "Casa" numa tarefa sem data com lista; o título longo tem o atributo `title` com o texto completo | unitário: `group.test.ts` e RTL `src/components/tasks/tasks-panel.test.tsx` |
| CA10 | Filtros: o painel abre em "Próximas" (`aria-pressed="true"`); os botões mostram os contadores ("Próximas 5", "Sem data 2", "Concluídas 3"); com `completedTruncated: true`, "Concluídas 50+"; tocar em outro filtro troca a lista e volta à página 1; desmontar e montar de novo volta a "Próximas"; sem dado, os botões mostram só o nome | unitário (RTL): `tasks-panel.test.tsx`, com `useSource` falso |
| CA11 | Paginação: com 4 tarefas no filtro, nenhum controle de página; com 5, "1 de 2", "Página anterior" desabilitado, e "Próxima página" mostra a 5ª tarefa e "2 de 2", com "Próxima página" desabilitado; estando na página 3 de 3, uma atualização com 5 tarefas leva a "2 de 2" | unitário (RTL): `tasks-panel.test.tsx` |
| CA12 | Com dado e o filtro vazio, aparece a mensagem do filtro ("Nenhuma tarefa próxima.", "Nenhuma tarefa sem data.", "Nenhuma tarefa concluída."); no estado `loading` sem dado, nenhuma dessas mensagens aparece e o `SourceStatus` mostra "Carregando…" | unitário (RTL): `tasks-panel.test.tsx` |
| CA13 | Para cada linha da tabela da barra de baixo, o retrato correspondente (erro do CA5 e estado do runtime) mostra a mensagem exata com `role="alert"` e a ação da tabela; "Entrar" tem `href="/login"`; "Tentar de novo" chama o `refresh` uma vez; no limite do kairo não há botão; com `data` presente e estado `error` ou `unauthorized`, a lista continua visível; com estado `ready`, nenhum alerta | unitário (RTL): `tasks-panel.test.tsx` |
| CA14 | O componente da lista aceita `renderActions?: (task) => ReactNode` e renderiza o retorno dentro de cada item, à direita; sem a prop, o espaço fica vazio | unitário (RTL): `tasks-panel.test.tsx` |
| CA15 | Ponta a ponta, caminho feliz: com o relógio do navegador em `2026-11-26T12:00:00-03:00` e o kairo falso com 1 atrasada, 1 de hoje com hora, 1 futura, 2 sem data (uma na lista "Casa") e 3 concluídas, o painel Tarefas mostra "Próximas 3", "Sem data 2", "Concluídas 3", os itens de "Próximas" na ordem atrasada, hoje, futura com os detalhes do CA9, e os outros dois filtros mostram as tarefas deles | e2e: `e2e/tasks.spec.ts` |
| CA16 | Ponta a ponta, tela: em 667 x 375 px, com 9 tarefas próximas (3 páginas) e a mensagem "O kairo não respondeu." na barra, o painel não rola (`scrollHeight` igual a `clientHeight`), e as caixas dos filtros, dos itens e da barra de baixo não se cruzam com as das setas, dos pontos e de "Configurações" | e2e: `tasks.spec.ts` |
| CA17 | Ponta a ponta, painel fora da tela: abrindo no "Hoje", o kairo falso recebe zero `GET /api/v1/tarefas`; ao ir para Tarefas, recebe um `GET /api/v1/tarefas` e um `GET /api/v1/listas`, os dois com `Authorization: Bearer <token de teste>` | e2e: `tasks.spec.ts` |
| CA18 | Ponta a ponta, cache: depois de carregar a lista, o kairo falso passa a responder `503`; ao recarregar a página e voltar a Tarefas, a lista anterior aparece, com "Erro ao atualizar" e "O kairo não respondeu." | e2e: `tasks.spec.ts` |
| CA19 | Ponta a ponta, token recusado: com o kairo falso respondendo `401` a `/tarefas`, o painel mostra "Sem autorização" e "Token do kairo recusado."; com o kairo falso de volta ao normal, tocar em "Tentar de novo" mostra a lista | e2e: `tasks.spec.ts` |
| CA20 | Adversarial, sessão ausente: (a) um `GET /api/tasks` sem cookies responde `401` `{ "error": "unauthorized" }` e o kairo falso não recebe chamada; (b) com a lista na tela, os cookies apagados e o relógio adiantado 60 s, o painel mostra "Sem autorização", "Sessão encerrada." e o link "Entrar" para `/login`, e a lista anterior continua visível | e2e: `tasks.spec.ts` |
| CA21 | Adversarial, texto malicioso: uma tarefa com o título `<img src=x onerror="window.__xss=1">` aparece com esse texto literal e `window.__xss` continua `undefined` | e2e: `tasks.spec.ts` |
| CA22 | Adversarial, limite: (a) com o kairo falso respondendo `429` a `/tarefas`, aparece "Limite do kairo atingido.", sem "Tentar de novo", e a lista anterior continua; (b) com 60 concluídas, o filtro mostra "Concluídas 50+" e a paginação "1 de 13", e a última página tem 2 itens | e2e: `tasks.spec.ts` |
| CA23 | O `playwright.config.ts` sobe o kairo falso (`e2e/fake-kairo.ts`, porta 3101) junto do app, com `KAIRO_API_URL=http://127.0.0.1:3101` e um `KAIRO_API_TOKEN` de teste no ambiente do app; os testes de ponta a ponta existentes (`carousel.spec.ts`, `preferences.spec.ts`) continuam passando; nenhum arquivo tem host nem token reais | manual: leitura do diff e saída do `make e2e` |
| CA24 | `make test`, `make lint`, `make build` e `make e2e` verdes | manual: saída registrada no PR |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — a rota não recebe id nem parâmetro, e o token do kairo é de um único usuário; duplo envio — o fluxo só lê.

## Fora de escopo
- Concluir tarefa e o link "Nova tarefa no kairo": são da #16 (SPEC-16), que usa o espaço de ações do CA14 e o kairo falso do CA23.
- Filtrar por lista do kairo, um seletor "Todas as listas" ou um quarto filtro "Hoje e atrasadas".
- Guardar o filtro escolhido entre recargas.
- Ocorrências futuras das recorrentes (`listTaskOccurrences`).
- As tarefas do dia no painel Hoje: são da #13.
- Descrição da tarefa, criação, edição ou exclusão pelo skopia.

## Desenho técnico
**Arquivos e módulos:**
- `src/app/api/tasks/route.ts` (novo): `GET`, com `export const dynamic = "force-dynamic"` (como `src/app/api/health/route.ts`). Chama `requireSession()` (o erro vira `401`), `getKairoClient()` e `Promise.all([listTasks({ signal }), listLists({ signal })])`, filtra, junta o nome da lista, corta as concluídas (CA3) e mapeia os erros pela tabela do ADR 0007 (CA4).
- `src/lib/tasks/types.ts` (novo, sem `server-only`): `TaskItem` e `TasksResponse`, usados pelo handler e pelo navegador.
- `src/lib/tasks/fetch-tasks.ts` (novo): `fetchTasks`, `TasksUnauthorizedError` (estende `UnauthorizedError` de `src/lib/runtime/fetch-json.ts`) e `TasksFetchError`.
- `src/lib/tasks/source.ts` (novo): `tasksSource = defineSource({ key: "tasks", fetcher: fetchTasks, ...refreshPolicies.tasks, cache: true })`, no nível do módulo.
- `src/lib/tasks/group.ts` (novo): `todayInSaoPaulo`, `groupTasks`, `taskDetail` e `paginate`, funções puras.
- `src/components/tasks/tasks-panel.tsx` (novo, `"use client"`): usa `useSource(tasksSource)`, guarda o filtro e a página em estado local, e renderiza filtros, lista, barra de baixo e mensagens. `src/components/tasks/task-list.tsx` (novo): a lista paginada com `renderActions`.
- `src/app/panels.tsx`: o item `tasks` do registro passa a usar `<TasksPanel />`; os painéis "Hoje" e "Agenda" continuam de exemplo.
- `src/app/page.test.tsx` e outros testes que renderizam o registro: ajustados se passarem a depender do `fetch` do painel Tarefas (com o `fetch` falso ou o painel fora da tela).
- `e2e/fake-kairo.ts` (novo): servidor HTTP do `node:http`, sem dependência nova, rodado com `node e2e/fake-kairo.ts` (o Node 26 do `.nvmrc` roda TypeScript sem compilar). Responde `GET /api/v1/tarefas` e `GET /api/v1/listas` no envelope `{ data, syncedAt }` da SPEC-11, confere o `Authorization: Bearer <token de teste>` (senão `401`), registra cada chamada (método, caminho, `Authorization`) e tem rotas de controle: `POST /__control/state` (tarefas, listas e, opcionalmente, um status de falha para `/tarefas`), `GET /__control/calls` e `POST /__control/reset`.
- `e2e/kairo.ts` (novo): a porta, o token de teste e os ajudantes `setKairoState`, `kairoCalls` e `resetKairo`.
- `e2e/tasks.spec.ts` (novo): CA15 a CA22, com `page.clock.install` no instante do CA15 e indo ao painel pelo ponto "Ir para o painel Tarefas".
- `playwright.config.ts`: `webServer` vira uma lista, com o kairo falso (porta 3101, `reuseExistingServer: false`) e o app atual, que ganha `KAIRO_API_URL` e `KAIRO_API_TOKEN` no `env`.
- `docs/adr/0007-respostas-dos-route-handlers-de-integracao.md` (novo, proposto).

**Dados:** nenhuma tabela nem migração. No `localStorage`, a entrada `skopia:cache:<id do usuário>:tasks` do runtime.

**Interfaces:**
- `GET /api/tasks` → `200` `TasksResponse` ou o erro do ADR 0007.
- `type TaskItem = { id: string; title: string; dueDate: string | null; dueTime: string | null; listName: string | null; repeat: KairoRepeat | null; completedAt: string | null; createdAt: string }`.
- `type TasksResponse = { tasks: TaskItem[]; completedTruncated: boolean; syncedAt: string }`.
- `fetchTasks(signal: AbortSignal): Promise<TasksResponse>`.
- `class TasksUnauthorizedError extends UnauthorizedError { origin: "session" | "integration" }`; `class TasksFetchError extends Error { code: string }` (`not_configured`, `rate_limited`, `unavailable`, `invalid_response`, `internal`, `invalid_body` ou `unknown`).
- `todayInSaoPaulo(now: Date): string`; `groupTasks(tasks: TaskItem[], today: string): { upcoming: TaskItem[]; undated: TaskItem[]; completed: TaskItem[] }`; `taskDetail(task: TaskItem, today: string): string`; `paginate<T>(items: T[], page: number, size = 4): { items: T[]; page: number; pageCount: number }`.
- `<TasksPanel renderActions?={(task: TaskItem) => ReactNode} />`.

**Decisões:**
- "Próximas" com todas as abertas com data (atrasadas, de hoje e futuras), atrasadas e de hoje marcadas no item, "hoje" em `America/Sao_Paulo` (recomendação da triagem) — a F4 cita só três filtros e deixar as vencidas fora as esconderia do painel. Alternativa descartada: um quarto filtro "Hoje e atrasadas", como no Focus Dock.
- Abre em "Próximas", sem guardar a escolha (recomendação da triagem) — é o primeiro filtro da F4 e a F12 não lista preferência de tarefas. Alternativa descartada: lembrar o último filtro.
- Contadores em cada filtro (recomendação da triagem) — o `tasks-panel.tsx` do Focus Dock faz isso e o PRD toma o refinamento dele como ponto de partida. Alternativa descartada: só os nomes.
- Nome da lista no item, sem seletor de lista (recomendação da triagem) — a F4 pede só os três filtros. Alternativa descartada: o seletor "Todas as listas" do Focus Dock.
- Paginação dentro do painel, sem rolagem (recomendação da triagem) — o `docs/design.md` manda cada painel ocupar uma tela sem rolagem interna. Alternativa descartada: lista com rolagem.
- 4 itens por página — 375 px menos os filtros (44 px), a barra de baixo (44 px), os pontos do carrossel (44 px), os espaços e as bordas seguras deixam cerca de 200 px, e cada item tem 48 px para caber o botão de 44 px da #16. Alternativa descartada: 5 itens, que encostaria nos pontos.
- Recorrentes uma vez, pela ocorrência atual (recomendação da triagem) — os filtros não têm período e o kairo só conclui a ocorrência atual. Alternativa descartada: ocorrências futuras de um intervalo.
- Ordem por data e criação, sem a hora; concluídas da mais recente (recomendação da triagem) — é a ordem das listas do próprio kairo, sem a posição manual, que a API não devolve. Alternativa descartada: ordenar o mesmo dia pela hora.
- Só leitura, sem concluir nem link de criar (recomendação da triagem) — a #16 cobre os dois. Alternativa descartada: já incluir o link.
- Cache de leitura e lista antiga visível na falha, com o `SourceStatus` (recomendação da triagem) — o ADR 0004 cita as tarefas como dado que vale a pena ver velho e a F11 pede os estados visíveis. Alternativa descartada: sem cache, painel vazio na falha.
- Só as 50 concluídas mais recentes vão para o navegador, com "50+" no contador — a resposta do kairo cresce sem limite com as concluídas e vai inteira para o `localStorage`; 50 são 13 páginas, mais do que se folheia na mesa. Alternativa descartada: mandar todas, ou cortar no navegador (o cache cresceria igual).
- O handler responde só os campos que o painel usa (sem `description`, `updatedAt`, `deletedAt`, `listId`, `repeatUntil`) e junta o nome da lista no servidor — menos dado no cache e uma busca só no navegador. Alternativa descartada: duas fontes (`tasks` e `lists`) juntadas no navegador.
- "Sem autorização" com a origem separada, pelo formato de erro do ADR 0007 — o painel precisa dizer se é para entrar de novo ou trocar o token, sem mudar o runtime do ADR 0004. Alternativa descartada: `401` para os dois casos.
- O handler captura o erro do `requireSession()` e responde `401` — o `requireSession()` lança um `Error`, que viraria `500`, e o proxy já responde `401` `unauthorized` no mesmo caso. Alternativa descartada: só o proxy, contra a regra do ADR 0002 de chamar `requireSession()` em todo handler.
- Kairo falso em Node no e2e, numa porta fixa — o Playwright não intercepta o `fetch` do servidor do Next, e a SPEC-16 já conta com ele para a conclusão. Alternativa descartada: um mock dentro do app ligado por variável, que entraria no build de produção.
- Relógio do navegador fixo no e2e (`page.clock`) — "Atrasada" e "Hoje" dependem da data, e o CA20 precisa adiantar o intervalo de 1 min sem esperar. Alternativa descartada: datas relativas ao dia do teste, que não cobrem a passagem do intervalo.

**Fontes da documentação:**
- next 16.4.6 — Context7 `/vercel/next.js` (route handlers: `GET` não é cacheado por padrão; `export const dynamic` vale sem Cache Components, que o `next.config.ts` não liga); versão não confirmada (sem doc local em `node_modules/next/dist/docs`).
- @playwright/test 1.65.1 — Context7 `/microsoft/playwright` (`webServer` como lista, com `command`, `port`, `env`, `reuseExistingServer` e `timeout` por servidor); versão não confirmada. `page.clock` (`install`, `fastForward`) — não verificada.
- API v1 do kairo — contrato da SPEC-11 e de `src/lib/kairo/types.ts` e `client.ts`.
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0007-respostas-dos-route-handlers-de-integracao.md](../docs/adr/0007-respostas-dos-route-handlers-de-integracao.md) (aceito).

## Testes
- `src/app/api/tasks/route.test.ts` (`// @vitest-environment node`, CA1 a CA4): `vi.mock` de `@/lib/auth/session` e de `@/lib/kairo/client`, com `KairoError` reais e um token fixo conferido nos corpos.
- `src/lib/tasks/fetch-tasks.test.ts` (CA5) com `fetch` falso; `src/lib/tasks/source.test.ts` (CA6); `src/lib/tasks/group.test.ts` (CA7 a CA9), funções puras com datas fixas.
- `src/components/tasks/tasks-panel.test.tsx` (CA9 a CA14): RTL com `vi.mock` de `@/components/runtime/use-source` devolvendo retratos montados no teste.
- `e2e/tasks.spec.ts` (CA15 a CA22): contra o kairo falso, em 667 x 375 px com toque, com a sessão de `e2e/auth.setup.ts`, preferências limpas e `resetKairo` antes de cada teste.
- Manual (CA23, CA24). Comandos: `make test`, `make lint`, `make build`, `make e2e`.

## Passos de produção
- Se ainda não estiverem lá: gerar no kairo de produção um token de API de escopo "leitura" e cadastrar `KAIRO_API_URL` e `KAIRO_API_TOKEN` nos secrets do deploy do skopia, e reiniciar o app. Sem eles, o painel mostra "Kairo não configurado." e o resto do app funciona. (A #16 troca esse token por um de "leitura e conclusão".)

## Riscos e dúvidas
- O `page.test.tsx` renderiza o registro de painéis; com o painel Tarefas real, ele pode passar a chamar `fetch` no jsdom. O ajuste fica nos testes (fetch falso), sem mudar o comportamento.
- O `page.clock` do Playwright troca os timers do navegador; se ele atrapalhar a navegação do carrossel ou o `useSyncExternalStore`, os CA15 a CA22 podem usar `page.clock.setFixedTime` (só a data) e o CA20(b) cair para o `refresh` por "Tentar de novo" depois de uma falha provocada. A mudança vai registrada no PR.
- Os testes de ponta a ponta existentes passam a buscar tarefas no kairo falso quando o painel Tarefas fica na tela; com o kairo falso vazio, o painel só mostra "Nenhuma tarefa próxima.".
- Cada busca gasta duas chamadas ao kairo (tarefas e listas), dentro do limite de 60 por minuto por token (SPEC-11), mesmo com várias abas abertas.
- O `.fabrica/producao.txt` do skopia ainda não existe; convém criá-lo com o host de produção do kairo antes da #16, que passa a escrever.

## Histórico
- 2026-11-26: criação.
- 2026-11-26: aprovada.
