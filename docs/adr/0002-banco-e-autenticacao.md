# ADR 0002: banco e autenticação

**Status:** proposto · **Data:** 2026-11-24 · **Origem:** issue #6

## Contexto
O login (F10) é a primeira funcionalidade que precisa guardar dados, e as próximas também vão precisar de banco: preferências no servidor (#10, F12), sessão do pomodoro (F7) e tokens do Spotify (F8). O ADR 0001 e a SPEC-5 deixaram o banco e a autenticação para esta issue. O PRD pede um usuário único com e-mail e senha, sem tela de cadastro e com limite de tentativas no login ("Segurança"). O levantamento recomenda Better Auth, como no kairo (D2), e aponta como problemas do Focus Dock o cadastro aberto e a chave de cifra com recuo para o segredo da sessão (`docs/levantamento/problemas.md`).

## Decisão
- **Banco:** PostgreSQL 19 (`postgres:19-alpine` no `compose.yaml`), acessado pelo Drizzle ORM com o driver `postgres` (postgres.js). O schema fica em `src/db/schema.ts`, as migrações são geradas pelo `drizzle-kit` em `drizzle/` e versionadas. A conexão é criada só na primeira chamada de `getDb()`, para o `next build` e os testes sem banco funcionarem sem `DATABASE_URL`.
- **Autenticação:** Better Auth com e-mail e senha, cadastro desligado (`disableSignUp`), sessões no banco, limite de tentativas no `/sign-in/email` e criação do usuário único fora do app, por um script idempotente (`make user-create`). As páginas são protegidas pelo `src/proxy.ts`, e todo route handler e Server Action protegidos conferem a sessão de novo (`requireSession()`).
- **Testes com banco:** um projeto `db` do Vitest (`*.db.test.ts`) roda contra um Postgres real, num banco separado (`skopia_test`), com as migrações aplicadas antes. O `make test` sobe o Postgres pelo Compose, localmente e no CI.
- **Segredos:** `BETTER_AUTH_SECRET` e `DATABASE_URL` só no ambiente. Se algum dia houver segredo cifrado no banco, a chave de cifra é outra variável, sem recuo para o `BETTER_AUTH_SECRET`.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Autenticação própria com sessão em cookie | Reescreve hash de senha, sessão, CSRF e limite de tentativas que o Better Auth já traz e que o kairo já usa |
| Auth.js (NextAuth) | Credenciais por e-mail e senha são caminho secundário nele; sem precedente no repositório nem no kairo |
| SQLite | Não aparece em nenhuma decisão do projeto; o Focus Dock e o kairo rodam Postgres no Compose |
| Prisma | O Focus Dock e o kairo usam Drizzle, o que facilita a cópia seletiva prevista no levantamento |
| Testes com banco simulado (mock) | Não pega erro de migração nem de SQL; o Postgres no Compose custa poucos segundos |
| Usuário criado por uma tela de primeiro acesso | Reabre o cadastro, apontado como problema no levantamento |

## Consequências
- `make test` e o job `check` do CI passam a depender do Docker para subir o Postgres.
- Toda tabela nova entra por `src/db/schema.ts` e uma migração gerada com `make db-generate`, versionada em `drizzle/`.
- Toda rota nova fica protegida por padrão pelo matcher do proxy; abrir uma rota exige mudar o matcher de propósito. Route handlers e Server Actions protegidos chamam `requireSession()` mesmo assim.
- A imagem carrega as migrações e os scripts `tools/migrate.mjs` e `tools/create-user.mjs`; aplicar as migrações e criar o usuário em cada ambiente vira passo do runbook.
- O limite de tentativas fica em memória: reiniciar o app zera a contagem, e com mais de uma instância cada uma conta à parte.
