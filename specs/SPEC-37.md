# SPEC-37: Pomodoro e timer sincronizados no servidor

**Issue:** #37 · **PRD:** F7 (item 15 do M4), com F12 (preferências da produtividade) e F11 (atualização e estados) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-11-27

## Contexto
O F7 do PRD pede pomodoro (foco, pausa curta e pausa longa) e timer "sincronizados no servidor"; o F12 põe as preferências da produtividade em Configurações, guardadas só no servidor; o F11 define a atualização por fonte, só com o painel visível. O `docs/levantamento/reaproveitamento.md` (L10) manda trazer o `productivity-hub.tsx`, o `lib/pomodoro-session.ts`, os `lib/productivity-*.ts` e a rota `app/api/productivity/session` do Focus Dock, quebrando o componente de 878 linhas e tirando a cópia no `localStorage`. Os alertas (som, vibração, notificação e destaque) são o item 16 do fatiamento (#38) e ficam fora.

## Objetivo
O carrossel ganha o painel "Produtividade", com as abas Pomodoro e Timer, cujo estado fica numa tabela do servidor com o instante de término: a contagem continua depois de recarregar, aparece igual em outro aparelho e uma fase que termina com tudo fechado conta uma vez só.

## Comportamento esperado

### Estados de uma contagem
Pomodoro e timer têm cada um um estado próprio no servidor, independentes (os dois podem rodar juntos):

| Status | Guarda | O painel mostra |
|---|---|---|
| `idle` (parado) | a fase (pomodoro) ou a duração escolhida (timer) | a duração cheia: no pomodoro, a das preferências da fase; no timer, a escolhida |
| `running` | `endsAt` (instante de término, no relógio do servidor) e a duração da contagem | o tempo restante, contando a cada segundo |
| `paused` | o tempo restante em ms e a duração da contagem | o tempo restante, parado |
| `completed` | a fase ou a duração que terminou | `00:00` e "Concluído" |

- **Fim da contagem:** uma contagem `running` com `endsAt <= agora` (o próprio instante conta) está concluída. O servidor fecha a contagem (passa a `completed`) na primeira leitura ou ação que a encontra vencida, dentro de uma transação com a linha bloqueada; um foco concluído soma 1 ao contador de sessões **uma vez só**, não importa quantos aparelhos leiam ao mesmo tempo nem se nenhum estava aberto no término.
- **Tempo restante na tela:** `ceil((endsAt − agoraDoServidor) / 1000)` segundos, nunca negativo; resultado `0` ou negativo mostra `00:00` e "Concluído" e dispara uma busca imediata da fonte, para o servidor fechar a contagem. O "agora do servidor" é o relógio do aparelho corrigido pela diferença medida na última resposta (`serverNow` − instante em que a resposta chegou), para aparelhos com relógios diferentes mostrarem o mesmo tempo.
- **Formato:** `MM:SS` com dois dígitos cada; acima de 99 minutos, os minutos crescem (`180:00`).

### Ações do pomodoro
| Ação | Botão | Vale a partir de | Resultado | Em outro status |
|---|---|---|---|---|
| `select-mode` | "Foco", "Pausa curta", "Pausa longa" | qualquer status | `idle` na fase escolhida; para a contagem em andamento ou pausada; o contador não muda | — |
| `start` | "Iniciar" | `idle` | `running` com a duração da fase nas preferências atuais | `running` e `completed`: nada muda |
| `start` | "Continuar" | `paused` | `running` com `endsAt = agora + restante` | — |
| `pause` | "Pausar" | `running` | `paused` com o restante; se já venceu, fecha como `completed` | `idle`, `paused`, `completed`: nada muda |
| `reset` | "Reiniciar" | `running`, `paused` | `idle` na mesma fase; o contador não muda | `idle`, `completed`: nada muda |
| `next-phase` | "Próxima fase" | `completed` | `running` na fase seguinte, com a duração dela nas preferências | outros: nada muda |
| `dismiss` | "Dispensar" | `completed` | `idle` na mesma fase que terminou, com a duração cheia | outros: nada muda |

- **Fase seguinte:** depois de um foco, pausa longa se o contador (já somado) for múltiplo de 4 e maior que 0, senão pausa curta; depois de qualquer pausa, foco. Ex.: contador 3 → pausa curta; 4 → longa; 5 → curta; 8 → longa.
- **Contador de sessões:** soma 1 a cada foco concluído e nunca zera (nem sozinho, nem por reiniciar ou trocar de fase). Pausas concluídas não somam.
- **Nada começa sozinho:** ao concluir, o painel fica em "Concluído" até o usuário tocar "Próxima fase" ou "Dispensar".
- **Duração nova:** mudar as durações em `/settings` não altera uma contagem `running` ou `paused` (ela guarda a duração própria); vale para o próximo `start` ou `next-phase` e para o que o `idle` mostra.

### Ações do timer
| Ação | Botão | Vale a partir de | Resultado | Em outro status |
|---|---|---|---|---|
| `select-duration` | "5 min", "10 min", "15 min", "30 min" | qualquer status | `idle` com a duração escolhida; para a contagem em andamento ou pausada | — |
| `start` | "Iniciar" / "Continuar" | `idle` / `paused` | `running` (como no pomodoro) | `running`, `completed`: nada muda |
| `pause` | "Pausar" | `running` | `paused` (como no pomodoro) | outros: nada muda |
| `reset` | "Reiniciar" | `running`, `paused` | `idle` com a mesma duração | `idle`, `completed`: nada muda |
| `dismiss` | "Dispensar" | `completed` | `idle` com a mesma duração | outros: nada muda |

- Sem estado salvo, o timer começa `idle` com 5 min e o pomodoro `idle` em "Foco" com contador 0.

### Sincronização e concorrência
- O painel lê o estado pela fonte `productivity` do runtime (ADR 0004), a cada **10 s** só com o painel visível, velho depois de 30 s, com cache de leitura. Outro aparelho com o painel visível mostra a mudança em até 10 s; com o painel fora da tela, nenhuma requisição.
- Cada ação vai ao servidor, que a aplica sobre o estado atual da linha, bloqueada na transação. Duas ações quase juntas são aplicadas uma depois da outra: **vale a última aplicada**, e uma ação que não vale mais no status encontrado (ex.: "Pausar" num timer que o outro aparelho já pausou) não muda nada e devolve o estado atual.
- A resposta de uma ação traz o estado novo, que a tela mostra na hora, sem esperar a próxima busca.
- Enquanto uma ação de uma aba espera resposta, os botões daquela aba ficam desabilitados.
- Uma ação que não chega ao servidor ou falha mostra, abaixo dos botões, "Não foi possível salvar a ação. Tente de novo." em `role="alert"`, e a tela continua no último estado do servidor: nada vale só no aparelho. A mensagem some na próxima ação que der certo.
- O `localStorage` guarda só o cache de leitura do runtime; nenhuma ação é gravada nele.

### Durações do pomodoro em `/settings`
- Bloco "Produtividade" com "Foco", "Pausa curta" e "Pausa longa", em minutos inteiros de **1 a 180** (os dois limites aceitos), padrão 25 / 5 / 15, salvos com as outras preferências.
- Recusas, com a mensagem `Não foi possível salvar: <motivo>.` do formato da SPEC-10, sem gravar nada:
  - `a duração do foco deve ser um número inteiro de 1 a 180 minutos`
  - `a duração da pausa curta deve ser um número inteiro de 1 a 180 minutos`
  - `a duração da pausa longa deve ser um número inteiro de 1 a 180 minutos`
  
  para vazio, `0`, `181`, `-5`, `2.5`, `abc` ou qualquer texto não numérico (espaços em volta são ignorados).
- Valor guardado inválido (campo faltando, fora de 1–180, não inteiro, texto) vale o padrão 25 / 5 / 15 e o `PreferencesAlert` mostra a linha "Produtividade" com o link para `/settings` (ADR 0005).

## Telas

### produtividade
**Rota:** `/` (painel `productivity`, título "Produtividade", no fim do carrossel)

**O que aparece:**
- Duas abas no topo, "Pomodoro" e "Timer" (`role="tablist"`, alvo de 44 px); abre em "Pomodoro". Quando a outra aba tem contagem `running`, o rótulo dela leva o restante em mono (`Timer · 04:12`); `completed`, leva "· Concluído"; parada ou pausada, só o nome.
- **Aba Pomodoro:** o tempo em `Atkinson Hyperlegible Mono` `tabular-nums` peso 600, 64 px; abaixo, o nome da fase ("Foco", "Pausa curta", "Pausa longa") em 12 px maiúsculas com 0,08em, ou "Concluído" no `completed`, e "Pausado" ao lado da fase no `paused`. Os três botões de fase, cada um com o nome e a duração (`25 min`), a fase atual marcada com `aria-pressed="true"`. Quatro marcadores de sessão (preenchidos = contador % 4; com contador > 0 múltiplo de 4, os quatro) e o texto `0 sessões`, `1 sessão`, `N sessões`. Os botões de controle: `idle` "Iniciar" (primário) e "Reiniciar" desabilitado; `running` "Pausar" e "Reiniciar"; `paused` "Continuar" e "Reiniciar"; `completed` "Próxima fase" (primário) e "Dispensar", sem os botões de fase.
- **Aba Timer:** o tempo no mesmo estilo; abaixo "Timer", "Pausado" ou "Concluído"; os quatro botões de duração (`5 min`, `10 min`, `15 min`, `30 min`, o atual com `aria-pressed="true"`); os controles com as mesmas regras, e no `completed` só "Dispensar".
- O `SourceStatus` do runtime (atualizado, desatualizado, erro) no rodapé do painel, como nos outros painéis.
- Sem dado e com falha da leitura: "Produtividade indisponível." e o botão "Tentar de novo" no lugar das abas; sem sessão: "Sessão encerrada." com o link "Entrar", como no painel Tarefas.
- Cores só dos tokens do `docs/design.md`; nenhuma animação: o único movimento é o número contando depois de um "Iniciar".

**Ações:**
- Abas → trocam a aba mostrada, sem requisição e sem mexer em contagem.
- Cada botão de fase, de duração e de controle → a ação da tabela, com a resposta mostrada na hora.
- "Tentar de novo" → `refresh()` da fonte.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Aba Pomodoro, foco `idle`, durações padrão, contador 2 | sim |
| pomodoro-rodando | Linha gravada com foco `running` e `endsAt` 12 min 34 s depois do `serverNow`, contador 2 | sim |
| pomodoro-pausado | Linha com foco `paused`, restante 08:00, contador 2 | sim |
| pomodoro-concluido | Linha com foco `running` e `endsAt` no passado, contador 3 (abre como `completed`, contador 4) | sim |
| timer | Aba Timer, `idle` com 10 min; pomodoro `running` (o rótulo da aba Pomodoro com o restante) | sim |
| timer-rodando | Aba Timer, `running` com 03:00 restantes | sim |
| timer-concluido | Aba Timer, `running` com `endsAt` no passado | sim |
| erro-acao | Aba Pomodoro `idle`, `POST /api/productivity` interceptado com `500` depois de "Iniciar" | sim |
| erro | `GET /api/productivity` interceptado com `500`, sem cache | sim |
| carregando | Antes da primeira resposta, sem cache | não — dura menos que a captura |

**Referência:** nenhuma (a origem visual é o `components/productivity-hub.tsx` do Focus Dock, L10 do levantamento)

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- Os blocos existentes e, depois de "Modo noturno", o bloco `Produtividade` (legenda de 12 px em maiúsculas), com três campos "Foco", "Pausa curta" e "Pausa longa", `type="number"`, `min="1"`, `max="180"`, `step="1"`, `inputMode="numeric"`, rótulo visível acima, sufixo "min", altura mínima de 44 px e os valores salvos (padrão 25, 5 e 15).
- A linha de ajuda em 12 px `--muted-foreground`: "Uma duração nova vale a partir da próxima fase."

**Ações:**
- Mudar as durações → gravadas junto com as outras preferências em "Salvar".

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Os dados do `padrao` da SPEC-25, mais durações 50 / 10 / 30 | sim |
| vazio | Sem linha salva: 25 / 5 / 15 | sim |
| erro | Envio com foco `0` | não — a mensagem segue o formato já capturado nas telas anteriores |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração do Drizzle cria `productivity_timers` (chave `(user_id, kind)`, `user_id` ligado a `user.id` com `on delete cascade`) e a coluna nulável `pomodoro_durations` (`jsonb`) em `user_preferences`, aplicadas por `make db-migrate` em dev; o store lê e grava as duas | db: `src/lib/productivity/store.db.test.ts` e `src/lib/preferences/store.db.test.ts`; manual: `make db-migrate` em dev |
| CA2 | `applyAction` segue as tabelas "Ações do pomodoro" e "Ações do timer" para cada par ação × status, inclusive os "nada muda", e não muda o contador fora do fim de um foco | unitário: `src/lib/productivity/state.test.ts` |
| CA3 | Fim da contagem no limite: `settle` com `endsAt` igual a agora devolve `completed`; 1 ms antes, `running`; um foco concluído soma 1, uma pausa não soma; `settle` sobre `completed` não soma de novo | unitário: `state.test.ts` |
| CA4 | Fase seguinte: depois de foco com contador 3 → pausa curta, 4 → longa, 5 → curta, 8 → longa; depois de pausa curta ou longa → foco | unitário: `state.test.ts` |
| CA5 | Pausar com o restante ≤ 0 fecha como `completed` (com a soma do foco), não como `paused` com 0; continuar um `paused` com restante 08:00 grava `endsAt = agora + 480 000 ms` | unitário: `state.test.ts` |
| CA6 | Tempo na tela: restante de 1 ms mostra `00:01`; 0 e negativo mostram `00:00` e "Concluído" e disparam uma busca só; 60 min mostra `60:00`, 180 min `180:00`; a correção pelo `serverNow` faz um aparelho adiantado 5 min mostrar o mesmo restante | unitário: `src/lib/productivity/view.test.ts` e `src/components/productivity/use-countdown.test.tsx` com `vi.useFakeTimers` |
| CA7 | Contagem uma vez só: com a linha em foco `running`, `endsAt` no passado e contador 3, duas leituras simultâneas (`Promise.all`) gravam contador 4 e devolvem as duas `completed` com 4 | db: `store.db.test.ts` |
| CA8 | Duas ações simultâneas sobre o mesmo `kind` são aplicadas em série: `start` + `pause` em paralelo terminam num estado coerente de uma das ordens, nunca num `paused` sem restante nem num `running` sem `endsAt`; dois `start` em paralelo sobre `idle` deixam um `endsAt` só | db: `store.db.test.ts` |
| CA9 | `GET /api/productivity` com sessão devolve `{ pomodoro, timer, durations, serverNow }` com `Cache-Control: no-store`; sem linha salva, foco `idle` contador 0, timer `idle` 5 min e durações 25 / 5 / 15 | unitário: `src/app/api/productivity/route.test.ts` |
| CA10 | Linha guardada inválida (status `xyz`, `running` sem `endsAt`, `mode` desconhecido, duração do timer `7`) vale o `idle` padrão daquele `kind`, sem erro na tela; a próxima ação grava por cima | unitário: `src/lib/productivity/parse-row.test.ts`; db: `store.db.test.ts` |
| CA11 | O painel "Produtividade" aparece no fim do carrossel para quem já tinha salvo a ordem dos painéis sem ele, e pode ser ocultado, reordenado e escolhido como inicial em `/settings` | unitário: `src/lib/panels/resolve-panels.test.ts` e `src/app/settings/settings-form.test.tsx`; e2e: `e2e/productivity.spec.ts` |
| CA12 | Pomodoro de ponta a ponta: "Iniciar" mostra a contagem a partir de `25:00`; "Pausar" para; recarregar a página mantém o restante pausado; "Continuar" retoma; "Reiniciar" volta a `25:00` com o mesmo contador; trocar para "Pausa curta" para a contagem e mostra `05:00` | e2e: `e2e/productivity.spec.ts` |
| CA13 | Recarregar com contagem `running` mostra o restante correto (± 1 s) sem nova ação | e2e: `e2e/productivity.spec.ts` |
| CA14 | Sincronização entre aparelhos: dois contextos com a mesma sessão e o painel visível; o contexto A toca "Iniciar"; o B, depois de avançar 10 s no relógio (`page.clock`), mostra a contagem com o mesmo restante (± 1 s); o B pausa e o A mostra "Pausado" no próximo ciclo | e2e: `e2e/productivity.spec.ts` |
| CA15 | Painel fora da tela não busca: com outro painel atual, nenhuma chamada a `/api/productivity` em 30 s (relógio avançado); ao voltar, a busca acontece na hora | e2e: `e2e/productivity.spec.ts` |
| CA16 | Fase concluída com tudo fechado: com a linha gravada em foco `running`, `endsAt` 1 min no passado e contador 3, abrir o painel mostra "Concluído", `4 sessões`, "Próxima fase" e "Dispensar", sem contagem rodando; recarregar e abrir em dois contextos mantém 4; "Próxima fase" inicia a pausa longa com `15:00`; "Dispensar" volta a foco `idle` `25:00` | e2e: `e2e/productivity.spec.ts` |
| CA17 | Fim da contagem com o painel aberto: com `endsAt` 3 s no futuro, ao chegar a `00:00` o painel mostra "Concluído" e, depois da busca, o contador somado; nada começa sozinho nos 30 s seguintes | e2e: `e2e/productivity.spec.ts` |
| CA18 | Pomodoro e timer independentes: com o pomodoro `running`, iniciar, pausar e reiniciar o timer não muda o pomodoro, e vice-versa; o rótulo da aba de fora mostra o restante (`Pomodoro · MM:SS`) ou "· Concluído" | unitário: `src/components/productivity/productivity-panel.test.tsx`; e2e: `e2e/productivity.spec.ts` |
| CA19 | Timer: os quatro botões mostram `05:00`, `10:00`, `15:00`, `30:00` e marcam o atual; escolher outra duração com o timer rodando para a contagem; ao concluir, só "Dispensar", que volta ao `idle` com a mesma duração | unitário: `productivity-panel.test.tsx`; e2e: `e2e/productivity.spec.ts` |
| CA20 | Ação que não chega ao servidor: com `POST /api/productivity` respondendo `500` ou sem rede, "Iniciar" mostra "Não foi possível salvar a ação. Tente de novo." em `role="alert"`, a tela continua em `idle` `25:00` e o banco não muda; a próxima ação certa tira a mensagem | unitário: `productivity-panel.test.tsx`; e2e: `e2e/productivity.spec.ts` com `page.route` |
| CA21 | Leitura com falha: sem cache e com `GET` `500`, "Produtividade indisponível." e "Tentar de novo", que busca de novo; com cache e falha, o último estado e o `SourceStatus` em desatualizado/erro | unitário: `productivity-panel.test.tsx`; e2e: `e2e/productivity.spec.ts` |
| CA22 | Durações em `/settings`: o bloco "Produtividade" mostra os salvos; salvar 50 / 10 / 30 faz o foco `idle` mostrar `50:00` e o botão "Foco" `50 min`; uma contagem `paused` com 08:00 continua 08:00 depois de salvar, e depois de "Reiniciar" mostra `50:00`; os campos têm alvo de pelo menos 44 px | unitário: `settings-form.test.tsx`; e2e: `e2e/productivity.spec.ts` com `boundingBox()` |
| CA23 | `parsePreferences` devolve 25 / 5 / 15 sem alerta para coluna nula; devolve o valor salvo para `{focus:1, shortBreak:180, longBreak:15}`; devolve o padrão com `invalid` contendo `"pomodoroDurations"` para campo faltando, `0`, `181`, `2.5`, texto; com valor inválido no banco, `/` e `/settings` seguem utilizáveis e o `PreferencesAlert` mostra "Produtividade" | unitário: `src/lib/preferences/parse.test.ts` e `src/app/preferences-alert.test.tsx`; e2e: `e2e/productivity.spec.ts` grava o valor inválido |
| CA24 | Entrada vazia ou inválida em `/settings` (inclusive texto malicioso) e abuso de limite: `1` e `180` são aceitos e gravados; vazio, `0`, `181`, `-5`, `2.5`, `abc` e `<script>alert(1)</script>` em cada um dos três campos são recusados com a mensagem exata do campo em `role="alert"`, sem interpretar o texto como HTML, e nada é gravado | unitário: `parse.test.ts`; e2e: `e2e/productivity.spec.ts` |
| CA25 | Entrada inválida na API (inclusive texto malicioso) e abuso de limite: `POST /api/productivity` com corpo que não é JSON, `Content-Type` diferente de `application/json`, `kind` desconhecido, `action` desconhecida, `mode` `<script>`, `minutes` `0`, `7`, `31` ou `"10"`, campo a mais, ou corpo acima de 1 KB responde `400` com `{ "error": "invalid_request" }` e não altera a tabela | unitário: `src/lib/productivity/request.test.ts` e `route.test.ts`; e2e: `e2e/productivity.spec.ts` com `request.post` |
| CA26 | ID de outro usuário: com uma linha de outro usuário gravada direto no banco (timer `running`), `GET /api/productivity?userId=<outro>` e `POST` com `"userId": "<outro>"` no corpo (este recusado por campo a mais) não leem nem alteram a linha dele; a resposta é sempre a do usuário da sessão | db: `store.db.test.ts`; e2e: `e2e/productivity.spec.ts` |
| CA27 | Sessão ausente: sem sessão, `GET` e `POST /api/productivity` respondem `401` com `{ "error": "unauthorized" }` sem tocar no banco, e `/` redireciona para `/login`; com os cookies apagados com o painel aberto, a próxima busca mostra "Sessão encerrada." com "Entrar", e uma ação mostra a mensagem de falha sem gravar | unitário: `route.test.ts` com `requireSession` rejeitando; e2e: `e2e/productivity.spec.ts` com `context.clearCookies()` |
| CA28 | Duplo envio: dois toques seguidos em "Iniciar" fazem um `POST` só (botões desabilitados até a resposta) e deixam um `endsAt` só no banco; dois `POST` `start` em paralelo pela API deixam o mesmo `endsAt` do primeiro aplicado; dois toques em "Salvar" em `/settings` fazem um envio por vez, como na SPEC-25 | e2e: `e2e/productivity.spec.ts` |
| CA29 | O `docs/design.md` ganha a seção "Painel Produtividade" (abas, tempo, botões de fase e duração, marcadores de sessão, estados) e o bloco "Produtividade" em "Tela de configurações", sem reformatar o resto, e uma linha no Histórico; nenhum `.tsx` usa cor hex solta | manual: leitura; `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA30 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os pares de `produtividade` com `Captura: sim` (`padrao`, `pomodoro-rodando`, `pomodoro-pausado`, `pomodoro-concluido`, `timer`, `timer-rodando`, `timer-concluido`, `erro-acao`, `erro`) e atualizando `configuracoes--padrao` e `configuracoes--vazio`, cada um em `--celular` e `--computador` | manual: saída dos comandos e arquivos em `screenshots/` |

## Fora de escopo
- Alertas da #38: destaque ou animação de alerta, som, vibração, notificação, aviso fora do painel e as preferências de alerta. Aqui só o estado "Concluído" no painel.
- Cronômetro (a aba "Cronômetro" do Focus Dock).
- Planejamento do foco (próximos compromissos e tarefas ao lado do pomodoro, `focus-planning-panel.tsx`).
- Duração livre no timer.
- Zerar o contador de sessões (botão ou por dia).
- Atualização em tempo real (SSE ou WebSocket) e uso sem servidor.
- Histórico de sessões ou estatísticas.

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: tabela `productivityTimers` e coluna `pomodoroDurations` em `userPreferences`; `drizzle/0005_*.sql` gerada por `make db-generate`.
- `src/lib/productivity/types.ts`: `TimerKind`, `PomodoroMode`, `TimerStatus`, `PomodoroState`, `TimerState`, `ProductivityResponse`, `ProductivityAction`.
- `src/lib/productivity/state.ts` (puro): `settle(state, now)`, `applyAction(state, action, durations, now)`, `nextMode(mode, completedFocus)`, os padrões e `TIMER_PRESETS = [5, 10, 15, 30]`.
- `src/lib/productivity/parse-row.ts` (puro): linha do banco → estado, com o `idle` padrão para linha inválida.
- `src/lib/productivity/request.ts` (puro): valida o corpo do `POST`.
- `src/lib/productivity/view.ts` (puro): `remainingSeconds(endsAt, serverNow)`, `formatClock(seconds)`, `sessionsLabel(n)`, marcadores.
- `src/lib/productivity/store.ts` (`server-only`): `readProductivity(userId, now)` e `runProductivityAction(userId, action, now)`, ambos em `getDb().transaction`, com `insert … on conflict do nothing` da linha padrão e `select … .for("update")`, `settle`, a ação e a gravação.
- `src/lib/productivity/fetch-productivity.ts` e `src/lib/productivity/source.ts`: `productivitySource = defineSource({ key: "productivity", fetcher, ...refreshPolicies.productivity, cache: true })`.
- `src/lib/runtime/refresh-policies.ts`: `productivity: policy(10 * SECOND, 30 * SECOND)`.
- `src/app/api/productivity/route.ts`: `GET` e `POST`, com `requireSession()` antes de tudo e erros no formato do ADR 0007 (`{ error }`).
- `src/components/productivity/productivity-panel.tsx` (abas, estados de leitura, `useSource`), `pomodoro-tab.tsx`, `timer-tab.tsx`, `countdown-display.tsx` e `use-countdown.ts` (tique de 1 s só com contagem `running`, correção pelo `serverNow`, busca única ao chegar a 0) e `use-productivity-action.ts` (envio, pendência, erro e o estado devolvido).
- `src/app/panels.tsx`: `{ id: "productivity", title: "Produtividade", content: <ProductivityPanel /> }` no fim do registro.
- `src/lib/preferences/pomodoro-durations.ts` (padrão, limites, validação), `parse.ts` (`InvalidField` `"pomodoroDurations"`, `parsePreferences` e `parsePreferencesForm` com `pomodoroFocus`, `pomodoroShortBreak`, `pomodoroLongBreak`), `store.ts`; `src/app/settings/settings-form.tsx` (bloco "Produtividade"); `src/app/preferences-alert.tsx` (linha "Produtividade").
- `docs/design.md`: seção "Painel Produtividade" e bloco em "Tela de configurações".
- Testes: `e2e/productivity.spec.ts` (novo), `e2e/telas/produtividade.spec.ts` (novo, alimenta o `make screenshots`), `e2e/telas/configuracoes.spec.ts`, `e2e/db.ts` (gravar e ler linhas de `productivity_timers` e `pomodoroDurations`, criar o segundo usuário), e o ajuste de `e2e/carousel.spec.ts` e `e2e/preferences.spec.ts` no que contar os painéis.

**Dados:**
```
productivity_timers (nova)
  user_id         text not null references "user"(id) on delete cascade
  kind            text not null          -- "pomodoro" | "timer" (validado no código)
  mode            text null              -- pomodoro: "focus" | "short-break" | "long-break"; timer: null
  status          text not null          -- "idle" | "running" | "paused" | "completed"
  duration_ms     integer not null       -- duração da contagem atual (timer: a escolhida)
  ends_at         timestamptz null       -- só em running
  remaining_ms    integer null           -- só em paused
  completed_focus integer not null default 0  -- contador de sessões (pomodoro)
  updated_at      timestamptz not null default now()
  primary key (user_id, kind)

user_preferences (coluna nova)
  pomodoro_durations jsonb null  -- { focus: 1..180, shortBreak: 1..180, longBreak: 1..180 } em minutos
```

**Interfaces:**
- `GET /api/productivity` → `200 { pomodoro: { mode, status, durationMs, endsAt: string | null, remainingMs: number | null, completedFocus }, timer: { status, durationMs, endsAt, remainingMs }, durations: { focus, shortBreak, longBreak }, serverNow: string }`; `401 { error: "unauthorized" }`; `500 { error: "internal" }`.
- `POST /api/productivity` com `Content-Type: application/json` e corpo ≤ 1 KB, um de:
  - `{ kind: "pomodoro", action: "select-mode", mode }`
  - `{ kind: "pomodoro", action: "start" | "pause" | "reset" | "next-phase" | "dismiss" }`
  - `{ kind: "timer", action: "select-duration", minutes: 5 | 10 | 15 | 30 }`
  - `{ kind: "timer", action: "start" | "pause" | "reset" | "dismiss" }`
  
  → `200` com o mesmo corpo do `GET`; `400 { error: "invalid_request" }`; `401`; `500`.

**Decisões:**
- Abas "Pomodoro" e "Timer" num painel "Produtividade", sem cronômetro (recomendação da triagem) — o F7 cita só os dois e o contrato de sessão do Focus Dock sincroniza só esses. Alternativa descartada: trazer a aba "Cronômetro".
- Planejamento do foco fora (recomendação da triagem) — o F7 não o cita e o `reaproveitamento.md` não lista o `focus-planning-panel.tsx`. Alternativa descartada: mostrar os dados do kairo ao lado do pomodoro.
- Ciclo com "Concluído", "Próxima fase" e "Dispensar", pausa longa depois de cada 4º foco e contador que não zera sozinho (recomendação da triagem) — é o `productivity-hub.tsx` e o "Nada se mexe sozinho" do `docs/design.md`; trocar de fase ou reiniciar para a contagem sem zerar o contador. Alternativas descartadas: emendar as fases; zerar o contador a cada dia.
- "Dispensar" deixa a mesma fase parada com a duração cheia — é o que o Focus Dock faz. Alternativa descartada: deixar a fase seguinte parada, pronta para iniciar.
- Timer com 5, 10, 15 e 30 min, sem duração livre (recomendação da triagem) — é a tela do Focus Dock e mantém cada ação em até dois toques. Alternativa descartada: duração livre de 1 a 180 min.
- Durações do pomodoro em `/settings`, 1 a 180 min, padrão 25 / 5 / 15, só no servidor, sem alterar contagem em andamento (recomendação da triagem) — F12, ADR 0005 e os limites de `lib/productivity-settings.ts`. Alternativa descartada: durações fixas nesta issue.
- Estado no servidor com o instante de término, pomodoro e timer independentes, outro aparelho atualizando pelo runtime, última ação vale, `localStorage` só como cache e erro quando a ação não chega (recomendação da triagem) — F7, F11 e o `saveProductivitySession` do Focus Dock. Alternativas descartadas: tempo real por SSE/WebSocket (ADR 0004); uso sem servidor.
- Intervalo de 10 s, velho após 30 s — o outro aparelho mostra a mudança em até 10 s com 6 requisições por minuto só com o painel visível; a contagem em si roda no aparelho a partir do `endsAt`. Alternativa descartada: 5 s, como o Spotify, que dobra as requisições sem ganho para uma contagem em minutos.
- Ações como comandos (`start`, `pause`…) aplicados pelo servidor sobre a linha bloqueada (`select … for update`), não o estado inteiro enviado pelo aparelho como no `PATCH` do Focus Dock — o servidor calcula o restante com o próprio relógio, a contagem de sessões não se duplica e um aparelho desatualizado não sobrescreve o estado com uma cópia velha. Alternativa descartada: `PATCH` do estado completo com "última gravação vence".
- O fim da contagem é fechado na leitura (`GET` e ações), sem tarefa agendada no servidor — com o `endsAt` guardado, o resultado é o mesmo e não há processo a mais para um usuário único. Alternativa descartada: job no servidor que fecha as contagens vencidas.
- Ações por `POST /api/productivity` (route handler com JSON), não por Server Action como a conclusão de tarefas (SPEC-16) — o mesmo recurso do `GET`, com validação explícita do corpo, e o e2e consegue mandar corpos adversariais com `request.post`. A exigência de `Content-Type: application/json` força o preflight de CORS numa chamada de outra origem, e o cookie da sessão é `SameSite=Lax`. Alternativa descartada: Server Action, que o e2e não chama direto.
- Tabela própria `productivity_timers`, uma linha por `kind`, colunas em `text` sem `enum`, validadas no código como no ADR 0005 — o estado muda a cada ação e precisa de bloqueio de linha, o que não combina com uma coluna em `user_preferences`. Alternativa descartada: coluna `jsonb` em `user_preferences`.

**Fontes da documentação:**
- drizzle-orm 0.45.4 — Context7 `/drizzle-team/drizzle-orm-docs` (transações; versão não confirmada, serviu a doc atual) e `node_modules/drizzle-orm/pg-core/query-builders/select.d.ts` (`for(strength: LockStrength)`, com `'update'`).
- next 16.4.6 — `node_modules/next/dist/docs/01-app/03-api-reference/01-directives/use-server.md` (comparação com Server Action); route handlers seguem o padrão já usado em `src/app/api/tasks/route.ts`.
- gh 2.105.0 — o desenho técnico não usa o `gh`.

**ADR:** nenhum (a tabela segue o padrão do ADR 0005 e a fonte segue o ADR 0004; a decisão vale só para esta funcionalidade)

## Testes
- **Unitários (`make test`, projeto `unit`):** `state.test.ts` (tabelas de ações, limites do fim, fase seguinte, pausa no limite: CA2–CA5), `view.test.ts` e `use-countdown.test.tsx` (formato, correção de relógio, busca única: CA6), `parse-row.test.ts` (CA10), `request.test.ts` (CA25), `route.test.ts` (CA9, CA25, CA27), `productivity-panel.test.tsx` (abas, rótulos, botões por status, erro de ação e de leitura: CA18–CA21), `resolve-panels.test.ts` e `settings-form.test.tsx` (CA11, CA22), `parse.test.ts` e `preferences-alert.test.tsx` (CA23, CA24), `refresh-policies.test.ts` (política `productivity`).
- **Banco (`make test`, projeto `db`, `skopia_test`):** `src/lib/productivity/store.db.test.ts` (CA1, CA7, CA8, CA10, CA26) e `src/lib/preferences/store.db.test.ts` (CA1).
- **Ponta a ponta (`make e2e`):** `e2e/productivity.spec.ts` grava linhas com `endsAt` relativo ao relógio do servidor para não esperar minutos reais, usa `page.clock` só para os ciclos de atualização do runtime no navegador e dois contextos com a mesma sessão para a sincronização (CA11–CA28).
- **Telas (`make screenshots`):** `e2e/telas/produtividade.spec.ts` e `e2e/telas/configuracoes.spec.ts` (CA30).

## Passos de produção
- Rodar a migração `drizzle/0005_*.sql` (`productivity_timers` e `user_preferences.pomodoro_durations`) no deploy, como as migrações anteriores. Sem dado a migrar.

## Riscos e dúvidas
- O `endsAt` é do relógio do servidor; se o servidor estiver com o relógio errado, todos os aparelhos erram juntos (mas igual). A correção do aparelho usa uma medida só por resposta, com erro da ordem da latência (< 1 s).
- Com a aba do navegador oculta, o runtime pausa a fonte; ao voltar, o tique local mostra o restante certo na hora, e a busca traz o que outro aparelho mudou.
- O tique de 1 s re-renderiza só o mostrador; o resto do painel não deve depender dele, para não pesar no aparelho do painel.
- O e2e depende de gravar estados direto no banco com instantes relativos ao servidor; um teste que dependa do tempo real (CA17) usa folga de alguns segundos para não oscilar no CI.

## Histórico
- 2026-11-27: criação.
- 2026-11-27: aprovada.
