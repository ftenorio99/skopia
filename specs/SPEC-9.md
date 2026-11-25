# SPEC-9: Runtime de atualização por fonte, com estados e cache de leitura

**Issue:** #9 · **PRD:** F11 (item 5 do M1) · **Fonte do escopo:** — · **Classe:** implementacao-complexa · **Tamanho:** M
**Status:** aprovada · **Atualizada em:** 2026-11-24

## Contexto
O F11 do PRD pede que cada fonte de dados atualize no seu intervalo, só com o painel visível, mostre os estados carregando, atualizado, desatualizado, erro, pausado e sem autorização, e abra com dado antigo de um cache de leitura; o requisito de desempenho diz que "painel fora da tela não consome requisição". O carrossel (SPEC-7) já expõe o painel atual por `onIndexChange`. Esta issue cria o runtime que os painéis reais (#12 a #16, clima e Spotify) vão usar, seguindo a ideia do runtime do Focus Dock (`docs/levantamento/arquitetura-atual.md`, `reaproveitamento.md`), reescrita com testes. Nenhuma fonte real entra aqui.

## Objetivo
Existe um runtime no navegador em que uma fonte se declara com intervalo, idade de "velho" e uso de cache, e um painel lê o estado dela com um hook e o mostra num indicador, atualizando só com o painel visível e a aba à mostra, com os seis estados do F11 e cache de leitura isolado por usuário.

## Comportamento esperado
**Termos:**
- *Ativa:* a fonte tem ao menos um assinante cujo painel é o atual do carrossel (ou que está fora de qualquer painel), a aba está visível (`document.visibilityState === "visible"`) e a pausa global está desligada. Sem isso, a fonte está *pausada*.
- *Idade do dado:* `agora - fetchedAt`, em ms, com `fetchedAt` o horário do fim da última busca com sucesso (ou o do cache).
- *Última tentativa:* o horário do fim da última busca, com sucesso ou falha.

**Agendamento:**
1. Quando a fonte fica ativa (primeiro assinante, troca de painel, aba volta, pausa global desligada), o runtime busca **na hora** se nunca houve tentativa ou se `agora - última tentativa >= intervalMs` (o limite conta: no próprio intervalo, busca); senão, agenda a busca para quando completar o intervalo.
2. Depois de cada busca, a próxima é agendada para `intervalMs` após o **fim** dela. Nunca há duas buscas da mesma fonte ao mesmo tempo.
3. Ao ficar pausada, a fonte cancela a busca agendada. Uma busca já em andamento termina e o resultado é guardado, mas nada novo é agendado.
4. Quando o último assinante sai, o runtime cancela a agenda e aborta a busca em andamento (`AbortSignal`). O retrato em memória fica para o próximo assinante na mesma página.
5. A busca tem limite de `timeoutMs` (padrão 15 000 ms): ao chegar ao limite (inclusive), é abortada e conta como erro.

**Estados**, em ordem de prioridade (vale o primeiro que se aplicar):

| Estado | Quando | Dado mostrado |
|---|---|---|
| `unauthorized` | a última busca terminou com `UnauthorizedError` (401 ou 403) | o último dado, se houver |
| `paused` | a fonte está pausada | o último dado, se houver |
| `loading` | sem dado e sem falha ainda (inclusive com a primeira busca em andamento) | nenhum |
| `error` | a última busca falhou (rede, status fora de 2xx que não 401/403, tempo esgotado, exceção) | o último dado com sucesso, se houver |
| `stale` | idade do dado `>= staleAfterMs` (o limite já é velho), ou idade negativa (relógio voltou) | o dado |
| `ready` | idade do dado `< staleAfterMs` | o dado |

- `unauthorized` não tenta de novo sozinho: nem no intervalo, nem ao voltar o painel ou a aba. Só o `refresh()` do hook (ou recarregar a página) tenta de novo.
- Depois de `error`, a próxima tentativa segue o intervalo normal (sem backoff); um sucesso volta a `ready`.
- Com a fonte ativa e em `ready`, o runtime passa a `stale` no instante em que a idade chega a `staleAfterMs`, sem precisar de nova busca (caso a busca esteja falhando ou demorando).
- Idade negativa (o `fetchedAt` está no futuro, por relógio alterado) conta como `stale`, e a regra 1 trata a última tentativa no futuro como "intervalo vencido": busca na hora.

**Cache de leitura** (só fontes com `cache: true`):
- Cada busca com sucesso grava em `localStorage["skopia:cache:<userId>:<key>"]` o JSON `{ "v": 1, "fetchedAt": <ms>, "data": <dado> }`.
- No primeiro assinante da fonte na página, o runtime lê o cache antes de buscar: o dado entra no retrato com o `fetchedAt` do cache (estado `ready` ou `stale` pela idade, ou `paused` se o painel não está visível), e o `fetchedAt` do cache conta como última tentativa na regra 1.
- Entrada inválida (JSON quebrado, `v` diferente de 1, `fetchedAt` que não é número finito ou sem `data`) é ignorada e apagada. `localStorage` indisponível ou cheio (exceção ao ler ou gravar) não muda o estado: a fonte segue sem cache.
- Ao montar o provider, o runtime apaga as chaves `skopia:cache:` de qualquer outro `userId`. Ao clicar em "Sair", todas as chaves `skopia:cache:` são apagadas antes de chamar o `signOut`, mesmo que ele falhe depois. Chaves fora do prefixo `skopia:cache:` nunca são tocadas.
- Fontes com `cache: false` não leem nem gravam no `localStorage`.

**Indicador** (`SourceStatus`), texto 12 px, numa linha:

| Estado | Texto | Cor |
|---|---|---|
| `loading` | "Carregando…" | `--muted-foreground` |
| `ready` | "Atualizado agora" se a idade `< 60 s`; "Atualizado há N min" de 60 s até menos de 60 min (N = minutos inteiros, arredondado para baixo); "Atualizado há N h" a partir de 60 min (N = horas inteiras, para baixo) | `--muted-foreground` |
| `stale` | "Desatualizado" | `--muted-foreground` |
| `error` | "Erro ao atualizar" | `--destructive` |
| `paused` | "Pausado" | `--muted-foreground` |
| `unauthorized` | "Sem autorização" | `--muted-foreground` |

O texto relativo é recalculado a cada 30 s e a cada mudança do retrato; nenhuma animação.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `defineSource` aceita `key` de 1 a 64 caracteres em `[a-z0-9-]`, `intervalMs` inteiro `> 0`, `staleAfterMs` inteiro `>= intervalMs` e `timeoutMs` inteiro `> 0` (opcional, padrão 15 000); qualquer outro valor (ex.: `key` vazia, `intervalMs` 0, `staleAfterMs` menor que `intervalMs`) lança `Error` com mensagem que cita o campo; `staleAfterMs` igual a `intervalMs` é aceito | unitário: `define-source.test.ts` |
| CA2 | `refresh-policies.ts` exporta as políticas da tabela do levantamento: `spotifyNowPlaying` 5 s / 30 s; `homeAssistant` e `spotifyDevices` 30 s / 2 min; `tasks` 1 min / 3 min; `agenda`, `finance` e `jellyfin` 5 min / 15 min; `weather` 15 min / 30 min (valores em ms) | unitário: `refresh-policies.test.ts` compara o objeto inteiro |
| CA3 | Com o primeiro assinante ativo e sem cache, o estado é `loading` e a busca é chamada uma vez; com sucesso, vira `ready` com o dado e `fetchedAt`; a busca seguinte acontece exatamente `intervalMs` depois do fim da anterior (não antes: em `intervalMs - 1` ainda não houve) e uma busca lenta nunca se sobrepõe à seguinte | unitário com `vi.useFakeTimers`: `runtime.test.ts` |
| CA4 | Dois assinantes da mesma `key` disparam uma busca por ciclo e recebem o mesmo retrato; a fonte segue ativa enquanto qualquer um deles estiver ativo; quando o último sai, a agenda é cancelada e a busca em andamento recebe `abort` | unitário: `runtime.test.ts` |
| CA5 | Borda do "velho": com `staleAfterMs` 30 000, idade de 29 999 ms é `ready` e de 30 000 ms é `stale`; com a fonte ativa e a busca seguinte pendurada, o estado muda de `ready` para `stale` sozinho ao chegar a 30 000 ms; dado com `fetchedAt` no futuro é `stale` e dispara busca na hora | unitário com `vi.setSystemTime` |
| CA6 | Erro: busca que rejeita, `fetchJson` com status 500 (`HttpError`) ou que passa de `timeoutMs` (abortada no próprio limite) deixa o estado `error`, mantém o último dado e o `fetchedAt` dele, e tenta de novo após `intervalMs`; um sucesso depois volta a `ready`; sem dado anterior, a primeira falha dá `error` com `data` indefinido | unitário |
| CA7 | Sem autorização: `fetchJson` com 401 ou 403 lança `UnauthorizedError` e o estado vira `unauthorized`; depois disso não há busca automática nem após vários intervalos, nem ao trocar de painel e voltar, nem ao ocultar e mostrar a aba; `refresh()` faz uma nova busca, que com sucesso volta a `ready` | unitário |
| CA8 | Painel visível: fonte de um painel que não é o atual fica `paused` e não busca; ao virar o atual, busca na hora se `agora - última tentativa >= intervalMs` (no próprio limite, busca) ou agenda o restante (ex.: tentativa há 2 s com intervalo de 5 s busca em 3 s); uma busca em andamento quando o painel sai da tela termina, guarda o dado e não agenda a próxima | unitário: `runtime.test.ts` e `panel-deck.test.tsx` |
| CA9 | Aba oculta (`visibilitychange` com `hidden`) pausa todas as fontes, que voltam pela regra do CA8 quando a aba fica visível | unitário: altera `document.visibilityState` e dispara o evento |
| CA10 | Pausa global: `setPaused(true)` do runtime pausa todas as fontes, independente do painel e da aba; `setPaused(false)` as retoma pela regra do CA8 | unitário |
| CA11 | Prioridade dos estados: `unauthorized` vale mesmo pausada; `paused` vale sobre `error`, `stale` e `ready` e mantém o dado no retrato | unitário |
| CA12 | Cache: fonte com `cache: true` grava `skopia:cache:<userId>:<key>` com `{ v: 1, fetchedAt, data }` a cada sucesso; ao abrir de novo (novo runtime com o mesmo `userId`), o primeiro retrato já tem o dado do cache, `ready` ou `stale` pela idade, antes de a busca terminar; com idade do cache menor que `intervalMs`, a busca espera o restante; fonte com `cache: false` não lê nem grava no `localStorage` | unitário |
| CA13 | Cache inválido (JSON quebrado, `v` 2, `fetchedAt` texto, sem `data`) é ignorado e removido; `localStorage` que lança exceção em `getItem` e `setItem` não muda os estados nem quebra a busca | unitário com um `Storage` falso |
| CA14 | Isolamento: ao montar o provider com o usuário A, as chaves `skopia:cache:B:*` somem e as `skopia:cache:A:*` e as chaves fora do prefixo ficam; clicar em "Sair" apaga todas as chaves `skopia:cache:` antes de chamar `authClient.signOut`, inclusive quando ele rejeita, e não toca nas outras | unitário: `cache.test.ts` e `sign-out-button.test.tsx` |
| CA15 | `SourceStatus` mostra os textos da tabela por estado, com `role="status"`; bordas do tempo: 59 s "Atualizado agora", 60 s "Atualizado há 1 min", 59 min 59 s "Atualizado há 59 min", 60 min "Atualizado há 1 h"; "Erro ao atualizar" usa `text-destructive` e os outros `text-muted-foreground`; o texto passa de "agora" para "há 1 min" após avançar o relógio, sem nova busca | unitário: `source-status.test.tsx` com relógio falso |
| CA16 | A página inicial usa o `PanelDeck` (provider do runtime com o `userId` da sessão + carrossel); o painel atual começa no primeiro e acompanha o `onIndexChange`; os 3 painéis de exemplo continuam iguais e sem indicador; um painel de teste com `useSource` só busca quando é o atual | unitário: `src/app/page.test.tsx` e `panel-deck.test.tsx` |
| CA17 | O código novo usa só tokens do `docs/design.md`, sem cor solta, e não altera o `docs/design.md` nem o `carousel.tsx` | manual: `grep -rnE '#[0-9a-fA-F]{3,6}' src --include=*.tsx` sem resultado; `git diff origin/main -- docs/design.md src/components/carousel/carousel.tsx` vazio |
| CA18 | `make test` e `make lint` verdes | manual: saída registrada no PR |

## Fora de escopo
- Fontes e rotas reais (tarefas, agenda, clima, Spotify etc.): entram nas issues dos painéis, que usam `defineSource` com a política de `refresh-policies.ts`.
- Modo de baixo consumo e o clima que segue no modo noturno, com o intervalo de 30 min: #14 do fatiamento (M3), que usa o `setPaused` (recomendação da triagem).
- Registro de falhas da sessão nas configurações (L24 do levantamento).
- Backoff exponencial depois de erro e busca ao voltar a conexão (`online`).
- Sincronizar o estado entre abas abertas ao mesmo tempo.
- Teste de ponta a ponta: sem fonte real nem painel com dado, o comportamento é conferido com relógio falso no Vitest.

## Desenho técnico
**Arquivos e módulos:**
- `src/lib/runtime/define-source.ts`: tipo `Source<T>` e `defineSource<T>(config): Source<T>` com a validação do CA1.
- `src/lib/runtime/refresh-policies.ts`: `type RefreshPolicy = { intervalMs: number; staleAfterMs: number }` e o objeto `refreshPolicies` do CA2.
- `src/lib/runtime/fetch-json.ts`: `fetchJson<T>(url, signal)`, `UnauthorizedError` e `HttpError` (com `status`).
- `src/lib/runtime/cache.ts`: `cacheKey(userId, key)`, `readCache`, `writeCache`, `removeOtherUsersCache(storage, userId)` e `clearAllCache(storage)`, todos protegidos contra exceção do `Storage`.
- `src/lib/runtime/runtime.ts`: `createRefreshRuntime({ userId, storage })`, sem React, com o agendador, a deduplicação, a pausa e os estados. Usa `setTimeout`/`clearTimeout` e `Date.now()` (controláveis pelo relógio falso do Vitest).
- `src/components/runtime/refresh-runtime-provider.tsx` (Client): cria um runtime por montagem com o `userId`, chama `removeOtherUsersCache`, ouve `visibilitychange` e expõe o runtime por contexto.
- `src/components/runtime/panel-scope.tsx` (Client): `PanelScope` diz aos `useSource` de dentro qual painel é o seu e se é o atual.
- `src/components/runtime/use-source.ts`: `useSource<T>(source)` com `useSyncExternalStore`.
- `src/components/runtime/source-status.tsx`: o indicador.
- `src/app/panel-deck.tsx` (Client): `PanelDeck({ userId, panels })` com o provider, o estado do painel atual (inicia em `panels[0]?.id`), cada `content` embrulhado em `PanelScope` e o `<Carousel onIndexChange>`.
- `src/app/page.tsx`: vira `async`, chama `requireSession()` e renderiza `<PanelDeck userId={session.user.id} panels={samplePanels} />`.
- `src/app/sign-out-button.tsx`: chama `clearAllCache(window.localStorage)` antes do `authClient.signOut()`.
- Testes ao lado de cada arquivo (`*.test.ts(x)`), e o `src/app/page.test.tsx` passa a mockar o `requireSession`.

**Dados:** nenhuma tabela nem migração. No navegador, as chaves `skopia:cache:<userId>:<key>` do `localStorage`.

**Interfaces:**
- `defineSource<T>({ key: string; fetcher: (signal: AbortSignal) => Promise<T>; intervalMs: number; staleAfterMs: number; timeoutMs?: number; cache: boolean }): Source<T>`. O `cache` é obrigatório para cada fonte decidir na sua issue.
- `type SourceState = "loading" | "ready" | "stale" | "error" | "paused" | "unauthorized"`.
- `type SourceSnapshot<T> = { state: SourceState; data: T | undefined; fetchedAt: number | undefined; error: Error | undefined }`.
- Runtime: `subscribe(source, { active: boolean }, onChange): { setActive(active: boolean): void; unsubscribe(): void }`, `getSnapshot(source): SourceSnapshot<T>` (mesmo objeto enquanto nada muda, como pede o `useSyncExternalStore`), `refresh(source)`, `setPageVisible(visible)`, `setPaused(paused)`, `dispose()`.
- `useSource<T>(source): SourceSnapshot<T> & { refresh: () => void }`. Fora de um `PanelScope`, o assinante conta como visível (para camadas globais, como o modo noturno).
- `<SourceStatus snapshot={SourceSnapshot<unknown>} />`.
- `fetchJson<T>(url: string, signal: AbortSignal): Promise<T>`: 2xx → JSON; 401/403 → `UnauthorizedError`; outro status → `HttpError(status)`.

**Decisões:**
- Runtime no navegador, reescrito do Focus Dock com testes, sem biblioteca (recomendação da triagem) — é o que o levantamento manda e o que o F11 descreve; registrado no [ADR 0004](../docs/adr/0004-runtime-de-atualizacao-no-navegador.md). Alternativa descartada: atualizar pelo servidor (SSE ou WebSocket), que o PRD não pede; e TanStack Query/SWR, que não cobrem `paused`/`unauthorized` nem a pausa por painel.
- Estados com os nomes em inglês `loading`, `ready`, `stale`, `error`, `paused`, `unauthorized` (recomendação da triagem) — seguem o F11 e o levantamento, com o código em inglês. Alternativa descartada: nomes em português no código.
- Intervalos da tabela do levantamento em `refresh-policies.ts` (recomendação da triagem) — o PRD manda reaproveitar os intervalos que funcionam. Alternativa descartada: intervalo único.
- Cache no `localStorage` com o `userId` na chave e limpeza no logout (recomendação da triagem) — o levantamento deixa o `localStorage` só para cache de leitura. Além do logout, apagar as chaves de outro usuário ao abrir cobre a sessão que expirou sem "Sair". Alternativa descartada: cache no banco.
- Pausa recebida de fora (painel atual pelo `onIndexChange` e aba oculta), com uma pausa global para a #14 (recomendação da triagem). Alternativa descartada: implementar o baixo consumo aqui.
- Indicador discreto por painel com os textos em português e `--destructive` só no erro (recomendação da triagem). Alternativa descartada: só o estado no contrato, sem indicador.
- Próxima busca contada a partir do fim da anterior, com `setTimeout` encadeado — evita sobreposição de buscas lentas sem fila. Alternativa descartada: `setInterval`, que dispara mesmo com a busca anterior pendurada.
- `cache` obrigatório em cada fonte — força cada issue de painel a decidir se o dado pode ficar no aparelho. Alternativa descartada: cache ligado por padrão, que guardaria dado efêmero ou sensível sem decisão.
- Leitura no React por `useSyncExternalStore` — é a API do React para assinar um estado externo, com retrato estável entre renders. Alternativa descartada: `useState` + `useEffect` com assinatura manual, sujeita a renderizar um estado desatualizado.

**Fontes da documentação:**
- react 19.3.1 — Context7 `/react/react/v19.3.1` (`useSyncExternalStore`, via README do `use-sync-external-store`).
- vitest 5.1.1 — Context7 `/vitest-dev/vitest/v5.0.3` (`vi.useFakeTimers`, `vi.setSystemTime`, `vi.advanceTimersByTimeAsync`); versão não confirmada (5.1 não está no Context7).
- next 16.4.6 — sem decisão de biblioteca nova; doc local não consultada (sem `node_modules` nesta worktree).
- gh 2.105.0 — nenhum comando do `gh` citado no desenho.

**ADR:** [docs/adr/0004-runtime-de-atualizacao-no-navegador.md](../docs/adr/0004-runtime-de-atualizacao-no-navegador.md)

## Testes
- `src/lib/runtime/define-source.test.ts` (CA1) e `refresh-policies.test.ts` (CA2).
- `src/lib/runtime/fetch-json.test.ts` (CA6, CA7): `fetch` falso com 200, 401, 403 e 500.
- `src/lib/runtime/runtime.test.ts` (CA3 a CA13): `vi.useFakeTimers()` e `vi.setSystemTime`, buscas falsas controladas por promessas, `Storage` falso em memória e um que lança exceção; confere o retrato a cada passo e quantas vezes a busca foi chamada.
- `src/lib/runtime/cache.test.ts` (CA13, CA14).
- `src/components/runtime/source-status.test.tsx` (CA15) e `src/app/panel-deck.test.tsx` (CA8, CA9, CA16): React Testing Library com um painel de teste que usa `useSource` e os botões do carrossel para trocar de painel.
- `src/app/sign-out-button.test.tsx` (CA14) e `src/app/page.test.tsx` (CA16).
- Manual (CA17, CA18), com a saída registrada no PR. Comandos: `make test`, `make lint`.

## Passos de produção
nenhum

## Riscos e dúvidas
- Testes com relógio falso e promessas podem ficar frágeis; usar `vi.advanceTimersByTimeAsync` para deixar as promessas das buscas resolverem entre os passos.
- `page.tsx` passa a ler a sessão no servidor: o `page.test.tsx` precisa mockar o `requireSession`, e a página vira dinâmica (já era, por depender do cookie no proxy).
- O dado do cache fica no aparelho até o logout ou a troca de usuário; por isso cada fonte decide `cache` na sua issue.
- A #8 (registro de painéis, com ordem e painel inicial) está em revisão e mexe em `src/app/page.tsx` e `src/app/panels.tsx`. Se ela entrar antes, o `PanelDeck` recebe a lista e o painel inicial que ela definir, e o "começa no primeiro" do CA16 passa a ser "começa no painel inicial da #8"; o resto do contrato não muda.

## Histórico
- 2026-11-24: criação.
- 2026-11-24: aprovada.
