# SPEC-38: Alertas do pomodoro: visual, som, vibração e notificação

**Issue:** #38 · **PRD:** F7 (item 16 do M4), com F12 (preferências no servidor) e F11 (política de atualização) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-01

## Contexto
A `SPEC-37` entregou o painel Produtividade (Pomodoro e Timer sincronizados no servidor) com o estado visual "Concluído", deixando de fora os alertas e as preferências de alerta. O F7 do PRD pede alerta visual, som, vibração e notificação ao concluir uma contagem, e o F12 determina que as preferências do usuário fiquem guardadas só no servidor. Esta entrega adiciona os alertas multi-canal (inclusive aviso discreto quando outro painel do carrossel está ativo), a deduplicação entre abas do mesmo navegador e a configuração em `/settings` com degradação graciosa conforme o suporte do navegador.

## Objetivo
Ao concluir uma contagem do pomodoro ou do timer com uma sessão aberta e após confirmação do servidor, o usuário recebe os alertas configurados (visual no painel e discreto fora dele, som, vibração e notificação do navegador) com deduplicação entre as abas do mesmo navegador, sem repetir em recargas e respeitando as preferências salvas no servidor.

## Comportamento esperado

### Preferências de alerta e estado local do navegador
- As preferências de alerta ficam em `user_preferences.productivity_alerts` no servidor:
  - `alertMode`: `"visual"` ("Só visual"), `"visual-vibration"` ("Visual e vibração") ou `"visual-sound"` ("Visual e som", padrão).
  - `notifyOnComplete`: `boolean` (padrão `false`).
- Permissões e capacidades do aparelho permanecem locais ao navegador:
  - `Notification.permission` (`"granted"`, `"denied"`, `"default"` ou indisponível quando `"Notification" in window` é falso).
  - Desbloqueio de `AudioContext` por gesto do usuário (`resume()` ligado a clique/toque nos botões "Iniciar", "Continuar" no painel Produtividade e "Testar som" em `/settings`).
  - Suporte a vibração (`typeof navigator.vibrate === "function"`), observando que navegadores móveis/desktop variam (ausente em Safari/iOS e Firefox 129+, e exige ativação prévia por gesto no Chrome).
- Salvar preferências no servidor não é bloqueado quando o navegador atual não suporta som, vibração ou notificação (a preferência vale para a conta em qualquer aparelho), mas a tela `/settings` diferencia claramente **suporte do navegador**, **permissão concedida** e **ativação local** (ex.: áudio desbloqueado).

### Observação global, confirmação no servidor e economia de requisições
- Um observador global no `PanelDeck` acompanha o estado de `productivity` independentemente do painel ativo no carrossel, sem depender da montagem de `ProductivityPanel`.
- **Sem polling ocioso:**
  - Quando o painel Produtividade está ativo, vale o polling de 10 s do `productivitySource` (política da `SPEC-37`).
  - Quando outro painel está ativo, o observador **não** faz polling periódico se `pomodoro` e `timer` estiverem `idle`, `paused` ou `completed`.
  - Havendo ao menos uma contagem `running`, o observador agenda um único timer para o próximo `endsAt` conhecido (corrigido pelo `clockOffsetMs`).
- **Confirmação obrigatória pelo servidor:**
  - O vencimento local de `endsAt` **nunca** é suficiente para emitir som, vibração, notificação ou aviso global.
  - Ao atingir `endsAt` localmente, o observador dispara uma leitura `GET /api/productivity` para confirmar no servidor.
  - Os alertas só são emitidos quando a resposta do servidor confirma `status === "completed"` para aquele `kind` **e** a sessão estava acompanhando aquela mesma contagem `running` (mesmo `endsAt` esperado antes da transição).
