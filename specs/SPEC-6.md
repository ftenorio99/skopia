# SPEC-6: Login com e-mail e senha, usuário único, sem cadastro

**Issue:** #6 · **PRD:** F10 (item 2 do M1) · **Classe:** implementacao-complexa · **Tamanho:** G
**Status:** aprovada · **Atualizada em:** 2026-11-24

## Contexto
O PRD pede login por e-mail e senha de um usuário único, sem tela de cadastro (F10), com "uma única senha, com limite de tentativas no login" ("Segurança"). O Focus Dock tem o cadastro aberto e o login preso ao Google (`docs/levantamento/problemas.md`), e a decisão D2 do levantamento recomenda Better Auth, como no kairo. Esta é a primeira issue que precisa de banco: o ADR 0001 e a SPEC-5 deixaram Postgres e Drizzle para ela, e a #10 (preferências) depende dela. É também a primeira tela do produto, então cria o `docs/design.md`.

## Objetivo
O skopia só mostra páginas e responde às rotas da API para quem entrou com o e-mail e a senha do usuário único, criado por um script fora do app, com limite de tentativas no login, e o `/api/health` passa a conferir o banco.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Visitante sem sessão | Abre `/` (ou qualquer página) | Redirecionado (307) para `/login` |
| Visitante sem sessão | Chama uma rota em `/api/*` fora de `/api/auth/*` e `/api/health` | `401`, corpo `{"error":"unauthorized"}` |
| Visitante | Abre `/login` | Formulário com e-mail, senha e o botão "Entrar", no visual do `docs/design.md` |
| Visitante | Envia e-mail e senha corretos | Sessão criada (cookie `httpOnly`), redirecionado para `/` |
| Visitante | Envia e-mail ou senha errados | Fica em `/login`, com "E-mail ou senha incorretos." e o campo de senha limpo; a mensagem não diz qual dos dois errou |
| Visitante | Passa do limite de tentativas | Fica em `/login`, com "Muitas tentativas. Tente de novo em N s.", em que N vem do cabeçalho `X-Retry-After` |
| Usuário com sessão | Abre `/login` | Redirecionado para `/` |
| Usuário com sessão | Toca em "Sair" na página inicial | Sessão encerrada no banco, redirecionado para `/login` |
| Qualquer um | `POST /api/auth/sign-up/email` | `400` com o código `EMAIL_PASSWORD_SIGN_UP_DISABLED`; nenhum usuário criado |
| Dono, no terminal | `make user-create` com `SKOPIA_USER_EMAIL` e `SKOPIA_USER_PASSWORD` | Cria o usuário único ou redefine a senha dele (detalhes nos casos-limite) |
| Monitor ou healthcheck | `GET /api/health`, sem sessão | Banco no ar: `200`, `{"status":"ok","database":"ok"}`. Banco fora: `503`, `{"status":"error","database":"unavailable"}`. Os dois com `Cache-Control: no-store` |
| Desenvolvedor | `make test` | Sobe o Postgres pelo Compose, aplica as migrações no banco `skopia_test` e roda os testes unitários e os de banco |

