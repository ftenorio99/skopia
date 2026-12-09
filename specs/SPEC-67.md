# SPEC-67: Painel Clima sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`): condição atual protagonista, iconografia meteorológica especializada e previsão de 5 dias com barras de amplitude térmica em escala comum

**Issue:** #67 · **PRD:** F5, F17 (item 32 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 painel a painel. A #63 criou os tokens e as três identidades, a #64 o shell, a #65 (PR #76) o painel Hoje, com as variantes `precision:`, `ambient:` e `cockpit:` do Tailwind e a prop `palette` do `SourceStatus`, a #69 (PR #77) a Agenda, com os controles de 44 px, e a #70 (PR #78) Tarefas, com o resumo na fonte display e os módulos por identidade de `src/lib/cabine-v2/classes.ts`. O painel Clima (SPEC-24) continua no Cabine atual por dentro: cores v1, `GHOST_LINK_CLASS`, ícones de contorno de um traço só, a condição atual sem nome visível e os 5 dias como colunas com a máxima e a mínima empilhadas, sem nenhuma noção de amplitude. A descrição do F5 em M6 e a linha "Clima" da DESIGN-SKOPIA-002 pedem condição atual protagonista, ícones meteorológicos especializados e cinco dias com barras de amplitude em escala comum e números mín/máx explícitos, com curvas horárias só se os dados já existirem, sem inventar métricas.

## Objetivo
O painel Clima passa a ser desenhado só com os tokens do Cabine v2, nas três identidades e nos dois temas, com a condição atual em destaque (temperatura na fonte display, ícone especializado, nome da condição, mínima e máxima do dia), um conjunto novo de ícones meteorológicos em dois tons e a previsão de 5 dias em linhas com barras de amplitude numa escala comum aos 5 dias, mantendo os mesmos dados, regras e estados de hoje.

## Comportamento esperado

