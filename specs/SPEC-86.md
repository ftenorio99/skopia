# SPEC-86: Painel Central de Atenção no carrossel, no Cabine v2 nas três identidades

**Issue:** #86 · **PRD:** F14 (item 27 do fatiamento, M8) · **Fonte do escopo:** — · **Classe:** implementacao-simples · **Tamanho:** M
**Status:** rascunho · **Atualizada em:** 2026-12-10

## Contexto
Com a #84 (retrato classificado do GitHub) e a #85 (repositórios nas Configurações, `GET /api/attention` e `attentionSource` a cada 2 min), falta o painel. O PRD pede um painel especializado de acompanhamento pessoal do trabalho, já no Cabine v2, "não como grade genérica de cartões nem espelho de listas do GitHub", com a composição definida nesta spec. Não há mockup da Central de Atenção em `docs/referencias/cabine-v2/`; a composição parte do Painel Tarefas (SPEC-70), que já resolve resumo, filtros, lista paginada sem rolagem e barra de baixo nas três identidades, e acrescenta o que é próprio da atenção: a hierarquia das categorias.

**Depende da #84 e da #85 mergeadas.** A spec pode ser aprovada antes.

## Objetivo
Um oitavo painel, "Atenção", mostra de relance quantas coisas pedem o Fernando agora e quais são, na ordem de urgência, com o que está em andamento e o que acabou de ser concluído a um toque, e cada item abre a página oficial no GitHub.

## Comportamento esperado
1. **Registro:** painel `id: "attention"`, título "Atenção", no fim do registro (`src/app/panels.tsx`). Para quem já salvou uma ordem, ele entra no fim e visível (regra atual do `resolvePanels`); pode ser movido, ocultado ou escolhido como inicial em `/settings` como os outros.
2. **Composição** (mesma grade do Painel Tarefas, `container-type: size`):
   - **paisagem:** coluna lateral à esquerda com o resumo e os três filtros; à direita a lista e a barra de baixo;
   - **retrato:** resumo, filtros lado a lado, lista e barra, empilhados.
3. **Resumo "Precisa de você"** (grupo com esse nome acessível): o total das seis categorias de atenção (`escalated`, `external_action`, `ci_failed`, `spec_awaiting_approval`, `awaiting_info`, `ready_for_review`) na fonte display, seguido de "pede você" / "pedem você", e a contagem de cada uma, uma por linha: "Escalonadas", "Ação externa", "CI falhou", "Specs para aprovar", "Aguardando info", "PRs para revisar". Contagens maiores que zero de `escalated`, `external_action` e `ci_failed` em `--v2-danger`; das outras três em `--v2-accent`; zero em `--v2-muted`. Cada número tem um traço decorativo na mesma cor, e o rótulo escrito, para não depender só da cor.
4. **Filtros** (botões de 44 px com rótulo e contagem, `aria-pressed`): "Atenção" (as seis categorias, padrão), "Em andamento" (`in_progress`) e "Concluído" (`done`, últimos 7 dias). O filtro escolhido vale enquanto o painel está montado.
5. **Lista:** 4 itens por página, sem rolagem (paginação com os controles da Agenda, como Tarefas). No filtro "Atenção", na ordem do retrato (categoria, depois o mais recente). Cada item:
   - etiqueta da categoria (o mesmo texto do resumo, no singular: "Escalonada", "Ação externa", "CI falhou", "Spec para aprovar", "Aguardando info", "PR para revisar", "Em andamento", "Concluída"/"Mergeado"), com contorno na cor da categoria;
   - título em 14 px, truncado, com o texto inteiro no `title`, sempre como texto puro;
   - detalhe em 12 px `--v2-muted`: nome curto do repositório (sem o dono quando todos os repositórios são do mesmo dono), `#número` (PR ou issue, com o ícone de cada um), e a idade relativa ("há 3 h", "há 2 d") em Atkinson Mono;
   - o item inteiro é um link (`target="_blank"`, `rel="noopener noreferrer"`) para a `url` do retrato, com nome acessível "<categoria>: <título>, <repositório> #<número>". Mínimo de 48 px de altura, foco visível.
   - item de repositório (`kind: "repo"`, CI da branch padrão): título "CI falhou na <branch padrão>", sem número.
