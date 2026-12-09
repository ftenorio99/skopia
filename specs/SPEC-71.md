# SPEC-71: Painel Mapa Windy sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): mapa protagonista com moldura discreta e zona de navegação preservada

**Issue:** #71 · **PRD:** F9, F17 (item 36 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 o shell, e os painéis Hoje (#65, PR #76), Agenda (#69, PR #77), Tarefas (#70, PR #78), Clima (#67, PR #79), Produtividade (#68, PR #80) e Spotify (#66, PR #81) já migraram por dentro, com as variantes `precision:`, `ambient:` e `cockpit:` do Tailwind e as classes de `src/lib/cabine-v2/classes.ts`. O painel Mapa Windy (SPEC-41) é o último painel do carrossel ainda no Cabine atual por dentro: `GHOST_LINK_CLASS`, `text-muted-foreground`, `text-destructive`, `rounded-base border-border bg-card`, a barra de ações no topo com um `pr-28` que reservava o espaço da engrenagem do shell antigo e nenhum nome do local visível. A descrição do F9 em M6 e a linha "Windy" da DESIGN-SKOPIA-002 pedem mapa protagonista, moldura discreta e zona de navegação preservada, com o escudo de interação como candidato de UX a validar, mantendo embed oficial, atribuição, sandbox, desmontagem fora de foco, noturno e aba oculta, timeout e retry, e sem prometer controle de camadas ou mapa customizado.

## Objetivo
O painel Mapa Windy passa a ser desenhado só com os tokens do Cabine v2, nas três identidades e nos dois temas: o mapa ocupa quase todo o painel dentro de uma moldura discreta por identidade, nada fica por cima do mapa (marca e link do Windy livres), e uma barra de baixo com o local, o estado e as ações funciona também como zona de navegação por swipe. O embed, a segurança e o ciclo de vida da SPEC-41 ficam como estão.

## Comportamento esperado

### O que não muda
- **Embed e segurança (SPEC-41, A1):** o `<iframe>` oficial de `https://embed.windy.com/embed.html` (ou o Windy falso em loopback no teste controlado), a URL montada por `buildWindyEmbedUrl` (`lat`, `lon`, `detailLat`, `detailLon`, `overlay=wind`, `product=ecmwf`, `level=surface`, `zoom=8`, `type=map`), o link de `buildWindyExternalUrl`, `title="Mapa meteorológico Windy"`, `referrerPolicy="no-referrer"`, `sandbox` (`WINDY_IFRAME_SANDBOX`) e o `frame-src` do `next.config.ts`. `src/lib/windy/config.ts` não muda.
- **Ciclo de vida (SPEC-41, A2):** o `<iframe>` só é montado com o painel ativo, fora do modo noturno e com a aba visível, e é desmontado ao sair de qualquer uma dessas condições; a chave de montagem muda com "Tentar novamente" e com as coordenadas; o timeout de 15 s (`WINDY_LOAD_TIMEOUT_MS`), o descarte de eventos de montagens anteriores e o `onLoad` que encerra o aviso de demora continuam iguais. Sem polling nem retentativa automática.
- **Controles nativos:** arrastar, dar zoom e trocar de camada continuam só dentro do `<iframe>`, pelos controles do próprio Windy. O skopia não ganha controle de camada, linha do tempo, legenda, zoom, busca nem dados meteorológicos ao lado do mapa, mesmo que os mockups mostrem.
- **Textos e nomes acessíveis:** "Mapa Windy" (`region` e `h2` oculto), "Carregando mapa do Windy…" (`role="status"`), "O mapa do Windy demorou para responder." (`role="alert"`), "Tentar novamente", "Abrir no Windy" (`target="_blank"`, `rel="noopener noreferrer"`), "Local do clima não configurado." e "Configurar" (`/settings`).
- **Painel no carrossel:** id `windy`, título "Mapa Windy", registro em `buildPanelRegistry`, ordem, ocultação e painel inicial em `/settings`.

