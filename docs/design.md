---
name: Cabine
colors:
  light:
    background: "#f6f3ee"
    foreground: "#1c1a17"
    card: "#fffdf9"
    muted: "#ebe6de"
    muted-foreground: "#5f5a52"
    accent: "#007a3a"
    primary: "#1c1a17"
    primary-foreground: "#f6f3ee"
    destructive: "#b42318"
    border: "#d9d2c6"
    ring: "#007a3a"
  dark:
    background: "#010101"
    foreground: "#eeeeee"
    card: "#070707"
    muted: "#161616"
    muted-foreground: "#868686"
    accent: "#00c66d"
    primary: "#eeeeee"
    primary-foreground: "#010101"
    destructive: "#f14d4c"
    border: "#2e2e2e"
    ring: "#00c66d"
typography:
  sans: Atkinson Hyperlegible Next
  mono: Atkinson Hyperlegible Mono
rounded: 14
shadows: nenhuma em repouso; só o botão primário ganha 0 1px 4px rgba(0,0,0,0.6) no hover
---

# Design system do skopia: Cabine

Fonte da verdade do visual do skopia. Os tokens do cabeçalho e as regras abaixo valem para todas as telas, e a implementação deve segui-los. No código, eles vivem em `src/app/globals.css` (variáveis CSS mapeadas no `@theme` do Tailwind), e nenhum componente usa valor solto. O arquivo muda por PR, como qualquer documento ([ADR 0009 da fábrica](https://github.com/ftenorio99/fabrica/blob/main/docs/adr/0009-aprovacao-visual-sem-ferramenta-de-design.md)).

## Marca e estilo

O skopia é um instrumento de mesa: um celular deitado em paisagem, lido de relance e ignorado o resto do tempo. A identidade parte da "Cockpit" do Focus Dock (`DESIGN.md` e `PRODUCT.md` dele), que o dono considera o padrão de refinamento: "glanceable, not engaging", tecnologia calma.

- **Escuro por padrão:** o tema escuro é o padrão; o claro existe para ambiente claro e é escolhido em Configurações (F12, #10). O tema sai do servidor como classe `dark` ou `light` no `<html>`; o login usa sempre o escuro.
- **Escada de luminância:** a hierarquia entre superfícies vem só do brilho (fundo, cartão, controle, fio), nunca de sombra.
- **Um sinal só:** a cor de destaque (`--accent`) marca só estado ativo e foco, nunca decoração. Uma tela usa um destaque por vez.
- **Poucos controles, grandes:** até dois toques por ação, alvos de toque com pelo menos 44 px.
- **Nada se mexe sozinho:** sem animação que não responda a uma ação do usuário.

## Cores

| Uso | Claro | Escuro | Token |
| --- | --- | --- | --- |
| Fundo do app | `#f6f3ee` | `#010101` | `--background` |
| Texto principal | `#1c1a17` | `#eeeeee` | `--foreground` |
| Cartões e contêineres | `#fffdf9` | `#070707` | `--card` |
| Fundo de controles e campos | `#ebe6de` | `#161616` | `--muted` |
| Texto secundário, rótulos, placeholder | `#5f5a52` | `#868686` | `--muted-foreground` |
| Destaque de estado ativo | `#007a3a` | `#00c66d` | `--accent` |
| Fundo do botão primário | `#1c1a17` | `#eeeeee` | `--primary` |
| Texto do botão primário | `#f6f3ee` | `#010101` | `--primary-foreground` |
| Erro e ação destrutiva | `#b42318` | `#f14d4c` | `--destructive` |
| Fios, bordas de campo, divisórias | `#d9d2c6` | `#2e2e2e` | `--border` |
| Anel de foco | `#007a3a` | `#00c66d` | `--ring` |

- **Estados:** `--destructive` só para erro e ação destrutiva; `--accent` só para ativo e foco. Sucesso não ganha cor própria: o estado ativo já usa o destaque.
- **Contraste:** texto com pelo menos 4,5:1 sobre o fundo em que está. O `--muted-foreground` escuro foi clareado em relação ao Focus Dock (`#717171` dava 4,3:1) para passar dessa linha.
- **Cores de ação:** o `--accent` e o `--ring` acima são o verde, o padrão. Em Configurações, o usuário troca o par por uma das opções abaixo, aplicada por `data-accent` no `<html>`; nenhum outro token muda. Sem vermelho: o `--destructive` é só para erro.

  | Opção | Claro | Contraste (fundo / cartão) | Escuro | Contraste (fundo / cartão) |
  | --- | --- | --- | --- | --- |
  | Verde (`green`, padrão) | `#007a3a` | 4,93 / 5,38 | `#00c66d` | 9,24 / 8,92 |
  | Azul (`blue`) | `#1f5fc4` | 5,43 / 5,92 | `#5c9dff` | 7,68 / 7,41 |
  | Âmbar (`amber`) | `#8a5300` | 5,72 / 6,23 | `#e8a317` | 9,62 / 9,29 |
  | Violeta (`violet`) | `#6b3fc4` | 6,06 / 6,60 | `#a98bff` | 7,78 / 7,51 |
  | Ciano (`cyan`) | `#006d80` | 5,42 / 5,91 | `#1fbfd6` | 9,42 / 9,10 |

- **Modo escuro:** o mesmo papel de cada token, com a escada invertida. O modo noturno (F6) tem a própria escada de baixo brilho, fora destes tokens, na seção "Modo noturno".

## Tipografia

- **Texto (`sans`):** Atkinson Hyperlegible Next, pesos 400 (corpo) e 600 (títulos e botões).
- **Números (`mono`):** Atkinson Hyperlegible Mono com `tabular-nums`, para relógio, timers e qualquer número que muda, sem os dígitos pularem.
- **Carga:** pelo `next/font/google` em `src/app/layout.tsx`, expostas como `--font-sans` e `--font-mono`, com `display: swap` e subconjunto `latin`.
- **Por que essas:** as duas foram desenhadas pelo Braille Institute para legibilidade máxima, com letras de forma inconfundível (1, l e I; 0 e O), o que serve à leitura de relance a um braço de distância, ao sol e à noite (PRD, "Acessibilidade"). Substituem a Inter e a JetBrains Mono do Focus Dock, já que a Inter está na lista `overused-font` do Impeccable.
- **Escala:** rótulo 12 px em maiúsculas com espaçamento de 0,08em; corpo 14 px; título 16 px; título de tela 24 px; relógio principal do painel Hoje 64 px (peso 600, `tabular-nums`).

## Layout e espaçamento

- **Alvo principal:** celular em paisagem, 667 x 375 px (PRD, "Tela"). Cada painel ocupa exatamente uma tela, sem rolagem interna.
- **Computador e retrato (390 px de largura):** o conteúdo fica centrado, com a mesma escala; telas como o login usam uma coluna de no máximo 360 px.
- **Bordas seguras:** padding que respeita `env(safe-area-inset-*)` para o entalhe do celular deitado.
- **Escala de espaçamento:** múltiplos de 4 px. 8 px entre itens de um grupo (rótulo e campo), 16 px entre grupos (campo e campo), 24 px entre blocos (formulário e título).

## Profundidade

- Sem sombra em repouso. Uma camada acima fica um degrau mais clara (escuro) ou mais clara e quente (claro): fundo, cartão, controle.
- Só o botão primário ganha `0 1px 4px rgba(0,0,0,0.6)` no hover.
- Foco do teclado: anel de 3 px em `--ring`, afastado 2 px do elemento, em todo elemento interativo.
- Menus e modais, quando existirem, usam `--card` com fio de 1 px em `--border`.

## Formas

- Raio base de 14 px em botões, campos e cartões.
- Exceções: cartões grandes de painel 16 px; pontos de navegação e controles redondos, 9999 px.

## Componentes

### Botões

- **Primário:** fundo `--primary`, texto `--primary-foreground`, peso 600, altura mínima 44 px. Hover: opacidade 90% e a sombra única. Pressionado: escala 0,96 por 150 ms. Foco: anel em `--ring`. Desabilitado: opacidade 50% e sem ponteiro. Carregando: desabilitado, com o rótulo trocado pelo verbo no gerúndio (ex.: "Entrando…").
- **Fantasma:** sem fundo nem borda, texto `--muted-foreground`; hover leva o texto a `--foreground`.

### Campos de texto

- Fundo `--muted`, borda de 1 px em `--border`, texto `--foreground`, placeholder `--muted-foreground`, altura mínima 44 px.
- Rótulo visível acima do campo (nunca só placeholder), 12 px em maiúsculas, `--muted-foreground`.
- Foco: anel em `--ring`. Erro: borda em `--destructive` e `aria-invalid`. Desabilitado: opacidade 50%.

### Mensagem de erro de formulário

- Texto 14 px em `--destructive`, abaixo do botão, com `role="alert"`, sem ícone nem fundo.

### Cartões

- Fundo `--card`, fio de 1 px em `--border`, raio 16 px, sem sombra.

### Painel Clima

- Em paisagem, duas áreas lado a lado separadas por um fio em `--border`; em retrato, uma sobre a outra.
- Área "agora": nome do local em 12 px maiúsculas com 0,08em (`--muted-foreground`), ícone da condição de 40 px em `currentColor`, temperatura atual em `Atkinson Hyperlegible Mono` `tabular-nums` 64 px peso 600 e `↓ <mín>` / `↑ <máx>` de hoje em 16 px (`--muted-foreground` / `--foreground`).
- Área "5 dias": cinco colunas iguais, com o rótulo do dia em 12 px maiúsculas, o dia do mês em 12 px `tabular-nums`, o ícone de 24 px, a máxima em 14 px `--foreground` e a mínima em 14 px `--muted-foreground`.
- Rodapé de uma linha com o `SourceStatus` e `· HH:mm` da última atualização; em falha, a mensagem em `--destructive` e a ação (`Tentar de novo`, `Entrar` ou `Configurar`) em botão ou link fantasma, com alvo de 44 px.
- Sem local: "Local do clima não configurado." e o link "Configurar", centrados.
- No painel Hoje, uma linha de clima resumido logo abaixo da data, em até 28 px de altura: ícone de 20 px, temperatura atual em 16 px, `↓ <mín>` / `↑ <máx>` em 14 px e o nome do local em 12 px maiúsculas; sem local, a mensagem e o link "Configurar"; sem dado por falha, "Clima indisponível." em `--destructive`.

### Modo noturno

- A camada da SPEC-25 usa a própria escada de baixo brilho, fora dos tokens do tema: fundo `#000000` (`--night-background`), texto `#8f8f8f` (`--night-foreground`) e texto secundário `#767676` (`--night-muted`).
- Relógio principal `HH:MM` em `Atkinson Hyperlegible Mono` `tabular-nums` 80 px peso 600, seguido da data por extenso em 12 px maiúsculas com 0,08em em `--night-muted`; sem cartões, fios nem destaque.
- Clima resumido em uma linha (ícone de 20 px, temperatura de 16 px, mínima e máxima de 14 px) e a hora da última atualização em 12 px; sem local, "Local do clima não configurado."; sem dado por falha, "Clima indisponível.".
- O link "Configurações" fica no canto superior direito, em `--night-muted`, com alvo de 44 px; a camada cobre o carrossel e respeita `env(safe-area-inset-*)`.

### Painel Produtividade

- Duas abas no topo, "Pomodoro" e "Timer" (`role="tablist"`, alvo de 44 px), no estilo dos filtros do painel Tarefas: a aba atual com fundo `--muted` e texto `--accent`, a outra em `--muted-foreground`. Quando a aba de fora tem contagem rodando, o rótulo leva o restante em mono (`Timer · 04:12`); concluída, "· Concluído".
- Tempo em `Atkinson Hyperlegible Mono` `tabular-nums` 64 px peso 600, `MM:SS` (acima de 99 minutos, os minutos crescem: `180:00`). Abaixo, a fase ("Foco", "Pausa curta", "Pausa longa"), "Timer" ou "Concluído" em 12 px maiúsculas com 0,08em em `--muted-foreground` (no estado concluído, "Concluído" em `--accent` peso 600), e "Pausado" ao lado em `--foreground` na contagem pausada.
- Botões de fase e de duração lado a lado, com alvo de 44 px: o nome em 14 px e a duração (`25 min`) em 12 px mono; o atual com `aria-pressed="true"`, fundo `--muted` e texto `--accent`.
- Quatro marcadores de sessão de 10 px (borda de 1 px em `--accent`, preenchidos em `--accent`) e o texto `N sessões` em 12 px mono `--muted-foreground`.
- Controles: o principal ("Iniciar", "Continuar", "Próxima fase" ou, no timer concluído, "Dispensar") em botão primário; "Pausar", "Reiniciar" e "Dispensar" do pomodoro em botão de borda (`--border`, texto `--foreground`). Sem transição nem escala: o único movimento do painel é o número contando.
- Em paisagem, o tempo à esquerda e os botões à direita; em retrato, um sobre o outro.
- Ação que falha: "Não foi possível salvar a ação. Tente de novo." abaixo dos botões, no formato de "Mensagem de erro de formulário". Rodapé com o `SourceStatus`; sem dado por falha, "Produtividade indisponível." e "Tentar de novo" (fantasma); sem sessão, "Sessão encerrada." e "Entrar".

### Aviso de conclusão da produtividade

- Exibido sobre o carrossel quando uma contagem conclui durante a sessão enquanto outro painel está ativo e o modo noturno está desligado.
- Cartão discreto em `--card` com fio de 1 px em `--border`, ponto indicador em `--accent`, texto em 14 px ("Pomodoro concluído", "Timer concluído" ou ambos), botão "Abrir" em `--accent` e botão "Fechar" em `--muted-foreground`, ambos com alvo de pelo menos 44 px, sem cobrir "Configurações" nem bloquear a navegação.

### Alerta de preferência inválida

- Quando uma preferência guardada tem um valor que o app não reconhece, o campo usa o padrão e um alerta explica isso: texto 14 px em `--destructive` sobre `--card`, fio de 1 px em `--border`, raio 16 px, com `role="alert"`.
- Fixo no topo e centrado, acima do carrossel, deixando os cantos livres (lá ficam "Configurações" e "Voltar") e respeitando `env(safe-area-inset-*)`.
- Uma linha por preferência: qual é, que o padrão está valendo e um link para Configurações. O valor guardado não aparece.

### Tela de configurações

- Em `/settings`, aberta pelo link fantasma "Configurações" no canto superior direito da página inicial. Não é painel: coluna centrada de no máximo 480 px, com rolagem vertical.
- "Voltar" (link fantasma) no canto superior esquerdo; título de tela "Configurações"; "Sair" (botão fantasma) no fim, abaixo de um fio em `--border`.
- Tema e cor de ação em grupos de rádios com rótulo de grupo de 12 px em maiúsculas; a opção marcada ganha fundo `--muted`, e cada cor mostra uma amostra redonda no próprio destaque.
- Painéis em cartões, um por painel, com "Visível", "Inicial", "Subir" e "Descer" (os dois últimos desabilitados nas pontas); todo controle com alvo de pelo menos 44 px.
- Relógios (outros fusos) em cartões, até 4 itens, com campo de fuso IANA (`<datalist>` de fusos comuns), rótulo opcional (até 30 caracteres), botão "Remover" e botão "Adicionar relógio"; todo controle com alvo de pelo menos 44 px.
- Local do clima em quatro campos (nome, latitude, longitude e fuso IANA) num cartão, com o nome até 40 caracteres e a ajuda de que os quatro vazios escondem o clima; todo campo com alvo de pelo menos 44 px.
- Modo noturno em um cartão, com a caixa "Ativar modo noturno", os horários "Início" e "Fim" (`type="time"`, passo de 1 min) e a ajuda de que a janela mostra o relógio e o clima em tela escura e pausa as atualizações; todo controle com alvo de pelo menos 44 px.
- Produtividade em um cartão, com "Foco", "Pausa curta" e "Pausa longa" (`type="number"`, 1 a 180, sufixo "min", números em mono) e a ajuda de que uma duração nova vale a partir da próxima fase; abaixo de um fio em `--border`, o grupo de rádios "Alertas" ("Só visual", "Visual e vibração", "Visual e som"), o botão "Testar som" com o estado local do áudio, a caixa "Notificação do navegador" com o estado da permissão e o botão "Permitir notificações" quando não solicitada; todo controle com alvo de pelo menos 44 px.
- Um botão primário "Salvar" grava tudo junto ("Salvando…" durante o envio). Sucesso: "Preferências salvas." em `--muted-foreground`, com `role="status"`. Erro: no formato de "Mensagem de erro de formulário".

## Histórico

- 2026-11-24: primeira versão (issue #6).
- 2026-11-25: cores de ação, alerta de preferência inválida e tela de configurações (issue #10).
- 2026-11-26: tamanho do relógio principal do painel Hoje e bloco de relógios em Configurações (issue #12).
- 2026-11-26: painel Clima, clima resumido no painel Hoje e local do clima em Configurações (issue #24).
- 2026-11-27: modo noturno, com a escada de baixo brilho e o bloco em Configurações (issue #25).
- 2026-11-27: painel Produtividade (pomodoro e timer) e bloco de durações em Configurações (issue #37).
- 2026-12-01: destaque de conclusão e aviso global da produtividade, e controles de alerta em Configurações (issue #38).
