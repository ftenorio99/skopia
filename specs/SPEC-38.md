# SPEC-38: Alertas do pomodoro: visual, som, vibração e notificação

**Issue:** #38 · **PRD:** F7 (item 16 do M4), com F12 (preferências no servidor) e F11 (política de atualização) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-01

## Contexto
A `SPEC-37` entregou o painel Produtividade (Pomodoro e Timer sincronizados no servidor) com o estado visual "Concluído", deixando de fora os alertas e as preferências de alerta. O F7 do PRD pede alerta visual, som, vibração e notificação ao concluir uma contagem, e o F12 determina que as preferências do usuário fiquem guardadas só no servidor. Esta entrega adiciona os alertas multi-canal (inclusive aviso discreto quando outro painel do carrossel está ativo), a deduplicação entre abas do mesmo navegador e a configuração em `/settings` com degradação graciosa conforme o suporte do navegador.

## Objetivo
Ao concluir uma contagem do pomodoro ou do timer com uma sessão aberta, o usuário recebe os alertas configurados (visual no painel e discreto fora dele, som, vibração e notificação do navegador) uma única vez por evento entre as abas do mesmo navegador, sem repetir em recargas e respeitando as preferências salvas no servidor.

## Comportamento esperado

### Preferências de alerta e estado local do navegador
- As preferências de alerta ficam em `user_preferences.productivity_alerts` no servidor:
  - `alertMode`: `"visual"` ("Só visual"), `"visual-vibration"` ("Visual e vibração") ou `"visual-sound"` ("Visual e som", padrão).
  - `notifyOnComplete`: `boolean` (padrão `false`).
- Permissões e capacidades do aparelho permanecem locais ao navegador:
  - `Notification.permission` (`"granted"`, `"denied"`, `"default"` ou indisponível quando `"Notification" in window` é falso).
  - Desbloqueio de `AudioContext` por gesto do usuário (botões "Iniciar", "Continuar" no painel Produtividade e "Testar som" em `/settings`).
  - Suporte a vibração (`typeof navigator.vibrate === "function"`).
- Salvar preferências no servidor não é bloqueado quando o navegador atual não suporta som, vibração ou notificação (a preferência vale para a conta em qualquer aparelho), mas a tela `/settings` exibe claramente a disponibilidade e o estado de ativação no navegador atual.

### Observação global e economia de requisições
- Um observador global no `PanelDeck` acompanha o estado de `productivity` independentemente do painel ativo no carrossel, sem depender da montagem de `ProductivityPanel`.
- Para evitar polling desnecessário quando não houver contagens em andamento:
  - Quando o painel Produtividade está ativo, vale o polling de 10 s do `productivitySource` (política da `SPEC-37`).
  - Quando outro painel está ativo (ou na abertura da página fora do painel Produtividade), o observador **não** faz polling periódico se `pomodoro` e `timer` estiverem `idle`, `paused` ou `completed`.
  - Havendo ao menos uma contagem `running`, o observador agenda um único timer para o próximo `endsAt` (corrigido pelo `clockOffsetMs`) e, ao vencer, dispara uma única leitura (`GET /api/productivity`) para confirmar a conclusão no servidor e atualizar o snapshot.
  - Ações feitas pelo usuário em outra aba do mesmo navegador são propagadas via `BroadcastChannel` / evento `storage` para que o observador conheça novos `endsAt` sem esperar polling.
- Quando o modo noturno (`NightModeLayer`) está ativo, o runtime principal já fica pausado e nenhum alerta sonoro, vibratório, notificação ou aviso global sobreposto é disparado para não quebrar a tela escura de baixo brilho.

### Regras de disparo e deduplicação
- **Identidade do evento:** cada conclusão é identificada por `<userId>:<kind>:<endsAt>` (ex.: `u1:pomodoro:2026-12-01T22:30:00.000Z`), distinguindo `pomodoro` de `timer` mesmo em conclusões simultâneas e distinguindo execuções sucessivas.
- **Sessão aberta vs. fechada / recarga:**
  - Som, vibração e notificação do navegador só disparam quando a transição para concluído é observada durante a sessão aberta (o mostrador estava em contagem `running` naquela sessão e atingiu `endsAt <= agora`, ou a resposta da leitura/ação trouxe `completed` para uma contagem que a sessão estava acompanhando como `running`).
  - Se todas as abas estavam fechadas quando a contagem terminou (ou ao abrir/recarregar a página quando o snapshot inicial já vem `completed` ou com `endsAt` já vencido antes da montagem), **não** disparam som, vibração nem notificação; apenas o estado visual "Concluído" é exibido no painel Produtividade.
