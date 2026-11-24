# SPEC-5: Base do projeto: stack na LTS, CI com lint, testes e build, e Docker

**Issue:** #5 · **PRD:** base (fatiamento, item 1 do M1) · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-24

## Contexto
O repositório hoje só tem documentação (`README.md`, `AGENTS.md`, `docs/prd.md`, `docs/levantamento/`). O PRD deixa a stack para a primeira issue ("Restrições e premissas") e todas as outras 18 issues do MVP dependem desta (fatiamento, M1). O `AGENTS.md` exige `make test` e `make lint` verdes em toda implementação, e o PRD tira o deploy automático por merge na `main` ("Fora de escopo").

## Objetivo
O repositório passa a ter um app Next.js mínimo, na LTS do Node, com `make lint`, `make test` e `make build` funcionando, CI no GitHub Actions rodando os três e o build da imagem Docker em todo PR, e uma imagem que sobe e responde em `/api/health`.

## Comportamento esperado
| Quem | Faz | Acontece |
|---|---|---|
| Desenvolvedor | `make install` com o Node do `.nvmrc` | Instala as dependências pelo `pnpm-lock.yaml`, sem alterá-lo |
| Desenvolvedor | `make lint` | Roda ESLint (zero avisos), checagem do Prettier e `tsc --noEmit`; sai com 0 se tudo passa e diferente de 0 no primeiro que falha |
| Desenvolvedor | `make test` | Roda o Vitest uma vez (sem modo watch), com o teste de fumaça da página inicial e o da rota de saúde |
| Desenvolvedor | `make build` | Roda `next build` e gera `.next/standalone` |
| Desenvolvedor | `make image` | Gera a imagem `skopia:local`, passando a versão do `.nvmrc` como argumento de build |
| Desenvolvedor | `make up` / `make down` | Sobe e derruba o app pelo `compose.yaml`, em `http://127.0.0.1:3000` |
| Navegador | `GET /` | Página em `lang="pt-BR"` com o título "skopia" (placeholder, sem painel) |
| Monitor ou healthcheck | `GET /api/health` | `200`, corpo `{"status":"ok"}`, cabeçalho `Cache-Control: no-store` |
| GitHub | PR aberto ou atualizado, ou push na `main` | Workflow `CI` roda os jobs `check` (lint, test, build) e `image` (build da imagem, sem publicar) |

