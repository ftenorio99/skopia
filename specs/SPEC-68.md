# SPEC-68: Painel Produtividade sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): anel de progresso coerente com o tempo, contador tabular, abas Pomodoro/Timer e controles grandes

**Issue:** #68 · **PRD:** F7, F17 (item 33 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 o shell, a #65 (PR #76) o painel Hoje, com as variantes `precision:`, `ambient:` e `cockpit:` e a prop `palette` do `SourceStatus`, a #69 (PR #77) a Agenda, com os controles de 44 px, a #70 (PR #78) Tarefas, com os filtros preenchidos em `--v2-accent`, e a #67 (PR #79) o Clima, com a fonte display em contêiner e os módulos de `src/lib/cabine-v2/classes.ts`. O painel Produtividade (SPEC-37 e SPEC-38) continua no Cabine atual por dentro: cores v1, `GHOST_LINK_CLASS`, o tempo como um número solto de 64 px sem nenhuma noção de quanto já passou, abas e botões de fase no estilo antigo e os controles como botões de texto comuns. O aviso global de conclusão também está no v1, e o `docs/design.md` já registra que ele "muda de visual na #68". A descrição do F7 em M6 e a linha "Produtividade" da DESIGN-SKOPIA-002 pedem anel de progresso coerente com o tempo, contador tabular, abas Pomodoro/Timer e controles grandes, preservando a semântica de tempo e sessão do servidor, o `TabSuffix`, o aviso global e a recuperação de interrupções, sem métricas de concentração nem histórico inexistente.

## Objetivo
O painel Produtividade e o aviso global de conclusão passam a ser desenhados só com os tokens do Cabine v2, nas três identidades e nos dois temas. O tempo fica no centro de um anel que mostra quanto falta da contagem, calculado do mesmo número que o contador exibe, com o contador na fonte display em algarismos tabulares, abas Pomodoro/Timer de 44 px com estado inequívoco e controles grandes, mantendo os mesmos dados, ações, regras e estados de hoje.

## Comportamento esperado

