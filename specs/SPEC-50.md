# SPEC-50: Isolamento de falhas de renderização por painel no carrossel (ErrorBoundary por painel com recuperação)

**Issue:** #50 · **PRD:** base, F2 (M5 · item 21) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** P
**Status:** rascunho · **Atualizada em:** 2026-12-05

## Contexto
No marco M5 (Consolidação operacional, item 21 do fatiamento em `docs/prd.md`), o skopia precisa recuperar a paridade operacional do Focus Dock em resiliência de interface: uma falha inesperada de renderização React em um painel não pode derrubar a página inicial inteira nem impedir o uso dos outros seis painéis do carrossel (`F2`). Hoje, em `src/components/carousel/carousel.tsx`, cada `panel.content` é renderizado diretamente dentro do trilho do carrossel sem `ErrorBoundary` individual, de modo que qualquer exceção de renderização num único painel desmonta toda a aplicação na rota `/`. Esta issue isola cada painel com um `PanelErrorBoundary` próprio coerente com o Design System Cabine (`docs/design.md`), exibindo um fallback calmo em português com recuperação em um toque (`"Tentar novamente"`) e mantendo intactos os demais painéis, a navegação do carrossel, o modo noturno e o acesso às Configurações.

## Objetivo
Cada painel do carrossel passa a ser isolado por um `ErrorBoundary` individual que captura falhas de renderização React apenas naquele painel, registra o erro com o identificador do painel no console e exibe um fallback acessível no padrão Cabine com o botão `"Tentar novamente"` para remontar somente o painel afetado, sem derrubar os demais painéis nem a navegação do carrossel.

## Comportamento esperado

### 1. Isolamento por painel no carrossel
- Em `src/components/carousel/carousel.tsx`, cada painel renderizado dentro de `<div key={panel.id} role="group" aria-roledescription="painel" ...>` tem seu `{panel.content}` envolvido por `<PanelErrorBoundary panelId={panel.id} panelTitle={panel.title}>`.
- O `<div role="group">` (incluindo `inert={position !== index}`, `aria-label` e `h-dvh w-dvw shrink-0`) permanece **fora** do `PanelErrorBoundary`, garantindo que o trilho, a geometria de tela cheia, a acessibilidade do carrossel e o atributo `inert` dos painéis fora da tela permaneçam intactos mesmo quando um painel falha.
- No `PanelDeck` (`src/app/panel-deck.tsx`), `RefreshRuntimeProvider`, `NightModeLayer`, `ProductivityAlertObserver` e o link `"Configurações"` permanecem fora dos boundaries individuais; já o `PanelScope` de cada painel está dentro de `panel.content`, de modo que o painel em falha desmonta suas inscrições `useSource` enquanto estiver no fallback e as retoma automaticamente ao ser remontado na recuperação.
- No caminho saudável (sem erro), o `PanelErrorBoundary` não altera o layout nem adiciona contêineres extras ao DOM (retorna apenas `<Fragment key={retryCount}>{children}</Fragment>`).

### 2. Fluxo de falha, registro e recuperação

