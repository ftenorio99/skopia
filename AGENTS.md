# AGENTS.md

Regras deste projeto para os agentes de código. Ajustes específicos do projeto ficam na seção "Projeto", no fim do arquivo. Num projeto Next.js, o `next dev` mantém neste arquivo um bloco entre `<!-- BEGIN:nextjs-agent-rules -->` e `<!-- END:nextjs-agent-rules -->`: deixe as regras da fábrica fora dele.

## Fluxo da fábrica
O ciclo da issue roda pela Fábrica nativa do Claude Code (plugin `fabrica-cc`, repositório `fabrica-claude-code`), com os passos no `CLAUDE.md`. O ciclo completo tem duas aprovações humanas, a spec antes de qualquer código e o PR antes do merge; a trilha leve, para issue clara e não sensível, tem só a do PR. Sem `spec-aprovada` aplicada pelo usuário, ou `trilha-leve` aplicada pela triagem, não escreva código para a issue.

A Fábrica anterior (plugin `fabrica`, skills `/fabrica:*`) está aposentada: não a use neste repositório, porque as duas gerações usam as mesmas labels.

Documentos: `docs/prd.md` (produto) e `docs/adr/` (decisões de arquitetura). As specs ficam nos comentários das issues; `specs/` guarda as da Fábrica anterior.

## Idioma
- Código em **inglês**: nomes de variáveis, funções, classes, arquivos e pastas.
- Em **português**: comentários, documentação, issues, specs, PRs e descrições de commit.

## Git e GitHub
- A `main` nunca recebe commit ou push direto; toda mudança entra por PR a partir de uma branch da `main` atualizada.
- Branches: `<tipo>/<nº-da-issue>-<descricao-curta>`, em minúsculas e com hífens (ex.: `feat/12-tela-login`). Sem issue, omita o número.
- Todo `feat` e `fix` começa por uma issue. `chore`, `docs` e `style` pequenos podem ir sem issue.
- Commits no padrão Conventional Commits, prefixo em inglês e descrição em português, no imperativo, minúsculas e sem ponto final: `feat: adiciona tela de login`.
- Tipos: `feat`, `fix`, `docs`, `style`, `refactor`, `test`, `chore`, `build`, `ci`, `perf`.
- O título do PR segue o mesmo padrão (vira a mensagem do squash). Merge com squash, apagando a branch, só depois da confirmação do usuário.

## Segredos
- Nunca commitar credenciais, tokens ou `.env`. Versione um `.env.example` sem valores reais.
- `.env`, `.env.local`, `.env.development` e `.env.test` só têm valores de dev ou de homologação: o agente os lê. Os segredos de produção ficam no provedor (os secrets do deploy), nunca na máquina.
- Os hosts e os literais de produção (prefixos de chave, nomes de variáveis) ficam listados em `.fabrica/producao.txt`. As etapas de agente não rodam comando que os cite.
- Antes de cada commit, revise o que está em stage (`git diff --staged`).

## Versões e dependências
- Projeto novo nasce na **LTS mais recente** do runtime (ex.: Node) e na versão estável atual de cada dependência principal. Confira na hora, pela fonte oficial (ex.: `https://nodejs.org/dist/index.json`) ou pelo Context7; nunca use a versão de memória do modelo.
- Fixe a versão do runtime num lugar só, lido pelo CI e pelo Docker (ex.: `.nvmrc`), e repita a faixa em `engines` do `package.json`.
- Quando sair uma LTS nova, a atualização entra por um PR `chore` com lint, testes e build verdes.

## Projeto
- **Stack** ([ADR 0001](docs/adr/0001-stack-do-projeto.md)): monólito Next.js (App Router) com React, TypeScript, Tailwind CSS, Vitest com React Testing Library, ESLint (`eslint-config-next`) e Prettier, gerenciado com pnpm. Exceções à "última estável": TypeScript 6.0 (o `typescript-eslint` aceita só `<6.1.0`) e ESLint 9 (plugins do `eslint-config-next` ainda sem o ESLint 10).
- **Banco e autenticação** ([ADR 0002](docs/adr/0002-banco-e-autenticacao.md)): PostgreSQL (Compose) com Drizzle e postgres.js; schema em `src/db/schema.ts`, migrações em `drizzle/`. Better Auth com e-mail e senha, usuário único criado pelo `make user-create`, sem cadastro. O `src/proxy.ts` protege toda rota por padrão (abertos só `/api/auth/*` e `/api/health`), e todo route handler e Server Action protegidos chamam `requireSession()`. Visual pelo `docs/design.md`.
- **Runtime:** a versão do Node fica só no `.nvmrc`, lida pelo CI (`node-version-file`) e pelo `Makefile`, que a passa ao `Dockerfile` e ao `compose.yaml` como `NODE_VERSION`. A faixa se repete em `engines` do `package.json`. O pnpm vem do `packageManager`.
- **Comandos:** `make install`, `make dev`, `make lint` (ESLint, Prettier e `tsc`), `make format`, `make test` (sobe o Postgres e roda os projetos `unit` e `db` do Vitest), `make e2e` (Playwright no Chromium contra o build de produção na porta 3100 e o banco `skopia_e2e`, [ADR 0003](docs/adr/0003-testes-de-ponta-a-ponta.md)), `make build`, `make image`, `make up` e `make down`, e os do banco: `make db-up`, `make db-down`, `make db-migrate`, `make db-generate` e `make user-create`.
- **Código:** em `src/`, com o alias `@/*` para `src/*`. Os testes ficam ao lado do código, em `*.test.ts(x)`; os que usam o Postgres real (banco `skopia_test`) terminam em `*.db.test.ts`. Os testes de ponta a ponta ficam em `e2e/` (`*.spec.ts`), fora do Vitest, com o usuário de teste em `e2e/test-user.ts`. A rota `GET /api/health` é o healthcheck da imagem.
- **CI:** `.github/workflows/ci.yml`, com os jobs `check` (lint, testes, build), `e2e-shard` (`make e2e` dividido em 4 máquinas, com cache dos navegadores do Playwright), `e2e` (o check exigido, que só passa se as 4 partes passarem) e `image` (build da imagem, sem publicar). As actions são fixadas pelo SHA do commit, com a versão num comentário.
- **Design:** telas novas ou mudadas são desenhadas no canvas do projeto na ferramenta de design do Claude (links em `docs/design.md`, seção "Cabine v3 (fundações)"), e a spec linka a prancheta de cada estado. Os tokens do design system vêm do código por `make ds-tokens` (`docs/design-system/tokens.json`); componentes compartilhados ficam em `src/components/ui/`.
