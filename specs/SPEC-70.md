# SPEC-70: Painel Tarefas sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): contagem de pendências, filtros claros, lista com prazo e urgência legíveis, estado vazio estruturado, conclusão segura em dois toques e link para o kairo

**Issue:** #70 · **PRD:** F4, F17 (item 35 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 o shell, a #65 (PR #76) o painel Hoje, com as variantes `precision:`, `ambient:` e `cockpit:` do Tailwind e a prop `palette` do `SourceStatus`, e a #69 (PR #77) a Agenda, com os controles de 44 px e os módulos por identidade de `src/lib/cabine-v2/classes.ts`. O painel Tarefas (SPEC-15 e SPEC-16) continua no Cabine atual por dentro: cores v1, `GHOST_LINK_CLASS`, filtros como abas soltas, a urgência ("Atrasada", "Hoje") só como palavra em negrito no detalhe e o vazio como uma frase solta. A descrição do F4 em M6 pede contagem de pendências, filtros claros, lista com prazo e urgência legíveis, estado vazio estruturado e conclusão segura em dois toques, sem quadro, metas, categorias ou criação local não aprovados.

## Objetivo
O painel Tarefas passa a ser desenhado só com os tokens do Cabine v2, nas três identidades e nos dois temas, com um resumo das pendências em destaque, filtros de 44 px com estado inequívoco, prazo e urgência legíveis em cada tarefa, um estado vazio estruturado e a conclusão em dois toques com o estado armado visível, mantendo os mesmos dados, regras e ações de hoje.

## Comportamento esperado

