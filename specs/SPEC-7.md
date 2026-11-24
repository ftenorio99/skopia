# SPEC-7: Carrossel de painéis com swipe, setas e pontos

**Issue:** #7 · **PRD:** F2 (item 3 do M1) · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-24

## Contexto
O skopia mostra um painel por tela num celular deitado (667 x 375 px), e o F2 do PRD pede navegação "com swipe, setas do teclado e pontos de navegação". Hoje a página inicial (`src/app/page.tsx`) é um placeholder com o título e o botão "Sair" (SPEC-6). Esta issue troca o placeholder pela estrutura do carrossel, que os painéis reais (#12 a #16) vão preencher. A configuração dos painéis (ordem, ocultos, painel inicial) é da #8. O PRD também pede "pelo menos um teste ponta a ponta do carrossel" ("Testes"), e o `AGENTS.md` reserva o `make e2e` para esta issue.

## Objetivo
A página inicial, para quem tem sessão, passa a ser um carrossel horizontal de painéis de exemplo, um por tela, navegável por swipe, pelas setas do teclado, por setas na tela e por pontos, parando nas pontas, com teste ponta a ponta rodando no `make e2e` e no CI.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Usuário com sessão | Abre `/` | Vê o primeiro painel ("Hoje") ocupando a tela inteira, sem rolagem; os outros painéis ficam fora da tela |
| Usuário | Desliza o dedo para a esquerda sobre o painel | Vai para o painel seguinte |
| Usuário | Desliza o dedo para a direita | Volta para o painel anterior |
| Usuário | Aperta `→` / `←` no teclado | Vai para o painel seguinte / anterior |
| Usuário | Toca na seta "Próximo painel" / "Painel anterior" na tela | Vai para o painel seguinte / anterior |
| Usuário | Toca num ponto | Vai direto para o painel daquele ponto |
| Qualquer navegação | — | O ponto do painel atual fica destacado; a troca desliza o trilho em 300 ms, ou sem animação com `prefers-reduced-motion: reduce` |
| Usuário | Toca em "Sair" (canto superior direito, fora do carrossel) | Encerra a sessão e vai para `/login`, como hoje |

Casos-limite (o carrossel **para** nas pontas, decisão do usuário na triagem):
- **Primeiro painel:** a seta "Painel anterior" fica desabilitada (`disabled`); `←` e swipe para a direita não fazem nada.
- **Último painel:** a seta "Próximo painel" fica desabilitada; `→` e swipe para a esquerda não fazem nada. Não há volta do último para o primeiro.
- **Limiar do swipe:** conta como swipe o gesto de um dedo cujo deslocamento horizontal entre o `touchstart` e o `touchend` é de **50 px ou mais** (50 px conta; 49 px não) e maior, em valor absoluto, que o deslocamento vertical. Abaixo disso, ou com o movimento mais vertical que horizontal, nada acontece. Gesto com mais de um dedo ou interrompido (`touchcancel`) não navega.
- **Teclado:** `←` e `→` valem com o foco em qualquer lugar da página, menos dentro de `input`, `textarea`, `select` ou elemento `contenteditable`, e não valem com `Alt`, `Ctrl` ou `Meta` apertado (para não brigar com os atalhos do navegador). Tecla repetida (segurada) avança um painel por evento, parando na ponta.
- **Ponto do painel atual:** tocar nele não faz nada.
- **Um painel só:** as duas setas desabilitadas, um ponto, swipe e teclado não fazem nada.
- **Nenhum painel** (lista vazia, possível depois da #8): o carrossel mostra "Nenhum painel para mostrar." centrado, sem setas nem pontos.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Com sessão, `/` mostra o carrossel com 3 painéis de exemplo, "Hoje", "Agenda" e "Tarefas", nessa ordem, começando no "Hoje"; o botão "Sair" continua na página e encerra a sessão | unitário: `src/app/page.test.tsx`; e2e: `e2e/carousel.spec.ts` abre `/` logado e vê o "Hoje" |
| CA2 | Em 667 x 375 px, só o painel atual está dentro da janela, ocupando a largura e a altura inteiras, e a página não tem rolagem horizontal nem vertical | e2e: `toBeInViewport()` no atual e `not.toBeInViewport()` nos outros; `scrollWidth`/`scrollHeight` do documento iguais à janela |
| CA3 | Swipe para a esquerda avança e para a direita volta um painel | e2e: gesto de toque (`touchstart`/`touchmove`/`touchend`) de 200 px; unitário: `fireEvent.touchStart`/`touchEnd` no componente |
| CA4 | Limiar do swipe: deslocamento horizontal de 50 px navega, de 49 px não; com o vertical maior que o horizontal (ex.: 60 px na horizontal e 80 px na vertical) não navega; com dois dedos ou após `touchcancel` não navega | unitário: `swipeDirection()` em `carousel-state.test.ts` e o componente com `fireEvent` |
| CA5 | `→` avança e `←` volta um painel; com o foco num `input`, ou com `Alt`, `Ctrl` ou `Meta`, as teclas não navegam | unitário: `carousel.test.tsx`; e2e: `page.keyboard.press("ArrowRight")` |
| CA6 | As setas da tela ("Próximo painel" e "Painel anterior", com esses nomes acessíveis) avançam e voltam um painel | unitário; e2e |
| CA7 | Há um ponto por painel, com o nome acessível "Ir para o painel <título>"; o do painel atual tem `aria-current="true"` e a cor `--accent`; tocar num ponto vai para aquele painel | unitário; e2e: clique no terceiro ponto mostra "Tarefas" |
| CA8 | No primeiro painel, "Painel anterior" está desabilitada e `←` e swipe para a direita mantêm o "Hoje"; no último, "Próximo painel" está desabilitada e `→` e swipe para a esquerda mantêm o "Tarefas" (sem dar a volta) | unitário; e2e nas duas pontas |
| CA9 | Com um painel só, as duas setas ficam desabilitadas e há um ponto; com a lista vazia, aparece "Nenhum painel para mostrar." sem setas nem pontos | unitário: `carousel.test.tsx` com `panels` de 1 e de 0 itens |
| CA10 | Acessibilidade: o carrossel é uma `region` com `aria-roledescription="carrossel"` e rótulo "Painéis"; cada painel é um `group` com `aria-roledescription="painel"` e rótulo "<n> de <total>: <título>"; os painéis fora da tela têm `inert` e não recebem foco; setas e pontos têm alvo de toque de pelo menos 44 x 44 px e o anel de foco do `docs/design.md` | unitário (atributos e `inert`); e2e: `boundingBox()` das setas e dos pontos ≥ 44 px |
| CA11 | A troca de painel usa transição de 300 ms no trilho e nenhuma transição com `prefers-reduced-motion: reduce`; nada se move sem ação do usuário | manual: no navegador, com e sem a emulação de movimento reduzido; leitura das classes (`motion-reduce:transition-none`) |
| CA12 | O carrossel usa só os tokens do `docs/design.md` (sem cor solta), as setas no estilo fantasma e os pontos redondos (`rounded-full`), sem alterar o `docs/design.md` | manual: `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado; `git diff origin/main -- docs/design.md` vazio; olhar a tela em 667 x 375 px |
| CA13 | `make e2e` sobe o Postgres, cria e migra o banco `skopia_e2e` (se faltar), cria o usuário de teste, faz o build de produção, sobe o app na porta 3100 e roda os testes de `e2e/` no Chromium; os bancos `skopia` e `skopia_test` não são tocados | manual: `make e2e` com o Compose parado e sem o banco `skopia_e2e`, depois de novo com ele existente |
| CA14 | O CI ganha o job `e2e`, em paralelo ao `check` e ao `image`, com as actions fixadas por SHA, cache dos navegadores do Playwright e o relatório enviado como artefato quando falha; os três jobs ficam verdes | o próprio PR da issue: os três jobs verdes na aba Checks antes do merge |
| CA15 | `make test` e `make lint` continuam verdes, e o Vitest não roda os arquivos de `e2e/` | manual: `make test` e `make lint`; leitura do `vitest.config.mts` |
| CA16 | `.env.example` ganha `E2E_DATABASE_URL` (valor local apontando para `skopia_e2e`); `README.md` e a seção "Projeto" do `AGENTS.md` citam o `make e2e`, a pasta `e2e/` e o ADR 0003 | manual: leitura |

## Fora de escopo
- Registro de painéis: ordem, painéis ocultos e painel inicial configuráveis (#8). Aqui a lista é fixa e o painel inicial é o primeiro.
- Conteúdo dos painéis: os painéis de exemplo só têm o título e o texto "Em construção.". Os reais vêm nas #12 a #16 (recomendação da triagem).
- Rotação automática a cada 60 s (L3 do Focus Dock): não está no F2 e o levantamento a marca como "a confirmar" (recomendação da triagem).
- Arrastar com o mouse e rolagem horizontal do trackpad: no computador, a navegação é por setas e pontos.
- Volta do último para o primeiro painel (decisão do usuário na triagem).
- Lembrar o painel atual entre recargas ou na URL.
- Pausar as fontes dos painéis fora da tela: entra com o runtime de atualização (#9); o carrossel só expõe o índice atual.
- Botão "Sair" nas configurações: continua na página até a #10.

## Desenho técnico
**Arquivos e módulos:**
- `src/components/carousel/carousel-state.ts`: funções puras `clampIndex(index, count)` (devolve o índice entre 0 e `count - 1`; com `count` 0, devolve 0) e `swipeDirection(dx, dy)` (`"next"` se `dx <= -50` e `|dx| > |dy|`; `"previous"` se `dx >= 50` e `|dx| > |dy|`; senão `null`), mais a constante `SWIPE_THRESHOLD_PX = 50`.
- `src/components/carousel/carousel.tsx` (Client Component): estado do índice, ouvintes `touchstart`/`touchend`/`touchcancel` no trilho, `keydown` no `window` (adicionado e removido num `useEffect`), setas e pontos. O trilho é um `flex` com `transform: translateX(-<índice> * 100%)`, `transition-transform duration-300 motion-reduce:transition-none` e `touch-action: pan-y`. Cada painel tem `w-dvw h-dvh shrink-0`.
- `src/components/carousel/carousel.test.tsx` e `carousel-state.test.ts`: testes unitários.
- `src/app/panels.tsx`: `samplePanels`, a lista fixa dos 3 painéis de exemplo (substituída pelo registro na #8).
- `src/app/page.tsx` e `src/app/page.test.tsx`: a página passa a renderizar `<Carousel panels={samplePanels} />` e o `SignOutButton` posicionado no canto superior direito, respeitando `env(safe-area-inset-*)`.
- `package.json` e `pnpm-lock.yaml`: dependência de desenvolvimento `@playwright/test` e o script `e2e` (`playwright test`).
- `playwright.config.ts`: `testDir: "e2e"`, `workers: 1`, `fullyParallel: false`, `retries` 2 no CI e 0 fora, `forbidOnly` no CI, relatório `html` (sem abrir) e `list`, `trace: "retain-on-failure"`. Projetos `setup` (`db.setup.ts`), `auth` (`auth.setup.ts`, depende de `setup`) e `chromium` (`devices["Desktop Chrome"]` com `viewport: { width: 667, height: 375 }`, `hasTouch: true` e `storageState` da sessão, depende de `auth`). `webServer`: `pnpm build && pnpm start --port 3100`, `port: 3100`, `reuseExistingServer: false`, `timeout: 180_000`, `env` com `DATABASE_URL` igual à `E2E_DATABASE_URL` e `BETTER_AUTH_URL` igual a `http://localhost:3100`. Sem `E2E_DATABASE_URL`, a config lança "E2E_DATABASE_URL não definida: copie .env.example para .env".
- `e2e/test-user.ts`: `E2E_USER` (e-mail `e2e@skopia.test`, senha de teste de 12+ caracteres, comentada como sem uso real) e `AUTH_FILE = "playwright/.auth/user.json"` (já no `.gitignore`).
- `e2e/db.setup.ts`: cria o banco de `E2E_DATABASE_URL` se faltar (conectando ao banco `postgres`), recusa rodar se o nome do banco for `skopia` ou `skopia_test`, aplica as migrações de `./drizzle`, limpa as tabelas do Better Auth e chama `createOrResetUser(E2E_USER)`.
- `e2e/auth.setup.ts`: login pela tela `/login` e `storageState` salvo depois de chegar em `/`.
- `e2e/carousel.spec.ts`: os testes de ponta a ponta do carrossel, com um auxiliar `swipe(locator, deltaX)` que dispara `touchstart`, `touchmove` e `touchend` por `locator.dispatchEvent`, como na doc do Playwright.
- `Makefile`: alvo `e2e: db-up` com `pnpm exec playwright install chromium` e `pnpm e2e`; `e2e` entra no `.PHONY`.
- `.github/workflows/ci.yml`: `E2E_DATABASE_URL` no `env` do workflow e o job `e2e` (`timeout-minutes: 20`): checkout, pnpm e Node com os mesmos SHAs do `check`, `make install`, a versão do Playwright lida do pacote instalado, `actions/cache` de `~/.cache/ms-playwright` com a versão na chave, `playwright install --with-deps chromium` sem cache ou `playwright install-deps chromium` com cache, `make e2e` e, em falha, `actions/upload-artifact` do `playwright-report/` por 7 dias. As actions novas são fixadas pelo SHA, como no kairo: `actions/cache@55cc8345863c7cc4c66a329aec7e433d2d1c52a9 # v6.1.0` e `actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2` (a implementação confere se há versão mais nova e mantém o SHA da tag escolhida).
- `.env.example`: `E2E_DATABASE_URL=postgres://skopia:skopia@127.0.0.1:5432/skopia_e2e`.
- `.dockerignore`: `e2e/`, `playwright.config.ts`, `playwright-report/` e `test-results/` fora do contexto da imagem.
- `README.md`, seção "Projeto" do `AGENTS.md` (`make e2e`, `e2e/`, ADR 0003) e `docs/adr/0003-testes-de-ponta-a-ponta.md`.

**Dados:** nenhuma tabela nova. O banco `skopia_e2e` usa as mesmas migrações de `drizzle/`.

**Interfaces:**
- `type Panel = { id: string; title: string; content: ReactNode }`.
- `<Carousel panels={Panel[]} onIndexChange?={(index: number) => void} />`: o painel inicial é o índice 0; `onIndexChange` é chamado a cada troca efetiva (não nas pontas), para a #9 pausar fontes.
- `clampIndex(index: number, count: number): number` e `swipeDirection(dx: number, dy: number): "next" | "previous" | null`.
- Elementos: `<section role="region" aria-roledescription="carrossel" aria-label="Painéis">`; painéis `role="group"`, `aria-roledescription="painel"`, `aria-label="1 de 3: Hoje"`, com `inert` quando fora da tela; setas `<button aria-label="Painel anterior">` e `<button aria-label="Próximo painel">`, nas laterais, centradas na vertical; pontos `<button aria-label="Ir para o painel Hoje" aria-current="true">` numa fileira centrada no rodapé.
- Comando: `make e2e`.

**Decisões:**
- Painéis de exemplo nesta issue (recomendação da triagem) — o registro de painéis (ordem, ocultar, painel inicial) é a #8 e os painéis reais vêm nas #12 a #16. Alternativa descartada: já nascer com o registro, que invade a #8.
- Setas do teclado e também setas clicáveis na tela (recomendação da triagem) — o F2 pede as do teclado, e o título da issue ("swipe, setas e pontos") e o uso no computador pedem as da tela. Alternativa descartada: só teclado.
- Rotação automática fora desta issue (recomendação da triagem) — o PRD não a inclui no F2 e o levantamento a marca como "a confirmar"; o `docs/design.md` também diz "nada se mexe sozinho". Alternativa descartada: incluí-la agora.
- Teste ponta a ponta do carrossel cobrindo swipe, teclado, setas e pontos, mais testes unitários do componente (recomendação da triagem) — o PRD pede o teste ponta a ponta, e só o navegador real confere o layout (um painel por tela) e o gesto. Alternativa descartada: só unitários, que não cobrem o swipe de verdade.
- Parar nas pontas, com a seta do lado desabilitada — decisão do usuário na triagem (opção a), mais previsível num painel de relance. Alternativa descartada: dar a volta.
- Estado controlado pelo React com trilho em `translateX` e gesto lido pelos Touch Events — o índice é a fonte da verdade para setas, pontos e teclado, e o gesto se testa no jsdom (`fireEvent.touchStart`) e no Playwright (`dispatchEvent`, que a doc dele usa para gestos). Alternativa descartada: rolagem nativa com `scroll-snap`, em que o índice sai da posição de rolagem (que o jsdom não tem) e parar nas pontas e destacar o ponto exige sincronizar rolagem e estado; e Pointer Events, que o `dispatchEvent` de toque do Playwright não gera.
- Limiar de 50 px com o horizontal dominante — evita trocar de painel num toque ou numa rolagem vertical acidental, e 50 px é cerca de 7% da largura de 667 px. Alternativa descartada: trocar por velocidade do gesto, mais difícil de testar e sem ganho num painel de mesa.
- Teclado ouvido no `window`, fora de campos de texto e sem modificadores — o painel não tem foco inicial e as setas precisam funcionar logo ao abrir; os campos de texto (configurações, #10) precisam das setas para o cursor. Alternativa descartada: ouvir só com o foco no carrossel, que obriga a clicar antes.
- Playwright no Chromium, contra o build de produção, com banco `skopia_e2e` próprio e login salvo uma vez por execução, no desenho do kairo — registrado no ADR 0003. Alternativa descartada: Cypress, sem emulação de toque nativa; e reaproveitar o `skopia_test`, que o Vitest limpa.
- `@playwright/test` 1.65.1 (última estável em 2026-11-24, por `npm view`), com o Chromium do próprio Playwright. A implementação usa a última estável no dia em que instalar.
- "Sair" no canto superior direito, fora do carrossel — sem as configurações (#10), é o único jeito de encerrar a sessão, e fora do trilho ele não some ao trocar de painel. Alternativa descartada: dentro do primeiro painel, que some nos outros.

**Fontes da documentação:**
- @playwright/test 1.65.1 — Context7 `/microsoft/playwright/v1.64.1` (o 1.65 não está no Context7; versão não confirmada): `docs/src/touch-events.md` (gesto por `locator.dispatchEvent` com `touchstart`/`touchmove`/`touchend`, sem `isTrusted`) e `class-testoptions.md` (`hasTouch`). Config de referência: `playwright.config.ts`, `e2e/db.setup.ts` e `e2e/auth.setup.ts` do kairo, com `@playwright/test` 1.64.1.
- next 16.4.6 e react 19.3.1 — sem decisão de biblioteca nova: o carrossel usa só um Client Component e eventos do DOM. Doc local do Next não consultada (sem `node_modules` nesta worktree).
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0003-testes-de-ponta-a-ponta.md](../docs/adr/0003-testes-de-ponta-a-ponta.md)

## Testes
- `src/components/carousel/carousel-state.test.ts` (CA4): `clampIndex` com -1, 0, `count - 1`, `count` e `count = 0`; `swipeDirection` com `dx` de -50, -49, 50, 49, 200 e (60, 80).
- `src/components/carousel/carousel.test.tsx` (CA3 a CA10): com React Testing Library e 3 painéis de teste, confere o painel atual pelo `inert` e pelo `aria-current` do ponto; swipe por `fireEvent.touchStart`/`touchEnd` com `clientX`, incluindo 49 px, dois dedos e `touchcancel`; `fireEvent.keyDown(window, …)` com e sem modificadores e com o foco num `input`; setas e pontos; pontas; listas de 1 e de 0 painéis; atributos de acessibilidade; `onIndexChange` chamado só em trocas efetivas.
- `src/app/page.test.tsx` (CA1): os 3 painéis na ordem, o "Hoje" atual e o botão "Sair".
- `e2e/carousel.spec.ts` (CA1 a CA3, CA5 a CA8, CA10): logado, em 667 x 375 px com toque; um painel por tela e sem rolagem; swipe de 200 px nos dois sentidos; `ArrowRight`/`ArrowLeft`; setas; clique no terceiro ponto; as duas pontas; tamanho dos alvos.
- Manual (CA11 a CA13, CA15, CA16): na implementação, com a saída registrada no PR. CA14: o CI do próprio PR.
- Comandos: `make test`, `make lint`, `make e2e`, `make build`.

## Passos de produção
nenhum

## Riscos e dúvidas
- `.github/workflows/ci.yml` é arquivo sensível: revisão humana obrigatória do job novo.
- O gesto disparado por `dispatchEvent` não é `isTrusted` e não passa pelo reconhecimento de gestos do navegador; o componente não pode filtrar por `isTrusted`. Um toque real no celular só é verificado à mão depois do merge, quando o dono usar o painel.
- `w-dvw` com barra de rolagem visível no computador poderia criar rolagem horizontal; o CA2 pega isso, e a implementação usa `overflow: hidden` no contêiner do carrossel se precisar.
- O job `e2e` aumenta o tempo do CI (build de produção + Chromium); o cache dos navegadores reduz a parte do download.
- O limite de 5 logins por minuto (SPEC-6) vale também no e2e: por isso o login acontece uma vez só, no projeto `auth`.

## Histórico
- 2026-11-24: criação.
- 2026-11-24: aprovada.
