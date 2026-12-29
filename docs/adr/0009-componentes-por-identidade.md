# ADR 0009: componentes de apresentação próprios na identidade Evangelion

**Status:** aceito · **Data:** 2026-12-29 · **Origem:** issue #122, estendido pela #130 e pela #138

## Contexto
Até aqui, uma identidade do Cabine v2 só trocava tokens e variantes de CSS: o `docs/design.md` proibia árvores de componentes por identidade e movimento sem ação do usuário. O usuário pediu uma identidade feita com os componentes do [Evangelion UI](https://www.ff.bio/ui/evangelion/docs/installation) (dígitos de 7 segmentos, placas de estado, medidor em células, alarmes), com os alarmes piscando e "todas as suas especificidades". Tokens não chegam lá: o kit é código React próprio, copiado para o projeto, sobre a biblioteca `@ui-sdk/react`.

## Decisão
- A identidade `eva`, e só ela, pode trocar **componentes de apresentação**. Dados, estado, ações, textos e regras continuam num lugar só: as telas calculam tudo e passam pronto à peça da `eva` por propriedades.
- Os pontos de troca perguntam `useIsEva()` (`src/components/cabine-v2/identity-context.tsx`), alimentado pela identidade que o servidor resolveu. O que é só visual (trilho, cabeçalho) continua por CSS.
- O código do kit fica em `src/components/evangelion/`, só os arquivos usados, cada um com a origem, a licença e as mudanças no topo e o texto da MIT em `LICENSE.txt`. As peças do skopia que o usam ficam em `src/components/eva/`.
- As variáveis `--eu-*` do kit apontam para as `--v2-*` (`src/components/eva/eva.css`): tema, cor de ação e testes de contraste valem também nesses componentes.
- O kit, o CSS dele e o `@ui-sdk` só são baixados com a `eva` ativa, por um único `import()` em `src/components/cabine-v2/kit.tsx`.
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

## Extensão: identidade Sci-Fi (#130, 2026-12-29)
A `scifi` é a segunda identidade com componentes próprios, com as mesmas regras e os mesmos limites acima:

- Os pontos de troca perguntam também `useIsScifi()`. O kit [scificn/ui](https://github.com/baxy5/scificn-ui) (commit `8b06737`) fica em `src/components/scificn/`, e as peças do skopia em `src/components/scifi/`, com um `import()` próprio. O que as duas identidades dividem (carga preguiçosa, pior estado das fontes, aviso de compromisso) saiu da `eva` para módulos comuns.
- **Licença:** o repositório do kit não tem arquivo de licença. O site diz "Copy-paste components into your project and own the code", e o usuário aprovou copiar com crédito. O `LICENSE.txt` da pasta registra isso; se o autor publicar uma licença, ela substitui o texto.
- Os componentes do kit que dependem do Radix usam `@radix-ui/react-dialog` e `@radix-ui/react-tabs`, em versão exata.
- O pulso do kit, que apaga o texto até 60%, virou um pulso só na borda. O fundo do diálogo não tira o foco dele, para as setas não trocarem o painel atrás.
- Uma terceira identidade com kit próprio deve trocar os `if` por identidade por um registro de peças, em vez de somar mais um ramo em cada tela.

## Extensão: identidade Cosmic e registro de peças (#138, 2026-12-29)
A `cosmic` é a terceira identidade com componentes próprios, com as mesmas regras e os mesmos limites. Com ela, os `if` por identidade viraram um registro, como a extensão anterior pedia:

- **Registro:** `src/components/cabine-v2/kit.tsx` diz quais peças cada identidade troca. As telas chamam `useKit()` e usam a peça do ponto, ou o elemento comum quando não há peça; nenhuma tela pergunta mais pelo nome da identidade. `useIsEva()` e `useIsScifi()` deixaram de existir. Uma identidade nova com kit próprio só entra no registro e na pasta dela.
- **Carga:** cada identidade tem o próprio `import()`, com as peças, o CSS e as bibliotecas dela.
- **Kit:** [Cosmic UI](https://cosmic-ui.com/) (commit `847dc60`, MIT, da Left4code) em `src/components/cosmic-ui/`; as peças do skopia em `src/components/cosmic/`. As molduras Bevel, Slant e Bracket e as peças Signal Meter, Orbit Loader e Glitch Text só existem no site, que as oferece de graça sem dizer a licença delas à parte. O `LICENSE.txt` da pasta registra isso.
- **Bibliotecas:** `@left4code/svg-renderer`, que desenha as molduras no tamanho de cada peça, e `@zag-js/react`, `@zag-js/tabs` e `@zag-js/dialog`, em versão exata.
- **Movimento:** as entradas do kit entram na exceção de "Nada se mexe sozinho", só na `cosmic`: tocam uma vez, quando o painel aparece. O `blinky` do kit apaga três vezes em 0,5 s e foi alongado para 1,4 s, para caber em 3 piscadas por segundo.
- **Numerais:** a Orbitron não tem algarismos tabulares. Cada um vai numa célula de largura fixa (`CosmicDigits`), e o leitor de tela lê o texto inteiro.
