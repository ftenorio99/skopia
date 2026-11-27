# SPEC-25: Modo noturno: relógio e clima em tela escura, por horário, com baixo consumo

**Issue:** #25 · **PRD:** F6 (item 14 do M3), com F12 (preferências do modo noturno), F1 (relógio e clima resumido), F11 (pausa e estados) e F5 (#24, fonte do clima) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-11-27

## Contexto
O F6 do PRD pede "relógio e clima em tela escura, por horário configurado" e um "modo de baixo consumo que pausa as atualizações"; o F12 põe as preferências do modo noturno em Configurações e o F11 define os estados e o cache de leitura. O `docs/design.md` já reserva uma "própria escada de baixo brilho, fora destes tokens", e o `docs/levantamento/reaproveitamento.md` manda portar o `components/night-dock.tsx` e o `lib/dock-settings.ts` do Focus Dock com a preferência só no banco (L4). A #24 (clima) entrega o painel, o local em Configurações, a rota `/api/weather` e a fonte `getWeatherSource`, que esta issue reaproveita para o clima da camada noturna.

## Objetivo
Numa janela de horário configurada em `/settings`, a página inicial troca o carrossel por uma camada escura de baixo brilho com o relógio principal e o clima resumido do local salvo, e o runtime principal entra em pausa global, sem atualizar os painéis nem recarregar a página ao entrar ou sair da janela.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Usuário sem `night_mode` no banco (nulo ou sem linha) | Abre `/` | O carrossel aparece como hoje; o modo noturno está desligado (padrão `22:00`–`06:00`), sem alerta |
| Usuário | Desliga o modo noturno em `/settings` e salva | Nenhuma janela vale; `/` nunca mostra a camada |
| Usuário | Liga o modo noturno com início `22:00` e fim `06:00` e salva | Fora de `22:00`–`06:00`, o carrossel normal; dentro da janela, a camada noturna cobre o carrossel |
| Usuário | Abre `/` às 22:30 | A camada aparece sem recarregar: relógio `22:30`, a data por extenso e, com local salvo, o clima resumido |
| Usuário | Deixa `/` aberto e o horário chega ao início ou ao fim da janela | A camada entra ou sai sozinha, sem recarregar, mantendo o painel em que o carrossel estava |
| Usuário | Abre `/` às 10:30 (fora da janela) | O carrossel normal, com as fontes no intervalo de sempre; nenhuma camada e nenhuma pausa |
| Usuário | Está na camada noturna e toca em "Configurações" | Vai para `/settings`, onde pode desligar o modo noturno; `/settings` e `/login` nunca mostram a camada |
| Usuário sem local do clima salvo | Entra na janela noturna | Vê o relógio e "Local do clima não configurado."; nenhuma chamada a `/api/weather` nem ao Open-Meteo |
| Usuário com local salvo | Entra na janela noturna | Vê o ícone da condição, a temperatura atual, a mínima e a máxima de hoje e a hora da última atualização |
| Open-Meteo fora do ar, lento (mais de 10 s), com `429` ou resposta inválida | A camada busca o clima | Com dado anterior: o último dado continua e o rodapé mostra "Desatualizado · HH:mm"; sem dado: "Clima indisponível."; o relógio e o resto da tela seguem |
| Usuário | Está na janela noturna com dado no cache de leitura | Vê o último dado na hora, com a hora da última atualização, enquanto a busca nova acontece |
| Banco com `night_mode` inválido | Abre `/` ou `/settings` | O modo noturno cai no padrão (desligado, `22:00`–`06:00`), a tela segue utilizável e o alerta mostra a linha "Modo noturno" |
| Envio adulterado, incompleto ou fora do formato em `/settings` | Toca em "Salvar" | Nada é gravado e aparece "Não foi possível salvar: <motivo>." abaixo do botão |