6. **Barra de baixo:** paginação à esquerda e, à direita, o `SourceStatus` (`palette="v2"`) com os estados da #85 (carregando, atualizado, desatualizado, erro, sem autorização, limite com a hora em que volta, pausado) e, quando houver, um aviso discreto "1 repositório sem acesso" / "N repositórios sem acesso" (tooltip e nome acessível com os nomes) e "Lista cortada em <repo>" quando um repositório passou de 50 issues ou 30 PRs abertos.
7. **Estados vazios e de configuração:**
   - **sem repositórios** (`repos: []`): no lugar da lista, "Escolha os repositórios que a Central acompanha." com o link "Abrir Configurações" para `/settings#central-de-atencao`; o resumo não mostra números;
   - **token ausente** (`github_not_configured`): "O token de leitura do GitHub não está configurado no servidor.";
   - **token recusado** (`github_unauthorized`): "O GitHub recusou o token de leitura. Troque o token no servidor.";
   - **nada pede você:** vazio estruturado com ícone, "Nada pede você agora." e a linha "Os itens que precisam de você aparecem aqui."; nos outros filtros, "Nada em andamento." / "Nada concluído nos últimos 7 dias.";
   - **erro com cache:** a lista do cache continua, com o estado "desatualizado" e a mensagem do erro na barra.
8. **Expressão por identidade** (como no Painel Tarefas, só com tokens do Cabine v2):

   | Elemento | `precision` | `ambient` | `cockpit` |
   | --- | --- | --- | --- |
   | Coluna lateral | módulo com fio, raio de 5 px | translúcido, raio de 24 px, sem fio | cartão com fio, raio de 18 px |
   | Total "pede você" | `--v2-accent`, barra de 3 px à esquerda | `--v2-foreground` | `--v2-foreground`, fio de 32 × 2 px acima |
   | Rótulos do resumo | caixa alta, Atkinson Mono | caixa normal | caixa normal |
   | Itens | fio, raio de 4 px, traço de 3 px na cor da categoria | translúcidos, raio de 16 px | superfície com fio, raio de 12 px |
   | Etiqueta da categoria | caixa alta, Atkinson Mono, raio de 2 px | pílula | raio de 6 px |

   A árvore de acessibilidade é a mesma nas três.
9. **Movimento:** nenhum. Trocar de filtro, de página ou chegar um retrato novo só troca conteúdo.
10. **Sem acréscimos:** sem gráficos, sem métricas de produtividade, sem avatares, sem ações no GitHub (comentar, aprovar, mergear, re-executar CI), sem filtro por repositório, sem contagem de commits.
11. **`docs/design.md`:** a seção "Cabine v2" ganha "Painel Central de Atenção (Cabine v2)" com a composição, as cores das categorias, a tabela de expressão, os estados e o contraste; o "Histórico" ganha uma linha.

## Telas
Estados: padrão (as seis categorias com itens), máximo (títulos de 200 caracteres, "99+" nas contagens, várias páginas), "Em andamento", "Concluído", nada pede você, sem repositórios, token ausente, token recusado, repositório sem acesso, erro sem cache, erro com cache, limite, sessão encerrada. Viewports: as quatro do gate (paisagem 667×375, retrato 375×667, tablet e desktop), nas três identidades e nos dois temas, sem rolagem e sem colisão com engrenagem e avisos.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | O painel "Atenção" aparece no fim do carrossel para quem já tinha ordem salva, e pode ser movido, ocultado e escolhido como inicial em `/settings`. | automática — `panels.test.tsx` + e2e |
| CA2 | O resumo soma só as seis categorias de atenção, com cada contagem igual à do retrato; cores por categoria e zero em `--v2-muted`. | automática — unitário do resumo |
| CA3 | Filtros "Atenção", "Em andamento" e "Concluído" com contagem e `aria-pressed`; trocar de filtro volta à página 1. | automática — unitário + e2e |
| CA4 | Lista de 4 por página na ordem do retrato, com etiqueta, título, repositório, número e idade; o item é um link para a `url` do retrato com `target="_blank"` e `rel="noopener noreferrer"`. | automática — unitário + e2e com o fake |
| CA5 | Título com `<b>` ou Markdown aparece como texto literal. | automática — unitário |
| CA6 | Sem repositórios → mensagem e link para `/settings#central-de-atencao`, sem números no resumo; token ausente e recusado → as mensagens da seção 7. | automática — unitário + e2e |
| CA7 | Repositório `forbidden`/`not_found` no retrato → aviso "N repositório(s) sem acesso" com os nomes no nome acessível, e os itens dos outros aparecem. | automática — e2e com o fake |
| CA8 | Estados do runtime (carregando, desatualizado, erro com e sem cache, sem autorização, limite com a hora, pausado) aparecem no `SourceStatus` v2. | automática — unitário + e2e |
| CA9 | Árvore de acessibilidade idêntica nas três identidades; foco visível em filtros, paginação e itens. | automática — e2e (`ariaSnapshot` por identidade) |
| CA10 | Sem rolagem nem colisão nos estados da seção Telas, nas 4 viewports × 3 identidades × 2 temas. | automática + manual — `e2e/telas/central-de-atencao.spec.ts`, capturas anexadas no PR |
| CA11 | `docs/design.md` com a subseção nova e a linha no "Histórico", sem reformatar o resto. | manual — diff no PR |
| CA12 | Aprovação estética do painel nas três identidades. | manual — Fernando, pelas capturas no PR e no aparelho |
| CA13 | `make lint`, `make test` e `make e2e` verdes. | automática |

