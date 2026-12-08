# SPEC-65: Painel Hoje sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`), preservando dados do kairo, clima resumido, relógios e atalhos

**Issue:** #65 · **PRD:** F1, F17 (item 30 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-08

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, e a #64 levou ao v2 o shell do carrossel e `/settings`. Os painéis continuam no Cabine atual por dentro (`docs/design.md`, "Shell do carrossel"). O Hoje é o primeiro painel a migrar. A descrição do F1 em M6 e a linha "Hoje" da DESIGN-SKOPIA-002 pedem relógio dominante, com data, fusos e clima legíveis, e próximo compromisso e tarefas numa área complementar, com expressão própria por identidade e sem dados novos. É também a primeira tela de `/` a usar a fonte display, e o `docs/design.md` já deixou para esta issue a subida das fontes ao layout raiz.

## Objetivo
O painel Hoje passa a ser desenhado só com os tokens do Cabine v2, nas três identidades e nos dois temas, com os mesmos dados, estados e ações de hoje, e o `/` baixa só a fonte display da identidade ativa.

## Comportamento esperado

### O que não muda
- **Dados e fontes:** a hora (atualizada a cada minuto, como hoje), a data em português, os relógios de outros fusos de `user_preferences.clocks` (0 a 4, rótulo de até 30 caracteres), o clima resumido do local configurado (Open-Meteo), o próximo compromisso e as tarefas do dia do kairo. Também ficam iguais as regras de `nextEvent`, `formatEventStatus`, `dayTasks` e `taskDetailParts`, o runtime de atualização (SPEC-50), a busca só com o painel visível e o cache.
- **Textos:** todos os textos visíveis e nomes acessíveis atuais ficam iguais nas três identidades. Entre eles: "Hoje" (região e `h2` oculto), "Relógios de outros fusos", "Próximo compromisso", "Tarefas do dia", "Sem eventos hoje.", "Agenda encerrada por hoje.", "Nenhuma tarefa para hoje.", "1 tarefa"/"N tarefas", "+N", "Clima indisponível.", "Local do clima não configurado.", "Desatualizado", "Erro ao atualizar", as mensagens de falha do kairo e o "Atualizado há…" do `SourceStatus`.
- **Atalhos (ações existentes):**
  - "Entrar" (`/login`) quando a sessão do skopia expira, com a mensagem "Sessão encerrada.";
  - "Tentar de novo" quando o kairo falha, que refaz só a fonte daquele bloco. Isso inclui o kairo recusando o token (401 da integração), que mostra "Token do kairo recusado." e não "Entrar", como no `describeAgendaFailure` da SPEC-13 (`src/components/agenda/agenda-panel.tsx`);
  - "Configurar" (`/settings`) quando não há local de clima.

  Nenhum atalho novo.