### Regras e casos de borda
- **Configuração (`NightModeConfig`):** `{ enabled: boolean; start: string; end: string }`. `start` e `end` são `HH:MM` em 24 h, de `00:00` a `23:59` (os dois limites aceitos; `24:00`, `22:60` e `22:0` são inválidos). Não há segundos. `start` igual a `end` é inválido.
- **Padrão:** `{ enabled: false, start: "22:00", end: "06:00" }`. Nulo ou ausente vale o padrão sem erro; valor presente com forma inválida vale o padrão e entra em `invalid` como `"nightMode"`.
- **Janela:** calculada no fuso local do navegador, em minutos desde a meia-noite. Com `enabled` falso, nunca vale. Com `start < end`, vale de `start` **inclusive** a `end` **exclusivo**. Com `start > end`, a janela atravessa a meia-noite e vale de `start` inclusive até `23:59` e de `00:00` inclusive a `end` exclusivo. `start == end` nunca vale (além de ser inválida na leitura e no formulário). Os segundos são ignorados: às `22:00:59` a janela já vale, e às `06:00:00` já não vale. O cálculo usa os componentes locais de `Date` (`getHours`/`getMinutes`), sem somar durações, então uma mudança de horário de verão só desloca o relógio, sem janela de 23 h ou 25 h.
- **Leitura do banco:** objeto fora da forma (campo faltando, tipo errado, horário fora do formato, `start == end`) é inválido: valem desligado e `22:00`–`06:00`, e o `PreferencesAlert` ganha a linha abaixo.
- **Alerta de leitura:** `A preferência "Modo noturno" tem um valor que o skopia não reconhece. Está valendo o padrão (desligado, das 22:00 às 06:00). Para corrigir, salve suas preferências em Configurações.`
- **Formulário:** o modo envia `nightEnabled` (só `"on"` quando marcado; ausente quando desmarcado), `nightStart` e `nightEnd`. Valida sempre os dois horários, mesmo desligado. Mensagens ao salvar:
  - `nightEnabled` com valor diferente de `"on"` e de ausente: `"o modo noturno é inválido"`
  - horário fora de `HH:MM`: `"o horário de início do modo noturno é inválido"` / `"o horário de fim do modo noturno é inválido"`
  - `start` igual a `end`: `"o início e o fim do modo noturno precisam ser diferentes"`
- **Baixo consumo:** enquanto a janela vale, o runtime principal fica em pausa global (`setPaused(true)`): nenhuma fonte de painel busca, e as buscas em andamento terminam e são guardadas, como na SPEC-9. O clima da camada noturna fica num runtime próprio, fora da pausa, com a política `nightWeather`: busca a cada **30 min**, velho após **1 h** (o valor de baixo consumo da tabela do levantamento; o modo noturno do skopia é o próprio modo de baixo consumo). Ao sair da janela, o runtime principal volta a pausar normalmente e as fontes do painel atual buscam na hora se o intervalo já venceu.
- **Sem piscar e sem busca ao abrir:** o servidor não conhece o fuso do aparelho, então não decide a janela; o HTML do servidor e o primeiro retrato do cliente não mostram a camada, e o cliente a mostra assim que lê o relógio local, sem recarregar. O provider do runtime recebe `paused` já na criação, para nenhuma fonte de painel buscar antes da pausa do modo noturno.
- **Clima:** reaproveita `WeatherLocation`, `weatherLocationKey`, `fetchWeather` e `WeatherIcon` da SPEC-24. A fonte noturna usa a mesma chave de cache da fonte de clima, então abre com o último dado do painel Clima. Com falha e sem dado, a temperatura não aparece (nunca um valor inventado); com falha e dado, o dado e a hora da última atualização ficam. `401`/`403` aparecem como "Clima indisponível." na camada, sem link de entrar (o relógio continua; a sessão é tratada no carregamento da página).
- **Camada:** cobre o carrossel inteiro (ponteiro, swipe e teclado) e não muda o painel atual por baixo. O link "Configurações" no canto superior direito fica dentro da camada, com alvo de 44 px, para o usuário conseguir desligar o modo noturno fora da janela; não há botão de sair nem de ligar na hora focalizando o relógio.
- **Sem animação:** a camada não anima a entrada nem o relógio; nada se mexe sozinho além dos números do relógio e do clima.

## Telas
### modo-noturno
**Rota:** `/` (camada sobre o carrossel, dentro de `PanelDeck`)

**O que aparece:**
- Fundo quase preto (`--night-background`, `#000000`) em tela cheia, sem cartões, fios nem destaque; só a escada de baixo brilho do modo noturno.
- Relógio principal `HH:MM` em `Atkinson Hyperlegible Mono`, `tabular-nums`, peso 600, 80 px, em `--night-foreground` (`#8f8f8f`); sem segundos.
- Abaixo, a data por extenso do `formatTodayDate` (ex.: `quinta-feira, 15 de janeiro`), 12 px, maiúsculas e 0,08em, em `--night-muted` (`#767676`).
- Abaixo, o clima resumido numa linha, quando há dado: ícone da condição (20 px, `currentColor` em `--night-muted`), temperatura atual (16 px, `tabular-nums`, `--night-foreground`), `↓ <mín>°` e `↑ <máx>°` (14 px, `tabular-nums`, `--night-muted`) e `Atualizado às HH:mm` (12 px, `--night-muted`); com dado velho ou em falha, `Desatualizado · HH:mm`.
- Sem local: "Local do clima não configurado." (14 px, `--night-muted`). Sem dado por falha: "Clima indisponível." (14 px, `--night-muted`). Carregando sem cache: `--°` no lugar dos números, sem mensagem.
- Link "Configurações" (fantasma, 44 px) no canto superior direito, em `--night-muted` com hover em `--night-foreground`, respeitando `env(safe-area-inset-*)`.
- Tudo centrado e sem rolagem interna em 667 × 375 px e em 390 × 844 px.