| Situação | O que acontece |
|---|---|
| Painel atual lança erro na renderização React | O `PanelErrorBoundary` captura o erro via `getDerivedStateFromError` e `componentDidCatch`, registra no console via `console.error` com `panelId`, `error` e `errorInfo.componentStack`, e exibe o fallback apenas naquele painel. Os demais painéis e o restante da página continuam funcionando sem recarregar. |
| Usuário navega a partir de um painel em fallback | Swipe, setas do teclado (`ArrowLeft`/`ArrowRight`), setas da tela (`Painel anterior`/`Próximo painel`), pontos de navegação e o link `"Configurações"` funcionam normalmente (inclusive respeitando as pontas do carrossel). Os outros painéis exibem seu conteúdo normal e preservam seu estado interno. |
| Usuário toca em `"Tentar novamente"` no painel em falha | O `PanelErrorBoundary` limpa o estado de erro (`hasError: false`) e incrementa `retryCount`, forçando a remontagem limpa apenas da subárvore daquele painel (`key={retryCount}`), sem recarregar a página e sem desmontar ou reiniciar os demais painéis. |
| Falha persiste após `"Tentar novamente"` (inclusive cliques repetidos) | O `PanelErrorBoundary` captura a nova exceção, registra novamente via `console.error` com `panelId` e volta a exibir o estado de fallback de forma estável, sem vazar erro para o carrossel. |
| Painel fora da tela (`inert`) lança erro | O erro é capturado pelo boundary daquele painel e registrado via `console.error`; o painel atual não é afetado e o atributo `inert` impede que o fallback ou seu botão recebam foco fora da tela. Ao navegar até o painel afetado, o `inert` sai e o fallback fica visível e interativo. |
| Dois ou mais painéis falham simultaneamente | Cada painel afetado exibe seu próprio fallback com o respectivo `panelTitle`; os painéis saudáveis permanecem intactos; clicar em `"Tentar novamente"` num painel recupera apenas aquele painel, sem alterar o outro painel em falha. |
| Falha no primeiro, no último ou no único painel | O fallback funciona da mesma forma e as regras de ponta do carrossel (setas desabilitadas nas pontas) permanecem inalteradas. |
| Erro contém texto técnico, stack trace ou HTML/script na mensagem | Nenhum dado vindo de `error.message`, `error.stack` ou `errorInfo.componentStack` é exibido na interface; apenas a mensagem fixa em português e o `panelTitle` aparecem no DOM. |

### 3. Planejamento visual e experiência do fallback (Cabine)
- **Objetivo da experiência:** comunicar de relance, sem ruído visual nem termos técnicos, que apenas aquele painel falhou e que o restante do skopia segue operável, oferecendo recuperação em um único toque.
- **Hierarquia das informações:**
  1. Identificação do painel afetado (`panelTitle`), em rótulo 12 px maiúsculas com espaçamento `0.08em` (`--muted-foreground`).
  2. Mensagem principal de erro: `"Erro ao exibir este painel."`, em `<h2>` 16 px peso 600 (`--destructive`).
  3. Mensagem auxiliar curta: `"Os outros painéis continuam funcionando normalmente."`, em 14 px (`--muted-foreground`).
  4. Ação principal única: botão primário `"Tentar novamente"` (`--primary` / `--primary-foreground`, altura mínima 44 px, raio 14 px, foco com anel de 3 px em `--ring`, escala `0.96` em 150 ms ao pressionar respeitando `motion-reduce:transition-none` e sombra apenas no hover via `--shadow-primary-hover`).
- **Composição e restrições do dispositivo físico (667 × 375 px em paisagem e 390 × 844 px em retrato):**
  - Contêiner `<section aria-label={panelTitle}>` ocupando `h-full`, sem rolagem interna (`overflow-hidden`), com padding que respeita independentemente `env(safe-area-inset-*)` e reserva folga lateral (`+3rem`) para as setas do carrossel, folga inferior (`+2.75rem`) para os pontos de navegação e folga superior em retrato (`portrait:pt-[calc(env(safe-area-inset-top)+4rem)]`) para o link `"Configurações"`.
  - Cartão central compacto (`w-full max-w-sm`, `rounded-card`, `border border-border`, `bg-card`, `p-6`, `gap-4`, sem sombra em repouso), usando `role="alert"` no cartão de erro para anúncio acessível quando o painel estiver ativo.
  - Nenhum token ou regra de `docs/design.md` é alterado e nenhuma cor solta (`#...`) é usada no componente.

