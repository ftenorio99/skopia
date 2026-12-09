# SPEC-66: Painel Spotify sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): capa protagonista, controles circulares, progresso vivo, playlists e dispositivos

**Issue:** #66 · **PRD:** F8, F17 (item 31 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** implementada · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 o shell, e Hoje (#65, PR #76), Agenda (#69, PR #77), Tarefas (#70, PR #78), Clima (#67, PR #79) e Produtividade (#68, PR #80) já foram migrados, com as variantes `precision:`, `ambient:` e `cockpit:`, o `SourceStatus palette="v2"` e as classes de `src/lib/cabine-v2/classes.ts`. O painel Spotify (SPEC-39 e SPEC-40) continua no Cabine atual: um cartão confinado, capa de 96 px, sete botões retangulares de texto iguais (o "Pausar" sem destaque), a barra de progresso parada entre uma busca e outra (anda aos saltos de 5 s) e os diálogos de playlists e dispositivos com classes v1. A RES-SKOPIA-002 aponta o Spotify como a maior lacuna entre o skopia e o Focus Dock. A descrição do F8 em M6 e a linha "Spotify" da DESIGN-SKOPIA-002 pedem capa protagonista, metadados, controles icônicos circulares, progresso vivo coerente com a posição real, playlists e dispositivos acessíveis e, opcionalmente, uma ambientação contida pela capa, preservando OAuth, marca Spotify, Premium, rate limit, erros, dispositivos e volume conforme a capacidade. Seek, fila, favoritos, criação de playlist e analytics não estão aprovados.

## Objetivo
O painel Spotify e os diálogos de playlists e dispositivos passam a ser desenhados só com os tokens do Cabine v2, nas três identidades e nos dois temas. A capa ocupa a metade esquerda do painel; à direita ficam a marca, os metadados, um progresso que avança a cada segundo a partir da posição informada pelo Spotify, controles circulares com o tocar/pausar protagonista, o volume e o acesso a playlists e dispositivos, mantendo os mesmos dados, comandos, regras e estados de hoje.

## Comportamento esperado