- **Cenários de divergência, falha transitória e recuperação limitada:**
  - **Contagem pausada, reiniciada ou substituída:** se o servidor devolver `idle`, `paused` ou `running` com **outro `endsAt`**, o observador descarta a expectativa anterior sem emitir alerta e passa a acompanhar o novo `endsAt` (se `running`) ou volta a ficar ocioso.
  - **Snapshot inicial desatualizado ou retorno à aba:** na montagem fora do painel Produtividade (se não houver snapshot recente no cache) e ao retornar à aba (`visibilitychange` para `"visible"`), o observador faz uma única leitura `GET /api/productivity` para sincronizar o snapshot. Se o snapshot inicial ou essa leitura de retorno já trouxer `completed` para algo que a sessão **não** estava acompanhando como `running`, não dispara som, vibração, notificação nem aviso global (apenas o painel Produtividade mostra "Concluído").
  - **Falha transitória na leitura de confirmação:** se `GET /api/productivity` falhar (erro de rede ou 5xx) no momento da confirmação, o observador faz no máximo **3 tentativas** com backoff (`1 s`, `2 s`, `4 s`) enquanto a aba estiver visível e a sessão válida. Esgotadas as 3 tentativas, encerra a recuperação (sem loop infinito nem polling ocioso), retomando apenas em nova ação, retorno à aba ou abertura do painel Produtividade.
  - **Mudança de relógio ou sessão expirada:** cada resposta recalcula `clockOffsetMs` a partir de `serverNow`. Se o servidor responder `401` (`UnauthorizedError`), o observador para imediatamente, sem novas tentativas e sem emitir alertas.

### Sincronização entre abas vs. limites entre dispositivos
- `BroadcastChannel` (`"skopia:productivity-sync"`) e `localStorage` (`storage` event) sincronizam apenas abas e janelas do **mesmo navegador e origem** — não sincronizam dispositivos diferentes (ex.: celular vs. computador).
- A sincronização entre dispositivos diferentes continua sendo exclusivamente a da `SPEC-37` (leitura de `GET /api/productivity` ao abrir o painel/retornar à aba e polling de 10 s enquanto o painel Produtividade está visível). Não há WebSocket, SSE, push ou sincronização em tempo real nesta entrega, nem promessa de alerta em dispositivo que não estava observando a contagem em andamento.

### Deduplicação atômica entre abas e recargas
- **Identidade do evento:** cada conclusão é identificada por `<userId>:<kind>:<endsAt>` (ex.: `u1:pomodoro:2026-12-01T22:30:00.000Z`), distinguindo `pomodoro` de `timer` mesmo em conclusões simultâneas e distinguindo execuções sucessivas.
- **Aquisição exclusiva (`claimAlertEmission`):**
  - Quando `navigator.locks` está disponível (contextos seguros HTTPS e `localhost`), a aba solicita um lock exclusivo não bloqueante: `navigator.locks.request("skopia:alert:" + eventId, { mode: "exclusive", ifAvailable: true }, callback)`.
  - Se outra aba já detiver o lock (`lock === null`), a chamada retorna `false` imediatamente e não emite.
  - Dentro do lock exclusivo, a aba verifica se `eventId` já consta no registro persistente (`localStorage`, chave `skopia:productivity-alerts:<userId>`, limitado aos últimos 20 IDs). Se já constar, retorna `false`. Caso contrário, grava o `eventId` no `localStorage` **antes** de liberar o lock e **antes** de disparar som/vibração/notificação, retornando `true`.
  - O `BroadcastChannel` é usado apenas para propagar mudanças de estado (`endsAt`, pausa, dispensa) entre abas, nunca como garantia de exclusividade.
- **Indisponibilidade de coordenação ou armazenamento:**
  - Se `navigator.locks` não estiver disponível (contexto não seguro sem HTTPS ou navegador sem suporte), faz fallback para verificação + gravação em `localStorage` combinada com `Set` em memória da aba (preservando o estado visual de conclusão sem quebrar o fluxo).
  - Se `localStorage` estiver indisponível ou lançar exceção (modo privado restrito / cota), usa o `Set` em memória da aba dentro do lock (evita repetição na aba atual sem impedir o estado visual).
- **Limites da garantia de entrega e encerramento durante emissão:**
  - Como o `eventId` é persistido antes do disparo dos efeitos para priorizar a prevenção de duplicatas, se a aba for encerrada ou suspensa pelo navegador durante a emissão, outra aba não repetirá o alerta. Não há garantia *exactly-once* diante de falhas arbitrárias ou encerramento abrupto do navegador.