### 4. Gatilho controlado para verificação ponta a ponta e screenshots
- Em ambiente normal (produção ou desenvolvimento sem `E2E_TEST=1`), nenhum gatilho de falha é ativado: `src/app/page.tsx` ignora completamente os parâmetros `e2eFailPanel` e `e2eFailMode`.
- Exclusivamente quando `process.env.E2E_TEST === "1"` no servidor (variável já definida em `playwright.config.ts` e herdada por `playwright.telas.config.ts`):
  - `/?e2eFailPanel=<id>` (opcionalmente combinado com `panel=<id>` e `e2eFailMode=once|always`, padrão `"once"`) envolve apenas o painel cujo `panel.id === e2eFailPanel` com `E2EPanelFault`.
  - O `E2EPanelFault` renderiza `children` normalmente durante o SSR e a hidratação (evitando erro 500 de SSR e hydration mismatch) e dispara a falha de renderização React no cliente logo após a montagem (`useEffect` → `setShouldThrow(true)` → `throw` no render), permitindo testar o `PanelErrorBoundary` real no navegador.
  - No modo `"once"`, após falhar uma vez, a remontagem acionada por `"Tentar novamente"` renderiza o painel real com sucesso; no modo `"always"`, a remontagem volta a falhar para verificar falha persistente.
  - Valores vazios, inexistentes ou maliciosos em `e2eFailPanel` não coincidem com nenhum `panel.id` e não afetam nenhum painel.

## Telas

### erro-painel-carrossel
**Rota:** `/` (exibida no slot do painel afetado dentro do carrossel; em `make screenshots`, acessada via `/?panel=weather&e2eFailPanel=weather`)

**O que aparece:**
- O carrossel completo com fundo `--background`, setas laterais (`Painel anterior` e `Próximo painel`), barra de pontos de navegação no rodapé (com o ponto do painel atual destacado em `--accent`) e o link fantasma `"Configurações"` no canto superior direito.
- No centro do painel afetado, respeitando as bordas seguras (`safe-area-inset-*`) e sem sobrepor setas, pontos nem `"Configurações"`, um cartão Cabine (`--card`, fio 1 px em `--border`, raio 16 px, largura máxima `384 px`, sem sombra) contendo:
  - o rótulo do painel em 12 px maiúsculas `--muted-foreground` (ex.: `CLIMA`);
  - o título de erro `"Erro ao exibir este painel."` em 16 px peso 600 `--destructive`;
  - o texto auxiliar `"Os outros painéis continuam funcionando normalmente."` em 14 px `--muted-foreground`;
  - o botão primário `"Tentar novamente"` (`--primary` / `--primary-foreground`, alvo de toque ≥ 44 px, raio 14 px).

**Ações:**
- Tocar em `"Tentar novamente"` → limpa o erro do `PanelErrorBoundary` daquele painel e remonta apenas o painel afetado, restaurando seu conteúdo normal sem recarregar a página.
- Deslizar (swipe), usar `ArrowLeft`/`ArrowRight`, tocar nas setas laterais ou nos pontos de navegação → navega normalmente para os outros painéis saudáveis do carrossel.
- Tocar em `"Configurações"` → navega para `/settings`.

**Estados:**
| Estado | Como chegar | Captura |
|---|---|---|
| padrao | Abrir `/?panel=weather&e2eFailPanel=weather` autenticado (painel Clima em fallback no meio do carrossel, exibindo ambas as setas habilitadas, pontos e `"Configurações"`) | sim |
| falha-persistente | Abrir `/?panel=weather&e2eFailPanel=weather&e2eFailMode=always` e tocar em `"Tentar novamente"` | não — visualmente idêntico ao estado `padrao` |