### Composição (igual nas três identidades)
- **Uma coluna, em qualquer orientação** (667 × 375, 844 × 390, 390 × 844, 1280 × 800 e 1440 × 900): a **moldura do mapa** ocupa toda a largura do painel e a altura que sobra, e a **barra de baixo** fica abaixo dela, com 8 px de espaço entre as duas. Sem limite de largura ou altura do conjunto: o mapa cresce com a tela, ao contrário dos outros painéis, que se limitam a 1152 × 416 px.
- **Mapa protagonista:** a área do `<iframe>` tem no mínimo 90% da largura e 75% da altura da área útil do painel (a área dentro do `PANEL_FRAME_CLASS`) em todas as viewports, e é a maior caixa do painel.
- **Nada sobre o mapa:** nenhum elemento do painel (estado, mensagem, ações, decoração) fica por cima da área do `<iframe>`. As mensagens de carregamento e de demora ficam na barra de baixo, e não num aviso centrado sobre o mapa, para que um mapa que carregue depois do timeout apareça inteiro e a marca e o link clicável do Windy, que ficam dentro do embed, nunca sejam cobertos.
- **Moldura do mapa** (`div` com `overflow: hidden`, não interativa): fundo `--v2-surface` (o que aparece antes do `onLoad` e com o `<iframe>` desmontado), com o `<iframe>` ocupando toda a área interna, sem borda própria, com o raio da moldura menos o recuo interno. Sem o `<iframe>` montado (painel fora de foco, modo noturno ou aba oculta), a moldura fica vazia, como hoje.
- **Barra de baixo** (mínimo de 44 px de altura), da esquerda para a direita:
  - **local:** um alfinete decorativo de 16 px (`aria-hidden`, traço em `--v2-accent`) e o nome salvo (12 px, Atkinson 600, `--v2-muted`, uma linha, truncado com reticências e texto inteiro no `title`). Este texto é novo: hoje o painel não mostra o local;
  - **estado:** "Carregando mapa do Windy…" (12 px, `--v2-muted`, `role="status"`) durante o carregamento; "O mapa do Windy demorou para responder." (12 px, `--v2-danger`, `role="alert"`) depois do timeout; nada depois do `onLoad`. A mensagem pode quebrar em duas linhas;
  - **ações**, alinhadas à direita: "Tentar novamente" e "Abrir no Windy" com o `V2_GHOST_LINK_CLASS` (alvo de 44 × 44 px, foco no `V2_FOCUS_CLASS`), sempre visíveis no estado configurado, como hoje. As ações nunca são cortadas nem quebram por dentro (`whitespace-nowrap`).

  Em retrato e quando falta largura, a barra quebra: local e estado na primeira linha, ações na segunda, alinhadas à direita. O antigo `pr-28 portrait:pr-0` sai: no shell v2 a engrenagem fica na barra de cima, fora do painel.
- **Sem local salvo:** um bloco centrado no painel, com o desenho de vazio da identidade (o mesmo `WEATHER_EMPTY_CLASS` do Clima, tabela abaixo): um ícone de mapa dobrado de 32 px decorativo (`aria-hidden`, traço em `--v2-muted`), "Local do clima não configurado." (14 px, `--v2-foreground`), uma linha de apoio nova, "Escolha a cidade em Configurações." (12 px, `--v2-muted`), e o link "Configurar" com o `AGENDA_CONTROL_CLASS` (alvo de 44 px, fundo `--v2-control`, texto 14 px em `--v2-foreground`). Sem `<iframe>` e sem barra de baixo, como hoje.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, no estado `padrao` e no pior caso: local com 40 caracteres (o limite), aviso de demora visível e as duas ações.