**Ações:**
- `Configurações` → vai para `/settings`, onde o modo noturno pode ser desligado.
- Nenhuma outra ação; a camada sai sozinha no fim da janela.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Janela `22:00`–`06:00` ligada, relógio fixo em `2026-01-15T22:30:00-03:00`; local `Brasília`; Open-Meteo falso com 28°, condição 2, mínima 18° e máxima 30° | sim |
| sem-local | A mesma janela e relógio, sem local salvo | sim |
| erro | A mesma janela e local, sem cache, com o Open-Meteo falso respondendo `500` | sim |
| desatualizado | Primeira busca com os dados do `padrao`; depois o Open-Meteo falso passa a `500` e o relógio avança 2 h, além de 1 h de idade | sim |
| carregando | Antes da primeira resposta do Open-Meteo, sem cache | não — dura menos que a captura |

**Referência:** nenhuma (a origem visual é o `components/night-dock.tsx` do Focus Dock, L4 do levantamento)

### configuracoes
**Rota:** `/settings`

**O que aparece:**
- Os blocos existentes (Tema, Cor de ação, Painéis, Relógios, Local do clima) e, depois de "Local do clima", o bloco `Modo noturno`, com legenda de 12 px em maiúsculas.
- "Ativar modo noturno" como caixa de seleção com alvo de 44 px; "Início" e "Fim" como campos `type="time"` com `step` de 60 s, rótulo visível acima, altura mínima de 44 px e os valores salvos (padrão `22:00` e `06:00`).
- Uma linha de ajuda em 12 px `--muted-foreground`: "Na janela, o painel mostra o relógio e o clima em tela escura e pausa as atualizações."
- Botão "Salvar" e "Sair" como hoje.

