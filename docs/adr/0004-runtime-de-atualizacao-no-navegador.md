# ADR 0004: Runtime de atualização das fontes no navegador, com cache de leitura no localStorage

**Status:** proposto · **Data:** 2026-11-24 · **Origem:** issue #9

## Contexto
O F11 do PRD pede que cada fonte de dados (Spotify, tarefas, agenda, clima etc.) atualize no seu intervalo, só com o painel visível, mostre os estados carregando, atualizado, desatualizado, erro, pausado e sem autorização, e abra com dado antigo de um cache de leitura. O requisito de desempenho diz que "painel fora da tela não consome requisição". Todos os painéis seguintes (#12 a #16, clima e Spotify) vão depender desse contrato. O Focus Dock já resolve isso com um runtime no navegador (`lib/dock-runtime.ts`), e o levantamento (`reaproveitamento.md`) manda manter a ideia e a tabela de intervalos e reescrever com testes. O levantamento também deixa o `localStorage` só para cache de leitura, com as preferências no servidor.

## Decisão
As fontes são agendadas no navegador por um runtime próprio em `src/lib/runtime/`, sem biblioteca: cada fonte é declarada com `defineSource` (chave, função de busca, intervalo, idade a partir da qual o dado é velho e se usa cache), o runtime deduplica assinantes pela chave, pausa as fontes sem painel visível, com a aba oculta ou com a pausa global, e expõe um retrato por fonte (`state`, `data`, `fetchedAt`, `error`) lido no React com `useSyncExternalStore`. O cache de leitura fica no `localStorage`, com chave `skopia:cache:<id do usuário>:<chave da fonte>`, e é apagado no logout e para qualquer outro usuário ao abrir o app.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Atualizar pelo servidor (SSE ou WebSocket) | O PRD não pede; muda a arquitetura e mantém conexões abertas para um usuário único. |
| TanStack Query ou SWR | Cobrem a busca e o cache em memória, mas não os estados `stale`/`paused`/`unauthorized` do F11, a pausa por painel do carrossel nem o cache por usuário; seriam uma dependência central adaptada por fora, e o levantamento pede reescrever a ideia com testes. |
| Cache no banco | Exigiria migração e uma rota a mais para um usuário único, sem ganho sobre o cache local. |
| Intervalo único para todas as fontes | O Spotify precisa de 5 s e o clima de 15 min; o PRD manda reaproveitar os intervalos que funcionam hoje. |

## Consequências
- Toda fonte nova é um `defineSource` com a política tirada de `src/lib/runtime/refresh-policies.ts`, e todo painel que mostra dado de fonte usa `useSource` e o indicador `SourceStatus`.
- A função de busca de uma fonte recebe um `AbortSignal` e sinaliza 401/403 com `UnauthorizedError` (o `fetchJson` já faz isso); sem isso, o estado `unauthorized` não aparece.
- Cada fonte decide, na sua issue, se o dado vai para o cache (`cache: true`): dado que vale a pena ver velho (agenda, tarefas, clima) sim, dado efêmero (tocando agora) não.
- O cache sai no logout e na troca de usuário; o `localStorage` não guarda preferência nenhuma.
- O modo de baixo consumo (#14) usa a pausa global do runtime, sem mexer no agendador.