### O que não muda
- **Dados e regras:** a busca `GET /api/weather` pela fonte `getWeatherSource(location)` (cache por local, `refreshPolicies`, busca só com o Clima ou o Hoje visível), a resposta `WeatherResponse` (temperatura e condição atuais, mínima e máxima de hoje e 5 dias com condição, mínima e máxima, que podem ser `null`), o mapa WMO → condição de `conditionFromWmo` e os nomes de `CONDITION_LABELS`. Nenhum campo novo é pedido ao Open-Meteo.
- **Textos e nomes acessíveis:** "Clima" (`region` e `h2` oculto), o nome do local, a temperatura atual ("28°"), "↓ 18°" e "↑ 30°" para a mínima e a máxima de hoje, "--°" para temperatura ausente, a lista "Previsão de 5 dias" com 5 itens, "Hoje" no primeiro e o dia da semana abreviado em caixa alta nos outros ("SEX."), o número do dia ("15"), o ícone com `role="img"` e o nome da condição ("Parcialmente nublado"), o "Atualizado…" do `SourceStatus` seguido de "· HH:MM" e as falhas de `describeWeatherFailure` (SPEC-24): "Sessão encerrada." com "Entrar" (`/login`); "O Open-Meteo não respondeu.", "Resposta inesperada do Open-Meteo." e "Não foi possível atualizar o clima." com "Tentar de novo"; "Local do clima não configurado." com "Configurar" (`/settings`); "Limite do Open-Meteo atingido." e "O local do clima mudou. Recarregue a página." sem ação.
- **Sem local salvo:** "Local do clima não configurado." e "Configurar", sem nenhuma chamada ao Open-Meteo.
- **Outros usos do clima:** o clima resumido do Hoje (`weather-summary.tsx`, já no v2 pela #65), o clima do modo noturno (`night-weather.tsx`, #72) e o `WeatherIcon` que os dois usam não mudam.
- **Sem acréscimos:** sem próximas horas, curva horária, precipitação, umidade, vento, pressão, índice UV, visibilidade, sensação térmica, nascer e pôr do sol, foto de fundo ou data por extenso, mesmo que os mockups mostrem. O skopia não busca esses dados hoje e o F5 veda inventá-los.

### Composição (igual nas três identidades)
- **Duas colunas em paisagem** (`orientation: landscape`: 667 × 375, 844 × 390, 1280 × 800 e 1440 × 900):
  - **módulo "agora"**, à esquerda: a condição atual (detalhe abaixo). Largura de 15 rem (240 px) a 20 rem (320 px), conforme o contêiner;
  - **previsão**, à direita: o rótulo "Previsão de 5 dias" e as 5 linhas dos dias;
  - **barra de baixo**, sob as duas colunas, alinhada à direita: a linha de estado (`SourceStatus palette="v2"`, "· HH:MM", a mensagem de falha e a ação), quebrando para uma segunda linha quando falta largura.

  O espaço entre as colunas é de 16 px (24 px no `ambient`). O conjunto fica centrado, com no máximo 1152 × 416 px, numa grade com áreas nomeadas e `container-type: size`, como Tarefas.
- **Empilhado em retrato** (`orientation: portrait`, 390 × 844): o módulo "agora", a previsão e a barra de baixo, até 640 px de altura.
- **Módulo "agora"** (`role="group"` com o nome "Agora", sem lista nem `role="status"`), de cima para baixo:
  - **local:** o nome salvo (12 px, Atkinson 600, `--v2-muted`, uma linha, truncado com reticências e texto inteiro no `title`);
  - **temperatura e ícone:** o ícone especializado da condição atual (56 px; 48 px em 667 × 375) à esquerda e a temperatura na fonte display da identidade (`font-v2-display`, `--v2-display-weight`, `--v2-display-tracking`), `tabular-nums`, altura de linha 1, entre 56 px e 112 px de `font-size` conforme o contêiner, em `--v2-foreground`. Temperatura de até 3 caracteres e sinal ("-12°") cabe sem quebrar;
  - **condição:** o nome da condição (`CONDITION_LABELS`, "Parcialmente nublado") em Atkinson 400, 16 px, `--v2-foreground`, uma linha. O ícone da condição atual continua com `role="img"` e o mesmo nome;
  - **mínima e máxima de hoje:** dois blocos lado a lado, cada um com o rótulo ("mín." e "máx.", 12 px, `--v2-muted`) acima do número ("↓ 18°" e "↑ 30°", Atkinson Mono 600, 16 px, `tabular-nums`, `--v2-foreground`). Os números ficam num elemento próprio, sem o rótulo, para o texto continuar "↓ 18°" e "↑ 30°".
- **Previsão de 5 dias:**
  - **rótulo:** "Previsão de 5 dias" (12 px, Atkinson 600, `--v2-muted`), num `p` `aria-hidden`, porque a lista já tem esse nome (`aria-label`);
  - **linha de cada dia** (`li`, mínimo de 40 px de altura, não interativa), da esquerda para a direita, com as colunas alinhadas entre as 5 linhas: o **dia** ("Hoje" ou "SEX.", 14 px, Atkinson 600, `--v2-foreground`) com o **número do dia** abaixo ("15", Atkinson Mono 400, 12 px, `--v2-muted`); o **ícone** especializado (28 px; 24 px em 667 × 375); a **mínima** ("18°", Atkinson Mono 400, 14 px, `--v2-muted`, alinhada à direita); a **barra de amplitude**; e a **máxima** ("30°", Atkinson Mono 600, 14 px, `--v2-foreground`). Antes da mínima e da máxima, "mínima" e "máxima" ficam em `span` só para leitor de tela (`sr-only`), num elemento separado do número;
  - **barra de amplitude** (decorativa, `aria-hidden`, porque os números ficam explícitos ao lado): uma trilha de 4 px de altura em `--v2-border`, com a largura que sobra na linha (mínimo de 64 px), e, sobre ela, o segmento do dia em `--v2-accent`, que vai da mínima à máxima do dia na **escala comum** (abaixo). O segmento tem no mínimo 6 px de largura (mínima igual à máxima);
  - **marcador da temperatura atual:** só na linha "Hoje", um ponto de 8 px em `--v2-foreground` com um anel de 2 px na cor de fundo da linha, na posição da temperatura atual na mesma escala, decorativo (`aria-hidden`) e sem texto;
  - **temperatura ausente:** se a mínima ou a máxima do dia vier `null`, o número ausente mostra "--°" e o dia fica só com a trilha, sem segmento. Se as duas vierem `null`, as duas mostram "--°".
- **Escala comum:** o menor valor entre as mínimas não nulas dos 5 dias e a temperatura atual é a ponta esquerda (`lo`); o maior valor entre as máximas não nulas e a temperatura atual é a ponta direita (`hi`). O segmento começa em `(mín − lo) / (hi − lo)` da trilha e termina em `(máx − lo) / (hi − lo)`; o marcador fica em `(atual − lo) / (hi − lo)`. Com `hi = lo`, segmento e marcador ficam centrados. A conta fica numa função pura nova (`temperatureScale`), testada à parte.
- **Ícones meteorológicos especializados** (`WeatherGlyph`, novo, só no painel Clima): os mesmos 8 casos de `WeatherCondition`, desenhados em `viewBox` 24 × 24 com traço de 1,5 px e preenchimento parcial, em **dois tons** por tokens: a **estrutura** (nuvem, contorno de neblina) em `--v2-foreground`, com preenchimento em `--v2-surface-raised`; o **elemento** que caracteriza a condição em cor própria: o sol e o raio em `--v2-accent`, as gotas, os flocos e as faixas de neblina em `--v2-muted`. Desenhos:
  - **Céu limpo:** sol cheio (círculo preenchido em `--v2-accent`) com 8 raios curtos;
  - **Parcialmente nublado:** sol atrás, à direita e acima, com raios só na metade visível, e uma nuvem à frente;
  - **Nublado:** duas nuvens sobrepostas, a de trás só em contorno `--v2-muted`;
  - **Neblina:** meia nuvem acima e três faixas horizontais de comprimentos diferentes;
  - **Chuva:** nuvem com três gotas inclinadas (traços em gota, não pontos);
  - **Neve:** nuvem com três flocos de seis pontas pequenos;
  - **Tempestade:** nuvem com um raio preenchido em `--v2-accent`;
  - **Condição não informada:** nuvem em contorno tracejado com "?" no centro, em `--v2-muted`.

  Cada desenho é reconhecível sem cor, pela forma. O `WeatherGlyph` tem `role="img"` e o nome de `CONDITION_LABELS`, como o `WeatherIcon`, e as cores vêm de classes `fill-*`/`stroke-*` com tokens v2, sem cor fixa no SVG.
- **Sem local salvo:** um bloco centrado no painel, com o desenho de vazio da identidade (tabela abaixo): o `WeatherGlyph` "Parcialmente nublado" de 32 px decorativo (`aria-hidden`, sem `role="img"`), "Local do clima não configurado." (14 px, `--v2-foreground`), uma linha de apoio nova, "Escolha a cidade em Configurações." (12 px, `--v2-muted`), e o link "Configurar" com o desenho dos controles da Agenda (alvo de 44 px, fundo `--v2-control`, texto 14 px em `--v2-foreground`, raio `--v2-radius-control`, foco no `V2_FOCUS_CLASS`).
- **Falha sem dado** (primeira busca falhou e não há cache): o mesmo bloco, sem ícone, com a mensagem em `--v2-danger` (`role="alert"`, 14 px) e a ação ("Tentar de novo", "Entrar" ou "Configurar") com o `V2_GHOST_LINK_CLASS` (alvo de 44 × 44 px).
- **Carregando** (primeira busca sem resposta): o `SourceStatus palette="v2"` centrado no painel, como hoje.
- **Barra de baixo:** `SourceStatus palette="v2"` e "· HH:MM" (Atkinson Mono 400, 12 px, `--v2-muted`, `tabular-nums`); com falha e dado anterior, a mensagem em `--v2-danger` (`role="alert"`, 12 px) e a ação com o `V2_GHOST_LINK_CLASS`. A mensagem pode quebrar; a ação nunca é cortada. A barra tem no mínimo 44 px de altura quando há ação.
- **Sem rolagem:** nem do documento nem dentro do painel, nas 4 viewports e nas 3 identidades, em dois piores casos: (a) local com 40 caracteres (o limite), temperatura atual "-12°", dias de -15° a 41° e falha com dado ("Erro ao atualizar", "O Open-Meteo não respondeu." e "Tentar de novo"); (b) o mesmo com dois dias de temperatura `null` e "Resposta inesperada do Open-Meteo.".

### Expressão por identidade (só CSS, sobre os mesmos elementos)
As variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css` aplicam as diferenças abaixo. Elementos só decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam.

| Elemento | `precision` (instrumento e separadores) | `ambient` (espaço contemplativo) | `cockpit` (módulos editoriais) |
|---|---|---|---|
| Módulo "agora" | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, com uma barra vertical decorativa de 3 px em `--v2-accent` à esquerda da temperatura | solto sobre a atmosfera, sem fundo nem fio | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px, com um fio decorativo de 32 × 2 px em `--v2-accent` acima do local |
| Previsão | módulo em `--v2-surface` com fio `--v2-border`, raio `--v2-radius-card` e fio de 1 px entre as linhas | módulo em `--v2-surface` translúcida, raio de 24 px, sem fios | cartão em `--v2-surface` com fio `--v2-border`, raio de 18 px e fio de 1 px entre as linhas |
| Local, rótulos e dia da semana | caixa alta, Atkinson Mono, espaçamento de 0,12em | caixa normal ("Brasília", "Previsão de 5 dias") | caixa alta, espaçamento de 0,08em |
| Linha "Hoje" | traço vertical decorativo de 3 px em `--v2-accent` à esquerda | fundo `--v2-surface-raised`, raio `--v2-radius-control` | fundo `--v2-surface-raised` com fio `--v2-border`, raio `--v2-radius-control` |
| Barra de amplitude | trilha e segmento com raio de 1 px (régua) | 6 px de altura, pílula | 4 px de altura, pílula |
| Bloco sem local / falha | contorno tracejado de 1 px em `--v2-border`, raio `--v2-radius-card` | `--v2-surface` translúcida, raio de 24 px | cartão em `--v2-surface` com fio `--v2-border` e raio de 18 px |

Os mockups `docs/referencias/cabine-v2/mockups/precision/clima.png` e `docs/referencias/cabine-v2/mockups/cockpit/clima.png` são inspiração, não contrato literal (não há mockup de Clima no `ambient`; vale a linguagem dos outros painéis `ambient/`). Próximas horas, precipitação, sol, umidade, vento, pressão, UV, visibilidade, sensação térmica e foto de fundo ficam fora.

### Movimento
- Nada se move no painel: sem `animation` nem `transition` nos elementos do painel Clima. Uma atualização só troca números, ícones e posições.

## Telas

### clima
**Rota:** / (painel Clima, 4º do carrossel)

**O que aparece:**
- Em paisagem, o módulo "agora" à esquerda, a previsão de 5 dias à direita e a barra de baixo embaixo.
- Em retrato, os três empilhados.
- O shell da #64 em volta (barra, indicadores e fundo atmosférico), sem mudança.
- A expressão da identidade ativa: módulos-instrumento e réguas no `precision`, espaço e pílulas no `ambient`, cartões editoriais no `cockpit`.

**Ações:**
- "Tentar de novo" → refaz a busca do clima.
- "Configurar" (sem local) → `/settings`.
- "Entrar" (sessão do skopia encerrada) → `/login`.
- Navegação do carrossel, como na #64.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | local Brasília, previsão padrão do Open-Meteo falso (28°, parcialmente nublado, hoje 18°–30° e 5 dias de 15° a 31° com as condições parcialmente nublado, céu limpo, nublado, chuva e tempestade), relógio fixo em 2026-01-15 10:30 (America/Sao_Paulo) e o usuário sem `identity` (`cockpit`, escuro) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` | sim |
| tema-claro-precision | como `tema-claro`, com `identity = 'precision'` | sim |
| tema-claro-ambient | como `tema-claro`, com `identity = 'ambient'` | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no projeto `celular` e 667 × 375 no `computador`, como nas SPEC-69 e SPEC-70 | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| icones | como `paisagem`, com os 5 dias em neblina, neve, condição não informada, céu limpo e chuva, para ver os 8 ícones entre esta e a `padrao` | sim |
| maximo | como `paisagem`, com o pior caso (a) sem a falha: local de 40 caracteres, "-12°" e dias de -15° a 41° | sim |
| nulos | como `paisagem`, com a mínima de um dia e as duas temperaturas de outro em `null` | sim |
| vazio | sem local salvo: o bloco "Local do clima não configurado." com "Configurar" | sim |
| erro | Open-Meteo em 500 na primeira busca, sem cache ("O Open-Meteo não respondeu." e "Tentar de novo") | sim |
| erro-com-cache | como `maximo`, com o Open-Meteo passando a falhar depois da primeira carga: "Erro ao atualizar", "O Open-Meteo não respondeu." e "Tentar de novo", com o dado visível | sim |
| limite | como `paisagem`, com o Open-Meteo passando a responder 429: "Limite do Open-Meteo atingido.", sem ação | sim |
| sessao-expirada | como `padrao`, com os cookies limpos com o painel aberto: a busca seguinte mostra "Sessão encerrada." e "Entrar" | sim |
| carregando | a primeira busca ainda sem resposta | não — dura menos que a captura |

As capturas `clima` passam a ser geradas com os estados acima pelo `make screenshots` (`e2e/telas/clima.spec.ts`, reescrito nos moldes de `e2e/telas/tarefas.spec.ts`; os estados `padrao`, `vazio`, `erro` e o antigo `erro-com-dado`, que vira `erro-com-cache`, continuam).

**Referência:** `docs/referencias/cabine-v2/mockups/precision/clima.png` e `docs/referencias/cabine-v2/mockups/cockpit/clima.png`, como inspiração, e a DESIGN-SKOPIA-002 (linha "Clima").

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Em paisagem (667 × 375, 844 × 390, 1280 × 800), o módulo "agora" fica à esquerda da previsão, sem interseção, e a barra de baixo fica abaixo dos dois. Em retrato (390 × 844), módulo "agora", previsão e barra de baixo ficam nessa ordem de cima para baixo, sem interseção. Vale nas três identidades. | e2e — `e2e/weather-cabine-v2.spec.ts` (caixas dos elementos) |
| CA2 | Condição atual protagonista: o grupo "Agora" mostra o local, o ícone com o nome da condição, a temperatura atual, o nome da condição em texto visível, "mín." com "↓ 18°" e "máx." com "↑ 30°". A temperatura tem `font-family` da fonte display da identidade (JetBrains Mono, Geist ou Newsreader), `tabular-nums` e `font-size` entre 56 px e 112 px, e é o maior texto do painel. "-12°" cabe numa linha. | unitário — `src/components/weather/weather-panel.test.tsx`; e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA3 | Escala comum: `temperatureScale` devolve `lo` e `hi` pelas mínimas e máximas não nulas e pela temperatura atual, e a posição de início e fim de cada dia e do marcador; dias com `null` ficam sem segmento; `hi = lo` centra tudo. No painel, com a previsão padrão (escala de 15° a 31°), o segmento de cada dia começa e termina nas frações certas da trilha (tolerância de 1 px), o de 15°–25° começa na ponta esquerda, o de 19°–31° termina na direita, e o marcador de 28° fica só na linha "Hoje". | unitário — `src/lib/weather/scale.test.ts` (nova função pura); e2e — `e2e/weather-cabine-v2.spec.ts` (caixas do segmento e da trilha) |
| CA4 | Números mín/máx explícitos: cada linha mostra a mínima à esquerda da barra e a máxima à direita, com "mínima" e "máxima" para leitor de tela; temperatura `null` mostra "--°". A lista "Previsão de 5 dias" tem 5 itens, o primeiro com "Hoje" e "15", os outros com o dia da semana abreviado em caixa alta. A barra e o marcador são `aria-hidden`. | unitário — `src/components/weather/weather-panel.test.tsx`; e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA5 | Ícones especializados: o `WeatherGlyph` desenha os 8 casos, cada um com `role="img"` e o nome de `CONDITION_LABELS`, e desenhos diferentes entre si (o conteúdo do SVG de cada caso é único). O sol e o raio usam a classe de cor `--v2-accent`; gotas, flocos e faixas, `--v2-muted`; a estrutura, `--v2-foreground`. Nenhum atributo de cor fixa (`#`, `rgb(`, `oklch(`) no SVG. O painel Clima usa só o `WeatherGlyph`; o `WeatherIcon` continua no Hoje e no modo noturno, sem mudança. | unitário — `src/components/weather/weather-glyph.test.tsx` (novo); manual — no diff, conferir que `weather-icon.tsx`, `weather-summary.tsx` e `night-weather.tsx` não mudaram |
| CA6 | Alvos de 44 px: nas 4 viewports e nas 3 identidades, "Tentar de novo", "Entrar" e "Configurar" têm caixa de no mínimo 44 px de altura e 44 px de largura e não se sobrepõem a nada. As linhas dos dias têm no mínimo 40 px de altura. | e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA7 | Sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no estado `padrao` e nos dois piores casos da composição, o painel tem `scrollHeight ≤ clientHeight` e `scrollWidth ≤ clientWidth`, o documento não rola, a ação fica inteira dentro do painel e fora dos controles do shell, a mensagem de falha não se sobrepõe à ação nem vaza da própria caixa, cada barra de amplitude tem no mínimo 64 px de largura e o local longo termina em reticências, com o texto inteiro no `title`. | e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA8 | Expressão por identidade, pelo estilo computado: no `precision`, o módulo "agora" tem `border-width` de 1 px e `background-color` igual ao `--v2-surface`, e o local está em caixa alta. No `ambient`, o módulo "agora" tem fundo transparente e sem borda, a previsão tem `border-radius` de 24 px e o segmento é uma pílula. No `cockpit`, o módulo "agora" e a previsão têm `border-radius` de 18 px. O segmento tem `background-color` igual ao `--v2-accent` nas três. A árvore de acessibilidade do painel (`ariaSnapshot`) é idêntica nas três identidades. | e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA9 | Estados preservados, nas 3 identidades: sem local, "Local do clima não configurado.", "Escolha a cidade em Configurações." e "Configurar" para `/settings`, sem chamada ao Open-Meteo; com 500 sem cache, "O Open-Meteo não respondeu." e "Tentar de novo", que faz uma requisição nova a `/api/weather`; com dado e falha, o dado continua com "Erro ao atualizar" e a mensagem; com 429, "Limite do Open-Meteo atingido." sem ação; com os cookies limpos, "Sessão encerrada." e "Entrar" para `/login`. "Tentar de novo", "Entrar" e "Configurar" têm anel de foco de 3 px no `--v2-focus` pelo teclado. | e2e — `e2e/weather-cabine-v2.spec.ts` e `e2e/weather.spec.ts` (CA13, CA14, CA15 e CA22 atuais, sem mudar a expectativa) |
| CA10 | Texto malicioso é exibido como texto: com o local `<img src=x onerror=alert(1)>`, o nome aparece literal no módulo "agora", nas três identidades, sem `img` criado dentro do painel nem `dialog` disparado. | e2e — `e2e/weather-cabine-v2.spec.ts` |
| CA11 | Só tokens v2 no painel: `weather-panel.tsx` e `weather-glyph.tsx` não usam utilitários do Cabine atual (`text-foreground`, `text-muted-foreground`, `text-destructive`, `bg-card`, `border-border`, `rounded-card`, `outline-ring` e afins) nem o `GHOST_LINK_CLASS`, e passam `palette="v2"` ao `SourceStatus`. O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir os dois arquivos (não a pasta inteira, porque `weather-icon.tsx` continua no Cabine atual para o modo noturno). Os outros painéis ainda no Cabine atual e `src/app/ghost-link.ts` não mudam. | unitário — `src/app/globals.test.ts` (lista atualizada e varredura dos utilitários v1 nos dois arquivos); manual — no diff |
| CA12 | Sem movimento: nenhum elemento dentro do painel tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. | e2e — `e2e/weather-cabine-v2.spec.ts` (estilo computado) |
| CA13 | Contraste: todo texto do painel usa `--v2-foreground`, `--v2-muted` ou `--v2-danger` sobre `--v2-canvas`, `--v2-atmosphere`, `--v2-surface` ou `--v2-surface-raised`, e só `--v2-foreground` sobre `--v2-control`, pares já testados com ≥ 4,5:1 em `src/app/globals.test.ts`. Os elementos gráficos com significado (ícones e segmento em `--v2-accent`, `--v2-muted` e `--v2-foreground`) ficam ≥ 3:1 sobre as superfícies, também já testados. Nenhum token novo. | manual — leitura do diff, conferindo cada classe de cor contra a lista; unitário — `src/app/globals.test.ts` (sem mudar) |
| CA14 | O que já funciona continua: os e2e atuais do Clima (`e2e/weather.spec.ts`), do Hoje, do modo noturno, do carrossel, do shell, da Agenda e de Tarefas passam. Nos testes atuais, só mudam linhas que citam classes do Cabine atual. Os unitários de `src/lib/weather/`, de `weather-summary.test.tsx` e do modo noturno passam sem mudança, além dos casos novos. | e2e — `make e2e`; unitário — `make test`; manual — no diff dos testes |
| CA15 | O `docs/design.md` ganha, na seção "Cabine v2", a subseção "Painel Clima", sem reformatar o resto. Ela traz a composição por orientação, o módulo "agora", a previsão com a escala comum, os ícones, os estados, a tabela de expressão por identidade, a ausência de movimento e o contraste. A "Shell do carrossel" passa a citar Clima entre os painéis migrados, a "Painel Clima" antiga (Cabine atual) ganha uma linha apontando para a nova, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR |
| CA16 | O usuário aprova a estética do painel Clima nas três identidades e nos dois temas, pelas capturas `clima` (inclusive `paisagem*`, `icones`, `maximo`, `nulos`, `vazio` e os estados de falha). | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais:** texto malicioso no nome do local — CA10; temperatura ausente ou fora do comum — CA3, CA4 e CA7; sessão ausente — CA9 (a rota continua chamando `requireSession()`, sem mudança).

## Fora de escopo
- O interior dos outros painéis (#66, #68, #71), o Login e o modo noturno (#72). O `GHOST_LINK_CLASS`, o `WeatherIcon` e as classes do Cabine atual continuam para eles.
- Trocar o ícone do clima resumido do Hoje pelo `WeatherGlyph`: mudaria um painel já aprovado; pode virar uma issue pequena depois desta.
- Próximas horas, curva horária, precipitação, sol, umidade, vento, pressão, UV, visibilidade e sensação térmica: pedem campos novos ao Open-Meteo e mudança na rota e na validação (ADR 0007). O F5 só admite curvas horárias se os dados já existirem.
- Ícones de dia e noite (lua): o `WeatherResponse` não traz `is_day`.
- Uma paleta térmica (azul → laranja) na barra: pediria tokens novos e testes de contraste em 3 identidades × 2 temas; a barra fica no `--v2-accent`, como nos mockups.
- Biblioteca de ícones externa (Meteocons): os ícones são SVG próprios, sem dependência nova.
- Mudanças no shell, nos indicadores, no fundo atmosférico ou nas fontes display (#64, #65).
- Validação no iPhone 8 físico e no Safari/WebKit, que é do M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/components/weather/weather-panel.tsx`: nova composição (grade com áreas nomeadas `now`, `days` e `foot` e `container-type: size`), módulo "agora", previsão com as linhas e as barras, bloco sem local e de falha sem dado, barra de baixo com `SourceStatus palette="v2"` e `V2_GHOST_LINK_CLASS`. `describeWeatherFailure`, `formatDayHeader`, `formatTemp` e o uso de `useSource` não mudam.
- `src/components/weather/weather-glyph.tsx` (novo): os 8 ícones em dois tons, com `role="img"` e `aria-label` de `CONDITION_LABELS`, e a prop `decorative` para o uso `aria-hidden` do bloco sem local.
- `src/lib/weather/scale.ts` (novo): `temperatureScale` pura.
- `src/lib/cabine-v2/classes.ts`: as classes v2 do Clima que se repetem (módulo "agora", previsão, linha, linha "Hoje", trilha e segmento por identidade, bloco vazio), ao lado das do Hoje, da Agenda e de Tarefas, reaproveitando o `AGENDA_CONTROL_CLASS` em "Configurar". As classes existentes não mudam.
- `src/app/globals.css`: nada novo esperado (as variantes e os tokens já existem).
- Testes: `e2e/weather-cabine-v2.spec.ts` (novo); `e2e/telas/clima.spec.ts` (reescrito); `src/components/weather/weather-panel.test.tsx` (grupo "Agora", condição em texto, "mín."/"máx.", "--°", linha de apoio do vazio, `palette="v2"`); `src/components/weather/weather-glyph.test.tsx` (novo); `src/lib/weather/scale.test.ts` (novo); `src/app/globals.test.ts` (`V2_ALLOWED` e a varredura do CA11); `e2e/weather.spec.ts` só onde citar classes v1.
- `docs/design.md`: a subseção do CA15.

**Dados:** nenhum. Sem migração.

**Interfaces:**
- `temperatureScale(current: number, days: WeatherDay[]): { lo: number; hi: number; position(value: number): number; days: Array<{ start: number; end: number } | null> }`, com frações de 0 a 1.
- `WeatherGlyph({ condition, className, decorative }: { condition: WeatherCondition; className?: string; decorative?: boolean })`.
- `WeatherPanel` e `describeWeatherFailure`: as mesmas props e assinaturas de hoje.

**Decisões:**
- A condição atual é o destaque do painel: temperatura na fonte display, ícone grande e o nome da condição em texto, que hoje só existe no rótulo do ícone. Tudo vem do `WeatherResponse` atual. Alternativa descartada: os blocos de umidade, vento, UV e sol dos mockups, que exigiriam dados que o skopia não busca.
- A previsão vira linhas com barra de amplitude em escala comum, com a mínima e a máxima em número dos dois lados: a barra mostra de relance a variação entre os dias, e os números garantem a leitura exata sem depender do gráfico. A escala inclui a temperatura atual para o marcador da linha "Hoje" nunca sair da trilha. Alternativa descartada: colunas verticais como hoje, que não comportam a barra em 667 × 375.
- Ícones novos e próprios em dois tons por tokens, só no painel Clima, mantendo o `WeatherIcon` no Hoje e no modo noturno, que ficam iguais. O sol e o raio usam o `--v2-accent` (laranja no `precision`, pêssego no `ambient` e violeta no `cockpit`, ou a cor de ação escolhida), o que mantém o painel dentro da paleta da identidade e da cor de ação escolhida. Alternativa descartada: um amarelo fixo para o sol, que seria cor fora dos tokens e pediria contraste novo nos dois temas.
- A barra de amplitude usa o `--v2-accent` em todas as identidades, como os dois mockups, sem gradiente térmico.
- Sem próximas horas nem curvas: os dados não existem hoje, e o F5 só as admite nesse caso.
- A expressão por identidade vem só de tokens `--v2-*` e das variantes de `data-identity`, sobre o mesmo componente, e as classes repetidas ficam em `src/lib/cabine-v2/classes.ts`. Alternativa descartada: um componente por identidade.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-lneukq` para commits e push, em vez de `feat/67-painel-clima-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Tailwind CSS 4 (variantes por atributo, `fill-*`/`stroke-*`, consultas de contêiner): já usados no `src/app/globals.css` e nos componentes do Hoje, da Agenda e de Tarefas.
- Playwright 1.65 (`ariaSnapshot`, `boundingBox`, `page.clock`): já usados em `e2e/tasks-cabine-v2.spec.ts`.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):**
  - `scale.test.ts`: escala com a previsão padrão, com temperatura atual fora das mínimas e máximas, com `null` em um e em todos os dias, com `hi = lo` e com valores negativos (CA3);
  - `weather-glyph.test.tsx`: os 8 casos com nome e desenho únicos, classes de cor por token e nenhuma cor fixa; `decorative` sem `role="img"` e com `aria-hidden` (CA5);
  - `weather-panel.test.tsx`: grupo "Agora", condição em texto, "mín."/"máx." e os números atuais, "--°", lista com 5 itens, barra `aria-hidden`, bloco sem local com a linha de apoio, `palette="v2"` (CA2, CA4, CA9);
  - `globals.test.ts`: `V2_ALLOWED` e varredura dos utilitários v1 nos dois arquivos (CA11).
- **Ponta a ponta (`make e2e`):**
  - `e2e/weather-cabine-v2.spec.ts`, com um laço pelas 3 identidades × 4 viewports (667 × 375, 844 × 390, 390 × 844, 1280 × 800): composição (CA1), condição atual (CA2), escala (CA3), números (CA4), alvos (CA6), rolagem e colisão nos piores casos (CA7), expressão e árvore de acessibilidade (CA8), estados e foco (CA9), texto malicioso (CA10) e movimento (CA12);
  - os e2e atuais (CA14).
  - Os testes usam o Open-Meteo falso (`e2e/open-meteo.ts`), `setPreferences` com `identity`, `theme` e `weatherLocation` e `page.clock.install` em 2026-01-15 10:30 (America/Sao_Paulo).
- **Capturas (`make screenshots`):** `e2e/telas/clima.spec.ts`, com os estados da tela `clima`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Altura em 667 × 375:** a área do painel tem cerca de 323 px. A previsão usa o rótulo (cerca de 20 px), 5 linhas de 40 px e os espaços internos, cerca de 240 px; a barra de baixo com ação, 44 px. Se não couber, cedem primeiro os espaços internos e o tamanho dos ícones das linhas (até 20 px); as linhas não ficam abaixo de 40 px.
- **Largura em 667 × 375:** com o módulo "agora" de 240 px, a previsão fica com cerca de 360 px; dia (44 px), ícone (24 px), dois números de "-15°" (40 px cada) e os espaços deixam cerca de 180 px para a barra, acima dos 64 px do CA7.
- **Ícones próprios:** desenhar 8 ícones em dois tons legíveis a 24 px é trabalho de ajuste fino; o portão estético pode pedir mais de uma rodada.
- **Portão estético:** é obrigatório e pode pedir mais de uma rodada. Os ajustes de estilo ficam no PR enquanto couberem nesta spec.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: implementação: o dia da semana continua em caixa alta nas três identidades ("SEX." vem assim do `formatDayHeader`); a tabela de expressão vale para o local e os rótulos. A subseção nova do `docs/design.md` se chama "Painel Clima (Cabine v2)", porque a "Painel Clima" do Cabine atual continua no documento, com uma linha apontando para a nova.