- **Sessão fechada e recargas:**
  - Se todas as abas estavam fechadas no término, ao abrir a página não há transição `running` → `completed` observada na sessão aberta; apenas o estado visual "Concluído" aparece no painel Produtividade.
  - Recarregar a página ou alternar painéis não repete um alerta já emitido porque a identidade permanece registrada no `localStorage`.

### Modo noturno
- Enquanto o modo noturno (`NightModeLayer`) estiver ativo, nenhum som, vibração, notificação ou aviso global sobreposto é disparado.
- Uma contagem que concluir durante o modo noturno **não** dispara alerta sonoro, vibratório, notificação nem aviso global tardio quando o modo noturno terminar (fim da janela horária ou desativação em Configurações); o estado visual "Concluído" permanece disponível no painel Produtividade.

### Canais de alerta e conclusão simultânea
1. **Visual no painel Produtividade:** no estado `completed`, mantém "Concluído" com destaque visual discreto em `--accent` (sem animação).
2. **Aviso discreto fora do painel Produtividade:** quando a conclusão é confirmada nesta sessão enquanto outro painel está ativo (e fora do modo noturno), exibe um aviso discreto no topo/canto livre da tela (acima do carrossel, respeitando `env(safe-area-inset-*)`, sem bloquear swipe/setas/botões e sem trocar automaticamente de painel), com ações "Abrir" (vai ao painel Produtividade) e "Fechar" (oculta o aviso localmente sem alterar o servidor). Some automaticamente ao navegar ao painel Produtividade ou se o servidor deixar de reportar `completed`.
3. **Conclusão simultânea:** se pomodoro e timer concluírem no mesmo instante ou em sequência próxima, cada um tem sua própria identidade (`pomodoro:...` e `timer:...`), dispara seus alertas independentemente e o aviso global fora do painel lista ambos ("Pomodoro concluído · Timer concluído" ou itens empilhados) sem sobrescrever um ao outro.
4. **Som (`alertMode === "visual-sound"`):** sintetiza um chime curto via Web Audio API (`AudioContext`, dois tons em sequência sem arquivo externo), checando `state === "suspended"` e degradando silenciosamente se não houver gesto prévio ou se falhar.
5. **Vibração (`alertMode === "visual-vibration"`):** chama `navigator.vibrate([200, 100, 200])` quando suportado, degradando silenciosamente quando ausente ou bloqueado.
6. **Notificação do navegador (`notifyOnComplete === true`):** chama `new Notification(título, { body, tag })` com `tag` igual à identidade do evento apenas quando `"Notification" in window` e `Notification.permission === "granted"`. Sem suporte ou permissão, degrada silenciosamente sem impedir os demais canais nem o funcionamento do pomodoro/timer.

### Limites de suspensão pelo navegador/SO
- Navegadores móveis e sistemas operacionais podem suspender abas em segundo plano, adiar timers JS ou encerrar processos minimizados. A entrega pontual de som, vibração e notificação depende de a aba permanecer ativa e não suspensa no momento do término; ao retornar, o estado no servidor é sincronizado e o estado visual "Concluído" é garantido.

## Telas

### produtividade
**Rota:** `/` (painel `productivity`)

**O que aparece:**
- Os mesmos elementos da `SPEC-37` (`Pomodoro` / `Timer`, tempo, controles, marcadores, `SourceStatus`).
- No estado `completed`, destaque visual em `--accent` no indicador de conclusão (rótulo "Concluído" e badge/borda discreta em `--accent`), sem animação.

**Ações:**
- Tocar "Iniciar" ou "Continuar" → além de enviar a ação, chama `unlockAudio()` (`AudioContext.resume()`) no gesto do usuário.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Aba Pomodoro `idle` (coberto na SPEC-37; sem mudança visual em `idle`) | não — sem mudança visual no estado `idle` |
| pomodoro-concluido | Linha com foco `running` e `endsAt` no passado | sim |

**Referência:** nenhuma

### aviso-produtividade
**Rota:** `/` (exibido sobre o carrossel quando o painel ativo **não** é `productivity` e o modo noturno está desligado)

