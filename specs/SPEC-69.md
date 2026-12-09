# SPEC-69: Painel Agenda sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): calendário mensal com dia selecionado inequívoco, destaque editorial da data, lista de compromissos e controles de mês e Hoje sem colisões

**Issue:** #69 · **PRD:** F3, F17 (item 34 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 levou ao v2 o shell do carrossel e `/settings`, e a #65 (PR #76) migrou o painel Hoje, criando as variantes `precision:`, `ambient:` e `cockpit:` do Tailwind, a prop `palette` do `SourceStatus` e as classes v2 de `src/lib/cabine-v2/classes.ts`. O painel Agenda (SPEC-14) continua no Cabine atual por dentro (`docs/design.md`, "Shell do carrossel"): cores v1, células de 32 × 36 px (abaixo dos 44 px que o PRD exige também para células de calendário) e cabeçalho do dia em texto pequeno. A descrição do F3 em M6 pede dia selecionado inequívoco, destaque editorial da data, lista de compromissos (com marcador por tipo se houver dado), controles de mês e Hoje sem colisões e datas reais corretas, inclusive em meses de seis semanas.

## Objetivo
O painel Agenda passa a ser desenhado só com os tokens do Cabine v2, nas três identidades e nos dois temas, com células de 44 × 44 px, a data selecionada em destaque editorial na fonte display e os mesmos dados, regras, estados e ações de hoje.

## Comportamento esperado

