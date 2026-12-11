# SPEC-93: Fundação da Cabine v3: componentes de UI compartilhados, trilho lateral com estados e cabeçalho do painel

**Issue:** #93 · **PRD:** F17 (evolução visual; fora do fatiamento numerado) · **Fonte do escopo:** canvas "Skopia Cabine v3" e design system "Skopia Cabine" (ferramenta de design do Claude, 2026-12-11) · **Classe:** implementacao-complexa · **Tamanho:** L
**Status:** implementada · **Atualizada em:** 2026-12-11

## Contexto
O Cabine v2 está em produção nos oito painéis. O redesenho v3, feito no canvas da ferramenta de design do Claude e aprovado em conceito pelo Fernando, propõe leitura à distância: um herói por tela, um trilho lateral que mostra o estado de cada painel e um cabeçalho fixo. O Fernando escolheu dividir o trabalho como no M6: **esta issue é a fundação** (componentes, shell e a ponte com o design system), e cada painel migra depois numa issue própria.

Hoje não existe biblioteca de componentes compartilhados: cada painel tem os seus em `src/components/<painel>/`, e o visual mora em strings de classes em `src/lib/cabine-v2/classes.ts`, reaproveitadas entre painéis (a Atenção usa as de Tarefas). A navegação do shell são oito pontos sem rótulo (`src/components/carousel/carousel.tsx`).

Referências visuais (cada critério de tela aponta para a prancheta):
- Canvas: https://claude.ai/artifact/A7iCXwYZP7V9AmWagxaSYz (pranchetas "Hoje", "Agenda", "Atenção", "Hoje · precision escuro", "Hoje · ambient escuro", "Atenção · cockpit claro")
- Design system: https://claude.ai/artifact/FL8v3i51E9LH6uiNaY4NZ2 (componentes NavRail, StatusBadge e HeroNumeral)

## Objetivo
O shell do carrossel passa a ter o trilho lateral com o ícone e o estado de cada painel e um cabeçalho de 40 px, os padrões visuais da v3 viram componentes React testados em `src/components/ui/`, e o design system do Claude passa a ser gerado a partir do código, que continua sendo a fonte da verdade.

## Comportamento esperado
1. **Componentes em `src/components/ui/`** (um arquivo por componente, com teste ao lado), só com tokens `--v2-*` e variantes de identidade do `globals.css`, sem token de cor novo:
   - `NavRail`: lista de painéis com ícone, rótulo acessível, item atual e selo opcional (item 3);
   - `PanelHeader`: marca, título do painel, espaço opcional para o estado da fonte e as ações (engrenagem);
   - `StatusBadge`: etiqueta em três níveis com forma e cor: crítico (▲, `--v2-danger`), pede ação (●, `--v2-accent`), informativo (○, `--v2-muted`), sempre com o rótulo escrito;
   - `HeroNumeral`: o número herói na fonte display da identidade, `tabular-nums`, nos tamanhos `xl` (124 px), `l` (88 px), `m` (56 px) e `s` (32 px), com rótulo e unidade opcionais;
   - `SegmentedControl`: grupo de botões de 44 px com rótulo, contagem opcional e `aria-pressed`, o ativo preenchido em `--v2-accent`;
   - `Pager`: anterior, "N de M" e próxima, com os controles de 44 px da Agenda;
   - `Card`: superfície com fio e raio da identidade (`--v2-surface`, `--v2-border`, `--v2-radius-card`; translúcida e sem fio no `ambient`).
   Só `NavRail` e `PanelHeader` entram em uso nesta issue. Os outros cinco ficam prontos, testados e mostrados na amostra `/cabine-v2`, e os painéis passam a usá-los nas próprias migrações.