**Ações:**
- Marcar/desmarcar "Ativar modo noturno" e mudar os horários → o envio grava `night_mode` junto com as outras preferências em "Salvar".

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Modo noturno ligado, `22:00`–`06:00`, com os relógios e o local da SPEC-24 | sim |
| vazio | Sem linha salva: modo desligado, `22:00`–`06:00`, sem relógios e sem local | sim |
| erro | Envio com início `24:00`: mensagem abaixo de "Salvar" no formato da SPEC-10 | não — a mensagem segue o formato já capturado nas telas anteriores |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | A migração do Drizzle acrescenta a coluna nulável `night_mode` (`jsonb`) em `user_preferences`, aplicada por `make db-migrate` em dev, e `getUserPreferences`/`saveUserPreferences` leem e gravam o campo, inclusive `null` | db: `src/lib/preferences/store.db.test.ts`; manual: `make db-migrate` em dev |
| CA2 | `parsePreferences` devolve `{ enabled: false, start: "22:00", end: "06:00" }` sem alerta para coluna nula ou sem linha; devolve a configuração para um objeto válido (inclusive `00:00` e `23:59`); e devolve o padrão com `invalid` contendo `"nightMode"` para objeto com campo faltando, `enabled` que não é booleano, horário em formato inválido (`24:00`, `22:60`, `22:0`, `7:00`, com espaços) ou `start == end` | unitário: `src/lib/preferences/parse.test.ts` |
| CA3 | `parsePreferencesForm` aceita ligado e desligado com horários válidos (inclusive `23:59`/`00:00`, a virada da meia-noite), grava `enabled` falso com os horários informados e recusa, com a mensagem exata de "Regras", cada caso: `nightEnabled` adulterado, `nightStart` vazio ou `24:00`, `nightEnd` `22:60` e `start == end` | unitário: `parse.test.ts` |
| CA4 | `isNightModeActive`: desligado nunca vale; `22:00`–`06:00` vale às 22:00, 23:59, 00:00 e 05:59 e não vale às 21:59 e 06:00; `08:00`–`17:00` vale às 08:00 e 16:59 e não vale às 07:59 e 17:00; `start == end` nunca vale; os segundos não mudam o resultado (22:00:59 vale, 06:00:00 não vale) | unitário: `src/lib/preferences/night-mode.test.ts` |
| CA5 | O hook do cliente recalcula a janela na virada de cada minuto, sem recarregar: às 21:59 a camada não aparece; às 22:00 aparece; às 06:00 some; o `getServerSnapshot` devolve nulo e o primeiro valor do cliente vem do relógio local | unitário com `vi.useFakeTimers` e jsdom: `src/components/night-mode/use-night-mode.test.tsx` |
| CA6 | Em `/`, com a janela ativa, a camada cobre o carrossel, mostra o relógio `22:30`, a data, o clima e o link "Configurações", e o painel Hoje não fica visível nem clicável por baixo; a tela cabe em 667 × 375 px sem rolagem interna | unitário: `night-mode-layer.test.tsx` e `panel-deck.test.tsx`; e2e: `e2e/night-mode.spec.ts` |
| CA7 | A janela segue o fuso do navegador, não o do servidor: com `timezoneId` `America/Sao_Paulo` e o relógio em `2026-01-15T22:30:00-03:00`, a camada aparece; às 10:30 do mesmo dia, não aparece; o HTML entregue pelo servidor não traz a camada | e2e: `e2e/night-mode.spec.ts` |
| CA8 | Nas bordas da janela, a camada entra às 22:00 e sai às 06:00 sem recarregar, e o painel em que o carrossel estava continua o mesmo ao sair | e2e: `e2e/night-mode.spec.ts` com `page.clock` |
| CA9 | Com a camada ativa, o runtime principal está em pausa: o painel atual não busca (`tasks`, `agenda` e `weather` do dia) mesmo depois de 5 min, enquanto o clima da camada faz a busca de montagem; o provider criado com `paused` não dispara a busca dos painéis ao abrir a página | unitário: `panel-deck.test.tsx` e `refresh-runtime-provider.test.tsx`; e2e: `e2e/night-mode.spec.ts` conferindo as chamadas do kairo e do Open-Meteo falso |
| CA10 | Ao sair da janela, o runtime principal volta: o painel atual busca na hora se o intervalo venceu, e a fonte do clima noturno para de buscar; o clima da camada não busca fora da janela | e2e: `e2e/night-mode.spec.ts` com `page.clock` |
| CA11 | A fonte do clima noturno usa `refreshPolicies.nightWeather` (30 min, velho após 1 h), `cache: true` e a mesma `weatherLocationKey` da SPEC-24; ao abrir a camada com o cache do painel Clima, o dado já aparece antes da busca | unitário: `src/lib/weather/night-source.test.ts` e `src/lib/runtime/refresh-policies.test.ts` |
| CA12 | Sem local salvo, a camada mostra "Local do clima não configurado." e o link "Configurações", e o Open-Meteo falso não recebe chamada; o relógio e a data aparecem normalmente | unitário: `night-mode-layer.test.tsx`; e2e: `e2e/night-mode.spec.ts` |
| CA13 | Com o Open-Meteo falso respondendo `500` e sem cache, a camada mostra "Clima indisponível.", nenhum número de temperatura aparece e o relógio continua; com `429` e com mais de 10 s, o resultado é o mesmo | unitário: `night-mode-layer.test.tsx`; e2e: `e2e/night-mode.spec.ts` |
| CA14 | Com dado e falha (ou velho), a camada mantém o dado e mostra `Desatualizado · HH:mm`; com dado atualizado, mostra `Atualizado às HH:mm`; as temperaturas seguem o arredondamento da SPEC-24 (`28°`, `↓ 18°`, `↑ 30°`, `-3°` com sinal) | unitário: `night-mode-layer.test.tsx`; e2e: `e2e/night-mode.spec.ts` |
| CA15 | Em `/settings`, o bloco "Modo noturno" mostra os valores salvos e salva `night_mode` junto das outras preferências; recarregar mantém; desligar e salvar faz a camada não aparecer às 22:30; ligar `22:00`–`06:00` e salvar faz aparecer; os campos e o link "Configurações" têm alvo de pelo menos 44 px | unitário: `src/app/settings/settings-form.test.tsx`; e2e: `e2e/night-mode.spec.ts` com `boundingBox()` |
| CA16 | Com `night_mode` inválido no banco (`{"enabled":true,"start":"24:00","end":"06:00"}`, `{"enabled":true,"start":"22:00","end":"22:00"}`, `"texto"`), `/` e `/settings` seguem utilizáveis, valem desligado e `22:00`–`06:00`, e o `PreferencesAlert` mostra a linha "Modo noturno" com o link para `/settings` | unitário: `parse.test.ts` e `src/app/preferences-alert.test.tsx`; e2e: `e2e/night-mode.spec.ts` grava o valor inválido no banco |
| CA17 | Entrada vazia ou inválida (inclusive texto malicioso): `nightStart` vazio, `24:00`, `22:60`, `start == end`, `nightEnabled` com valor adulterado e `<script>alert(1)</script>` num horário não gravam nada e mostram "Não foi possível salvar: <motivo>." em `role="alert"`, sem interpretar o texto como HTML; nenhuma linha é criada ou alterada | e2e: `e2e/night-mode.spec.ts` |
| CA18 | Abuso de limite: `23:59`/`00:00` são aceitos e gravados; `24:00`, `00:60`, `99:99` e `22:00`/`22:00` são recusados com a mensagem do caso; o valor exibido no formulário é o que foi gravado | unitário: `parse.test.ts`; e2e: `e2e/night-mode.spec.ts` |
| CA19 | Sessão ausente: sem sessão, `/settings` redireciona para `/login` e `/` também; limpando os cookies antes de salvar, nada é gravado; com a sessão apagada com a camada aberta, a próxima busca do clima falha e a camada mostra "Clima indisponível.", mantendo o relógio | unitário: a action com `requireSession` rejeitando não chama o banco; e2e: `e2e/night-mode.spec.ts` com `context.clearCookies()` |
| CA20 | Duplo envio: dois toques seguidos em "Salvar" depois de mudar o modo noturno fazem um envio por vez ("Salvando…" desabilitado) e deixam no banco um único valor, o do formulário | e2e: `e2e/night-mode.spec.ts` |
| CA21 | Com a camada ativa, as setas do teclado não trocam o painel escondido e o swipe sobre a camada não troca; ao sair, o mesmo painel de antes aparece e as setas voltam a funcionar | unitário: `src/components/carousel/carousel.test.tsx` e `panel-deck.test.tsx`; e2e: `e2e/night-mode.spec.ts` |
| CA22 | A camada só existe em `/`: às 22:30, `/settings` abre normalmente, permite desligar o modo noturno e não é coberta; `/login` continua como hoje | e2e: `e2e/night-mode.spec.ts` |
| CA23 | O `docs/design.md` ganha a escada de baixo brilho do modo noturno (fundo, texto e texto secundário), a tela `modo-noturno` e o bloco "Modo noturno" em Configurações, sem reformatar o resto, e uma linha no Histórico; nenhum `.tsx` usa cor hex solta | manual: leitura; `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado |
| CA24 | `make test`, `make lint`, `make e2e` e `make screenshots` verdes, gerando os pares `modo-noturno--padrao`, `modo-noturno--sem-local`, `modo-noturno--erro` e `modo-noturno--desatualizado`, e atualizando `configuracoes--padrao` e `configuracoes--vazio` com o bloco "Modo noturno", cada um em `--celular` e `--computador` | manual: saída dos comandos e arquivos em `screenshots/` |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o skopia tem usuário único sem cadastro (ADR 0002), e a action usa só o `user.id` da sessão; a camada não recebe id de usuário.

## Fora de escopo
- Alternar o modo noturno por voz (F16) ou por um botão de ligar/sair na camada; a única alternância é a janela configurada e o bloco em Configurações.
- Dias da semana, horários diferentes por dia, nascer/pôr do sol e fuso próprio do modo noturno: a janela segue o relógio local do aparelho e vale todos os dias.
- Um interruptor de baixo consumo separado: o modo noturno do skopia é o próprio modo de baixo consumo, com o clima a cada 30 min; o intervalo de 15 min sem baixo consumo fica fora.
- Mostrar os relógios de outros fusos, a previsão de 5 dias, outros painéis ou a data com segundos na camada.
- Segundos no relógio, deslocamento anti-burn-in, toque para alternar o brilho e outras variações do `night-dock.tsx` que o PRD não pede.
- Modo noturno em `/settings` ou `/login`; tema automático; mudar o tema ou a cor de ação na camada.
- Persistir o estado noturno em `localStorage`, cookie ou URL.
- Uma rota nova de clima: a camada usa a `/api/weather` da SPEC-24.

## Desenho técnico
**Arquivos e módulos:**
- `src/db/schema.ts`: coluna `nightMode: jsonb("night_mode")` (nulável) em `userPreferences`, com o comentário da forma.
- `drizzle/0004_<nome>.sql` e `drizzle/meta/`: migração gerada por `make db-generate` (o número depende da SPEC-24, que adiciona `0003`).
- `src/lib/preferences/night-mode.ts` (novo, puro) e `night-mode.test.ts`: `NightModeConfig`, `DEFAULT_NIGHT_MODE`, `isValidTimeOfDay`, `isNightModeConfig` e `isNightModeActive(config, now)`.
- `src/lib/preferences/parse.ts` e `parse.test.ts`: `"nightMode"` em `InvalidField`, `nightMode?: unknown` em `PreferencesRow`, `nightMode: NightModeConfig` em `Preferences`; leitura em `parsePreferences` e os campos `nightEnabled`, `nightStart` e `nightEnd` em `parsePreferencesForm`, com as mensagens de "Regras".
- `src/lib/preferences/store.ts` e `store.db.test.ts`: `nightMode` no `select`, no `insert` e no `update`.
- `src/app/preferences-alert.tsx` e `preferences-alert.test.tsx`: `nightMode: { name: "Modo noturno", fallback: "desligado, das 22:00 às 06:00" }` em `FIELDS`.
- `src/lib/runtime/refresh-policies.ts` e `refresh-policies.test.ts`: `nightWeather: policy(30 * MINUTE, 60 * MINUTE)`, com o teste do objeto inteiro atualizado.
- `src/components/runtime/refresh-runtime-provider.tsx` e `refresh-runtime-provider.test.tsx` (novo): prop opcional `paused = false`, aplicada no `useState` inicial com `created.setPaused(paused)` antes dos filhos assinarem; o teste cobre o não-buscar ao montar.
- `src/components/night-mode/` (novo):
  - `clock-store.ts` e `use-night-mode.ts` (ou um arquivo só): ticker de módulo alinhado à virada do minuto, `subscribe`/`getSnapshot`, `getServerSnapshot` nulo, e o hook `useNightModeNow()`/`useNightModeActive(config)`; exporta um `resetNightModeStore()` só para os testes.
  - `night-mode-pause.tsx` e `night-mode-pause.test.tsx`: aplica `runtime.setPaused(active)` num efeito por mudança de `active` e `setPaused(false)` só no unmount, para não abrir uma janela de busca entre a saída e a entrada.
  - `night-mode-layer.tsx` e `night-mode-layer.test.tsx`: `NightModeLayer({ now, weatherLocation, userId })`; relógio, data, clima, link "Configurações", mensagens e o `RefreshRuntimeProvider` próprio (só quando há local) em volta do bloco de clima.
  - `night-weather.tsx` (Client): assina `getNightWeatherSource(location)` e mostra o resumo e a hora; pode viver dentro de `night-mode-layer.tsx`.
- `src/lib/weather/night-source.ts` (novo) e `night-source.test.ts`: `getNightWeatherSource(location)` com um `Map` por `weatherLocationKey(location)`, `defineSource({ key, fetcher: fetchWeather, ...refreshPolicies.nightWeather, cache: true })`.
- `src/app/panel-deck.tsx` e `panel-deck.test.tsx`: novas props `nightMode` e `weatherLocation`; calcula a camada com `useNightModeActive`; renderiza `NightModePause`, `Carousel` com `keyboardEnabled={!active}`, a camada quando ativa e o link "Configurações" (movido de `page.tsx`) quando não ativa.
- `src/components/carousel/carousel.tsx` e `carousel.test.tsx`: prop opcional `keyboardEnabled = true`; com falso, as setas do teclado não trocam de painel (o resto do carrossel não muda).
- `src/app/page.tsx` e `page.test.tsx`: passa `nightMode` e `weatherLocation` ao `PanelDeck` e deixa de renderizar o link "Configurações" fora dele.
- `src/app/settings/page.tsx`, `settings-form.tsx` e `settings-form.test.tsx`: prop `nightMode`, estado dos três campos e o bloco "Modo noturno" depois de "Local do clima", com `type="time"`, `step={60}`, rótulos visíveis e ajuda.
- `src/app/globals.css`: tokens `--night-background: #000000`, `--night-foreground: #8f8f8f` e `--night-muted: #767676`, expostos no `@theme inline` como `--color-night-background`, `--color-night-foreground` e `--color-night-muted`.
- `docs/design.md`: seção "Modo noturno" com a escada de baixo brilho e a tela, o bloco em Configurações e uma linha no Histórico, sem reformatar o resto.
- `e2e/db.ts`: `nightMode` em `StoredPreferences` e `setPreferences`, ao lado do `weatherLocation` da SPEC-24.
- `e2e/night-mode.spec.ts` (novo): CA7 a CA10, CA12 a CA22.
- `e2e/telas/modo-noturno.spec.ts` (novo): os estados de `## Telas` da camada.
- `e2e/telas/configuracoes.spec.ts`: inclui o bloco "Modo noturno" nos estados `padrao` e `vazio`.
- `e2e/preferences.spec.ts` e outros testes de `/settings`: ajustar o que assumir o formulário sem o bloco novo.