### O que não muda
- **Dados e regras:** a busca `GET /api/tasks` pela fonte `tasksSource` (cache e `refreshPolicies`), os grupos e a ordem de `groupTasks` (próximas por prazo, sem data por criação, concluídas da mais recente para a mais antiga), o texto do detalhe de `taskDetailParts` ("Atrasada", "Hoje", `DD/MM`, `DD/MM/AAAA`, hora, lista, "Concluída DD/MM"), a paginação de 4 por página (`paginate`, `PAGE_SIZE`), o filtro inicial "Próximas", a volta à página 1 ao trocar de filtro e o ajuste para a última página que existe quando a lista encolhe.
- **Conclusão (SPEC-16):** o botão só nas tarefas abertas e reais (`isCompletable`); "Concluir" → "Confirmar" no primeiro toque, sem chamar o kairo; volta a "Concluir" em 4 000 ms sem segundo toque (`CONFIRM_WINDOW_MS`); "Concluindo…" desabilitado durante a chamada, com uma única chamada por confirmação; as mensagens de `completionErrorMessage` com `role="alert"` na própria tarefa, que somem no próximo toque em "Concluir"; a lista atualizada depois do `200` e do `404`. A Server Action `completeTaskAction` não muda.
- **Criar tarefa:** "Nova tarefa no kairo" abre `<KAIRO_API_URL>/tarefas` numa aba nova (`target="_blank"`, `rel="noopener noreferrer"`) e não aparece sem endereço válido. O token nunca vai ao navegador.
- **Textos e nomes acessíveis:** "Tarefas" (`h2` oculto), o grupo "Filtros de tarefas" com "Próximas", "Sem data" e "Concluídas" seguidos da contagem ("Concluídas 50+" quando `completedTruncated`), `aria-pressed` no filtro ativo, "Página anterior", "Próxima página", "N de M", "Nenhuma tarefa próxima.", "Nenhuma tarefa sem data.", "Nenhuma tarefa concluída.", o `title` com o título inteiro e as falhas de `describeTasksFailure` (SPEC-15): "Sessão encerrada." com "Entrar" (`/login`); "Token do kairo recusado.", "Kairo não configurado.", "O kairo não respondeu." e "Resposta inesperada do kairo." com "Tentar de novo"; "Limite do kairo atingido." sem ação. O "Atualizado há…" e os demais estados do `SourceStatus` ficam iguais.
- **Estrutura usada pelos testes atuais:** a lista de tarefas é a única lista (`listitem`) do painel; cada item tem o título e o detalhe em `p`; a paginação fica na barra de baixo (`data-testid="tasks-footer"`); itens com no mínimo 48 px de altura.
- **Sem acréscimos:** sem quadro, metas, anel de progresso, gráfico da semana, contextos ou categorias, busca, estrela, criação ou edição local de tarefa e sem marcar "Atrasada" com dias ("há 2 dias"), mesmo que os mockups mostrem.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`: 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **coluna lateral**, à esquerda, de cima para baixo: o **resumo das pendências**, os **filtros** (um abaixo do outro) e o link **"Nova tarefa no kairo"**. Largura de 15 rem (240 px) a 17 rem (272 px), conforme o contêiner;
  - **coluna da lista**, à direita: a **lista** da página atual e, no pé, a **barra de baixo** (`tasks-footer`), com a paginação à esquerda e a linha de estado (`SourceStatus`, mensagem de falha e ação) à direita, quebrando para uma segunda linha quando falta largura.

  O espaço entre as colunas é de 16 px (24 px no `ambient`). O conjunto fica centrado, com no máximo 1152 × 416 px.
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): o resumo, os três filtros lado a lado (um terço da largura cada), o link para o kairo, a lista e a barra de baixo, até 640 px de altura.
- **Resumo das pendências** (`role="group"` com o nome "Resumo das tarefas", sem lista nem `role="status"`):
  - **total:** o número de tarefas abertas (Próximas + Sem data) na fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), `tabular-nums`, altura de linha 1, entre 40 px e 80 px de `font-size` conforme o contêiner, seguido, na mesma linha de base, de "pendente" ou "pendentes" (Atkinson 600, 12 px, `--v2-muted`). Os dois ficam num só `p` ("15 pendentes"), lido inteiro pelo leitor de tela;
  - **por prazo:** abaixo, uma grade de 2 × 2 com "N atrasada(s)", "N hoje", "N futura(s)" e "N sem data", cada um num `p`: o número em Atkinson Mono 600, 14 px, `tabular-nums`, e a palavra em Atkinson 400, 12 px, `--v2-muted`. O número das atrasadas fica em `--v2-danger` e o de hoje em `--v2-accent` quando são maiores que zero; os outros em `--v2-foreground`. Cada um tem à esquerda um traço decorativo de 3 × 12 px (`aria-hidden`) na mesma cor (`--v2-border` nos zeros e nos outros dois). A urgência vem da palavra e da posição, nunca só da cor;
  - antes da primeira resposta da fonte, o resumo não mostra números e mantém a altura (sem salto);
  - atrasadas + hoje + futuras = contagem de "Próximas"; pendentes = "Próximas" + "Sem data".
- **Filtros** (o mesmo grupo "Filtros de tarefas"): cada um é um botão de no mínimo 44 px de altura, com o rótulo à esquerda (Atkinson 400, 14 px) e a contagem à direita (Atkinson Mono 400, 14 px, `tabular-nums`), ocupando a largura da coluna em paisagem e um terço dela em retrato (rótulo e contagem centrados, com 6 px entre eles).
  - **ativo** (`aria-pressed="true"`): fundo preenchido em `--v2-accent`, rótulo e contagem em `--v2-on-accent`, peso 600;
  - **inativo:** sem fundo, rótulo em `--v2-foreground`, contagem em `--v2-muted`, `hover` (só com mouse) em `--v2-surface-raised`;
  - foco no `V2_FOCUS_CLASS`. O estado vem do preenchimento (forma), não só da cor do texto.
- **"Nova tarefa no kairo":** link com o desenho dos controles da Agenda (alvo de 44 px de altura, fundo `--v2-control`, texto em `--v2-foreground` 14 px e ícone "+" de 20 px decorativo em `--v2-muted`, raio `--v2-radius-control`, foco no `V2_FOCUS_CLASS`). O nome acessível continua "Nova tarefa no kairo". Sem endereço válido, a coluna lateral fica só com o resumo e os filtros.
- **Item da lista** (até 4): o título (Atkinson 400, 14 px, `--v2-foreground`, uma linha, truncado com reticências, texto inteiro no `title`) e, abaixo, o detalhe (12 px, `--v2-muted`, uma linha, truncado), com o botão "Concluir" à direita, centrado na altura. Mínimo de 48 px de altura.
  - **Urgência legível:** "Atrasada" e "Hoje", quando houver, viram uma etiqueta no começo do detalhe, com o texto em Atkinson 600, 12 px, um contorno interno de 1 px na mesma cor e 6 px de espaço lateral: `--v2-danger` para "Atrasada" e `--v2-accent` para "Hoje". O resto do detalhe ("09:00 · Casa", "20/11 09:00 · Casa") continua em `--v2-muted`, com a data e a hora em Atkinson Mono. A etiqueta não muda a altura da linha;
  - **concluída** (filtro "Concluídas"): o título em `--v2-muted` riscado (`line-through`) e o detalhe "Concluída DD/MM", sem botão.
- **Botão de concluir** (alvo de no mínimo 44 × 44 px, Atkinson 14 px, sem quebra de linha, raio `--v2-radius-control`, foco no `V2_FOCUS_CLASS`):
  - **"Concluir":** fundo `--v2-control`, texto em `--v2-foreground`, com um círculo decorativo de 16 px (`aria-hidden`) à esquerda do texto;
  - **"Confirmar"** (armado, primeiro toque): fundo preenchido em `--v2-accent`, texto em `--v2-on-accent` e peso 600, com uma marca de verificação decorativa de 16 px no lugar do círculo. O estado armado muda forma e cor e não pode passar despercebido;
  - **"Concluindo…":** fundo `--v2-control`, texto em `--v2-muted`, 60% de opacidade, desabilitado.
  - A mensagem de falha da conclusão (`role="alert"`, 12 px, `--v2-danger`) aparece numa linha própria, abaixo do título e do detalhe, em toda a largura do item, e pode quebrar em duas linhas. O item cresce para caber, e nada é cortado.
- **Estado vazio estruturado:** quando o filtro ativo não tem tarefas, a área da lista mostra um bloco centrado nela, com um ícone decorativo de 32 px em `--v2-muted` (`aria-hidden`: marca de verificação em "Próximas" e "Concluídas", calendário riscado em "Sem data"), a frase atual ("Nenhuma tarefa próxima.", "Nenhuma tarefa sem data.", "Nenhuma tarefa concluída.") em 14 px, `--v2-foreground`, e uma linha de apoio em 12 px, `--v2-muted`: "As tarefas com prazo aparecem aqui.", "As tarefas sem prazo aparecem aqui." e "As tarefas concluídas aparecem aqui.". O bloco tem o desenho do vazio da identidade (tabela abaixo). Sem dados ainda (primeira busca ou falha sem cache), a área fica vazia, como hoje.
- **Barra de baixo:** a paginação ("‹" e "›" com o `AGENDA_CONTROL_CLASS` e ícone de 20 px, "N de M" em Atkinson Mono 400, 12 px, `--v2-muted`, `tabular-nums`), só com mais de 4 tarefas no filtro; a linha de estado com `SourceStatus palette="v2"`, a mensagem de falha em `--v2-danger` (`role="alert"`, 12 px) e "Entrar" ou "Tentar de novo" com o `V2_GHOST_LINK_CLASS` (alvo de 44 × 44 px). A mensagem pode quebrar; a ação nunca é cortada.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, em dois piores casos: (a) 9 tarefas abertas com título de 200 caracteres, com paginação, e falha de leitura com cache visível ("Erro ao atualizar" (mais longo que "Desatualizado"), "O kairo não respondeu." e "Tentar de novo"); (b) as mesmas 9 tarefas com a mensagem de falha de conclusão mais longa ("O token do kairo não tem a permissão “leitura e conclusão”.") num item da página.

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e separadores) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Coluna lateral | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`; fio de 1 px entre o resumo e os filtros | módulo em `--v2-surface` translúcida, raio de 24 px, sem fio | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |
| Número de pendentes | em `--v2-accent`, com uma barra vertical decorativa de 3 px em `--v2-accent` à esquerda | em `--v2-foreground`, solto | em `--v2-foreground`, com um fio decorativo de 32 × 2 px em `--v2-accent` acima |
| "pendentes" e palavras do resumo | caixa alta, Atkinson Mono, espaçamento de 0,12em | caixa normal | caixa normal |
| Filtro ativo e botão de concluir | raio `--v2-radius-control` (4 px) | pílula (raio total) | raio `--v2-radius-control` (12 px) |
| Itens da lista | fio de 1 px em `--v2-border`, raio `--v2-radius-control`, com um traço vertical decorativo de 3 px à esquerda do título: `--v2-danger` na atrasada, `--v2-accent` na de hoje e `--v2-border` nas outras | `--v2-surface` translúcida, raio `--v2-radius-control` (16 px), sem fio | `--v2-surface` com fio `--v2-border` e raio `--v2-radius-control` (12 px) |
| Etiqueta de urgência | caixa alta, Atkinson Mono, espaçamento de 0,08em, raio de 2 px | caixa normal, pílula | caixa normal, raio de 6 px |
| Estado vazio | contorno tracejado de 1 px em `--v2-border`, raio `--v2-radius-card` | `--v2-surface` translúcida, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |

Os mockups `docs/referencias/cabine-v2/mockups/<identidade>/tarefas.png` são inspiração, não contrato literal. Contextos, anel de progresso, gráfico da semana, "Quadro", busca, estrela, botão "Nova" que cria no skopia e "há N dias" ficam fora.

### Movimento
- Nada se move no painel: sem `animation` nem `transition` nos elementos do painel Tarefas. Trocar de filtro, de página, armar ou desarmar a conclusão só troca o conteúdo e o estilo.
- Trocar de filtro mantém o foco no filtro tocado; trocar de página mantém o foco no controle de página tocado (enquanto ele estiver habilitado).

## Telas

### tarefas
**Rota:** / (painel Tarefas, 3º do carrossel)

**O que aparece:**
- Em paisagem, a coluna lateral (resumo, filtros e link para o kairo) à esquerda e a lista com a barra de baixo à direita.
- Em retrato, o resumo, os filtros lado a lado, o link, a lista e a barra de baixo, empilhados.
- O shell da #64 em volta (barra, indicadores e fundo atmosférico), sem mudança.
- A expressão da identidade ativa: módulo-instrumento, acento laranja funcional e traço de urgência no `precision`, módulos translúcidos e pílulas no `ambient`, cartões editoriais no `cockpit`.

**Ações:**
- Tocar num filtro → mostra as tarefas dele (página 1).
- "Concluir" → vira "Confirmar" (armado) por até 4 s; "Confirmar" → "Concluindo…" e conclusão no kairo.
- "‹" / "›" da paginação → página anterior / próxima.
- "Nova tarefa no kairo" → abre `<KAIRO_API_URL>/tarefas` numa aba nova.
- "Tentar de novo" → refaz a busca das tarefas.
- "Entrar" (sessão do skopia encerrada) → `/login`.
- Navegação do carrossel, como na #64.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | tarefas típicas (2 atrasadas, 2 de hoje, 3 futuras, 2 sem data e 5 concluídas, em duas listas), relógio fixo em 2026-11-26 12:00 (America/Sao_Paulo), `KAIRO_API_URL` válida e o usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador`, como na SPEC-69 | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| confirmando | como `paisagem`, depois do primeiro toque em "Concluir" da primeira tarefa ("Confirmar" armado) | sim |
| concluidas | como `paisagem`, com o filtro "Concluídas" ativo | sim |
| maximo | como `paisagem`, com 9 tarefas abertas de título de 200 caracteres (paginação "1 de 3") e 60 concluídas ("Concluídas 50+") | sim |
| vazio | como `paisagem`, sem tarefas: "0 pendentes" e o estado vazio de "Próximas" | sim |
| erro-conclusao | como `maximo`, com a conclusão respondendo `403`: a mensagem de permissão no item | sim |
| erro | kairo indisponível na primeira busca, sem cache ("O kairo não respondeu." e "Tentar de novo") | sim |
| erro-com-cache | como `maximo`, com o kairo passando a falhar depois da primeira carga: "Erro ao atualizar" (mais longo que "Desatualizado"), "O kairo não respondeu." e "Tentar de novo", com a lista visível | sim |
| sessao-expirada | como `padrao`, com os cookies limpos com o painel aberto: a busca seguinte mostra "Sessão encerrada." e "Entrar" | sim |
| carregando | a primeira busca ainda sem resposta | não — dura menos que a captura |