### Zona de navegação preservada
- Toques dentro do `<iframe>` não chegam ao carrossel (o navegador entrega os eventos ao documento do embed), então o swipe sobre o mapa continua mexendo no mapa, como na SPEC-41.
- A navegação entre painéis fica garantida por: a barra de cima do shell (setas e indicadores de 44 px, #64), que o painel não cobre; e a **barra de baixo**, que ocupa toda a largura do painel com no mínimo 44 px de altura: um swipe horizontal que começa nela, fora das ações, troca de painel pelo `touch` do carrossel, sem código novo de gesto.
- **Escudo de interação: avaliado e não adotado nesta spec.** Um escudo transparente sobre o mapa ("Toque para mexer no mapa") deixaria o swipe livre em todo o painel, mas cobriria a marca e o link do Windy até o primeiro toque (os termos do widget pedem o logo presente e clicável), somaria um toque a cada visita e um estado novo de "mapa travado/destravado" a testar. Com a barra de baixo como zona de swipe, o ganho não compensa agora. Fica como candidato para a homologação física (#53): se no iPhone 8 o swipe pela barra se mostrar insuficiente, o escudo vira uma issue própria.

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam. Nenhum deles fica sobre a área do `<iframe>`.

| Elemento | `precision` (instrumento e separadores) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Moldura do mapa | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card` (5 px), recuo interno de 4 px, com quatro cantoneiras decorativas de 10 × 10 px e traço de 2 px em `--v2-accent` dentro do recuo, nos cantos | sem fio nem recuo, raio `--v2-radius-card` (24 px): o mapa se apoia direto na atmosfera | cartão: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card` (18 px), recuo interno de 6 px |
| Local | caixa alta, Atkinson Mono, espaçamento de 0,12em | caixa normal ("Brasília") | caixa alta, espaçamento de 0,08em |
| Barra de baixo | fio superior de 1 px em `--v2-border` sobre a largura toda | sem fundo nem fio | sem fundo nem fio |
| Bloco sem local | contorno tracejado de 1 px em `--v2-border`, raio `--v2-radius-card` | `--v2-surface`, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |

Os mockups `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/windy.png` são inspiração, não contrato literal: o mapa grande com moldura e a barra embaixo vêm deles; seletor de camadas, linha do tempo, legenda, botões de zoom e localização, coluna de dados (temperatura, vento, umidade, pressão, próximas horas, alerta, precipitação) e o nome "SKOPIA WINDY" ficam fora, porque dependem de controle do mapa que o embed gratuito não expõe ou de dados que o skopia não busca para este painel.

### Movimento
- Nada se move no painel: sem `animation` nem `transition` nos elementos do painel Mapa Windy. O que se move dentro do mapa é do Windy.

## Telas

### mapa-windy
**Rota:** / (painel Mapa Windy, 7º do carrossel)

**O que aparece:**
- O mapa do Windy grande, dentro da moldura da identidade, e a barra de baixo com o local, o estado e as ações.
- O shell da #64 em volta (barra, indicadores e fundo atmosférico), sem mudança.
- A expressão da identidade ativa: módulo-instrumento com cantoneiras no `precision`, mapa solto sobre a atmosfera no `ambient`, cartão editorial no `cockpit`.

**Ações:**
- Arrastar, tocar e dar zoom dentro do mapa → operam o mapa do Windy.
- Swipe horizontal na barra de baixo, setas e indicadores do shell, ou `←`/`→` fora do `<iframe>` → trocam de painel e desmontam o `<iframe>`.
- "Tentar novamente" → remonta o `<iframe>` e reinicia o timeout de 15 s.
- "Abrir no Windy" → abre `https://www.windy.com/<lat>/<lon>` em nova aba.
- "Configurar" (sem local) → `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | local Brasília, Windy falso respondendo 200 e o usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador`, como nas SPEC-67 e SPEC-70 | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| carregando | Windy falso travado (`hang`), antes dos 15 s: "Carregando mapa do Windy…" na barra e a moldura vazia | sim |
| erro | Windy falso travado e o relógio avançado 15 s: "O mapa do Windy demorou para responder." com "Tentar novamente" e "Abrir no Windy" | sim |
| maximo | como `paisagem`, com local de 40 caracteres e o aviso de demora (pior caso) | sim |
| vazio | sem local salvo: o bloco "Local do clima não configurado." com "Configurar" | sim |

As capturas `mapa-windy` passam a ser geradas com os estados acima pelo `make screenshots` (`e2e/telas/mapa-windy.spec.ts`, reescrito nos moldes de `e2e/telas/clima.spec.ts`; `padrao`, `vazio` e `erro` continuam). Para a captura mostrar um mapa e não uma página lisa, a página do Windy falso (`e2e/fake-windy.ts`) ganha um fundo que lembra um mapa (gradientes e linhas em CSS, sem imagem nem rede), mantendo o texto "Windy Fake" e o link "Windy.com" que os testes atuais leem.

**Referência:** `docs/referencias/cabine-v2/mockups/precision/windy.png`, `ambient/windy.png` e `cockpit/windy.png`, como inspiração, e a DESIGN-SKOPIA-002 (linha "Windy").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Mapa protagonista: nas 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800) e nas 3 identidades, a caixa do `<iframe>` tem no mínimo 90% da largura e 75% da altura da área útil do painel, é a maior caixa do painel e fica acima da barra de baixo, sem interseção. | e2e — `e2e/windy-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Nada sobre o mapa: nenhum elemento do painel além do próprio `<iframe>` intersecta a caixa dele, e `document.elementFromPoint` no centro e nos quatro cantos do `<iframe>` (recuados 8 px, dentro do raio de 24 px do `ambient`) devolve o `<iframe>`, no carregamento, depois do `onLoad` e depois do timeout. | e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA3 | Embed e segurança preservados: o `<iframe>` mantém `title`, `sandbox`, `referrerPolicy` e a URL com os mesmos parâmetros; `src/lib/windy/config.ts` e o `frame-src` do `next.config.ts` não mudam. | unitário — `src/components/windy-map/windy-map-panel.test.tsx` e `src/lib/windy/config.test.ts` (sem mudar); manual — no diff |
| CA4 | Ciclo de vida preservado: montagem só com painel ativo, fora do noturno e com aba visível; desmontagem ao sair de cada condição; remontagem com "Tentar novamente" e com coordenadas novas; timeout de 15 s com aviso; `onLoad` depois do timeout encerra o aviso; eventos de montagens anteriores descartados. | unitário — `windy-map-panel.test.tsx` (casos atuais, só mudando linhas que citam classes v1); e2e — `e2e/windy-map.spec.ts` (sem mudar a expectativa) |
| CA5 | Barra de baixo: o local aparece visível com o nome salvo, numa linha, com reticências e o texto inteiro no `title` quando longo; "Carregando mapa do Windy…" (`role="status"`) no carregamento, "O mapa do Windy demorou para responder." (`role="alert"`, cor `--v2-danger`) depois do timeout e nenhuma das duas depois do `onLoad`; "Tentar novamente" e "Abrir no Windy" sempre visíveis no estado configurado, com caixa de no mínimo 44 × 44 px, sem sobrepor nada, e "Abrir no Windy" com `target="_blank"` e `rel="noopener noreferrer"`. | unitário — `windy-map-panel.test.tsx`; e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA6 | Zona de navegação: em 667 × 375 com toque emulado, um swipe horizontal que começa e termina na barra de baixo, fora das ações, leva ao painel vizinho (e desmonta o `<iframe>`); as setas e os indicadores do shell não intersectam o painel; as ações ficam inteiras dentro do painel e fora dos controles do shell. | e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA7 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e no pior caso (local de 40 caracteres, aviso de demora e as duas ações), o painel tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, a mensagem não se sobrepõe às ações nem vaza da própria caixa e o local longo termina em reticências. | e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA8 | Expressão por identidade, pelo estilo computado: no `precision`, a moldura tem `border-width` de 1 px, `background-color` igual ao `--v2-surface`, as quatro cantoneiras visíveis e fora da caixa do `<iframe>`, e o local em caixa alta. No `ambient`, a moldura não tem borda nem recuo e tem `border-radius` de 24 px, e as cantoneiras ficam escondidas. No `cockpit`, a moldura tem `border-radius` de 18 px e borda de 1 px. A árvore de acessibilidade do painel (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA9 | Sem local, nas 3 identidades: "Local do clima não configurado.", "Escolha a cidade em Configurações." e "Configurar" para `/settings`, com alvo de no mínimo 44 px e anel de foco de 3 px no `--v2-focus` pelo teclado, sem `<iframe>` e sem chamada ao Windy falso. "Tentar novamente" e "Abrir no Windy" também têm o anel de foco v2 pelo teclado. | unitário — `windy-map-panel.test.tsx`; e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA10 | Texto malicioso é exibido como texto: com o local `<img src=x onerror=alert(1)>`, o nome aparece literal na barra de baixo, nas três identidades, sem `img` criado no painel nem `dialog` disparado. | e2e — `e2e/windy-cabine-v2.spec.ts` |
| CA11 | Só tokens v2 no painel: `src/components/windy-map/windy-map-panel.tsx` não usa utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `bg-card`, `border-border`, `rounded-base`, `rounded-card`, `outline-ring` e afins) nem o `GHOST_LINK_CLASS`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir `src/components/windy-map/`. `src/app/ghost-link.ts` não muda. | unitário — `src/app/globals.test.ts` (lista atualizada e varredura dos utilitários v1 na pasta); manual — no diff |
| CA12 | Sem movimento: nenhum elemento do painel fora do `<iframe>` tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/windy-cabine-v2.spec.ts` (estilo computado) |
| CA13 | Contraste: todo texto do painel usa `--v2-foreground`, `--v2-muted` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere` ou `--v2-surface`, e só `--v2-foreground` sobre `--v2-control`, pares já testados com ≥ 4,5:1 em `src/app/globals.test.ts`. O alfinete e as cantoneiras em `--v2-accent` e o ícone do vazio em `--v2-muted` são decorativos. Nenhum token novo. | manual — leitura do diff, conferindo cada classe de cor contra a lista; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA14 | O que já funciona continua: os e2e atuais do Windy (`e2e/windy-map.spec.ts`), do carrossel, do shell, do modo noturno, das preferências e dos painéis já migrados passam. Nos testes atuais, só mudam linhas que citam classes do Cabine atual. Os unitários de `src/lib/windy/` passam sem mudança. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes |
| CA15 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Mapa Windy (Cabine v2)", sem reformatar o resto. Ela traz a composição, a regra de nada sobre o mapa, a barra de baixo, a zona de navegação e a decisão sobre o escudo, o estado sem local, a tabela de expressão por identidade, a ausência de movimento e o contraste. A "Shell do carrossel" passa a citar o Mapa Windy entre os painéis migrados (e deixa de dizer que ele continua no Cabine atual) e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR |
| CA16 | O usuário aprova a estética do painel Mapa Windy nas três identidades e nos dois temas, pelas capturas `mapa-windy` (inclusive `paisagem*`, `carregando`, `erro`, `maximo` e `vazio`). | manual — aprovação do usuário no PR (portão estético do PRD) |
| CA17 | Com o embed real, a marca e o link clicável do Windy aparecem inteiros dentro da moldura nas três identidades (o raio de 24 px do `ambient` não corta o logo). | manual — navegador real contra `https://embed.windy.com/embed.html`, pelo usuário, antes do merge ou na homologação #53 |

**Casos adversariais:** texto malicioso no nome do local — CA10; nome no limite de 40 caracteres — CA5 e CA7; sessão ausente — a rota `/` continua protegida pelo `src/proxy.ts` (SPEC-6), sem mudança; ID de outro usuário, duplo envio e limite — não se aplicam: o painel não chama API do skopia nem grava dados.

## Fora de escopo
- O interior dos outros painéis, o Login e o modo noturno (#72).
- Escudo de interação sobre o mapa: avaliado e não adotado (ver "Zona de navegação preservada"); pode virar issue depois da #53.
- Controles próprios de camada, linha do tempo, legenda, zoom, localização, tela cheia ou busca: o embed gratuito não expõe API para isso, e o PRD veda prometer sem comprovar API e licença.
- Coluna de dados ao lado do mapa (temperatura, vento, umidade, pressão, próximas horas, alertas, precipitação): é o papel do painel Clima e pediria dados novos.
- Trocar a camada inicial (`wind`), o produto (`ecmwf`) ou o zoom do embed.
- Mudanças em `src/lib/windy/config.ts`, no `next.config.ts`, no shell, nos indicadores ou no fundo atmosférico.
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/windy-map/windy-map-panel.tsx`: nova composição (coluna com a moldura `flex-1` e a barra de baixo), moldura por identidade com as cantoneiras decorativas, barra de baixo com o local, o estado e as ações em `V2_GHOST_LINK_CLASS`, bloco sem local em `WEATHER_EMPTY_CLASS` com `AGENDA_CONTROL_CLASS`. O `WindyIframeInstance` (timer, `onLoad`, chave de montagem) e o `WindyMapPanel` (escopo, noturno, `visibilitychange`) mantêm a lógica; o estado de carregamento sobe para a barra de baixo, que passa a receber o `status` da instância.
- `src/components/windy-map/windy-icons.tsx` (novo): o alfinete e o mapa dobrado, SVG de traço com `currentColor`, sempre `aria-hidden`.
- `src/lib/cabine-v2/classes.ts`: as classes v2 do Windy que se repetem (moldura, cantoneira, barra de baixo, local), ao lado das dos outros painéis, reaproveitando `WEATHER_LABEL_CLASS` no local se couber. As classes existentes não mudam.
- `src/app/globals.css`: nada novo esperado (as variantes e os tokens já existem).
- Testes: `e2e/windy-cabine-v2.spec.ts` (novo); `e2e/telas/mapa-windy.spec.ts` (reescrito); `e2e/fake-windy.ts` (fundo de mapa em CSS); `src/components/windy-map/windy-map-panel.test.tsx` (local visível, estado na barra, linha de apoio do vazio, classes v2); `src/app/globals.test.ts` (`V2_ALLOWED` e a varredura do CA11); `e2e/windy-map.spec.ts` só onde citar classes v1.
- `docs/design.md`: a subseção do CA15.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `WindyMapPanel({ location, embedBaseUrl, nightModeActive })`: as mesmas props de hoje.
- `WINDY_LOAD_TIMEOUT_MS` e `WINDY_IFRAME_SANDBOX`: sem mudança.

**Decisões:**
- O mapa ocupa toda a largura e a altura que sobra, sem o limite de 1152 × 416 px dos outros painéis: num mapa, cada pixel a mais é área útil, e o F9 pede o mapa como protagonista. Alternativa descartada: mapa ao lado de uma coluna de dados, como nos mockups, que encolheria o mapa e duplicaria o Clima.
- Nada fica sobre o mapa, e o estado sai do topo para a barra de baixo: preserva a marca e o link do Windy (exigência dos termos do widget, SPEC-41 A5) e não esconde um mapa que carregue depois do timeout. Alternativa descartada: aviso de carregamento e de demora centrado sobre a moldura.
- Zona de navegação pela barra de baixo e pela barra do shell, sem escudo de interação: o swipe pela barra já funciona com o `touch` atual do carrossel, sem estado novo nem toque a mais, e o logo do Windy fica sempre clicável. Alternativa descartada (por ora): escudo transparente sobre o mapa até o primeiro toque, candidato para a homologação física.
- Moldura discreta por identidade só com tokens: cantoneiras de instrumento no `precision`, mapa direto na atmosfera no `ambient`, cartão no `cockpit`. As cantoneiras ficam no recuo de 4 px, fora do mapa.
- A expressão por identidade vem só de tokens `--v2-*` e das variantes de `data-identity`, sobre o mesmo componente, e as classes repetidas ficam em `src/lib/cabine-v2/classes.ts`. Alternativa descartada: um componente por identidade.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-mtmai2` para commits e push, em vez de `feat/71-painel-windy-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Tailwind CSS 4 (variantes por atributo, consultas de contêiner): já usados no `src/app/globals.css` e nos painéis já migrados.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`, toque emulado com `hasTouch`): já usados em `e2e/weather-cabine-v2.spec.ts`, `e2e/carousel.spec.ts` e `e2e/windy-map.spec.ts`.
- Termos de Uso do Windy, seção do widget embutido (logo presente e clicável): citados na SPEC-41.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `windy-map-panel.test.tsx`: local visível com `title`, estado de carregamento e de demora na barra de baixo, ações sempre presentes, bloco sem local com a linha de apoio e o link, os casos atuais de ciclo de vida (CA3, CA4, CA5, CA9);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 em `src/components/windy-map/` (CA11).
- **Ponta a ponta (`make e2e`):**
  - `e2e/windy-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): mapa protagonista (CA1), nada sobre o mapa (CA2), barra de baixo (CA5), swipe pela barra (CA6), rolagem e colisão no pior caso (CA7), expressão e árvore de acessibilidade (CA8), vazio e foco (CA9), texto malicioso (CA10) e movimento (CA12);
  - os e2e atuais (CA4, CA14).
  - Os testes usam o Windy falso (`e2e/windy.ts`), `setPreferences` com `identity`, `theme` e `weatherLocation` e `page.clock` para o timeout.
- **Capturas (`make screenshots`):** `e2e/telas/mapa-windy.spec.ts`, com os estados da tela `mapa-windy`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375:** a área útil do painel tem cerca de 323 px; a barra de baixo com ações, 44 px, e o espaço, 8 px, deixam cerca de 270 px para o mapa (84%), acima dos 75% do CA1. Em retrato, a barra pode ir a duas linhas (cerca de 96 px) numa área de cerca de 760 px.
- **Raio de 24 px no `ambient`:** pode cortar a ponta do logo ou de um controle do Windy se eles ficarem colados no canto do embed; se a CA17 mostrar corte, o raio da moldura do `ambient` cai para `--v2-radius-control` (16 px) ou a moldura ganha recuo de 4 px.
- **Swipe só pela barra:** no iPhone 8, a barra de 44 px pode parecer pouca área de swipe; a homologação #53 decide se o escudo de interação vira issue.
- **Portão estético:** é obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: aprovada. Implementação: no CA2, os cantos do `<iframe>` são checados recuados 8 px, porque o raio de 24 px da moldura do `ambient` recorta o ponto a 4 px do canto.