### O que não muda
- **Dados e regras:** a busca `GET /api/agenda` por mês, a fonte `getAgendaSource(month)` (cache, `refreshPolicies.agenda`), a marcação de dias com evento (`daysWithEvents`, inclusive multi-dia e `endDate < startDate`), a ordenação e a paginação de 4 eventos por página (`eventsForDay`, `paginateDayEvents`, `PAGE_SIZE`), o horário do evento (`formatEventTime`: "Dia inteiro", "HH:MM–HH:MM" ou "HH:MM") e as regras de navegação: abrir no mês atual com hoje selecionado; "‹"/"›" mudam o mês e selecionam o dia 1 (ou hoje, no mês atual); "Hoje" volta ao mês atual com hoje selecionado e fica desabilitado quando já está lá; tocar num dia seleciona e volta à página 1. O dia selecionado sempre pertence ao mês exibido.
- **Textos e nomes acessíveis:** "Agenda" (`h2` oculto), "Calendário mensal", "Eventos do dia selecionado", o título do mês no `h3` ("Dezembro 2026", de `formatMonthTitle`), o rótulo do dia de `formatDayHeader` ("Hoje · 07/12", "Sex · 11/12"), "Mês anterior", "Hoje", "Próximo mês", "Página anterior", "Próxima página", "N de M", o nome de cada dia ("7 de Dezembro 2026" e ", tem evento"), "Nenhum evento neste dia." e as mensagens de falha de `describeAgendaFailure` (SPEC-13/14): "Sessão encerrada." com "Entrar" (`/login`); "Token do kairo recusado.", "Kairo não configurado.", "O kairo não respondeu." e "Resposta inesperada do kairo." com "Tentar de novo"; "Limite do kairo atingido." sem ação. O "Atualizado há…" e os demais estados do `SourceStatus` também ficam iguais.
- **Semântica da grade:** `role="grid"` com o nome do mês, linhas `role="row"`, cabeçalhos `role="columnheader"`, cada dia um `button` com `aria-pressed` (selecionado), `aria-current="date"` (hoje), `data-date` e `data-has-event`. As células antes do dia 1 e depois do último dia continuam vazias, sem botão, sem número e sem marca.
- **Sem acréscimos:** sem marcador por tipo (o `KairoEvent` não tem tipo, categoria nem cor; o F3 só pede "se dados disponíveis"), sem descrição ou local do evento, sem contagem de compromissos, sem dias dos meses vizinhos e sem criar ou editar eventos, mesmo que os mockups mostrem.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`, o que inclui 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **coluna do calendário**, à esquerda: a linha dos dias da semana e a grade de 4 a 6 semanas. A largura é a da grade (7 × 44 px no mínimo, crescendo até 7 × 56 px quando houver espaço);
  - **coluna do dia**, à direita, de cima para baixo: a **barra do mês** (`h3` com o título do mês à esquerda e "‹", "Hoje" e "›" à direita), o **destaque editorial da data** (com a paginação à direita, quando houver mais de 4 eventos), a **lista de compromissos** do dia selecionado e a **linha de estado** (`SourceStatus`, mensagem de falha e ação).

  O espaço entre as colunas é de 16 px (24 px no `ambient`). O conjunto fica alinhado à esquerda e centrado na altura, com no máximo 1152 px de largura.
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): a barra do mês em cima, depois a grade em largura total (células de no mínimo 44 px), o destaque da data, a lista e a linha de estado.
- **Por que a barra do mês fica na coluna do dia em paisagem:** em 667 × 375, a área do painel tem 323 px de altura. Seis semanas de 44 px (264 px) mais a linha dos dias da semana já ocupam cerca de 280 px; uma barra de 44 px acima da grade passaria da altura. O dia selecionado está sempre no mês exibido, então o título do mês e o destaque da data formam um só cabeçalho.
- **Dias da semana:** "DOM", "SEG", "TER", "QUA", "QUI", "SEX", "SÁB", em Atkinson 600, 11 px, `--v2-muted`, centrados na coluna (troca as letras "D S T Q Q S S", ambíguas entre terça/quarta/quinta e sexta/sábado). Cada `columnheader` tem o nome inteiro no `aria-label` ("domingo" … "sábado").
- **Células do dia:** botão de no mínimo 44 × 44 px (largura e altura), número em Atkinson Hyperlegible Mono 400, 14 px, `tabular-nums`, `--v2-foreground`, com a marca de evento (ponto de 4 px) logo abaixo do número, sem mudar a posição do número.
- **Dia selecionado inequívoco** (forma e cor, nunca só cor):
  - **selecionado:** fundo preenchido em `--v2-accent`, número em `--v2-on-accent` e peso 600; a marca de evento em `--v2-on-accent`;
  - **hoje, não selecionado:** sem fundo, contorno de 2 px em `--v2-accent` por dentro da célula, número em peso 600;
  - **hoje e selecionado:** o preenchimento do selecionado mais um anel de 2 px em `--v2-on-accent` por dentro, para continuar distinguível de um dia qualquer selecionado;
  - **com evento, não selecionado:** a marca em `--v2-accent`;
  - **demais:** sem fundo e sem contorno; `hover` (só com mouse) em `--v2-surface-raised`.
- **Destaque editorial da data:** o número do dia selecionado com dois dígitos ("07") na fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), `tabular-nums`, altura de linha 1, entre 40 px e 96 px de `font-size` conforme o contêiner, decorativo (`aria-hidden`, porque o rótulo ao lado já diz a data). Ao lado, o rótulo de `formatDayHeader` (Atkinson 600, 12 px, num só nó de texto: inteiro em `--v2-accent` quando o dia é hoje e em `--v2-muted` nos outros dias) e, abaixo dele, o dia da semana por extenso ("Domingo", Atkinson 400, 14 px, `--v2-foreground`), de uma função pura nova `formatWeekdayLong(date)`.
- **Barra do mês:** o `h3` do mês em Atkinson 600, 16 px, `--v2-foreground`, truncado com reticências; "‹" e "›" com ícone de 20 px e "Hoje" em Atkinson 600, 12 px; os três com alvo de 44 × 44 px, fundo `--v2-control`, texto e ícone em `--v2-muted` (`hover`: `--v2-foreground`), raio `--v2-radius-control`, foco no `V2_FOCUS_CLASS` e 40% de opacidade quando desabilitados. Entre eles, 4 px; entre o título e os controles, no mínimo 8 px. Os controles nunca encolhem nem quebram linha: quem cede é o título.
- **Paginação:** "‹" e "›" com o mesmo desenho dos controles do mês e "N de M" em Atkinson Mono 400, 12 px, `--v2-muted`, `tabular-nums`, à direita do destaque da data. Só aparece com mais de 4 eventos no dia.
- **Lista de compromissos:** até 4 itens, cada um numa linha com o horário à esquerda (Atkinson Mono 400, 12 px, `tabular-nums`, `--v2-muted`, largura fixa para alinhar os títulos) e o título (Atkinson 400, 14 px, `--v2-foreground`, uma linha, truncado com reticências e com o texto inteiro no `title`). "Nenhum evento neste dia." em `--v2-muted`.
- **Linha de estado:** `SourceStatus palette="v2"`, a mensagem de falha em `--v2-danger` (`role="alert"`, como hoje) e "Entrar" ou "Tentar de novo" com o `V2_GHOST_LINK_CLASS` (alvo de 44 × 44 px). A mensagem pode quebrar em até duas linhas; a ação nunca é cortada.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, no pior caso: mês de seis semanas, 4 eventos com título de 200 caracteres no dia selecionado (de um total de 9, com paginação), falha com cache visível ("Desatualizado", "O kairo não respondeu." e "Tentar de novo").

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` (criadas na #65) aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e separadores) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Coluna do calendário | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`; linha dos dias da semana com fio de 1 px em `--v2-border` abaixo | módulo em `--v2-surface` translúcida, raio de 24 px, sem fio | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |
| Célula selecionada | quadrada, raio `--v2-radius-control` (4 px) | circular | raio `--v2-radius-control` (12 px) |
| Número do destaque | em `--v2-accent`, com uma barra vertical decorativa de 3 px em `--v2-accent` à esquerda do bloco | em `--v2-foreground`, solto | em `--v2-foreground`, com um fio decorativo de 32 × 2 px em `--v2-accent` acima |
| Rótulo do dia | caixa alta, Atkinson Mono 600, espaçamento de 0,12em | caixa alta, espaçamento de 0,2em | caixa normal, espaçamento de 0,08em |
| Itens da lista | fio de 1 px em `--v2-border`, raio `--v2-radius-control`, com um traço vertical decorativo de 3 px em `--v2-accent` entre o horário e o título | `--v2-surface` translúcida, raio `--v2-radius-control` (16 px), sem fio | `--v2-surface` com fio `--v2-border` e raio `--v2-radius-control` (12 px) |
| Barra do mês | título em caixa alta com 0,08em | título em caixa normal | título em caixa normal, com um fio de 1 px em `--v2-border` abaixo da barra |

Os mockups `docs/referencias/cabine-v2/mockups/<identidade>/agenda.png` (e `agenda-alternativa.png`) são inspiração, não contrato literal. Descrições de eventos, contagem de compromissos, cores por tipo e dias dos meses vizinhos ficam fora.

### Movimento
- Nada se move no painel: sem `animation` nem `transition` nos elementos da Agenda. Trocar de mês, de dia ou de página só troca o conteúdo.
- Trocar de mês pelos controles mantém o foco no controle tocado, porque a barra do mês não é desmontada. Trocar de dia mantém o foco no dia tocado.

## Telas

### agenda
**Rota:** / (painel Agenda, 2º do carrossel)

**O que aparece:**
- Em paisagem, a grade do mês à esquerda e, à direita, a barra do mês, o destaque editorial da data selecionada, a lista de compromissos e a linha de estado.
- Em retrato, a barra do mês, a grade, o destaque, a lista e a linha de estado, empilhados.
- O shell da #64 em volta (barra, indicadores e fundo atmosférico), sem mudança.
- A expressão da identidade ativa: módulo-instrumento e acento laranja funcional no `precision`, módulos translúcidos e seleção circular no `ambient`, cartões editoriais no `cockpit`.

**Ações:**
- Tocar num dia → seleciona o dia e mostra a lista dele (página 1).
- "‹" / "›" da barra do mês → mês anterior / próximo, com o dia 1 selecionado (ou hoje, no mês atual).
- "Hoje" → mês atual com hoje selecionado (desabilitado quando já está lá).
- "‹" / "›" da paginação → página anterior / próxima do dia.
- "Tentar de novo" → refaz a busca do mês exibido.
- "Entrar" (sessão do skopia encerrada) → `/login`.
- Navegação do carrossel, como na #64.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | os eventos atuais do teste `agenda padrao` (`e2e/telas/agenda.spec.ts`), relógio fixo em 2026-11-26 12:00 (America/Sao_Paulo) e o usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador`, como na SPEC-65 | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| seis-semanas | como `paisagem`, com o relógio em 2026-08-15 12:00 (agosto de 2026 começa num sábado e tem 6 semanas), eventos em 1, 15 (hoje) e 31 de agosto e outro dia selecionado que não hoje (31), para mostrar hoje e selecionado ao mesmo tempo | sim |
| maximo | como `seis-semanas`, com 9 eventos de título de 200 caracteres no dia selecionado (paginação "1 de 3") | sim |
| vazio | o estado `vazio` atual: mês sem eventos ("Nenhum evento neste dia.") | sim |
| erro | o estado `erro` atual: kairo indisponível na primeira busca, sem cache ("O kairo não respondeu." e "Tentar de novo") | sim |
| erro-com-cache | como `maximo`, com o kairo passando a falhar depois da primeira carga: "Desatualizado", "O kairo não respondeu." e "Tentar de novo", com a lista visível | sim |
| sessao-expirada | como `padrao`, com os cookies limpos com o painel aberto: a busca seguinte mostra "Sessão encerrada." e "Entrar" | sim |
| carregando | a primeira busca ainda sem resposta | não — dura menos que a captura |

As capturas `agenda` passam a ser geradas com os estados acima pelo `make screenshots`.

**Referência:** `docs/referencias/cabine-v2/mockups/precision/agenda.png`, `docs/referencias/cabine-v2/mockups/ambient/agenda.png` e `docs/referencias/cabine-v2/mockups/cockpit/agenda.png` (e as `agenda-alternativa.png`), como inspiração, e a DESIGN-SKOPIA-002 (linha "Agenda").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), a grade fica à esquerda da coluna do dia, sem interseção: a borda direita da grade está à esquerda da borda esquerda da barra do mês, do destaque, da lista e da linha de estado. Na coluna do dia, a barra do mês fica acima do destaque, que fica acima da lista, que fica acima da linha de estado. Em retrato (390 × 844), a barra do mês fica acima da grade, que fica acima do destaque e da lista, sem interseção. Vale nas três identidades. | e2e — `e2e/agenda-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Datas reais corretas: para fevereiro de 2026 (4 semanas, começa no domingo), novembro de 2026 (5 semanas, começa no domingo) e agosto de 2026 (6 semanas, começa no sábado), a grade tem 4, 5 e 6 linhas de semana; o dia 1 fica na coluna do dia da semana certo; o último dia é o 28, o 30 e o 31; e as células fora do mês não têm botão nem texto. Na tela, o botão `data-date="2026-08-01"` fica na coluna "SÁB" (mesmo `x` do cabeçalho) e o `2026-08-31` na "SEG" da 6ª linha. | unitário — `src/lib/agenda/calendar.test.ts` (casos novos de `monthGrid`); e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA3 | Alvos de 44 px: nas 4 viewports e nas 3 identidades, com um mês de 6 semanas, todo botão de dia, "Mês anterior", "Hoje", "Próximo mês", "Página anterior", "Próxima página", "Tentar de novo" e "Entrar" tem caixa de no mínimo 44 × 44 px, e nenhum par de controles se sobrepõe (nenhuma interseção entre as caixas). | e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA4 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e no pior caso (mês de 6 semanas, 9 eventos de título de 200 caracteres no dia selecionado, falha com cache mostrando "Desatualizado", "O kairo não respondeu." e "Tentar de novo"), a região "Agenda" tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, todos os controles do CA3 ficam inteiros dentro da região, e o título do mês e a mensagem de falha não se sobrepõem a nenhum controle. Os títulos longos terminam em reticências, com o texto inteiro no `title`. | e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA5 | Dia selecionado inequívoco, pelo estilo computado, nas 3 identidades: o selecionado tem `background-color` igual ao `--v2-accent` e cor do texto igual ao `--v2-on-accent`; hoje (não selecionado) tem fundo transparente e contorno de 2 px na cor do `--v2-accent`; hoje e selecionado tem o fundo do selecionado e o anel de 2 px em `--v2-on-accent`; um dia comum não tem fundo nem contorno. `aria-pressed="true"` só no selecionado e `aria-current="date"` só em hoje. | e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA6 | Destaque editorial: o número do dia selecionado aparece com dois dígitos ("07", "15", "31"), com `font-family` da fonte display da identidade (JetBrains Mono, Geist ou Newsreader), `tabular-nums`, o peso do `--v2-display-weight` e `font-size` entre 40 px e 96 px, e é `aria-hidden`. O rótulo de `formatDayHeader` e o dia da semana por extenso (`formatWeekdayLong`, de "Domingo" a "Sábado") aparecem ao lado e mudam ao selecionar outro dia. | e2e — `e2e/agenda-cabine-v2.spec.ts`; unitário — `src/lib/agenda/calendar.test.ts` (`formatWeekdayLong`) e `src/components/agenda/agenda-panel.test.tsx` (novo) |
| CA7 | Expressão por identidade, pelo estilo computado: no `precision`, a coluna do calendário tem `border-width` de 1 px e `background-color` igual ao `--v2-surface`, o número do destaque tem a cor do `--v2-accent` e a célula selecionada tem `border-radius` de 4 px. No `ambient`, a coluna do calendário tem `border-radius` de 24 px e a célula selecionada é circular (`border-radius` ≥ 50% da largura). No `cockpit`, a coluna do calendário tem `border-radius` de 18 px e a célula selecionada, 12 px. A árvore de acessibilidade da região "Agenda" (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA8 | Navegação e regras preservadas, nas 3 identidades: abre no mês atual com hoje selecionado e "Hoje" desabilitado; "Próximo mês" mostra o mês seguinte com o dia 1 selecionado e busca a API daquele mês; "Hoje" volta ao mês atual com hoje selecionado; "Mês anterior" volta um mês; tocar num dia troca a lista e volta à página 1; a paginação mostra "1 de 3" e "2 de 3" com 9 eventos. O foco continua no controle tocado depois de trocar de mês. | e2e — `e2e/agenda-cabine-v2.spec.ts`; e2e — `e2e/agenda.spec.ts` (CA7 a CA9 atuais, sem mudar a expectativa) |
| CA9 | Falhas e sessão preservadas: sem cookie de sessão, `GET /` redireciona para `/login`. Com os cookies limpos com o painel aberto, a busca seguinte mostra "Sessão encerrada." e o link "Entrar" para `/login`. Com o kairo em 502, "O kairo não respondeu." e "Tentar de novo", que faz uma requisição nova só a `/api/agenda` do mês exibido. Com o kairo recusando o token (`403 kairo_unauthorized` da API, origem `integration`), "Token do kairo recusado." e "Tentar de novo" (não "Entrar"). Com o kairo em 429, "Limite do kairo atingido." sem ação. "Entrar" e "Tentar de novo" têm anel de foco de 3 px no `--v2-focus` ao receber foco pelo teclado. | e2e — `e2e/agenda-cabine-v2.spec.ts` e `e2e/agenda.spec.ts` (CA10 atual, sem mudar a expectativa) |
| CA10 | Texto malicioso é exibido como texto: eventos com título `<img src=x onerror=alert(1)>` e `<script>alert(1)</script>` aparecem literais na lista, nas três identidades, e nenhum `img` ou `script` é criado dentro da região "Agenda", nem um `dialog` é disparado. | e2e — `e2e/agenda-cabine-v2.spec.ts` |
| CA11 | Só tokens v2 na Agenda: `agenda-panel.tsx` não usa mais utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `text-accent`, `bg-accent`, `bg-muted`, `bg-card`, `border-border`, `border-accent`, `rounded-base`, `rounded-card`, `outline-ring`) nem o `GHOST_LINK_CLASS`, e passa `palette="v2"` ao `SourceStatus`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir `src/components/agenda/`. Os outros painéis ainda no Cabine atual não mudam, e `src/app/ghost-link.ts` também não. | unitário — `src/app/globals.test.ts` (lista atualizada e a varredura dos utilitários v1 estendida ao `agenda-panel.tsx`); manual — no diff, conferir que `ghost-link.ts` e os outros painéis não mudaram |
| CA12 | Sem movimento: nenhum elemento dentro da região "Agenda" tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/agenda-cabine-v2.spec.ts` (estilo computado) |
| CA13 | Contraste: todo texto da Agenda usa `--v2-foreground`, `--v2-muted`, `--v2-accent` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface`, `--v2-surface-raised` ou `--v2-control` (só `--v2-muted` e `--v2-foreground` sobre `--v2-control`), ou `--v2-on-accent` sobre `--v2-accent` (célula selecionada), pares já testados com ≥ 4,5:1 em `src/app/globals.test.ts`. O contorno de hoje (`--v2-accent`) e o anel de hoje selecionado (`--v2-on-accent` sobre `--v2-accent`) ficam ≥ 3:1, também já testados. | manual — leitura do diff, conferindo cada classe de cor contra a lista; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA14 | O que já funciona continua: os e2e atuais da Agenda (`e2e/agenda.spec.ts`), do carrossel, do shell e do Hoje passam. Só mudam linhas que citam classes do Cabine atual ou as letras dos dias da semana. Os unitários de `src/lib/agenda/` passam sem mudança, além dos casos novos. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes, conferir que só essas linhas mudaram |
| CA15 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Agenda", sem reformatar o resto. Ela traz a composição por orientação (e por que a barra do mês fica na coluna do dia em paisagem), as células de 44 px, os estados do dia (selecionado, hoje, hoje e selecionado, com evento), o destaque editorial, a tabela de expressão por identidade, os estados, a ausência de movimento e o contraste. A "Shell do carrossel" passa a citar a Agenda entre os painéis migrados, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR, item a item |
| CA16 | O usuário aprova a estética da Agenda nas três identidades e nos dois temas, pelas capturas `agenda` (inclusive `paisagem*`, `seis-semanas`, `maximo` e os estados de falha). | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o painel só lê pela sessão, e `/api/agenda` não recebe ID de recurso (testes da SPEC-14); duplo envio — a Agenda não grava nada, e "Tentar de novo" só relê a fonte.

## Fora de escopo
- O interior dos outros painéis (#66, #67, #68, #70, #71), o Login e o modo noturno (#72). O `GHOST_LINK_CLASS` e as classes do Cabine atual continuam para eles.
- Marcador por tipo de compromisso: o kairo não manda tipo, categoria nem cor (`src/lib/kairo/types.ts`). Volta a ser avaliado se o kairo passar a mandar esse dado.
- Descrição e local do evento na lista, contagem de compromissos e dias dos meses vizinhos na grade, mesmo que os mockups mostrem.
- Micro-timeline do dia (M9).
- Mudanças no shell, nos indicadores, no fundo atmosférico ou nas fontes display (#64, #65).
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/agenda/agenda-panel.tsx`: nova composição (coluna do calendário e coluna do dia), barra do mês, destaque editorial com o número decorativo, estados da célula, lista em linha, linha de estado, classes v2 com as variantes de identidade, `V2_GHOST_LINK_CLASS` em "Entrar" e "Tentar de novo" e `SourceStatus palette="v2"`. A lógica de estado (`view`, `goToMonth`, `goToToday`) e o `describeAgendaFailure` não mudam.
- `src/lib/agenda/calendar.ts`: `formatWeekdayLong(date)` (nova, pura, em `America/Sao_Paulo` pela data `AAAA-MM-DD`) e as constantes dos dias da semana em três letras e por extenso. As demais funções não mudam.
- `src/lib/cabine-v2/classes.ts`: as classes v2 da Agenda que se repetem (controle de 44 px da barra do mês e da paginação, coluna do calendário por identidade, item da lista por identidade), ao lado das do Hoje. O `V2_GHOST_LINK_CLASS` e as classes do Hoje não mudam.
- `src/app/globals.css`: nada novo esperado (as variantes já existem). Se a célula de hoje e selecionado precisar de um utilitário, ele entra aqui, sem mudar tokens.
- Testes: `e2e/agenda-cabine-v2.spec.ts` (novo); `e2e/telas/agenda.spec.ts` (novos estados e `setPreferences` com `identity`/`theme`, rotação da viewport como em `e2e/telas/painel-hoje.spec.ts`); `src/components/agenda/agenda-panel.test.tsx` (novo); `src/lib/agenda/calendar.test.ts` (casos de 4, 5 e 6 semanas e `formatWeekdayLong`); `src/app/globals.test.ts` (`V2_ALLOWED` e a varredura do CA11); `e2e/agenda.spec.ts` só onde citar classes v1 ou as letras dos dias da semana.
- `docs/design.md`: a subseção do CA15.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `formatWeekdayLong(date: string): string` — "Domingo" a "Sábado"; data inválida devolve `""`.
- `AgendaPanel`: as mesmas props de hoje (nenhuma).
- `describeAgendaFailure` e as demais funções de `src/lib/agenda/calendar.ts`: sem mudança de assinatura.

