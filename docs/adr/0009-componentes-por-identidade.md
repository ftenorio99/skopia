# ADR 0009: componentes de apresentação próprios na identidade Evangelion

**Status:** aceito · **Data:** 2026-12-29 · **Origem:** issue #122, estendido pela #130, pela #138, pela #140, pela #154 e pela #164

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

## Extensão: identidade Glass (#140, 2026-12-29)
A `glass` é a quarta identidade com componentes próprios, com as mesmas regras e os mesmos limites:

- **Kit:** [shadcn-glass-ui](https://github.com/Artyhoo/shadcn-glass-ui-library) (commit `32d7625`, de Artyhoo) em `src/components/glass-ui/`; as peças do skopia em `src/components/glass/`. Só os arquivos usados: o pacote do npm traria `recharts`, `framer-motion`, `cmdk` e outras dependências sem uso, e as folhas globais dele redefinem raios e desfoques do Tailwind. Nenhuma dependência nova: abas e diálogo usam o Radix que já está no projeto.
- **Licença:** o arquivo `LICENSE` do repositório é Apache 2.0, e o README, o `package.json` e o npm dizem MIT. Vale a mais exigente, a Apache; o `LICENSE.txt` da pasta registra a divergência.
- **Registro:** ganhou a peça opcional `SessionSteps`, as marcas das sessões do pomodoro.
- **Fundo:** a peça `Page`, no layout raiz, desenha o fundo de luzes atrás de todas as telas. `--v2-canvas` e `--v2-atmosphere` continuam sendo as cores para quando a folha da identidade não chegou, e um teste próprio mede o texto sobre as luzes.
- **Movimento:** as luzes entram na exceção de "Nada se mexe sozinho", só na `glass`. São degradês que só mudam de `transform`, sem `filter`. Se pesarem no iPhone 8, ficam paradas.
- **Semântica:** o Segmented Control e o Stepper do kit se anunciam como abas sem painel. O primeiro virou um grupo de rádios, como na `eva`; o segundo, marcas decorativas ao lado do texto "N sessões", para a árvore de acessibilidade ser a das outras identidades.

## Extensão: identidade Neobrutal (#154, 2026-12-30)
A `neobrutal` é a quinta identidade com componentes próprios, com as mesmas regras e os mesmos limites:

- **Kit:** [neobrutalism-components](https://github.com/ekmas/neobrutalism-components) (MIT, commit `d9bc689`, de Samuel Breznjak) em `src/components/neobrutalism/`; as peças do skopia em `src/components/neobrutal/`. Só os arquivos usados e nenhuma dependência nova: o kit usa o Base UI, e as abas e o diálogo ficaram com o Radix que já está no projeto; a faixa corrida é CSS, sem a `react-fast-marquee`.
- **Registro:** nenhuma peça nova. As fases da Produtividade são rádios nativos, como na `eva` e na `glass`.
- **Sombra:** é a única identidade com sombra, exceção à "Escada de luminância" do `docs/design.md`. A sombra dura de 4 px sem desfoque é o desenho do kit e não comunica nada sozinha: estado e hierarquia continuam na cor, no texto e na posição.
- **Duas camadas de cor:** as cores vivas do kit só preenchem, sempre com texto ou ícone preto em cima; como texto, vale o `--v2-accent` ajustado. As vivas ficam em `src/components/neobrutal/neobrutal.css`, com o contraste medido em teste próprio.
- **Algarismos:** a DM Sans não tem algarismos tabulares, e cada um vai numa célula de largura fixa, como na `cosmic`.
- **Foco:** o anel usa a cor de destaque e fica afastado 2 px do controle. Ele encosta no fundo, no cartão ou no contorno preto, nunca no preenchimento vivo, contra o qual nenhuma cor chegaria a 3:1 nos dois lados.

## Extensão: identidade Caderno (#164, 2026-12-30)
A Caderno é a sexta identidade com componentes próprios, com as mesmas regras e os mesmos limites:

- **Kit:** [sketchbook-ui](https://github.com/SarthakRawat-1/sketchbook-ui) (MIT, commit `1377765`) em `src/components/sketchbook-ui/`; as peças do skopia em `src/components/sketch/`. Só os arquivos usados e nenhuma dependência nova: o kit não tem nenhuma, e as abas e o diálogo usam o Radix que já está no projeto, porque o Modal do kit traz textos fixos em inglês.
- **Três papéis, dois códigos:** o usuário pediu branco, grafite e quadro de escola. A identidade tem só dois temas, então são dois códigos com as mesmas peças: `sketch` (Branco e Grafite) e `sketch-board` (Quadro de escola; o claro dele repete o Branco). Assim não há migração nem campo novo, e o cookie continua guardando só a identidade. Em Configurações, os dois viram um cartão só, e o grupo Tema oferece os três papéis (`SKETCH_PAPERS` em `src/lib/preferences/options.ts`).
- **Contorno:** o kit mede cada elemento com `ResizeObserver` e redesenha o SVG. Aqui o SVG estica com o elemento e o traço mantém a espessura (`vector-effect: non-scaling-stroke`), sem medir nada.
- **Sem filtros:** a textura de papel do kit é um ruído em filtro SVG. No Chromium, ela muda cada cor em no máximo 4 de 255, e o custo é redesenhar com filtro em toda peça; ficou de fora. As sombras são uma cópia deslocada da forma, sem desfoque, e também são só desenho (exceção à "Escada de luminância", como na `neobrutal`).
- **Letra manuscrita:** a Caveat só aparece em relógio, números grandes, títulos, abas e botões, com 18 px ou mais; o resto do texto continua na Atkinson. Os algarismos dela não têm a mesma largura e vão em células fixas, como na `cosmic`.
- **Tokens v1:** o texto secundário e o vermelho do Cabine v1 não passam em 4,5:1 sobre o verde do quadro. O bloco escuro da `sketch-board` redefine os dois, e o teste de contraste lê essa redefinição.