As capturas `tarefas` passam a ser geradas com os estados acima pelo `make screenshots` (`e2e/telas/tarefas.spec.ts`, novo).

**Referência:** `docs/referencias/cabine-v2/mockups/precision/tarefas.png`, `docs/referencias/cabine-v2/mockups/ambient/tarefas.png` e `docs/referencias/cabine-v2/mockups/cockpit/tarefas.png`, como inspiração, e a DESIGN-SKOPIA-002 (linha "Tarefas").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), a coluna lateral fica à esquerda da coluna da lista, sem interseção: a borda direita do resumo, dos filtros e do link fica à esquerda da borda esquerda da lista e da barra de baixo. Na lateral, o resumo fica acima dos filtros, que ficam acima do link; à direita, a lista fica acima da barra de baixo. Em retrato (390 × 844), resumo, filtros, link, lista e barra de baixo ficam nessa ordem de cima para baixo, sem interseção, com os três filtros na mesma linha. Vale nas três identidades. | e2e — `e2e/tasks-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Contagem de pendências: com 2 atrasadas, 2 de hoje, 3 futuras, 2 sem data e 5 concluídas, o resumo diz "9 pendentes", "2 atrasadas", "2 hoje", "3 futuras" e "2 sem data", e os filtros "Próximas 7", "Sem data 2" e "Concluídas 5". Com uma tarefa de cada, o singular: "1 pendente", "1 atrasada", "1 futura". Sem tarefas, "0 pendentes". Concluir uma tarefa atualiza os números quando a lista nova chega. Antes da primeira resposta, o resumo não mostra números. O número de pendentes tem `font-family` da fonte display da identidade (JetBrains Mono, Geist ou Newsreader), `tabular-nums` e `font-size` entre 40 px e 80 px. | unitário — `src/lib/tasks/group.test.ts` (nova função pura `summarizeTasks`) e `src/components/tasks/tasks-panel.test.tsx`; e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA3 | Alvos de 44 px: nas 4 viewports e nas 3 identidades, os três filtros, "Nova tarefa no kairo", todo "Concluir"/"Confirmar", "Página anterior", "Próxima página", "Tentar de novo" e "Entrar" têm caixa de no mínimo 44 px de altura e 44 px de largura, e nenhum par se sobrepõe. Os itens têm no mínimo 48 px de altura. | e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA4 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e nos dois piores casos da composição, o painel tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, todos os controles do CA3 ficam inteiros dentro do painel e fora dos controles do shell, e a mensagem de falha (de leitura ou de conclusão) não se sobrepõe a nenhum controle nem vaza da própria caixa. Os títulos longos terminam em reticências, com o texto inteiro no `title`. | e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA5 | Filtro ativo inequívoco, pelo estilo computado, nas 3 identidades: o ativo tem `background-color` igual ao `--v2-accent` e cor do texto igual ao `--v2-on-accent`; os inativos têm fundo transparente. `aria-pressed="true"` só no ativo. Tocar num filtro troca a lista, volta à página 1 e deixa o foco no filtro tocado. | e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA6 | Urgência legível: numa tarefa atrasada, o detalhe começa com a etiqueta "Atrasada" com cor do texto igual ao `--v2-danger` e contorno de 1 px na mesma cor; numa de hoje, "Hoje" em `--v2-accent` com contorno de 1 px; nas futuras e sem data, sem etiqueta. O texto do detalhe continua o de `taskDetail` ("Atrasada · 20/11 09:00 · Casa", "Hoje · 14:00 · Trabalho", "05/12 · Casa"). Uma concluída tem o título com `text-decoration-line: line-through` e sem botão. | unitário — `src/components/tasks/tasks-panel.test.tsx`; e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA7 | Conclusão segura e visível: "Concluir" tem fundo igual ao `--v2-control`; depois do primeiro toque, o mesmo botão diz "Confirmar", tem fundo igual ao `--v2-accent` e texto em `--v2-on-accent`, e nada é enviado ao kairo; sem segundo toque, volta a "Concluir" com fundo `--v2-control` em 4 000 ms; o segundo toque mostra "Concluindo…" desabilitado e faz um único `POST` de conclusão. Com `403`, a mensagem de permissão aparece no item, abaixo do título e do detalhe, sem sobrepor o botão nem sair do item. Vale nas 3 identidades. | e2e — `e2e/tasks-cabine-v2.spec.ts` (com `page.clock`); unitário — `src/components/tasks/complete-task-button.test.tsx` (sem mudar as expectativas atuais) |
| CA8 | Estado vazio estruturado: em cada filtro sem tarefas aparece a frase atual, a linha de apoio do filtro e um ícone decorativo (`aria-hidden`), centrados na área da lista. Sem dados (falha sem cache), nenhuma das frases aparece. | unitário — `src/components/tasks/tasks-panel.test.tsx`; e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA9 | Expressão por identidade, pelo estilo computado: no `precision`, a coluna lateral tem `border-width` de 1 px e `background-color` igual ao `--v2-surface`, o número de pendentes tem a cor do `--v2-accent` e o filtro ativo tem `border-radius` de 4 px. No `ambient`, a coluna lateral tem `border-radius` de 24 px e o filtro ativo é uma pílula (`border-radius` ≥ metade da altura). No `cockpit`, a coluna lateral tem `border-radius` de 18 px e o filtro ativo, 12 px. A árvore de acessibilidade do painel (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA10 | Falhas e sessão preservadas, nas 3 identidades: com os cookies limpos com o painel aberto, a busca seguinte mostra "Sessão encerrada." e "Entrar" para `/login`, mantendo a lista; com o kairo em 503, "O kairo não respondeu." e "Tentar de novo", que faz uma requisição nova a `/api/tasks`; com o kairo em 429, "Limite do kairo atingido." sem ação. "Entrar", "Tentar de novo", os filtros, "Concluir" e "Nova tarefa no kairo" têm anel de foco de 3 px no `--v2-focus` pelo teclado. | e2e — `e2e/tasks-cabine-v2.spec.ts` e `e2e/tasks.spec.ts` (CA19, CA20b e CA22a atuais, sem mudar a expectativa) |
| CA11 | "Nova tarefa no kairo" continua com `href` `<KAIRO_API_URL>/tarefas`, `target="_blank"` e `rel="noopener noreferrer"`, com o desenho de controle v2 (fundo `--v2-control`), e não aparece sem endereço válido. | unitário — `src/components/tasks/create-task-link.test.tsx`; e2e — `e2e/tasks-complete.spec.ts` (CA14 atual) |
| CA12 | Texto malicioso é exibido como texto: tarefas com título e nome de lista `<img src=x onerror=alert(1)>` e `<script>alert(1)</script>` aparecem literais, nas três identidades, e nenhum `img` ou `script` é criado dentro do painel, nem um `dialog` é disparado. | e2e — `e2e/tasks-cabine-v2.spec.ts` |
| CA13 | Só tokens v2 no painel: `tasks-panel.tsx`, `task-list.tsx`, `complete-task-button.tsx` e `create-task-link.tsx` não usam mais utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `text-accent`, `bg-accent`, `bg-muted`, `bg-card`, `border-border`, `divide-border`, `border-accent`, `rounded-base`, `rounded-card`, `outline-ring`) nem o `GHOST_LINK_CLASS`, e passam `palette="v2"` ao `SourceStatus`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir `src/components/tasks/`. Os outros painéis ainda no Cabine atual e `src/app/ghost-link.ts` não mudam. | unitário — `src/app/globals.test.ts` (lista atualizada e a varredura dos utilitários v1 estendida a `src/components/tasks/`); manual — no diff, conferir que `ghost-link.ts` e os outros painéis não mudaram |
| CA14 | Sem movimento: nenhum elemento dentro do painel tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`, inclusive com o botão armado. | e2e — `e2e/tasks-cabine-v2.spec.ts` (estilo computado) |
| CA15 | Contraste: todo texto do painel usa `--v2-foreground`, `--v2-muted`, `--v2-accent` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface` ou `--v2-surface-raised`; só `--v2-foreground` e `--v2-muted` sobre `--v2-control`; e `--v2-on-accent` sobre `--v2-accent` (filtro ativo e "Confirmar"), pares já testados com ≥ 4,5:1 em `src/app/globals.test.ts`. Os contornos das etiquetas e o traço de urgência ficam ≥ 3:1, também já testados. | manual — leitura do diff, conferindo cada classe de cor contra a lista; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA16 | O que já funciona continua: os e2e atuais de Tarefas (`e2e/tasks.spec.ts`, `e2e/tasks-complete.spec.ts`), do carrossel, do shell, do Hoje e da Agenda passam. Nos testes atuais, só mudam linhas que citam classes do Cabine atual. Os unitários de `src/lib/tasks/` e de `complete-task-button.test.tsx` passam sem mudança, além dos casos novos. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes, conferir que só essas linhas mudaram |
| CA17 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Tarefas", sem reformatar o resto. Ela traz a composição por orientação, o resumo das pendências, os filtros, a urgência, o botão de concluir nos três estados, o estado vazio, a tabela de expressão por identidade, os estados, a ausência de movimento e o contraste. A "Shell do carrossel" passa a citar Tarefas entre os painéis migrados, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR, item a item |
| CA18 | O usuário aprova a estética do painel Tarefas nas três identidades e nos dois temas, pelas capturas `tarefas` (inclusive `paisagem*`, `confirmando`, `maximo`, `vazio` e os estados de falha). | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais:** duplo envio — coberto pela SPEC-16 (uma chamada por confirmação) e repetido no CA7 sob o v2; ID de outro usuário — o painel só lê pela sessão e a conclusão passa por `requireSession()` e pelo token do próprio usuário no kairo (testes da SPEC-16), sem mudança aqui.

## Fora de escopo
- O interior dos outros painéis (#66, #67, #68, #71), o Login e o modo noturno (#72). O `GHOST_LINK_CLASS` e as classes do Cabine atual continuam para eles.
- Quadro, metas, anel de progresso, gráfico da semana, contextos ou categorias, busca, prioridade ou estrela, criar ou editar tarefa no skopia e "há N dias" na atrasada, mesmo que os mockups mostrem. O F4 em M6 veda os não aprovados.
- Agrupar a lista por seção ("Atrasadas", "Hoje", "Próximas") dentro do filtro: com 4 tarefas por página e sem rolagem, os títulos de seção tirariam espaço das tarefas; a urgência fica na etiqueta.
- Tarefa em Foco e micro-timeline (M9).
- Mudanças no shell, nos indicadores, no fundo atmosférico ou nas fontes display (#64, #65).
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/tasks/tasks-panel.tsx`: nova composição (coluna lateral e coluna da lista, numa grade com áreas nomeadas e `container-type: size`, como a Agenda), resumo das pendências, filtros v2, estado vazio estruturado, barra de baixo com os controles da Agenda e `SourceStatus palette="v2"`, `V2_GHOST_LINK_CLASS` em "Entrar" e "Tentar de novo". A lógica de estado (`view`, `paginate`, ajuste de página) e `describeTasksFailure` não mudam.
- `src/components/tasks/task-list.tsx`: item v2 com a etiqueta de urgência, o traço decorativo do `precision`, o título riscado da concluída e a linha da mensagem de conclusão em toda a largura (o contêiner do botão vira `display: contents` dentro do item, que quebra linha; a mensagem vai para a última linha).
- `src/components/tasks/complete-task-button.tsx`: classes v2 dos três estados, ícones decorativos e a mensagem em `--v2-danger`. A máquina de estados, os textos e as props não mudam.
- `src/components/tasks/create-task-link.tsx`: desenho de controle v2 com o ícone "+". Mesmas props e atributos.
- `src/lib/tasks/group.ts`: `summarizeTasks(groups)` (nova, pura), que devolve `{ pending, overdue, today, future, undated }` a partir do resultado de `groupTasks`. As demais funções não mudam.
- `src/lib/cabine-v2/classes.ts`: as classes v2 de Tarefas que se repetem (coluna lateral, filtro, item, etiqueta de urgência e botão de concluir por identidade), ao lado das do Hoje e da Agenda, reaproveitando o `AGENDA_CONTROL_CLASS` na paginação e no link. As classes existentes não mudam.
- `src/app/globals.css`: nada novo esperado (as variantes já existem).
- Testes: `e2e/tasks-cabine-v2.spec.ts` (novo); `e2e/telas/tarefas.spec.ts` (novo, nos moldes de `e2e/telas/agenda.spec.ts`); `src/components/tasks/tasks-panel.test.tsx` (resumo, etiqueta, vazio, `palette="v2"`; a linha que cita `font-semibold text-foreground` passa a conferir a etiqueta v2); `src/components/tasks/create-task-link.test.tsx` (classe v2); `src/lib/tasks/group.test.ts` (`summarizeTasks`); `src/app/globals.test.ts` (`V2_ALLOWED` e a varredura do CA13); `e2e/tasks.spec.ts` e `e2e/tasks-complete.spec.ts` só onde citarem classes v1.
- `docs/design.md`: a subseção do CA17.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `summarizeTasks(groups: ReturnType<typeof groupTasks>): { pending: number; overdue: number; today: number; future: number; undated: number }`.
- `TasksPanel`, `TaskList`, `CompleteTaskButton` e `CreateTaskLink`: as mesmas props de hoje.
- `describeTasksFailure`, `isCompletable`, `completionErrorMessage` e as funções de `src/lib/tasks/group.ts`: sem mudança de assinatura.