**Decisões:**
- Em paisagem, a barra do mês (título, "‹", "Hoje", "›") fica no topo da coluna do dia, e a coluna do calendário leva só os dias da semana e a grade. Com células de 44 px, seis semanas e a linha dos dias da semana ocupam cerca de 280 px dos 323 px do painel em 667 × 375, e uma barra de 44 px acima da grade passaria da altura. Como o dia selecionado está sempre no mês exibido, o título do mês fica junto do destaque da data. Alternativa descartada: barra acima da grade com células menores que 44 px, o que fere o PRD ("inclusive … células de calendário").
- O destaque editorial é do dia selecionado, não só de hoje, com "Hoje" no rótulo quando for o caso, porque é a data à qual a lista se refere. O número fica `aria-hidden`, e a data acessível continua sendo o rótulo de `formatDayHeader`, o que mantém os e2e atuais. Alternativa descartada: destaque fixo em hoje, que ficaria em conflito com a lista de outro dia.
- Selecionado = preenchido em `--v2-accent`; hoje = contorno de 2 px; hoje e selecionado = preenchido com anel interno. A diferença vem da forma, não só da cor, como pede o F3 ("dia selecionado inequívoco"). Alternativa descartada: só trocar a cor do número, como no Cabine atual.
- Dias da semana em três letras ("DOM" … "SÁB"), com o nome inteiro no `aria-label`. As letras atuais repetem "Q" e "S". Alternativa descartada: manter "D S T Q Q S S".
- Sem marcador por tipo, sem dias dos meses vizinhos, sem descrição e sem contagem de compromissos: o kairo não manda tipo, a SPEC-14 deixa as células de fora vazias e o F3 não pede os outros. Alternativa descartada: copiar os mockups, que inventariam dados.
- Paginação de 4 por página mantida (SPEC-14), com os controles ao lado do destaque, e a linha de estado no pé da coluna do dia. Alternativa descartada: rolagem interna da lista, vedada no `docs/design.md`.
- A expressão por identidade vem só de tokens `--v2-*` e das variantes de `data-identity` da #65, sobre o mesmo componente, e as classes repetidas ficam em `src/lib/cabine-v2/classes.ts`, como no Hoje. Alternativa descartada: um componente por identidade.
- O `docs/design.md` ganha a subseção "Painel Agenda" no formato da "Painel Hoje". Alternativa descartada: descrever a Agenda só na spec.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-n1n1d9` para commits e push, em vez de `feat/69-painel-agenda-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Tailwind CSS 4 (variantes por atributo, `outline`/`ring` interno): já usados no `src/app/globals.css` e nos componentes do Hoje; o implementar confere pelo Context7 se precisar de utilitário novo.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`): já usados em `e2e/today-cabine-v2.spec.ts`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `calendar.test.ts`: `monthGrid` para 2026-02 (4 semanas), 2026-11 (5) e 2026-08 (6), com o dia 1 na coluna certa (CA2); `formatWeekdayLong` nos sete dias e em data inválida (CA6);
  - `agenda-panel.test.tsx`: número do destaque com dois dígitos, `aria-hidden` e `font-v2-display`; dias da semana com `aria-label` por extenso; `SourceStatus` com `palette="v2"`;
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 no `agenda-panel.tsx` (CA11).
- **Ponta a ponta (`make e2e`):**
  - `e2e/agenda-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), datas reais (CA2), alvos (CA3), rolagem e colisão no pior caso (CA4), estados da célula (CA5), destaque (CA6), expressão e árvore de acessibilidade (CA7), navegação e foco (CA8), falhas e sessão (CA9), texto malicioso (CA10) e movimento (CA12);
  - os e2e atuais (CA14).
  - Os testes usam o kairo falso (`e2e/kairo.ts`), `setPreferences` com `identity` e `theme` e `page.clock.install` em datas fixas (2026-11-26 e 2026-08-15, America/Sao_Paulo).
- **Capturas (`make screenshots`):** `e2e/telas/agenda.spec.ts`, com os estados da tela `agenda`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375 na coluna do dia:** barra do mês (44 px), destaque (cerca de 44 px), 4 itens de uma linha (cerca de 32 px cada) e a linha de estado com ação (44 px, mais uma linha de mensagem) somam cerca de 300 dos 323 px. Se não couber no pior caso (CA4), cede primeiro o número do destaque (até 40 px) e depois o espaço interno dos itens; a paginação de 4 por página não muda.
- **Células maiores no `ambient`:** o módulo translúcido de raio 24 px pede espaço interno. Em 667 × 375 ele pode ficar só com 8 px em cima e embaixo para caber a grade de seis semanas.
- **Portão estético:** é obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