### O que não muda
- **Dados e regras (SPEC-39 e SPEC-40):** a fonte `spotifySource` (`GET /api/spotify/player` a cada 5 s, velho em 30 s, sem cache, só com o painel atual, aba visível e fora do modo noturno), os comandos por `POST /api/spotify/player/command` (`sendSpotifyCommand`) com a trava síncrona compartilhada (`commandsLocked`), a nova busca 300 ms depois do comando, os passos de volume (`stepVolumeDown`/`stepVolumeUp`), `nextRepeatState`, `mapCommandFailure`, o bloqueio por 429 (`spotify_rate_limited`), as mensagens de retorno do OAuth (`?spotify=`), as listas paginadas por intenção, a escolha de destino, a transferência e o fechamento dos diálogos ao trocar de painel, ocultar a aba ou entrar no modo noturno. Nenhuma rota, comando, campo ou permissão nova.
- **Textos e nomes acessíveis:** `region` "Spotify" com o `h2` "Spotify" e o nome do dispositivo; os botões "Aleatório" (`aria-pressed`), "Faixa anterior", "Tocar"/"Pausar", "Próxima faixa", "Repetir desligado"/"Repetir tudo"/"Repetir faixa" (`aria-pressed`), "Diminuir volume", "Aumentar volume", o grupo "Controle de volume" com "NN%" ou "Volume indisponível", "Playlists" e "Dispositivos" (`aria-haspopup="dialog"`); o link da faixa para o Spotify, a capa com `alt` "Capa de …"; os tempos `m:ss`; todos os textos dos estados (conectar, reconectar, sessão expirada, não configurado, temporariamente indisponível, restrito, limite de requisições, nada tocando com "Abrir Spotify", "Carregando Spotify…") e dos avisos de comando, com os mesmos papéis (`role="status"`/`role="alert"`); o "Atualizado…" do `SourceStatus`. Os diálogos mantêm título, botões, `aria-label`s, mensagens, foco, Escape e retorno de foco.
- **Marca Spotify:** o logo oficial em verde (`#1DB954`, a única cor fora dos tokens, como hoje) ao lado da palavra "Spotify", no cabeçalho do painel e dos diálogos; o link dos metadados para o Spotify; a capa 1:1 inteira, sem corte, sem texto, controle ou marca por cima.
- **Sem acréscimos:** sem seek (a barra não é arrastável nem clicável), slider de volume, fila, curtir/favoritos, menu "…", criação de playlist, estatísticas de audição, playlists com miniatura em faixa no painel, ano do álbum ou "Premium/Conectado", mesmo que os mockups mostrem.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`: 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **capa**, à esquerda: quadrada, o maior quadrado que cabe na altura do painel, entre 160 px e 360 px de lado (em 667 × 375, cerca de 240 px), centrada na vertical. Sem capa, o mesmo quadrado em `--v2-control` com um ícone de nota musical em `--v2-muted` e "Sem capa" (12 px), decorativo;
  - **player**, à direita, de cima para baixo: o **cabeçalho** (logo de 20 px, "Spotify" 14 px peso 600, "· nome do dispositivo" em `--v2-muted`, truncado, e o **estado**, "Tocando" ou "Pausado", 12 px, à direita), os **metadados**, o **progresso**, os **controles**, o **volume** e, no pé, a **barra de baixo** ("Playlists", "Dispositivos" e `SourceStatus palette="v2"`).

  O espaço entre as colunas é de 16 px (24 px no `ambient`). O conjunto fica centrado, com no máximo 960 × 416 px, numa grade com áreas nomeadas e `container-type: size`, como Clima e Produtividade. O player tem de 18 rem (288 px) a 30 rem (480 px), conforme o contêiner; a capa ocupa o resto até o seu limite.
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): cabeçalho, capa (até 300 px), metadados, progresso, controles, volume e barra de baixo, até 720 px de altura.
- **Metadados:** o nome da faixa na fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), de 20 px a 32 px proporcional ao contêiner, em `--v2-foreground`, até duas linhas com reticências, como link para o Spotify (sublinhado no hover e no foco); os artistas (14 px, `--v2-foreground`, uma linha com reticências); o álbum (12 px, `--v2-muted`, uma linha com reticências, escondido em 667 × 375 se faltar altura, sem sair da árvore de acessibilidade).
- **Progresso vivo:** uma barra fina (trilha em `--v2-border`, preenchimento em `--v2-accent`), decorativa (`aria-hidden`), com o tempo decorrido à esquerda e a duração à direita (Atkinson Mono 12 px, `tabular-nums`, `--v2-muted`). A posição exibida vem de uma função pura nova, `livePosition`:
  - tocando: `progressMs` da última resposta mais o tempo passado desde que ela chegou (`fetchedAt` da fonte), limitado à duração da faixa;
  - pausado: `progressMs`, parado;
  - a cada resposta nova, a posição volta a ser a informada pelo Spotify (pode recuar ou avançar um pouco, sem animação);
  - a barra e o tempo decorrido usam o mesmo número, em passos de 1 s, sem transição. O relógio local só roda tocando, com o painel atual, a aba visível e fora do modo noturno; nos outros casos a posição fica congelada no último valor.
- **Controles circulares** (uma fileira centrada, na ordem Aleatório, Faixa anterior, Tocar/Pausar, Próxima faixa, Repetir): só ícones SVG próprios (`aria-hidden`, `currentColor`), com o nome acessível de hoje no `aria-label` e no `title`.
  - **principal** (Tocar/Pausar): círculo de 56 px (64 px no `ambient`), fundo `--v2-accent`, ícone de 24 px em `--v2-on-accent`;
  - **secundários**: círculos de 44 px com ícone de 20 px em `--v2-foreground`;
  - **ligados** (Aleatório com `aria-pressed="true"`, Repetir tudo/faixa): fundo `--v2-accent` e ícone `--v2-on-accent` (forma, não só cor, como os filtros de Tarefas); "Repetir faixa" acrescenta um "1" de 10 px no ícone;
  - desabilitados (comando pendente, `disallows` ou falta de capacidade) com 40% de opacidade e `cursor: not-allowed`. Foco no `V2_FOCUS_CLASS`.
- **Volume** (`group` "Controle de volume"): "Diminuir volume" e "Aumentar volume" como botões de 44 × 44 px com ícones (alto-falante com menos e com mais), um **medidor** decorativo entre eles (a fração `volumePercent / 100`, em `--v2-accent` sobre `--v2-border`) e "NN%" em Atkinson Mono 14 px `tabular-nums`. Sem `supportsVolume` ou sem `volumePercent`: os botões desabilitados, o medidor vazio e "Volume indisponível" (12 px, `--v2-muted`) no lugar do número, como hoje.
- **Barra de baixo:** "Playlists" e "Dispositivos" como botões de 44 px com ícone de 16 px e texto 14 px, fundo `--v2-control`, raio da identidade; `SourceStatus palette="v2"` à direita. A barra tem no mínimo 44 px de altura e quebra para uma segunda linha quando falta largura.
- **Avisos** (retorno do OAuth, falha de comando com "Entrar novamente"/"Reconectar Spotify", limite de requisições com "Tentar de novo"): uma faixa acima dos metadados, na largura do player, 12 px, `--v2-muted` (retorno do OAuth) ou `--v2-danger` (falhas), podendo quebrar linha; as ações ao lado com o `V2_GHOST_LINK_CLASS` (alvo de 44 px).
- **Sem reprodução** (desconectado, autorização expirada, sessão do skopia expirada, não configurado, temporariamente indisponível, restrito, limite sem dado, nada tocando e carregando): um bloco centrado no painel, com o logo e "Spotify" no topo, a mensagem de hoje (14 px, `--v2-foreground`; as de falha em `--v2-danger`) e a ação de hoje ("Conectar Spotify", "Reconectar Spotify", "Entrar novamente", "Abrir Spotify" ou "Tentar de novo") como botão de 44 px em `--v2-accent` com texto `--v2-on-accent`. O desenho do bloco segue a identidade (tabela abaixo). `SourceStatus palette="v2"` abaixo do bloco.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, nos piores casos: (a) faixa e artistas longos (duas linhas de título, artistas truncados), dispositivo com nome longo, sem `supportsVolume`, aviso de falha de comando com "Reconectar Spotify" e o aviso de retorno do OAuth; (b) sem capa, com os dois controles ligados e o limite de requisições com "Tentar de novo".

### Diálogos de playlists e dispositivos
- O mesmo componente e comportamento (SPEC-40), só com tokens v2: fundo `--v2-canvas` sólido, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, `::backdrop` escurecido, título 16 px peso 600 com o logo, itens em linhas de 48 px com fio `--v2-border` entre elas, o item ativo (dispositivo atual) com um ponto de 8 px em `--v2-accent` e "Ativo", botões com 44 px de alvo (`--v2-control`; o de tocar/transferir em `--v2-accent`) e mensagens em `--v2-muted` ou `--v2-danger`. Só a lista rola, como hoje. Raio dos botões e do diálogo conforme a identidade.

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e marcas) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Capa | dentro de um módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, 12 px de respiro; capa com raio de 2 px | solta sobre a atmosfera, raio de 8 px, sombra suave neutra | solta, raio de 8 px, fio de 1 px em `--v2-border` |
| Player | módulo em `--v2-surface` com fio `--v2-border` e raio `--v2-radius-card` | solto, sem fundo nem fio | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |
| Cabeçalho (estado) | "TOCANDO"/"PAUSADO" em caixa alta, Atkinson Mono, espaçamento de 0,12em, num quadro de 1 px | "Tocando"/"Pausado" em caixa normal | caixa alta, espaçamento de 0,08em |
| Secundários | círculo com contorno de 1 px em `--v2-border`, sem fundo | sem fundo nem contorno (o círculo de 44 px é o alvo) | círculo em `--v2-control` |
| Principal | 56 px com um anel externo de 2 px em `--v2-accent` afastado 3 px | 64 px | 56 px |
| Barra de progresso | 4 px, pontas retas, com marcas a cada 10% | 4 px, pontas redondas, com um ponto de 12 px em `--v2-accent` na posição | 6 px, pontas redondas |
| Medidor de volume | 20 traços verticais (os acesos em `--v2-accent`) | barra de 4 px com pontas redondas | barra de 6 px com pontas redondas |
| Botões da barra de baixo e dos diálogos | raio `--v2-radius-control` (4 px) | pílulas (`rounded-full`) | raio de 12 px |
| Bloco sem reprodução | contorno tracejado de 1 px em `--v2-border`, raio `--v2-radius-card` | `--v2-surface` translúcida, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |

A capa nunca passa de 8 px de raio, para continuar inteira e sem corte perceptível (SPEC-39: capa 1:1 limpa).

**Ambientação pela capa:** avaliada e **não adotada**. A RES-SKOPIA-002 sugere um degradê pela cor dominante da capa; ler a cor exige carregar a imagem do CDN do Spotify num `canvas` com CORS (sem garantia de cabeçalho), o tom mudaria a cada faixa sem passar pela matriz de contraste do `src/app/globals.test.ts`, e o `ambient` já tem a sua atmosfera. O painel usa só os tokens; a capa grande já faz o papel de ambientação.

Os mockups `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/spotify.png` são inspiração, não contrato literal: valem a capa protagonista, o tocar/pausar circular em destaque, os controles icônicos, a barra fina de progresso e o volume com medidor; ficam fora a fila, os favoritos, o menu "…", o slider, as playlists com miniatura, as estatísticas e o cartão "Conectado/Premium".

### Movimento
- Nada se move além do tempo decorrido e da barra de progresso, em passos de 1 s: sem `animation` nem `transition` nos elementos do painel e dos diálogos (sai o `transition-[width] duration-300` da barra e o `active:scale` dos botões atuais).

## Telas

### spotify
**Rota:** / (painel Spotify no carrossel)

**O que aparece:**
- Em paisagem, a capa à esquerda e o player à direita; em retrato, empilhados.
- O shell da #64 em volta, sem mudança.
- A expressão da identidade ativa: capa em módulo-instrumento no `precision`, capa solta e principal de 64 px no `ambient`, cartão editorial no `cockpit`.

**Ações:**
- Aleatório, Faixa anterior, Tocar/Pausar, Próxima faixa, Repetir, Diminuir/Aumentar volume → os comandos de hoje.
- Nome da faixa → abre a faixa no Spotify (nova aba).
- "Playlists" e "Dispositivos" → os diálogos da SPEC-40.
- "Conectar/Reconectar Spotify", "Entrar novamente", "Abrir Spotify", "Tentar de novo" → as ações de hoje.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | tocando, com capa, volume 63%, usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| pausado | reprodução pausada: "Pausado" e o principal com "Tocar" | sim |
| ligados | aleatório ligado e repetir faixa | sim |
| sem-volume | dispositivo sem `supportsVolume`: "Volume indisponível" | sim |
| sem-capa | faixa sem `albumArtUrl` | sim |
| paisagem, paisagem-precision, paisagem-ambient | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador` | sim |
| maximo | pior caso (a) em 667 × 375 / 844 × 390 | sim |
| desconectado | sem conta conectada: "Conectar Spotify" | sim |
| vazio | 204 do Spotify: "Nada tocando no momento." e "Abrir Spotify" | sim |
| erro | primeira busca em 502: "Spotify temporariamente indisponível." e "Tentar de novo" | sim |
| limite | 429: "Limite de requisições do Spotify atingido…" | sim |
| autorizacao-expirada | Spotify recusa o token: "Reconectar Spotify" | sim |
| sessao-expirada | sessão do skopia encerrada: "Entrar novamente" | sim |
| carregando | primeira busca sem resposta | não — dura menos que a captura |