**Dados:**
```
user_preferences (coluna nova)
  ...
  night_mode  jsonb null  -- { enabled: boolean, start: "HH:MM", end: "HH:MM" }
```
Sem dado a migrar: as linhas existentes ficam com `null`, que vale desligado, `22:00`–`06:00`, sem alerta.

**Interfaces:**
- `type NightModeConfig = { enabled: boolean; start: string; end: string }`
- `DEFAULT_NIGHT_MODE: NightModeConfig` = `{ enabled: false, start: "22:00", end: "06:00" }`
- `isValidTimeOfDay(value: unknown): value is string`
- `isNightModeConfig(value: unknown): value is NightModeConfig`
- `isNightModeActive(config: NightModeConfig, now: Date): boolean`
- `getNightWeatherSource(location: WeatherLocation): Source<WeatherResponse>`
- `useNightModeNow(): Date | null`, `useNightModeActive(config: NightModeConfig): { active: boolean; now: Date | null }`
- `RefreshRuntimeProvider({ userId, paused?, children })`
- `Carousel({ panels, initialIndex?, onIndexChange?, keyboardEnabled? })`
- `NightModeLayer({ now, weatherLocation, userId })`
- `PanelDeck({ userId, panels, initialIndex?, nightMode, weatherLocation })`
- `SettingsForm` com a prop `nightMode: NightModeConfig`.