- **Sem acréscimos:** sem previsão por hora, nascer/pôr do sol, timer, estatísticas, contagem de compromissos ou marcador por tipo, mesmo que os mockups mostrem.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`, o que inclui 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **coluna do tempo**, à esquerda: relógio principal, data, clima resumido e relógios de outros fusos;
  - **área complementar**, à direita: "Próximo compromisso" acima e "Tarefas do dia" abaixo.

  A coluna do tempo é a mais larga (cerca de 55% da área do painel), e o espaço entre as colunas é de 16 px (24 px no `ambient`).
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): a coluna do tempo em cima, seguida de "Próximo compromisso" e "Tarefas do dia", um abaixo do outro, em largura total.
- **Alinhamento:** o conteúdo fica alinhado à esquerda nas duas orientações. Hoje ele é centrado.
- **Relógio dominante:** é o maior texto do painel. Usa a fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), com `tabular-nums` e altura de linha 1. O tamanho acompanha a coluna, entre 88 px e 192 px de `font-size`, e o relógio nunca é cortado nem quebra linha.
- **Relógios de outros fusos:** uma grade de até 2 por linha na coluna do tempo em paisagem, e de até 4 por linha em retrato, se couberem com no mínimo 140 px cada; se não couberem, 2 por linha. Cada um tem o rótulo (Atkinson 600, 12 px, caixa alta, `--v2-muted`, truncado com reticências) e a hora (Atkinson Hyperlegible Mono 600, 20 px, `tabular-nums`, `--v2-foreground`).
- **Data:** Atkinson 400, 16 px, `--v2-muted`. O texto vem do `formatTodayDate` atual; a caixa alta ou a inicial maiúscula de cada identidade vem só do CSS.
- **Clima resumido:**
  - a linha atual, com ícone de 20 px em `--v2-foreground`, temperatura em Atkinson Mono 600 16 px, mínima em `--v2-muted`, máxima em `--v2-foreground` e local truncado em caixa alta em `--v2-muted`;
  - "Desatualizado" em `--v2-muted`, e "Erro ao atualizar" e "Clima indisponível." em `--v2-danger`;
  - "Configurar" com o `V2_GHOST_LINK_CLASS` (alvo de 44 px).
- **Cartões da área complementar:**
  - título do bloco em Atkinson 600, 12 px, `--v2-muted`;
  - título do evento ou da tarefa em Atkinson 400, 14 px, `--v2-foreground`, truncado com reticências e com o texto inteiro no `title`;
  - horários e "+N" em Atkinson Mono com `tabular-nums`;
  - "Em andamento" em `--v2-accent`, e o restante do status em `--v2-muted`;
  - marca de atraso ("Atrasada") em 600, `--v2-foreground`;
  - mensagens de falha em `--v2-danger`;
  - "Entrar" e "Tentar de novo" com o `V2_GHOST_LINK_CLASS`, alvo de 44 × 44 px;
  - `SourceStatus` com as cores v2.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports, nas 3 identidades e com o máximo de conteúdo (4 fusos com rótulo de 30 caracteres, título de 200 caracteres, 60 tarefas).

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do Tailwind (novas, no `globals.css`) ou seletores `[data-identity]` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e separadores) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Relógio | dentro de um módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, com uma barra vertical decorativa de 3 px em `--v2-accent` na borda esquerda; os dois-pontos em `--v2-accent` | solto sobre o fundo atmosférico, sem módulo | solto, com um fio decorativo de 32 × 2 px em `--v2-accent` acima |
| Data | acima do relógio, em caixa alta, Atkinson Mono 600, espaçamento de 0,12em | abaixo do relógio, em caixa alta, espaçamento de 0,2em | abaixo do relógio, com a inicial maiúscula (`::first-letter`) |
| Relógios de outros fusos | células com fio de 1 px em `--v2-border` e raio `--v2-radius-control` | só texto, sem caixa | cartões pequenos em `--v2-surface` com raio `--v2-radius-control` |
| Área complementar | um módulo só (`--v2-surface`, fio `--v2-border`, raio 5 px), com os dois blocos separados por um fio de 1 px em `--v2-border`; títulos em caixa alta com 0,08em; a contagem de tarefas em `--v2-accent` | dois módulos em `--v2-surface` translúcida, raio de 24 px, sem fio, com 20 px de espaço interno; títulos sem caixa alta | dois cartões em `--v2-surface` com fio `--v2-border` e raio de 18 px; cabeçalho com o título à esquerda e a contagem à direita, e um fio de 1 px em `--v2-border` abaixo do cabeçalho |

Os mockups de `docs/referencias/cabine-v2/mockups/<identidade>/hoje.png` são inspiração, não contrato literal. Fotos, previsão por hora, pomodoro e produtividade ficam fora (F1).

### Movimento e atualização
- Nada se move no painel: sem `animation` nem `transition` nos elementos do Hoje.
- A troca do minuto atualiza só os textos. O foco num link ou botão do painel ("Entrar", "Tentar de novo", "Configurar") continua no mesmo elemento depois da troca, porque nenhum deles é desmontado (DESIGN-SKOPIA-002, "re-render que descarte foco").

### Fontes display no `/`
- `src/lib/cabine-v2/fonts.ts` passa a ser importado pelo layout raiz (`src/app/layout.tsx`), que aplica o `DISPLAY_FONT_VARIABLES` ao `<html>`, com `preload: false` nas três fontes. `/settings` e `/cabine-v2` deixam de aplicar as variáveis no próprio contêiner.
- A Newsreader passa à instância estática `opsz` 60 / `wght` 300, subconjunto `latin`, auto-hospedada pelo `next/font/local` em `src/lib/cabine-v2/fonts/`, com o `OFL.txt` ao lado. O arquivo `.woff2` fica com no máximo 30 KB. Hoje a fonte vem variável pelo `next/font/google`, com 128,8 KB. JetBrains Mono e Geist continuam pelo `next/font/google`.
- O `/` baixa só a fonte display da identidade ativa. O `/login` e o modo noturno não baixam nenhuma das três, porque não renderizam texto com elas. O `/settings` baixa as três, porque as miniaturas as usam.

## Telas

### painel-hoje
**Rota:** / (painel Hoje, o inicial)

**O que aparece:**
- Em paisagem, a coluna do tempo à esquerda (relógio dominante na fonte display da identidade, data, clima resumido e relógios de outros fusos) e a área complementar à direita ("Próximo compromisso" e "Tarefas do dia").
- Em retrato, a coluna do tempo em cima e os dois blocos empilhados abaixo.
- O shell da #64 em volta (barra, indicadores e fundo atmosférico), sem mudança.
- A expressão da identidade ativa: módulo-instrumento e separadores no `precision`, espaço livre e módulos translúcidos no `ambient`, cartões editoriais com cabeçalho no `cockpit`.

**Ações:**
- "Tentar de novo" num bloco em falha → refaz só a fonte daquele bloco.
- "Entrar" (sessão do skopia expirada) → `/login`.
- "Configurar" (sem local de clima) → `/settings`.
- Navegação do carrossel, como na #64.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | os dados atuais do teste `painel-hoje padrao` (`e2e/telas/painel-hoje.spec.ts`), com local Brasília, dois relógios, compromisso "Em 15 min" e três tarefas, relógio fixo em 2026-01-15 10:30 (America/Sao_Paulo) e o usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador`, como na SPEC-64 | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| maximo | como `paisagem`, com 4 relógios de rótulo de 30 caracteres, compromisso com título de 200 caracteres e 60 tarefas com título de 200 caracteres | sim |
| vazio | o estado `vazio` atual: sem relógios, sem local de clima ("Configurar"), sem compromisso e sem tarefas | sim |
| agenda-encerrada | o estado `agenda-encerrada` atual | sim |
| erro | o estado `erro` atual: kairo 502 nos dois blocos e clima 500 ("Clima indisponível.") | sim |
| sessao-expirada | como `padrao`, com os cookies limpos com o painel aberto: a busca seguinte mostra "Sessão encerrada." e "Entrar" nos dois blocos | sim |
| carregando | a primeira busca ainda sem resposta | não — dura menos que a captura |