### spotify-playlists e spotify-dispositivos
**Rota:** / (diálogos sobre o painel Spotify)

**Estados:** os de hoje (`padrao`, `escolher-destino`, `vazio`, `permissao` e `erro` nas playlists; `padrao`, `vazio` e `erro` nos dispositivos), mais `padrao-precision` e `padrao-ambient` de cada diálogo. Captura: sim.

As capturas continuam no `make screenshots` (`e2e/telas/spotify.spec.ts`, reescrito nos moldes de `e2e/telas/produtividade.spec.ts`; os estados atuais continuam).

**Referência:** `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/spotify.png`, como inspiração, a DESIGN-SKOPIA-002 (linha "Spotify") e a RES-SKOPIA-002 (seção 5.2).

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), a capa fica à esquerda do player, sem interseção, e o cabeçalho, os metadados, o progresso, os controles, o volume e a barra de baixo ficam nessa ordem de cima para baixo no player. Em retrato (390 × 844), cabeçalho, capa, metadados, progresso, controles, volume e barra ficam nessa ordem, sem interseção. Vale nas três identidades. | e2e — `e2e/spotify-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Capa protagonista: a capa é quadrada (tolerância de 1 px), tem no mínimo 160 px de lado nas viewports em paisagem e no mínimo 40% da largura do conjunto em 667 × 375, é a maior caixa do painel, mostra a imagem inteira (`object-fit: cover` sobre a imagem 1:1, sem nenhum elemento por cima) e tem `border-radius` de no máximo 8 px. | e2e — `e2e/spotify-cabine-v2.spec.ts` |
| CA3 | Progresso vivo: `livePosition` devolve `progressMs + (agora − fetchedAt)` tocando, limitado a `[0, durationMs]`, e `progressMs` pausado, sem dividir por zero com duração 0. No painel, com o relógio da página avançando 3 s tocando, o tempo decorrido avança 3 s e a largura do preenchimento corresponde a `posição / duração` (tolerância de 1%); pausado, nada muda; uma resposta nova do Spotify recoloca a posição informada; fora do painel atual, com a aba oculta ou no modo noturno, o relógio local não roda. | unitário — `src/lib/spotify/progress.test.ts` (novo); e2e — `e2e/spotify-cabine-v2.spec.ts` (`page.clock`) |
| CA4 | Controles circulares: Aleatório, Faixa anterior, Tocar/Pausar, Próxima faixa e Repetir ficam nessa ordem numa fileira, sem texto visível, com ícone `aria-hidden` e o nome acessível de hoje; o principal tem no mínimo 56 × 56 px (64 × 64 px no `ambient`), `border-radius` de 50% e fundo igual ao `--v2-accent`; os secundários, no mínimo 44 × 44 px e circulares; os ligados (`aria-pressed="true"`) têm fundo igual ao `--v2-accent`. Nenhum se sobrepõe a outro nem aos controles do shell. | unitário — `src/components/spotify/spotify-panel.test.tsx`; e2e — `e2e/spotify-cabine-v2.spec.ts` |
| CA5 | Volume conforme capacidade: com `supportsVolume`, "Diminuir volume" e "Aumentar volume" com 44 × 44 px, o medidor com a fração do volume e "NN%" visível; com 0% ou 100%, o botão do limite desabilitado; sem `supportsVolume`, os dois desabilitados e "Volume indisponível". Os passos enviados continuam os de hoje. | unitário — `spotify-panel.test.tsx`; e2e — `e2e/spotify-cabine-v2.spec.ts` e `e2e/spotify.spec.ts` (sem mudar a expectativa) |
| CA6 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e nos dois piores casos da composição, o painel tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, os controles ficam inteiros dentro do painel e nenhum aviso se sobrepõe a um botão. | e2e — `e2e/spotify-cabine-v2.spec.ts` |
| CA7 | Expressão por identidade, pelo estilo computado: no `precision`, o módulo da capa tem `border-width` de 1 px e fundo igual ao `--v2-surface`, e os secundários têm contorno de 1 px sem fundo; no `ambient`, o player não tem fundo nem borda e o principal tem 64 px; no `cockpit`, o player tem `border-radius` de 18 px e os secundários fundo igual ao `--v2-control`. A árvore de acessibilidade do painel (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/spotify-cabine-v2.spec.ts` |
| CA8 | Estados e regras preservados, nas 3 identidades: os comandos com os mesmos efeitos no fake do Spotify; desconectado, autorização expirada, sessão expirada, não configurado, indisponível, restrito, limite e nada tocando com as mensagens e ações de hoje; o bloqueio por 429; os avisos de comando; os diálogos abrem, tocam, transferem e fecham como hoje. Controles, links e botões têm anel de foco de 3 px no `--v2-focus` pelo teclado. | e2e — `e2e/spotify-cabine-v2.spec.ts` e `e2e/spotify.spec.ts` |
| CA9 | Diálogos no v2: fundo `--v2-canvas`, fio `--v2-border`, botões com 44 px de alvo, só a lista rola, contidos em 667 × 375, 390 × 844 e 1440 × 900, nas três identidades; foco, Escape, retorno de foco e isolamento de gestos iguais. | e2e — `e2e/spotify-cabine-v2.spec.ts` e `e2e/spotify.spec.ts` (SPEC-40 CA11) |
| CA10 | Só tokens v2: `spotify-panel.tsx`, `spotify-library-dialog.tsx` e os componentes novos de `src/components/spotify/` não usam utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `text-accent`, `bg-primary`, `bg-muted`, `bg-card`, `border-border`, `rounded-base`, `outline-ring` e afins) e passam `palette="v2"` ao `SourceStatus`. O verde do logo (`#1DB954`) é a única cor literal. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir a pasta `src/components/spotify/` inteira, no lugar da linha que só liberava `spotify-settings-section.tsx` (a seção de `/settings` já está no v2 e não muda). | unitário — `src/app/globals.test.ts`; manual — no diff |
| CA11 | Sem movimento: nenhum elemento dentro do painel nem dos diálogos tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/spotify-cabine-v2.spec.ts` (estilo computado) |
| CA12 | Contraste: todo texto usa `--v2-foreground`, `--v2-muted`, `--v2-accent` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface` ou `--v2-surface-raised`, `--v2-foreground` sobre `--v2-control` e `--v2-on-accent` sobre `--v2-accent`, pares já testados em `src/app/globals.test.ts`. Barras, medidor e contornos decorativos usam `--v2-accent` e `--v2-border`. Nenhum token novo. | manual — leitura do diff; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA13 | O que já funciona continua: os e2e atuais do Spotify (`e2e/spotify.spec.ts`), do modo noturno, do carrossel, do shell e dos painéis já migrados passam. Nos testes atuais, só mudam linhas que citam classes do Cabine atual, o texto visível dos botões que viram ícones (o nome acessível não muda) ou a geometria antiga. Os unitários de `src/lib/spotify/` passam sem mudança, além dos casos novos. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes |
| CA14 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Spotify (Cabine v2)", com a composição, a capa, os metadados, o progresso vivo, os controles, o volume, os estados, os diálogos, a tabela de expressão por identidade, a decisão sobre a ambientação, o movimento e o contraste. A "Shell do carrossel" passa a citar Spotify entre os painéis migrados, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR |
| CA15 | O usuário aprova a estética do painel Spotify e dos diálogos nas três identidades e nos dois temas, pelas capturas `spotify`, `spotify-playlists` e `spotify-dispositivos`. | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais:** faixa com título e artistas longos, dispositivo com nome longo e sem capa — CA2 e CA6; relógio do aparelho adiantado ou atrasado (a posição usa só a diferença entre `agora` e o `fetchedAt` do próprio aparelho) e resposta atrasada que traz uma posição anterior — CA3; sessão ausente — CA8 (as rotas continuam chamando `requireSession()`, sem mudança); duplo toque nos controles — continua coberto pela trava e pelos e2e da SPEC-40.

