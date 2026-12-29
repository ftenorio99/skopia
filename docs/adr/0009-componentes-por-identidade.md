# ADR 0009: componentes de apresentação próprios na identidade Evangelion

**Status:** aceito · **Data:** 2026-12-29 · **Origem:** issue #122

## Contexto
Até aqui, uma identidade do Cabine v2 só trocava tokens e variantes de CSS: o `docs/design.md` proibia árvores de componentes por identidade e movimento sem ação do usuário. O usuário pediu uma identidade feita com os componentes do [Evangelion UI](https://www.ff.bio/ui/evangelion/docs/installation) (dígitos de 7 segmentos, placas de estado, medidor em células, alarmes), com os alarmes piscando e "todas as suas especificidades". Tokens não chegam lá: o kit é código React próprio, copiado para o projeto, sobre a biblioteca `@ui-sdk/react`.

## Decisão
- A identidade `eva`, e só ela, pode trocar **componentes de apresentação**. Dados, estado, ações, textos e regras continuam num lugar só: as telas calculam tudo e passam pronto à peça da `eva` por propriedades.
- Os pontos de troca perguntam `useIsEva()` (`src/components/cabine-v2/identity-context.tsx`), alimentado pela identidade que o servidor resolveu. O que é só visual (trilho, cabeçalho) continua por CSS.
- O código do kit fica em `src/components/evangelion/`, só os arquivos usados, cada um com a origem, a licença e as mudanças no topo e o texto da MIT em `LICENSE.txt`. As peças do skopia que o usam ficam em `src/components/eva/`.
- As variáveis `--eu-*` do kit apontam para as `--v2-*` (`src/components/eva/eva.css`): tema, cor de ação e testes de contraste valem também nesses componentes.
- O kit, o CSS dele e o `@ui-sdk` só são baixados com a `eva` ativa, por um único `import()` em `src/components/eva/lazy.tsx`.
- `@ui-sdk/react` e `@ui-sdk/core` ficam na versão exata que o kit usa, `0.1.0-beta.24`.
- A regra "Nada se mexe sozinho" ganha uma exceção, também só na `eva`: os alarmes e o Hex Field. Limites: no máximo 3 piscadas por segundo; tudo para no modo noturno, com a página oculta e em painel fora de vista; com "Reduzir movimento", os alarmes ficam acesos sem piscar; som só com a preferência "Visual e som".

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Só tokens e CSS, como nas outras sete | Não entrega os componentes que o usuário escolheu na #122 |
| Trocar os componentes das oito identidades pelo kit | Muda o visual aprovado das outras e leva o peso do kit a todas |
| Instalar o kit pela CLI do shadcn, com o `EvaShell` e as nove fontes dele | Traz tema, fontes e pós-processamento WebGPU que não são usados e um segundo sistema de tokens |
| `next/dynamic` para carregar as peças | Soma cerca de 1,2 KB gzip ao pacote de todas as identidades, acima do limite da spec, e pré-carrega um pedaço que o build não gera (404) |

## Consequências
- Mudança de layout ou de texto em Hoje e Produtividade exige conferir também a `eva` (`e2e/evangelion.spec.ts`).
- Com `React.lazy`, o Next não põe o CSS das peças no HTML do servidor. O `globals.css` esconde o carrossel da `eva` até a folha chegar, com um limite de 3 s.
- Na `eva`, as fases do pomodoro e as durações do timer são um grupo de rádios (o Segmented Control do kit), e não botões com `aria-pressed`: mesmos nomes, mas uma parada de Tab por grupo e setas para trocar.
- O `@ui-sdk` está em beta. A versão fixa e o isolamento na pasta limitam o estrago de uma quebra; atualizar é um PR próprio.
- As telas que ainda não têm peças da `eva` usam os componentes comuns com os tokens dela, até as próximas etapas.