**O que aparece:**
- Cartão/pill discreto em `--card` com fio de 1 px em `--border` (ponto indicador em `--accent`), texto em 14 px ("Pomodoro concluído", "Timer concluído" ou ambos), botão "Abrir" (texto em `--accent`, alvo >= 44 px) e botão "Fechar" (fantasma, alvo >= 44 px), posicionado sem cobrir "Configurações" nem bloquear a navegação do carrossel.

**Ações:**
- "Abrir" → navega o carrossel para o painel `productivity` (e oculta o aviso).
- "Fechar" → oculta o aviso visual global na sessão atual.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Painel `today` ativo; conclusão do pomodoro confirmada pelo servidor durante a sessão | sim |
| simultaneo | Painel `today` ativo; pomodoro e timer confirmados na mesma sessão | sim |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- No bloco existente `Produtividade`, logo abaixo das durações e do texto de ajuda das durações:
  - Grupo de rádios "Alertas" (`12 px` maiúsculas) com as 3 opções: "Só visual" (`visual`), "Visual e vibração" (`visual-vibration`) e "Visual e som" (`visual-sound`), alvo >= 44 px.
  - Indicação de disponibilidade de vibração quando `navigator.vibrate` não estiver disponível ("Vibração indisponível neste navegador.").
  - Botão "Testar som" (botão secundário com borda, alvo >= 44 px) e texto de estado do áudio ao lado ("Áudio ativado neste navegador", "Toque para ativar o áudio" ou "Áudio indisponível neste navegador").
  - Caixa de seleção "Notificação do navegador" (`notifyOnComplete`, alvo >= 44 px), texto diferenciando suporte e permissão ("Permissão: permitida", "Permissão: bloqueada no navegador", "Permissão: não solicitada" ou "Notificações indisponíveis neste navegador") e, quando `Notification.permission === "default"`, botão "Permitir notificações" (secundário, alvo >= 44 px).