**Referência:** nenhuma

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Quando um painel do carrossel lança erro durante a renderização React, apenas esse painel exibe o fallback; os demais painéis continuam montados, acessíveis e com seu estado interno preservado, sem derrubar o app nem recarregar a página. | unitário (`src/components/carousel/carousel.test.tsx`) e e2e (`e2e/carousel.spec.ts`) |
| CA2 | O fallback exibe o título do painel afetado, `"Erro ao exibir este painel."`, `"Os outros painéis continuam funcionando normalmente."` (em contêiner com `role="alert"`) e o botão `"Tentar novamente"`, sem exibir `error.message`, `error.stack` nem `componentStack` na tela, usando apenas tokens de `docs/design.md` e sem alterar `docs/design.md`. | unitário (`src/components/carousel/panel-error-boundary.test.tsx`), e2e (`e2e/carousel.spec.ts`) e manual por busca (`grep -rnE '#[0-9a-fA-F]{3,6}' src/components/carousel` sem resultado; `git diff origin/main -- docs/design.md` vazio) |
| CA3 | Em `componentDidCatch`, o `PanelErrorBoundary` chama `console.error` com o `panelId` do painel afetado, o erro capturado e `errorInfo.componentStack`, sem telemetria externa e sem alterar ou duplicar o tratamento de erros de rede/API do `SourceStatus`. | unitário (`src/components/carousel/panel-error-boundary.test.tsx`) e e2e (`e2e/carousel.spec.ts` conferindo erro no console com `panelId`) |
| CA4 | Tocar em `"Tentar novamente"` reseta apenas o `PanelErrorBoundary` daquele painel e remonta apenas o painel afetado, restaurando a exibição normal sem recarregar a página e preservando o estado dos demais painéis. | unitário (`src/components/carousel/panel-error-boundary.test.tsx`, `src/components/carousel/carousel.test.tsx`) e e2e (`e2e/carousel.spec.ts`) |
| CA5 | **Caso de borda (falha persistente):** quando o painel volta a lançar erro após o clique em `"Tentar novamente"` (inclusive em cliques repetidos), o boundary volta a capturar o erro, registra novamente via `console.error` com `panelId` e mantém o fallback estável sem derrubar o carrossel. | unitário (`src/components/carousel/panel-error-boundary.test.tsx`) e e2e (`e2e/carousel.spec.ts` com `e2eFailMode=always`) |
| CA6 | Com um painel em fallback, a navegação por swipe, setas do teclado (`ArrowLeft`/`ArrowRight`), setas da tela, pontos de navegação e o link `"Configurações"` permanecem funcionais, respeitando as pontas do carrossel (incluindo falha no primeiro, no último ou no único painel). | unitário (`src/components/carousel/carousel.test.tsx`) e e2e (`e2e/carousel.spec.ts`) |
| CA7 | **Caso de borda (painel fora da tela com `inert` e falha simultânea):** um painel fora da tela em falha permanece contido no `<div role="group" inert>` (sem interferir no painel atual nem receber foco fora da tela) e fica interativo ao navegar até ele; com dois painéis em falha simultânea, cada um mostra seu título e recuperar um não altera o outro nem os painéis saudáveis. | unitário (`src/components/carousel/carousel.test.tsx`) |
| CA8 | Em `667 × 375 px` (paisagem), o fallback não gera rolagem interna nem overflow (`scrollWidth <= innerWidth` e `scrollHeight <= innerHeight`), aplica `safe-area-inset-*` nas quatro bordas sem sobrepor as setas laterais, os pontos inferiores nem `"Configurações"`, e o botão `"Tentar novamente"` tem alvo de toque ≥ `44 × 44 px` e anel de foco em `--ring`. | unitário (`src/components/carousel/panel-error-boundary.test.tsx`) e e2e (`e2e/carousel.spec.ts` conferindo `boundingBox()` ≥ 44 px, não sobreposição e dimensões do documento) |
| CA9 | **Caso adversarial (entrada vazia, inválida ou maliciosa e proteção em produção):** fora de `E2E_TEST=1`, `src/app/page.tsx` ignora `e2eFailPanel` e `e2eFailMode`; sob `E2E_TEST=1`, valores vazios, desconhecidos ou maliciosos (`e2eFailPanel=`, `e2eFailPanel=<script>alert(1)</script>`) não derrubam nenhum painel nem injetam HTML/script; erros de renderização com conteúdo malicioso na mensagem (`<img src=x onerror=alert(1)>`) nunca são renderizados no DOM do fallback. | unitário (`src/app/page.test.tsx`, `src/components/carousel/panel-error-boundary.test.tsx`) e e2e (`e2e/carousel.spec.ts`) |
| CA10 | **Caso adversarial (sessão expirada ou ausente):** acessar `/` (inclusive `/?e2eFailPanel=weather`) sem sessão ou com cookie de sessão expirado/inválido continua respondendo `307` para `/login`, sem expor nenhum painel nem o gatilho E2E. | e2e (`e2e/carousel.spec.ts` com contexto HTTP sem sessão e com cookie inválido) |
| CA11 | `make lint`, `make test`, `make e2e` e `make build` passam verdes, e `make screenshots` gera `screenshots/erro-painel-carrossel--padrao--celular.png` e `screenshots/erro-painel-carrossel--padrao--computador.png`. | e2e (`e2e/telas/erro-painel-carrossel.spec.ts` via `make screenshots`), comandos locais (`make lint`, `make test`, `make e2e`, `make build`) e CI (`check`, `e2e`, `image`) |