**Decisões:**
- Janela com um interruptor, hora de início e hora de fim, todos os dias, atravessando a meia-noite e calculada no relógio local (recomendação da triagem) — é o "por horário configurado" do F6 e o que o `dock-settings.ts` do Focus Dock faz. Alternativa descartada: escolher dias da semana ou ter só um horário de início.
- Padrão desligado, com `22:00`–`06:00` guardados para o formulário — o usuário liga quando quiser, e os testes existentes não dependem da hora real do CI para não abrir uma camada. Alternativa descartada: ligado por padrão, como o Focus Dock, que faria a suíte e a primeira abertura dependerem do horário.
- Camada com relógio `HH:MM`, data por extenso e clima resumido (temperatura, ícone, mínima/máxima e hora da última atualização), sem segundos, 5 dias ou outros fusos (recomendação da triagem) — é "relógio e clima" do F6 e o resumo que o F1 já define. Alternativa descartada: repetir o `night-dock.tsx` inteiro, com segundos e o toque de brilho.
- Escada própria de baixo brilho (`#000000`, `#8f8f8f`, `#767676`), fora dos tokens do tema e sem `--accent` nem `--destructive` (recomendação da triagem) — o `docs/design.md` reserva a escada e o PRD pede baixo brilho. Alternativa descartada: reaproveitar o tema escuro atual, que é mais claro (`#eeeeee` sobre `#010101`).
- Modo noturno é o próprio modo de baixo consumo: o runtime principal pausa com `setPaused` e o clima da camada usa 30 min/1 h (recomendação da triagem, com o valor de baixo consumo da tabela do levantamento) — o ADR 0004 manda usar a pausa global e o levantamento dá 30 min ao clima em baixo consumo. Alternativa descartada: um interruptor de baixo consumo separado, com o clima a 15 min fora dele.
- O clima da camada vive num `RefreshRuntimeProvider` próprio, fora da pausa global, com a mesma chave de cache da fonte de clima (decisão técnica) — a pausa global pausaria o próprio clima, e a chave compartilhada faz a camada abrir com o dado que o painel Clima já tinha. Alternativa descartada: mudar `setPaused` para aceitar exceções por chave, que mexeria no contrato da SPEC-9 para todas as fontes.
- A camada só cobre `/` e mantém o link "Configurações" (decisão de produto) — o F12 é onde a preferência se desliga, e sem o link o usuário ficaria preso até o fim da janela. Alternativa descartada: esconder o link e só sair no fim da janela, ou um botão de sair na camada.
- Configuração numa coluna `jsonb` `night_mode`, validada pela forma ao ler, com valor inválido no alerta (recomendação da triagem) — o ADR 0005 usa `jsonb` para preferência estruturada (`panels`, `clocks`, `weather_location`) e a SPEC-10 já trata o inválido assim. Alternativa descartada: três colunas soltas (booleano e dois textos).
- A janela é decidida no cliente, com `useSyncExternalStore` e um ticker alinhado ao minuto, e o servidor devolve nulo (decisão técnica) — o servidor não conhece o fuso do aparelho, e o `getServerSnapshot` nulo evita divergência de hidratação. Alternativa descartada: decidir no servidor pelo fuso do local do clima, que erraria quando o aparelho está em outro fuso.
- O provider recebe `paused` já na criação e a pausa muda num efeito por transição, com o `false` só no unmount (decisão técnica) — evita a busca dos painéis ao abrir a página e a janela de busca entre a saída e a entrada. Alternativa descartada: pausar só depois da montagem, que deixaria uma busca por painel ao abrir.
- O carrossel ganha `keyboardEnabled` e a camada cobre ponteiro e swipe (decisão técnica) — as setas do teclado são ouvidas no `window` e trocariam o painel escondido. Alternativa descartada: capturar o teclado na camada com `stopImmediatePropagation`, que dependeria da ordem dos listeners.
- Sem biblioteca nova e sem rota nova: a camada usa `useSyncExternalStore`, `next/link` e o `/api/weather` da SPEC-24 (decisão técnica) — o projeto não precisa de mais nada para um relógio e um resumo. Alternativa descartada: uma biblioteca de datas ou um componente de relógio de terceiros.