Casos-limite:
- **Limite de tentativas:** 5 requisições a `/api/auth/sign-in/email` por IP numa janela de 60 s. A 5.ª ainda é processada (limite inclusivo); a 6.ª dentro da mesma janela recebe `429` com `X-Retry-After`, mesmo com a senha certa. Tentativas certas também contam. Passados os 60 s, a contagem recomeça. Vale também em desenvolvimento.
- **IP atrás de proxy reverso:** sem `AUTH_IP_HEADER`, o Better Auth usa o cabeçalho padrão dele; com `AUTH_IP_HEADER=x-real-ip` (por exemplo), conta pelo valor desse cabeçalho.
- **Script de usuário, banco vazio:** cria o usuário e a conta `credential`; sai com 0 e imprime "Usuário <e-mail> criado.".
- **Script de usuário, mesmo e-mail já existe:** troca o hash da senha, apaga todas as sessões do usuário e sai com 0 ("Senha de <e-mail> redefinida; as sessões abertas foram encerradas."). Rodar duas vezes com os mesmos valores deixa um usuário e uma conta, só com a senha regravada (idempotente).
- **Script de usuário, outro e-mail já existe:** sai com 1, "Já existe um usuário (<e-mail existente>): o skopia tem um único usuário.", sem alterar nada.
- **E-mail:** comparado depois de `trim` e minúsculas, no script e no login. Sem `@`, o script sai com 1 ("E-mail inválido.").
- **Tamanho da senha:** de 12 a 128 caracteres, os dois limites inclusivos. Com 11 ou com 129, o script sai com 1 e não grava nada.
- **Variável faltando no script:** sem `SKOPIA_USER_EMAIL` ou `SKOPIA_USER_PASSWORD` (ou com ela vazia), sai com 1 e diz qual falta.
- **Sessão:** vale 30 dias, renovada a cada dia de uso (`updateAge` de 1 dia). Sessão vencida ou apagada conta como sem sessão.
- **Build sem ambiente:** `make build` passa sem `DATABASE_URL` e sem `BETTER_AUTH_SECRET`; o banco e o Better Auth só são criados na primeira requisição.
- **App sem `BETTER_AUTH_SECRET`:** a primeira requisição que precisa de sessão falha com "BETTER_AUTH_SECRET não definida: copie .env.example para .env" no log; o app não sobe com um segredo padrão.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Sem sessão, `GET /` responde redirecionamento para `/login`, e `GET /api/<qualquer>` fora de `/api/auth/*` e `/api/health` responde `401` com `{"error":"unauthorized"}`; com sessão, as duas seguem para a rota | unitário: `decide()` de `src/proxy.ts` para página, API e `/login`, com e sem sessão; manual: `curl -i http://127.0.0.1:3000/` com `make up` |
| CA2 | O matcher do proxy deixa fora só `/api/auth/*`, `/api/health`, `_next/static`, `_next/image` e `favicon.ico`; toda outra rota passa pelo proxy | unitário: o teste confere o regex do `config.matcher` contra `/`, `/login`, `/api/x`, `/api/health`, `/api/auth/sign-in/email` e `/_next/static/a.js` |
| CA3 | Com o usuário criado, `POST /api/auth/sign-in/email` com e-mail e senha certos responde `200` e devolve o cookie de sessão; com a senha errada, `401`; o e-mail com maiúsculas e espaços em volta entra | banco (`auth.db.test.ts`), chamando o `handler` do Better Auth |
| CA4 | 5 tentativas de login do mesmo IP em 60 s são processadas; a 6.ª responde `429` com `X-Retry-After`, mesmo com a senha certa; um IP diferente não é afetado | banco (`auth.db.test.ts`): 6 tentativas com `x-forwarded-for` fixo, status `[401,401,401,401,401,429]`, e uma 7.ª de outro IP com `200` |
| CA5 | Com `AUTH_IP_HEADER` definida, o limite conta pelo cabeçalho indicado; sem ela, a opção `advanced.ipAddress` não é passada | unitário: `advancedOptions(undefined)`, `advancedOptions("")` e `advancedOptions(" x-real-ip ")` |
| CA6 | `POST /api/auth/sign-up/email` responde `400` com o código `EMAIL_PASSWORD_SIGN_UP_DISABLED`, a tabela `user` continua com a mesma contagem, e não existe página nem rota de cadastro no app | banco (`auth.db.test.ts`); manual: `find src/app -path '*sign*up*' -o -path '*cadastro*'` sem resultado |
| CA7 | `createOrResetUser` com banco vazio cria um usuário e uma conta `credential` com hash (nunca a senha em texto) | banco (`create-user.db.test.ts`) |
| CA8 | `createOrResetUser` com o mesmo e-mail troca a senha (a antiga deixa de entrar, a nova entra), apaga as sessões do usuário e, rodado duas vezes, deixa 1 usuário e 1 conta | banco (`create-user.db.test.ts`) |
| CA9 | `createOrResetUser` com outro e-mail, quando já há usuário, lança o erro do usuário único e não altera o banco | banco (`create-user.db.test.ts`) |
| CA10 | Senha de 12 e de 128 caracteres é aceita; de 11 e de 129 é recusada sem gravar nada; e-mail sem `@` é recusado | banco (`create-user.db.test.ts`) |
| CA11 | `scripts/create-user.ts` sai com 1 e cita a variável quando `SKOPIA_USER_EMAIL` ou `SKOPIA_USER_PASSWORD` falta ou está vazia, e sai com 0 com as duas presentes | unitário: `readUserInput(env)` com as quatro combinações; manual: `make user-create` com e sem as variáveis |
| CA12 | A página `/login` tem os campos com rótulo visível "E-mail" (`type="email"`, `autocomplete="username"`) e "Senha" (`type="password"`, `autocomplete="current-password"`), o botão "Entrar", e `lang="pt-BR"` | unitário: `src/app/login/login-form.test.tsx` com React Testing Library |
| CA13 | No formulário, credencial errada mostra "E-mail ou senha incorretos." em `role="alert"` e limpa a senha; `429` mostra "Muitas tentativas. Tente de novo em N s." com o N do `X-Retry-After`; durante o envio, o botão fica desabilitado com "Entrando…"; sucesso leva a `/` | unitário: `login-form.test.tsx`, com o cliente do Better Auth simulado |
| CA14 | Usuário com sessão que abre `/login` vai para `/`; "Sair" na página inicial encerra a sessão (a linha some da tabela `session`) e leva a `/login` | unitário: `decide("/login", true)`; manual: no navegador com `make up`, entrar, sair e conferir que `/` volta a pedir login |
| CA15 | `GET /api/health` responde `200` com `{"status":"ok","database":"ok"}` com o banco no ar e `503` com `{"status":"error","database":"unavailable"}` com ele fora, sempre com `Cache-Control: no-store` e sem sessão | unitário: `route.test.ts` com `checkDatabase` simulado para `true` e `false`; banco: `health.db.test.ts` com `checkDatabase()` real devolvendo `true` |
| CA16 | `make build` passa sem `DATABASE_URL` e sem `BETTER_AUTH_SECRET` no ambiente | manual: `env -u DATABASE_URL -u BETTER_AUTH_SECRET make build` |
| CA17 | `make test` sobe o Postgres pelo Compose, aplica as migrações em `skopia_test` e roda os projetos `unit` e `db` do Vitest; os testes de banco nunca usam o banco `skopia` | manual: `make test` com o Compose parado; leitura do `vitest.config.mts` e do `src/test/db-global-setup.ts` |
| CA18 | `make up` sobe `db`, aplica as migrações (serviço `migrate`) e só depois o `app`, que fica saudável; com o usuário criado por `docker compose run`, o login funciona em `http://127.0.0.1:3000` | manual: `make up`, `docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs`, entrar no navegador, `make down` |
| CA19 | O job `check` do CI fica verde com o Postgres subindo pelo `make test` e com `BETTER_AUTH_SECRET` de teste no `env` do workflow; o job `image` fica verde | o próprio PR da issue: os dois jobs verdes na aba Checks antes do merge |
| CA20 | `.env.example` lista `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`, `POSTGRES_PORT`, `DATABASE_URL`, `TEST_DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL` e `AUTH_IP_HEADER`, só com valores locais e um segredo de exemplo; o `.gitignore` e o `.dockerignore` continuam fora o `.env` | manual: leitura dos três arquivos |
| CA21 | `docs/design.md` existe, sem marcador `<...>`, e a tela de login usa só os tokens dele (variáveis em `src/app/globals.css`, sem cor solta em componente) e as fontes do `next/font` | manual: `grep -n '<' docs/design.md` sem marcador; `grep -rnE '#[0-9a-fA-F]{3,6}' src/app --include=*.tsx` sem resultado; olhar a tela em 667 x 375 px |
| CA22 | `README.md` ("Como rodar") e a seção "Projeto" do `AGENTS.md` citam o Postgres, os alvos `make db-up`, `db-down`, `db-migrate`, `db-generate` e `user-create`, e o ADR 0002 | manual: leitura |

