# SPEC-13: Painel Hoje: próximo compromisso e tarefas do dia

**Issue:** #13 · **PRD:** F1 (item 9 do M2), com os estados da F11 · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
O F1 do PRD define o Painel Hoje com "relógio principal e relógios de outros fusos, clima resumido, próximo compromisso e tarefas do dia". A #12 entregou os relógios em `src/components/today/today-panel.tsx` e deixou espaço para os blocos desta issue. Os dados vêm do kairo pelas rotas e fontes já prontas: `GET /api/agenda` com `getAgendaSource` (SPEC-14) e `GET /api/tasks` com `tasksSource` (SPEC-15), ambas com o runtime de atualização da F11 (ADR 0004) e os erros do ADR 0007.

## Objetivo
O Painel Hoje mostra, abaixo dos relógios, o próximo compromisso de hoje e um resumo das tarefas abertas que vencem hoje ou estão atrasadas, lidos do kairo, com cada bloco falhando sem afetar o outro nem os relógios.

## Comportamento esperado
"Hoje" e "agora" são calculados em `America/Sao_Paulo` (`todayInSaoPaulo` de `src/lib/agenda/calendar.ts` e de `src/lib/tasks/group.ts`), qualquer que seja o fuso do aparelho. Os blocos recalculam a cada virada de minuto, junto com o relógio principal, sem nova busca.

### Bloco "Próximo compromisso"
Entram só os eventos que cobrem a data de hoje (`eventIncludesDay`). Eventos de outros dias nunca aparecem.

- **Evento com horário:** evento com `allDay: false` e `startTime` preenchido. O início é `startDate` + `startTime`; o fim é `endDate` + `endTime`, ou, sem `endTime`, `endDate` + `startTime` (evento sem duração). Um evento com `endDate` anterior a `startDate` tem a data de fim igual a `startDate`, como em `eventIncludesDay`.
- **Evento de dia inteiro:** `allDay: true`, ou `allDay: false` sem `startTime` (tratado como dia inteiro).
- **Escolha:**
  1. Entre os eventos com horário que ainda não terminaram (fim **maior** que agora; no instante do fim, o evento já terminou), o de menor início; empate pelo título (`localeCompare` `pt-BR`) e depois pelo `id`.
  2. Sem nenhum desses, o primeiro de dia inteiro, na ordem de `eventsForDay` (título, depois `id`).
  3. Sem nenhum dos dois, a mensagem de vazio abaixo.
- **O que o bloco mostra:** título do evento (texto puro, cortado com reticências se não couber), horário no formato de `formatEventTime` (`HH:mm–HH:mm`, `HH:mm` ou `Dia inteiro`) e a situação:

  | Situação | Condição (agora truncado no minuto) | Texto |
  |---|---|---|
  | em andamento | início ≤ agora < fim (o início é inclusivo) | `Em andamento` |
  | falta menos de 1 h | 1 ≤ minutos até o início ≤ 59 | `Em N min` (ex.: `Em 15 min`) |
  | falta 1 h ou mais | minutos até o início ≥ 60 | `Em NhMM` (ex.: `Em 1h00`, `Em 2h05`) |
  | dia inteiro | evento de dia inteiro escolhido no passo 2 | sem situação (o horário já diz `Dia inteiro`) |

  Um evento sem duração (início = fim) com início igual a agora já terminou, pelo passo 1, e não aparece.
- **Mensagens de vazio:**
  - `Sem eventos hoje.` — não há nenhum evento que cubra hoje.
  - `Agenda encerrada por hoje.` — houve ao menos um evento com horário hoje, todos terminaram e não há evento de dia inteiro.