**Ações:**
- "Testar som" → desbloqueia o `AudioContext`, toca o chime de alerta e atualiza o estado local do áudio (não envia o formulário).
- "Permitir notificações" → chama `Notification.requestPermission()` e atualiza o estado exibido da permissão.
- "Salvar" → persiste `alertMode` e `notifyOnComplete` junto com as demais preferências no servidor.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Preferências salvas com `visual-sound`, `notifyOnComplete: true`, permissão mockada como `granted` | sim |
| indisponivel | Navegador simulado sem `vibrate` e sem `Notification` | sim |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração do Drizzle adiciona a coluna nulável `productivity_alerts` (`jsonb`) em `user_preferences`, aplicada por `make db-migrate` em dev; `getUserPreferences` e `saveUserPreferences` leem e gravam `{ alertMode, notifyOnComplete }` | db: `src/lib/preferences/store.db.test.ts`; manual: `make db-migrate` |
| CA2 | `parsePreferences` devolve `{ alertMode: "visual-sound", notifyOnComplete: false }` sem alerta quando `productivity_alerts` é nulo; devolve o valor salvo quando válido; devolve o padrão e inclui `"productivityAlerts"` em `invalid` para JSON/tipo desconhecido, `alertMode` fora dos 3 valores ou `notifyOnComplete` não booleano; `PreferencesAlert` mostra a linha "Produtividade" | unitário: `src/lib/preferences/parse.test.ts`, `src/app/preferences-alert.test.tsx` |
| CA3 | `parsePreferencesForm` aceita `"visual"`, `"visual-vibration"`, `"visual-sound"` e `"notifyOnComplete"` booleano; recusa `alertMode` inválido (inclusive `<script>alert(1)</script>`) com mensagem `Não foi possível salvar: o modo de alerta da produtividade é inválido.` em `role="alert"` sem gravar nada | unitário: `parse.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA4 | Alerta em `/settings`: os controles de modo de alerta, "Testar som", "Notificação do navegador" e "Permitir notificações" têm alvo >= 44 px; "Testar som" aciona o áudio sem submeter o formulário; "Permitir notificações" dispara `Notification.requestPermission()`; "Salvar" persiste as preferências e reflete após recarregar | unitário: `src/app/settings/settings-form.test.tsx`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA5 | Indisponibilidade e permissão negada em `/settings`: sem `navigator.vibrate`, exibe "Vibração indisponível neste navegador."; sem `Notification` ou com `Notification.permission === "denied"`, exibe o estado correspondente sem bloquear o salvamento de outras preferências nem o uso do painel | unitário: `settings-form.test.tsx`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA6 | Observação sem polling ocioso e confirmação obrigatória no servidor: fora do painel Produtividade e com `pomodoro` e `timer` parados, nenhuma requisição a `/api/productivity` é feita durante 30 s (`page.clock`); havendo `running`, o vencimento local dispara `GET /api/productivity` e só emite alertas após confirmação `completed` do servidor | e2e: `e2e/productivity-alerts.spec.ts` |
| CA7 | Divergência e recuperação limitada do observador: se o servidor devolver `idle`/`paused` ou `running` com outro `endsAt`, nenhum alerta é emitido e a nova contagem (se houver) passa a ser observada; se `GET /api/productivity` falhar temporariamente (`500`), faz no máximo 3 tentativas com backoff e para sem loop nem polling ocioso | unitário: `src/components/productivity/productivity-alert-observer.test.tsx`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA8 | Conclusão no painel Produtividade: após confirmação do servidor durante a sessão aberta com `visual-sound` e permissão `granted`, exibe destaque visual em `--accent` no estado "Concluído", toca o som uma vez e cria `Notification` uma vez; com `visual-vibration`, chama `navigator.vibrate` uma vez; se `AudioContext`, `vibrate` ou `Notification` falharem/estiverem ausentes, não lança erro nem quebra o estado "Concluído" | unitário: `src/lib/productivity/alerts.test.ts`, `src/components/productivity/productivity-panel.test.tsx`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA9 | Conclusão fora do painel: com outro painel ativo (ex.: `today`), ao confirmar conclusão na sessão, exibe o aviso discreto global ("Pomodoro concluído" / "Timer concluído") sem trocar de painel e sem bloquear o carrossel; "Abrir" navega ao painel Produtividade; "Fechar" oculta o aviso sem alterar o servidor | e2e: `e2e/productivity-alerts.spec.ts` |
| CA10 | Conclusão simultânea: com pomodoro e timer terminando na mesma sessão, ambos os eventos disparam alertas com identidades distintas (`pomodoro:...` e `timer:...`), e o aviso global fora do painel informa os dois sem que um apague o outro | unitário: `src/lib/productivity/alerts.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA11 | Deduplicação atômica entre abas e recargas: duas abas (`Page`s) no mesmo `BrowserContext` recebem simultaneamente a confirmação da mesma conclusão (concorrência efetiva via `navigator.locks` real no Chromium, sem serialização artificial); apenas uma aba emite som/vibração/notificação; recarregar a aba ou alternar painéis não dispara o alerta novamente; indisponibilidade de `navigator.locks` ou `localStorage` degrada sem erro | unitário: `src/lib/productivity/alert-dedupe.test.ts` (disputa concorrente com `Promise.all` e fallback sem `locks`/`localStorage`); e2e: `e2e/productivity-alerts.spec.ts` |
| CA12 | Conclusão com todas as abas fechadas: com a linha gravada no banco como `running` e `endsAt` no passado antes de abrir a página, abrir `/` mostra o estado visual "Concluído" no painel Produtividade, mas **não** dispara som, vibração, notificação nem aviso tardio | e2e: `e2e/productivity-alerts.spec.ts` |
| CA13 | Modo noturno silencioso: enquanto `NightModeLayer` está ativo, uma contagem que vence não dispara som, vibração, notificação nem aviso global; ao sair do modo noturno (fim da janela ou desativação em `/settings`), o alerta suprimido **não** dispara tardiamente, mantendo o estado visual "Concluído" ao abrir o painel Produtividade | e2e: `e2e/productivity-alerts.spec.ts` |
| CA14 | Sessão ausente (adversarial): sem sessão, `/settings` redireciona para `/login` e a Server Action de preferências rejeita sem gravar; com sessão expirada (`401`) ao confirmar conclusão fora do painel, o observador para imediatamente sem retry nem loop e sem gravar nada | e2e: `e2e/productivity-alerts.spec.ts` |
| CA15 | Duplo envio (adversarial): dois cliques rápidos em "Salvar" em `/settings` enviam apenas uma submissão por vez (`disabled` durante `pending`); duas chamadas simultâneas (`Promise.all`) a `claimAlertEmission` para o mesmo `<userId>:<kind>:<endsAt>` emitem o alerta apenas uma vez | unitário: `alert-dedupe.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA16 | Verificação manual delimitada em navegador real (Chrome/desktop ou Android): confirmar com usuário real que "Testar som" toca o chime após gesto, "Permitir notificações" solicita permissão e dispara notificação, e "Visual e vibração" chama `navigator.vibrate` em dispositivo compatível | manual: execução assistida em navegador real com checklist no PR |
| CA17 | `docs/design.md` atualizado apenas com os acréscimos de "Painel Produtividade" (destaque de conclusão), nova subseção "Aviso de conclusão da produtividade" e bloco "Produtividade" em "Tela de configurações", mais linha no Histórico; nenhum `.tsx` com cor hex solta | manual: leitura e `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA18 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os screenshots atualizados (`produtividade--pomodoro-concluido`, `aviso-produtividade--padrao`, `aviso-produtividade--simultaneo`, `configuracoes--padrao`, `configuracoes--indisponivel`) em `--celular` e `--computador` | manual: saída dos comandos e arquivos em `screenshots/` |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o fluxo de preferências em `/settings` e a Server Action operam exclusivamente sobre `session.user.id` sem parâmetro de usuário na URL/corpo; abuso de limite — não há novo campo numérico ou lista com limite de tamanho nesta issue (apenas enum de 3 modos e booleano).