Casos-limite:
- **Faixa do Node:** `.nvmrc` contém `26`; `engines.node` é `>=26 <27`, com 26.0.0 incluído e 27.0.0 excluído.
- **Imagem sem a versão do Node:** `docker build .` sem `--build-arg NODE_VERSION=...` falha no `FROM`, em vez de cair numa versão escondida no `Dockerfile`.
- **Novo push no mesmo PR:** a execução anterior do CI daquele PR é cancelada.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `.nvmrc` contém só `26`; `package.json` tem `engines.node` igual a `>=26 <27` e `packageManager` com a versão exata do pnpm; nenhum outro arquivo (CI, `Dockerfile`, `compose.yaml`, `Makefile`) escreve o número do Node | manual: `cat .nvmrc`, `grep -rn "node:2[0-9]\|node-version:" .github Dockerfile compose.yaml Makefile` sem resultado |
| CA2 | `make lint` sai com 0 na branch; com um erro de lint, de formatação ou de tipo introduzido de propósito, sai com código diferente de 0 | manual: rodar limpo e com cada um dos três erros |
| CA3 | `make test` sai com 0 e roda pelo menos 2 testes: a página inicial renderiza o título "skopia" e `GET /api/health` devolve `200` com `{"status":"ok"}` e `Cache-Control: no-store` | unitário (`make test`) |
| CA4 | `make build` sai com 0 e gera `.next/standalone/server.js` | manual: `make build && test -f .next/standalone/server.js` |
| CA5 | `make image` gera `skopia:local`; o container responde `200` em `/api/health` e roda como usuário não root | manual: `make image`, `docker run --rm -d -p 127.0.0.1:3000:3000 skopia:local`, `curl -i http://127.0.0.1:3000/api/health`, `docker exec <id> id -u` diferente de 0 |
| CA6 | `docker build .` sem `--build-arg NODE_VERSION` falha (código diferente de 0) | manual |
| CA7 | `make up` sobe o app pelo `compose.yaml` e só retorna com o healthcheck do container verde; `make down` remove o container | manual: `make up && curl -fsS http://127.0.0.1:3000/api/health && make down` |
| CA8 | O workflow `.github/workflows/ci.yml` roda em `pull_request` e em `push` na `main`, com os jobs `check` (`make lint`, `make test`, `make build`) e `image` (build da imagem sem push nem login em registro), e os dois ficam verdes | o próprio PR da issue: os dois jobs verdes na aba Checks antes do merge |
| CA9 | No workflow, cada action é fixada pelo SHA do commit com a versão num comentário, as permissões são só `contents: read` e há `concurrency` com `cancel-in-progress: true` por PR | manual: leitura do `ci.yml` |
| CA10 | `README.md` ("Como rodar") e a seção "Projeto" do `AGENTS.md` descrevem a stack e os alvos `make install`, `lint`, `test`, `build`, `image`, `up`, `down`; o bloco `nextjs-agent-rules`, se o `next dev` o criar, fica fora da seção "Projeto" e intocado | manual |
| CA11 | `.env.example` versionado, sem valor real; `.dockerignore` deixa fora do contexto da imagem `.git`, `node_modules`, `.next`, `.env` e `.env.*` (exceto `.env.example`) | manual: leitura dos dois arquivos |