As capturas `carrossel` da SPEC-64 (`e2e/telas/carrossel.spec.ts`) mostram o Hoje como painel inicial e passam a mostrá-lo no v2. Elas são geradas de novo pelo `make screenshots`, sem mudar de estado.

**Referência:** `docs/referencias/cabine-v2/mockups/precision/hoje.png`, `docs/referencias/cabine-v2/mockups/ambient/hoje.png` e `docs/referencias/cabine-v2/mockups/cockpit/hoje.png`, como inspiração, e a DESIGN-SKOPIA-002 (linha "Hoje").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), a coluna do tempo (relógio, data, clima e fusos) fica à esquerda da área complementar: a borda direita da coluna está à esquerda da borda esquerda dos dois cartões, sem interseção. "Próximo compromisso" fica acima de "Tarefas do dia". Em retrato (390 × 844), a coluna do tempo fica inteira acima de "Próximo compromisso", que fica acima de "Tarefas do dia", sem interseção. Vale nas três identidades. | e2e — `e2e/today-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | O relógio principal usa a fonte display da identidade: o `font-family` computado cita a família gerada pelo `next/font` (JetBrains Mono no `precision`, Geist no `ambient`, Newsreader no `cockpit`), com `font-variant-numeric` contendo `tabular-nums` e o `font-weight` do `--v2-display-weight` (700, 200 e 300). | e2e — `e2e/today-cabine-v2.spec.ts`; unitário — `src/components/today/today-panel.test.tsx` (classes `font-v2-display` e `tabular-nums`, substituindo a asserção `font-mono`) |
| CA3 | Relógio dominante: nas 4 viewports e nas 3 identidades, o `font-size` do relógio principal fica entre 88 px e 192 px, inclusive. É pelo menos 3 vezes o `font-size` da hora de um relógio de outro fuso. A caixa do relógio fica inteira dentro da coluna (sem corte, `scrollWidth ≤ clientWidth`) e numa linha só (altura ≤ 1,2 × `font-size`). | e2e — `e2e/today-cabine-v2.spec.ts` |
| CA4 | Sem rolagem: nas 4 viewports × 3 identidades, com o conteúdo do estado `padrao` e com o máximo (4 fusos com rótulo de 30 caracteres, título de evento de 200 caracteres e 60 tarefas com título de 200 caracteres), a região "Hoje" tem `scrollHeight ≤ clientHeight` e o documento não tem rolagem horizontal nem vertical. Os títulos longos terminam em reticências, com o texto inteiro no `title`, e "+59" aparece. | e2e — `e2e/today-cabine-v2.spec.ts`; e2e — `e2e/today-kairo.spec.ts` (CA10 e CA16 atuais, sem mudar a expectativa) |
| CA5 | Expressão por identidade, conferida pelo estilo computado: no `precision`, o relógio está num elemento com `border-width` de 1 px e `background-color` igual ao `--v2-surface`, e os dois-pontos têm a cor do `--v2-accent`. No `ambient`, o elemento que contém o relógio não tem borda nem fundo próprio, e os cartões da área complementar têm `border-radius` de 24 px. No `cockpit`, os cartões têm `border-radius` de 18 px e o fio do cabeçalho. A árvore de acessibilidade da região "Hoje" (`page.accessibility` ou `ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/today-cabine-v2.spec.ts` |
| CA6 | Só tokens v2 no Hoje: `today-panel.tsx`, `next-event-card.tsx`, `day-tasks-card.tsx` e `weather-summary.tsx` não usam mais utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `text-accent`, `bg-card`, `border-border`, `rounded-card`, `outline-ring`) nem o `GHOST_LINK_CLASS`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir `src/components/today/`, `src/components/weather/weather-summary.tsx` e `src/components/runtime/source-status.tsx`. Os outros painéis continuam sem v2, e `src/app/ghost-link.ts` não muda. | unitário — `src/app/globals.test.ts` (lista atualizada e um teste novo que varre os quatro arquivos atrás dos utilitários v1); manual — no diff, conferir que `ghost-link.ts` e os outros painéis não mudaram |
| CA7 | O `SourceStatus` ganha a prop opcional `palette: "v1" \| "v2"`, com `"v1"` como padrão. Com `"v2"`, usa `text-v2-muted` (e `text-v2-danger` no estado `error`); sem a prop, as classes atuais não mudam. Os cartões do Hoje passam `palette="v2"`. | unitário — `src/components/runtime/source-status.test.tsx` |
| CA8 | Atalhos preservados: com a sessão do skopia expirada (cookies limpos com o painel aberto), os dois cartões mostram "Sessão encerrada." e o link "Entrar" para `/login`. Com o kairo em 502, "Tentar de novo" refaz só a fonte daquele bloco (uma requisição nova só àquela rota). Sem local de clima, "Local do clima não configurado." e "Configurar" levam a `/settings`. Os três têm alvo de no mínimo 44 × 44 px e anel de foco de 3 px no `--v2-focus` (`outline-color` computado) ao receber foco pelo teclado. | e2e — `e2e/today-cabine-v2.spec.ts`; e2e — `e2e/today-kairo.spec.ts` (CA11 e CA15 atuais, sem mudar a expectativa) |
| CA9 | Sessão ausente ou expirada: sem cookie de sessão, `GET /` redireciona para `/login` sem renderizar o Hoje. Com a sessão do skopia expirada no meio do uso (cookies limpos com o painel aberto), a próxima busca mostra a mensagem de sessão encerrada nos cartões, com "Entrar", e mantém os dados já exibidos, nas três identidades. | e2e — `e2e/today-cabine-v2.spec.ts` (identidades) e `e2e/today-kairo.spec.ts` (CA15 atual) |
| CA10 | Texto malicioso é exibido como texto: um evento com título `<img src=x onerror=alert(1)>`, uma tarefa com título `<script>alert(1)</script>`, um rótulo de fuso `<b>x</b>` e um local de clima com nome `<i>y</i>` aparecem literais no Hoje, nas três identidades. Nenhum `img`, `script`, `b` ou `i` é criado dentro da região "Hoje", e nenhum `dialog` é disparado. | e2e — `e2e/today-cabine-v2.spec.ts` |
| CA11 | Nas bordas do limite de fusos, com o limite inclusivo: com 0 relógios, a lista "Relógios de outros fusos" não existe; com 4, os 4 aparecem sem rolagem (CA4), em 2 linhas de 2 na coluna do tempo em 667 × 375. Um `clocks` inválido no banco (5 itens) mostra o alerta de preferência inválida ("Relógios") e o Hoje sem fusos, como hoje. | e2e — `e2e/today-cabine-v2.spec.ts` e `e2e/today-clocks.spec.ts` (CA4 atual) |
| CA12 | Foco preservado na troca do minuto: com o foco em "Tentar de novo" (kairo 502) e, num segundo caso, em "Configurar", avançar o relógio da página em 60 s (`page.clock.fastForward`) muda o texto do relógio principal e mantém o `document.activeElement` no mesmo elemento. | e2e — `e2e/today-cabine-v2.spec.ts` |
| CA13 | Sem movimento: nenhum elemento dentro da região "Hoje" tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/today-cabine-v2.spec.ts` (estilo computado) |
| CA14 | Contraste: todo texto do Hoje usa `--v2-foreground`, `--v2-muted`, `--v2-accent` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface` ou `--v2-surface-raised`, pares já testados com ≥ 4,5:1 em `src/app/globals.test.ts` (CA13 da SPEC-64 e a tabela da SPEC-63). Nenhum texto do Hoje fica sobre `--v2-control` nem sobre `--v2-accent`. | manual — leitura do diff dos quatro componentes, conferindo cada classe de cor contra a lista; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA15 | Fontes no layout raiz: o `<html>` declara as variáveis `--font-v2-precision`, `--font-v2-ambient` e `--font-v2-cockpit`, e as três fontes têm `preload: false` (nenhum `<link rel="preload">` de `.woff2` das três no HTML de `/`). `/settings` e `/cabine-v2` continuam mostrando as miniaturas e a amostra com as fontes certas: o CA19 da SPEC-64 e o CA15 da SPEC-63 (dígitos tabulares, `00:00` e `11:11` com diferença ≤ 0,5 px) passam sem mudar a expectativa. | e2e — `e2e/today-cabine-v2.spec.ts` (HTML de `/`), `e2e/identity.spec.ts` e `e2e/cabine-v2.spec.ts` |
| CA16 | Só a fonte da identidade ativa chega ao `/`: com `identity` em `precision`, `ambient` e `cockpit` (uma de cada vez), o `/` aberto no Hoje baixa exatamente uma fonte display, a da identidade ativa (pelas requisições de rede de arquivos de fonte e pelo `document.fonts`, em que só a `FontFace` dela fica `loaded`). O `/login` não baixa nenhuma das três. O teste do CA16 da SPEC-63 e do CA32 da SPEC-64 em `e2e/cabine-v2.spec.ts` passa a conferir isso, em vez de "o `/` não cita as famílias". | e2e — `e2e/cabine-v2.spec.ts` |
| CA17 | A Newsreader vem de `src/lib/cabine-v2/fonts/`: um `.woff2` estático `opsz` 60 / `wght` 300, subconjunto `latin`, com no máximo 30 KB (30 720 B), carregado pelo `next/font/local`, com o `OFL.txt` da Newsreader na mesma pasta. O arquivo entra no build (`pnpm build` sem erro e a fonte servida em `/_next/static/media/`). | unitário — `src/lib/cabine-v2/fonts.test.ts` (tamanho do arquivo e presença da licença); e2e — `e2e/cabine-v2.spec.ts` (CA15 da SPEC-63, com a nova fonte); manual — `make build` |
| CA18 | O que já funciona continua: os e2e atuais do Hoje (`e2e/today-kairo.spec.ts`, `e2e/today-clocks.spec.ts`), do carrossel, do shell, do clima, do modo noturno e das preferências passam. Só mudam linhas que citam classes do Cabine atual. Os unitários de `src/components/today/` passam com a mesma troca. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes, conferir que só essas linhas mudaram |
| CA19 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Hoje", sem reformatar o resto. Ela traz a composição por orientação, os tamanhos do relógio (88 a 192 px), a tabela de expressão por identidade, os estados, a ausência de movimento e o foco na troca do minuto. A subseção "Tipografia" passa a dizer que as fontes ficam no layout raiz com `preload: false`, e a "Fontes display: avaliação de peso e carga" registra a Newsreader estática, com o tamanho medido, e o resultado do CA16. A "Shell do carrossel" deixa de dizer que o Hoje segue o Cabine atual por dentro, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR, item a item |
| CA20 | O usuário aprova a estética do Hoje nas três identidades e nos dois temas, pelas capturas `painel-hoje` (inclusive `paisagem*`, `maximo` e os estados de falha) e `carrossel`. | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o painel só lê pela sessão, sem ID na URL nem no corpo, e as rotas do kairo e do clima já têm os testes delas; duplo envio — o Hoje não grava nada, e "Tentar de novo" só relê a fonte.

## Fora de escopo
- O interior dos outros painéis (#66 a #71), o Login e o modo noturno (#72). O `GHOST_LINK_CLASS` e as classes do Cabine atual continuam para eles.
- Previsão por hora, nascer e pôr do sol, contagem de compromissos, pomodoro ou produtividade no Hoje, mesmo que apareçam nos mockups (F1: "sem acrescentar estatísticas ou timer completo automaticamente"). Informações contextuais e a micro-timeline ficam para o M9.
- Mudanças no shell, nos indicadores ou no fundo atmosférico da #64.
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).
- Mudar o formato da data, das horas ou as regras de próximo compromisso e tarefas.

## Desenho técnico
**Arquivos e módulos:**
- `src/components/today/today-panel.tsx`: nova composição (coluna do tempo e área complementar), relógio com `font-v2-display`, dois-pontos num `<span>` (para a cor do `precision`), elementos decorativos `aria-hidden` e classes v2 com as variantes de identidade.
- `src/components/today/next-event-card.tsx` e `src/components/today/day-tasks-card.tsx`: classes v2, `V2_GHOST_LINK_CLASS` em "Entrar" e "Tentar de novo" e `SourceStatus palette="v2"`. A lógica não muda.
- `src/components/weather/weather-summary.tsx`: classes v2 e `V2_GHOST_LINK_CLASS` em "Configurar". Só o Hoje usa este componente.
- `src/components/runtime/source-status.tsx`: prop `palette` (CA7). Os outros painéis continuam sem passá-la.
- `src/lib/cabine-v2/classes.ts`: as classes v2 do Hoje que se repetem nos cartões (rótulo de bloco e cartão por identidade), ao lado das da #64.
- `src/app/globals.css`: as variantes `@custom-variant precision`, `ambient` e `cockpit` (seletor `[data-identity="<id>"]` no próprio elemento ou num ancestral). Os tokens não mudam.
- `src/lib/cabine-v2/fonts.ts`: `preload: false` nas três; a Newsreader passa a `localFont` com `src/lib/cabine-v2/fonts/newsreader-opsz60-wght300-latin.woff2` e `src/lib/cabine-v2/fonts/OFL.txt` (novos). O `.woff2` sai da CSS2 API da Google Fonts (`family=Newsreader:opsz,wght@60,300`, arquivo `latin`). A `variable` continua `--font-v2-cockpit`, então o `globals.css` não muda.
- `src/app/layout.tsx`: importa `DISPLAY_FONT_VARIABLES` e o aplica ao `<html>`.
- `src/app/settings/page.tsx` e `src/app/cabine-v2/page.tsx`: removem o `DISPLAY_FONT_VARIABLES` local, que fica redundante.
- Testes: `e2e/today-cabine-v2.spec.ts` (novo); `e2e/telas/painel-hoje.spec.ts` (novos estados e `setPreferences` com `identity`/`theme`); `e2e/cabine-v2.spec.ts` (CA16); `src/components/today/today-panel.test.tsx`; `src/components/runtime/source-status.test.tsx` (ampliado); `src/lib/cabine-v2/fonts.test.ts` (novo); `src/app/globals.test.ts` (`V2_ALLOWED` e a varredura do CA6).
- `docs/design.md`: as subseções do CA19.
- Empacotamento: o `.woff2` e o `OFL.txt` ficam em `src/` e entram pelo bundler do `next/font/local` (o build copia a fonte para `/_next/static/media/`). O `Dockerfile` copia o resultado do build (`standalone` e `.next/static`), então não precisa de regra nova. O CA17 confere pelo build.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `SourceStatus({ snapshot, palette = "v1" }: { snapshot: SourceSnapshot<unknown>; palette?: "v1" | "v2" })`.
- `TodayPanel`, `NextEventCard`, `DayTasksCard` e `WeatherSummary`: as mesmas props de hoje.
- Variantes do Tailwind `precision:`, `ambient:` e `cockpit:`.

**Decisões:**
- Os atalhos preservados são só as ações que o painel já tem ("Entrar", "Tentar de novo" e "Configurar"), sem atalho novo (recomendação da triagem). A DESIGN-SKOPIA-002 fala em "atalhos existentes", e o F1 veda acréscimos. Alternativa descartada: atalhos para outros painéis.
- A expressão por identidade vem só por tokens `--v2-*` e por variantes de `data-identity`, sobre os mesmos componentes (recomendação da triagem). O `docs/design.md` exige "sem três árvores de componentes", e a árvore de acessibilidade fica igual (CA5). Alternativa descartada: um componente por identidade.
- A referência visual são os mockups `hoje.png` das três identidades, com o Lab v0.3 apenas como inspiração (recomendação da triagem), como diz o M6 do PRD. Alternativa descartada: partir só do texto.
- As evidências visuais cobrem 4 viewports × 3 identidades, os dois temas, os estados de falha e o máximo (recomendação da triagem). O PRD pede "dados equivalentes entre identidades e estados nas 4 viewports básicas", com tema claro. O 1280 × 800 entra pelos e2e, e as capturas usam os projetos `celular` (390 × 844), `computador` (1440 × 900) e a rotação para 844 × 390 e 667 × 375. Alternativa descartada: só as paletas escuras.
- As classes v2 do Hoje ficam em `src/lib/cabine-v2/classes.ts`, e o `GHOST_LINK_CLASS` fica intacto (recomendação da triagem), porque os outros painéis só migram nas próprias issues. Alternativa descartada: migrar o `GHOST_LINK_CLASS` agora, o que mudaria cinco painéis fora do escopo.
- O `docs/design.md` ganha a subseção "Painel Hoje" no formato da "Shell do carrossel" (recomendação da triagem), seguindo o padrão da SPEC-64. Alternativa descartada: descrever o Hoje só na spec.
- "Duas colunas em paisagem" vale para o painel inteiro: a coluna do tempo à esquerda e a área complementar à direita. Em 667 × 375, a área útil tem só 323 px de altura, e o relógio dominante não cabe se os cartões ficarem abaixo dele, como hoje. Os três mockups põem o relógio à esquerda e os módulos à direita. Alternativa descartada: manter o relógio centrado no topo e os dois cartões lado a lado embaixo.
- O clima resumido fica na coluna do tempo, como hoje, logo abaixo da data. O F1 agrupa "data/fusos/clima" com o relógio e deixa só compromisso e tarefas na área complementar. Alternativa descartada: um módulo de clima na área complementar, como nos mockups, que aproximaria o Hoje do painel Clima (#67).
- O `SourceStatus` ganha uma prop `palette`, porque é compartilhado pelos sete painéis e só o Hoje migra agora. Alternativa descartada: duplicar o componente, o que espalharia a regra do "Atualizado há…".
- As fontes display sobem para o layout raiz com `preload: false`. O ADR 0008 previa a subida "quando a primeira tela compartilhada adotar o v2", e o `docs/design.md` deixou essa recomendação de carga para a #65, com a condição de confirmar por e2e (CA16). Alternativa descartada: importar as fontes só no `page.tsx` de `/`, o que funciona igual, mas repetiria o import em cada rota que migrar.
- A Newsreader passa à instância estática `opsz` 60 / `wght` 300 pelo `next/font/local`, como o `docs/design.md` recomendou para a #65. O corte é de cerca de 82% (de 129 KB para cerca de 23 KB), e o `cockpit` é a identidade padrão, então o ganho chega a todo `/`. O `next/font/google` recusa `axes` com peso fixo, e o `opsz` padrão é o desenho de texto, pior no relógio. Alternativa descartada: manter a variável de 129 KB.

**Fontes da documentação:**
- Next.js 16.4.6 (`next/font/local`, `preload`, `variable`): não verificada nesta etapa; o implementar confere pelo Context7 antes de escrever o código.
- Tailwind CSS 4 (`@custom-variant`): já usado no `src/app/globals.css` (`mouse`); o implementar confere a sintaxe com seletor de atributo pelo Context7.
- Google Fonts CSS2 API (instância estática da Newsreader): medições de 2026-12-07 registradas no `docs/design.md` ("Fontes display: avaliação de peso e carga").

**ADR:** nenhum novo. A subida das fontes ao layout raiz executa o que o ADR 0008 previu. A troca da Newsreader para `next/font/local` é uma escolha de arquivo de fonte já recomendada no `docs/design.md`, que registra a decisão (CA19).

## Testes
- **Unitários (`make test`):**
  - `today-panel.test.tsx`: relógio com `font-v2-display` e `tabular-nums` (CA2), estrutura das duas áreas e decorativos `aria-hidden`;
  - `source-status.test.tsx`: classes v1 por padrão e v2 com `palette="v2"` (CA7);
  - `fonts.test.ts`: tamanho do `.woff2` ≤ 30 720 B e `OFL.txt` presente (CA17);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 nos quatro arquivos (CA6).
- **Ponta a ponta (`make e2e`):**
  - `e2e/today-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), fonte display (CA2), tamanho do relógio (CA3), rolagem com o máximo (CA4), expressão por identidade e árvore de acessibilidade igual (CA5), atalhos com alvo e foco (CA8), sessão (CA9), texto malicioso (CA10), bordas dos fusos (CA11), foco na troca do minuto (CA12), movimento (CA13) e HTML sem preload (CA15);
  - `e2e/cabine-v2.spec.ts`, para a fonte por identidade (CA16) e para a Newsreader estática no CA15 da SPEC-63 (CA17);
  - os e2e atuais (CA18).
  - Os testes usam o kairo e o Open-Meteo falsos (`e2e/kairo.ts`, `e2e/open-meteo.ts`), `setPreferences` com `identity` e `theme` e `page.clock.install` em 2026-01-15 10:30 (America/Sao_Paulo).