**Casos adversariais não aplicáveis:** ID de outro usuário na URL ou na API — o carrossel renderiza os painéis do usuário único autenticado sem ler nem alterar registros por ID na URL ou na API; duplo envio — o botão `"Tentar novamente"` apenas reseta o estado local do `ErrorBoundary` no cliente sem enviar mutação ao servidor (cliques repetidos são verificados no CA5); abuso de limite — a issue não introduz regra de limite de tamanho, quantidade ou frequência.

## Fora de escopo
- Tratamento de erros de rede/API, estados de atualização ou retry de requisições (já cobertos pelo runtime `F11` e por `SourceStatus`).
- Telemetria externa, envio de erros para serviços de terceiros (ex.: Sentry) ou gravação de logs de erro no banco de dados.
- `app/error.tsx` / `app/global-error.tsx` para falhas fora dos painéis do carrossel (ex.: erros de rota/servidor em `/settings` ou `/login`).
- Alteração de tokens ou regras do Design System Cabine (`docs/design.md`).
- Alteração de schema de banco de dados, migrações ou política de proxy/autenticação.

## Desenho técnico

**Arquivos e módulos:**
- **Criados:**
  - `src/components/carousel/panel-error-boundary.tsx` — Client Component de classe `PanelErrorBoundary` com `static getDerivedStateFromError`, `componentDidCatch` (`console.error` com `panelId`, `error` e `errorInfo.componentStack`), reset de estado + `retryCount` para remontagem isolada e UI de fallback no padrão Cabine.
  - `src/components/carousel/panel-error-boundary.test.tsx` — testes unitários do `PanelErrorBoundary` (render saudável sem nó extra, captura de erro, ocultação de detalhes técnicos/maliciosos, registro em `console.error` com `panelId`, recuperação com remontagem via `"Tentar novamente"`, falha persistente e cliques repetidos, classes de acessibilidade, alvo de toque e `safe-area-inset-*`).
  - `src/components/carousel/e2e-panel-fault.tsx` — Client Component mínimo `E2EPanelFault` (e auxiliar `resetE2EPanelFaults` para testes), usado exclusivamente por `src/app/page.tsx` quando `process.env.E2E_TEST === "1"`, que dispara erro de renderização React no cliente após hidratação nos modos `"once"` ou `"always"`.
  - `e2e/telas/erro-painel-carrossel.spec.ts` — captura `erro-painel-carrossel--padrao--celular.png` e `erro-painel-carrossel--padrao--computador.png` pelo alvo `make screenshots`.
- **Alterados:**
  - `src/components/carousel/carousel.tsx` — envolver `{panel.content}` com `<PanelErrorBoundary panelId={panel.id} panelTitle={panel.title}>` dentro do `<div key={panel.id} role="group" ...>` de cada painel.
  - `src/components/carousel/carousel.test.tsx` — testes de integração cobrindo isolamento de falha de um painel, preservação do estado dos painéis irmãos, navegação por swipe/teclado/setas/pontos, pontas e painel único em falha, `inert` em painel fora da tela em falha, falha simultânea em dois painéis e recuperação isolada.
  - `src/app/page.tsx` — aceitar `e2eFailPanel?: string` e `e2eFailMode?: string` em `searchParams` e, **somente quando `process.env.E2E_TEST === "1"`**, envolver o conteúdo do painel cujo `panel.id === e2eFailPanel` com `<E2EPanelFault>`.
  - `src/app/page.test.tsx` — testes unitários garantindo que `e2eFailPanel` é completamente ignorado fora de `E2E_TEST=1` e que valores vazios/inválidos/maliciosos sob `E2E_TEST=1` não derrubam nenhum painel.
  - `e2e/carousel.spec.ts` — casos ponta a ponta para isolamento, registro no console com `panelId`, navegação intacta com painel em fallback, layout em `667 × 375 px` (alvo ≥ 44 px, sem sobreposição, sem overflow), recuperação em um toque, falha persistente (`e2eFailMode=always`), entrada inválida/maliciosa na URL e bloqueio sem sessão/com cookie inválido (`307` para `/login`).