## Fora de escopo
- Qualquer escrita no GitHub e qualquer ação além de abrir o link.
- Notificação, som, vibração ou selo no ícone quando algo novo pede atenção (candidato futuro, com aprovação).
- Filtro por repositório, busca, agrupamento por repositório.
- Mostrar a Central no modo noturno ou no painel Hoje.
- Mudar a classificação (#84) ou a frequência (#85).

## Desenho técnico
**Arquivos e módulos:**
- **Criar `src/components/attention/`:** `attention-panel.tsx` (cliente, usa `useSource(attentionSource)`), `attention-summary.tsx`, `attention-filters.tsx`, `attention-list.tsx`, `attention-item.tsx`, `attention-empty.tsx`; testes ao lado.
- **Criar `src/lib/attention/view.ts`:** funções puras de apresentação (contagens do resumo, filtro, paginação, rótulos, idade relativa, nome curto do repositório, nome acessível do item).
- **Alterar `src/lib/cabine-v2/classes.ts`:** classes da etiqueta de categoria por identidade, reaproveitando as do Painel Tarefas.
- **Alterar `src/app/panels.tsx`:** o registro.
- **Alterar `src/app/settings/settings-form.tsx`:** `id="central-de-atencao"` no `fieldset` da #85, para o link.
- **Criar `e2e/attention-cabine-v2.spec.ts` e `e2e/telas/central-de-atencao.spec.ts`;** reaproveitar `e2e/fake-github.ts` (#85).
- **Alterar `docs/design.md`.**

**Dados:** nenhum novo.

**Interfaces:** consome `GET /api/attention` pela `attentionSource` (#85).

**Decisões:**
- **Partir do Painel Tarefas:** mesma grade, paginação sem rolagem e barra de baixo já homologadas nas três identidades; a Central muda o conteúdo (categorias e links), não o esqueleto. Alternativa descartada: grade de cartões por repositório, que o PRD recusa ("grade genérica de cartões") e que não cabe em 667×375 com mais de 3 repositórios.
- **Resumo por categoria, lista por urgência:** o relance responde "quanto pede de mim e de que tipo"; a lista responde "o que é". Agrupar por repositório espelharia o GitHub, que é o que o PRD pede para evitar.
- **Cor só em três níveis (perigo, destaque, neutro):** reaproveita pares de contraste já testados; o rótulo escrito garante a leitura sem cor.
- **Item como link para o GitHub:** o skopia não age no GitHub na fase 1; abrir a página oficial é a ação.

**Fontes da documentação:** `docs/design.md` (Painel Tarefas, Shell do carrossel, Tokens), SPEC-70, SPEC-84, SPEC-85, `docs/referencias/cabine-v2/DESIGN-SKOPIA-002.md` (princípios de relance e baixa distração).

**ADR:** nenhum.

## Testes
- Unitários de `view.ts` e dos componentes (CA2–CA6, CA8).
- e2e com o fake do GitHub: registro, filtros, links, avisos, estados e acessibilidade por identidade (CA1, CA3, CA4, CA6, CA7, CA9).
- Capturas `e2e/telas` (CA10) anexadas no PR e em `/mnt/project-files/atencao-86/`.
- `make lint`, `make test`, `make e2e` (CA13).

## Passos de produção
1. Deploy pelo runbook 2.2 (sem migração nesta issue).
2. Conferir o painel no iPhone com os repositórios reais.

## Riscos e dúvidas
- **Densidade em 667×375:** 4 itens por página e títulos truncados; se no aparelho o relance pedir menos, cai para 3 itens.
- **Link em PWA standalone:** no iOS, `target="_blank"` abre o Safari (ou o app do GitHub, se instalado), saindo do skopia; é o comportamento esperado para a fase 1.
- **Cores das categorias:** "Specs para aprovar" e "PRs para revisar" em destaque (não em perigo) é uma escolha: elas pedem o Fernando, mas não estão quebradas. Diga na aprovação se preferir outra hierarquia.

## Histórico
- 2026-12-10: criação.
- 2026-12-10: na implementação, o resumo passou de grade 2 × 3 para uma contagem por linha: em duas colunas, os rótulos ("Specs para aprovar", em caixa alta no `precision`) eram cortados em 667 × 375.