## Fora de escopo
- Recuperação de senha por e-mail ("esqueci a senha"): a senha é redefinida pelo `make user-create`.
- Verificação de e-mail, login social, 2FA, passkey e mais de um usuário.
- Teste ponta a ponta do login e `make e2e`: entram com o carrossel (#7).
- Deploy de homologação ou de produção e publicação da imagem; o PR só deixa os passos no runbook (seção "Passos de produção").
- Cifra de segredos de integração no banco e a variável da chave de cifra: entram com a primeira integração que guardar segredo (F8).
- Tema claro selecionável: os tokens claros ficam no `docs/design.md`, mas a troca de tema é da #10 (F12). Esta issue usa só o tema escuro.
- Limite de tentativas guardado no banco (sobrevive a reinício): fica em memória (ver decisões).

## Desenho técnico
**Arquivos e módulos:**
- `package.json` e `pnpm-lock.yaml`: dependências `better-auth`, `drizzle-orm`, `postgres`; de desenvolvimento `drizzle-kit`, `tsx`, `esbuild`. Scripts `db:generate` (`drizzle-kit generate`) e `db:migrate` (`tsx scripts/migrate.ts`).
- `drizzle.config.ts`: `dialect: "postgresql"`, `schema: "./src/db/schema.ts"`, `out: "./drizzle"`, URL de `DATABASE_URL`.
- `src/db/schema.ts`: tabelas do Better Auth (`user`, `session`, `account`, `verification`), geradas com `pnpm dlx @better-auth/cli generate` e conferidas à mão.
- `src/db/index.ts`: `createDb(url)` e `getDb()` preguiçoso, com a instância guardada em `globalThis` fora de produção (como no kairo).
- `src/db/health.ts`: `checkDatabase(db?)` faz `select 1`, nunca lança, devolve `boolean` e registra o erro com `console.error` sem a URL do banco.
- `drizzle/`: a migração inicial, gerada por `make db-generate` e versionada.
- `src/lib/auth/index.ts`: `getAuth()` preguiçoso, `advancedOptions(ipHeader)` e `MIN_PASSWORD_LENGTH = 12`, `MAX_PASSWORD_LENGTH = 128`.
- `src/lib/auth/session.ts`: `getSession(headers)` e `requireSession()`.
- `src/lib/auth/client.ts`: `createAuthClient()` do `better-auth/react`, usado pelo formulário e pelo "Sair".
- `src/lib/auth/create-user.ts`: `createOrResetUser({ email, password, name? })`, numa transação.
- `src/app/api/auth/[...all]/route.ts`: `toNextJsHandler(getAuth())` para `GET` e `POST`.
- `src/proxy.ts`: `decide(pathname, hasSession)` exportada e o `proxy()` que lê a sessão e aplica a decisão; `config.matcher` conforme o CA2.
- `src/app/login/page.tsx` (Server Component com o título "skopia" e o formulário) e `src/app/login/login-form.tsx` (Client Component).
- `src/app/page.tsx`: o placeholder ganha o botão fantasma "Sair" (`src/app/sign-out-button.tsx`, Client Component).
- `src/app/layout.tsx`: fontes `Atkinson_Hyperlegible_Next` e `Atkinson_Hyperlegible_Mono` do `next/font/google` e a classe do tema escuro.
- `src/app/globals.css`: os tokens do `docs/design.md` como variáveis CSS e o `@theme` do Tailwind apontando para elas.
- `src/app/api/health/route.ts` e `route.test.ts`: passam a usar `checkDatabase()`.
- `scripts/migrate.ts`: aplica as migrações de `MIGRATIONS_FOLDER` (padrão `./drizzle`) no `DATABASE_URL`.
- `scripts/create-user.ts`: `readUserInput(env)` exportada (valida as variáveis) e o `main()` que chama `createOrResetUser`.
- `docker/postgres/init/01-create-test-db.sql`: `CREATE DATABASE skopia_test;`.
- `vitest.config.mts`: projetos `unit` (jsdom, exclui `*.db.test.ts`) e `db` (node, `*.db.test.ts`, `globalSetup: src/test/db-global-setup.ts`, `fileParallelism: false`).
- `src/test/db-global-setup.ts`: aplica as migrações em `TEST_DATABASE_URL` e aponta `DATABASE_URL` para ele.
- `compose.yaml`: serviços `db` (`postgres:19-alpine`, porta só em `127.0.0.1:${POSTGRES_PORT:-5432}`, volume `skopia-pgdata` em `/var/lib/postgresql`, init em `docker/postgres/init`, healthcheck `pg_isready` por TCP), `migrate` (mesma imagem do app, `node tools/migrate.mjs`, depende de `db` saudável) e `app` (depende de `migrate` com `service_completed_successfully`, `DATABASE_URL` apontando para `db`, `BETTER_AUTH_SECRET` obrigatória por `${BETTER_AUTH_SECRET:?…}`, `BETTER_AUTH_URL` padrão `http://127.0.0.1:3000`).
- `Dockerfile`: no estágio de build, `esbuild` empacota `scripts/migrate.ts` e `scripts/create-user.ts` em `tools/*.mjs`; o estágio final copia `drizzle/` e `tools/`. O `HEALTHCHECK` continua em `/api/health`.
- `Makefile`: `-include .env` com `export`; alvos novos `db-up` (`docker compose up -d --wait db`), `db-down`, `db-migrate`, `db-generate`, `user-create` (`pnpm exec tsx scripts/create-user.ts`); `test` passa a depender de `db-up`.
- `.github/workflows/ci.yml`: `env` do workflow com `DATABASE_URL`, `TEST_DATABASE_URL`, `BETTER_AUTH_SECRET` (valor fixo de teste, comentado como sem uso real) e `BETTER_AUTH_URL`. O `make test` sobe o Postgres pelo Compose; nenhuma action nova.
- `.env.example`, `README.md`, seção "Projeto" do `AGENTS.md`, `docs/design.md`, `docs/adr/0002-banco-e-autenticacao.md`.

**Dados:** tabelas do Better Auth 1.7 com os nomes padrão dele: `user` (`id`, `name`, `email` único, `email_verified`, `image`, `created_at`, `updated_at`), `session` (`id`, `expires_at`, `token` único, `ip_address`, `user_agent`, `user_id` → `user` com `on delete cascade`, datas), `account` (`id`, `account_id`, `provider_id`, `user_id` → `user` em cascata, `password`, campos de OAuth nulos, datas) e `verification` (`id`, `identifier`, `value`, `expires_at`, datas). Uma migração inicial em `drizzle/`. Nenhuma tabela de limite de tentativas.

**Interfaces:**
- `GET|POST /api/auth/*`: rotas do Better Auth; o app usa `sign-in/email`, `sign-out` e `get-session`. `sign-up/email` responde `400 EMAIL_PASSWORD_SIGN_UP_DISABLED`.
- `GET /api/health` → `200 {"status":"ok","database":"ok"}` ou `503 {"status":"error","database":"unavailable"}`, `Cache-Control: no-store`.
- `decide(pathname: string, hasSession: boolean): { action: "next" } | { action: "redirect"; to: string } | { action: "unauthorized" }`.
- `createOrResetUser(input: { email: string; password: string; name?: string }): Promise<{ created: boolean }>`; lança `Error` com a mensagem em português nos casos recusados.
- `readUserInput(env: NodeJS.ProcessEnv): { email: string; password: string }`; lança citando a variável que falta.
- `checkDatabase(db?: Database): Promise<boolean>`.
- `requireSession(): Promise<Session>`: lança "Não autenticado" sem sessão; obrigatório em todo route handler e Server Action protegidos que vierem depois.
- Comandos: `make db-up`, `make db-down`, `make db-migrate`, `make db-generate`, `SKOPIA_USER_EMAIL=… SKOPIA_USER_PASSWORD=… make user-create`.

**Decisões:**
- Better Auth com e-mail e senha (recomendação da triagem) — o D2 do levantamento recomenda "usuário único com e-mail e senha (Better Auth), como o kairo, sem tela de cadastro", e o kairo já tem o padrão testado. Alternativa descartada: autenticação própria com sessão em cookie, que reescreve hash, sessão, CSRF e limite. Registrada no ADR 0002.
- Postgres 19 com Drizzle e o driver postgres.js (recomendação da triagem) — o ADR 0001 e a SPEC-5 reservam os dois para esta issue, e o `compose.yaml` ganha o Postgres agora. Alternativa descartada: SQLite, sem fonte no projeto.
- Cadastro fechado: sem rota nem tela de cadastro, `disableSignUp: true`, e o usuário único criado por um script idempotente com e-mail e senha lidos do ambiente (`SKOPIA_USER_EMAIL`, `SKOPIA_USER_PASSWORD`) (recomendação da triagem) — o PRD diz "sem tela de cadastro" e o levantamento aponta o cadastro aberto do Focus Dock como problema. Alternativa descartada: tela de primeiro acesso, que reabriria o cadastro.
- Limite de tentativas no servidor, pelo `rateLimit` do Better Auth: 5 tentativas por IP em 60 s no `/sign-in/email`, ligado também em desenvolvimento (recomendação da triagem; os números são desta spec) — cumpre o "limite de tentativas no login" do PRD com os mesmos números do kairo, folgados para quem erra a senha uma ou duas vezes e apertados para força bruta (no máximo 7.200 tentativas por dia por IP contra uma senha de 12 ou mais caracteres). Alternativa descartada: bloqueio da conta após N erros, que deixa qualquer um travar o dono de fora.
- Limite guardado em memória — com uma instância só, basta, e não precisa de tabela. Alternativa descartada: `storage: "database"`, que sobrevive a reinício mas custa uma escrita por tentativa e uma tabela a mais.
- `BETTER_AUTH_SECRET` e `DATABASE_URL` só no ambiente, listadas no `.env.example` sem valor real; a futura chave de cifra de segredos será outra variável, sem recuo para o `BETTER_AUTH_SECRET` (recomendação da triagem) — o levantamento (`problemas.md`, `reaproveitamento.md`) mostra que o recuo inutiliza os segredos ao trocar a chave da sessão. Alternativa descartada: reaproveitar o `BETTER_AUTH_SECRET` como chave de cifra.
- Senha de 12 a 128 caracteres — 12 é o mínimo do kairo, e 128 é o máximo padrão do Better Auth; o script valida antes de gravar, porque grava direto no banco sem passar pela validação do Better Auth. Alternativa descartada: o mínimo padrão de 8, curto para a única senha da conta.
- Sessão de 30 dias renovada a cada dia de uso — o celular fica na mesa o tempo todo, e entrar de novo toda semana atrapalha o uso de relance. Alternativa descartada: o padrão de 7 dias do Better Auth.
- Proteção por padrão no `src/proxy.ts`, com matcher negativo, e `requireSession()` nos route handlers protegidos — rota nova nasce protegida, e a doc do Next 16 pede conferir a autenticação dentro de cada Server Function além do proxy. Alternativa descartada: conferir a sessão só em cada página, que deixa uma rota esquecida aberta.
- Botão "Sair" no placeholder da página inicial — sem ele, a única forma de encerrar a sessão é apagar o cookie ou rodar o script; o carrossel (#7) vai substituir a página e levar o botão para as configurações (#10). Alternativa descartada: deixar sem logout até a #10.
- Testes de banco num projeto `db` do Vitest contra um Postgres real (`skopia_test`), subido pelo `make test` com o Compose, também no CI — testa as migrações e o Better Auth de verdade, com o mesmo comando local e no CI. Alternativa descartada: `services: postgres` no workflow, que deixa o CI diferente do `make test` local; e banco simulado, que não pega erro de SQL.
- Migrações aplicadas por um serviço `migrate` do Compose, antes do `app`, com o script empacotado na imagem por `esbuild` — o app nunca sobe com o schema atrasado, e a imagem final não precisa do `tsx` nem do `node_modules` completo. Alternativa descartada: migrar no início do servidor (`instrumentation.ts`), que mistura a migração com cada réplica que sobe.
- Visual da tela de login pelo `docs/design.md` novo, a identidade "Cabine", derivada da "Cockpit" do Focus Dock, com tema escuro por padrão, a escada de luminância e o verde de destaque só para foco e estado ativo — o PRD toma o refinamento do Focus Dock como ponto de partida e pede a revisão do sistema visual na primeira issue com interface. Alternativa descartada: um visual novo sem relação com o Focus Dock.
- Fontes Atkinson Hyperlegible Next (texto) e Atkinson Hyperlegible Mono (números) — feitas para legibilidade máxima, o que serve à leitura de relance ao sol e à noite; substituem a Inter, que está na lista `overused-font`, e a JetBrains Mono do Focus Dock. Alternativa descartada: manter Inter e JetBrains Mono.
- Versões (conferidas em 2026-11-24 com `npm view`): better-auth 1.7.27, drizzle-orm 0.45.4, drizzle-kit 0.31.11, postgres 4.1.1, tsx 4.23.15, esbuild 0.28.2, imagem `postgres:19-alpine`. O better-auth 1.7.27 aceita `drizzle-orm ^0.45.2` e `drizzle-kit >=0.31.4` nas dependências de par. A implementação usa a última estável de cada uma no dia em que instalar.

**Fontes da documentação:**
- better-auth 1.7 — Context7 `/better-auth/better-auth/v1.7.15` (o 1.7.27 não está no Context7; versão da linha 1.7, patch não confirmado): `rateLimit` (`window`, `max`, `customRules`, `storage`, `X-Retry-After`), `emailAndPassword` (`disableSignUp`, `minPasswordLength`, `maxPasswordLength`), `advanced.ipAddress.ipAddressHeaders`. Código de referência: `src/lib/auth/` do kairo, com better-auth 1.7.14, incluindo o código `EMAIL_PASSWORD_SIGN_UP_DISABLED` e o `429` testados lá.
- next 16.4.6 — doc local `node_modules/next/dist/docs/` da instalação 16.4.6 do kairo (o skopia não tem `node_modules` nesta worktree): `01-app/03-api-reference/03-file-conventions/proxy.md` (matcher negativo, runtime Node padrão, conferir a autenticação dentro das Server Functions). Fontes `Atkinson_Hyperlegible_Next` e `Atkinson_Hyperlegible_Mono` conferidas na lista do `next/font/google` da mesma instalação.
- drizzle-orm 0.45.4, drizzle-kit 0.31.11 — `npm view` (versões e dependências de par, com `postgres >=3`); uso conforme o kairo (drizzle-orm 0.45, drizzle-kit 0.31). Doc do Context7 não consultada: não verificada para esta versão.
- postgres (postgres.js) 4.1.1 — `npm view`; a linha 4 saiu em 2026-10-29 e o kairo ainda usa 3.4.9: compatibilidade com o driver `drizzle-orm/postgres-js` 0.45 não verificada (ver riscos).
- Imagem `postgres` — tags no Docker Hub (2026-11-24): `19-alpine` é a última principal; caminho do volume em `/var/lib/postgresql`, como no Postgres 18 do kairo (não verificada para o 19).
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0002-banco-e-autenticacao.md](../docs/adr/0002-banco-e-autenticacao.md)

## Testes
- `src/proxy.test.ts` (CA1, CA2, CA14): `decide()` para `/`, `/api/x`, `/login`, com e sem sessão; regex do `config.matcher` contra a lista do CA2.
- `src/lib/auth/index.test.ts` (CA5): `advancedOptions()`.
- `src/lib/auth/auth.db.test.ts` (CA3, CA4, CA6): cria o usuário com `createOrResetUser`, chama `getAuth().handler(new Request(...))` com `x-forwarded-for` próprio por teste; confere login certo, errado, e-mail com maiúsculas, a sequência `[401×5, 429]` com `X-Retry-After`, outro IP liberado e o cadastro recusado com a contagem de `user` igual.
- `src/lib/auth/create-user.db.test.ts` (CA7 a CA10): banco vazio, mesmo e-mail duas vezes (contagens, senha antiga recusada, sessões apagadas), outro e-mail recusado sem mudança, limites 11, 12, 128 e 129 e e-mail sem `@`. Cada teste limpa as tabelas antes.
- `scripts/create-user.test.ts` (CA11): `readUserInput()` com as variáveis ausentes, vazias e presentes.
- `src/app/login/login-form.test.tsx` (CA12, CA13): campos, rótulos e `autocomplete`; com o `authClient` simulado, erro `401`, erro `429` com `X-Retry-After: 42` ("Tente de novo em 42 s."), botão desabilitado durante o envio e `router.push("/")` no sucesso.
- `src/app/api/health/route.test.ts` (CA15): `checkDatabase` simulado para `true` e `false`. `src/db/health.db.test.ts`: `checkDatabase()` real devolve `true`.
- Manual (CA1, CA14, CA16, CA17, CA18, CA20, CA21, CA22): na implementação, com a saída registrada no PR.
- CA19: o CI do próprio PR.
- Comandos: `make test`, `make lint`, `make build`. Sem `make e2e` nesta issue.

## Passos de produção
Ainda não há ambiente de produção do skopia (o deploy está fora de escopo); quando houver, o runbook do primeiro deploy inclui:
- Definir `BETTER_AUTH_SECRET` (gerado com `openssl rand -base64 32`), `BETTER_AUTH_URL` com o domínio público, `DATABASE_URL` e, atrás de proxy reverso, `AUTH_IP_HEADER` nos secrets do deploy.
- Aplicar as migrações com o serviço `migrate` (`node tools/migrate.mjs`) antes de subir o app.
- Criar o usuário único com `node tools/create-user.mjs` no container, passando `SKOPIA_USER_EMAIL` e `SKOPIA_USER_PASSWORD` só nesse comando.

## Riscos e dúvidas
- Autenticação, `Dockerfile`, `compose.yaml` e `.github/` são arquivos sensíveis: revisão humana obrigatória.
- postgres.js 4 é uma versão principal nova, e o driver `drizzle-orm/postgres-js` 0.45 só declara `postgres >=3`. Se a migração ou os testes de banco falharem por incompatibilidade, a implementação fixa a 3.4.9 (a do kairo), registra o motivo num comentário do `package.json` ou do PR e segue.
- O cookie de sessão sai com `Secure` em produção (`NODE_ENV=production`, como na imagem). Em `http://127.0.0.1:3000` os navegadores aceitam por ser contexto seguro local; se o `make up` for aberto por outro endereço sem HTTPS, o login não grava o cookie. O `BETTER_AUTH_URL` precisa ter a mesma origem aberta no navegador, ou o Better Auth recusa a origem.
- `make test` e o job `check` passam a depender do Docker; sem Docker na máquina de quem implementa, os testes de banco só rodam no CI, e o PR registra isso.
- Volume antigo do Postgres não roda o script de init: se o banco `skopia_test` faltar, `docker compose down -v` recria (documentado no README).
- Senha em variável de ambiente pode ficar no histórico do shell; o README orienta ler a senha com `read -s` antes de chamar o `make user-create`.

## Histórico
- 2026-11-24: criação.
- 2026-11-24: aprovada (label `spec-aprovada`).
