# SPEC-72: Login e modo noturno sob Cabine v2 nas três identidades (`precision`, `ambient`, `cockpit`), preservando SSR, proteção contra credenciais por GET, limite de tentativas, baixo brilho e pausa do runtime

**Issue:** #72 · **PRD:** F6, F10, F17 (item 37 do fatiamento) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-09

## Contexto
O M6 do PRD leva o skopia ao Cabine v2 tela a tela. A #63 criou os tokens e as três identidades, a #64 o shell e `/settings`, e os sete painéis do carrossel já migraram por dentro (#65, #69, #70, #67, #68, #66 e #71, PRs #76 a #82). Faltam as duas interfaces transversais do item 37, que ainda usam o Cabine atual:

- **Login** (`src/app/login/`, SPEC-6, SPEC-49 e SPEC-59): coluna de 360 px com o título "skopia" e o formulário em `bg-muted`, `border-border`, `bg-primary`, `text-destructive` e `outline-ring`, sobre o `bg-background`. Sem sessão, o layout raiz usa as preferências padrão: a página sai sempre em `cockpit` escuro, e o tema escuro no login é decisão registrada no `docs/design.md`.
- **Modo noturno** (`src/components/night-mode/`, SPEC-25): camada fixa sobre o carrossel, com a escada própria de baixo brilho (`--night-background` `#000000`, `--night-foreground` `#8f8f8f`, `--night-muted` `#767676`), relógio de 80 px em Atkinson Mono, data, clima resumido com runtime próprio e o link "Configurações". O runtime principal fica pausado (`NightModePause`) e o Windy e o progresso do Spotify param enquanto ela está ativa.

