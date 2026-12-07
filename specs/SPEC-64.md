# SPEC-64: Shell do carrossel e navegação Cabine v2: header e indicadores táteis ≥44 px sem setas permanentes em touch, alternativa explícita para mouse, responsividade paisagem/retrato/desktop, movimento calmo e seletor de identidades com miniaturas em Configurações

**Issue:** #64 · **PRD:** F17, F2, F12 (item 29 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** rascunho · **Atualizada em:** 2026-12-07

## Contexto
A #63 criou as fundações do Cabine v2: seis paletas OKLCH por `data-identity`, a tipografia display por identidade, a preferência `identity` no servidor e a escolha de acento `identity` (SPEC-63, ADR 0008). Nenhuma tela usa os tokens v2 ainda. Esta é a primeira issue que os leva a uma tela. Ela troca o "chrome" do carrossel (setas laterais fixas, pontos de 10 px e o texto "Configurações", que a RES-SKOPIA-002 aponta como ruído e perda de cerca de 96 px na largura em 667 px) por um shell v2 com header, indicadores táteis e fundo atmosférico por identidade. Ela também põe em `/settings` o seletor das três identidades com miniaturas e a opção "Cor da identidade", que a SPEC-63 deixou para cá (PRD F2 e F12 em M6, DESIGN-SKOPIA-002 §4 e §5). Os painéis continuam no Cabine atual até as #65 a #71.

## Objetivo
O carrossel ganha um shell Cabine v2 sem colisões nas quatro viewports do PRD. O shell tem header, indicadores de 44 px, setas só para mouse, movimento calmo e fundo da identidade. Em `/settings`, já no Cabine v2, o usuário escolhe e salva a identidade e a "Cor da identidade", com miniaturas comparáveis.

## Comportamento esperado

### Shell do carrossel (`/`)
Duas formas de layout, decididas só por CSS, pela largura da viewport:

| Situação | Barra superior (44 px, a partir do topo seguro) | Barra inferior (44 px, acima da base segura) | Área reservada ao painel |
|---|---|---|---|
| Larga: viewport com **600 px ou mais** de largura (inclusive 600) | marca e painel atual à esquerda, navegação ao centro, engrenagem à direita | não existe | topo: área segura + 44 px; base: `max(0,5rem, área segura)`; laterais: `max(1rem, área segura)` |
| Estreita: **até 599 px** de largura | marca e painel atual à esquerda, engrenagem à direita | navegação, centrada | topo: área segura + 44 px; base: área segura + 44 px; laterais: `max(1rem, área segura)` |

- **Marca e painel atual:** o texto "skopia" (Atkinson Hyperlegible Next 600, 14 px, `--v2-foreground`), seguido de " · " e do título do painel atual (400, 14 px, `--v2-muted`). Um título que não cabe é truncado com reticências e nunca invade a navegação. Os dois são texto comum: não são `heading` nem região viva. O título muda quando o painel atual muda.
- **Navegação:** um indicador por painel visível, na ordem do carrossel. Cada indicador é um botão com alvo de 44 × 44 px e o nome "Ir para o painel <título>". O desenho visível tem 6 × 6 px em `--v2-muted`. O indicador do painel atual vira uma pílula de 16 × 6 px em `--v2-accent`, com `aria-current="true"`: o atual se distingue pela forma, não só pela cor.
- **Setas (só mouse):** com `(hover: hover) and (pointer: fine)` **e** viewport larga, a navegação ganha "Painel anterior" à esquerda e "Próximo painel" à direita dos indicadores. Cada seta tem alvo de 44 × 44 px e ícone de 24 px em `--v2-muted` (hover: `--v2-foreground`). A seta fica desabilitada na ponta (opacidade 40%), e o carrossel para nas pontas, como na SPEC-7. As setas aparecem sempre nessas condições, sem depender de hover. Em toque (`pointer: coarse` ou sem hover), ou na viewport estreita, elas não aparecem (`display: none`): ficam fora do Tab e da árvore de acessibilidade. Nesses casos, o mouse navega pelos indicadores e o teclado pelas setas do teclado.
- **Engrenagem:** um link com o nome acessível "Configurações", que leva a `/settings`. Tem ícone de 20 px em `--v2-muted` (hover: `--v2-foreground`) e alvo de 44 × 44 px. Substitui o link de texto atual.
- **Foco:** todo controle do shell mostra o anel de 3 px em `--v2-focus`, afastado 2 px. A ordem do DOM é marca, navegação e engrenagem, e depois o trilho de painéis.
- **Fundo:** a área do carrossel tem o `--v2-canvas` mais o fundo atmosférico estático da identidade (`--v2-backdrop`): textura diagonal discreta no `precision`, horizonte em gradiente no `ambient`, iluminação radial suave no `cockpit` (DESIGN-SKOPIA-002 §3). Não há animação nem imagem: só gradientes CSS. As barras não têm fundo próprio.
- **Painéis:** cada painel continua no Cabine atual por dentro. Só a moldura externa (o padding) passa a vir da área reservada pelo shell. Em 667 × 375, a altura útil continua 323 px, como hoje, e a largura útil ganha 64 px. `ErrorBoundary` por painel, `inert` nos painéis fora da tela, `aria-hidden`/`inert` do carrossel sob o modo noturno, swipe, setas do teclado e a política de montagem do mapa (`PanelScope`) não mudam.
- **Modo noturno ativo:** a camada noturna continua cobrindo tudo, com o próprio link "Configurações". O shell fica inerte sob ela, como o carrossel hoje.
- **Lista vazia de painéis** (só alcançável por dado inválido, porque o formulário exige um visível): barra com marca e engrenagem, sem navegação, e "Nenhum painel para mostrar." centralizado em `--v2-muted`.

### Movimento
- A troca de painel desliza o trilho em **200 ms** (`ease-out`), e a pílula do indicador muda de largura em 200 ms. Nada mais no shell se move.
- Com `prefers-reduced-motion: reduce`, as duas transições valem 0 s: a troca é imediata.
- Nenhuma animação contínua nem decorativa. O polling não muda.

