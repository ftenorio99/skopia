# SPEC-11: Cliente da API v1 do kairo, com token no servidor

**Issue:** #11 · **PRD:** base de F1, F3 e F4 (item 7 do fatiamento); toca o estado "sem autorização" de F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-11-25

## Contexto
O skopia tira agenda e tarefas do kairo (PRD, "Restrições e premissas"), pela API v1 com token de API. Os painéis Hoje (#13), Agenda (#14) e Tarefas (#15) dependem de um cliente no servidor que faça essas leituras sem expor o token no navegador ("Segurança" do PRD). Esta é a primeira integração externa com segredo do skopia, e a spec fixa o padrão das próximas no [ADR 0006](../docs/adr/0006-integracoes-externas-no-servidor.md). Nenhuma rota nem tela entra aqui: o runtime da SPEC-9 deixa as fontes e rotas reais para as issues dos painéis.

O contrato do kairo, conferido no código da `main` dele (ADRs 0015, 0016 e 0020 do kairo):
- `GET /api/v1/eventos?inicio=AAAA-MM-DD&fim=AAAA-MM-DD` (os dois obrigatórios), `GET /api/v1/tarefas` (com `inicio` e `fim` opcionais, que acrescentam as ocorrências futuras com `virtual: true`) e `GET /api/v1/listas`.
- `Authorization: Bearer <token>`. Sucesso: `200` com `{ "data": [...], "syncedAt": "<ISO UTC>" }` (os eventos têm também `changedEventIds`). Erros: `{ "error", "message" }`, com `401 unauthorized`, `403 forbidden`, `400 invalid_request` e `429 rate_limited` (com `Retry-After` em segundos).
- Limite de 60 requisições por minuto por token. Intervalo `inicio`..`fim` inclusivo, com `fim` a partir de `inicio` e no máximo 366 dias depois. Datas e horas locais (`America/Sao_Paulo`) como texto `AAAA-MM-DD` e `HH:MM`; instantes em ISO 8601 UTC; campo sem valor sai `null`.

## Objetivo
O servidor do skopia tem um módulo `src/lib/kairo/` que lê eventos, tarefas e listas do kairo com o token do ambiente, devolve os dados tipados e traduz cada falha num erro com código, sem nunca levar o token ao navegador.

## Comportamento esperado
**Configuração** (lida a cada chamada de `getKairoClient()`, nunca na importação):

| Situação | Resultado |
|---|---|
| `KAIRO_API_URL` e `KAIRO_API_TOKEN` preenchidos, URL absoluta `http:` ou `https:` | cliente criado; uma `/` no fim da URL é removida |
| alguma das duas ausente, vazia ou só com espaços | `KairoError` com `code: "not_configured"` e mensagem que cita o nome da variável que falta |
| `KAIRO_API_URL` que não é URL ou não é `http:`/`https:` | `KairoError` `not_configured`, mensagem citando `KAIRO_API_URL` |

O `next build`, o `make test` e o app sobem sem as variáveis; só a chamada falha.

**Chamada:** cada método faz um `GET` em `<KAIRO_API_URL>/api/v1/<recurso>`, com `Authorization: Bearer <token>`, `Accept: application/json`, `cache: "no-store"` e `redirect: "manual"`. Não envia `desde`. Não repete a chamada sozinho em nenhum caso.

**Validação local do intervalo** (antes de qualquer requisição; uma data inválida não chega ao kairo):
- `start` e `end` no formato `AAAA-MM-DD` e datas que existem (`2026-02-30` é recusada).
- `end` a partir de `start` (a mesma data é aceita) e no máximo 366 dias depois: 366 dias é aceito, 367 é recusado.
- Fora disso: `KairoError` `invalid_request` com `status: null`, sem chamar o `fetch`.

**Resposta e erros**, pela ordem:

| Situação | Resultado |
|---|---|
| o `signal` de quem chamou foi abortado | a promessa rejeita com o motivo do abort (`signal.reason`), sem virar `KairoError` |
| o `fetch` rejeita (rede, DNS, conexão recusada) | `KairoError` `unavailable`, `status: null` |
| passou de `timeoutMs` (padrão 10 000 ms; no próprio limite já aborta) | `KairoError` `unavailable`, `status: null` |
| `401` ou `403` | `KairoError` `unauthorized`, com o `status` |
| `429` | `KairoError` `rate_limited`, com `retryAfterSeconds` igual ao `Retry-After` se ele for um inteiro `>= 0`, senão `null` |
| `400` | `KairoError` `invalid_request`, com `status: 400` e `detail` igual ao `message` do corpo do kairo, se for texto (senão `null`) |
| `500` a `599` | `KairoError` `unavailable`, com o `status` |
| qualquer outro status fora de `200`–`299` (ex.: `301`, `404`, `405`) | `KairoError` `invalid_response`, com o `status` |
| `2xx` com corpo que não é JSON, sem `data` em array, sem `syncedAt` em texto ou com um item de `data` que não é objeto com `id` em texto | `KairoError` `invalid_response`, com o `status` |
| `2xx` com envelope válido | `{ data, syncedAt }`, com os itens na ordem do kairo; campos extras do envelope (como `changedEventIds`) são descartados |

A mensagem (`message`) de todo `KairoError` é um texto fixo em português por código e nunca contém o token nem o cabeçalho `Authorization`.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `getKairoClient()` com `KAIRO_API_URL` e `KAIRO_API_TOKEN` válidos devolve um cliente; com `KAIRO_API_URL=http://kairo.test/` a requisição vai para `http://kairo.test/api/v1/listas` (barra final removida) | unitário: `src/lib/kairo/config.test.ts` |
| CA2 | Sem `KAIRO_API_URL`, sem `KAIRO_API_TOKEN`, com qualquer um vazio ou só com espaços, `getKairoClient()` lança `KairoError` `not_configured` cuja mensagem cita a variável que falta; `KAIRO_API_URL` igual a `kairo.test` (sem esquema) ou `ftp://kairo.test` também dá `not_configured`; importar `@/lib/kairo/client` sem as variáveis não lança | unitário: `config.test.ts` |
| CA3 | `listEvents({ start: "2026-11-01", end: "2026-11-30" })` faz um `GET` em `<base>/api/v1/eventos?inicio=2026-11-01&fim=2026-11-30`, com `Authorization: Bearer <token>`, `Accept: application/json`, `cache: "no-store"` e `redirect: "manual"`, sem o parâmetro `desde`, e devolve `{ data, syncedAt }` com os itens do kairo, sem o `changedEventIds` | unitário: `src/lib/kairo/client.test.ts` com `fetch` falso |
| CA4 | `listTasks()` faz `GET <base>/api/v1/tarefas` sem parâmetros; `listTaskOccurrences({ start, end })` faz `GET <base>/api/v1/tarefas?inicio=…&fim=…` e devolve os itens com `virtual`; `listLists()` faz `GET <base>/api/v1/listas` | unitário: `client.test.ts` |
| CA5 | Borda do intervalo, em `listEvents` e `listTaskOccurrences`: `start` igual a `end` é aceito; `2026-01-01`..`2027-01-02` (366 dias) é aceito; `2026-01-01`..`2027-01-03` (367 dias) e `end` um dia antes de `start` dão `KairoError` `invalid_request` com `status: null`; `2026-02-30`, `2026-1-5` e texto vazio também; em todos os recusados o `fetch` não é chamado | unitário: `client.test.ts` |
| CA6 | Sem autorização: resposta `401` e resposta `403` dão `KairoError` `unauthorized` com o `status` respectivo | unitário: `client.test.ts` |
| CA7 | Limite: `429` com `Retry-After: 42` dá `KairoError` `rate_limited` com `retryAfterSeconds: 42`; com `Retry-After` ausente, `-1` ou `abc`, `retryAfterSeconds: null`; o `fetch` é chamado uma vez só (sem nova tentativa) | unitário: `client.test.ts` |
| CA8 | `400` com corpo `{ "error": "invalid_request", "message": "X" }` dá `KairoError` `invalid_request` com `status: 400` e `detail: "X"`; com corpo que não é JSON, `detail: null` | unitário: `client.test.ts` |
| CA9 | Indisponível: `fetch` que rejeita dá `unavailable` com `status: null`; `500` e `503` dão `unavailable` com o `status`; com `timeoutMs` 10 000 e um `fetch` que nunca responde, em 9 999 ms a promessa ainda está pendente e em 10 000 ms rejeita com `unavailable`, e o `signal` recebido pelo `fetch` fica abortado | unitário: `client.test.ts` com `vi.useFakeTimers` |
| CA10 | Resposta inesperada: `301`, `404` e `405` dão `invalid_response` com o `status`; `200` com corpo `"<html>"`, `{ "data": {} }`, `{ "data": [] }` sem `syncedAt`, ou `{ "data": [{ "title": "a" }], "syncedAt": "…" }` (item sem `id`) dão `invalid_response` com `status: 200` | unitário: `client.test.ts` |
| CA11 | Abort de quem chamou: com um `AbortController` abortado antes ou durante a chamada, a promessa rejeita com o `signal.reason` (e não com `KairoError`), e o `signal` recebido pelo `fetch` fica abortado | unitário: `client.test.ts` |
| CA12 | O token não vaza nas mensagens: para cada código de `KairoError` produzido nos testes acima, `error.message`, `String(error)` e `JSON.stringify(error)` não contêm o token usado no teste | unitário: `client.test.ts` |
| CA13 | Só o servidor importa o cliente: `config.ts`, `client.ts` e `errors.ts` de `src/lib/kairo/` começam com `import "server-only"`, e o `types.ts` não; nenhum arquivo do projeto usa `NEXT_PUBLIC_KAIRO`; o `server-only` está em `dependencies` do `package.json` e o `vitest.config.mts` o troca por um módulo vazio | manual: `head -1 src/lib/kairo/*.ts`, `grep -rn NEXT_PUBLIC_KAIRO .` sem resultado (fora de `node_modules`) e leitura do diff |
| CA14 | `.env.example` tem `KAIRO_API_URL=` e `KAIRO_API_TOKEN=` vazios, com comentário dizendo que o token é gerado no kairo com escopo "leitura" e que o de produção fica só nos secrets do deploy; o serviço `app` do `compose.yaml` recebe `KAIRO_API_URL: ${KAIRO_API_URL:-}` e `KAIRO_API_TOKEN: ${KAIRO_API_TOKEN:-}`; o README tem uma seção sobre a integração com o kairo (variáveis e onde gerar o token); nenhum desses arquivos tem host nem token reais | manual: leitura do diff |
| CA15 | `make test`, `make lint` e `make build` verdes, este último sem `KAIRO_API_URL` nem `KAIRO_API_TOKEN` definidos | manual: saída registrada no PR |

## Fora de escopo
- Concluir tarefa (`POST /api/v1/tarefas/{id}/concluir`) e o token com escopo "leitura e conclusão": entram na #16 (recomendação da triagem).
- Route handlers `/api/...` e as fontes (`defineSource`) que os painéis vão usar: entram nas issues #13, #14 e #15 (recomendação da triagem).
- Tela de configuração do kairo e token guardado no banco (recomendação da triagem).
- Sincronização incremental (`desde`, `deletedAt`, `changedEventIds`) (recomendação da triagem).
- Repetir a chamada depois de falha ou de `429`: quem repete é o runtime do ADR 0004, no intervalo da fonte.
- Atualizar no PRD a frase "a API hoje é só de leitura" e decidir o "voltar para pendente" da F4: ficam para antes da #16 (veja "Riscos e dúvidas").
- Teste de ponta a ponta: sem rota nem tela, o comportamento é conferido com `fetch` falso no Vitest.

## Desenho técnico
**Arquivos e módulos:**
- `src/lib/kairo/types.ts` (sem `server-only`): `KairoDateRange`, `KairoEvent`, `KairoTask`, `KairoTaskOccurrence`, `KairoList`, `KairoPage<T>` e `KairoErrorCode`.
- `src/lib/kairo/errors.ts`: `class KairoError extends Error`, com `code`, `status`, `retryAfterSeconds` e `detail`, e as mensagens fixas por código.
- `src/lib/kairo/config.ts`: `readKairoConfig(env = process.env): { baseUrl: string; token: string }`, com as regras de "Configuração".
- `src/lib/kairo/client.ts`: `createKairoClient(options)` e `getKairoClient()`, com a validação do intervalo, a chamada, o tempo limite e a tradução de erros.
- Testes: `src/lib/kairo/config.test.ts` e `src/lib/kairo/client.test.ts`, os dois com `// @vitest-environment node` na primeira linha (o projeto `unit` usa `jsdom` por padrão).
- `src/test/empty-module.ts` e um alias `"server-only"` para ele em `vitest.config.mts`.
- `package.json` (e o `pnpm-lock.yaml`): `server-only` `0.0.1` em `dependencies`.
- `.env.example`, `compose.yaml` (serviço `app`) e `README.md`, como no CA14.

**Dados:** nenhuma tabela nem migração.

**Interfaces:**
- `type KairoDateRange = { start: string; end: string }` (datas locais `AAAA-MM-DD`, inclusivas).
- `type KairoPage<T> = { data: T[]; syncedAt: string }`.
- `type KairoEvent = { id; title; description: string | null; location: string | null; allDay: boolean; startDate; startTime: string | null; endDate; endTime: string | null; repeat: "daily" | "weekly" | "monthly" | "yearly" | null; repeatUntil: string | null; occurrenceDate; createdAt; updatedAt; deletedAt: string | null }` (os sem tipo são `string`; instantes em ISO UTC).
- `type KairoTask = { id; title; description: string | null; dueDate: string | null; dueTime: string | null; listId: string | null; repeat: … | null; repeatUntil: string | null; completedAt: string | null; createdAt; updatedAt; deletedAt: string | null }` e `type KairoTaskOccurrence = KairoTask & { virtual: boolean }`.
- `type KairoList = { id; name; createdAt; updatedAt; deletedAt: string | null }`.
- `type KairoErrorCode = "not_configured" | "unauthorized" | "rate_limited" | "invalid_request" | "unavailable" | "invalid_response"`.
- `KairoError`: `code: KairoErrorCode`, `status: number | null`, `retryAfterSeconds: number | null`, `detail: string | null`.
- `createKairoClient({ baseUrl: string; token: string; fetch?: typeof fetch; timeoutMs?: number }): KairoClient`, com `timeoutMs` padrão `10_000`.
- `getKairoClient(): KairoClient`: `createKairoClient(readKairoConfig())`, chamado na hora do uso.
- `KairoClient`, todos com `options?: { signal?: AbortSignal }`:
  - `listEvents(range: KairoDateRange, options?): Promise<KairoPage<KairoEvent>>`
  - `listTasks(options?): Promise<KairoPage<KairoTask>>`
  - `listTaskOccurrences(range: KairoDateRange, options?): Promise<KairoPage<KairoTaskOccurrence>>`
  - `listLists(options?): Promise<KairoPage<KairoList>>`

**Decisões:**
- Só leitura (eventos, tarefas e listas), com um token de escopo "leitura" (recomendação da triagem) — o fatiamento do PRD separa a conclusão no item 12, que é a #16. Alternativa descartada: incluir já o método de concluir, que ficaria sem uso até a #16.
- Endereço e token em variáveis de ambiente do servidor, sem tela nem banco (recomendação da triagem) — o levantamento pede segredos de integração no ambiente, o ADR 0002 mantém os segredos só no ambiente e a F12 não lista o kairo; nada é gravado, então a cifra do PRD não se aplica. Registrado no [ADR 0006](../docs/adr/0006-integracoes-externas-no-servidor.md). Alternativa descartada: token nas configurações, cifrado no banco.
- Só a biblioteca de servidor, sem route handler e sem tela (recomendação da triagem) — a SPEC-9 deixa as fontes e rotas reais para as issues dos painéis. Alternativa descartada: criar já as rotas `/api/...`.
- Sem configuração, o app sobe e só a chamada falha com `not_configured` (recomendação da triagem) — o ADR 0002 já faz o mesmo com o banco, para o build e os testes funcionarem sem a variável. Alternativa descartada: impedir o app de subir.
- Erros distintos para token recusado, limite, requisição inválida e indisponível (recomendação da triagem), mais `not_configured` e `invalid_response` — a F11 separa "erro" de "sem autorização", e uma URL errada (`404`) ou uma resposta fora do contrato não é "indisponível". Alternativa descartada: um erro genérico único.
- Intervalo de datas sem o parâmetro `desde` (recomendação da triagem) — o cache de leitura do ADR 0004 guarda a resposta no navegador e nenhuma issue do M2 pede sincronização incremental. Alternativa descartada: implementar `desde`, `deletedAt` e `changedEventIds` agora.
- `import "server-only"` nos módulos com o token, com os tipos num arquivo à parte — o build falha se um componente do navegador importar o cliente, e os painéis ainda podem usar os tipos. Alternativa descartada: só a convenção de não importar, sem barreira no build.
- Validar o intervalo antes de chamar o kairo, com as mesmas regras dele — um erro de programação aparece sem gastar o limite de 60 por minuto. Alternativa descartada: deixar só o kairo validar.
- Validar só o envelope e o `id` de cada item, sem biblioteca de schema — o contrato do kairo é fixo na `v1` e o projeto não tem `zod`; checar o envelope pega URL errada e resposta HTML. Alternativa descartada: adicionar `zod` e validar cada campo.
- Instantes como texto ISO, sem converter para `Date` — os dados seguem em JSON para o navegador pelos route handlers dos painéis. Alternativa descartada: converter para `Date` e serializar de novo.
- Tempo limite de 10 s no servidor — fica abaixo dos 15 s do runtime do navegador (SPEC-9), para o route handler responder com o erro antes de o navegador desistir. Alternativa descartada: sem tempo limite próprio.
- `fetch` e `timeoutMs` injetáveis em `createKairoClient` — os testes rodam sem rede e sem trocar o `fetch` global. Alternativa descartada: `vi.stubGlobal("fetch")` em todos os testes.
- `redirect: "manual"`, com `3xx` como `invalid_response` — evita reenviar o token a outro endereço e mostra a URL errada. Alternativa descartada: seguir redirecionamentos.

**Fontes da documentação:**
- next 16.4.6 — Context7 `/vercel/next.js` (`server-only` e variáveis sem `NEXT_PUBLIC_` fora do bundle do navegador, guias "data-security" e "server-and-client-components"); versão não confirmada (sem `node_modules` com a doc local nesta máquina).
- server-only 0.0.1 — `npm view server-only version` (última versão publicada); comportamento pela doc do Next acima.
- vitest 5.1.1 — não verificada (`resolve.alias`, `// @vitest-environment node`, `vi.useFakeTimers`, já usados na SPEC-9).
- API v1 do kairo — código e ADRs 0015, 0016 e 0020 da `main` do repositório `kairo` (`src/app/api/v1/*/route.ts`, `src/lib/api/*.ts`), lidos em 2026-11-25.
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0006-integracoes-externas-no-servidor.md](../docs/adr/0006-integracoes-externas-no-servidor.md)

