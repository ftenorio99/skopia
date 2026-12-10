# SPEC-91: Escolher os repositórios da Central de Atenção pela lista que o token enxerga

**Issue:** #91 · **PRD:** F14 (complemento das Configurações da #85, M8) · **Fonte do escopo:** pedido do dono no deploy da #85/#86 · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-10

## Contexto
A #85 pôs em `/settings` um campo de texto para os repositórios da Central (um por linha, `dono/nome`, até 10). Na prática, o dono já escolheu os repositórios ao criar o token fine-grained (runbook 2.4) e precisa digitá-los de novo. O GitHub informa quais repositórios um token enxerga, então a segunda escolha pode partir da primeira: a tela lista os repositórios do token e o dono só marca os que quer acompanhar.

## Objetivo
Em Configurações → Central de Atenção, escolher os repositórios acompanhados marcando-os numa lista dos repositórios que o `GITHUB_READ_TOKEN` enxerga, sem digitar, mantendo o campo de texto como reserva quando a lista não puder ser carregada.

## Comportamento esperado
1. **Lista do token:** ao abrir `/settings`, o bloco "Central de Atenção" busca `GET /api/attention/repositories` e mostra uma lista de caixas de marcar, uma por repositório (`dono/nome`, com o selo "privado" quando for o caso e "arquivado" quando estiver arquivado). Ordem: primeiro os já escolhidos, depois os outros pelo push mais recente.
2. **Escolha:** marcar ou desmarcar não grava sozinho; vale o botão "Salvar" do formulário, como o resto da página. Abaixo da lista, o contador "N de 10 escolhidos". Com 10 marcados, as caixas desmarcadas ficam desabilitadas, e a ajuda diz "Limite de 10 atingido. Desmarque um para escolher outro.".
3. **Filtro:** com mais de 10 repositórios na lista, aparece acima dela o campo "Filtrar repositórios", que esconde (sem desmarcar) os que não contêm o texto. A lista tem altura máxima e rola dentro do próprio bloco.
4. **Escolhido fora do token:** repositório salvo que não está na lista (o token perdeu o acesso, ou foi digitado antes) continua marcado no topo, com o aviso "sem acesso pelo token", e pode ser desmarcado.
5. **Carregando:** enquanto a lista não chega, "Carregando repositórios do token…" (`role="status"`), sem caixas; o "Salvar" grava os repositórios já salvos sem alteração.
6. **Reserva (campo de texto da #85):** se a busca falhar (token ausente, recusado, limite, GitHub fora do ar) ou o token não enxergar nenhum repositório, o bloco mostra a mensagem do motivo ("O token de leitura do GitHub não está configurado no servidor.", "O GitHub recusou o token de leitura.", "Limite do GitHub atingido. Tente de novo mais tarde.", "O GitHub não respondeu.", "O token não enxerga nenhum repositório.") e o campo de texto atual, com o valor salvo. Há também o botão "Digitar a lista" para trocar para o campo de texto a qualquer momento, e "Escolher da lista" para voltar.
7. **Gravação:** sem mudança no banco: `attentionRepos` continua a lista de `dono/nome` (até 10). A Server Action aceita os dois modos: caixas (`attentionRepos`, vários valores) ou texto (`attentionReposText`), indicados pelo campo oculto `attentionReposMode` (`list` | `text`). As mesmas validações da #85 valem nos dois (formato, duplicados sem diferença de caixa, máximo 10), com as mesmas mensagens.
8. **Rota `GET /api/attention/repositories`:** exige sessão (`requireSession()`, 401 `unauthorized`), consulta o GitHub numa chamada GraphQL só de leitura (`viewer.repositories`, até 100, afiliações dono, colaborador e membro de organização, ordenados por push) e responde `{ repos: [{ fullName, private, archived, pushedAt }], truncated }`, com `Cache-Control: no-store`. Erros como em `/api/attention` (ADR 0007): `github_not_configured` (503), `github_unauthorized` (403), `github_rate_limited` (429 com `Retry-After`), `github_unavailable` e `github_invalid_response` (502). Respeita a espera de limite guardada no servidor (`attentionThrottle`), sem chamar o GitHub enquanto ela durar.
9. **Mais de 100 repositórios:** a lista mostra os 100 com push mais recente e a linha "Mostrando os 100 com atividade mais recente. Use "Digitar a lista" para os outros.".
10. **Acessibilidade:** a lista é um `fieldset` com a legenda "Repositórios acompanhados"; cada caixa tem 44 px de alvo e nome acessível `dono/nome` (mais "privado", "arquivado" ou "sem acesso pelo token"); o contador fica ligado à lista por `aria-describedby`.
11. **Visual:** tokens do Cabine v2 de `/settings` (cartão `--v2-surface`, caixas `--v2-control`, marcada em `--v2-accent`), como os outros grupos da página. Sem mudança no painel Atenção.

## Telas
Estados: lista com escolhidos, lista com filtro (mais de 10), limite de 10 atingido, escolhido fora do token, carregando, reserva por token ausente, por token recusado e por GitHub fora do ar, modo "Digitar a lista", erro de validação. Viewports: retrato 375×667, paisagem 667×375 e desktop, nas três identidades e nos dois temas.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | `/settings` lista os repositórios devolvidos pela rota, com os já escolhidos marcados e no topo; salvar grava os marcados. | automática — e2e com o GitHub falso |
| CA2 | Com 10 marcados, as outras caixas ficam desabilitadas e o contador e a ajuda dizem o limite. | automática — unitário + e2e |
| CA3 | Com mais de 10 repositórios, o filtro esconde sem desmarcar. | automática — unitário |
| CA4 | Repositório salvo fora da lista aparece marcado com "sem acesso pelo token" e pode ser desmarcado. | automática — unitário + e2e |
| CA5 | Falha da rota ou lista vazia → mensagem do motivo e o campo de texto com o valor salvo; "Digitar a lista" e "Escolher da lista" trocam de modo. | automática — unitário + e2e |
| CA6 | A Server Action aceita os dois modos com as validações e mensagens da #85; nada muda no banco. | automática — unitário de `parse`/`actions` |
| CA7 | A rota exige sessão, só faz consulta de leitura, devolve só nomes e selos (nunca o token) e mapeia os erros do ADR 0007, respeitando a espera de limite. | automática — unitário da rota + e2e |
| CA8 | Alvos de 44 px, nomes acessíveis e contador ligado; sem rolagem horizontal nas viewports da seção Telas. | automática — e2e |
| CA9 | Capturas dos estados da seção Telas anexadas no PR; `docs/design.md` atualizado na seção de Configurações e no Histórico; runbook 2.4 diz que a lista vem do token. | manual — diff e capturas |
| CA10 | `make lint`, `make test` e `make e2e` verdes. | automática |

## Fora de escopo
- Mudar o painel Atenção, a classificação (#84) ou a frequência (#85).
- Escolher repositórios de fora do token, buscar no GitHub inteiro ou passar de 10.
- Qualquer escrita no GitHub.

## Desenho técnico
**Arquivos e módulos:**
- **Criar `src/lib/github/repositories-query.ts`:** consulta GraphQL `viewer.repositories` e o parser para `{ fullName, private, archived, pushedAt }[]` + `truncated`, sobre o `createGitHubClient` da #84.
- **Criar `src/app/api/attention/repositories/route.ts`:** a rota, reaproveitando o mapa de erros e a guarda de limite de `/api/attention` (extrair o mapa para um módulo comum).
- **Criar `src/lib/attention/fetch-repositories.ts`:** busca no navegador, com os erros traduzidos como em `fetch-attention.ts`.
- **Criar `src/app/settings/attention-repos-field.tsx`:** o bloco cliente (lista, filtro, contador, reserva e troca de modo); **alterar `settings-form.tsx`** para usá-lo.
- **Alterar `src/lib/preferences/parse.ts`:** ler `attentionReposMode`, `attentionRepos` (vários valores) e `attentionReposText`.
- **Alterar `e2e/fake-github.ts` e `e2e/github.ts`:** responder `viewer.repositories` com uma lista configurável.
- **Alterar `docs/design.md` e `docs/runbook.md`.**

**Dados:** nenhum novo; sem migração.

**Interfaces:** `GET /api/attention/repositories` (nova, autenticada, `no-store`).

**Decisões:**
- **Lista buscada pelo navegador, não no render de `/settings`:** a página continua abrindo na hora mesmo com o GitHub lento; a lista chega depois. Alternativa descartada: buscar no Server Component, que atrasaria a página inteira até o timeout do GitHub.
- **Reserva no campo de texto da #85:** a configuração nunca depende do GitHub responder.
- **`viewer.repositories` pela GraphQL:** o cliente da #84 já fala GraphQL; com token fine-grained, a lista se limita aos repositórios que o token alcança.

**Fontes da documentação:** SPEC-84, SPEC-85, ADR 0006, ADR 0007, `docs/design.md` ("Tela de configurações"), documentação do GitHub sobre `viewer.repositories` e tokens fine-grained.

**ADR:** nenhum.

## Testes
- Unitários: parser da consulta, rota (sessão, erros, guarda de limite, corpo sem token), `parse` nos dois modos, bloco cliente (limite, filtro, fora do token, reserva, troca de modo).
- e2e com o GitHub falso: lista, salvar, limite, fora do token, reserva por falha; capturas em `e2e/telas/configuracoes.spec.ts`.
- `make lint`, `make test`, `make e2e`.

## Passos de produção
1. Deploy pelo runbook 2.2 (sem migração e sem variável nova).
2. Abrir Configurações e conferir se a lista mostra os repositórios escolhidos no token.

## Riscos e dúvidas
- **O que `viewer.repositories` devolve com token fine-grained:** a documentação indica que a lista se limita aos repositórios do token. Se, na implementação, ela trouxer repositórios fora do token (ex.: públicos), a lista filtra pelos que a consulta da Central consegue ler, e isso fica registrado no PR.
- **Repositórios de organização:** podem depender da aprovação do token pelo dono da organização; sem ela, não aparecem na lista (o campo de texto continua disponível).

## Histórico
- 2026-12-10: criação.