## Fora de escopo
- PWA, `manifest.json`, service worker e notificações push em segundo plano com o navegador fechado.
- Deduplicação global entre dispositivos diferentes (celulares/computadores distintos).
- WebSocket, SSE ou sincronização em tempo real fora da política da `SPEC-37`.
- Arquivos de áudio MP3/WAV externos ou seleção de toques personalizados.
- Alterações nas durações ou no ciclo de estados do pomodoro/timer (já entregues na `SPEC-37`).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: adicionar coluna `productivityAlerts: jsonb("productivity_alerts")` em `userPreferences`; gerar migração `drizzle/0006_*.sql` com `make db-generate`.
- `src/lib/preferences/productivity-alerts.ts` (novo, puro): `ALERT_MODES`, `DEFAULT_PRODUCTIVITY_ALERTS`, `isProductivityAlertsConfig`, `ProductivityAlertsConfig`.
- `src/lib/preferences/parse.ts` e `store.ts`: suporte a `productivityAlerts` (`InvalidField` `"productivityAlerts"`, `parsePreferences`, `parsePreferencesForm`, `getUserPreferences`, `saveUserPreferences`).
- `src/lib/productivity/alerts.ts` (novo, client): síntese de áudio via `AudioContext` (`unlockAudio`, `playAlertChime`, `getAudioStatus`), vibração (`triggerVibration`, `isVibrationSupported`), notificação (`triggerBrowserNotification`, `getNotificationStatus`), orquestrador `dispatchCompletionAlerts`.
- `src/lib/productivity/alert-dedupe.ts` (novo, async/client): `buildAlertEventId(userId, kind, endsAt)`, `claimAlertEmission({ eventId, locks, storage, memorySet })` com `navigator.locks.request(..., { mode: "exclusive", ifAvailable: true })` + registro limitado a 20 IDs em `localStorage` antes de liberar o lock (fallback para `localStorage` + `Set` em memória se `locks` ausente), e canal `BroadcastChannel` (`"skopia:productivity-sync"`) apenas para propagação de mudanças de estado entre abas.
- `src/components/productivity/productivity-alert-observer.tsx` (novo) e `src/components/productivity/productivity-global-notice.tsx` (novo): observador global montado em `src/app/panel-deck.tsx`, sem polling ocioso fora do painel Produtividade, com confirmação obrigatória no servidor, backoff limitado a 3 tentativas em falha transitória, supressão silenciosa no modo noturno, e aviso discreto global quando outro painel está ativo.
- `src/components/productivity/productivity-panel.tsx`, `pomodoro-tab.tsx`, `timer-tab.tsx`: desbloqueio de áudio ao iniciar/continuar e destaque visual em `--accent` no estado `completed`.
- `src/app/page.tsx` e `src/app/panel-deck.tsx`: repassar `productivityAlerts` (das preferências) para o `PanelDeck`.
- `src/app/settings/settings-form.tsx` e `src/app/settings/actions.ts`: controles de modo de alerta, botão "Testar som", checkbox de notificação, botão "Permitir notificações" e textos de disponibilidade/permissão no bloco "Produtividade".
- `docs/design.md`: acréscimos pontuais nas seções de Produtividade, aviso global e Configurações.
- Testes: `src/lib/preferences/parse.test.ts`, `src/lib/preferences/store.db.test.ts`, `src/app/preferences-alert.test.tsx`, `src/lib/productivity/alerts.test.ts`, `src/lib/productivity/alert-dedupe.test.ts`, `src/components/productivity/productivity-alert-observer.test.tsx`, `src/components/productivity/productivity-panel.test.tsx`, `src/app/settings/settings-form.test.tsx`, `e2e/productivity-alerts.spec.ts`, `e2e/telas/produtividade.spec.ts`, `e2e/telas/configuracoes.spec.ts`.