### Bloco "Tarefas do dia"
- **Quais entram:** tarefas abertas (`completedAt === null`) com `dueDate` igual a hoje (`today`) ou anterior (`overdue`), pela regra `dueStatus` de `src/lib/tasks/group.ts`. Sem data ou com data futura ficam de fora. A fronteira é só a data: uma tarefa de hoje com `dueTime` já passado continua "Hoje", não "Atrasada".
- **Ordem:** a mesma de "Próximas" em `groupTasks` (`dueDate` crescente, depois criação e `id`), então as atrasadas vêm na frente.
- **O que o bloco mostra:** a contagem (`1 tarefa` ou `N tarefas`), o título da primeira tarefa da ordem e o detalhe dela por `taskDetailParts` (marca `Atrasada` ou `Hoje` em destaque, hora e lista), e `+N` quando houver mais tarefas além da primeira (N = total − 1; com uma tarefa só, sem `+N`).
- **Vazio:** `Nenhuma tarefa para hoje.` (zero tarefas, depois do filtro).
- **Só leitura:** o bloco não tem botão de concluir nem link de criar tarefa.

### Atualização e falhas (os dois blocos)
- Cada bloco assina a sua fonte com `useSource`: `getAgendaSource(<mês atual em São Paulo>)` e `tasksSource`, com os intervalos de `refreshPolicies` e o cache de leitura já configurados, e só busca com o painel Hoje visível (`PanelScope`). Na virada do mês, a fonte da agenda passa a ser a do mês novo.
- Cada bloco tem o próprio `SourceStatus` e, em falha, a mesma mensagem e a mesma ação dos painéis Agenda e Tarefas (tabela `FETCH_FAILURES` e `describeFailure` de cada um): `Kairo não configurado.`, `Limite do kairo atingido.` (sem botão), `O kairo não respondeu.`, `Resposta inesperada do kairo.`, `Token do kairo recusado.` com `Tentar de novo`, e `Sessão encerrada.` com o link `Entrar`.
- Falha com cache: o bloco continua com o dado antigo e mostra o estado e a mensagem. Falha sem cache: o bloco mostra só o estado e a mensagem, sem mensagem de vazio.
- Carregando sem cache: o bloco mostra `Carregando…` (do `SourceStatus`) e nenhuma mensagem de vazio.
- A falha de uma fonte não muda o outro bloco nem os relógios.

## Telas
### painel-hoje
**Rota:** `/` (painel `"today"` no carrossel)

**O que aparece:**
- No topo, o relógio principal, a data e os relógios secundários da SPEC-12, sem mudança visual.
- Abaixo, os dois blocos lado a lado em paisagem e um sobre o outro em retrato, cada um em cartão (`--card`, fio `--border`, `rounded-card`), com o rótulo do bloco em maiúsculas 12 px (`--muted-foreground`): `Próximo compromisso` e `Tarefas do dia`.
- Bloco "Próximo compromisso": título em 14 px (`--foreground`), horário em `Atkinson Hyperlegible Mono` `tabular-nums` 12 px e a situação em 12 px, com `Em andamento` em `--accent`; ou a mensagem de vazio em `--muted-foreground`.
- Bloco "Tarefas do dia": contagem no rótulo (ex.: `Tarefas do dia · 3`, número em `tabular-nums`), título da primeira tarefa em 14 px, detalhe dela no formato do painel Tarefas e `+N` à direita em `--muted-foreground`; ou a mensagem de vazio.
- Em cada bloco, uma linha de rodapé com o `SourceStatus` e, em falha, a mensagem em `--destructive` e a ação (`Tentar de novo` ou `Entrar`, botão fantasma).
- Tudo cabe em 667 × 375 px sem rolagem interna, mesmo com 4 relógios secundários e os dois blocos em falha. A área do clima (M3) continua livre.

