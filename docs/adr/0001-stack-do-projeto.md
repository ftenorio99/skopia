# ADR 0001: stack do projeto

**Status:** proposto · **Data:** 2026-11-24 · **Origem:** issue #5

## Contexto
O skopia substitui o Focus Dock mantendo o nível de refinamento dele (PRD, "Requisitos não funcionais") e reaproveita código por cópia seletiva, issue a issue (`docs/levantamento/reaproveitamento.md`). O Focus Dock é um monólito Next.js com React, TypeScript, Tailwind, Vitest e pnpm (`docs/levantamento/arquitetura-atual.md`). O PRD deixa a escolha da stack para a primeira issue, com a regra do `AGENTS.md`: LTS mais recente do Node e versão estável atual de cada dependência, conferidas na hora. Todas as outras 18 issues do MVP herdam esta escolha.

## Decisão
Monólito Next.js (App Router, código em `src/`) com React, TypeScript, Tailwind CSS, Vitest com React Testing Library, ESLint com `eslint-config-next`, Prettier e pnpm, sobre o Node 26 (LTS "Lithium"). A versão do Node fica só no `.nvmrc`, lida pelo CI, pelo `Makefile` e, por argumento de build, pelo `Dockerfile`. Os comandos do projeto são alvos do `Makefile` (`make lint`, `make test`, `make build`).

Versões conferidas em 2026-11-24 e as exceções à "última estável":
- **TypeScript 6.0**, não 7.0: o `typescript-eslint`, usado por `eslint-config-next/typescript`, aceita só `typescript >=4.8.4 <6.1.0`.
- **ESLint 9**, não 10: `eslint-plugin-react`, `eslint-plugin-jsx-a11y` e `eslint-plugin-import`, que vêm no `eslint-config-next`, ainda não listam o ESLint 10 nas dependências de par.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Outro framework (Remix, SvelteKit, Vite com SPA) | Sem fonte no repositório; impede a cópia seletiva do Focus Dock |
| TypeScript 7 | Fora da faixa aceita pelo `typescript-eslint` |
| ESLint 10 | Avisos de dependência de par em três plugins do `eslint-config-next` |
| npm ou Yarn | O Focus Dock e o kairo usam pnpm; trocar não traz ganho |

## Consequências
- Toda issue nova escreve código em TypeScript dentro de `src/` e testes Vitest em `src/**/*.test.{ts,tsx}`.
- Subir o TypeScript para 7 ou o ESLint para 10 entra por um PR `chore` próprio, quando o `typescript-eslint` e os plugins aceitarem.
- Trocar a LTS do Node é editar o `.nvmrc` e a faixa de `engines`, num PR `chore` com lint, testes e build verdes.
- Banco (Postgres, Drizzle) e autenticação (Better Auth) não fazem parte desta decisão: entram com a issue #6.