2. **Trilho lateral (paisagem e larguras ≥ 600 px):** coluna de 56 px à esquerda, depois da área segura esquerda, com um item de 44 × 44 px por painel visível, na ordem de `/settings`, centrada na altura. Ícones de 22 px (os atuais de `src/components/cabine-v2/icons.tsx`, mais os que faltarem por painel, no mesmo traço). Item atual: fundo `--v2-surface-raised`, ícone em `--v2-accent`, barra de 3 × 20 px em `--v2-accent` na borda esquerda e `aria-current="true"` (forma, não só cor); os outros em `--v2-muted` (`--v2-foreground` no hover com mouse). Se a altura útil não couber todos os itens, o trilho rola na vertical, sem barra visível. **Estreita (até 599 px):** os mesmos itens numa barra inferior de 44 px acima da base segura, onde hoje ficam os pontos. As setas de mouse saem: o trilho já é clicável; o teclado continua trocando de painel pelas setas.
3. **Selos de estado** no item de cada painel, decorativos (`aria-hidden`), com o estado repetido no nome acessível do item:
   | Painel | Quando | Selo | Nome acessível |
   | --- | --- | --- | --- |
   | Atenção | total das seis categorias > 0 | número em `--v2-on-danger` sobre `--v2-danger` (pílula de 18 px; "99+" acima de 99) | "Ir para o painel Atenção, 7 pedem você" |
   | Tarefas | alguma tarefa atrasada | ▲ de 12 × 10 px em `--v2-danger` | "…, 2 atrasadas" |
   | Agenda | um compromisso de hoje começa em até 30 min e ainda não começou | ponto de 8 px em `--v2-accent` | "…, compromisso em 28 min" |
   | Produtividade | pomodoro ou timer rodando ou pausado | anel de 2,5 px em `--v2-accent` com a fração que falta (fixo na pausa) | "…, foco rodando" / "…, timer pausado" |
   | Spotify | tocando | três barras de 2 px em `--v2-accent`, paradas | "…, tocando" |
   Hoje, Clima e Mapa Windy não têm selo. O selo usa só o último retrato que a fonte já tem (`ready` ou `stale` com dado); com `loading`, `error`, `unauthorized` ou sem dado, não há selo. **O trilho nunca dispara busca nem muda o intervalo de nenhuma fonte**: painéis fora da tela continuam pausados como hoje.
4. **Cabeçalho do painel** (`PanelHeader`, no lugar da barra superior de 44 px): 40 px abaixo do topo seguro, à direita do trilho: "skopia" em Atkinson 600, 13 px, `--v2-muted`, um "/" e o título do painel atual em 600, 15 px, `--v2-foreground` (truncado com reticências); à direita, o espaço do estado da fonte e a engrenagem "Configurações" de 44 px (sem ela com o modo noturno ativo, como hoje). O espaço do estado fica vazio nesta issue: cada painel passa o próprio `SourceStatus` para lá quando migrar, e até lá o estado continua dentro do painel.
5. **Reserva do shell:** `--shell-inset-left` passa a somar os 56 px do trilho na larga, e `--shell-inset-top` usa 40 px em vez de 44 px. Em 667 × 375 a área do painel fica com 587 × 323 px (era 635 × 323). A moldura comum (`PANEL_FRAME_CLASS`) continua a única reserva; nenhum painel muda por dentro nesta issue e todos têm de caber sem rolagem nem colisão na área nova.
6. **Expressão por identidade** (a árvore de acessibilidade é a mesma nas três):
   | Elemento | `precision` | `ambient` | `cockpit` |
   | --- | --- | --- | --- |
   | Item atual do trilho | raio de 4 px, fio de 1 px em `--v2-border` | raio de 16 px, sem fio | raio de 12 px |
   | Título no cabeçalho | Atkinson Mono, caixa alta, 0,12em | caixa normal | caixa normal |
   | `StatusBadge` | caixa alta, Atkinson Mono, raio de 2 px | pílula | raio de 6 px |
   | `Card` | fio, raio de 5 px | translúcido, sem fio, raio de 24 px | fio, raio de 18 px |