**Ações:**
- `Tentar de novo` num bloco → refaz a busca só daquela fonte.
- `Entrar` → vai para `/login`.
- Nenhuma ação sobre tarefas ou eventos.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Relógio fixo em `2026-01-15T10:30:00-03:00`; 2 relógios secundários (SPEC-12); kairo falso com um evento hoje das 10:45 às 11:30 (`Em 15 min`) e um de dia inteiro; 3 tarefas abertas: uma atrasada (`2026-01-14`), duas de hoje | sim |
| vazio | Mesmo relógio; sem relógios; kairo falso sem eventos e sem tarefas | sim |
| agenda-encerrada | Mesmo relógio; evento hoje das 08:00 às 09:00 e nenhum de dia inteiro; uma tarefa de hoje | sim |
| erro | Mesmo relógio; kairo falso com `eventsStatus` e `tasksStatus` 502, sem cache | sim |
| carregando | Antes da primeira resposta do kairo | não — dura menos que a captura |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Com eventos de hoje com horário ainda não terminados, o bloco mostra o de menor início (empate por título e `id`); eventos de ontem e de amanhã nunca aparecem, mesmo sem evento hoje | unitário: `src/lib/today/next-event.test.ts` |
| CA2 | Limite do fim: um evento 10:00–10:30 aparece como `Em andamento` às 10:29 e não aparece às 10:30; um evento sem `endTime` com início 10:30 não aparece às 10:30 | unitário: `next-event.test.ts` |
| CA3 | Limite do início e da situação: às 10:30, evento que começa 10:30 → `Em andamento`; 10:31 → `Em 1 min`; 11:29 → `Em 59 min`; 11:30 → `Em 1h00`; 12:35 → `Em 2h05` | unitário: `next-event.test.ts` |
| CA4 | Sem evento com horário pendente e com evento de dia inteiro (ou `allDay: false` sem `startTime`), o bloco mostra o primeiro de dia inteiro com `Dia inteiro` e sem situação; um evento de vários dias que cobre hoje conta como de hoje | unitário: `next-event.test.ts` |
| CA5 | Mensagens de vazio: sem evento que cubra hoje → `Sem eventos hoje.`; com eventos com horário hoje todos terminados e sem dia inteiro → `Agenda encerrada por hoje.` | unitário: `next-event.test.ts` e `today-panel.test.tsx` |
| CA6 | O bloco de tarefas conta só as abertas com `dueDate` ≤ hoje em São Paulo (às 23:30 de 15/01 em `-03:00`, que já é 16/01 em UTC, uma tarefa de 16/01 fica de fora); sem data, futuras e concluídas ficam de fora; uma tarefa de hoje com `dueTime` passado continua `Hoje` | unitário: `src/lib/today/day-tasks.test.ts` |
| CA7 | O bloco de tarefas mostra `N tarefas` (`1 tarefa` no singular), o título e o detalhe da primeira na ordem de "Próximas" (atrasada na frente, com `Atrasada`) e `+N` com o restante; com uma tarefa, sem `+N`; com zero, `Nenhuma tarefa para hoje.` | unitário: `day-tasks.test.ts` e `today-panel.test.tsx` |
| CA8 | Na virada do minuto, a situação do evento e a escolha do próximo compromisso são recalculadas sem nova busca (ex.: `Em 1 min` vira `Em andamento`) | unitário: `today-panel.test.tsx` com `vi.useFakeTimers` |
| CA9 | O painel Hoje não tem botão de concluir tarefa nem link de criar tarefa | unitário: `today-panel.test.tsx` |
| CA10 | Em `/`, com o kairo falso do estado `padrao`, o painel Hoje mostra os relógios, o próximo compromisso (`Em 15 min`) e `3 tarefas` com a atrasada primeiro e `+2`, sem rolagem interna em 667 × 375 px (`scrollHeight <= clientHeight` na região `Hoje`), também com 4 relógios secundários e os dois blocos em falha | e2e: `e2e/today-kairo.spec.ts` |
| CA11 | Com a agenda respondendo 502 e as tarefas normais, o bloco do compromisso mostra `O kairo não respondeu.` e `Tentar de novo`, enquanto o bloco de tarefas e os relógios seguem normais; e o inverso com as tarefas em 502; `Tentar de novo` refaz só a busca daquela fonte | e2e: `e2e/today-kairo.spec.ts` (chamadas pelo `kairoCalls`) |
| CA12 | Com dados no cache e o kairo fora depois de recarregar, os dois blocos mostram o dado antigo com o estado de falha | e2e: `e2e/today-kairo.spec.ts` |
| CA13 | As buscas do painel Hoje só acontecem com ele visível: com o painel inicial em outro painel, não há chamada a `/v1/events` nem `/v1/tasks` até navegar para o Hoje | e2e: `e2e/today-kairo.spec.ts` |
| CA14 | Entrada inválida: um título de evento e um de tarefa com `<img src=x onerror=alert(1)>` aparecem como texto literal, sem criar elemento `img` | e2e: `e2e/today-kairo.spec.ts` |
| CA15 | Sessão ausente: limpando os cookies com o painel aberto, na próxima busca os blocos mostram `Sessão encerrada.` com o link `Entrar` para `/login` e mantêm o dado já mostrado; os relógios seguem | e2e: `e2e/today-kairo.spec.ts` |
| CA16 | Abuso de limite: com 60 tarefas atrasadas ou de hoje e um título de 200 caracteres, o bloco mostra `60 tarefas`, o título cortado com reticências numa linha e `+59`, sem rolagem interna em 667 × 375 px | e2e: `e2e/today-kairo.spec.ts` |
| CA17 | Nenhum `.tsx` usa cor hex solta | manual: `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA18 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os pares `painel-hoje--padrao`, `painel-hoje--vazio`, `painel-hoje--agenda-encerrada` e `painel-hoje--erro` em `--celular` e `--computador` | manual: saída dos comandos e arquivos em `screenshots/` |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — usuário único (ADR 0002) e as rotas não recebem id de dono; duplo envio — o painel Hoje é só leitura, sem envio.

## Fora de escopo
- Concluir ou criar tarefa no painel Hoje (fica no painel Tarefas, SPEC-16; recomendação da triagem).
- Eventos de outros dias, inclusive "próximo evento amanhã" (recomendação da triagem).
- Lista com várias tarefas ou vários eventos no painel Hoje.
- Clima resumido (M3).
- Rota agregada própria do painel Hoje.

## Desenho técnico
**Arquivos e módulos:**
- `src/lib/today/next-event.ts` (novo, puro) e `next-event.test.ts`: `nextEvent(events, now)` com a regra de escolha, a situação e o motivo do vazio.
- `src/lib/today/day-tasks.ts` (novo, puro) e `day-tasks.test.ts`: `dayTasks(tasks, today)` com o filtro e a ordem, reaproveitando `groupTasks` (o grupo `upcoming` sem os `future`) e `dueStatus` de `src/lib/tasks/group.ts`.
- `src/components/agenda/agenda-panel.tsx` e `src/components/tasks/tasks-panel.tsx`: exportar o `describeFailure` de cada um (ex.: `describeAgendaFailure`, `describeTasksFailure`), sem mudar o comportamento, para o painel Hoje usar as mesmas mensagens sem duplicar a tabela.
- `src/components/today/next-event-card.tsx` e `src/components/today/day-tasks-card.tsx` (novos, `"use client"`): cada um assina a própria fonte com `useSource` e recebe `now: Date | null` do painel; com `now` nulo (antes da montagem) mostram só o estado da fonte.
- `src/components/today/today-panel.tsx` e `today-panel.test.tsx`: compor os dois cartões abaixo dos relógios, passar o `now` já atualizado a cada minuto e ajustar o layout (grade de 2 colunas em paisagem, 1 em retrato) para caber em 667 × 375 px; diminuir espaçamentos (`gap`) se preciso, sem mudar o tamanho do relógio principal (64 px).
- `e2e/today-kairo.spec.ts` (novo): CA10 a CA16, com `setKairoState`, `kairoEvent`, `kairoTask` e `kairoCalls` de `e2e/kairo.ts`, relógio fixo com `page.clock.setFixedTime` e viewport 667 × 375.
- `e2e/today-clocks.spec.ts`: ajustar se algum teste depender do kairo vazio (o kairo falso responde lista vazia por padrão).
- `e2e/telas/painel-hoje.spec.ts`: montar o estado do kairo falso de cada estado de `## Telas` e capturar `padrao`, `vazio`, `agenda-encerrada` e `erro` pelo alvo `make screenshots`.