## Fora de escopo
- O interior do Mapa Windy (#71), o Login e o modo noturno (#72).
- Seek, slider de volume, fila, favoritos, menu "…", criação de playlist e estatísticas de audição.
- Playlists com miniatura dentro do painel: a rota de playlists não traz imagens e o painel não tem altura para uma faixa em 667 × 375; elas continuam no diálogo.
- Ambientação pela cor da capa (avaliada acima e não adotada).
- A seção do Spotify em `/settings`, que já está no v2 desde a #64.
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/spotify/spotify-panel.tsx`: nova composição (grade com áreas nomeadas e `container-type: size`), cabeçalho com estado, metadados, controles circulares, volume, barra de baixo e bloco sem reprodução. `runCommand`, a trava, os avisos, `canOpenLibrary`, `activeDeviceId` e `lostAuthorization` não mudam.
- `src/components/spotify/spotify-progress.tsx` (novo): a barra e os tempos, com o relógio local de 1 s ligado só tocando e com o painel ativo (usa `usePanelScope` e a visibilidade da aba).
- `src/components/spotify/player-icons.tsx` (novo): ícones de aleatório, anterior, tocar, pausar, próxima, repetir (com o "1"), volume menos/mais, playlists, dispositivos e nota musical.
- `src/components/spotify/spotify-library-dialog.tsx`: classes v2, mesma lógica.
- `src/lib/spotify/progress.ts` (novo): `livePosition` pura.
- `src/lib/cabine-v2/classes.ts`: as classes v2 do Spotify que se repetem (módulo da capa, player, principal, secundário, ligado, botões da barra, bloco sem reprodução, diálogo), ao lado das dos outros painéis.
- `src/app/globals.css`: só se faltar alguma variante (as de identidade já existem).
- `src/app/globals.test.ts`: `V2_ALLOWED` com a pasta `src/components/spotify/`.
- Testes: `e2e/spotify-cabine-v2.spec.ts` (novo); `e2e/telas/spotify.spec.ts` (reescrito); `spotify-panel.test.tsx` e `progress.test.ts` (casos novos); `e2e/spotify.spec.ts` só onde cita classes v1, texto visível dos botões ou geometria antiga.
- `docs/design.md`: a subseção do CA14.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `livePosition(progressMs: number, durationMs: number, fetchedAt: number | undefined, now: number, playing: boolean): number`, em ms, de 0 a `durationMs`.
- `SpotifyProgress({ progressMs, durationMs, fetchedAt, playing })`.
- `SpotifyPanel` e `SpotifyLibraryDialog`: as mesmas props de hoje.

**Decisões:**
- **Progresso pela posição do Spotify mais o tempo local:** a barra anda a cada segundo entre as buscas de 5 s e é corrigida a cada resposta. Usar só a diferença `agora − fetchedAt` medida no próprio aparelho evita depender do relógio do servidor. Alternativa descartada: animar a largura com `transition` de 5 s, que fica errada ao pausar, trocar de faixa ou receber resposta atrasada.
- **Controles só com ícone:** o F8 em M6 e os três mockups pedem controles icônicos circulares, e os botões já têm nomes acessíveis próprios (`aria-label`) desde a SPEC-39; o `title` dá a dica no mouse. É diferente da Produtividade, onde "Reiniciar" e "Dispensar" precisavam de texto.
- **Volume com −/+ e medidor, sem slider:** cada passo é um comando com trava e sujeito ao 429; um slider arrastável dispararia vários comandos ou exigiria um debounce novo. O medidor dá a leitura visual dos mockups.
- **Playlists e dispositivos continuam em diálogo**, agora no v2.
- **Ambientação não adotada** (motivo acima).
- **Ícones próprios em SVG**, sem biblioteca nova, como na Produtividade.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-p0nold` para commits e push, em vez de `feat/66-painel-spotify-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Tailwind CSS 4 (variantes por atributo, consultas de contêiner) e `<dialog>` nativo: já usados no `src/app/globals.css`, nos painéis migrados e no diálogo atual.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`): já usados em `e2e/productivity-cabine-v2.spec.ts`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `progress.test.ts`: `livePosition` tocando, pausado, além da duração, `fetchedAt` ausente e duração 0 (CA3);
  - `spotify-panel.test.tsx`: controles sem texto visível com os nomes acessíveis, ícones `aria-hidden`, ligados, volume e "Volume indisponível", estado "Tocando"/"Pausado", `palette="v2"` (CA4, CA5, CA8);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 (CA10).
