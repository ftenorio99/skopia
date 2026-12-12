# ADR 0003: Testes de ponta a ponta com Playwright contra o build de produção e banco próprio

**Status:** aceito · **Data:** 2026-11-24 · **Origem:** issue #7

## Contexto
O PRD pede "pelo menos um teste ponta a ponta do carrossel" ("Testes"), e o `AGENTS.md` já reserva o `make e2e` para a #7. A partir daqui, cada painel com tela pode ganhar testes desse tipo, então o jeito de subir o app, preparar o banco e organizar os arquivos vale para as issues seguintes. O app só abre `/` com sessão (SPEC-6, ADR 0002), depende de um Postgres real e de um usuário único criado por script, e o projeto já tem os bancos `skopia` (desenvolvimento) e `skopia_test` (Vitest). O alvo de tela é um celular deitado, 667 x 375 px, com toque. O kairo já resolveu o mesmo problema com o Playwright (ADR 0005 dele), e esta decisão segue o mesmo desenho.

## Decisão
Os testes ficam em `e2e/` e rodam com o Playwright no Chromium, com um worker, contra `next build` + `next start` na porta 3100, sem reaproveitar servidor já de pé. O app testado usa um banco próprio, `skopia_e2e` (`E2E_DATABASE_URL`), que um projeto `setup` do Playwright cria se faltar, migra, limpa e povoa com o usuário de teste. Um projeto `auth` faz login uma vez pela tela e salva a sessão em `playwright/.auth/user.json` (fora do git). O projeto de testes usa viewport de 667 x 375 px com `hasTouch`. No CI, os testes rodam num job `e2e` separado, em paralelo ao `check`.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Só testes unitários (Vitest + jsdom) | O jsdom não tem layout: não confere que só um painel aparece na tela nem o gesto num navegador real. |
| Cypress | Sem emulação de toque nativa e sem o padrão já testado no kairo. |
| Usar o `skopia_test` | O Vitest limpa as tabelas a cada arquivo; rodar `make test` e `make e2e` juntos quebraria os dois. |
| Usar o `skopia` de desenvolvimento | Cada execução apagaria os dados de uso do dev. |
| `next dev` no `webServer` | Compila as páginas na primeira visita (timeouts) e se comporta diferente da imagem. |
| Chromium, Firefox e WebKit | Triplica o tempo de CI sem tela que dependa de outro motor; o celular do dono roda Chromium. |

## Consequências
- Todo teste novo de ponta a ponta vai em `e2e/*.spec.ts`, parte logado com o usuário de teste (`e2e/test-user.ts`) e não depende de ordem entre arquivos.
- Quem precisa começar sem sessão usa `test.use({ storageState: { cookies: [], origins: [] } })`.
- Cada `make e2e` faz um `next build` (de 30 s a 1 min) e precisa do Docker para o Postgres.
- O `.env` local e o `env` do CI passam a ter a `E2E_DATABASE_URL`, listada no `.env.example`.
- Com um worker, a suíte cresce em tempo linear; paralelizar exigirá isolar dados por teste e será outra decisão.
- Atualização (#106): no CI, a suíte roda dividida em 4 máquinas (`--shard=N/4`), cada uma com o próprio Postgres e um worker. O `e2e/shard-reporter.ts` reparte os testes em rodízio, no lugar da divisão nativa em blocos contínuos, que saía desigual porque os testes demorados se concentram em poucos arquivos. Por isso, um teste também não pode depender de outro do mesmo arquivo. O `make e2e` local, sem `E2E_ARGS`, continua rodando a suíte inteira.