O F6 em M6 e a DESIGN-SKOPIA-002 pedem, no noturno, fundo preto, relógio dominante, clima e data discretos e saída acessível, reduzindo elementos e luminância sem replicar o painel Hoje, com ciclo configurado e pausa preservados; pixel shift e níveis de luminosidade são propostas condicionadas a teste físico. O F10 em M6 pede identidade visual coerente sem sacrificar SSR, feedback, proteção contra envio de credenciais por GET (#59), limite de tentativas e autenticação: regressão de segurança é bloqueante.

## Objetivo
O Login e o modo noturno passam a ser desenhados só com os tokens do Cabine v2 e com a expressão de cada identidade. O login mostra a identidade que o usuário escolheu da última vez que salvou Configurações neste navegador (sem sessão, por um cookie só de apresentação), e o modo noturno ganha o relógio dominante na fonte display da identidade, numa escada de baixo brilho por identidade que nunca fica mais clara que a de hoje. Autenticação, SSR, POST, limite de tentativas, ciclo do noturno e pausa do runtime ficam como estão.

## Comportamento esperado

### O que não muda
- **Autenticação (SPEC-6, ADR 0002):** Better Auth com e-mail e senha, usuário único, sem cadastro; `src/lib/auth/` não muda, inclusive o limite de 5 tentativas por 60 s em `/sign-in/email` e o `X-Retry-After`.
- **Proteção contra credenciais por GET (SPEC-59):** o `<form>` mantém `method="post"` e `action="/login"`, e o `src/proxy.ts` mantém o 303 do POST nativo para `/login` antes da sessão e o redirecionamento de quem já entrou. `src/proxy.ts` não muda.
- **SSR sem flash:** `/login` continua renderizada no servidor com o formulário completo no HTML; identidade e tema vêm do servidor no `<html>`, sem script que os troque no cliente.
- **Textos e feedback do login:** título "skopia" (`h1`), "E-mail", "Senha", "Entrar", "Entrando…" com o botão desabilitado, "E-mail ou senha incorretos.", "Muitas tentativas. Tente de novo em N s." e "Não foi possível entrar. Tente de novo." (`role="alert"`, ligado aos dois campos por `aria-describedby`, com `aria-invalid` nos dois), a senha apagada depois do erro, os `autocomplete` (`username`, `current-password`) e o `metadata.title` "Entrar · skopia".
- **Login no tema escuro:** o login segue sempre escuro, como hoje. A cor de ação não se aplica (sem sessão, vale a "Cor da identidade").
- **Ciclo do modo noturno (SPEC-25):** a janela por horário (`isNightModeActive`), o relógio local que vira a cada minuto (`clock-store.ts`), a camada `fixed` com `z-20` sobre o carrossel e as áreas seguras, a pausa global do runtime principal (`NightModePause`), o runtime próprio do clima noturno (`getNightWeatherSource`), a desmontagem do Windy e a parada do progresso do Spotify. Sem botão de sair do noturno por toque: a saída continua sendo Configurações.
- **Textos do noturno:** "Modo noturno" (`region` e `h2` oculto), o relógio `HH:MM` em `<time>`, a data por extenso de `formatTodayDate`, "Local do clima não configurado.", "Clima indisponível.", "--°", "↓ min°", "↑ max°", "Atualizado às HH:MM", "Desatualizado · HH:MM" e o link "Configurações" para `/settings`.
- **Tema claro:** com o tema claro, o modo noturno continua preto (o noturno não segue o tema).

### Identidade no login (cookie de apresentação)
- Ao salvar Configurações com sucesso, a Server Action `savePreferences` grava o cookie `skopia-identity` com a identidade salva (`precision`, `ambient` ou `cockpit`): `HttpOnly`, `SameSite=Lax`, `Path=/`, `Max-Age` de 400 dias e `Secure` quando a URL base do app é HTTPS (o mesmo critério dos cookies do Better Auth). O cookie não guarda nada além do nome da identidade.
- Sem sessão, `getCurrentPreferences` lê o cookie: um dos três valores vale como `identity`; ausente ou qualquer outro valor vale `cockpit`, sem alerta de preferência inválida e sem erro. Com sessão, o cookie é ignorado: vale `user_preferences.identity`, como hoje.
- Sair (`Sair` em Configurações) não apaga o cookie: ele é só a aparência da tela de login.
- Até o primeiro "Salvar" depois do deploy, o login sai em `cockpit`.

### Login (composição igual nas três identidades)
- **Fundo:** o `--v2-canvas` com o fundo atmosférico da identidade (`bg-v2-backdrop`, o mesmo do shell), estático.
- **Coluna centrada** de no máximo 360 px, com as áreas seguras de hoje, em qualquer viewport (667 × 375, 844 × 390, 390 × 844 e 1280 × 800): a marca acima e o cartão do formulário abaixo, 24 px entre os dois.
- **Marca:** "skopia" (`h1`) em Atkinson 600, 24 px, `--v2-foreground`, centrada, sem fonte display (o `/login` continua sem baixar nenhuma fonte display, como registra o `docs/design.md`).
- **Cartão do formulário** (`--v2-surface`, raio `--v2-radius-card`, recuo de 20 px; 16 px na altura de 375 px): os dois campos e o botão, 16 px entre eles.
  - **Rótulos:** 12 px, Atkinson 600, `--v2-muted`, caixa alta com 0,08em (o `WEATHER_LABEL_CLASS` serve se couber).
  - **Campos:** altura mínima de 44 px, fundo `--v2-control`, fio de 1 px em `--v2-border`, raio `--v2-radius-control`, texto de 16 px em `--v2-foreground` (16 px evita o zoom do Safari no foco); com `aria-invalid`, o fio passa a `--v2-danger`; foco no `V2_FOCUS_CLASS`.
  - **Botão "Entrar":** largura total, altura mínima de 44 px, `--v2-accent` com texto `--v2-on-accent` em Atkinson 600, raio `--v2-radius-control` (pílula no `ambient`), foco no `V2_FOCUS_CLASS`; desabilitado com 50% de opacidade e cursor de bloqueio.
  - **Mensagem de erro:** abaixo do botão, 14 px, `--v2-danger`, com um ícone de alerta de 16 px decorativo (`aria-hidden`) antes do texto, para o erro não depender só da cor.
- **Sem rolagem** do documento em nenhuma das 4 viewports, com a mensagem de erro mais longa visível ("Não foi possível entrar. Tente de novo.").

### Login: expressão por identidade (só CSS, sobre os mesmos elementos)
| Elemento | `precision` | `ambient` | `cockpit` |
|---|---|---|---|
| Cartão | módulo-instrumento: fio de 1 px em `--v2-border`, raio de 5 px | translúcido, sem fio, raio de 24 px | cartão editorial: fio de 1 px em `--v2-border`, raio de 18 px |
| Marca | caixa alta, Atkinson Mono, espaçamento de 0,12em, com um quadrado de 8 px em `--v2-accent` à esquerda (decorativo) | caixa normal | caixa normal, com um fio de 24 × 2 px em `--v2-accent` abaixo (decorativo) |
| Rótulos | Atkinson Mono, espaçamento de 0,12em | caixa normal, sem espaçamento extra | caixa alta, espaçamento de 0,08em |
| Botão | raio de 4 px | pílula (`rounded-full`) | raio de 12 px |

Os elementos decorativos existem nas três identidades, ficam `aria-hidden` e são escondidos por CSS onde não se aplicam. A árvore de acessibilidade é a mesma nas três.

### Modo noturno: escada de baixo brilho por identidade
- Três tokens novos por identidade, iguais nos dois temas, nos blocos `[data-identity]` do `src/app/globals.css`, com utilitários no Tailwind:
  - `--v2-night-canvas`: `#000000` nas três (fundo preto);
  - `--v2-night-foreground`: relógio e temperatura;
  - `--v2-night-muted`: data, rótulos, ícones, fios e link.
- Valores propostos (conferidos no cálculo da spec; o teste é quem manda):

| Token | `precision` | `ambient` | `cockpit` |
|---|---|---|---|
| `--v2-night-foreground` | `oklch(0.64 0.012 60)` (≈ 6,2:1 sobre o preto) | `oklch(0.64 0.03 50)` (≈ 6,2:1) | `oklch(0.64 0.03 282)` (≈ 6,2:1) |
| `--v2-night-muted` | `oklch(0.575 0.01 60)` (≈ 4,8:1) | `oklch(0.575 0.026 50)` (≈ 4,8:1) | `oklch(0.575 0.026 282)` (≈ 4,8:1) |

- **Teto de brilho:** nenhum token noturno tem luminância relativa maior que a do `#8f8f8f` de hoje (≈ 0,275), e os dois de texto têm contraste ≥ 4,5:1 sobre o preto. O tom da identidade aparece só como um leve matiz, nunca como brilho a mais.
- Nada de `--v2-accent`, `--v2-surface`, cartão, gradiente ou fundo atmosférico na camada: a única cor de fundo é o preto.
- Os tokens antigos `--night-background`, `--night-foreground` e `--night-muted` saem do `src/app/globals.css` se não sobrar uso.

### Modo noturno: composição (igual nas três identidades)
- **Larga e paisagem** (largura ≥ 600 px e paisagem: 667 × 375, 844 × 390, 1280 × 800, 1440 × 900): uma linha centrada com o **relógio** à esquerda e uma **coluna lateral** à direita (data acima, clima abaixo), 32 px entre os dois.
- **Estreita ou retrato** (390 × 844): uma coluna centrada com o relógio, a data e o clima, como hoje.
- **Relógio dominante:** `HH:MM` na fonte display da identidade (`font-v2-display`, com o peso e o espaçamento do token), `tabular-nums`, `--v2-night-foreground`, tamanho `clamp(5rem, min(32vh, 22vw), 10rem)`. É o maior texto da camada e cabe inteiro, sem quebrar nem cortar, nas 4 viewports. A fonte é a mesma que o `/` já baixou para a identidade ativa.
- **Data:** 12 px, Atkinson 600, `--v2-night-muted`, por extenso.
- **Clima:** o `WeatherIcon` de 20 px em `--v2-night-muted`, a temperatura em Atkinson Mono 20 px `--v2-night-foreground`, mínima e máxima em 14 px `--v2-night-muted`, e a linha "Atualizado às" / "Desatualizado ·" em 12 px `--v2-night-muted`. Os estados sem local, indisponível e carregando continuam com os textos de hoje, em `--v2-night-muted`.
- **Saída acessível:** o link "Configurações" continua visível com texto no canto superior direito, dentro da área segura, com alvo de 44 × 44 px, 14 px em `--v2-night-muted` e anel de foco de 3 px em `--v2-night-foreground` (o acento seria claro demais no escuro).
- **Menos elementos:** nada além de relógio, data, clima e o link. Sem marca, indicadores, agenda, tarefas, Spotify, status de rede nem botão de lua, mesmo que os mockups mostrem.
- **Sem rolagem** nem corte nas 4 viewports e nas 3 identidades, inclusive no pior caso (data mais longa, "segunda-feira, 22 de fevereiro", com o clima desatualizado).

### Modo noturno: expressão por identidade (só CSS)
| Elemento | `precision` | `ambient` | `cockpit` |
|---|---|---|---|
| Separador entre relógio e coluna lateral (larga e paisagem) | fio vertical de 1 px em `--v2-night-muted`, na altura do relógio (decorativo) | nenhum | nenhum |
| Data | caixa alta, Atkinson Mono, espaçamento de 0,12em | caixa alta, espaçamento de 0,3em | caixa alta, espaçamento de 0,08em |
| Relógio | JetBrains Mono 700 | Geist 200 | Newsreader 300 |

Os mockups `docs/referencias/cabine-v2/mockups/{precision,ambient,cockpit}/modo-noturno.png` são inspiração: o relógio grande ao lado da data e do clima vem deles; a marca, os indicadores, os cartões de agenda, tarefas e Spotify, o horizonte luminoso do `ambient` e os botões de lua ficam fora, porque somam elementos e brilho que o F6 manda reduzir.

### Movimento
- **Login:** o botão mantém o `active:scale-[0.96]` em 150 ms, que responde ao toque; com `prefers-reduced-motion: reduce`, 0 s. Nada mais se move.
- **Modo noturno:** nada se move. O relógio troca de minuto sem transição.

## Telas

### login
**Rota:** /login

**O que aparece:** o fundo atmosférico da identidade, a marca "skopia" e o cartão com "E-mail", "Senha" e "Entrar".

**Ações:**
- "Entrar" com credenciais certas → `/`.
- "Entrar" com credenciais erradas → "E-mail ou senha incorretos." e a senha apagada.
- Mais de 5 tentativas em 60 s → "Muitas tentativas. Tente de novo em N s."
- Envio sem JavaScript → POST e volta ao formulário vazio (SPEC-59).

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | sem sessão e sem cookie `skopia-identity` (`cockpit`) | sim |
| precision | como `padrao`, com o cookie `skopia-identity=precision` | sim |
| ambient | como `padrao`, com o cookie `skopia-identity=ambient` | sim |
| erro | credenciais erradas | sim |
| erro-precision | como `erro`, no `precision` | sim |
| erro-ambient | como `erro`, no `ambient` | sim |
| limite | resposta 429 com `X-Retry-After: 42` (rota interceptada no teste) | sim |
| enviando | rota de login interceptada sem responder: "Entrando…" com o botão desabilitado | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no `celular` e 667 × 375 no `computador` | sim |
| retrato | como `padrao`, em 390 × 844 | sim |

### modo-noturno
**Rota:** / (camada sobre o carrossel)

**O que aparece:** fundo preto, o relógio grande na fonte da identidade, a data e o clima ao lado (ou abaixo, em retrato) e o link "Configurações".

**Ações:**
- "Configurações" → `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | modo noturno ativo agora, local Brasília, Open-Meteo falso respondendo, sem `identity` (`cockpit`) | sim |
| precision | como `padrao`, com `identity = 'precision'` | sim |
| ambient | como `padrao`, com `identity = 'ambient'` | sim |
| tema-claro | como `padrao`, com `theme = 'light'` (continua preto) | sim |
| paisagem | como `padrao`, girando a viewport: 844 × 390 no `celular` e 667 × 375 no `computador` | sim |
| paisagem-precision | como `paisagem`, com `identity = 'precision'` | sim |
| paisagem-ambient | como `paisagem`, com `identity = 'ambient'` | sim |
| sem-local | sem local do clima | sim |
| erro | Open-Meteo falso com falha e sem dado | sim |
| desatualizado | dado antigo e falha na atualização | sim |
| maximo | como `paisagem`, com a data mais longa e o clima desatualizado | sim |

As capturas `login` e `modo-noturno` passam a ser geradas com os estados acima pelo `make screenshots` (`e2e/telas/login.spec.ts` e `e2e/telas/modo-noturno.spec.ts`, reescritos nos moldes de `e2e/telas/clima.spec.ts`; os estados de hoje continuam).

**Referência:** `docs/referencias/cabine-v2/mockups/*/modo-noturno.png` (inspiração), DESIGN-SKOPIA-002 (itens "Modo noturno" e "Login"). Não há mockup de login.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Segurança do login preservada: os e2e de `e2e/login.spec.ts` (POST nativo, URL sem credenciais, sem repetir a query, senha com HTML, campos vazios, POST terminando em `/` só por GET) passam sem mudar a expectativa; o `<form>` tem `method="post"` e `action="/login"`; `src/proxy.ts` e `src/lib/auth/` não mudam. | e2e — `e2e/login.spec.ts`; manual — no diff |
| CA2 | SSR: o HTML de `GET /login`, sem JavaScript, já traz o `<html>` com `data-identity` certo e `class` `dark`, a marca, os dois campos e o botão "Entrar", nas três identidades. | e2e — `e2e/login-cabine-v2.spec.ts` (`javaScriptEnabled: false` e leitura do HTML) |
| CA3 | Feedback preservado: erro de credencial, 429 com `X-Retry-After` e erro inesperado mostram as mensagens de hoje com `role="alert"`, `aria-invalid` e `aria-describedby` nos dois campos, a senha apagada e "Entrando…" com o botão desabilitado durante o envio. | unitário — `src/app/login/login-form.test.tsx` (casos atuais, só mudando linhas que citam classes v1) |
| CA4 | Cookie de identidade: depois de salvar Configurações com `precision`, a resposta grava `skopia-identity=precision` com `HttpOnly`, `SameSite=Lax` e `Path=/`; depois de sair, `/login` sai com `data-identity="precision"`. Sem cookie, com `skopia-identity=qualquer-coisa` ou com `<script>`, o login sai em `cockpit`, sem alerta. Com sessão, o cookie não muda a identidade das outras telas. | unitário — `src/lib/preferences/current.test.ts` e `src/app/settings/actions.test.ts`; e2e — `e2e/login-cabine-v2.spec.ts` |
| CA5 | Login sem rolagem e sem colisão: nas 4 viewports × 3 identidades, com a mensagem de erro mais longa visível, o documento não rola, o cartão cabe inteiro na viewport, campos e botão têm altura ≥ 44 px e largura total do cartão, e nada se sobrepõe. | e2e — `e2e/login-cabine-v2.spec.ts` |
| CA6 | Login por identidade, pelo estilo computado: cartão com fio de 1 px e raio de 5 px no `precision`, sem fio e raio de 24 px no `ambient`, fio de 1 px e raio de 18 px no `cockpit`; botão com raio de 4 px, pílula e 12 px; botão com `background-color` igual ao `--v2-accent` da identidade; campo com fio em `--v2-danger` quando inválido. A árvore de acessibilidade (`ariaSnapshot`) é idêntica nas três. | e2e — `e2e/login-cabine-v2.spec.ts` |
| CA7 | Foco: campos, botão e o link "Configurações" do noturno mostram anel de 3 px pelo teclado (`--v2-focus` no login, `--v2-night-foreground` no noturno), nas três identidades. | e2e — `e2e/login-cabine-v2.spec.ts` e `e2e/night-mode-cabine-v2.spec.ts` |
| CA8 | Login sem fonte display: num contexto novo, `/login` não baixa JetBrains Mono, Geist nem Newsreader, nas três identidades. | e2e — `e2e/login-cabine-v2.spec.ts` (requisições de fonte) |
| CA9 | Ciclo e pausa do noturno preservados: os e2e de `e2e/night-mode.spec.ts` e os unitários de `src/components/night-mode/` passam (entrada e saída por horário, pausa do runtime principal, runtime próprio do clima, Windy desmontado, link para `/settings`), só mudando linhas que citam classes v1. | e2e — `e2e/night-mode.spec.ts`; unitário — `night-mode-layer.test.tsx`, `night-mode-pause.test.tsx`, `use-night-mode.test.tsx` |
| CA10 | Baixo brilho: os tokens `--v2-night-*` das três identidades, nos dois temas, têm luminância relativa ≤ a do `#8f8f8f`; `--v2-night-foreground` e `--v2-night-muted` têm contraste ≥ 4,5:1 sobre `--v2-night-canvas`, que é `#000000`; todos cabem na gama sRGB. | unitário — `src/app/globals.test.ts` |
| CA11 | Só a escada noturna na camada: no estilo computado, todo elemento da camada tem `color`, `border-color`, `outline-color` e `background-color` iguais a um token `--v2-night-*` ou transparentes, nas três identidades e nos dois temas, inclusive com o tema claro. | e2e — `e2e/night-mode-cabine-v2.spec.ts` |
| CA12 | Relógio dominante: nas 4 viewports × 3 identidades, o `<time>` usa a `font-family` do `--v2-font-display` da identidade, é o maior texto da camada, cabe inteiro numa linha sem cortar e, na larga em paisagem, fica à esquerda da coluna lateral, sem interseção; em 390 × 844, data e clima ficam abaixo dele. | e2e — `e2e/night-mode-cabine-v2.spec.ts` |
| CA13 | Noturno sem rolagem e sem colisão: nas 4 viewports × 3 identidades, no `padrao` e no pior caso (data mais longa e clima desatualizado), a camada não rola, nada sai da viewport e o link "Configurações" (44 × 44 px) não intersecta relógio, data nem clima. | e2e — `e2e/night-mode-cabine-v2.spec.ts` (relógio fixo com `page.clock`) |
| CA14 | Noturno por identidade, pelo estilo computado: o separador vertical aparece só no `precision` (na larga em paisagem), a data está em caixa alta com o espaçamento da tabela, e a árvore de acessibilidade da camada é idêntica nas três. | e2e — `e2e/night-mode-cabine-v2.spec.ts` |
| CA15 | Sem movimento no noturno: nenhum elemento da camada tem `animation-name` diferente de `none` nem `transition-duration` diferente de `0s`. No login, só o botão tem transição, e ela vale 0 s com `prefers-reduced-motion: reduce`. | e2e — `e2e/night-mode-cabine-v2.spec.ts` e `e2e/login-cabine-v2.spec.ts` |
| CA16 | Só tokens v2: `src/app/login/` e `src/components/night-mode/` não usam utilitários do Cabine atual (`bg-background`, `bg-muted`, `bg-primary`, `text-primary-foreground`, `text-foreground`, `text-muted-foreground`, `text-destructive`, `border-border`, `rounded-base`, `outline-ring`, `shadow-primary-hover`, `*-night-background`, `*-night-foreground`, `*-night-muted` e afins). O `V2_ALLOWED` do `src/app/globals.test.ts` passa a incluir as duas pastas. | unitário — `src/app/globals.test.ts` |
| CA17 | Contraste do login: todo texto usa `--v2-foreground`, `--v2-muted` ou `--v2-danger` sobre `--v2-surface` composto na atmosfera ou `--v2-control`, e `--v2-on-accent` sobre `--v2-accent`, pares já testados com ≥ 4,5:1. Nenhum token novo além dos três `--v2-night-*`. | manual — leitura do diff; unitário — `src/app/globals.test.ts` |
| CA18 | O que já funciona continua: `make test` e `make e2e` verdes, inclusive login, PWA, shell, preferências, identidade e painéis migrados. | e2e — `make e2e`; unitário — `make test` |
| CA19 | O `docs/design.md` ganha, na seção "Cabine v2", as subseções "Login (Cabine v2)" e "Modo noturno (Cabine v2)", com composição, cookie de identidade, tabelas de expressão, escada de baixo brilho com os valores e o contraste, ausência de movimento e o que ficou fora; a frase "cada tela segue o Cabine atual até a issue dela migrar" e a seção antiga "Modo noturno" passam a apontar para o v2, e o "Histórico" ganha uma linha. | manual — leitura do `docs/design.md` no PR |
| CA20 | O usuário aprova a estética do login e do modo noturno nas três identidades pelas capturas `login` e `modo-noturno`. | manual — aprovação do usuário no PR (portão estético do PRD) |

**Casos adversariais:** cookie `skopia-identity` forjado (valor desconhecido, HTML, vazio, muito longo) — CA4; credenciais por GET e senha com HTML — CA1; limite de tentativas — CA3 (unitário) e o limite do Better Auth sem mudança (CA1); sessão ausente no `/` — continua redirecionando a `/login` (SPEC-6), sem mudança; texto malicioso na data ou no clima não se aplica (vêm de formatação local e números).

## Fora de escopo
- Pixel shift, níveis de luminosidade, ajuste noturno por toque e ativação pelo pôr do sol: opcionais e condicionados a teste físico (PRD, F6).
- Login no tema claro ou com a cor de ação do usuário: sem sessão, só a identidade vem do cookie.
- Agenda, tarefas, Spotify, status de rede ou marca no modo noturno, como nos mockups.
- Mudanças em `src/lib/auth/`, `src/proxy.ts`, no limite de tentativas, na duração da sessão ou no `Sair`.
- Validação de sessão em PWA standalone e atrás de proxy reverso, e Safari/WebKit no iPhone 8: M7 (#53).

## Desenho técnico
**Arquivos e módulos:**
- `src/app/login/page.tsx` e `src/app/login/login-form.tsx`: composição e classes v2; a lógica de envio e de mensagens não muda.
- `src/lib/preferences/identity-cookie.ts` (novo): nome do cookie, opções e `parseIdentityCookie` (só os três valores).
- `src/lib/preferences/current.ts`: sem sessão, lê o cookie com `cookies()` do `next/headers`.
- `src/app/settings/actions.ts`: grava o cookie depois de salvar.
- `src/components/night-mode/night-mode-layer.tsx` e `night-weather.tsx`: composição, relógio display e classes noturnas v2.
- `src/app/globals.css`: os três tokens `--v2-night-*` nos blocos das identidades e seus utilitários; saem os `--night-*` sem uso.
- `src/lib/cabine-v2/classes.ts`: classes repetidas do login (cartão, campo, botão) e do noturno, se houver.
- Testes: `e2e/login-cabine-v2.spec.ts` e `e2e/night-mode-cabine-v2.spec.ts` (novos); `e2e/telas/login.spec.ts` e `e2e/telas/modo-noturno.spec.ts` (reescritos); `login-form.test.tsx`, `night-mode-layer.test.tsx`, `current.test.ts`, `actions.test.ts` e `globals.test.ts`.
- `docs/design.md`: as subseções do CA19.

**Dados:** nenhum. Sem migração. Um cookie novo, só de apresentação.

**Interfaces:**
- `NightModeLayer({ now, weatherLocation, userId })`, `NightWeather({ location })` e `LoginForm()`: as mesmas de hoje.
- `parseIdentityCookie(value: string | undefined): Identity` e `IDENTITY_COOKIE`.

**Decisões:**
- **Identidade no login por cookie de apresentação gravado ao salvar Configurações.** Sem sessão não há como ler `user_preferences`, e o PRD pede o login nas três identidades. O cookie só carrega um de três nomes, é validado contra a lista e não muda nada da autenticação. Alternativa descartada: login sempre em `cockpit`, mais simples, mas com a tela de entrada desencontrada da identidade escolhida.
- **Login continua escuro e sem fonte display:** mantém a decisão registrada no `docs/design.md` e a página leve; a marca usa o Atkinson 600, como a marca do shell.
- **Escada noturna por identidade com teto de brilho:** o matiz da identidade entra só na cor, com a luminância presa à de hoje. Alternativa descartada: usar `--v2-foreground`/`--v2-muted`/`--v2-accent`, que chegam a 17:1 sobre o preto e anulariam o baixo brilho.
- **Relógio na fonte display da identidade:** é o que mais carrega a identidade no noturno, sem custo de rede (o `/` já baixou a fonte).
- **Sem `WeatherGlyph` no noturno:** ele usa `--v2-surface-raised` e `--v2-accent`, claros demais; fica o `WeatherIcon` de traço único.
- Branch de trabalho: o ambiente desta sessão exige a branch `claude/project-thread-30qfj4`, em vez de `feat/72-login-modo-noturno-cabine-v2`. O PR registra a exceção.

**Fontes da documentação:**
- Next.js 16 (`cookies()` em Server Components, só leitura, e em Server Actions, com escrita): a conferir na implementação pela documentação oficial.
- Better Auth (critério de cookies `Secure` pela URL base): a conferir no `src/lib/auth/index.ts` e na documentação.
- Playwright 1.65 (`javaScriptEnabled`, `context.addCookies`, `page.route`, `page.clock`, `ariaSnapshot`): já usados nos e2e do projeto.

**ADR:** nenhum.

## Testes
- **Unitários (`make test`):** `login-form.test.tsx` (CA3), `current.test.ts` e `actions.test.ts` (CA4), `night-mode-layer.test.tsx` (CA9), `globals.test.ts` (CA10, CA16, CA17).
- **Ponta a ponta (`make e2e`):**
  - `e2e/login-cabine-v2.spec.ts`, num laço pelas 3 identidades (cookie) × 4 viewports: SSR (CA2), cookie (CA4), rolagem e colisão (CA5), expressão e árvore (CA6), foco (CA7), fontes (CA8), movimento (CA15);
  - `e2e/night-mode-cabine-v2.spec.ts`, num laço pelas 3 identidades × 2 temas × 4 viewports, com `setPreferences` e `page.clock`: foco (CA7), cores (CA11), relógio (CA12), rolagem (CA13), expressão (CA14), movimento (CA15);
  - os e2e atuais (CA1, CA9, CA18).
- **Capturas (`make screenshots`):** `e2e/telas/login.spec.ts` e `e2e/telas/modo-noturno.spec.ts`, com os estados das telas.

## Passos de produção
nenhum. Depois do deploy, salvar Configurações uma vez faz o login passar a mostrar a identidade escolhida.

## Riscos e dúvidas
- **Geist 200 no noturno:** o traço fino em cinza baixo pode ficar fraco no LCD do iPhone 8; se a homologação (#53) mostrar pouca leitura, o `ambient` pode subir o peso só no noturno.
- **Relógio grande em 667 × 375:** a fórmula dá cerca de 120 px; com a coluna lateral, a linha precisa caber em 635 px. O CA12 e o CA13 garantem; se faltar espaço no `precision` (fonte larga), o teto cai.
- **Cookie só depois de salvar:** quem nunca salvar Configurações neste navegador vê o login em `cockpit`.
- **Portão estético:** obrigatório e pode pedir mais de uma rodada.

## Histórico
- 2026-12-09: criação.
- 2026-12-09: aprovada. Implementação: a coluna lateral do noturno tem até 192 px, e a data quebra em duas linhas quando não cabe; as classes com variantes compostas ficam escritas por inteiro em `src/lib/cabine-v2/classes.ts`, para o Tailwind encontrá-las.