**Dados:** nenhum (sem tabela nem migração).

**Interfaces:**
- `type NextEventResult = { kind: "event"; event: AgendaEvent; status: "ongoing" | "upcoming" | "all-day"; minutesUntil: number | null } | { kind: "empty"; reason: "no-events" | "ended" }`
- `nextEvent(events: AgendaEvent[], now: Date): NextEventResult`
- `formatEventStatus(result): string | null` → `Em andamento`, `Em N min`, `Em NhMM` ou `null`
- `dayTasks(tasks: TaskItem[], today: string): UpcomingTask[]`
- `TodayPanel({ clocks })` não muda de assinatura.

**Decisões:**
- Próximo compromisso: o primeiro evento com horário de hoje ainda não terminado, senão o primeiro de dia inteiro; outros dias não aparecem (recomendação da triagem) — é a regra do `today-panel.tsx` do Focus Dock, ponto de partida de UX do PRD. Alternativa descartada: buscar também o primeiro evento dos próximos dias.
- O compromisso mostra título, horário e situação, com vazio separado entre "Sem eventos hoje" e "Agenda encerrada por hoje" (recomendação da triagem) — dá a leitura de relance do que vem a seguir. Alternativa descartada: só título e horário, com uma mensagem de vazio única.
- Tarefas do dia: abertas que vencem hoje ou estão atrasadas, em São Paulo (recomendação da triagem) — o F1 pede as tarefas "do dia", `group.ts` já separa atrasadas e de hoje, e deixar as atrasadas de fora as esconderia do painel principal. Alternativa descartada: só as de hoje, ou todas as pendentes.
- Tarefas em resumo: contagem, título da primeira e `+N` (recomendação da triagem) — como a variante `summary` do `today-tasks.tsx` do Focus Dock, e poupa altura na tela de 375 px. Alternativa descartada: lista com 3 ou 4 tarefas.
- Painel Hoje só leitura (recomendação da triagem) — o F1 descreve só exibição e concluir é da F4, no painel Tarefas (SPEC-16). Alternativa descartada: botão "Concluir" com confirmação também no Hoje.
- Reaproveitar as fontes `tasks` e `agenda` (recomendação da triagem) — mesmos intervalos, cache de leitura e mensagens do ADR 0007, e a falha de um bloco fica isolada. Alternativa descartada: rota agregada própria do painel Hoje.
- Evento `allDay: false` sem `startTime` tratado como de dia inteiro, e evento sem `endTime` tratado como sem duração — fecha os dois casos que a API do kairo permite sem inventar duração. Alternativa descartada: descartar esses eventos, o que esconderia compromissos reais.
- Situação e escolha recalculadas a cada minuto pelo `now` do relógio, sem nova busca — o relógio já tem o timer alinhado ao minuto (SPEC-12). Alternativa descartada: um timer separado por bloco.