- **Deduplicação entre abas e recargas:**
  - Antes de disparar som, vibração ou notificação para `<userId>:<kind>:<endsAt>`, a aba verifica e registra de forma síncrona no `localStorage` (lista limitada aos últimos 20 IDs por usuário) se aquela identidade já foi emitida. Se já foi, não dispara novamente.
  - Recarregar a página ou alternar painéis no carrossel não repete alertas já emitidos.
  - Não há deduplicação global entre dispositivos diferentes nesta entrega.
- **Conclusão simultânea:** se pomodoro e timer terminarem no mesmo instante ou em sequência próxima, cada um gera sua própria identidade (`pomodoro:...` e `timer:...`), dispara seus alertas conforme a preferência (a vibração/som/notificação pode ocorrer para cada evento) e o aviso global fora do painel lista ambos sem que um sobrescreva o outro.

### Canais de alerta
1. **Visual no painel Produtividade:**
   - No estado `completed`, o painel mantém "Concluído" e ganha destaque visual discreto em `--accent` no rótulo/indicador de conclusão (sem animação).
2. **Aviso discreto fora do painel Produtividade:**
   - Quando uma conclusão é observada nesta sessão enquanto outro painel está ativo, aparece um aviso discreto no topo/canto livre da tela (acima do carrossel, respeitando `env(safe-area-inset-*)`, sem bloquear swipe/setas/botões e sem trocar automaticamente para o painel Produtividade).
   - O aviso informa qual contagem terminou ("Pomodoro concluído" e/ou "Timer concluído") e oferece ações de um toque: "Abrir" (leva o carrossel ao painel Produtividade, se visível) e "Fechar" (dispensa o aviso visual global localmente sem alterar o estado no servidor).
   - O aviso some automaticamente se o usuário navegar até o painel Produtividade ou se o item deixar de estar `completed` no servidor.
3. **Som (`alertMode === "visual-sound"`):**
   - Sintetiza um chime curto e suave via Web Audio API (`AudioContext`, dois tons em sequência sem arquivo externo de áudio).
   - Se `AudioContext` estiver ausente, suspenso sem gesto prévio ou falhar, degrada silenciosamente sem erro na tela.
4. **Vibração (`alertMode === "visual-vibration"`):**
   - Chama `navigator.vibrate([200, 100, 200])` quando disponível.
   - Se `navigator.vibrate` não existir (ex.: iOS Safari), degrada silenciosamente sem erro na tela.
5. **Notificação do navegador (`notifyOnComplete === true`):**
   - Dispara `new Notification(título, { body, tag })` apenas se `"Notification" in window` e `Notification.permission === "granted"`.
   - `tag` usa a identidade do evento (`skopia-<kind>-<endsAt>`) como reforço adicional contra duplicação no SO.
   - Se não suportada ou com permissão `"default"` / `"denied"`, degrada silenciosamente sem impedir pomodoro, timer ou os outros alertas.

### Limites de suspensão e encerramento pelo navegador/SO
- Navegadores móveis e sistemas operacionais podem suspender abas em segundo plano, adiar timers JS (`setTimeout`) ou encerrar o processo quando o app está minimizado. Por isso, a entrega pontual de som, vibração e notificação depende de a aba permanecer ativa e não suspensa pelo SO no momento do término; ao reabrir após suspensão longa, o estado no servidor é sincronizado e o estado visual "Concluído" é garantido.

## Telas

### produtividade
**Rota:** `/` (painel `productivity`)

**O que aparece:**
- Os mesmos elementos da `SPEC-37` (`Pomodoro` / `Timer`, tempo, controles, marcadores, `SourceStatus`).
- No estado `completed`, destaque visual em `--accent` no indicador de conclusão (rótulo "Concluído" e badge/borda discreta em `--accent`), sem animação.

**Ações:**
- Tocar "Iniciar" ou "Continuar" → além de enviar a ação, tenta desbloquear o `AudioContext` no gesto do usuário.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Aba Pomodoro `idle` (já coberto na SPEC-37; atualizado se necessário) | não — sem mudança visual no estado `idle` |
| pomodoro-concluido | Linha com foco `running` e `endsAt` no passado | sim |

**Referência:** nenhuma

### aviso-produtividade
**Rota:** `/` (exibido sobre o carrossel quando o painel ativo **não** é `productivity`)

**O que aparece:**
- Cartão/pill discreto em `--card` com fio de 1 px em `--border` (borda de destaque discreta ou ponto em `--accent`), texto em 14 px ("Pomodoro concluído", "Timer concluído" ou ambos), botão "Abrir" (texto em `--accent`, alvo >= 44 px) e botão "Fechar" (fantasma, alvo >= 44 px), posicionado sem cobrir os cantos de "Configurações" nem bloquear a navegação do carrossel.

