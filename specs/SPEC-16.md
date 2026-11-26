# SPEC-16: Tarefas: concluir pela API; criar tarefa abre o kairo

**Issue:** #16 · **PRD:** F4 (item 12 do fatiamento); usa os estados de F11 · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-26

## Contexto
A F4 do PRD pede, no painel Tarefas, "Concluir pela API. Criar tarefa abre o kairo", e o "Fora de escopo" limita a escrita pela API a concluir tarefa. O kairo já tem a rota `POST /api/v1/tarefas/{id}/concluir` (ADR 0020 do kairo), que exige um token de escopo "leitura e conclusão" e não reabre tarefa. Esta issue acrescenta a conclusão ao cliente do kairo da #11 (SPEC-11, PR #28) e a ação na lista do painel Tarefas da #15, e responde à pergunta em aberto do PRD sobre o link para criar tarefa.

O contrato da conclusão, conferido no código da `main` do kairo (`src/app/api/v1/tarefas/[id]/concluir/route.ts`, `src/lib/api/params.ts`) em 2026-11-25:
- `POST /api/v1/tarefas/{id}/concluir`, sem corpo, com `Authorization: Bearer <token>`. Parâmetro opcional `vencimento=AAAA-MM-DD` na query: com ele, a tarefa só é concluída se o `dueDate` dela for essa data.
- Ordem das checagens no kairo: token e limite (`401`, `429`), escopo (`403 forbidden` para token sem "leitura e conclusão"), `vencimento` (`400 invalid_request` se vazio ou data inexistente), tarefa (`404 not_found` para inexistente, de outro usuário, excluída ou com outro vencimento).
- Sucesso: `200` com `{ "data": <tarefa>, "next": <tarefa ou null>, "syncedAt": "<ISO UTC>" }`. Concluir uma tarefa já concluída responde `200` com `next: null`, sem criar outra ocorrência (idempotente).

## Objetivo
No painel Tarefas, o usuário conclui uma tarefa aberta com dois toques pela API do kairo, vê o resultado ou a falha na própria tarefa, e tem um link que abre a página de tarefas do kairo para criar uma tarefa.

## Comportamento esperado
**Concluir** (só no painel Tarefas):