## Fora de escopo
- Banco (Postgres, Drizzle), autenticação e `DATABASE_URL`: entram na issue #6, a primeira a precisar deles.
- `make e2e` e a ferramenta de ponta a ponta: entram com o carrossel (#7).
- Sistema visual, `docs/design.md`, shadcn/ui e qualquer painel: entram com a primeira issue com interface.
- Publicar a imagem em registro, deploy de homologação ou de produção, imagem para arm64.
- PWA (manifest e ícones): pergunta em aberto no PRD.

## Desenho técnico
**Arquivos e módulos:**
- `.nvmrc`, `package.json`, `pnpm-lock.yaml`, `pnpm-workspace.yaml` (configuração do pnpm, como `allowBuilds`, se o pnpm pedir).
- `next.config.ts` com `output: "standalone"`; `tsconfig.json` com o alias `@/*` → `src/*`; `postcss.config.mjs` com `@tailwindcss/postcss`.
- `eslint.config.mjs` (flat config com `eslint-config-next/core-web-vitals`, `eslint-config-next/typescript` e `eslint-config-prettier`); `.prettierrc.json` e `.prettierignore`.
- `vitest.config.mts` (ambiente `jsdom`, `@vitejs/plugin-react`, alias `@`, `include: ["src/**/*.test.{ts,tsx}"]`) e `src/test/setup.ts`, se precisar de matchers.
- `src/app/layout.tsx` (`<html lang="pt-BR">`, metadados com título "skopia"), `src/app/page.tsx` (placeholder com o título), `src/app/globals.css` (`@import "tailwindcss";`), `src/app/page.test.tsx`.
- `src/app/api/health/route.ts` e `src/app/api/health/route.test.ts`.
- `Makefile`, `Dockerfile`, `.dockerignore`, `compose.yaml`, `.env.example`.
- `.github/workflows/ci.yml`.
- `README.md` e seção "Projeto" do `AGENTS.md`.
- `.gitignore`: só acrescentar o que faltar (o atual já cobre `.next/`, `node_modules/`, `next-env.d.ts`, `coverage/`).

**Dados:** nenhum.

**Interfaces:**
- `GET /api/health` → `200`, `{"status":"ok"}`, `Cache-Control: no-store`. Sem checagem de banco por enquanto; a #6 acrescenta o banco ao corpo.
- Alvos do `Makefile`: `install` (`pnpm install --frozen-lockfile`), `dev`, `lint` (`pnpm lint`, `pnpm format:check`, `pnpm typecheck`, nesta ordem), `format`, `test` (`pnpm test` = `vitest run`), `build`, `image`, `up`, `down`. O `Makefile` lê o Node com `NODE_VERSION := $(shell cat .nvmrc)` e o exporta para o `docker build` e o `docker compose`.
- `Dockerfile` multiestágio: `ARG NODE_VERSION` sem valor padrão antes do primeiro `FROM`, imagens `node:${NODE_VERSION}-alpine`; estágio de build com corepack e `pnpm install --frozen-lockfile` e `pnpm build`; estágio final copia `.next/standalone`, `.next/static` e `public/` (se existir), roda como `node`, expõe 3000, `HEALTHCHECK` em `/api/health` e `CMD ["node", "server.js"]`.
- `compose.yaml`: um serviço `app` com `build.args.NODE_VERSION: ${NODE_VERSION:?...}`, porta publicada só em `127.0.0.1:3000`, e o healthcheck da imagem; `make up` usa `docker compose up -d --build --wait`.
- `ci.yml`: job `check` com `actions/checkout`, `pnpm/action-setup` (versão pelo `packageManager`), `actions/setup-node` com `node-version-file: .nvmrc` e `cache: pnpm`, depois `make install`, `make lint`, `make test`, `make build`. Job `image`, em paralelo, com `actions/checkout` e `make image`.

**Decisões:**
- Next.js com React, TypeScript, Tailwind, Vitest e pnpm (recomendação da triagem) — é a stack do Focus Dock, o que permite a cópia seletiva prevista em `docs/levantamento/reaproveitamento.md`; registrada no ADR 0001. Alternativa descartada: outro framework, sem fonte no repositório.
- Node 26 fixado só no `.nvmrc`, lido pelo CI (`node-version-file`) e pelo `Makefile`, que o passa ao `Dockerfile` e ao `compose.yaml` como `NODE_VERSION`, com a faixa em `engines` (recomendação da triagem) — é a regra de "Versões e dependências" do `AGENTS.md`. Alternativa descartada: escrever `node:26-alpine` no `Dockerfile`, que duplica a versão.
- Versões (conferidas em 2026-11-24): Node 26.13.1 LTS "Lithium"; next 16.4.6; react e react-dom 19.3.1; tailwindcss e @tailwindcss/postcss 4.3.5; vitest 5.1.1; @vitejs/plugin-react 6.3.0; jsdom 31.0.1; @testing-library/react 16.3.3; prettier 3.10.1; eslint-config-next 16.4.6; eslint-config-prettier 10.1.8; @types/node 26.6.6; pnpm 12.23.0. A implementação usa a última versão estável de cada uma no dia em que instalar, se tiver saído outra, respeitando as duas exceções abaixo.
- TypeScript 6.0 (6.0.3), não o 7.0.2 — o `typescript-eslint` 8.74.0, usado por `eslint-config-next/typescript`, aceita só `typescript >=4.8.4 <6.1.0`. Alternativa descartada: TypeScript 7, que o Next aceita pelo `tsc` mas quebra o lint de tipos.
- ESLint 9 (linha 9.39), não o 10.15 — `eslint-plugin-react`, `eslint-plugin-jsx-a11y` e `eslint-plugin-import`, dependências do `eslint-config-next`, não listam o ESLint 10; a própria doc do Next avisa dos erros de dependência de par. Alternativa descartada: ESLint 10 com os avisos.
- Código em `src/` e alias `@/*` — separa o app dos arquivos de configuração na raiz, como no kairo. Alternativa descartada: `app/` na raiz, como no Focus Dock, que mistura app e configuração.
- Prettier dentro do `make lint` — um formato só para o código portado do Focus Dock e o novo. Alternativa descartada: só ESLint, que não formata.
- Postgres e Drizzle fora desta issue (recomendação da triagem) — entram com o login (#6), a primeira issue a precisar de banco; o `compose.yaml` nasce só com o app. Alternativa descartada: Postgres no Compose agora, sem consumidor.
- `make e2e` fora desta issue (recomendação da triagem) — entra com o carrossel (#7), que é o teste ponta a ponta exigido pelo PRD; aqui ficam só `make test`, `make lint` e `make build`. Alternativa descartada: configurar o e2e sem nada para testar.
- CI roda lint, testes e build em PR e em push na `main`, e valida o build da imagem sem publicá-la (recomendação da triagem) — o PRD tira o deploy automático por merge na `main`. Alternativa descartada: publicar no GHCR a cada merge.
- Job `image` com `make image` (`docker build` direto) — mesmo comando local e no CI, sem action a mais para fixar. Alternativa descartada: `docker/build-push-action`, útil só quando houver publicação ou cache de camadas.
- `/api/health` sem banco — dá ao `HEALTHCHECK` da imagem e ao `make up --wait` algo para conferir; a #6 acrescenta o banco. Alternativa descartada: healthcheck na página `/`, que vai mudar a cada painel.
- `AGENTS.md`, seção "Projeto", com a stack e os comandos (recomendação da triagem); o bloco `nextjs-agent-rules` do `next dev` fica intocado e fora da seção. Alternativa descartada: documentar só no `README.md`, que os agentes não carregam sempre.

**Fontes da documentação:**
- Node.js — `https://nodejs.org/dist/index.json` (2026-11-24): última LTS v26.13.1 "Lithium".
- next 16.4.6 — doc local `node_modules/next/dist/docs/` da instalação 16.4.6 do kairo (o skopia ainda não tem `node_modules`): `01-app/03-api-reference/05-config/01-next-config-js/output.md` (standalone), `03-eslint.md` (flat config, ESLint 9 e 10), `02-typescript.md` (TypeScript 7), `01-app/02-guides/testing/vitest.md`, `01-app/01-getting-started/11-css.md` (Tailwind).
- typescript-eslint 8.74.0, eslint-plugin-react, eslint-plugin-jsx-a11y, eslint-plugin-import — `npm view <pacote> peerDependencies` (2026-11-24).
- Versões das demais dependências — `npm view <pacote> version` e `dist-tags` (2026-11-24).
- GitHub Actions (versões e SHAs de `actions/checkout`, `pnpm/action-setup`, `actions/setup-node`) — não verificada nesta etapa: a implementação confere a última versão e o SHA de cada uma.
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0001-stack-do-projeto.md](../docs/adr/0001-stack-do-projeto.md)

## Testes
- `src/app/page.test.tsx` (CA3): renderiza a página com React Testing Library e confere o título "skopia".
- `src/app/api/health/route.test.ts` (CA3): chama o `GET` exportado e confere status `200`, corpo `{"status":"ok"}` e `Cache-Control: no-store`.
- `make lint` (CA2), `make build` (CA4), `make image` e `make up` (CA5, CA6, CA7): verificação manual na implementação, com a saída registrada no PR.
- CA8 e CA9: o CI do próprio PR.
- Comandos: `make test`, `make lint`, `make build`. Sem `make e2e` nesta issue.

## Passos de produção
nenhum

## Riscos e dúvidas
- `.github/` é arquivo sensível: a revisão humana do workflow é obrigatória.
- `make image` e `make up` precisam de Docker na máquina de quem implementa; sem Docker, CA5 a CA7 ficam só com o job `image` do CI e o PR registra isso.
- O pnpm 12 pode exigir aprovar scripts de instalação de dependências (ex.: `sharp`, `unrs-resolver`) no `pnpm-workspace.yaml`; a implementação decide pacote a pacote e comenta o motivo.
- Se o `next dev` criar o bloco `nextjs-agent-rules` no `AGENTS.md`, ele entra no commit como o Next o escreveu.

## Histórico
- 2026-11-24: criação.
- 2026-11-24: aprovada (label `spec-aprovada`).
