# skopia

Painel de mesa para um celular em modo paisagem: informação de relance e ações de um ou dois toques. O nome vem do grego σκοπιά, "mirante".

É a reescrita, do zero e pela fábrica de software pessoal, do Focus Dock (`blackboxinovacao-tech/smart-desk-dock-ui`), que segue em produção até o skopia alcançar paridade no que for mantido. Agenda e tarefas passam a vir do [kairo](https://github.com/ftenorio99/kairo), no lugar do Google.

## Estado do repositório

Levantamento **concluído**: engenharia reversa do Focus Dock em `docs/levantamento/`, com o código-fonte e o REA (o que está em produção), as decisões de escopo e o plano de reaproveitamento. O produto está em `docs/prd.md` e o backlog nas issues do repositório. A base do app (stack, CI e Docker) veio da issue #5; os painéis entram issue a issue.

## Como rodar

Stack: Next.js (App Router, código em `src/`) com React, TypeScript, Tailwind CSS, Vitest e React Testing Library, ESLint e Prettier, gerenciado com pnpm sobre o Node LTS, e PostgreSQL com Drizzle e Better Auth. As decisões estão no [ADR 0001](docs/adr/0001-stack-do-projeto.md) e no [ADR 0002](docs/adr/0002-banco-e-autenticacao.md) (banco e autenticação).

Pré-requisitos: o Node da versão do `.nvmrc` (ex.: `fnm use` ou `nvm use`), o pnpm da versão do `packageManager` do `package.json` (ex.: `corepack enable`) e o Docker, que sobe o Postgres para o desenvolvimento, os testes e a imagem.

Primeiros passos:

1. `cp .env.example .env` e, fora do uso local, troque o `BETTER_AUTH_SECRET` (`openssl rand -base64 32`). Se a porta 5432 já estiver em uso, mude `POSTGRES_PORT` e a porta das três URLs.
2. `make install`, `make db-up` e `make db-migrate`.
3. Crie o usuário único. Para a senha (12 a 128 caracteres) não ficar no histórico do shell, leia-a com `read -s`:
   ```sh
   read -s SKOPIA_USER_PASSWORD && export SKOPIA_USER_PASSWORD
   SKOPIA_USER_EMAIL=voce@exemplo.com make user-create
   ```
   Rodar de novo com o mesmo e-mail redefine a senha e encerra as sessões abertas. Não há tela de cadastro: o skopia tem um único usuário.
4. `make dev` e entre em `http://localhost:3000/login`.

| Comando | O que faz |
|---|---|
| `make install` | Instala as dependências pelo `pnpm-lock.yaml`, sem alterá-lo |
| `make dev` | Sobe o servidor de desenvolvimento em `http://localhost:3000` |
| `make lint` | ESLint (zero avisos), checagem do Prettier e `tsc --noEmit` |
| `make format` | Formata o código com o Prettier |
| `make test` | Sobe o Postgres e roda os testes do Vitest uma vez: o projeto `unit` e o `db`, contra o banco `skopia_test` |
| `make e2e` | Sobe o Postgres e roda os testes de ponta a ponta de `e2e/` (Playwright, Chromium) contra o build de produção na porta 3100 e o banco `skopia_e2e`, criado se faltar ([ADR 0003](docs/adr/0003-testes-de-ponta-a-ponta.md)) |
| `make build` | Gera o build de produção em `.next/standalone` |
| `make image` | Gera a imagem Docker `skopia:local` com o Node do `.nvmrc` |
| `make up` / `make down` | Sobe o Postgres, aplica as migrações (serviço `migrate`) e sobe o app pelo `compose.yaml` em `http://127.0.0.1:3000`, esperando o healthcheck; `make down` derruba tudo |
| `make db-up` / `make db-down` | Sobe só o Postgres (esperando o healthcheck) e derruba os containers, mantendo o volume |
| `make db-migrate` | Aplica as migrações de `drizzle/` no banco do `DATABASE_URL` |
| `make db-generate` | Gera em `drizzle/` uma migração nova a partir de `src/db/schema.ts` |
| `make user-create` | Cria o usuário único ou redefine a senha dele, com `SKOPIA_USER_EMAIL` e `SKOPIA_USER_PASSWORD` |

Com `make up`, o usuário é criado dentro do container: `docker compose run --rm -e SKOPIA_USER_EMAIL -e SKOPIA_USER_PASSWORD app node tools/create-user.mjs`.

Na primeira vez, o `make e2e` baixa o Chromium do Playwright; no Linux, se faltarem bibliotecas do sistema, rode `pnpm exec playwright install-deps chromium`. A página inicial, com sessão, é o carrossel de painéis (painéis de exemplo até as issues dos painéis), navegável por swipe, pelas setas do teclado, pelas setas da tela e pelos pontos.

O banco `skopia_test` é criado pelo script de `docker/postgres/init/` só quando o volume nasce. Se ele faltar num volume antigo, recrie o volume com `docker compose down -v` (apaga os dados locais).

Sem sessão, as páginas redirecionam para `/login` e a API responde `401`; ficam abertas só `/api/auth/*` e `/api/health`. A rota `GET /api/health` responde `200` com `{"status":"ok","database":"ok","version":"0.1.0"}` ou, se o banco estiver fora, `503` com `{"status":"error","database":"unavailable","version":"0.1.0"}`, e serve de healthcheck da imagem. O campo `version` é o `version` do `package.json` usado no build. O visual segue o [`docs/design.md`](docs/design.md). As variáveis de ambiente ficam em `.env` (veja `.env.example`). O CI (`.github/workflows/ci.yml`) roda `make lint`, `make test`, `make build`, `make e2e` e `make image` em todo PR e em push na `main`, sem publicar a imagem.

## Operação em produção

Os procedimentos de deploy manual (primeiro deploy e atualizações), inventário e preservação de segredos, backup e restauração verificáveis do PostgreSQL, compatibilidade de migrações e rollback da aplicação estão documentados no [runbook operacional](docs/runbook.md).

## Integração com o kairo

Agenda e tarefas vêm da API v1 do [kairo](https://github.com/ftenorio99/kairo), lida só pelo servidor, com o cliente de `src/lib/kairo/` ([ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md)). O token nunca vai para o navegador.

| Variável | O que é |
|---|---|
| `KAIRO_API_URL` | Endereço do kairo, sem `/api/v1` (ex.: `http://127.0.0.1:3001` para um kairo local) |
| `KAIRO_API_TOKEN` | Token de API gerado no kairo, com o escopo "leitura e conclusão" (com só "leitura", a lista funciona e concluir mostra o erro de permissão) |

O token é gerado no próprio kairo. No desenvolvimento, use um kairo local ou de homologação e coloque as duas variáveis no `.env`; o token de produção fica só nos secrets do deploy, e trocá-lo exige reiniciar o app. Sem as variáveis, o app sobe, o build e os testes passam, e só as chamadas ao kairo falham com o erro `not_configured`. O kairo aceita até 60 requisições por minuto por token, e o cliente não repete chamadas sozinho.

## Integração com o GitHub (Central de Atenção)

A Central de Atenção (F14) lê o GitHub só pelo servidor, com uma consulta GraphQL só de leitura (`src/lib/github/` e `src/lib/attention/`, [ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md), SPEC-84). O token nunca vai para o navegador e o skopia nunca escreve no GitHub.

| Variável | O que é |
|---|---|
| `GITHUB_READ_TOKEN` | Token *fine-grained* do GitHub, só leitura (Metadata, Issues, Pull requests, Commit statuses e Actions), limitado aos repositórios monitorados |
| `GITHUB_API_URL` | Vazia usa `https://api.github.com`; o e2e aponta para o servidor falso |

Sem o token, o app sobe, o build e os testes passam, e só a Central falha com `not_configured`. Um repositório só é lido com as labels da Fábrica quando tem `spec-pronta` e `spec-aprovada`; os outros contam só com os sinais nativos do GitHub (CI, rascunho, revisão, concluídos).

## Integração com o Open-Meteo

O clima vem do [Open-Meteo](https://open-meteo.com/), lido só pelo servidor, com o cliente de `src/lib/weather/` ([ADR 0006](docs/adr/0006-integracoes-externas-no-servidor.md)) e o local salvo em Configurações. Sem local, os painéis mostram "Local do clima não configurado." e nenhuma chamada é feita.

| Variável | O que é |
|---|---|
| `OPEN_METEO_URL` | Endereço base do Open-Meteo, opcional. Vazio, usa `https://api.open-meteo.com`; o e2e aponta para o servidor falso. |

O Open-Meteo não tem segredo; a variável existe para o e2e e para um proxy. O cliente não repete a chamada sozinho: o runtime agenda a próxima no intervalo da política `weather` (15 min), e uma falha aparece no painel com o último dado, quando houver.