**Fontes da documentação:**
- Next.js 16.4.6 — não verificada nesta etapa; a camada e o link repetem usos de `src/app/panel-deck.tsx` e `src/app/page.tsx`.
- React 19.3.1 — `useSyncExternalStore` já é usado em `src/components/runtime/use-source.ts`; não verificada nesta etapa.
- Drizzle ORM 0.45.4 — `jsonb` e `onConflictDoUpdate` já usados na SPEC-10 e na SPEC-24; não verificada nesta etapa.
- Playwright 1.65.1 — `page.clock`, `timezoneId`, `boundingBox` e `page.screenshot` já usados em `e2e/`; não verificada nesta etapa.
- `Intl.DateTimeFormat` com `timeZone` e os componentes locais de `Date` — API padrão ECMAScript, já usada em `src/lib/preferences/clocks.ts`.
- gh — não citado no desenho técnico.

**ADR:** nenhum (segue os ADRs 0004, 0005 e 0009).

## Testes
- **Unitários (`make test`, projeto `unit`):**
  - `src/lib/preferences/night-mode.test.ts`: CA4 (janela, bordas, meia-noite, segundos, `start == end`).
  - `src/lib/preferences/parse.test.ts`: CA2, CA3 e CA18 (leitura, formulário, limites e mensagens).
  - `src/components/night-mode/use-night-mode.test.tsx`: CA5 (virada do minuto com relógio falso).
  - `src/components/night-mode/night-mode-layer.test.tsx`: CA6, CA12, CA13 e CA14 (camada, sem local, falhas, dado velho, link).
  - `src/components/night-mode/night-mode-pause.test.tsx` e `src/components/runtime/refresh-runtime-provider.test.tsx`: CA9 (pausa inicial e por transição).
  - `src/lib/weather/night-source.test.ts` e `src/lib/runtime/refresh-policies.test.ts`: CA11 (política, cache e chave).
  - `src/components/carousel/carousel.test.tsx` e `src/app/panel-deck.test.tsx`: CA6 e CA21 (teclado bloqueado e camada por cima).
  - `src/app/settings/settings-form.test.tsx`: CA15 (campos, valores iniciais e envio).
  - `src/app/preferences-alert.test.tsx`: CA16 (linha "Modo noturno").