## Testes
- `src/lib/kairo/config.test.ts` (CA1, CA2): `readKairoConfig` com objetos `env` montados no teste e `getKairoClient` com `vi.stubEnv`.
- `src/lib/kairo/client.test.ts` (CA3 a CA12): `createKairoClient` com um `fetch` falso que registra a URL e o `init` e devolve `Response` montadas no teste; relógio falso para o tempo limite; um token fixo de teste conferido em todas as mensagens.
- Manual (CA13 a CA15), com a saída registrada no PR. Comandos: `make test`, `make lint`, `make build`.

## Passos de produção
- Gerar no kairo de produção um token de API com escopo "leitura" (a #16 vai pedir outro, "leitura e conclusão").
- Cadastrar `KAIRO_API_URL` (endereço do kairo de produção, sem `/api/v1`) e `KAIRO_API_TOKEN` nos secrets do deploy do skopia e reiniciar o app.

## Riscos e dúvidas
- **Voltar para pendente não existe no kairo:** o PRD do skopia (F4) e a #16 pedem "concluir e voltar para pendente", mas o ADR 0020 do kairo deixa reabrir fora do escopo. Não afeta esta issue; precisa ser decidido antes da #16, mudando o PRD de um dos dois projetos. Na mesma revisão, a frase do PRD do skopia "a API hoje é só de leitura" sai.
- **Host de produção do kairo:** o skopia ainda não tem `.fabrica/producao.txt`. Antes de o token de produção ser cadastrado, convém o usuário criar esse arquivo com o host de produção do kairo, para os hooks barrarem comandos que o citem.
- O limite de 60 por minuto é por token e conta toda chamada; com as políticas `tasks` (1 min) e `agenda` (5 min) da SPEC-9 e um usuário, o uso fica bem abaixo, mas várias abas abertas somam chamadas.
- O contrato do kairo pode ganhar campos (não quebra) ou mudar na `v2` (quebra); o cliente fixa `/api/v1`.
- Com `vi.useFakeTimers`, o tempo limite precisa de um timer controlável: usar `setTimeout` com um `AbortController` próprio, combinado ao `signal` de quem chamou, em vez de `AbortSignal.timeout`, que não segue o relógio falso.

## Histórico
- 2026-11-25: criação.