**Dados:**
```
user_preferences (coluna nova)
  productivity_alerts jsonb null  -- { alertMode: "visual" | "visual-vibration" | "visual-sound", notifyOnComplete: boolean }
```

**Interfaces:**
- `ProductivityAlertsConfig`: `{ alertMode: "visual" | "visual-vibration" | "visual-sound"; notifyOnComplete: boolean }`.
- `claimAlertEmission(options)`: `Promise<boolean>` — retorna `true` apenas se a aba adquiriu exclusividade e a identidade ainda não havia sido registrada.
- `PanelDeckProps`: ganha `productivityAlerts?: ProductivityAlertsConfig` (padrão `DEFAULT_PRODUCTIVITY_ALERTS`).
- `SettingsForm` (campos do formulário): `productivityAlertMode` (`string`), `productivityNotify` (`"on"` / ausente).

**Decisões:**
- Preferências de alerta persistidas em `user_preferences.productivity_alerts` no servidor, mantendo `Notification.permission` e desbloqueio do `AudioContext` locais ao aparelho (recomendação da triagem) — segue o PRD F12 e o ADR 0005. Alternativa descartada: salvar apenas no `localStorage`.
- Botão "Testar som" e indicadores de disponibilidade/permissão em `/settings`, além de desbloqueio ao iniciar/continuar no painel (recomendação da triagem) — resolve a exigência de gesto do usuário para `AudioContext` em navegadores móveis. Alternativa descartada: tentar tocar som sem feedback ou teste prévio.
- Coordenação atômica entre abas com `navigator.locks.request(..., { mode: "exclusive", ifAvailable: true })` gravando no `localStorage` antes de liberar o lock, e `BroadcastChannel` apenas para propagação de estado — evita corrida TOCTOU entre duas abas no mesmo navegador sem exigir serviço externo. Alternativa descartada: leitura/escrita síncrona no `localStorage` sem lock ou exclusividade via `BroadcastChannel`.
- Observador global no `PanelDeck` com confirmação obrigatória via `GET /api/productivity` antes de emitir alertas, backoff máximo de 3 tentativas em falha transitória e descarte quando o servidor diverge (recomendação da triagem ajustada) — evita alertas falsos por relógio local ou contagens pausadas/substituídas sem polling ocioso. Alternativa descartada: emitir alerta apenas pelo vencimento local de `endsAt`.
- Notificações diretas via `new Notification(...)` sem PWA, manifesto ou service worker (recomendação da triagem) — atende ao escopo definido sem antecipar a decisão de PWA em aberto no PRD. Alternativa descartada: criar `manifest.json` e service worker nesta issue.
- Síntese do chime via Web Audio API (`AudioContext`) em vez de arquivo MP3/WAV em `public/` — evita asset estático extra no empacotamento standalone/Docker e funciona offline na sessão aberta. Alternativa descartada: `<audio>` com arquivo estático.