- **Conferidos e mantidos sem alteração:**
  - `src/app/panel-deck.tsx` — já passa `panels` com `PanelScope` para `<Carousel />`; o isolamento dentro de `Carousel` protege automaticamente `PanelDeck` e qualquer outro uso do componente.
  - `docs/design.md` — já existe e permanece inalterado.
  - `Makefile`, `playwright.config.ts`, `playwright.telas.config.ts`, `Dockerfile` e `next.config.ts` — `make screenshots` e `E2E_TEST: "1"` já existem e o build `standalone` empacota os novos componentes automaticamente.

**Dados:** nenhuma alteração de tabela, coluna ou migração.

**Interfaces:**
- `export type PanelErrorBoundaryProps = { panelId: string; panelTitle: string; children: ReactNode }` e `export class PanelErrorBoundary extends Component<PanelErrorBoundaryProps, PanelErrorBoundaryState>` em `src/components/carousel/panel-error-boundary.tsx`:
  - Estado interno: `{ hasError: boolean; retryCount: number }`.
  - `static getDerivedStateFromError(): Pick<PanelErrorBoundaryState, "hasError">` → retorna `{ hasError: true }`.
  - `componentDidCatch(error: Error, errorInfo: ErrorInfo): void` → registra `console.error(\`[PanelErrorBoundary] Erro ao renderizar o painel "${this.props.panelId}"\`, error, errorInfo.componentStack)`.
  - `handleReset = (): void` → `this.setState((prev) => ({ hasError: false, retryCount: prev.retryCount + 1 }))`.
  - Quando `hasError === false`: renderiza `<Fragment key={this.state.retryCount}>{this.props.children}</Fragment>`.
  - Quando `hasError === true`: renderiza `<section aria-label={panelTitle}>` com o cartão `role="alert"` (título do painel, `"Erro ao exibir este painel."`, `"Os outros painéis continuam funcionando normalmente."` e `<button type="button" onClick={this.handleReset}>Tentar novamente</button>`).
- `export type E2EFaultMode = "once" | "always"` e `export function E2EPanelFault({ panelId, mode, children }: { panelId: string; mode: E2EFaultMode; children: ReactNode })` em `src/components/carousel/e2e-panel-fault.tsx`.
- `Carousel` (`src/components/carousel/carousel.tsx`): mantém exatamente a mesma assinatura pública (`Panel` e `CarouselProps`), sem quebra de contrato para consumidores existentes.