- **Capturas (`make screenshots`):** `e2e/telas/painel-hoje.spec.ts`, com os estados da tela `painel-hoje`, e `e2e/telas/carrossel.spec.ts`, sem mudar.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Download sob demanda (CA16):** se o Chromium baixar mais de uma fonte display no `/` com `preload: false`, o plano B é manter as fontes no layout raiz, registrar no `docs/design.md` o total medido (as três estáticas somam cerca de 58 KB) e seguir. Mover as fontes de volta para rotas específicas não resolve, porque o `/` precisa das três para trocar de identidade sem recarregar.
- **Instância estática da Newsreader:** baixar o `.woff2` exige acesso à Google Fonts durante a implementação. Se a instância `opsz` 60 não passar no teste de dígitos tabulares (CA15 da SPEC-63) ou ficar pior no relógio, o plano B é a `opsz` 72 / `wght` 300 (22,7 KB), também medida no `docs/design.md`.
- **Espaço em 667 × 375:** 4 fusos, data, clima e relógio de 88 px somam cerca de 250 px dos 323 px da coluna. Se o portão estético pedir um relógio maior, a grade de fusos é a primeira a ceder (rótulo e hora na mesma linha).
- **Portão estético:** é obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-08: criação.
- 2026-12-08: mudança (alterar) — o gatilho do "Entrar" estava errado: ele aparece quando a sessão do skopia expira ("Sessão encerrada."), não com o kairo em 401, que mostra "Token do kairo recusado." e "Tentar de novo" (SPEC-13, desvio 1 do PR #76). Só o texto muda; o comportamento já era esse. CAs: incluídos nenhum; removidos nenhum; alterados CA8 e CA9. Também corrigidos o item "Atalhos", a ação "Entrar" e o estado `sessao-expirada` de "Telas".
