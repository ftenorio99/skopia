# SPEC-84: Cliente GitHub somente leitura no servidor, com os estados da Fábrica quando presentes e sinais nativos do GitHub como degradação segura

**Issue:** #84 · **PRD:** F14 (item 25 do fatiamento, M8) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-10

## Contexto
O M8 cria a Central de Atenção (F14): um painel que mostra, de relance, o que nos repositórios do Fernando pede uma ação humana. O PRD fixa as restrições da fase 1: só leitura nas fontes oficiais do GitHub, repositórios configuráveis (inclusive os que não seguem a Fábrica), sem presumir labels, sem webhooks, sem mudar a Fábrica nem os harnesses, sem mutação no GitHub e sem olhar sessões locais de agentes.

O M8 tem três entregas em sequência: esta (#84) cria o cliente e a leitura do estado; a #85 cria a lista de repositórios nas Configurações, o route handler e a fonte do runtime; a #86 cria o painel. Esta spec não tem tela nem rota: entrega uma função do servidor que, dada uma lista de repositórios, devolve um retrato normalizado e já classificado, pronto para a #85 servir e a #86 desenhar.

A integração segue o ADR 0006 (cliente `server-only` em `src/lib/<integração>/`, segredo no ambiente, lido na chamada, erros com código, sem repetir sozinho) e prepara os códigos de erro do ADR 0007 (prefixo `github_`).

## Objetivo
Uma função `getAttentionSnapshot(repos)` no servidor lê os repositórios configurados com uma consulta GraphQL só de leitura e devolve itens classificados por categoria de atenção, usando as labels da Fábrica quando o repositório as tem e os sinais nativos do GitHub quando não tem.

## Comportamento esperado
1. **Configuração (ADR 0006):** `GITHUB_READ_TOKEN` (token *fine-grained* só de leitura, obrigatório) e `GITHUB_API_URL` (opcional, padrão `https://api.github.com`, usado pelo fake do e2e), lidas a cada chamada. Sem token: `GitHubError("not_configured")`, sem quebrar build nem testes. O nome evita colidir com o `GITHUB_TOKEN` do GitHub Actions.
2. **Uma consulta por retrato:** um `POST {GITHUB_API_URL}/graphql` só com `query` (nenhuma `mutation`; o cliente recusa montar outra coisa), com um alias por repositório (`r0`…`r9`), trazendo de cada um:
   - `nameWithOwner`, `url`, `isArchived` e os nomes das labels do repositório (até 100);
   - issues abertas (até 50, mais recentes primeiro) com número, título, URL, `updatedAt`, labels e responsáveis;
   - PRs abertos (até 30) com o mesmo, mais `isDraft`, `reviewDecision` e o `statusCheckRollup.state` do último commit;
   - issues fechadas como concluídas e PRs mergeados nos últimos 7 dias (até 10 de cada);
   - o `statusCheckRollup.state` do último commit da branch padrão;
   - e, fora dos repositórios, `viewer { login }` e `rateLimit { cost remaining resetAt }`.
3. **Limites:** no máximo 10 repositórios por chamada, cada um no formato `dono/nome` (validado antes de chamar; inválido é `invalid_request`, sem gastar limite). Tempo limite de 10 s, abaixo dos 15 s do runtime (SPEC-9).
4. **Repositório com problema não derruba os outros:** o GraphQL devolve dados parciais com `errors` por caminho. Um repositório `NOT_FOUND` ou sem acesso pelo token sai com `status: "not_found"` ou `"forbidden"` e sem itens; os demais seguem. Só falhas da chamada inteira viram `GitHubError`.
5. **Convenção detectada, nunca presumida:** um repositório é `"fabrica"` quando tem, entre as labels dele, `spec-pronta` **e** `spec-aprovada`; senão é `"native"`. Num repositório `"native"` nenhuma label é interpretada.
6. **Classificação** (função pura `classifyAttention`, em `src/lib/attention/`). Cada item recebe uma só categoria, a primeira que se aplica nesta ordem:

   | Ordem | Categoria | Fábrica (labels, AGENTS.md) | Nativo (vale nos dois tipos) |
   |---|---|---|---|
   | 1 | `escalated` | `escalonado` | — |
   | 2 | `external_action` | `acao-externa` | — |
   | 3 | `ci_failed` | — | PR aberto com rollup `FAILURE` ou `ERROR` |
   | 4 | `spec_awaiting_approval` | `spec-pronta` sem `spec-aprovada` | — |
   | 5 | `awaiting_info` | `precisa-info` | — |
   | 6 | `ready_for_review` | `pronto-revisao` | PR aberto, fora de rascunho, sem `CHANGES_REQUESTED` |
   | 7 | `in_progress` | `em-andamento`, `spec-aprovada` ou `agente` | PR em rascunho ou com `CHANGES_REQUESTED`; issue aberta atribuída ao `viewer` |
   | 8 | `done` | — | issue fechada como concluída ou PR mergeado nos últimos 7 dias |

   Issue aberta que não cai em nenhuma categoria fica fora do retrato (não é atenção). A branch padrão com rollup `FAILURE`/`ERROR` gera um item de repositório na categoria `ci_failed`, com link para os checks do commit.
7. **Retrato normalizado** (`types.ts`, sem `server-only`, para o navegador usar):
   - `AttentionSnapshot = { fetchedAt, viewer, repos: AttentionRepo[], items: AttentionItem[], rateLimit: { remaining, resetAt } }`;
   - `AttentionRepo = { fullName, url, convention: "fabrica" | "native", status: "ok" | "not_found" | "forbidden", archived, truncated }`;
   - `AttentionItem = { id, repo, kind: "issue" | "pr" | "repo", number | null, title, url, updatedAt, category }`, com `url` sempre em `https://github.com/`.
   - Itens ordenados por categoria (ordem da tabela) e, dentro dela, pelo `updatedAt` mais recente.
   - Títulos chegam como texto puro (o painel nunca interpreta HTML nem Markdown deles).
8. **Erros (`GitHubError`, códigos do ADR 0006):** `not_configured`; `unauthorized` (401, ou 403 sem ser limite); `rate_limited` (403/429 com `x-ratelimit-remaining: 0`, `retry-after`, ou erro GraphQL `RATE_LIMITED`), com `retryAfterSeconds` calculado de `retry-after` ou `x-ratelimit-reset`; `invalid_request`; `unavailable` (5xx, rede, tempo limite); `invalid_response` (JSON fora do contrato). Mensagens fixas, sem o token, sem o corpo do GitHub. Sem nova tentativa: quem repete é o runtime (ADR 0004).
9. **Ambiente e documentação:** `GITHUB_READ_TOKEN` e `GITHUB_API_URL` entram no `.env.example` (sem valor), no `compose.yaml`, no `deploy/prod/compose.yaml` (`x-app-env`) e no `deploy/prod/.env.example`; o `docs/runbook.md` (2.4) ganha o passo do token: *fine-grained*, só os repositórios monitorados, permissões só de leitura (Metadata, Issues, Pull requests, Commit statuses e Checks/Actions, conforme a documentação oficial conferida na implementação), com validade e rotação anotadas no cofre.

## Telas
nenhuma (Interface: não)

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Sem `GITHUB_READ_TOKEN`, `getAttentionSnapshot` lança `GitHubError` `not_configured`; `make build` e `make test` passam sem a variável. | automática — unitário de `config.ts` |
| CA2 | A chamada é um único `POST /graphql` com `Authorization: Bearer`, só `query`, um alias por repositório, e o texto nunca contém `mutation`. | automática — unitário com `fetch` injetado |
| CA3 | Mais de 10 repositórios, ou um fora de `dono/nome`, é `invalid_request` sem chamar o `fetch`. | automática — unitário |
| CA4 | Um repositório `NOT_FOUND` no meio de dois válidos sai com `status: "not_found"` e os outros dois com seus itens. | automática — unitário com resposta parcial |
| CA5 | Convenção: repositório com `spec-pronta` e `spec-aprovada` é `fabrica`; com só uma delas, ou nenhuma, é `native` e as labels dos itens são ignoradas. | automática — unitário de `classifyAttention` |
| CA6 | Cada linha da tabela de classificação tem um caso, incluindo a precedência (ex.: PR com `pronto-revisao` e CI falhando vira `ci_failed`; issue `spec-pronta` + `spec-aprovada` vira `in_progress`). | automática — unitário de `classifyAttention` |
| CA7 | Branch padrão com rollup `FAILURE` gera item `kind: "repo"` em `ci_failed`; `SUCCESS`, `PENDING` ou nulo não geram. | automática — unitário |
| CA8 | Concluídos: só issues `COMPLETED` e PRs mergeados dentro de 7 dias contados do relógio injetado; fechada como `NOT_PLANNED` fica fora. | automática — unitário com relógio fixo |
| CA9 | Erros: 401 → `unauthorized`; 403 com `x-ratelimit-remaining: 0` → `rate_limited` com `retryAfterSeconds` de `x-ratelimit-reset`; 429 com `retry-after` → `rate_limited`; 502, rede e tempo limite → `unavailable`; JSON sem `data` → `invalid_response`. Nenhuma mensagem contém o token. | automática — unitário |
| CA10 | `src/lib/github/*` tem `import "server-only"` (menos `types.ts`), e nenhum componente do navegador importa o cliente. | automática — unitário de import + `make lint` |
| CA11 | Variáveis no `.env.example`, `compose.yaml`, `deploy/prod/compose.yaml`, `deploy/prod/.env.example`, sem valor real; passo do token no runbook 2.4. | manual — leitura do diff no PR |
| CA12 | `make lint` e `make test` verdes. | automática |

## Fora de escopo
- Route handler, fonte do runtime, cache e lista de repositórios nas Configurações (#85).
- Painel e qualquer interface (#86).
- REST por repositório, Search API, webhooks, GitHub App, OAuth do usuário, cache no servidor.
- Qualquer escrita no GitHub (comentar, mudar label, aprovar, mergear).
- Projetos (GitHub Projects), Discussions, notificações e sessões locais de agentes.

## Desenho técnico
**Arquivos e módulos:**
- **Criar `src/lib/github/config.ts`:** `readGitHubConfig(env)`, como o do kairo.
- **Criar `src/lib/github/errors.ts`:** `GitHubError` com código, `status` e `retryAfterSeconds`.
- **Criar `src/lib/github/client.ts`:** `createGitHubClient({ apiUrl, token, fetch?, timeoutMs? })` com `query<T>(text, variables, { signal })`, que monta a chamada, traduz status e cabeçalhos de limite e devolve `{ data, errors }`.
- **Criar `src/lib/github/attention-query.ts`:** monta o texto GraphQL com os aliases e as variáveis (`since` de 7 dias), e valida a resposta por repositório.
- **Criar `src/lib/attention/classify.ts`:** `classifyAttention(raw, now)` pura, com a tabela acima e a detecção de convenção.
- **Criar `src/lib/attention/snapshot.ts`:** `getAttentionSnapshot(repos, { signal, now? })`, que junta config, cliente, consulta e classificação.
- **Criar `src/lib/attention/types.ts`:** os tipos do retrato, sem `server-only`.
- **Testes ao lado:** `*.test.ts` de cada módulo, com respostas GraphQL de exemplo em `src/lib/github/__fixtures__/`.
- **Alterar:** `.env.example`, `compose.yaml`, `deploy/prod/compose.yaml`, `deploy/prod/.env.example`, `docs/runbook.md` (2.4 e inventário 3.1).

**Dados:** nenhum dado novo no banco.

**Interfaces:** nenhuma rota nova. Interface interna: `getAttentionSnapshot(repos: string[]): Promise<AttentionSnapshot>`.

**Decisões:**
- **GraphQL numa consulta só:** 10 repositórios cabem numa chamada de custo baixo (o `rateLimit.cost` vem na resposta e entra no retrato), contra 3 a 4 chamadas REST por repositório mais uma por PR para os checks. Alternativa descartada: REST com `/issues` e `/check-runs` por PR (até 40+ chamadas por retrato).
- **Token *fine-grained* no ambiente (ADR 0006):** só leitura e só nos repositórios escolhidos. Alternativas descartadas: token clássico (não tem escopo só de leitura para repositórios privados) e GitHub App (instalação e chave privada para um usuário único).
- **Convenção pela presença de duas labels da Fábrica:** é o sinal mais barato que não depende de arquivo no repositório e não confunde um repositório comum que por acaso tenha uma label `agente`. Os nomes vêm do `AGENTS.md` da Fábrica (template) e conferem com as labels reais deste repositório; aprovar esta spec é a confirmação pedida pelo PRD ("não presume labels sem confirmação").
- **Classificação no servidor:** o navegador recebe o retrato pronto, e a #86 só desenha; os testes da regra ficam puros e rápidos.

**Fontes da documentação:** ADR 0004, 0006 e 0007; `src/lib/kairo/` (padrão do cliente); `AGENTS.md` (labels da Fábrica); documentação oficial da API GraphQL do GitHub (limites, `statusCheckRollup`, `rateLimit`) e das permissões de token *fine-grained*, a conferir na implementação.

**ADR:** nenhum (segue os ADR 0006 e 0007).

## Testes
- Unitários de `config`, `client`, `attention-query`, `classify` e `snapshot`, com `fetch` injetado e relógio fixo (CA1–CA10).
- `make lint` e `make test` (CA12).
- Sem e2e nesta issue: o fake do GitHub nasce na #85, junto da rota.

## Passos de produção
1. Criar o token *fine-grained* só de leitura nos repositórios que serão monitorados e guardá-lo no cofre.
2. Pôr `GITHUB_READ_TOKEN` no `.env` de produção (`chmod 600`) no próximo deploy. Sem a #85 e a #86 o valor ainda não é usado.

## Riscos e dúvidas
- **Permissões do token *fine-grained* para checks:** o `statusCheckRollup` pode exigir mais que "Commit statuses: read". A implementação confere na documentação oficial; se faltar acesso, o rollup vem nulo e o item simplesmente não cai em `ci_failed` (degrada sem quebrar).
- **Repositórios de organizações:** algumas exigem aprovação do token *fine-grained* pelo dono da organização; o repositório aparece como `forbidden` até isso acontecer.
- **Limite de 50 issues e 30 PRs abertos por repositório:** repositórios maiores têm o resto cortado; o retrato marca o repositório com `truncated` para o painel avisar.
- **Labels da Fábrica mudarem de nome:** a tabela vive num lugar só (`classify.ts`) e quebra testes se mudar.

## Histórico
- 2026-12-10: criação.
- 2026-12-10: mudança (alterar) na implementação — PR aberto com `CHANGES_REQUESTED` passa a contar como `in_progress` (sem isso ficava fora do retrato); `AttentionRepo` ganha `truncated`, que a SPEC-86 usa. CAs: nenhum incluído ou removido; alterado CA6 (caso novo na tabela).