- **Banco (`make test`, projeto `db`):** `src/lib/preferences/store.db.test.ts` grava e lê `night_mode`, inclusive `null` (CA1).
- **Ponta a ponta (`make e2e`):** `e2e/night-mode.spec.ts`, com `test.use({ timezoneId: "America/Sao_Paulo" })`, `page.clock.install`/`fastForward`, o kairo falso e o Open-Meteo falso da SPEC-24, cobre CA7 a CA10 e CA12 a CA22.
- **Screenshots (`make screenshots`):** `e2e/telas/modo-noturno.spec.ts` gera os quatro pares da camada, e `e2e/telas/configuracoes.spec.ts` atualiza os pares de Configurações (CA24).

## Passos de produção
- Aplicar a migração `drizzle/0004_*` no banco de produção pelo runbook (`tools/migrate.mjs` da imagem, ADR 0002), antes ou junto do deploy desta versão.
- Depois do deploy, se o dono quiser o modo noturno ligado, marcar "Ativar modo noturno" em Configurações e salvar. Nenhum CA depende deste passo.

## Riscos e dúvidas
- A #24 ainda não está na `main`: esta implementação começa depois do merge dela, com a branch atualizada, porque reaproveita `WeatherLocation`, `weatherLocationKey`, `fetchWeather`, `WeatherIcon` e a rota `/api/weather`. O desenho assume os nomes e as formas da SPEC-24.
- O primeiro quadro depois da hidratação: o cliente decide a janela pelo relógio local e o servidor devolve nulo; o `useSyncExternalStore` evita a divergência de hidratação, mas o CA5/CA7 conferem o comportamento, não o brilho do primeiro quadro. Se aparecer uma piscada no aparelho, a mitigação é manter o fundo do `<html>` já no token escuro até a decisão, sem mudar a regra.
- O fuso: a janela segue o relógio do aparelho, não o fuso do local do clima. Se o dono viajar e quiser a janela no fuso de casa, isso vira uma preferência nova, fora desta issue.
- O clima em 30 min: a tabela do levantamento tem 15 min no modo noturno normal e 30 min em baixo consumo; como o F6 trata o baixo consumo como parte do modo noturno, esta issue usa 30 min. Se o dono quiser os 15 min, o caminho é um interruptor de baixo consumo numa issue futura.
- A pausa global vale para as fontes dos painéis; a camada não busca nada além do clima. Se uma fonte futura fora de painel (uma notificação, por exemplo) precisar continuar no modo noturno, ela terá o mesmo tratamento do clima, num runtime próprio.

## Histórico
- 2026-11-27: criação.
- 2026-11-27: aprovada.
