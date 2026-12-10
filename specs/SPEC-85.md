# SPEC-85: Repositórios monitorados nas Configurações e fonte da Central de Atenção no runtime, com cache, limite do GitHub e dados desatualizados

**Issue:** #85 · **PRD:** F14, F11, F12 (item 26 do fatiamento, M8) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-12-10

## Contexto
A #84 (SPEC-84) entrega `getAttentionSnapshot(repos)`, que lê até 10 repositórios do GitHub e devolve um retrato classificado. Falta de onde vem a lista, como o navegador chega ao retrato e com que frequência. O PRD deixou para esta spec o conjunto inicial de repositórios e a frequência de atualização, e manda tratar limite do GitHub, indisponibilidade e dados desatualizados pela F11 (runtime do ADR 0004, com estados e cache de leitura).

A lista de repositórios é preferência do usuário (F12): fica em `user_preferences`, como o local do clima, e se edita em `/settings`. O token continua só no ambiente (ADR 0006); a lista não é segredo.

**Depende da #84 mergeada.** A spec pode ser aprovada antes; a implementação começa depois do merge da #84.

## Objetivo
O Fernando escolhe nas Configurações quais repositórios a Central de Atenção acompanha, e o navegador recebe o retrato por `GET /api/attention`, buscado a cada 2 minutos só com o painel visível, com cache de leitura, estados da F11 e respeito ao limite do GitHub.

## Comportamento esperado
1. **Preferência `attentionRepos`:** lista de 0 a 10 repositórios `dono/nome` (letras, números, `-`, `_` e `.`, como o GitHub aceita), sem repetidos (comparação sem diferenciar maiúsculas), guardada em coluna `jsonb` nova de `user_preferences` (migração aditiva `0009`). Valor ausente ou inválido no banco vira lista vazia ao ler, sem quebrar as outras preferências. **Sem conjunto inicial fixo no código:** começa vazia e o Fernando preenche.
2. **Configurações:** um `fieldset` "Central de Atenção" em `/settings`, depois de "Produtividade", com um `textarea` "Repositórios (um por linha, dono/nome)" e o texto de ajuda "Até 10. O token de leitura fica no servidor." Ao salvar: linhas vazias e espaços nas pontas são ignorados; `https://github.com/dono/nome` colado vira `dono/nome`; linha inválida, repetida ou acima de 10 recusa o envio com a mensagem de erro do formulário (como os outros campos), com o `aria-describedby` do texto de ajuda no campo, sem perder o que foi digitado e sem mexer nas outras preferências. No Cabine v2, com as classes de `src/lib/cabine-v2/classes.ts`.
3. **Rota `GET /api/attention` (ADR 0006/0007):** `requireSession()`; lê `attentionRepos`; lista vazia responde `200` com retrato vazio e `repos: []` (o painel mostra "Escolha os repositórios", sem chamar o GitHub); senão chama `getAttentionSnapshot` com o `request.signal` e responde `200` com o retrato. Falhas pela tabela do ADR 0007:

   | `GitHubError` | Status | `error` |
   |---|---|---|
   | sem sessão | 401 | `unauthorized` |
   | `unauthorized` | 403 | `github_unauthorized` |
   | `not_configured` | 503 | `github_not_configured` |
   | `rate_limited` | 429 | `github_rate_limited` (com `Retry-After`) |
   | `unavailable` | 502 | `github_unavailable` |
   | `invalid_response` | 502 | `github_invalid_response` |
   | `invalid_request` ou erro do skopia | 500 | `internal` |

   Sempre `Cache-Control: no-store`, sem o token e sem texto do GitHub.