7. **Movimento:** o fundo do item atual troca em 200 ms `ease-out`; com `prefers-reduced-motion: reduce`, 0 s. Os selos não se movem; o anel da Produtividade muda em degraus de 1 s, como o anel do painel.
8. **Fora do carrossel, nada muda:** login, modo noturno, `/settings` e a lista vazia (barra com marca e engrenagem, sem trilho).
9. **Design system gerado a partir do código:** `make ds-tokens` lê as paletas de `src/lib/cabine-v2/tokens.ts` (que o `globals.test.ts` já garante iguais ao `globals.css`), os tokens noturnos, as fontes e os raios por identidade, e grava `docs/design-system/tokens.json` no formato do design system (as 11 cores `--v2-*`, a atmosfera e os 3 tokens noturnos como 15 tokens × 6 temas, tipografia, espaçamento, raios por identidade e as medidas `target-min`, `rail-width`, `rail-item`, `header-height`). Um teste falha se o arquivo versionado não bater com o que o comando gera; como o `tokens.ts` já é testado contra o CSS, uma mudança no `globals.css` sem regenerar quebra um dos dois testes. Depois do merge, o agente republica o design system "Skopia Cabine" a partir desse arquivo, e ninguém edita token direto no design system.
10. **Documentação:**
    - `docs/design.md` ganha a seção "Cabine v3 (fundações)": princípios (herói por tela, trilho vivo, forma além de cor, piso de 15 px em listas), trilho, selos, cabeçalho, reserva, componentes de `src/components/ui/` e os links do canvas e do design system; o "Histórico" ganha uma linha;
    - a seção "Projeto" do `AGENTS.md` ganha uma linha: telas novas ou mudadas são desenhadas no canvas do projeto, a spec linka a prancheta de cada estado, e os tokens do design system vêm de `make ds-tokens`.

## Telas
Estados do shell: padrão (sem selos), todos os selos ativos ao mesmo tempo, Atenção com "99+", painel atual com selo, poucos painéis visíveis (3), lista vazia, modo noturno por cima. Viewports do gate (paisagem 667 × 375, retrato 375 × 667, tablet e desktop), mais 812 × 375 com as áreas seguras do iPhone XS, nas três identidades e nos dois temas, com cada um dos oito painéis atuais na área nova, sem rolagem e sem colisão. Capturas em `e2e/telas/carrossel.spec.ts`. Referência: o trilho e o cabeçalho das pranchetas "Hoje", "Agenda" e "Atenção" e das três variações de identidade.

## Critérios de aceite
| ID | Critério | Verificação |
|---|---|---|
| CA1 | Os sete componentes de `src/components/ui/` existem, com teste unitário cada, renderizam nas três identidades e nos dois temas, e aparecem na amostra `/cabine-v2`. | automática — Vitest + e2e da amostra |
| CA2 | Na larga, o trilho fica à esquerda com um item de 44 × 44 px por painel visível, na ordem de `/settings`; na estreita, os mesmos itens numa barra inferior de 44 px. Os pontos e as setas de mouse não existem mais. | automática — unitário do `NavRail` + e2e `carousel-shell.spec.ts` |
| CA3 | Item atual com `aria-current="true"`, fundo, cor e barra; tocar num item troca de painel; teclado e swipe continuam funcionando. | automática — unitário + e2e |
| CA4 | Cada selo da tabela do item 3 aparece só na sua condição, some sem dado ou com erro, e repete o estado no nome acessível. | automática — unitário da função que calcula os selos + e2e com os fakes |
| CA5 | O trilho não cria assinatura que busque dados: com o painel de uma fonte fora da tela, o número de requisições a ela não muda com o trilho montado. | automática — unitário do runtime + e2e contando requisições aos fakes |
| CA6 | Cabeçalho de 40 px com marca, título truncado e engrenagem de 44 px; sem engrenagem com o modo noturno ativo. | automática — unitário + e2e |
| CA7 | Em 667 × 375 a área do painel tem 587 × 323 px, e os oito painéis cabem nela sem rolagem nem colisão, nos estados das capturas atuais, nas 4 viewports, em 812 × 375, nas 3 identidades e nos 2 temas. | automática — e2e de telas e de colisão |
| CA8 | Contraste: o número do selo (`--v2-on-danger` sobre `--v2-danger`) ≥ 4,5:1 e os selos gráficos ≥ 3:1 sobre `--v2-canvas` e `--v2-surface-raised`, nas seis paletas. | automática — `globals.test.ts` |
| CA9 | Com `prefers-reduced-motion: reduce`, nenhuma transição no trilho. | automática — e2e |
| CA10 | `make ds-tokens` gera `docs/design-system/tokens.json` igual ao versionado, e o teste falha se o `globals.css` mudar sem regenerar. | automática — Vitest |
| CA11 | `docs/design.md` e `AGENTS.md` atualizados como no item 10. | manual — revisão do PR |
| CA12 | O trilho e o cabeçalho, no iPhone XS em paisagem, ficam como nas pranchetas do canvas e são aprovados pelo Fernando. | manual — portão estético humano |
| CA13 | `make lint`, `make test` e `make e2e` verdes. | automática — CI |