| Situação | Acontece |
|---|---|
| Tarefa aberta e real (`completedAt` nulo e sem `virtual: true`) | A tarefa mostra o botão "Concluir" |
| Tarefa já concluída (filtro "concluídas" da #15) ou ocorrência futura com `virtual: true` | Sem botão "Concluir" |
| Usuário toca em "Concluir" | O botão vira "Confirmar" na própria tarefa (marca a intenção); nada é enviado ao kairo |
| Usuário não toca de novo em até 4 s | O botão volta a "Concluir", sem enviar nada. O prazo conta do primeiro toque: em 3 999 ms ainda está "Confirmar", em 4 000 ms volta |
| Usuário toca em "Confirmar" antes dos 4 s | O botão vira "Concluindo…", fica desabilitado e o skopia chama a conclusão no kairo, com `vencimento` igual ao `dueDate` da tarefa quando ele não é nulo, e sem `vencimento` quando é nulo |
| Toques repetidos durante "Concluindo…" | Ignorados: uma única chamada ao kairo por confirmação |
| Kairo responde `200` | O skopia atualiza a fonte da lista (`refresh` do `useSource` da #15); a tarefa sai das abertas quando a lista nova chega. Uma recorrente reaparece com a próxima ocorrência se o kairo a criou |
| Kairo responde `404` | Mensagem "Esta tarefa mudou no kairo. A lista foi atualizada." e a fonte da lista é atualizada |
| Kairo responde `403` | Mensagem "O token do kairo não tem a permissão “leitura e conclusão”." A lista e a leitura seguem funcionando |
| Kairo responde `401` | Mensagem "O kairo recusou o token." |
| Kairo responde `429` | Mensagem "Limite de chamadas do kairo. Tente de novo em N s." com N do `Retry-After`; sem `Retry-After` válido, "Limite de chamadas do kairo. Tente de novo em instantes." |
| Kairo indisponível (rede, tempo limite de 10 s, `5xx`) | Mensagem "O kairo não respondeu. Tente de novo." |
| Kairo não configurado no servidor | Mensagem "O kairo não está configurado no servidor." |
| Resposta fora do contrato, `400` ou sessão do skopia ausente | Mensagem "Não foi possível concluir a tarefa." |

Em toda falha a tarefa continua na lista, o botão volta a "Concluir" e a mensagem aparece abaixo da tarefa, no formato de "Mensagem de erro de formulário" do `docs/design.md` (14 px, `--destructive`, `role="alert"`). A mensagem some no próximo toque em "Concluir" dessa tarefa. Não há fila nem nova tentativa automática.

**Criar tarefa:**

| Situação | Acontece |
|---|---|
| `KAIRO_API_URL` válida no servidor | O painel Tarefas mostra o link fantasma "Nova tarefa no kairo", que abre `<KAIRO_API_URL>/tarefas` numa aba nova (`target="_blank"`, `rel="noopener noreferrer"`) |
| `KAIRO_API_URL` ausente ou inválida | O link não aparece; o resto do painel funciona |
| Sem sessão no kairo | O próprio kairo leva ao login dele (fora do controle do skopia) |

O token nunca vai para o navegador: o link usa só o endereço base, e a conclusão roda numa Server Action.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `completeTask("t1", { dueDate: "2026-11-25" })` faz um `POST` em `<base>/api/v1/tarefas/t1/concluir?vencimento=2026-11-25`, sem corpo, com `Authorization: Bearer <token>`, `Accept: application/json`, `cache: "no-store"` e `redirect: "manual"`; com `dueDate: null`, a URL não tem `vencimento`; um `id` com `/` ou espaço vai codificado (`encodeURIComponent`) | unitário: `src/lib/kairo/client.test.ts` com `fetch` falso |
| CA2 | `200` com `{ data, next, syncedAt }` válido devolve os três campos; `next: null` é aceito; `200` sem `data` objeto com `id` em texto, com `next` que não é objeto nem `null`, ou sem `syncedAt` em texto dá `KairoError` `invalid_response` | unitário: `client.test.ts` |
| CA3 | Na conclusão, `403` dá `KairoError` com `code: "forbidden"` e `404` dá `code: "not_found"`; `401` continua `unauthorized`, `429` `rate_limited` (com `retryAfterSeconds`), `400` `invalid_request`, `5xx`, rede e tempo limite `unavailable`, como na SPEC-11; as leituras da SPEC-11 não mudam (`403` nelas segue `unauthorized`); o `fetch` é chamado uma vez só em toda falha | unitário: `client.test.ts` |
| CA4 | Validação local antes do `POST`: `id` vazio ou com mais de 128 caracteres e `dueDate` fora de `AAAA-MM-DD` ou inexistente (`2026-02-30`) dão `KairoError` `invalid_request` com `status: null`, sem chamar o `fetch` | unitário: `client.test.ts` |
| CA5 | A mensagem de todo `KairoError` da conclusão (inclusive `forbidden` e `not_found`) não contém o token, em `message`, `String(error)` e `JSON.stringify(error)` | unitário: `client.test.ts` |
| CA6 | A Server Action `completeTaskAction({ id, dueDate })` chama `requireSession()` antes de tudo e, sem sessão, rejeita sem chamar o kairo; com sessão, chama `completeTask` e devolve `{ status: "completed" }` ou `{ status: "error", code, retryAfterSeconds }`, com `code` igual ao do `KairoError`; nunca devolve a tarefa do kairo nem o token; um argumento que não é objeto, `id` que não é texto ou `dueDate` que não é texto nem `null` dá `{ status: "error", code: "invalid_request" }` sem chamar o kairo; um erro que não é `KairoError` dá `code: "unknown"` | unitário: `src/app/tasks/actions.test.ts` com `requireSession` e cliente falsos |
| CA7 | Botão em dois toques: o primeiro toque em "Concluir" mostra "Confirmar" e não chama a ação; o segundo chama a ação uma vez com `{ id, dueDate }` da tarefa (`dueDate: null` numa tarefa sem data) | unitário (RTL): `src/components/tasks/complete-task-button.test.tsx` |
| CA8 | Prazo da confirmação, com relógio falso: 3 999 ms depois do primeiro toque o botão ainda é "Confirmar"; em 4 000 ms volta a "Concluir", e um toque depois disso volta a "Confirmar" sem chamar a ação | unitário (RTL): `complete-task-button.test.tsx` |
| CA9 | Durante a chamada o botão mostra "Concluindo…", está desabilitado, e novos cliques não chamam a ação de novo; com `{ status: "completed" }`, `onCompleted` é chamado uma vez | unitário (RTL): `complete-task-button.test.tsx` |
| CA10 | Para cada `code` da tabela de "Comportamento esperado" (`not_found`, `forbidden`, `unauthorized`, `rate_limited` com `retryAfterSeconds: 30` e com `null`, `unavailable`, `not_configured`, `invalid_request`, `invalid_response`, `unknown`) e para a ação rejeitada, o texto exato aparece com `role="alert"` e o botão volta a "Concluir"; só `not_found` chama `onCompleted` (que atualiza a lista); o alerta some no próximo toque em "Concluir" | unitário (RTL): `complete-task-button.test.tsx` |
| CA11 | Na lista do painel Tarefas, só as tarefas com `completedAt` nulo e sem `virtual: true` mostram o botão; uma ocorrência `virtual: true` e uma tarefa concluída não mostram; o `onCompleted` de cada botão chama o `refresh` da fonte da lista | unitário (RTL): teste do componente da lista da #15 |
| CA12 | `getKairoWebUrl()` devolve `KAIRO_API_URL` sem a `/` final quando é URL `http:` ou `https:` válida e `null` quando está ausente, vazia ou inválida, sem exigir `KAIRO_API_TOKEN`; o painel mostra "Nova tarefa no kairo" com `href` `http://kairo.test/tarefas`, `target="_blank"` e `rel="noopener noreferrer"` para `KAIRO_API_URL=http://kairo.test/`, e não mostra o link com `null` | unitário: `src/lib/kairo/config.test.ts` e RTL de `src/components/tasks/create-task-link.test.tsx` |
| CA13 | Ponta a ponta, caminho feliz: com o kairo falso devolvendo uma tarefa aberta com data, tocar em "Concluir" e em "Confirmar" faz o kairo falso receber um único `POST /api/v1/tarefas/<id>/concluir?vencimento=<data>` com o token de teste, e a tarefa some das abertas sem recarregar a página | e2e: `e2e/tasks-complete.spec.ts` |
| CA14 | Ponta a ponta, link: o painel Tarefas mostra "Nova tarefa no kairo" com `href` `<URL do kairo falso>/tarefas` e `target="_blank"` | e2e: `tasks-complete.spec.ts` |
| CA15 | Adversarial, duplo envio: um duplo clique rápido em "Confirmar" (e um clique a mais durante "Concluindo…") gera um único `POST` no kairo falso | e2e: `tasks-complete.spec.ts` |
| CA16 | Adversarial, sessão ausente: com a tarefa já em "Confirmar", os cookies do navegador são apagados e o usuário toca em "Confirmar"; aparece "Não foi possível concluir a tarefa." (ou a página vai para `/login`) e o kairo falso recebe zero `POST` | e2e: `tasks-complete.spec.ts` |
| CA17 | Adversarial, limite: com o kairo falso respondendo `429` e `Retry-After: 30`, a confirmação mostra "Limite de chamadas do kairo. Tente de novo em 30 s." e a tarefa continua na lista; com `403`, mostra a mensagem de permissão e a lista continua visível | e2e: `tasks-complete.spec.ts` |
| CA18 | Adversarial, registro de outro dono ou que mudou: com o kairo falso respondendo `404` (tarefa de outro usuário, excluída ou com outro vencimento), aparece "Esta tarefa mudou no kairo. A lista foi atualizada." e o kairo falso recebe um novo `GET /api/v1/tarefas` | e2e: `tasks-complete.spec.ts` |
| CA19 | `.env.example` e README dizem que o token do kairo precisa do escopo "leitura e conclusão" para concluir (com "leitura" só a lista funciona e a conclusão mostra o erro de permissão); nenhum arquivo tem host nem token reais; `config.ts`, `client.ts` e `errors.ts` seguem com `import "server-only"` e o `actions.ts` com `"use server"` | manual: leitura do diff |
| CA20 | `make test`, `make lint`, `make build` e `make e2e` verdes | manual: saída registrada no PR |

**Casos adversariais não aplicáveis:** entrada vazia ou inválida — o fluxo não recebe texto digitado; o `id` e o `dueDate` forjados numa chamada direta à Server Action são cobertos no unitário (CA4, CA6), já que o Playwright não monta uma chamada de Server Action fora da tela.

## Fora de escopo
- Concluir no painel Hoje: as tarefas dele são da #13 (recomendação da triagem).
- Reabrir tarefa ("voltar para pendente"): o kairo não reabre (ADR 0020 do kairo).
- Desfazer a conclusão, fila offline ou repetir a chamada sozinho.
- Criar, editar ou remover tarefa pelo skopia; o link só abre o kairo.
- A lista, os filtros e a fonte de tarefas: são da #15; esta issue só acrescenta o botão a cada tarefa e o link ao painel.

## Desenho técnico
**Pré-requisitos:** a #11 (PR #28) e a #15 na `main`. A implementação começa rebaseando esta branch sobre a `main` com as duas.

**Arquivos e módulos:**
- `src/lib/kairo/types.ts`: `KairoCompletion = { data: KairoTask; next: KairoTask | null; syncedAt: string }`; `KairoErrorCode` ganha `"forbidden"` e `"not_found"`.
- `src/lib/kairo/errors.ts`: mensagens fixas para `forbidden` e `not_found`.
- `src/lib/kairo/client.ts`: método `completeTask`, com a validação do CA4, o `POST`, a mesma rotina de tempo limite, abort e erros da SPEC-11, e o mapeamento próprio de `403` → `forbidden` e `404` → `not_found` só nesse método.
- `src/lib/kairo/config.ts`: `getKairoWebUrl(env = process.env): string | null`, que reaproveita a validação de URL de `readKairoConfig` sem exigir o token.
- `src/app/tasks/actions.ts` (`"use server"`): `completeTaskAction`.
- `src/components/tasks/complete-task-button.tsx` (`"use client"`): botão em dois toques, estados e mensagens.
- `src/components/tasks/create-task-link.tsx`: link fantasma; recebe `href: string | null` de um componente de servidor.
- O componente da lista do painel Tarefas e o registro em `src/app/panels.tsx`, criados pela #15: passam a renderizar o botão nas tarefas elegíveis e o link (o `href` vem de `getKairoWebUrl()` lido no servidor, em `src/app/page.tsx` ou no componente de servidor do painel).
- Testes: `client.test.ts` e `config.test.ts` (estendidos), `src/app/tasks/actions.test.ts` (`// @vitest-environment node`), `complete-task-button.test.tsx`, `create-task-link.test.tsx` e o teste da lista da #15.
- Ponta a ponta: `e2e/fake-kairo.ts`, um servidor HTTP de Node (sem dependência nova) que responde `GET /api/v1/tarefas`, `GET /api/v1/listas` e `POST /api/v1/tarefas/:id/concluir`, registra as chamadas e aceita, por uma rota de controle só dele (`/__control`), a próxima resposta da conclusão e a leitura do registro. Se a #15 já tiver criado um kairo falso, ele é estendido em vez de duplicado. `playwright.config.ts`: o `webServer` vira uma lista com o kairo falso numa porta fixa (3101) e o app recebe `KAIRO_API_URL=http://127.0.0.1:3101` e um `KAIRO_API_TOKEN` de teste. `e2e/tasks-complete.spec.ts` com os CA13 a CA18.
- `.env.example` e `README.md`: o escopo do token (CA19).

**Dados:** nenhuma tabela nem migração.

**Interfaces:**
- `KairoClient.completeTask(id: string, params: { dueDate: string | null }, options?: { signal?: AbortSignal }): Promise<KairoCompletion>`.
- `getKairoWebUrl(env?: KairoEnv): string | null`.
- `completeTaskAction(input: { id: string; dueDate: string | null }): Promise<CompleteTaskResult>`, com `type CompleteTaskResult = { status: "completed" } | { status: "error"; code: KairoErrorCode | "unknown"; retryAfterSeconds: number | null }`.
- `<CompleteTaskButton task={{ id, dueDate }} onCompleted={() => void} action?={completeTaskAction} />` (a `action` injetável serve aos testes).
- `<CreateTaskLink href={string | null} />`.

**Decisões:**
- Dois toques: o primeiro marca a intenção na própria tarefa e o segundo confirma (recomendação da triagem) — o kairo não reabre tarefa e o PRD permite até dois toques por ação. Alternativa descartada: concluir com um toque só.
- A confirmação expira em 4 s — o celular fica deitado na mesa e um toque perdido não deve deixar a tarefa armada indefinidamente; 4 s cabem num segundo toque intencional. Alternativa descartada: ficar armada até tocar fora, que exige tratar toques no painel inteiro.
- A ação só nas tarefas reais e com `vencimento` quando há data (recomendação da triagem) — o ADR 0020 não deixa concluir ocorrência futura e o `vencimento` impede que um dado velho do cache de leitura (ADR 0004) conclua a ocorrência seguinte; o `404` atualiza a lista e avisa. Alternativa descartada: enviar só o `id`.
- Só no painel Tarefas (recomendação da triagem) — o item 12 é da F4 e depende só da #15. Alternativa descartada: concluir também no painel Hoje.
- A tarefa sai da lista só depois da confirmação do kairo, sem fila nem repetição; `403` com mensagem própria de permissão (recomendação da triagem) — a F11 pede estados visíveis e o ADR 0020 responde `403` ao token válido sem permissão. Alternativa descartada: tirar a tarefa na hora e desfazer se falhar.
- `forbidden` e `not_found` como códigos novos só na conclusão — nas leituras da SPEC-11, `403` segue `unauthorized` e não muda o estado das fontes. Alternativa descartada: mudar o mapeamento de `403` para todo o cliente, o que mexeria no estado "sem autorização" das leituras.
- Link para `<KAIRO_API_URL>/tarefas` (recomendação da triagem) — o kairo não tem URL própria de criação, mas essa página mostra a linha de criação no topo (`src/app/(app)/tarefas/task-list.tsx` do kairo); responde à pergunta em aberto do PRD. Alternativas descartadas: a página inicial do kairo, ou pedir ao kairo uma URL que já abra a criação.
- O link abre numa aba nova — o dock continua aberto na aba dele. Alternativa descartada: abrir na mesma aba, que tira o painel da tela.
- Server Action, e não route handler — segue o padrão de `src/app/settings/actions.ts`, com `requireSession()` e argumentos validados no servidor, como manda a doc do Next. Alternativa descartada: `POST /api/tasks/[id]/complete`, que pede um `fetch` e um formato de erro próprios para um único uso.
- A ação devolve só o status e o código — a doc do Next manda limitar o retorno ao que a tela usa; a lista se atualiza pela fonte. Alternativa descartada: devolver a tarefa e o `next` para atualizar a lista localmente.
- Kairo falso em Node no e2e — o Playwright não intercepta o `fetch` do servidor do Next, e o app de produção precisa de um endereço real. Alternativa descartada: um mock dentro do app ativado por variável, que entraria no build de produção.

**Fontes da documentação:**
- next 16.4.6 — Context7 `/vercel/next.js` (guias "server-actions" e "data-security": autenticar e validar os argumentos dentro de cada Server Action e limitar o retorno); versão não confirmada (sem doc local em `node_modules`).
- @playwright/test 1.65.1 — não verificada (`webServer` como lista de servidores).
- API v1 do kairo — ADR 0020 e `src/app/api/v1/tarefas/[id]/concluir/route.ts` e `src/lib/api/params.ts` da `main` do repositório `kairo`, lidos em 2026-11-25.
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** nenhum (o padrão de integração no servidor é o ADR 0006 da #11).

## Testes
- `src/lib/kairo/client.test.ts` (CA1 a CA5): `createKairoClient` com `fetch` falso, `Response` montadas no teste e relógio falso para o tempo limite; token fixo conferido nas mensagens.
- `src/lib/kairo/config.test.ts` (CA12): `getKairoWebUrl` com objetos `env`.
- `src/app/tasks/actions.test.ts` (CA6): `vi.mock` de `@/lib/auth/session` e de `@/lib/kairo/client`.
- `src/components/tasks/complete-task-button.test.tsx` (CA7 a CA10): RTL com `action` falsa e `vi.useFakeTimers` no prazo.
- `src/components/tasks/create-task-link.test.tsx` e o teste da lista da #15 (CA11, CA12).
- `e2e/tasks-complete.spec.ts` (CA13 a CA18), contra o kairo falso, em 667 x 375 px, com a sessão de `e2e/auth.setup.ts`.
- Manual (CA19, CA20). Comandos: `make test`, `make lint`, `make build`, `make e2e`.

## Passos de produção
- Gerar no kairo de produção um token de API com escopo "leitura e conclusão" (o escopo de um token não muda).
- Trocar o `KAIRO_API_TOKEN` nos secrets do deploy do skopia pelo token novo, reiniciar o app e revogar o token antigo, só de leitura, no kairo.

## Riscos e dúvidas
- A implementação espera a #11 (PR #28) e a #15 na `main`; a #15 ainda não tem spec, então o nome do componente da lista e da fonte de tarefas sai da SPEC-15. Se a SPEC-15 mudar o desenho (por exemplo, sem `useSource`), o CA11 segue a fonte que ela definir.
- Concluir não tem volta pelo skopia: um toque errado só se corrige no kairo, que reabre a tarefa (numa recorrente, a próxima ocorrência já terá sido criada).
- O `.fabrica/producao.txt` do skopia ainda não existe. Convém criá-lo com o host de produção do kairo antes de cadastrar o token novo, porque esse token passa a escrever.
- Se a resposta da conclusão se perder, repetir é seguro: o kairo responde `200` com `next: null` e a lista atualizada mostra a próxima ocorrência.
- A Server Action chamada sem sessão passa pelo `src/proxy.ts`, que pode responder com redirecionamento em vez de deixar a ação rejeitar; por isso o CA16 aceita a mensagem genérica ou a ida para `/login`, e o que importa é o kairo não receber chamada.

## Histórico
- 2026-11-25: criação.
- 2026-11-26: aprovada pelo usuário; a #15 (PR #29) já está na `main`, e a branch foi rebaseada sobre ela.
