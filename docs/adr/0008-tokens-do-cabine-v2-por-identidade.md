# ADR 0008: tokens do Cabine v2 por identidade, isolados dos tokens atuais

**Status:** aceito · **Data:** 2026-12-07 · **Origem:** issue #63

## Contexto
O M6 do PRD leva o skopia ao Cabine v2, com três identidades que o usuário escolhe (`precision`, `ambient`, `cockpit`, F17). Cada identidade tem variante clara e escura, governadas por tokens semânticos, e a escolha fica no servidor (F12, ADR 0005). O operador decidiu na triagem da #63 que a fundação **não** muda o visual das telas atuais: cada tela adota o Cabine v2 na própria issue (#64 a #72), e cada adoção passa pelo portão estético humano. O operador também decidiu que cada identidade tem o próprio acento padrão, que a cor de ação continua personalizável e que entra a opção "Cor da identidade", sem resetar as preferências guardadas. Hoje os tokens do Cabine v1 (`--background`, `--card`, `--accent`…) vivem em `src/app/globals.css`, trocados pela classe `dark`/`light` e por `data-accent` no `<html>`. Vários desses nomes coincidem com os do contrato semântico proposto no DESIGN-SKOPIA-002 §3 (`--accent`, `--border`, `--muted`).

## Decisão
- Os tokens do Cabine v2 levam o prefixo `--v2-` (`--v2-canvas`, `--v2-surface`, `--v2-accent`…) e vivem em `src/app/globals.css`, em blocos `[data-identity="<id>"].dark` e `[data-identity="<id>"].light`. Os tokens v1 continuam com os mesmos nomes e valores. Uma tela só muda quando passa a usar os tokens `--v2-*` (ou os utilitários `v2-*` do Tailwind), e isso acontece na issue dela.
- O `<html>` recebe `data-identity` (a identidade resolvida) e `data-accent-choice` (a escolha de acento para o v2: `identity` ou uma das cinco cores). O `data-accent`, que alimenta o v1, continua com o mesmo valor de hoje. Os blocos `[data-accent-choice="<cor>"]` trocam só o `--v2-accent` (e o `--v2-focus`, `--v2-on-accent`) da paleta. Sem cor explícita, vale o acento da identidade.
- Qualquer elemento que declare `data-identity`, a classe de tema e `data-accent-choice` resolve a própria paleta. É assim que uma página mostra várias identidades lado a lado.
- As cores v2 são escritas em `oklch()`, sem fallback sRGB escrito à mão (o build do Tailwind CSS 4, pelo Lightning CSS, já gera um hex e a versão `lab()` sozinho). O piso de navegadores já é o do Tailwind CSS 4 (Safari 16.4+, Chrome 111+, Firefox 128+), e todos eles têm `oklch()`.
- As fontes display de cada identidade são carregadas pelo `next/font/google` num módulo próprio do Cabine v2, importado só pelas rotas que já adotaram o v2. Elas sobem para o layout raiz quando a primeira tela compartilhada adotar o v2.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Reaproveitar os nomes atuais (`--background`, `--accent`…) com valores por identidade | Muda todas as telas de uma vez, contra a decisão do operador de adotar o v2 aos poucos e com aprovação estética por entrega |
| Congelar o v1 com um atributo `data-cabine="v1"` e substituir os tokens | Exige tocar todas as telas atuais para marcá-las, sem ganho sobre o prefixo |
| Arquivo CSS separado para o v2 | Duplica a configuração do `@theme` do Tailwind e espalha a fonte da verdade, que o `docs/design.md` põe no `globals.css` |
| Hex sRGB com OKLCH só na documentação | Perde a escada perceptual que motivou o Cabine v2 (RES-SKOPIA-002), sem ganho de compatibilidade dentro do piso do Tailwind 4 |
| Fontes display no layout raiz desde já | Todas as rotas passariam a baixar três famílias que nenhuma tela usa ainda |

## Consequências
- Por um tempo, o `globals.css` tem dois conjuntos de tokens. Cada issue do M6 migra as próprias telas para os `--v2-*`. Quando a última tela v1 migrar, uma issue `refactor` remove os tokens v1 e o prefixo pode cair.
- Um teste impede que telas fora das já migradas usem os tokens `--v2-*` por acidente.
- Toda paleta e toda cor de ação explícita passam por um teste de contraste calculado a partir dos valores `oklch()` do `globals.css`.
- A opção "Cor da identidade" já existe no servidor (`accent = 'identity'`), mas o controle em `/settings` entra só com o seletor de identidades (#64).