### Avisos globais
- O alerta de preferência inválida e o aviso de conclusão da produtividade ficam logo abaixo da barra superior (área segura + 48 px), centrados, com largura máxima de 100% − 2 rem. Não cobrem nenhum controle do shell nem bloqueiam a navegação. Podem cobrir o topo do painel enquanto estão visíveis, como já acontece hoje.
- O alerta de preferência inválida passa ao Cabine v2. Tem fundo `--v2-canvas` (sólido, porque flutua sobre conteúdo), fio de 1 px em `--v2-border`, raio `--v2-radius-card`, texto em `--v2-danger` e link "Configurações" em `--v2-foreground` sublinhado. Só aparece com sessão, e toda rota com sessão fica em Cabine v2 depois desta issue. O aviso de produtividade só muda de posição; o visual dele é da #68.

### Configurações (`/settings`) no Cabine v2
- A tela mantém a estrutura atual (coluna de no máximo 480 px, "Voltar", título, formulário, Spotify e "Sair") e passa a usar só tokens `--v2-*` sobre `--v2-canvas` sólido, sem fundo atmosférico. Grupos e rótulos em `--v2-muted`; cartões em `--v2-surface` com `--v2-border` e `--v2-radius-card`; campos e opções marcadas em `--v2-control`; "Salvar" em `--v2-accent` com texto `--v2-on-accent`; erro em `--v2-danger`; foco em `--v2-focus`.
- **Identidade visual** (novo, primeiro grupo do formulário): `fieldset` com a legenda "Identidade visual" e três opções `radio` (`name="identity"`):

  | Valor | Nome acessível | Descrição (`aria-describedby`) |
  |---|---|---|
  | `precision` | Precision Instrument | Técnica e industrial |
  | `ambient` | Ambient Intelligence | Contemplativa e imersiva |
  | `cockpit` | Personal Cockpit | Editorial e contemporânea |

  - Cada opção é um cartão com uma miniatura, o nome e a descrição. A miniatura é decorativa (`aria-hidden="true"`) e tem conteúdo fixo, igual nas três: a linha "skopia · Hoje", o relógio `10:46` na fonte display da identidade (peso e espaçamento do `--v2-display-*`, `tabular-nums`), a data "Seg., 7 de dez.", um módulo em `--v2-surface` com `23°` e uma pílula "Em foco" em `--v2-accent`/`--v2-on-accent`, e três indicadores com o do meio ativo. Tudo fica sobre o `--v2-canvas` e o `--v2-backdrop` da própria identidade. Não há relógio vivo nem animação.
  - Cada miniatura declara `data-identity` (a dela), a classe de tema e `data-accent-choice`, que seguem o **estado do formulário** (tema e cor marcados, ainda não salvos). Trocar o tema ou a cor no formulário atualiza as três miniaturas na hora.
  - A opção marcada tem borda de 2 px em `--v2-accent` e um círculo preenchido com marca de verificação. As outras têm borda de 1 px em `--v2-border` e um círculo vazio. O `radio` fica visualmente oculto, mas o cartão mostra o anel de foco quando ele recebe foco pelo teclado. As setas do teclado trocam a opção, como num grupo de rádios nativo.
  - Três colunas lado a lado em toda a matriz de viewports (a coluna mais estreita, em 390 px, tem 358 px). O relógio da miniatura usa `clamp()` para caber na coluna, sem rolagem horizontal. O nome pode quebrar linha.
  - Marcada ao abrir: a identidade resolvida. Nula ou inválida, vale `cockpit`, e o alerta de preferência inválida continua aparecendo no caso inválido até salvar.
- **Cor de ação:** a lista passa a ter seis opções, nesta ordem: "Cor da identidade" (`identity`), Verde, Azul, Âmbar, Violeta e Ciano. A amostra redonda de cada uma usa o `--v2-accent` resolvido no escopo da identidade e do tema marcados no formulário. A de "Cor da identidade" mostra o acento da identidade marcada e muda quando a identidade marcada muda. Marcada ao abrir: a escolha resolvida (`accentChoice`). Com `accent` nulo ou `identity`, vale "Cor da identidade".
- **Gravação:** "Salvar" grava tudo junto, como hoje, agora com `identity` e com `accent` podendo ser `identity`. Depois de salvar, o `<html>` passa a ter a nova `data-identity` e o novo `data-accent-choice` sem recarregar a página (`revalidatePath` do layout, como na SPEC-10), e a tela passa à nova paleta. Sair sem salvar não grava nada.
- **Validação no servidor:** `identity` é obrigatório e precisa ser exatamente `precision`, `ambient` ou `cockpit`. Faltando ou com outro valor, nada é gravado e a mensagem é "Não foi possível salvar: a identidade visual escolhida é inválida.". `accent` aceita as cinco cores e `identity`; o resto continua recusado com a mensagem atual.
- **Estado funcional:** trocar a identidade não encerra a sessão nem reinicia o timer, a produtividade ou a reprodução. O estado deles fica no servidor e não depende da apresentação.

## Telas

### carrossel
**Rota:** /

**O que aparece:**
- O painel atual (ainda em Cabine v1 por dentro) sobre o `--v2-canvas` e o `--v2-backdrop` da identidade.
- A barra superior com "skopia · <painel>" e a engrenagem. Na viewport larga, a navegação fica ao centro dela; na estreita, numa barra inferior.
- Os indicadores, com a pílula no painel atual. Com mouse e viewport larga, as setas ao lado deles.