### O que não muda
- **Dados e regras (SPEC-37):** a busca `GET /api/productivity` pela fonte `productivitySource` (cache, a cada 10 s só com o painel visível), as ações por `POST /api/productivity` (`useProductivityAction`), o estado no servidor, a contagem no aparelho a partir do `endsAt` corrigido pelo `clockOffsetMs`, a busca única ao chegar a zero (`useExpired`), a escolha da resposta mais nova (`newest`), `formatClock` (`MM:SS`, com minutos crescendo acima de 99: `180:00`), `stoppedSeconds`, `sessionsLabel`, `filledMarkers`, as fases e durações das preferências (`durations`) e as durações prontas do timer (`TIMER_PRESETS`: 5, 10, 15 e 30 min). Nenhuma ação nova, nenhum campo novo na resposta.
- **Alertas (SPEC-38):** o `ProductivityAlertObserver` (visual, som, vibração, notificação, deduplicação, silêncio no modo noturno) não muda de comportamento. O aviso global continua com `role="status"`, `aria-live="polite"`, os textos "Pomodoro concluído", "Timer concluído" ou os dois juntos ("Pomodoro concluído · Timer concluído"), "Abrir" (só quando o painel está no carrossel) e "Fechar", na posição `--shell-notice-top`, sem trocar de painel sozinho nem bloquear a navegação.
- **Textos e nomes acessíveis:** "Produtividade" (`region` e `h2` oculto); o `tablist` "Modos de produtividade" com as abas "Pomodoro" e "Timer" (`aria-selected`, `aria-controls`, `tabpanel` com `aria-labelledby`); o `TabSuffix` na aba de fora ("Timer · 04:12" rodando, "Pomodoro · Concluído" concluída, nada parada); o tempo `MM:SS` dentro do `tabpanel`; a fase ("Foco", "Pausa curta", "Pausa longa"), "Timer", "Pausado" e "Concluído"; o grupo "Fases do pomodoro" com os botões "Foco 25 min", "Pausa curta 5 min" e "Pausa longa 15 min" (`aria-pressed`), escondido no pomodoro concluído; o grupo "Durações do timer" com "5 min", "10 min", "15 min" e "30 min" (`aria-pressed`); os botões "Iniciar", "Continuar", "Pausar", "Reiniciar" (desabilitado parado), "Próxima fase" e "Dispensar", com os mesmos nomes acessíveis e nas mesmas situações de hoje; "N sessões" ("1 sessão"); "Não foi possível salvar a ação. Tente de novo." (`role="alert"`); "Produtividade indisponível." com "Tentar de novo"; "Sessão encerrada." (`role="alert"`) com "Entrar" (`/login`); o "Atualizado…" do `SourceStatus`.
- **Desbloqueio de áudio:** "Iniciar" e "Continuar" chamam `unlockAudio()` antes de enviar, como hoje.
- **Sem acréscimos:** sem "Sessão atual"/tarefa em foco, meta do dia, tempo de foco total, concentração, taxa de foco, dias seguidos, gráfico da semana, sessões de dias anteriores, "Foco profundo", próxima sessão, botão de pular a fase em andamento ou seletor de fase em menu, mesmo que os mockups mostrem. O skopia não guarda esses dados, e a Tarefa em Foco é do M9.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`: 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **mostrador**, à esquerda, na altura toda: o anel com o contador dentro (detalhe abaixo);
  - **comandos**, à direita, de cima para baixo: as **abas**, as **opções** (fases do pomodoro ou durações do timer), os **controles**, a mensagem de falha da ação e, no pé, a **barra de baixo** (`SourceStatus palette="v2"`, "Sessão encerrada." e "Entrar"), alinhada à direita e quebrando para uma segunda linha quando falta largura.

  O espaço entre as colunas é de 16 px (24 px no `ambient`). O conjunto fica centrado, com no máximo 1152 × 416 px, numa grade com áreas nomeadas e `container-type: size`, como Tarefas e Clima. A coluna de comandos tem de 17 rem (272 px) a 24 rem (384 px), conforme o contêiner; o mostrador ocupa o resto.
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): as abas, o mostrador, as opções, os controles e a barra de baixo, até 640 px de altura.
- **Abas** (`tablist`, igual nos dois modos): dois botões lado a lado, cada um com metade da largura da coluna, alvo de 44 px, texto 14 px. A aba atual é preenchida em `--v2-accent` com texto `--v2-on-accent`, peso 600 (forma, não só cor, como os filtros de Tarefas); a outra fica em `--v2-foreground` sobre `--v2-control`. O `TabSuffix` fica no rótulo da aba de fora, em Atkinson Mono `tabular-nums`, sem quebrar linha ("Timer · 04:12" cabe em 136 px).
- **Mostrador** (o anel e o que fica dentro dele):
  - **anel** (SVG, decorativo, `aria-hidden`): uma **trilha** circular completa em `--v2-border` e, sobre ela, o **arco de progresso** em `--v2-accent`, que começa no topo (12 h) e corre no sentido horário. O diâmetro é o maior que cabe na área do mostrador, entre 200 px e 360 px (em 667 × 375, cerca de 270 px; em 390 × 844, cerca de 300 px);
  - **progresso coerente com o tempo:** o arco mostra a fração que **falta** da contagem, `segundos exibidos / segundos da duração`, onde "segundos exibidos" é exatamente o número que o contador mostra naquele instante (o mesmo `live ?? stoppedSeconds(view)`, ou 0 com `expired`). Parada (`idle`), o anel fica cheio; rodando, encolhe a cada segundo junto com o número; pausada, fica parado na fração do restante; concluída (ou `expired`), o arco some e sobra só a trilha. A conta fica numa função pura nova (`remainingFraction`), limitada a `[0, 1]`, testada à parte;
  - **dentro do anel**, centrados, de cima para baixo: o **rótulo** (a fase, "Timer" ou "Concluído", 12 px, Atkinson 600, `--v2-muted`; "Concluído" em `--v2-accent`), o **contador** e a **linha de estado**: "Pausado" (12 px, `--v2-foreground`) na contagem pausada e, só no pomodoro, os quatro **marcadores de sessão** (8 px, contorno de 1,5 px em `--v2-accent`, preenchidos em `--v2-accent`, decorativos) seguidos de "N sessões" (Atkinson Mono 400, 12 px, `--v2-muted`, `tabular-nums`). "Pausado" deixa de ficar ao lado da fase e passa para essa linha, num elemento próprio;
  - **contador** (`p` no `tabpanel`, com o texto `MM:SS` sozinho): na fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), `tabular-nums`, altura de linha 1, em `--v2-foreground`, com `font-size` entre 40 px e 96 px proporcional ao anel. O texto mais largo possível, "180:00", cabe numa linha dentro do círculo interno do anel. É o maior texto do painel. Com algarismos tabulares, a largura do contador não muda enquanto ele conta.
- **Opções** (`role="group"`, "Fases do pomodoro" ou "Durações do timer"): botões lado a lado, com a largura da coluna dividida entre eles, alvo de 48 px de altura (44 px em 667 × 375). Nas fases, o nome (14 px, Atkinson 600) com a duração abaixo ("25 min", Atkinson Mono 400, 12 px); nas durações, só "10 min" (Atkinson Mono 600, 14 px). O botão atual (`aria-pressed="true"`) tem fundo `--v2-surface-raised` e contorno interno de 2 px em `--v2-accent`, com texto `--v2-foreground`; os outros, fundo `--v2-control`, texto `--v2-foreground` e a duração em `--v2-muted`. Desabilitados durante uma ação pendente, como hoje, com 40% de opacidade.
- **Controles grandes:** uma fileira centrada com o **principal** ("Iniciar", "Continuar", "Próxima fase" ou, no timer concluído, "Dispensar"), com 56 px de altura e no mínimo 136 px de largura, fundo `--v2-accent`, texto `--v2-on-accent` 16 px peso 600 e um ícone de 20 px à esquerda do texto; e os **secundários** ("Pausar", "Reiniciar" e o "Dispensar" do pomodoro), com 56 px de altura e no mínimo 56 px de largura, fundo `--v2-control`, texto `--v2-foreground` 14 px e ícone de 20 px. "Pausar", quando a contagem roda, fica no lugar do principal com o desenho de secundário, como hoje. Os ícones (play, pause, reiniciar, próxima fase e dispensar) são SVG próprios, `aria-hidden`, em `currentColor`; o texto continua visível e é o nome acessível. Desabilitados com 40% de opacidade e `cursor: not-allowed`. Foco no `V2_FOCUS_CLASS`.
- **Falha de ação:** "Não foi possível salvar a ação. Tente de novo." abaixo dos controles, 12 px, `--v2-danger`, `role="alert"`, podendo quebrar linha.
- **Sem dado** (primeira busca falhou e não há cache): um bloco centrado no painel, com o desenho de vazio da identidade (tabela abaixo): "Produtividade indisponível." (14 px, `--v2-foreground`) e "Tentar de novo" com o `V2_GHOST_LINK_CLASS` (alvo de 44 × 44 px). Sessão encerrada sem dado: o bloco fica vazio e a barra de baixo mostra "Sessão encerrada." e "Entrar", como hoje.
- **Carregando** (primeira busca sem resposta): o `SourceStatus palette="v2"` na barra de baixo, sem bloco.
- **Barra de baixo:** `SourceStatus palette="v2"`; sem sessão, "Sessão encerrada." (12 px, `--v2-danger`, `role="alert"`) e "Entrar" com o `V2_GHOST_LINK_CLASS`. A barra tem no mínimo 44 px de altura.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, nos piores casos: (a) pomodoro com foco de 180 min parado ("180:00"), o timer rodando na aba de fora ("Timer · 29:59"), a falha de ação e "Sessão encerrada." com "Entrar"; (b) pomodoro concluído ("Próxima fase" e "Dispensar", sem o grupo de fases) com a falha de ação.

### Aviso global de conclusão (fora do painel)
- O mesmo componente, a mesma posição e os mesmos textos e botões, só com tokens v2, como o alerta de preferência inválida da #64: fundo `--v2-canvas` sólido, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, ponto indicador de 8 px em `--v2-accent`, texto 14 px em `--v2-foreground` (truncado com reticências), "Abrir" em `--v2-accent` peso 600 e "Fechar" em `--v2-muted` (hover `--v2-foreground`), os dois com alvo de 44 px e foco no `V2_FOCUS_CLASS`. Igual nas três identidades, exceto o raio, que vem do token.
- **Aviso compacto:** avaliado e não adotado. O PRD deixou o formato compacto como candidato; o aviso atual já ocupa uma linha só, abaixo da barra, sem cobrir controles, e encolher mais exigiria esconder "Abrir" ou "Fechar".

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e marcas) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Mostrador | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card` | solto sobre a atmosfera, sem fundo nem fio | solto, sem fundo nem fio |
| Arco de progresso | 8 px, pontas retas, recortado em 60 segmentos (traços com vãos de 2 px), sobre a trilha também segmentada, como um mostrador de instrumento | 6 px, pontas redondas, com um ponto de 14 px em `--v2-accent` na ponta do arco (escondido parado cheio e concluído) | 10 px, pontas redondas, contínuo |
| Coluna de comandos | módulo em `--v2-surface` com fio `--v2-border` e raio `--v2-radius-card` | módulo em `--v2-surface` translúcida, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |
| Rótulo da fase e "N sessões" | caixa alta, Atkinson Mono, espaçamento de 0,12em | caixa normal ("Foco", "Pausa curta") | caixa alta, espaçamento de 0,08em |
| Abas, opções e controles | raio `--v2-radius-control` (4 px) | pílulas (`rounded-full`); controles principal e secundários circulares quando cabem (principal de 64 px de diâmetro, com o texto abaixo do ícone) | raio de 12 px |
| Bloco sem dado | contorno tracejado de 1 px em `--v2-border`, raio `--v2-radius-card` | `--v2-surface` translúcida, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |

Os mockups `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/produtividade.png` são inspiração, não contrato literal: valem o anel protagonista com o contador dentro, os controles grandes e a linguagem de cada identidade; ficam fora as métricas, os gráficos, a sessão atual e os botões de pular.

### Movimento
- Nada se move além do número contando e do arco acompanhando o número, os dois em passos de um segundo: sem `animation` nem `transition` nos elementos do painel e do aviso, nem no arco (`stroke-dashoffset` muda em degrau).

## Telas

### produtividade
**Rota:** / (painel Produtividade no carrossel)

**O que aparece:**
- Em paisagem, o mostrador com o anel à esquerda e a coluna de comandos à direita.
- Em retrato, abas, mostrador, opções, controles e barra empilhados.
- O shell da #64 em volta, sem mudança.
- A expressão da identidade ativa: mostrador de instrumento segmentado no `precision`, anel suave com ponto no `ambient`, cartão editorial e anel contínuo no `cockpit`.

**Ações:**
- "Pomodoro" e "Timer" → trocam de aba, sem ação no servidor.
- Fase ou duração → `select-mode` ou `select-duration`.
- "Iniciar", "Continuar", "Pausar", "Reiniciar", "Próxima fase" e "Dispensar" → as ações de hoje.
- "Tentar de novo" → refaz a busca. "Entrar" → `/login`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | foco de 25 min parado, 2 sessões, usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| pomodoro-rodando | foco rodando com 12:34 de 25:00 (anel pela metade) | sim |
| pomodoro-pausado | foco pausado com 08:00 de 25:00 | sim |
| pomodoro-concluido | foco concluído: anel vazio, "Concluído", "Próxima fase" e "Dispensar" | sim |
| timer | aba Timer, 10 min parado | sim |
| timer-rodando | timer rodando, com o pomodoro rodando na aba de fora ("Pomodoro · MM:SS") | sim |
| timer-concluido | timer concluído, só "Dispensar" | sim |
| paisagem, paisagem-precision, paisagem-ambient | como `pomodoro-rodando`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador` | sim |
| maximo | pior caso (a) em 667 × 375 / 844 × 390 | sim |
| erro-acao | ação recusada: "Não foi possível salvar a ação. Tente de novo." | sim |
| erro | primeira busca em 500, sem cache: "Produtividade indisponível." e "Tentar de novo" | sim |
| sessao-expirada | cookies limpos com o painel aberto: "Sessão encerrada." e "Entrar" | sim |
| aviso-produtividade padrao e simultaneo | conclusão com outro painel ativo, nas três identidades | sim |
| carregando | primeira busca sem resposta | não — dura menos que a captura |

As capturas passam a ser geradas pelo `make screenshots` (`e2e/telas/produtividade.spec.ts`, reescrito nos moldes de `e2e/telas/clima.spec.ts`; os estados atuais continuam).

**Referência:** `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/produtividade.png`, como inspiração, e a DESIGN-SKOPIA-002 (linha "Produtividade").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), o mostrador fica à esquerda da coluna de comandos, sem interseção, e as abas, as opções, os controles e a barra de baixo ficam nessa ordem de cima para baixo na coluna. Em retrato (390 × 844), abas, mostrador, opções, controles e barra ficam nessa ordem, sem interseção. Vale nas três identidades. | e2e — `e2e/productivity-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Contador tabular: o tempo tem `font-family` da fonte display da identidade (JetBrains Mono, Geist ou Newsreader), `font-variant-numeric` com `tabular-nums`, `font-size` entre 40 px e 96 px, é o maior texto do painel e fica inteiro dentro do círculo interno do anel, inclusive "180:00". Com o relógio da página avançando de 12:34 para 11:11, a largura da caixa do contador não muda (tolerância de 1 px). | unitário — `src/components/productivity/productivity-panel.test.tsx`; e2e — `e2e/productivity-cabine-v2.spec.ts` (`page.clock`) |
| CA3 | Anel coerente com o tempo: `remainingFraction` devolve `segundos / duração` limitado a `[0, 1]`, 1 parado, a fração do restante pausado, 0 concluído ou `expired`, e trata duração 0 sem dividir por zero. No painel, o comprimento do arco (`stroke-dasharray`/`stroke-dashoffset`) corresponde à fração do número exibido (tolerância de 1%): 25:00 de 25:00 → cheio; 12:30 rodando → metade, e o arco encolhe junto quando o relógio avança 60 s; 08:00 pausado de 25:00 → 32%; concluído → sem arco. O anel é `aria-hidden`. | unitário — `src/lib/productivity/view.test.ts` (função nova); e2e — `e2e/productivity-cabine-v2.spec.ts` |
| CA4 | Abas: "Pomodoro" e "Timer" com caixa de no mínimo 44 px de altura, a selecionada com `background-color` igual ao `--v2-accent`; o `TabSuffix` mostra "Timer · MM:SS" com o timer rodando e "· Concluído" concluído, numa linha só, nas 4 viewports. | unitário — `productivity-panel.test.tsx`; e2e — `e2e/productivity-cabine-v2.spec.ts` |
| CA5 | Controles grandes: o principal tem no mínimo 56 px de altura e 136 px de largura (ou 64 × 64 px no `ambient` circular), fundo `--v2-accent` e ícone `aria-hidden`; os secundários, no mínimo 56 × 56 px; as opções, no mínimo 44 px de altura. Nenhum se sobrepõe a outro nem aos controles do shell. Os nomes acessíveis continuam "Iniciar", "Continuar", "Pausar", "Reiniciar", "Próxima fase" e "Dispensar". | e2e — `e2e/productivity-cabine-v2.spec.ts` |
| CA6 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e nos dois piores casos da composição, o painel tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, os controles ficam inteiros dentro do painel e a mensagem de falha não se sobrepõe a nenhum botão. | e2e — `e2e/productivity-cabine-v2.spec.ts` |
| CA7 | Expressão por identidade, pelo estilo computado: no `precision`, o mostrador tem `border-width` de 1 px e fundo igual ao `--v2-surface`, e o arco tem `stroke-linecap: butt` e `stroke-dasharray` segmentado; no `ambient`, o mostrador não tem fundo nem borda, o arco tem pontas redondas e o ponto da ponta aparece rodando; no `cockpit`, a coluna de comandos tem `border-radius` de 18 px e o arco é contínuo. O arco tem `stroke` igual ao `--v2-accent` nas três. A árvore de acessibilidade do painel (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/productivity-cabine-v2.spec.ts` |
| CA8 | Estados preservados, nas 3 identidades: as ações de hoje com os mesmos efeitos no servidor; "Pausado" visível na pausa; "Concluído" e o grupo de fases escondido no pomodoro concluído; "Produtividade indisponível." e "Tentar de novo", que faz uma requisição nova; "Sessão encerrada." e "Entrar" para `/login`; "Não foi possível salvar a ação. Tente de novo." na ação recusada. Abas, opções, controles, "Tentar de novo" e "Entrar" têm anel de foco de 3 px no `--v2-focus` pelo teclado. | e2e — `e2e/productivity-cabine-v2.spec.ts` e `e2e/productivity.spec.ts` (sem mudar a expectativa) |
| CA9 | Aviso global no v2: fundo `--v2-canvas`, fio `--v2-border`, "Abrir" em `--v2-accent` e "Fechar" com alvo de 44 px, sem cobrir a engrenagem nem os indicadores, nas três identidades; textos, `role="status"` e comportamento de "Abrir" e "Fechar" iguais. | e2e — `e2e/productivity-cabine-v2.spec.ts` e `e2e/productivity-alerts.spec.ts` (CA8–CA10 atuais, sem mudar a expectativa) |
| CA10 | Só tokens v2: os arquivos de `src/components/productivity/` com interface (`productivity-panel.tsx`, `pomodoro-tab.tsx`, `timer-tab.tsx`, `countdown-display.tsx`, `productivity-global-notice.tsx` e os novos) não usam utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `text-accent`, `bg-primary`, `bg-muted`, `bg-card`, `border-border`, `rounded-base`, `rounded-card`, `outline-ring` e afins) nem o `GHOST_LINK_CLASS`, e passam `palette="v2"` ao `SourceStatus`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir `src/components/productivity/`. `src/app/ghost-link.ts` e os painéis ainda no Cabine atual não mudam. | unitário — `src/app/globals.test.ts`; manual — no diff |
| CA11 | Sem movimento: nenhum elemento dentro do painel nem do aviso tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/productivity-cabine-v2.spec.ts` (estilo computado) |
| CA12 | Contraste: todo texto usa `--v2-foreground`, `--v2-muted`, `--v2-accent` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface` ou `--v2-surface-raised`, `--v2-foreground` sobre `--v2-control` e `--v2-on-accent` sobre `--v2-accent`, pares já testados em `src/app/globals.test.ts`. O arco e os marcadores em `--v2-accent` e a trilha em `--v2-border` (decorativa, o número carrega a informação) usam pares já testados. Nenhum token novo. | manual — leitura do diff; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA13 | O que já funciona continua: os e2e atuais de produtividade (`e2e/productivity.spec.ts`, `e2e/productivity-alerts.spec.ts`), do modo noturno, do carrossel, do shell e dos painéis já migrados passam. Nos testes atuais, só mudam linhas que citam classes do Cabine atual ou a posição de "Pausado". Os unitários de `src/lib/productivity/` e de `use-countdown` passam sem mudança, além dos casos novos. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes |
| CA14 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Produtividade (Cabine v2)", com a composição, o anel e a regra de progresso, o contador, abas, opções e controles, os estados, o aviso global, a tabela de expressão por identidade, o movimento e o contraste. A "Shell do carrossel" passa a citar Produtividade entre os painéis migrados e deixa de dizer que o aviso "muda de visual na #68", as subseções "Painel Produtividade" e "Aviso de conclusão da produtividade" antigas ganham uma linha apontando para a nova, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR |
| CA15 | O usuário aprova a estética do painel Produtividade e do aviso nas três identidades e nos dois temas, pelas capturas `produtividade` e `aviso-produtividade`. | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais:** contagem longa ("180:00") e relógio do aparelho adiantado ou atrasado (o anel usa o mesmo número corrigido pelo `clockOffsetMs`) — CA2, CA3 e CA6; sessão ausente — CA8 (a rota continua chamando `requireSession()`, sem mudança); duplo toque nos controles — continua coberto pelo `pending` e pelo CA28 atual.

## Fora de escopo
- O interior dos outros painéis (#66, #71), o Login e o modo noturno (#72).
- Métricas e histórico (tempo de foco, sessões por dia, concentração, sequência de dias, gráfico da semana) e a Tarefa em Foco (M9): pedem dados que o skopia não guarda.
- Ações novas: pular a fase em andamento, duração livre no timer, menu de fases.
- O aviso compacto de produtividade (avaliado acima e não adotado).
- Alertas de som, vibração e notificação e a seção de produtividade em `/settings`, que já está no v2 desde a #64.
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/productivity/productivity-panel.tsx`: nova composição (grade com áreas nomeadas e `container-type: size`), abas v2, bloco sem dado e barra de baixo com `SourceStatus palette="v2"` e `V2_GHOST_LINK_CLASS`. `newest`, `useSource`, `useExpired` e `useProductivityAction` não mudam.
- `src/components/productivity/pomodoro-tab.tsx` e `timer-tab.tsx`: mostrador com o anel e controles grandes; mesma lógica de status e de ações.
- `src/components/productivity/countdown-display.tsx`: contador na fonte display e classes v2; `TabSuffix` com a mesma lógica.
- `src/components/productivity/progress-ring.tsx` (novo): o SVG do anel, a partir da fração.
- `src/components/productivity/control-icons.tsx` (novo): os ícones dos controles.
- `src/components/productivity/productivity-global-notice.tsx`: classes v2.
- `src/lib/productivity/view.ts`: `remainingFraction` pura.
- `src/lib/cabine-v2/classes.ts`: as classes v2 da Produtividade que se repetem (mostrador, coluna de comandos, abas, opções, controles principal e secundário, bloco sem dado), ao lado das dos outros painéis.
- `src/app/globals.test.ts`: `V2_ALLOWED` com `src/components/productivity/`.
- Testes: `e2e/productivity-cabine-v2.spec.ts` (novo); `e2e/telas/produtividade.spec.ts` (reescrito); `productivity-panel.test.tsx` e `view.test.ts` (casos novos); `e2e/productivity.spec.ts` e `e2e/productivity-alerts.spec.ts` só onde citam classes v1 ou a posição de "Pausado".
- `docs/design.md`: a subseção do CA14.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `remainingFraction(seconds: number, durationMs: number): number`, de 0 a 1.
- `ProgressRing({ fraction }: { fraction: number })`, decorativo.
- `ProductivityPanel`, `PomodoroTab`, `TimerTab`, `TabSuffix` e `ProductivityGlobalNotice`: as mesmas props de hoje.

**Decisões:**
- O arco mostra o que **falta**, a partir do mesmo número que o contador exibe, para os dois nunca discordarem (inclusive com o relógio corrigido pelo servidor e no instante do `expired`). Alternativa descartada: arco do tempo decorrido, que cresce enquanto o número diminui.
- O arco anda em degraus de um segundo, sem transição, seguindo a regra da SPEC-37 de que o único movimento do painel é o número contando.
- Controles com ícone **e** texto visível: os mockups usam só ícones, mas o texto evita dúvida entre "Reiniciar" e "Dispensar" e mantém os nomes acessíveis que os testes usam. Alternativa descartada: botões só com ícone.
- A expressão por identidade vem só de tokens `--v2-*` e das variantes de `data-identity`, sobre o mesmo componente; as classes repetidas ficam em `src/lib/cabine-v2/classes.ts`.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-j9h64k` para commits e push, em vez de `feat/68-painel-produtividade-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- SVG `stroke-dasharray`/`stroke-dashoffset` e Tailwind CSS 4 (variantes por atributo, consultas de contêiner): já usados no `src/app/globals.css` e nos painéis migrados.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`): já usados em `e2e/weather-cabine-v2.spec.ts`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `view.test.ts`: `remainingFraction` parada, rodando, pausada, concluída, acima da duração e com duração 0 (CA3);
  - `productivity-panel.test.tsx`: contador na fonte display, abas com `TabSuffix`, ícones `aria-hidden`, "Pausado" na linha de estado, anel `aria-hidden`, `palette="v2"` (CA2, CA4, CA8);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 (CA10).
- **Ponta a ponta (`make e2e`):**
  - `e2e/productivity-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), contador (CA2), anel (CA3), abas (CA4), controles (CA5), rolagem e colisão (CA6), expressão e árvore de acessibilidade (CA7), estados e foco (CA8), aviso global (CA9) e movimento (CA11);
  - os e2e atuais (CA13).
  - As contagens são gravadas no banco com `setTimerRow`, como hoje, e o relógio da página é controlado por `page.clock`.