4. **Espera do limite guardada no servidor:** depois de um `rate_limited`, a rota guarda em memória (por processo) o instante liberado (`retryAfterSeconds`, ou o `resetAt` do retrato) e, até lá, responde `429` sem chamar o GitHub, como o Spotify faz com o 429 (SPEC-39). Também quando o `rateLimit.remaining` do último retrato cair abaixo de 100, a rota passa a responder do último retrato guardado em memória até o `resetAt`, marcado com `throttled: true`, em vez de gastar o resto do limite.
5. **Fonte `attentionSource` (ADR 0004):** `defineSource` com política nova `attention: policy(2 * MINUTE, 10 * MINUTE)` em `refresh-policies.ts`, `cache: true`, e chave derivada da lista ordenada de repositórios (lista nova nunca mostra o cache da anterior, como o clima na SPEC-24). Busca só com o painel visível e a aba visível, e pausa no modo noturno, como as demais. A função de busca lê o `error` das respostas (`fetchAttention`, como `fetchWeather`): `401`/`403` viram `UnauthorizedError` com origem `session`/`integration` (ADR 0007), o resto vira erro com código.
6. **Estados que a #86 vai mostrar**, todos vindos do runtime: carregando, atualizado (com a hora), desatualizado (cache com mais de 10 min), erro (com o código), sem autorização (sessão ou token), limite (`github_rate_limited`, com a hora em que volta), pausado.
7. **Fake do GitHub para o e2e:** `e2e/fake-github.ts`, um servidor local que responde ao `POST /graphql` com retratos montados por teste (repositório Fábrica, nativo, `NOT_FOUND`, CI falhando, limite), ligado pelo `GITHUB_API_URL` no `playwright.config.ts`, como os fakes do kairo, Open-Meteo e Spotify.

## Telas
Só o campo novo em `/settings`. Estados: vazio, preenchido, erro de validação (linha inválida, repetida, mais de 10). Viewports: as quatro do gate (paisagem 667×375, retrato 375×667, tablet e desktop), nas três identidades, sem colisão com os campos vizinhos.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Migração `0009` só adiciona `attention_repos jsonb` (nula) em `user_preferences`; versão anterior do app segue funcionando com o banco migrado. | automática — `*.db.test.ts` + leitura do SQL |
| CA2 | Leitura: valor ausente, não-lista, item inválido ou mais de 10 viram lista vazia, sem afetar tema, painéis e as outras preferências. | automática — unitário de `parse.ts` |
| CA3 | Salvar: linhas vazias e espaços ignorados, URL do GitHub vira `dono/nome`, repetido sem diferenciar maiúsculas recusado, 11 linhas recusadas, inválido recusado com mensagem no campo e o texto preservado. | automática — unitário de `parsePreferencesForm` e da action |
| CA4 | Salvar a lista não muda nenhuma outra preferência nem o cookie `skopia-identity`. | automática — `store.db.test.ts` |
| CA5 | `GET /api/attention` sem sessão → 401 `unauthorized`; lista vazia → 200 com `repos: []` sem chamar o GitHub; cada linha da tabela de falhas → status e `error` certos; sempre `no-store`. | automática — `route.test.ts` |
| CA6 | Depois de um 429 com `retryAfterSeconds: 60`, a próxima chamada antes de 60 s responde 429 sem chamar `getAttentionSnapshot`; depois de 60 s chama de novo. | automática — `route.test.ts` com relógio fixo |
| CA7 | Com `remaining < 100` no último retrato, a rota devolve o retrato guardado com `throttled: true` até o `resetAt`. | automática — `route.test.ts` |
| CA8 | `attentionSource` usa 2 min / 10 min, `cache: true` e chave que muda quando a lista muda; mesma lista em outra ordem dá a mesma chave. | automática — unitário de `source.ts` |
| CA9 | `fetchAttention` traduz 401 em `UnauthorizedError` origem `session`, 403 `github_unauthorized` em origem `integration`, e os demais em erro com o código. | automática — unitário |
| CA10 | e2e: salvar dois repositórios em `/settings`, recarregar e ver a lista preservada; `GET /api/attention` com o fake devolve itens dos dois. | automática — `e2e/attention-settings.spec.ts` |
| CA11 | O `fieldset` novo sem colisão nas 4 viewports × 3 identidades e nos estados de erro. | manual — capturas `e2e/telas` anexadas no PR |
| CA12 | `make lint`, `make test` e `make e2e` verdes. | automática |