**Ações:**
- "Abrir" → navega o carrossel para o painel `productivity` (e oculta o aviso).
- "Fechar" → oculta o aviso visual global na sessão atual.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Painel `today` ativo; contagem do pomodoro vence durante a sessão | sim |
| simultaneo | Painel `today` ativo; pomodoro e timer vencem na mesma sessão | sim |

**Referência:** nenhuma

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- No bloco existente `Produtividade`, logo abaixo das durações e do texto de ajuda das durações:
  - Grupo de rádios "Alertas" (`12 px` maiúsculas) com as 3 opções: "Só visual" (`visual`), "Visual e vibração" (`visual-vibration`) e "Visual e som" (`visual-sound`), alvo >= 44 px.
  - Indicação de disponibilidade de vibração quando `navigator.vibrate` não estiver disponível ("Vibração indisponível neste navegador.").
  - Botão "Testar som" (botão secundário com borda, alvo >= 44 px) e texto de estado do áudio ao lado ("Áudio ativado neste navegador", "Toque para ativar o áudio" ou "Áudio indisponível neste navegador").
  - Caixa de seleção "Notificação do navegador" (`notifyOnComplete`, alvo >= 44 px), texto com o estado da permissão ("Permissão: permitida", "Permissão: bloqueada no navegador", "Permissão: não solicitada" ou "Notificações indisponíveis neste navegador") e, quando `Notification.permission === "default"`, botão "Permitir notificações" (secundário, alvo >= 44 px).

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
| CA6 | Observação sem polling ocioso: fora do painel Produtividade e com `pomodoro` e `timer` em `idle`/`paused`/`completed`, nenhuma requisição a `/api/productivity` é feita durante 30 s (`page.clock`); havendo contagem `running`, uma busca ocorre apenas após o vencimento de `endsAt` | e2e: `e2e/productivity-alerts.spec.ts` |
| CA7 | Conclusão no painel Produtividade: ao vencer durante a sessão aberta com `visual-sound` e permissão `granted`, exibe destaque visual em `--accent` no estado "Concluído", toca o som uma vez e cria `Notification` uma vez; com `visual-vibration`, chama `navigator.vibrate` uma vez; se `AudioContext` ou `vibrate` ou `Notification` falharem/estiverem ausentes, não lança erro nem quebra o estado "Concluído" | unitário: `src/lib/productivity/alerts.test.ts`, `src/components/productivity/productivity-panel.test.tsx`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA8 | Conclusão fora do painel: com outro painel ativo (ex.: `today`), ao vencer uma contagem durante a sessão, exibe o aviso discreto global ("Pomodoro concluído" / "Timer concluído") sem trocar de painel e sem bloquear o carrossel; "Abrir" navega ao painel Produtividade; "Fechar" oculta o aviso sem alterar o servidor | e2e: `e2e/productivity-alerts.spec.ts` |
| CA9 | Conclusão simultânea: com pomodoro e timer terminando na mesma sessão, ambos os eventos disparam alertas com identidades distintas (`pomodoro:...` e `timer:...`), e o aviso global fora do painel informa os dois sem que um apague o outro | unitário: `src/lib/productivity/alerts.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA10 | Deduplicação entre abas e recargas: duas abas (dois `Page`s no mesmo `BrowserContext`) abertas ao mesmo tempo; ao vencer a contagem, apenas uma aba dispara som/vibração/notificação para aquela identidade; recarregar a aba ou alternar painéis não dispara o alerta novamente | unitário: `src/lib/productivity/alert-dedupe.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA11 | Conclusão com todas as abas fechadas: com a linha gravada no banco como `running` e `endsAt` no passado antes de abrir a página, abrir `/` mostra o estado visual "Concluído" no painel Produtividade, mas **não** dispara som, vibração, notificação nem aviso tardio | e2e: `e2e/productivity-alerts.spec.ts` |
| CA12 | Sessão ausente (adversarial): sem sessão, `/settings` redireciona para `/login` e a Server Action de preferências rejeita sem gravar; com sessão expirada no navegador ao vencer uma contagem fora do painel, o observador falha silenciosamente sem gravar nada e sem loop de requisições | e2e: `e2e/productivity-alerts.spec.ts` |
| CA13 | Duplo envio (adversarial): dois cliques rápidos em "Salvar" em `/settings` enviam apenas uma submissão por vez (`disabled` durante `pending`); dois disparos simultâneos do observador para o mesmo `<userId>:<kind>:<endsAt>` emitem o alerta apenas uma vez | unitário: `alert-dedupe.test.ts`; e2e: `e2e/productivity-alerts.spec.ts` |
| CA14 | `docs/design.md` atualizado apenas com os acréscimos de "Painel Produtividade" (destaque de conclusão), nova subseção "Aviso de conclusão da produtividade" e bloco "Produtividade" em "Tela de configurações", mais linha no Histórico; nenhum `.tsx` com cor hex solta | manual: leitura e `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA15 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os screenshots atualizados (`produtividade--pomodoro-concluido`, `aviso-produtividade--padrao`, `aviso-produtividade--simultaneo`, `configuracoes--padrao`, `configuracoes--indisponivel`) em `--celular` e `--computador` | manual: saída dos comandos e arquivos em `screenshots/` |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o fluxo de preferências em `/settings` e a Server Action operam exclusivamente sobre `session.user.id` sem parâmetro de usuário na URL/corpo; abuso de limite — não há novo campo numérico ou lista com limite de tamanho nesta issue (apenas enum de 3 modos e booleano).

## Fora de escopo
- PWA, `manifest.json`, service worker e notificações push em segundo plano com o navegador fechado.
- Deduplicação global entre dispositivos diferentes (celulares/computadores distintos).
- Arquivos de áudio MP3/WAV externos ou seleção de toques personalizados.
- Alterações nas durações ou no ciclo de estados do pomodoro/timer (já entregues na `SPEC-37`).

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: adicionar coluna `productivityAlerts: jsonb("productivity_alerts")` em `userPreferences`; gerar migração `drizzle/0006_*.sql` com `make db-generate`.
- `src/lib/preferences/productivity-alerts.ts` (novo, puro): `ALERT_MODES`, `DEFAULT_PRODUCTIVITY_ALERTS`, `isProductivityAlertsConfig`, `ProductivityAlertsConfig`.
- `src/lib/preferences/parse.ts` e `store.ts`: suporte a `productivityAlerts` (`InvalidField` `"productivityAlerts"`, `parsePreferences`, `parsePreferencesForm`, `getUserPreferences`, `saveUserPreferences`).
- `src/lib/productivity/alerts.ts` (novo, client): síntese de áudio via `AudioContext` (`unlockAudio`, `playAlertChime`, `getAudioStatus`), vibração (`triggerVibration`, `isVibrationSupported`), notificação (`triggerBrowserNotification`, `getNotificationStatus`), orquestrador `dispatchCompletionAlerts`.
- `src/lib/productivity/alert-dedupe.ts` (novo, puro/client): `buildAlertEventId(userId, kind, endsAt)`, `claimAlertEmission(storage, eventId)` com registro limitado em `localStorage`, e canal de sincronização entre abas (`BroadcastChannel` / `storage` event).
- `src/components/productivity/productivity-alert-observer.tsx` (novo) e `src/components/productivity/productivity-global-notice.tsx` (novo): observador global montado em `src/app/panel-deck.tsx`, sem polling ocioso fora do painel Produtividade, exibindo o aviso discreto global quando outro painel está ativo.
- `src/components/productivity/productivity-panel.tsx`, `pomodoro-tab.tsx`, `timer-tab.tsx`: desbloqueio de áudio ao iniciar/continuar e destaque visual em `--accent` no estado `completed`.
- `src/app/page.tsx` e `src/app/panel-deck.tsx`: repassar `productivityAlerts` (das preferências) e `initialProductivity` (opcional ou lido via cache/fetch inicial único quando necessário) para o `PanelDeck`.
- `src/app/settings/settings-form.tsx` e `src/app/settings/actions.ts`: controles de modo de alerta, botão "Testar som", checkbox de notificação, botão "Permitir notificações" e textos de disponibilidade/permissão no bloco "Produtividade".
- `docs/design.md`: acréscimos pontuais nas seções de Produtividade, aviso global e Configurações.
- Testes: `src/lib/preferences/parse.test.ts`, `src/lib/preferences/store.db.test.ts`, `src/app/preferences-alert.test.tsx`, `src/lib/productivity/alerts.test.ts`, `src/lib/productivity/alert-dedupe.test.ts`, `src/components/productivity/productivity-panel.test.tsx`, `src/app/settings/settings-form.test.tsx`, `e2e/productivity-alerts.spec.ts`, `e2e/telas/produtividade.spec.ts`, `e2e/telas/configuracoes.spec.ts`.

**Dados:**
```
user_preferences (coluna nova)
  productivity_alerts jsonb null  -- { alertMode: "visual" | "visual-vibration" | "visual-sound", notifyOnComplete: boolean }
