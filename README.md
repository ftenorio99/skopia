# skopia

Painel de mesa para um celular em modo paisagem: informação de relance e ações de um ou dois toques. O nome vem do grego σκοπιά, "mirante".

É a reescrita, do zero e pela fábrica de software pessoal, do Focus Dock (`blackboxinovacao-tech/smart-desk-dock-ui`), que segue em produção até o skopia alcançar paridade no que for mantido. Agenda e tarefas passam a vir do [kairo](https://github.com/ftenorio99/kairo), no lugar do Google.

## Estado do repositório

Levantamento **concluído**: engenharia reversa do Focus Dock em `docs/levantamento/`, com o código-fonte e o REA (o que está em produção), as decisões de escopo e o plano de reaproveitamento. O produto está em `docs/prd.md` e o backlog nas issues do repositório. A base do app (stack, CI e Docker) veio da issue #5; os painéis entram issue a issue.

## Como rodar

Stack: Next.js (App Router, código em `src/`) com React, TypeScript, Tailwind CSS, Vitest e React Testing Library, ESLint e Prettier, gerenciado com pnpm sobre o Node LTS. A decisão está no [ADR 0001](docs/adr/0001-stack-do-projeto.md).

Pré-requisitos: o Node da versão do `.nvmrc` (ex.: `fnm use` ou `nvm use`), o pnpm da versão do `packageManager` do `package.json` (ex.: `corepack enable`) e, para a imagem, o Docker.

| Comando | O que faz |
|---|---|
| `make install` | Instala as dependências pelo `pnpm-lock.yaml`, sem alterá-lo |
| `make dev` | Sobe o servidor de desenvolvimento em `http://localhost:3000` |
| `make lint` | ESLint (zero avisos), checagem do Prettier e `tsc --noEmit` |
| `make format` | Formata o código com o Prettier |
| `make test` | Roda os testes do Vitest uma vez |
| `make build` | Gera o build de produção em `.next/standalone` |
| `make image` | Gera a imagem Docker `skopia:local` com o Node do `.nvmrc` |
| `make up` / `make down` | Sobe e derruba o app pelo `compose.yaml` em `http://127.0.0.1:3000`, esperando o healthcheck |

A rota `GET /api/health` responde `{"status":"ok"}` e serve de healthcheck da imagem. As variáveis de ambiente ficam em `.env` (veja `.env.example`). O CI (`.github/workflows/ci.yml`) roda `make lint`, `make test`, `make build` e `make image` em todo PR e em push na `main`, sem publicar a imagem.