- **Ponta a ponta (`make e2e`):**
  - `e2e/spotify-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), capa (CA2), progresso (CA3), controles (CA4), volume (CA5), rolagem e colisão (CA6), expressão e árvore de acessibilidade (CA7), estados e foco (CA8), diálogos (CA9) e movimento (CA11);
  - os e2e atuais (CA13).
  - O estado do player vem do fake do Spotify (`setFakeSpotifyState`), como hoje, e o relógio da página é controlado por `page.clock`.
- **Capturas (`make screenshots`):** `e2e/telas/spotify.spec.ts`, com os estados das telas `spotify`, `spotify-playlists` e `spotify-dispositivos`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375:** o player tem cerca de 323 px para cabeçalho (24), título em duas linhas (cerca de 52), artistas e álbum (36), progresso (28), controles (56), volume (44) e barra de baixo (44), com os espaços. Se não couber, cedem primeiro os espaços internos e o álbum (escondido só visualmente); nada fica abaixo de 44 px.
- **Capa vinda do CDN do Spotify:** a imagem continua num `<img>` simples, como hoje; o `next/image` não entra para não mexer em domínios permitidos.
- **Relógio local e economia:** o intervalo de 1 s só existe tocando com o painel atual; o teste do CA3 confere que ele para fora do painel e no modo noturno.
- **Portão estético:** obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: implementação: deitado, os avisos (retorno do OAuth, falha de comando e limite) ficam acima da capa, na coluna dela, e não acima dos metadados, porque a altura de 667 × 375 não comporta título em duas linhas, controles, volume e avisos no player; a capa encolhe para caber e continua com no mínimo 160 px. O `SourceStatus` sai da barra de baixo e vai para baixo da capa (deitado) ou do player (em pé), para "Playlists" e "Dispositivos" caberem numa linha só. No pior caso (a), a falha de comando é a genérica ("Não foi possível confirmar o comando…"): uma recusa de autorização do Spotify já troca o painel pelo bloco "Reconectar Spotify", sem player. O fake do Spotify do e2e ganhou título, artistas e capa configuráveis para os piores casos.