**Decisões:**
- **Ação de recuperação isolada no fallback (recomendação da triagem):** botão `"Tentar novamente"` (alvo de toque ≥ 44 px) que reseta o estado do `PanelErrorBoundary` e remonta apenas o painel afetado via `retryCount`, porque o PRD (`docs/prd.md`, Requisitos não funcionais) exige alvos de toque de pelo menos 44 px, até dois toques por ação e preservação dos demais painéis. Alternativa descartada: recarregar a página inteira (`window.location.reload()`), que interromperia todos os painéis e timers ativos.
- **Exibição calma em português e log técnico no console (recomendação da triagem):** mostrar mensagem curta e fixa em português no fallback (sem `error.message`, `error.stack` nem `componentStack`) e registrar o erro com `panelId` via `console.error` em `componentDidCatch`, porque o PRD (`docs/prd.md`) define interface em português, leitura de relance e baixa carga cognitiva (além de evitar vazamento ou injeção de conteúdo técnico/malicioso na UI). Alternativa descartada: exibir detalhes técnicos do erro ou stack trace na tela.
- **Escopo restrito a falhas de renderização React por painel (recomendação da triagem):** cobrir apenas falhas de renderização React dentro de cada painel do carrossel, sem duplicar o tratamento de erros de rede/API já coberto pelo runtime de atualização (`F11` / `SourceStatus`) nem adicionar telemetria externa. Alternativa descartada: enviar erros para serviço externo de monitoramento ou centralizar erros de rede no boundary.
- **Posicionar `PanelErrorBoundary` dentro de `Carousel` envolvendo `{panel.content}`:** mantém `<div role="group" inert={position !== index}>` fora do boundary, protege automaticamente todos os consumidores de `Carousel` (inclusive `PanelDeck`) e garante que `PanelScope` desmonte e remonte junto com o painel afetado sem afetar `RefreshRuntimeProvider`, `NightModeLayer` nem `"Configurações"`. Alternativa descartada: colocar o boundary em `PanelDeck` fora do `Carousel` ou fora do `<div role="group">`, o que deixaria o `Carousel` desprotegido em uso direto ou quebraria o atributo `inert` e a geometria do trilho.
- **Implementar `PanelErrorBoundary` como Class Component nativo do React (sem dependência externa):** no React 19.3.1, Error Boundaries exigem `getDerivedStateFromError` e `componentDidCatch` em componente de classe; implementar ~60 linhas próprias evita adicionar uma dependência nova (`react-error-boundary`) para um único caso simples e dá controle exato sobre o log e a UI Cabine. Alternativa descartada: instalar `react-error-boundary`.
- **Gatilho E2E no cliente condicionado a `process.env.E2E_TEST === "1"` em `src/app/page.tsx`:** permite comprovar isolamento, layout real em `667 × 375 px`, recuperação e capturas do `make screenshots` contra o build de produção sem risco em produção (ignorado fora de `E2E_TEST=1`) e sem disparar erro durante o SSR (dispara apenas após hidratação no cliente). Alternativa descartada: criar uma rota pública de debug ou depender apenas de testes unitários sem evidência E2E e sem screenshot real.

**Fontes da documentação:**
- `react` `19.3.1` (`@types/react` `19.3.0`) — definições locais instaladas (`/home/fernando/projetos/skopia/node_modules/@types/react/index.d.ts`: `ComponentLifecycle.componentDidCatch`, `StaticLifecycle.getDerivedStateFromError` e `interface ErrorInfo`), confirmando a assinatura de Error Boundaries por componente de classe.
- `next` `16.4.6` — `package.json` e uso existente de `searchParams` assíncrono em Server Component em `src/app/page.tsx`.
- `@playwright/test` `1.65.1` — `package.json`, `playwright.config.ts` (que injeta `E2E_TEST: "1"` no servidor de teste) e `playwright.telas.config.ts`.
- `gh` `2.106.0` — nenhum comando do `gh` citado no desenho técnico.

**ADR:** nenhum (segue os ADRs 0001, 0002, 0003 e 0004 já aceitos no projeto).

## Testes
- **Unitários (`make test`):**
  - `src/components/carousel/panel-error-boundary.test.tsx`:
    - Renderiza `children` normalmente sem erro e sem wrapper extra (CA1).
    - Ao lançar erro no render, exibe o título do painel, `"Erro ao exibir este painel."`, `"Os outros painéis continuam funcionando normalmente."` dentro de `role="alert"` e o botão `"Tentar novamente"`, sem exibir `error.message`, `error.stack`, `componentStack` nem conteúdo malicioso como `<img src=x onerror=alert(1)>` (CA2, CA9).
    - Registra em `console.error` com `panelId`, `error` e `componentStack` (CA3).
    - Ao clicar em `"Tentar novamente"`, reseta o boundary, remonta a subárvore (novo mount, estado reiniciado) e volta a renderizar o conteúdo normal (CA4).
    - Em falha persistente (inclusive cliques repetidos em `"Tentar novamente"`), volta a capturar, registra novamente no `console.error` com `panelId` e mantém o fallback (CA5).
    - Confere classes de `safe-area-inset-*` nas quatro bordas, `min-h-11`, `focus-visible:outline-ring` e uso exclusivo de tokens Cabine (CA2, CA8).
  - `src/components/carousel/carousel.test.tsx`:
    - Um painel que lança erro exibe seu fallback enquanto os outros painéis seguem renderizados e preservam estado interno entre navegações e após a recuperação do painel afetado (CA1, CA4).
    - Com um painel em fallback, swipe, setas do teclado (`ArrowLeft`/`ArrowRight`), setas da tela e pontos funcionam, inclusive com falha no primeiro, no último e no único painel (CA6).
    - Painel fora da tela em falha permanece dentro do `<div role="group" inert>` sem interferir no painel atual e fica interativo ao navegar até ele; dois painéis em falha simultânea exibem seus respectivos títulos e recuperar um mantém o outro em fallback (CA7).
  - `src/app/page.test.tsx`:
    - Sem `E2E_TEST=1`, `Home({ searchParams: Promise.resolve({ e2eFailPanel: "today" }) })` ignora o parâmetro e renderiza o painel Hoje normalmente (CA9).
    - Com `E2E_TEST=1`, valores vazios, desconhecidos ou maliciosos (`""`, `"inexistente"`, `"<script>alert(1)</script>"`) em `e2eFailPanel` não derrubam nenhum painel (CA9).