## Fora de escopo
- O painel e a ordem dele no carrossel (#86).
- Escolher repositórios por lista vinda da API (autocomplete), organizações inteiras ou curingas.
- Filtrar por autor, label ou categoria nas Configurações.
- Cache no banco, webhooks, notificações push e qualquer escrita no GitHub.
- Mais de 10 repositórios.

## Desenho técnico
**Arquivos e módulos:**
- **Alterar `src/db/schema.ts`** e **gerar `drizzle/0009_*.sql`** (`make db-generate`): coluna `attentionRepos: jsonb("attention_repos")`.
- **Criar `src/lib/preferences/attention-repos.ts`:** normalização (URL → `dono/nome`), validação e mensagens; testes ao lado.
- **Alterar `src/lib/preferences/parse.ts`, `store.ts`, `current.ts`:** ler e gravar `attentionRepos`.
- **Alterar `src/app/settings/settings-form.tsx` e `actions.ts`:** o `fieldset` e o envio.
- **Criar `src/app/api/attention/route.ts`:** a rota, com a espera do limite e o último retrato em memória num módulo `src/lib/attention/throttle.ts` (puro, relógio injetável).
- **Criar `src/lib/attention/fetch-attention.ts` e `source.ts`;** **alterar `src/lib/runtime/refresh-policies.ts`** (`attention`).
- **Criar `e2e/fake-github.ts`, `e2e/github.ts` (helpers) e `e2e/attention-settings.spec.ts`;** **alterar `playwright.config.ts`** (`GITHUB_API_URL`, `GITHUB_READ_TOKEN` de teste) e `e2e/telas/configuracoes.spec.ts` (estados do campo).

**Dados:** `user_preferences.attention_repos` (`jsonb`, `string[]`, até 10).

**Interfaces:** `GET /api/attention` → `200 AttentionSnapshot & { throttled?: boolean }` ou erro do ADR 0007.

**Decisões:**
- **Lista nas Configurações (banco), não no ambiente:** trocar de repositório não pede deploy nem reinício, e a F12 já é o lugar das preferências. O token, que é segredo, fica no ambiente. Alternativa descartada: `GITHUB_REPOS` no `.env`.
- **`textarea` um por linha:** simples, acessível, sem chamada extra ao GitHub para montar uma lista. Alternativa descartada: busca com autocomplete (gasta limite e cria estado de carregamento nas Configurações).
- **2 min / 10 min:** a atenção humana não muda a cada segundo; 30 retratos por hora com o painel aberto ficam muito abaixo do limite do GraphQL (5 000 pontos/h), e o "desatualizado" em 10 min avisa se o GitHub sumir. Alternativas descartadas: 1 min (gasta sem ganho de relance) e 5 min (um CI vermelho demora a aparecer).
- **Guardas de limite no servidor:** o runtime repetiria no intervalo; guardar a espera e o último retrato no processo evita gastar o resto do limite do token, que é compartilhado com outros usos do mesmo token.

**Fontes da documentação:** ADR 0004, 0005, 0006 e 0007; SPEC-24 (chave do clima), SPEC-39 (429 guardado no servidor); `src/app/api/weather/route.ts`; SPEC-84.

**ADR:** nenhum.

## Testes
- Unitários de preferência, action, rota, `throttle`, `fetch-attention` e `source` (CA2–CA9).
- `*.db.test.ts` da coluna nova (CA1, CA4).
- e2e com o fake do GitHub (CA10) e capturas das telas (CA11).
- `make lint`, `make test`, `make e2e` (CA12).

## Passos de produção
1. Deploy com a migração `0009` (aditiva) pelo runbook 2.2, com `GITHUB_READ_TOKEN` no `.env` (se ainda não estiver, da #84).
2. Em `/settings`, preencher os repositórios e salvar.

## Riscos e dúvidas
- **Memória por processo:** a espera do limite e o último retrato somem num reinício; no pior caso, uma chamada a mais ao GitHub. Aceitável para um processo e um usuário.
- **Token sem acesso a um repositório da lista:** o repositório aparece como `forbidden` no retrato (SPEC-84) e o painel avisa; as Configurações não validam o acesso na hora de salvar (evita chamada ao GitHub no salvar).
- **Conjunto inicial:** fica a cargo do Fernando em `/settings`; se preferir um conjunto já preenchido para o primeiro uso, diga na aprovação e ele entra como valor padrão.

## Histórico
- 2026-12-10: criação.
- 2026-12-10: mudança (alterar) na implementação — a recusa do campo aparece na mensagem de erro do formulário (`role="alert"`, "Não foi possível salvar: …"), como todos os outros campos de `/settings`, em vez de `aria-invalid` no próprio campo, que o formulário não usa; o `textarea` controlado preserva o texto. As capturas seguem o gate atual de `e2e/telas` (celular e computador, estados padrão, identidades, tema claro e erro do campo). CAs: alterados CA3 e CA11.