**Decisões:**
- O resumo das pendências é o destaque editorial do painel: o total de abertas na fonte display e a divisão por prazo (atrasadas, hoje, futuras, sem data), que soma exatamente os filtros. É a "contagem de pendências" do F4 sem inventar dado: tudo vem de `groupTasks`. Alternativa descartada: anel de progresso "concluídas hoje / total", que é meta (vedada no F4) e dependeria das concluídas truncadas em 50.
- Filtros na coluna lateral em paisagem, um abaixo do outro, com o ativo preenchido em `--v2-accent`: ficam claros (forma, não só cor) e liberam a largura da lista. Em retrato, lado a lado. Alternativa descartada: abas no topo da lista, que em 667 × 375 tiram 44 px de altura da lista.
- A urgência vira etiqueta com contorno ("Atrasada" em `--v2-danger`, "Hoje" em `--v2-accent`), mantendo o texto do detalhe; o traço colorido do `precision` é só reforço decorativo. Alternativa descartada: só a cor do título, que falha sem cor e muda os textos que os testes leem.
- "Confirmar" preenchido em `--v2-accent`, com ícone trocado: a conclusão continua em dois toques (SPEC-16), e o estado armado fica impossível de confundir com o normal. O botão fica à direita, como hoje, porque o texto ("Concluir", "Confirmar") é o que torna a ação segura. Alternativa descartada: caixa de seleção à esquerda, como nos mockups, que sugere um toque só e perderia o texto visível.
- A mensagem de falha da conclusão desce para uma linha própria em toda a largura do item, em vez de ficar espremida abaixo do botão: com a coluna da lista mais estreita, a mensagem de 60 caracteres embaixo do botão roubaria o título.
- A paginação e a linha de estado ficam na barra de baixo (`tasks-footer`), como hoje, o que mantém os e2e atuais. Alternativa descartada: paginação num cabeçalho da lista, que custaria 44 px de altura em paisagem.
- Estado vazio estruturado com ícone, a frase atual e uma linha de apoio, no desenho de vazio da identidade. Alternativa descartada: chamar para criar tarefa no próprio vazio, que duplicaria o link do kairo.
- Sem agrupar a lista por seções: 4 tarefas por página não comportam títulos de seção sem rolagem.
- A expressão por identidade vem só de tokens `--v2-*` e das variantes de `data-identity`, sobre o mesmo componente, e as classes repetidas ficam em `src/lib/cabine-v2/classes.ts`, como no Hoje e na Agenda. Alternativa descartada: um componente por identidade.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-t9yw6g` para commits e push, em vez de `feat/70-painel-tarefas-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Tailwind CSS 4 (variantes por atributo, `inset-ring`, `display: contents`): já usados no `src/app/globals.css` e nos componentes do Hoje e da Agenda.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`): já usados em `e2e/agenda-cabine-v2.spec.ts`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `group.test.ts`: `summarizeTasks` com tarefas de todos os prazos, sem tarefas e só com concluídas (CA2);
  - `tasks-panel.test.tsx`: resumo com plural e singular, sem números antes dos dados; etiqueta "Atrasada"/"Hoje" com as classes v2; título riscado na concluída; estado vazio com frase, linha de apoio e ícone `aria-hidden`; `SourceStatus` com `palette="v2"` (CA2, CA6, CA8);
  - `create-task-link.test.tsx`: atributos e classe v2 (CA11);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 em `src/components/tasks/` (CA13).
- **Ponta a ponta (`make e2e`):**
  - `e2e/tasks-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), contagem (CA2), alvos (CA3), rolagem e colisão nos piores casos (CA4), filtro ativo (CA5), urgência (CA6), conclusão (CA7), vazio (CA8), expressão e árvore de acessibilidade (CA9), falhas e foco (CA10), texto malicioso (CA12) e movimento (CA14);
  - os e2e atuais (CA16).
  - Os testes usam o kairo falso (`e2e/kairo.ts`), `setPreferences` com `identity` e `theme` e `page.clock.install` em 2026-11-26 12:00 (America/Sao_Paulo).
- **Capturas (`make screenshots`):** `e2e/telas/tarefas.spec.ts`, com os estados da tela `tarefas`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375:** na coluna lateral, o resumo (cerca de 88 px), três filtros de 44 px e o link (44 px) somam cerca de 290 dos 323 px. Se não couber, cede primeiro o número de pendentes (até 40 px) e depois os espaços internos; os alvos de 44 px não mudam. Na coluna da lista, 4 itens de 48 px e a barra de baixo em duas linhas somam cerca de 300 px no pior caso (a).
- **Falha de conclusão e de leitura ao mesmo tempo** com 4 títulos longos: a soma pode passar da altura em 667 × 375. É um caso raro (a mensagem de conclusão some no próximo toque) e fica fora do CA4; se aparecer no teste, a mensagem de conclusão passa a uma linha truncada com o texto inteiro no `title`.
- **Portão estético:** é obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: implementação: a coluna lateral fica com 15 a 17 rem para caber as palavras do resumo em caixa alta no `precision`, e o pior caso da falha com cache mostra "Erro ao atualizar", que é o que o `SourceStatus` exibe logo após a falha.