**Fontes da documentação:**
- next 16.4.6 — padrões já usados no projeto (`src/app/settings/actions.ts`, `src/app/page.tsx`).
- drizzle-orm 0.45.4 — padrão de coluna `jsonb` já usado em `src/db/schema.ts` (ADR 0005).
- Web Locks API (`LockManager.request`, `mode: "exclusive"`, `ifAvailable: true`, contexto seguro HTTPS) — MDN Web Docs (consultado via `search_web` em `developer.mozilla.org`).
- Web Audio API (`AudioContext.state`, `AudioContext.resume()` em gesto do usuário, política de autoplay) — MDN Web Docs (consultado via `search_web` em `developer.mozilla.org`).
- Vibration API (`navigator.vibrate`, suporte limitado a Chromium, ausente em Safari/iOS e Firefox 129+, exigência de gesto) — MDN Web Docs (consultado via `search_web` em `developer.mozilla.org`).
- Notifications API (`Notification`, `Notification.requestPermission()`, `tag`, restrições móveis/iOS sem PWA) — MDN Web Docs (consultado via `search_web` em `developer.mozilla.org`).
- BroadcastChannel API (`BroadcastChannel`, escopo same-origin no mesmo navegador) — MDN Web Docs (consultado via `search_web` em `developer.mozilla.org`).
- gh 2.106.0 — o desenho técnico não usa o `gh`.

**ADR:** nenhum (segue o ADR 0005 para `user_preferences` e o ADR 0004 para não adicionar polling desnecessário).

## Testes
- **Unitários (`make test`, projeto `unit`):** `parse.test.ts` e `preferences-alert.test.tsx` (CA2, CA3), `alert-dedupe.test.ts` (concorrência com `Promise.all` e fallbacks: CA11, CA15), `alerts.test.ts` (CA8, CA10), `productivity-alert-observer.test.tsx` (divergência, falha transitória com máximo 3 tentativas, `401`: CA7, CA14), `productivity-panel.test.tsx` (CA8), `settings-form.test.tsx` (CA4, CA5).
- **Banco (`make test`, projeto `db`, `skopia_test`):** `src/lib/preferences/store.db.test.ts` (CA1).
- **Ponta a ponta (`make e2e`):** `e2e/productivity-alerts.spec.ts` com mocks controlados para `Notification`, `AudioContext` e `navigator.vibrate` via `page.addInitScript`, `navigator.locks` real no Chromium entre dois `Page`s no mesmo `BrowserContext` para concorrência efetiva (CA11), `page.clock` para verificar ausência de polling ocioso, confirmação no servidor, divergência/falha transitória e modo noturno silencioso (CA3–CA15).
- **Telas (`make screenshots`):** `e2e/telas/produtividade.spec.ts` (incluindo `aviso-produtividade`) e `e2e/telas/configuracoes.spec.ts` (CA18).
- **Manual:** verificação delimitada em navegador real (CA16).

## Passos de produção
- Rodar a migração `drizzle/0006_*.sql` (`user_preferences.productivity_alerts`) no deploy, como as migrações anteriores. Sem dado a migrar.

## Riscos e dúvidas
- Suspensão de abas em segundo plano ou encerramento do navegador pelo SO (especialmente em celulares) pode atrasar, impedir ou interromper som, vibração e notificação durante a emissão; o estado visual no servidor permanece íntegro ao reabrir.
- No iOS Safari sem PWA, `Notification` e `navigator.vibrate` não estão disponíveis; os testes e2e simulam esses cenários explicitamente para garantir degradação silenciosa.

## Histórico
- 2026-12-01: criação.
- 2026-12-01: ajuste após revisão do mantenedor — deduplicação atômica com Web Locks API (`A1`), confirmação obrigatória e recuperação limitada no observador global (`A2`), limites entre dispositivos (`A3`), modo noturno silencioso sem alertas tardios (`A4`) e verificação das Web APIs no MDN (`A5`).
- 2026-12-01: aprovada.