**Ações:**
- Tocar ou clicar num indicador → o painel dele vira o atual, e o título da barra muda.
- Swipe horizontal (toque) ou setas do teclado → painel seguinte ou anterior, parando nas pontas.
- Clicar numa seta (mouse, viewport larga) → painel seguinte ou anterior; a seta da ponta fica desabilitada.
- Engrenagem → `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | usuário sem preferências (`clearPreferences`): `cockpit`, escuro, acento `identity`; painel Hoje com o kairo e o Open-Meteo falsos e o relógio fixo em 2026-01-15 10:30 (America/Sao_Paulo) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| paisagem | como `padrao`; o teste gira a viewport: 844 × 390 no projeto `celular` (o mesmo aparelho deitado) e 667 × 375 no `computador` (o iPhone 8 deitado, alvo principal do PRD, em escala 1) | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| avisos | como `padrao`, com `theme` inválido no banco (alerta de preferência inválida) e um pomodoro concluído com outro painel atual (aviso de produtividade), como em `e2e/telas/produtividade.spec.ts` | sim |

As capturas atuais dos painéis (`painel-hoje`, `clima`, `agenda`, `spotify`, `produtividade`, `mapa-windy`, `erro-painel-carrossel`, `aviso-produtividade`, `modo-noturno`) continuam com os mesmos estados. Elas mudam só pelo shell (barra, indicadores e área do painel) e são geradas de novo pelo `make screenshots`.

**Referência:** `docs/referencias/cabine-v2/lab/skopia-design-lab-v03.html` (barra "SKOPIA / <painel>", indicadores de 6 px com pílula), `docs/referencias/cabine-v2/mockups/precision/configuracoes.png` (indicadores e setas na prévia) e RES-SKOPIA-002 §5.8, como inspiração, não como contrato literal.

### configuracoes
**Rota:** /settings

**O que aparece:**
- "Voltar" (link fantasma v2), o título "Configurações" e o formulário, agora com o grupo "Identidade visual" primeiro: três cartões com miniatura, nome, descrição e o indicador de seleção.
- Os grupos atuais (Tema, Cor de ação com "Cor da identidade" em primeiro, Painéis, Relógios, Local do clima, Modo noturno, Produtividade), a seção do Spotify, "Salvar" e "Sair", todos com os tokens v2.

**Ações:**
- Escolher uma identidade, um tema ou uma cor → as miniaturas e as amostras de cor refletem a escolha na hora, sem gravar.
- "Salvar" → grava tudo ("Salvando…" durante o envio), mostra "Preferências salvas." e aplica a identidade, o tema e a cor à tela sem recarregar.
- Os demais controles, como hoje.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | os dados do teste atual de `e2e/telas/configuracoes.spec.ts` (local do clima, modo noturno, dois relógios, durações e alertas), sem `identity` nem `accent`: `cockpit` e "Cor da identidade" marcados | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| previa | como `padrao`; o teste marca "Ambient Intelligence", "Claro" e "Azul" sem salvar | sim |
| vazio | o estado `vazio` atual do teste | sim |
| indisponivel | o estado `indisponivel` atual do teste | sim |

**Referência:** `docs/referencias/cabine-v2/mockups/precision/configuracoes.png`, `docs/referencias/cabine-v2/mockups/ambient/configuracoes.png` e o seletor do Lab v0.3 (cartão com `10:46`, nome e descrição), como inspiração.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Com viewport de 600 px ou mais, `/` tem uma barra superior com "skopia · <painel atual>" à esquerda, a navegação centrada e a engrenagem à direita, sem barra inferior. Com 599 px, a navegação fica numa barra inferior de 44 px, e a barra superior mantém a marca, o painel e a engrenagem. O limite é inclusivo: 600 px já é larga. | e2e — `e2e/carousel-shell.spec.ts`, em 599 × 800 e 600 × 800 |
| CA2 | O título da barra acompanha o painel atual (indicador, swipe, teclado, seta e `?panel=`). Não é `heading` nem região viva. Um título que não cabe termina em reticências e não se sobrepõe à navegação. | unitário — `src/components/carousel/carousel.test.tsx`; e2e — `e2e/carousel-shell.spec.ts` (caixas do título e da navegação sem interseção em 667 × 375 com mouse, no painel "Produtividade") |
| CA3 | Os indicadores têm alvo de no mínimo 44 × 44 px, nome "Ir para o painel <título>", desenho de 6 × 6 px em `--v2-muted` e, no atual, pílula de 16 × 6 px em `--v2-accent` com `aria-current="true"`. Tocar num indicador leva ao painel dele. | e2e — `e2e/carousel-shell.spec.ts` (caixa, estilo computado e navegação); unitário — `carousel.test.tsx` |
| CA4 | Em contexto de toque (`isMobile: true`, em que `matchMedia("(hover: hover) and (pointer: fine)")` é falso), as setas "Painel anterior" e "Próximo painel" não aparecem, não recebem foco pelo Tab e não estão na árvore de acessibilidade, em 667 × 375, 844 × 390, 390 × 844 e 1280 × 800. | e2e — `e2e/carousel-shell.spec.ts`; o teste confere o `matchMedia` do contexto antes |
| CA5 | Em contexto de mouse (sem `isMobile`, com `matchMedia("(hover: hover) and (pointer: fine)")` verdadeiro) e viewport larga, as duas setas aparecem ao lado dos indicadores, sem precisar de hover. Têm alvo de 44 × 44 px, navegam, e a da ponta fica desabilitada. Com mouse e 599 px de largura, as setas não aparecem, e os indicadores e o teclado continuam navegando. | e2e — `e2e/carousel-shell.spec.ts` (projeto padrão do e2e, Desktop Chrome sem `isMobile`) e `e2e/carousel.spec.ts` (testes atuais de setas e pontas, sem mudar as expectativas) |
| CA6 | A engrenagem é um link com o nome acessível "Configurações", alvo de 44 × 44 px e ícone sem texto visível, e leva a `/settings`. Não aparece com o modo noturno ativo, que mantém o link próprio. | e2e — `e2e/carousel-shell.spec.ts`, `e2e/preferences.spec.ts` (CA16 da SPEC-10, sem mudar) e `e2e/night-mode.spec.ts` (sem mudar) |
| CA7 | Sem colisões: nas 4 viewports × 3 identidades, as caixas da marca, do título, de cada indicador, das setas (quando visíveis) e da engrenagem não se cruzam entre si. Nenhuma cruza a área de conteúdo do painel atual (a caixa de conteúdo dentro do padding da moldura). Todas ficam inteiras dentro da viewport. | e2e — `e2e/carousel-shell.spec.ts`, em contexto de mouse e de toque |
| CA8 | Em 667 × 375, a área de conteúdo do painel tem 323 px de altura (375 − 44 − 8, sem área segura) e 635 px de largura (667 − 2 × 16). Em 390 × 844, tem 756 px de altura (844 − 44 − 44). | e2e — `e2e/carousel-shell.spec.ts` (caixa de conteúdo da moldura do painel Hoje) |
| CA9 | Os sete painéis e o fallback do `PanelErrorBoundary` usam a mesma moldura (`PANEL_FRAME_CLASS`), cujo padding vem das variáveis `--shell-inset-*` do `globals.css`. Nenhum deles mantém o `+3rem` lateral, o `+2.75rem` da base nem o `portrait:pt-[…+4rem]`. | unitário — `src/app/globals.test.ts` (varre `src/components/` atrás do padrão antigo e confere as variáveis); manual — leitura do diff dos 8 arquivos, conferindo que só a moldura externa mudou |
| CA10 | Nenhuma rolagem horizontal do documento (`scrollWidth ≤ clientWidth`) e nenhuma rolagem vertical do documento em `/`, nas 4 viewports × 3 identidades. | e2e — `e2e/carousel-shell.spec.ts` |
| CA11 | Movimento: o trilho tem `transition-duration` de 0,2 s e a pílula também. Com `reducedMotion: "reduce"` (`page.emulateMedia`), as duas valem 0 s. Fora do trilho e dos indicadores, nenhum elemento do shell tem `animation` nem `transition` ativa. | e2e — `e2e/carousel-shell.spec.ts` (estilo computado) |
| CA12 | O fundo do carrossel é o `--v2-canvas` mais o `--v2-backdrop` da identidade. O `background-image` computado é um gradiente (`repeating-linear-gradient` no `precision`, `linear-gradient` no `ambient`, `radial-gradient` no `cockpit`), sem `url()` nem `animation`. O `body` segue com o `background-color` do Cabine atual (CA8 da SPEC-63). | e2e — `e2e/carousel-shell.spec.ts`; e2e — `e2e/cabine-v2.spec.ts` (CA8 da SPEC-63, sem mudar) |
| CA13 | O `globals.css` define `--v2-atmosphere` (a cor mais extrema do fundo) nos seis blocos de paleta e `--v2-backdrop` por identidade, montado só com `--v2-canvas` e `--v2-atmosphere`. Contraste, pela WCAG 2.x e com limite inclusivo: `--v2-foreground`, `--v2-muted`, `--v2-accent` (da identidade e das cinco cores explícitas) e `--v2-danger` ≥ 4,5:1 sobre `--v2-atmosphere`; `--v2-focus` ≥ 3:1. A superfície translúcida do `ambient` composta sobre a atmosfera mantém foreground e muted ≥ 4,5:1. | unitário — `src/app/globals.test.ts` (com `src/lib/cabine-v2/contrast.ts`); `src/lib/cabine-v2/tokens.ts` ganha o token, e o teste do CA10 da SPEC-63 o confere |
| CA14 | Painéis v1 sobre o fundo v2: em cada uma das seis paletas, os tokens v1 do tema (`--foreground`, `--muted-foreground`, `--destructive` e as cinco cores de ação do Cabine atual) têm ≥ 4,5:1 sobre `--v2-canvas` e sobre `--v2-atmosphere`. Se um par falhar contra a atmosfera, ajusta-se a `--v2-atmosphere`; o `--v2-canvas`, aprovado na #63, não muda. | unitário — `src/app/globals.test.ts` |
| CA15 | Avisos: com o alerta de preferência inválida e com o aviso de produtividade (um de cada vez), a caixa do aviso começa abaixo da barra superior e não cruza nenhum controle do shell, nas 4 viewports. A navegação continua funcionando com o aviso visível. O alerta usa `--v2-canvas`, `--v2-border` e `--v2-danger`. | e2e — `e2e/carousel-shell.spec.ts`; unitário — `src/app/preferences-alert.test.tsx` |
| CA16 | O que a SPEC-50 e a SPEC-7 garantem continua valendo: falha num painel mostra o fallback só nele e o shell segue navegando; painéis fora da tela são `inert`; o mapa só monta no painel atual. Os e2e atuais de carrossel, painéis, mapa, modo noturno e produtividade passam, com ajuste só nas linhas que citam a reserva antiga (`+3rem`, `4rem`, posição das setas) ou o link de texto "Configurações". | e2e — `make e2e` completo; manual — no diff dos testes, conferir que só essas linhas mudaram |
| CA17 | Sem sessão, `GET /` redireciona para `/login` sem renderizar o shell. Com `?panel=<script>alert(1)</script>` (ou vazio), `/` abre no painel inicial, a barra mostra o título dele, e nenhum script é executado (nenhum `dialog` disparado). | e2e — `e2e/carousel-shell.spec.ts` |
| CA18 | `/settings` tem o grupo "Identidade visual" com três `radio` `name="identity"`, os nomes "Precision Instrument", "Ambient Intelligence" e "Personal Cockpit" e as descrições "Técnica e industrial", "Contemplativa e imersiva" e "Editorial e contemporânea". A marcada é a identidade resolvida: `cockpit` com `identity` nula, `ambient` com `ambient` e `cockpit` com `neon` (com o alerta de preferência inválida visível). | unitário — `src/app/settings/settings-form.test.tsx` e `src/app/settings/page.test.tsx`; e2e — `e2e/identity.spec.ts` (caso inválido) |
| CA19 | Cada miniatura é `aria-hidden`, mostra `10:46` na fonte display da própria identidade (o `font-family` computado com o nome gerado pelo `next/font`: JetBrains Mono, Geist ou Newsreader) e declara `data-identity` (a dela), a classe de tema e `data-accent-choice` do estado do formulário. Marcar "Claro" e "Azul" sem salvar faz as três trocarem para `.light` e `data-accent-choice="blue"`, e nada é gravado no banco. | unitário — `settings-form.test.tsx` (atributos); e2e — `e2e/identity.spec.ts` (fonte computada e banco inalterado) |
| CA20 | A opção marcada tem borda de 2 px em `--v2-accent` e o círculo com marca; as outras, borda de 1 px e círculo vazio. Tab leva o foco ao grupo e mostra o anel de 3 px em `--v2-focus` no cartão. As setas do teclado trocam a opção marcada. | e2e — `e2e/identity.spec.ts` |
| CA21 | A cor de ação tem seis opções, com "Cor da identidade" em primeiro. Com `accent` nulo ou `identity`, ela vem marcada. Com `green`, vem "Verde". A amostra de "Cor da identidade" tem o `background-color` do `--v2-accent` da identidade marcada no formulário e muda quando outra identidade é marcada. | unitário — `settings-form.test.tsx`; e2e — `e2e/identity.spec.ts` (estilo computado da amostra) |
| CA22 | `parsePreferencesForm` exige `identity`: `precision`, `ambient` e `cockpit` passam; ausente, `""`, `neon`, `Cockpit`, `" cockpit"` e `<script>alert(1)</script>` falham com "a identidade visual escolhida é inválida". `accent=identity` passa a ser aceito (substitui o CA5 da SPEC-63), e as cinco cores continuam aceitas. O valor devolvido traz `identity` e `accent` como guardados. | unitário — `src/lib/preferences/parse.test.ts` |
| CA23 | `saveUserPreferences` grava `identity` e `accent` (inclusive `identity`) na linha do usuário, criando ou atualizando, sem alterar as outras colunas além das do formulário. Substitui o CA6 da SPEC-63, que preservava a `identity`. | db — `src/lib/preferences/store.db.test.ts` |
| CA24 | Salvar com "Ambient Intelligence" e "Cor da identidade" grava `identity = 'ambient'` e `accent = 'identity'`, mostra "Preferências salvas.", e o `<html>` passa a `data-identity="ambient"` e `data-accent-choice="identity"` sem recarregar (um marcador posto em `window` antes do envio continua lá). A tela passa ao `--v2-canvas` do `ambient`. | e2e — `e2e/identity.spec.ts` |
| CA25 | Nenhuma preferência é resetada: com `accent = 'green'` guardado, trocar só a identidade e salvar mantém `green`, e o `data-accent-choice` fica `green`. | e2e — `e2e/identity.spec.ts` |
| CA26 | Trocar a identidade preserva o estado funcional: com um pomodoro rodando, abrir `/settings`, salvar outra identidade e voltar a `/` mantém a sessão. O pomodoro segue rodando com o restante menor que antes da troca (sem reiniciar) e a mesma fase. | e2e — `e2e/identity.spec.ts` |
| CA27 | Envio adulterado com `identity=<script>alert(1)</script>` (ou removido) não grava nada, mostra "Não foi possível salvar: a identidade visual escolhida é inválida." como texto, e nenhum script é executado. | e2e — `e2e/identity.spec.ts` |
| CA28 | Um `userId` de outro usuário no formulário (criado por `createOtherUser()`) é ignorado: a gravação muda só a linha do usuário da sessão, e a do outro usuário continua inexistente. | e2e — `e2e/identity.spec.ts` |
| CA29 | Sem sessão, `/settings` vai a `/login`, e o envio da Server Action com `identity` não grava nada. | e2e — `e2e/identity.spec.ts` |
| CA30 | Duplo clique em "Salvar", depois de trocar a identidade, grava uma linha só, com a identidade escolhida. | e2e — `e2e/identity.spec.ts` |
| CA31 | `/settings` não tem rolagem horizontal (`scrollWidth ≤ clientWidth`) nas 4 viewports. As três miniaturas ficam lado a lado, sem corte, inclusive em 390 × 844. | e2e — `e2e/identity.spec.ts` |
| CA32 | As fontes display chegam só a quem as usa: `/settings` e `/cabine-v2` citam JetBrains Mono, Geist e Newsreader; `/` e `/login` não citam nenhuma delas. | e2e — `e2e/cabine-v2.spec.ts`, no teste do CA16 da SPEC-63, que passa a esperar `/settings` entre as rotas que citam |
| CA33 | Só usam tokens `--v2-*` ou utilitários `v2-*`: os arquivos já permitidos (SPEC-63) e os desta issue (`src/components/carousel/carousel.tsx` e os arquivos novos do shell, `src/app/page.tsx`, `src/app/panel-deck.tsx`, `src/app/settings/**`, `src/app/preferences-alert.tsx`, `src/app/sign-out-button.tsx`, `src/components/spotify/spotify-settings-section.tsx` e `src/components/cabine-v2/**`). Os painéis continuam sem v2. | unitário — `src/app/globals.test.ts` (lista `V2_ALLOWED` atualizada) |
| CA34 | O `docs/design.md` ganha, na seção "Cabine v2", as subseções "Shell do carrossel" e "Configurações", sem reformatar o resto. Elas trazem: as duas formas de layout e o limite de 600 px; as medidas de barra, indicador, seta e engrenagem; as variáveis `--shell-*` e a regra de que todo painel usa a moldura comum; o fundo atmosférico com `--v2-atmosphere` por paleta e o contraste do CA13 e do CA14; o movimento; os avisos; o seletor e a "Cor da identidade". A seção "Tela de configurações" do Cabine atual ganha uma linha dizendo que a tela segue o Cabine v2 desde a #64. Entram também a avaliação das fontes (decisão "Fontes display: avaliação de peso e carga") com os tamanhos medidos, e a linha no "Histórico". | manual — leitura do `docs/design.md` no PR, item a item |
| CA35 | O usuário aprova a estética do shell nas três identidades (capturas `carrossel`, inclusive `paisagem*`) e da tela de configurações com o seletor (capturas `configuracoes`). | manual — aprovação do usuário no PR (portão estético do PRD) |

## Fora de escopo
- Composição Cabine v2 do conteúdo dos painéis (#65 a #71), inclusive as reservas internas que ficam sem uso, como o `pr-28` do Mapa Windy.
- Drawer de Configurações: o acesso continua só por `/settings` (recomendação da triagem).
- Login e modo noturno no Cabine v2 (#72).
- Visual do aviso de produtividade (#68). Os dois avisos ao mesmo tempo continuam se sobrepondo entre si, como hoje (caso raro: preferência inválida e conclusão simultânea).
- Trocar o trilho por `scroll-snap` nativo (candidato da RES-SKOPIA-002): o trilho com `translateX` e os gestos atuais ficam.
- Relógio, botão de modo noturno e "Sistema online" na barra, como no Lab e nos mockups: não existem como funcionalidade hoje.
- Opções dos mockups que o PRD não aprova: contraste, densidade, "efeitos de profundidade", "mostrar segundos".
- Phosphor Icons e Base UI: os três ícones (engrenagem, seta e marca de seleção) são SVG próprios.
- Implementar a otimização das fontes display (fonte estática auto-hospedada, `preload: false`): esta issue faz a avaliação e registra a recomendação. A implementação entra na primeira issue que levar o display ao `/` (#65), se você aprovar.
- Validação no Safari e no iPhone 8 físico (M7, #53). O e2e roda no Chromium (ADR 0003).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/carousel/carousel.tsx` (alterado): o shell. A barra superior (marca, título do painel atual, navegação e o slot `actions`), a navegação (indicadores e setas, que saem do posicionamento absoluto lateral) e o trilho com `duration-200 ease-out motion-reduce:transition-none`. A navegação muda de lugar entre a barra superior e a inferior só por CSS (variante de largura de 600 px). As setas usam a variante `mouse`. A lógica de índice, teclado, swipe, `inert`, `aria-hidden` e `PanelErrorBoundary` não muda. A implementação pode extrair a navegação para `src/components/carousel/carousel-nav.tsx` (novo), se ficar mais legível.
- `src/components/carousel/panel-frame.ts` (novo): `PANEL_FRAME_CLASS`, o padding da moldura por `pt-(--shell-inset-top) pr-(--shell-inset-right) pb-(--shell-inset-bottom) pl-(--shell-inset-left)`.
- Moldura externa trocada por `PANEL_FRAME_CLASS`, sem outra mudança: `src/components/today/today-panel.tsx`, `src/components/agenda/agenda-panel.tsx`, `src/components/tasks/tasks-panel.tsx`, `src/components/weather/weather-panel.tsx` (as duas ocorrências), `src/components/productivity/productivity-panel.tsx`, `src/components/spotify/spotify-panel.tsx`, `src/components/windy-map/windy-map-panel.tsx` (`PANEL_SECTION_CLASS`) e `src/components/carousel/panel-error-boundary.tsx`.
- `src/app/panel-deck.tsx` (alterado): passa a engrenagem ao `Carousel` como `actions` (fora do modo noturno), no lugar do link de texto no canto. O resto (runtime, `PanelScope`, modo noturno, aviso de produtividade) não muda.
- `src/app/page.tsx` (alterado): o `<main>` ganha `bg-v2-canvas` e o `--v2-backdrop`.
- `src/components/cabine-v2/icons.tsx` (novo): `GearIcon`, `ChevronIcon` e `CheckIcon`, SVG com `aria-hidden` e `currentColor`. O `Chevron` local do `carousel.tsx` sai.
- `src/components/cabine-v2/identity-thumbnail.tsx` (novo): `IdentityThumbnail({ identity, theme, accentChoice })`, a miniatura estática.
- `src/lib/cabine-v2/classes.ts` (novo): classes v2 reaproveitadas (link fantasma, botão primário, botão de borda, campo, opção, legenda), para não mexer no `GHOST_LINK_CLASS` de `src/app/ghost-link.ts`, que os painéis v1 usam.
- `src/app/settings/settings-form.tsx` (alterado): o grupo "Identidade visual", a opção "Cor da identidade", as amostras v2 e as classes v2. As props passam a `identity: Identity` e `accent: AccentChoice`.
- `src/app/settings/page.tsx` (alterado): `bg-v2-canvas`, as classes v2, a passagem de `preferences.identity` e `preferences.accentChoice` e o `DISPLAY_FONT_VARIABLES` de `src/lib/cabine-v2/fonts.ts` no contêiner do formulário.
- `src/app/settings/actions.ts`: sem mudança de código (a validação está em `parsePreferencesForm`).
- `src/components/spotify/spotify-settings-section.tsx` e `src/app/sign-out-button.tsx` (alterados): só as classes, para v2. Os dois são usados só em `/settings`.
- `src/app/preferences-alert.tsx` (alterado): visual v2 e posição pela `--shell-notice-top`.
- `src/components/productivity/productivity-global-notice.tsx` (alterado): só a posição (`top` pela `--shell-notice-top`, `max-w-[calc(100%-2rem)]`). As cores continuam v1 (#68).
- `src/lib/preferences/options.ts` (alterado): `ACCENT_CHOICES` (`identity` "Cor da identidade" + as cinco cores), `isAccentChoice()` (o atual `isStoredAccent` pode ser renomeado ou reaproveitado) e a descrição de cada identidade em `IDENTITIES`.
- `src/lib/preferences/parse.ts` (alterado): `parsePreferencesForm` lê e valida `identity` e aceita `accent=identity`. `PreferencesValue` passa a `Omit<Preferences, "invalid" | "accent" | "accentChoice"> & { accent: AccentChoice }`, mantendo `identity`. `parsePreferences` (leitura) não muda.
- `src/lib/preferences/store.ts` (alterado): `saveUserPreferences` grava `identity` e o `accent` guardado.
- `src/app/globals.css` (alterado):
  - variáveis `--shell-inset-top|right|bottom|left` e `--shell-notice-top` em `:root`, com os valores da forma estreita e `@media (width >= 600px)` para a larga;
  - `--v2-atmosphere` nos seis blocos de paleta e `--v2-backdrop` por identidade;
  - a variante `@custom-variant mouse (@media (hover: hover) and (pointer: fine));`;
  - o utilitário do fundo, como `bg-(image:--v2-backdrop)` ou mapeamento no `@theme inline`.

  Os tokens v1 e os v2 já existentes não mudam.
- `src/lib/cabine-v2/tokens.ts` (alterado): `--v2-atmosphere` na lista, conferida contra o CSS pelo teste da SPEC-63.
- Testes:
  - unitários e db: `src/components/carousel/carousel.test.tsx`, `src/app/globals.test.ts`, `src/app/preferences-alert.test.tsx`, `src/app/settings/settings-form.test.tsx`, `src/app/settings/page.test.tsx`, `src/lib/preferences/parse.test.ts`, `src/lib/preferences/store.db.test.ts`;
  - e2e: `e2e/carousel-shell.spec.ts` (novo), `e2e/identity.spec.ts` (novo), `e2e/carousel.spec.ts` (ajuste das linhas da reserva antiga, se houver), `e2e/cabine-v2.spec.ts` (CA16 da SPEC-63 com `/settings` entre as que citam) e `e2e/db.ts` (`setPreferences` já aceita `identity`; conferir);
  - capturas: `e2e/telas/carrossel.spec.ts` (novo) e `e2e/telas/configuracoes.spec.ts` (estados novos).
- `docs/design.md` (alterado): CA34.
- Empacotamento: nada novo em `public/` nem no `Dockerfile`. Os SVG são componentes, e as fontes do `next/font` já entram em `.next/static/media` na saída `standalone`.

**Dados:** nenhuma migração. A coluna `identity` e o valor `identity` em `accent` já existem (SPEC-63). O que muda é que o formulário passa a gravá-los.

**Interfaces:**
- `<Carousel panels initialIndex activeIndex onIndexChange keyboardEnabled inactive actions?: ReactNode />`: `actions` vai no fim da barra superior.
- `PANEL_FRAME_CLASS: string`.
- `<IdentityThumbnail identity: Identity theme: Theme accentChoice: AccentChoice />`.
- `parsePreferencesForm(formData, panelIds)`: campos novos `identity` (obrigatório) e `accent` com `identity`.
- `SettingsForm` props: `identity: Identity`, `accent: AccentChoice` (mais as atuais).
- CSS: `--shell-inset-*`, `--shell-notice-top`, `--v2-atmosphere`, `--v2-backdrop` e a variante `mouse`.

**Decisões:**
- **Acesso às Configurações só por `/settings`, sem drawer** — o PRD (F12) trata o drawer como candidato opcional mantendo `/settings`, e o `docs/design.md` já especifica a tela dedicada, o que evita inflar uma issue G (recomendação da triagem). Alternativa descartada: um drawer de acesso rápido além de `/settings`.
- **Uma barra só a partir de 600 px; barra inferior abaixo disso** — em paisagem, a altura é o recurso escasso (375 px). Com a navegação na barra superior, o painel mantém os 323 px de hoje, e os painéis v1 não perdem altura antes de serem redesenhados. Em retrato (390 px), sete alvos de 44 px (308 px) não cabem ao lado da marca e da engrenagem, por isso vão para baixo. Alternativa descartada: barra superior e inferior sempre, como no Lab, que tira 44 px da altura em paisagem e arrisca cortar controles dos painéis v1.
- **Setas só com `(hover: hover) and (pointer: fine)` e viewport larga, sempre visíveis** — atende "sem setas permanentes em touch" e "alternativa explícita para mouse sem depender só de hover" (PRD F2). Os indicadores clicáveis e o teclado continuam valendo em qualquer caso. Na estreita, sete indicadores e duas setas somam 396 px e não cabem em 390 px. Alternativa descartada: setas que aparecem no hover das bordas (RES-SKOPIA-002), porque dependem de hover.
- **Detecção só por CSS (media queries), sem `matchMedia` em JS** — o HTML do servidor já sai certo, sem diferença de hidratação nem salto de layout. Alternativa descartada: decidir em JS, que só sabe o ponteiro depois da hidratação.
- **Reserva do shell por variáveis `--shell-*` e uma moldura comum nos painéis** — os nove usos já repetem a mesma classe, e o RES-SKOPIA-002 pede uma "zona de segurança padronizada no shell". Mudar a reserva num lugar só serve às #65 a #71. Alternativa descartada: manter o padding em cada painel e só trocar os números, o que repete o valor em oito arquivos.
- **Fundo atmosférico no shell, com `--v2-atmosphere` testado** — a SPEC-63 levou os fundos por identidade para esta issue, e o DESIGN-SKOPIA-002 §3 os descreve como estáticos e legíveis. Medir contra a cor mais extrema do gradiente dá o pior caso, e o teste cobre também os tokens v1 dos painéis que ainda estão por cima. Alternativa descartada: canvas sólido até os painéis migrarem, o que deixa as três identidades quase iguais no shell, que é a primeira tela do v2.
- **`/settings` inteira no Cabine v2 nesta issue** — nenhuma outra issue do M6 cobre a tela (as #65 a #71 são painéis e a #72 é login e modo noturno), e o seletor v2 dentro de uma tela v1 fica incoerente. Alternativa descartada: só o seletor nesta issue e uma issue nova para a tela, que diminui esta issue G mas deixa a tela híbrida por um tempo.
- **Identidade gravada junto com "Salvar"; prévia só nas miniaturas e nas amostras** — segue o modelo atual do formulário (SPEC-10) e a "prévia e confirmação coerentes com a persistência existente" do DESIGN-SKOPIA-002 §5. Alternativas descartadas: gravar ao tocar (como o Focus Dock), que foge do formulário único; repintar a tela inteira antes de salvar, que mistura prévia com estado gravado.
- **Ícones em SVG próprio** — são três ícones simples. Uma biblioteca pediria a verificação de pacote, licença, bundle e SSR que o PRD exige, sem ganho. Alternativa descartada: `@phosphor-icons/react`.
- **Marca em Atkinson e nenhuma fonte display no `/`** — o shell não precisa do display. As três fontes passam a ser importadas por `/settings`, que as usa nas miniaturas, além de `/cabine-v2`. Elas continuam fora do layout raiz, e o `/` não baixa nenhuma. Alternativa descartada: subir as fontes ao layout raiz agora, que faria todas as rotas baixarem famílias que só a tela de configurações usa.
- **Fontes display: avaliação de peso e carga (pedido do operador na #63)** — sem mudança nesta issue, com a recomendação registrada no `docs/design.md` para a #65. Medições da Google Fonts em 2026-12-07, arquivo `latin`:

  | Arquivo da Newsreader | Tamanho |
  |---|---|
  | variável (`opsz` 6–72, `wght` 200–800), o atual | 132.000 B |
  | estática `wght` 300 com o `opsz` padrão | 22.976 B |
  | estática `opsz` 72 e `wght` 300 | 22.700 B |
  | estática `opsz` 60 e `wght` 300 | 23.348 B |

  - **Recomendação de peso, para a #65:** a instância estática `opsz` 60/`wght` 300 (perto do `opsz` automático aprovado no relógio), auto-hospedada pelo `next/font/local` com a licença OFL ao lado. Ela corta cerca de 82%. O `next/font/google` recusa `axes` com peso fixo, e a instância de `opsz` padrão é o desenho de texto, pior no relógio grande.
  - **Recomendação de carga, para a #65:** com as fontes no layout raiz, usar `preload: false` nas três. Cada bloco `[data-identity]` só cita a própria família, e o navegador baixa uma fonte do `@font-face` só quando renderiza texto com ela. Assim só a fonte da identidade ativa chega ao `/`.

  Nesta issue, as fontes display só aparecem em `/settings` e `/cabine-v2`, que usam as três ao mesmo tempo (cerca de 163 KB no total): mudar a carga agora não economiza nada no `/`. Alternativa descartada: auto-hospedar a Newsreader já, sem ganho no `/` e contra o "não exijo hospedagem local" do operador na #63.
- **"Cor da identidade" marcada para `accent` nulo** — o ADR 0008 e a SPEC-63 já resolvem nulo como `identity` no v2 (`accentChoice`). Mostrar "Verde" para quem nunca escolheu gravaria `green` no primeiro "Salvar" e tiraria o acento da identidade sem a pessoa pedir. Alternativa descartada: manter "Verde" marcado para o nulo, como na SPEC-63, o que só fazia sentido sem a opção na lista.
- **Alerta de preferência inválida no v2; aviso de produtividade só reposicionado** — o alerta só aparece com sessão, e toda rota com sessão fica v2 aqui. O aviso de produtividade tem dono (#68). Alternativa descartada: migrar também o aviso de produtividade, fora do escopo da #68.

**Fontes da documentação:**
- next 16.4.6 — doc local `node_modules/next/dist/docs/01-app/03-api-reference/02-components/font.md`: `preload` vale por chamada da fonte (padrão `true`); "Preloading" diz que a fonte de uma página só é pré-carregada na rota dela, e a do layout raiz em todas; `axes` só com o peso variável.
- tailwindcss 4.3.5 — Context7 `/tailwindlabs/tailwindcss.com` ("pointer and any-pointer", variantes `pointer-fine`/`pointer-coarse`; a variante `hover` da v4 usa `@media (hover: hover)`; `@custom-variant`). Versão não confirmada: o Context7 serviu a documentação atual da v4.
- @playwright/test 1.65.1 — Context7 `/microsoft/playwright` (`crPage.ts`): no Chromium, `isMobile` é o que faz `(pointer: coarse)` e `(hover: none)` valerem; `hasTouch` só liga os eventos de toque. Por isso o projeto padrão do e2e (Desktop Chrome com `hasTouch`) é contexto de mouse, e os testes de toque usam um contexto com `isMobile: true`. Versão não confirmada.
- Google Fonts CSS2 API — tamanhos dos `.woff2` `latin` da Newsreader, medidos em 2026-12-07 (tabela acima).
- Carga preguiçosa de `@font-face` (só baixa ao renderizar texto com a família) — não verificada (conhecimento do modelo); a #65 confirma por e2e antes de depender dela.
- gh 2.106.0 — o desenho técnico não cita comando do `gh`.

**ADR:** nenhum. O ADR 0008 já prevê a adoção tela a tela. A moldura comum e as variáveis `--shell-*` ficam no `docs/design.md` (CA34), que é o contrato visual.

## Testes
- `make test`:
  - `carousel.test.tsx`: título da barra por painel, indicadores (`aria-current`, nomes), setas com a variante `mouse`, slot `actions`, lista vazia (CA2, CA3);
  - `globals.test.ts`: variáveis `--shell-*`, ausência da moldura antiga em `src/components/` (CA9), `--v2-atmosphere`/`--v2-backdrop` e contrastes (CA13, CA14), `V2_ALLOWED` (CA33), e os testes da SPEC-10 e da SPEC-63 sem mudar a expectativa;
  - `preferences-alert.test.tsx`: CA15 (classes);
  - `settings-form.test.tsx` e `page.test.tsx`: CA18, CA19 (atributos), CA21;
  - `parse.test.ts`: CA22;
  - `store.db.test.ts`: CA23.
- `make e2e`:
  - `e2e/carousel-shell.spec.ts`, com contexto de mouse (projeto padrão) e de toque (`browser.newContext({ isMobile: true, hasTouch: true, viewport })`, conferindo o `matchMedia`): CA1 a CA8, CA10 a CA12, CA15 e CA17, nas 4 viewports × 3 identidades quando o CA pede;
  - `e2e/identity.spec.ts`: CA18 (inválido), CA19, CA20, CA21, CA24 a CA31;
  - `e2e/cabine-v2.spec.ts`: CA32;
  - o resto do `make e2e` verde (CA6, CA16).
- `make screenshots`: `e2e/telas/carrossel.spec.ts` (os oito estados) e `e2e/telas/configuracoes.spec.ts` (os sete estados), em celular e computador, para o CA35.
- `make lint` verde.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Painéis v1 sobre o fundo v2:** até as #65 a #71, os cartões v1 (`--card`) ficam sobre o canvas e a atmosfera v2. O contraste é garantido pelo CA14, mas a mistura é transitória e pode pesar no portão estético (CA35). Se pesar, a atmosfera pode ficar mais discreta sem mexer nos painéis.
- **Tamanho:** shell, fundo, moldura comum, `/settings` inteira e seletor deixam a issue no limite do G. Se o portão estético de `/settings` pedir mais de uma rodada, vale separar o restante da tela numa issue `style`, preservando o seletor e os CA18 a CA31.
- **Emulação de ponteiro:** os CA4 e CA5 dependem de o Chromium do Playwright trocar `pointer`/`hover` pelo `isMobile`. O teste confere o `matchMedia` antes de concluir, para não passar por engano. No Safari real, a verificação fica para o M7.
- **Formulário aberto antes do deploy:** uma aba de `/settings` carregada antes da versão nova envia sem `identity` e recebe "a identidade visual escolhida é inválida". Recarregar resolve. É raro, com usuário único.
- **Avisos simultâneos:** o alerta de preferência inválida e o aviso de produtividade continuam se sobrepondo quando aparecem juntos (ver "Fora de escopo").
- **Fontes em `/settings`:** abrir a tela baixa as três fontes display (cerca de 163 KB), o custo da comparação lado a lado. A recomendação de peso da Newsreader reduziria isso para cerca de 57 KB, se você preferir antecipá-la.

## Histórico
- 2026-12-07: criação.