```

**Interfaces:**
- `ProductivityAlertsConfig`: `{ alertMode: "visual" | "visual-vibration" | "visual-sound"; notifyOnComplete: boolean }`.
- `PanelDeckProps`: ganha `productivityAlerts?: ProductivityAlertsConfig` (padrão `DEFAULT_PRODUCTIVITY_ALERTS`).
- `SettingsForm` (campos do formulário): `productivityAlertMode` (`string`), `productivityNotify` (`"on"` / ausente).

**Decisões:**
- Preferências de alerta persistidas em `user_preferences.productivity_alerts` no servidor, mantendo `Notification.permission` e desbloqueio do `AudioContext` locais ao aparelho (recomendação da triagem) — segue o PRD F12 e o ADR 0005. Alternativa descartada: salvar preferências de alerta apenas no `localStorage`.
- Botão "Testar som" e indicadores de disponibilidade/permissão em `/settings`, além de desbloqueio ao iniciar/continuar no painel (recomendação da triagem) — resolve a exigência de gesto do usuário para `AudioContext` em navegadores móveis. Alternativa descartada: tentar tocar som sem feedback ou teste prévio.
- Observador global montado no `PanelDeck` que agenda timer apenas quando há contagem `running` e deduplica entre abas via `localStorage` por `<userId>:<kind>:<endsAt>` (recomendação da triagem) — atende à conclusão fora do painel sem polling ocioso e sem repetir alertas em recargas ou múltiplas abas. Alternativa descartada: polling contínuo de 10 s mesmo com contagens paradas ou apenas quando `ProductivityPanel` está montado.
- Notificações diretas via `new Notification(...)` sem PWA, manifesto ou service worker (recomendação da triagem) — atende ao escopo definido sem antecipar a decisão de PWA em aberto no PRD. Alternativa descartada: criar `manifest.json` e service worker nesta issue.
- Síntese do chime via Web Audio API (`AudioContext`) em vez de arquivo MP3/WAV em `public/` — evita asset estático extra no empacotamento standalone/Docker e funciona offline na sessão aberta. Alternativa descartada: `<audio>` com arquivo estático.

**Fontes da documentação:**
- next 16.4.6 — padrões já usados no projeto (`src/app/settings/actions.ts`, `src/app/page.tsx`).
- drizzle-orm 0.45.4 — padrão de coluna `jsonb` já usado em `src/db/schema.ts` (ADR 0005).
- Web APIs (`AudioContext`, `Notification`, `navigator.vibrate`, `localStorage`, `BroadcastChannel`) — não verificada (APIs padrão do navegador com guards de existência em tempo de execução).
- gh 2.106.0 — o desenho técnico não usa o `gh`.

**ADR:** nenhum (segue o ADR 0005 para `user_preferences` e o ADR 0004 para não adicionar polling desnecessário).

## Testes
- **Unitários (`make test`, projeto `unit`):** `parse.test.ts` e `preferences-alert.test.tsx` (CA2, CA3), `alert-dedupe.test.ts` (CA10, CA13), `alerts.test.ts` (CA7, CA9), `productivity-panel.test.tsx` (CA7), `settings-form.test.tsx` (CA4, CA5).
- **Banco (`make test`, projeto `db`, `skopia_test`):** `src/lib/preferences/store.db.test.ts` (CA1).
- **Ponta a ponta (`make e2e`):** `e2e/productivity-alerts.spec.ts` com mocks controlados para `Notification`, `AudioContext` e `navigator.vibrate` via `page.addInitScript`, dois `Page`s no mesmo contexto para deduplicação entre abas, `page.clock` para verificar ausência de polling ocioso e vencimento fora do painel (CA3–CA13).
- **Telas (`make screenshots`):** `e2e/telas/produtividade.spec.ts` (incluindo `aviso-produtividade`) e `e2e/telas/configuracoes.spec.ts` (CA15).

## Passos de produção
- Rodar a migração `drizzle/0006_*.sql` (`user_preferences.productivity_alerts`) no deploy, como as migrações anteriores. Sem dado a migrar.

## Riscos e dúvidas
- Suspensão de abas em segundo plano ou encerramento do navegador pelo SO (especialmente em celulares) pode atrasar ou impedir som, vibração e notificação; o estado visual no servidor permanece íntegro ao reabrir.
- No iOS Safari sem PWA, `Notification` e `navigator.vibrate` não estão disponíveis; os testes e2e simulam esses cenários explicitamente para garantir degradação silenciosa.

## Histórico
- 2026-12-01: criação.