**Fontes da documentação:**
- React 19 (`useSyncExternalStore` via `useSource`, `useEffect`) — não verificada; o desenho só reusa hooks já usados no projeto.
- Playwright (`page.clock.setFixedTime`, `boundingBox`) — não verificada; mesmos usos de `e2e/today-clocks.spec.ts` e `e2e/tasks.spec.ts`.
- `Intl.DateTimeFormat` com `timeZone` — API padrão ECMAScript, já usada em `todayInSaoPaulo`.
- gh — não citado no desenho técnico.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`, projeto `unit`):**
  - `src/lib/today/next-event.test.ts`: CA1 a CA5 (escolha, limites de início e fim, situação, dia inteiro, vazios).
  - `src/lib/today/day-tasks.test.ts`: CA6 e CA7 (filtro, fuso, ordem).
  - `src/components/today/today-panel.test.tsx`: CA5, CA7, CA8 e CA9, com o `RefreshRuntimeProvider` e `fetch` simulado, mantendo os testes da SPEC-12.
- **Ponta a ponta (`make e2e`):** `e2e/today-kairo.spec.ts` com CA10 a CA16.
- **Screenshots (`make screenshots`):** `e2e/telas/painel-hoje.spec.ts` com os 4 estados capturados.

## Passos de produção
nenhum

## Riscos e dúvidas
- Espaço em 667 × 375 px: relógio de 64 px, até 4 relógios secundários e os dois cartões com rodapé de falha. Se não couber, reduzir espaçamentos e a altura dos cartões dos relógios secundários, mantendo o relógio principal em 64 px; o CA10 confere.
- O kairo pode devolver eventos que cruzam o mês (ex.: começam no mês anterior): a fonte do mês atual já os traz se a rota usa a sobreposição do intervalo; o CA4 cobre o evento de vários dias no unitário.

## Histórico
- 2026-11-26: criação.
- 2026-11-26: aprovada.