- **Capturas (`make screenshots`):** `e2e/telas/produtividade.spec.ts`, com os estados da tela `produtividade`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375:** a área do painel tem cerca de 323 px. A coluna de comandos usa abas (44), opções (44), controles (56), falha de ação (cerca de 32 com duas linhas) e barra de baixo (44), com os espaços, cerca de 270 px. Se não couber, cedem primeiro os espaços internos e a altura dos controles (até 48 px); nada fica abaixo de 44 px.
- **Newsreader no `cockpit`:** a fonte display serifada precisa de algarismos tabulares de verdade; o Hoje (#65) já usa `tabular-nums` nela, e o CA2 confere a largura constante.
- **Segmentos do `precision`:** recortar o arco em 60 traços sem desalinhar o fim exige casar o `stroke-dasharray` do segmento com o do progresso (máscara com a trilha segmentada); o ajuste fino pode pedir mais de uma rodada.
- **Portão estético:** obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: implementação: no `ambient`, abas, opções e controles viram pílulas, sem controles circulares, porque "Próxima fase" e "Continuar" não cabem num círculo de 64 px; o CA5 vale com 56 × 136 px nas três. O conjunto fica com no máximo 896 × 416 px (não 1152), para o anel não ficar isolado no desktop, e a coluna de comandos com `clamp(18rem, 45%, 24rem)`, para os controles caberem em 667 × 375. No `precision`, a trilha e o arco são recortados pela mesma máscara segmentada: o CA7 confere o `stroke-dasharray` da máscara e as pontas retas do arco. O CA2 compara a largura do contador em duas leituras ("12:34" e "11:11"), porque o `page.clock` adiantado faz a correção pelo relógio do servidor desfazer o avanço.