## Fora de escopo
- Migrar o conteúdo de qualquer painel para a v3 (herói de 124 px, listas de 15 px, segmentado em Tarefas e Atenção, "em 28 min", "Termina às…", estado da fonte no cabeçalho): uma issue por painel depois desta.
- Login, modo noturno e `/settings`.
- Empacotar os componentes React no design system do Claude para o canvas montá-los (avaliar depois).
- Republicação automática do design system pelo CI (exige credencial fora do repo).
- Mudanças no template da fábrica (repositório `fabrica`).

## Desenho técnico
- **Componentes:** `src/components/ui/*.tsx`, sem estado próprio além do necessário, com as classes nos próprios arquivos (não em `classes.ts`). As variantes `precision:`, `ambient:` e `cockpit:` já existem no `globals.css`.
- **Shell:** `carousel.tsx` troca `Brand`, indicadores e setas por `PanelHeader` e `NavRail`; `Panel` ganha `icon` (chave do ícone) e, opcionalmente, `status` (o nó do estado da fonte, usado pelas migrações). `panels.tsx` passa o ícone de cada painel. O CSS das variáveis `--shell-inset-*` no `globals.css` muda como no item 5.
- **Selos:** função pura `railBadges(snapshots, now)` em `src/lib/cabine-v2/rail-badges.ts`, que recebe os retratos de atenção, tarefas, agenda, produtividade e Spotify e devolve o selo e o sufixo acessível de cada painel. Os retratos vêm de uma leitura passiva no runtime (`peek`/assinatura passiva em `src/lib/runtime/runtime.ts`), que devolve o último retrato e avisa quando muda, sem contar como assinante ativo para o agendamento de buscas.
- **Tokens do design system:** `scripts/ds-tokens.ts` (executado por `make ds-tokens` com o `tsx` já usado no projeto, ou um script Node sem dependência nova), importando `src/lib/cabine-v2/tokens.ts` e `src/lib/cabine-v2/fonts.ts`; saída em `docs/design-system/tokens.json`; teste em `scripts/ds-tokens.test.ts` no projeto `unit` do Vitest.

## Testes
- Unitários: os sete componentes; `railBadges` com cada condição, limite de 30 min, "99+" e ausência de dado; leitura passiva do runtime; `ds-tokens` contra o arquivo versionado; contraste dos selos.
- e2e: `carousel-shell.spec.ts` e `carousel.spec.ts` atualizados para o trilho; selos com os fakes do kairo, GitHub e Spotify; contagem de requisições com o trilho; colisão dos oito painéis na área nova; capturas em `e2e/telas/carrossel.spec.ts`.

## Passos de produção
Nenhum: sem migração, variável de ambiente ou serviço novo. Depois do merge, o agente republica o design system com o `tokens.json` gerado.

## Riscos e dúvidas
- **Área do painel 48 px mais estreita** (635 → 587 px em 667 × 375): os painéis com coluna lateral (Tarefas, Atenção, Produtividade) são os mais apertados. Se algum não couber, ajusta-se só o mínimo da coluna dele nesta issue, registrado no `docs/design.md`.
- **Leitura passiva do runtime** é API nova: se ela complicar o runtime, a alternativa é o trilho ler só o cache do `localStorage` (`readCache`), sem aviso de mudança, atualizando quando o painel troca.
- **iPhone XS:** 44 px de área segura de cada lado em paisagem; o trilho fica depois dela. A homologação física fecha o CA12.
- **Swipe:** o trilho fica fora da área do swipe do trilho de painéis; tocar nele não deve iniciar arrasto.

## Histórico
- 2026-12-11: rascunho a partir do canvas da v3; divisão "fundação + shell primeiro" escolhida pelo Fernando.
- 2026-12-11: aprovada (`spec-aprovada`) e implementada. Ajustes na implementação: (1) a reserva do topo continua em 44 px, porque a engrenagem de 44 px fica presa ao topo e passa 4 px da linha de 40 px do cabeçalho; a base da larga volta a 8 px, e a área em 667 × 375 fica nos 587 × 323 px do item 5; (2) um painel fora da tela tem a fonte em `paused` com o último dado, e esse dado vale para o selo (no Spotify, só até 2 min); (3) a coluna lateral de Tarefas caiu de 15rem para 13rem de mínimo, como previsto nos riscos; (4) a API passiva é `subscribePassive` no runtime e `usePassiveSource` no React.