- **Ponta a ponta (`make e2e` e `make screenshots`):**
  - `e2e/carousel.spec.ts`:
    - Abre `/?panel=weather&e2eFailPanel=weather`: confirma fallback do painel Clima (`role="alert"`, `"Erro ao exibir este painel."`, botão `"Tentar novamente"`), ausência de stack trace, registro no console contendo `"weather"`, e navegação intacta por swipe, teclado, setas e pontos para painéis saudáveis (ex.: Hoje e Tarefas) e acesso ao link `"Configurações"` (CA1, CA2, CA3, CA6).
    - Em `667 × 375 px`: confere `boundingBox()` do botão `"Tentar novamente"` ≥ `44 × 44 px`, ausência de sobreposição entre o cartão/botão e as setas laterais, os pontos inferiores e `"Configurações"`, e `scrollWidth <= innerWidth` / `scrollHeight <= innerHeight` (CA8).
    - Volta ao painel Clima e clica em `"Tentar novamente"`: confirma que a página não recarregou e o painel Clima volta a exibir seu conteúdo normal (CA4).
    - Abre `/?panel=weather&e2eFailPanel=weather&e2eFailMode=always`: clica em `"Tentar novamente"` repetidas vezes e confirma que o fallback permanece estável e a navegação segue operável (CA5).
    - **Caso adversarial (CA9):** abre `/?e2eFailPanel=` e `/?e2eFailPanel=%3Cscript%3Ealert(1)%3C%2Fscript%3E`, confirmando que o painel Hoje carrega normalmente, sem fallback e sem execução/injeção de script.
    - **Caso adversarial (CA10):** com contexto HTTP sem sessão e com cookie de sessão inválido, `GET /?e2eFailPanel=weather` responde `307` para `/login`.
  - `e2e/telas/erro-painel-carrossel.spec.ts` (via `make screenshots`):
    - Gera `screenshots/erro-painel-carrossel--padrao--celular.png` e `screenshots/erro-painel-carrossel--padrao--computador.png` abrindo `/?panel=weather&e2eFailPanel=weather` com relógio fixo e preferências limpas (CA11).
- **Comandos:** `make lint`, `make test`, `make e2e`, `make screenshots`, `make build`.

## Passos de produção
nenhum

## Riscos e dúvidas
- **Ruído de `console.error` nos testes unitários:** o React 19 e o `componentDidCatch` emitem mensagens em `console.error` quando um `ErrorBoundary` captura um erro no jsdom; os testes devem espionar `console.error` com `vi.spyOn(console, "error").mockImplementation(() => {})` (e restaurar no `afterEach`) tanto para verificar a chamada com `panelId` quanto para manter a saída do Vitest limpa.
- **Erros durante SSR não são capturados por `ErrorBoundary`:** por definição do React, `ErrorBoundary` atua sobre erros de renderização no cliente; erros no servidor (Server Components) continuam sob responsabilidade do Next.js. O componente auxiliar `E2EPanelFault` respeita isso disparando a falha simulada apenas após a hidratação no cliente.

## Histórico
- 2026-12-05: criação.
