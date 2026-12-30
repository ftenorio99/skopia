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

- **Escuro por padrão:** o tema escuro é o padrão; o claro existe para ambiente claro e é escolhido em Configurações (F12, #10). O tema sai do servidor como classe `dark` ou `light` no `<html>`; o login usa sempre o escuro (também no Cabine v2, subseção "Login (Cabine v2)").
- **Escada de luminância:** a hierarquia entre superfícies vem só do brilho (fundo, cartão, controle, fio), nunca de sombra. Exceção: a `neobrutal` e a `sketch` têm a sombra sem desfoque do kit delas, que é só desenho ([ADR 0009](adr/0009-componentes-por-identidade.md)).
- **Um sinal só:** a cor de destaque (`--accent`) marca só estado ativo e foco, nunca decoração. Uma tela usa um destaque por vez.
- **Poucos controles, grandes:** até dois toques por ação, alvos de toque com pelo menos 44 px.
- **Nada se mexe sozinho:** sem animação que não responda a uma ação do usuário. Exceção: as identidades `eva`, `scifi`, `cosmic`, `glass`, `neobrutal` e `sketch` ([ADR 0009](adr/0009-componentes-por-identidade.md)).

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

Desenho do Cabine atual (SPEC-24). Desde a #67, o painel segue a subseção "Painel Clima" do Cabine v2; a linha do clima resumido no Hoje vale como histórico (o Hoje segue a subseção "Painel Hoje").

- Em paisagem, duas áreas lado a lado separadas por um fio em `--border`; em retrato, uma sobre a outra.
- Área "agora": nome do local em 12 px maiúsculas com 0,08em (`--muted-foreground`), ícone da condição de 40 px em `currentColor`, temperatura atual em `Atkinson Hyperlegible Mono` `tabular-nums` 64 px peso 600 e `↓ <mín>` / `↑ <máx>` de hoje em 16 px (`--muted-foreground` / `--foreground`).
- Área "5 dias": cinco colunas iguais, com o rótulo do dia em 12 px maiúsculas, o dia do mês em 12 px `tabular-nums`, o ícone de 24 px, a máxima em 14 px `--foreground` e a mínima em 14 px `--muted-foreground`.
- Rodapé de uma linha com o `SourceStatus` e `· HH:mm` da última atualização; em falha, a mensagem em `--destructive` e a ação (`Tentar de novo`, `Entrar` ou `Configurar`) em botão ou link fantasma, com alvo de 44 px.
- Sem local: "Local do clima não configurado." e o link "Configurar", centrados.
- No painel Hoje, uma linha de clima resumido logo abaixo da data, em até 28 px de altura: ícone de 20 px, temperatura atual em 16 px, `↓ <mín>` / `↑ <máx>` em 14 px e o nome do local em 12 px maiúsculas; sem local, a mensagem e o link "Configurar"; sem dado por falha, "Clima indisponível." em `--destructive`.

### Modo noturno

Desde a #72, o modo noturno segue a subseção "Modo noturno (Cabine v2)"; o texto abaixo é o desenho original da SPEC-25.

- A camada da SPEC-25 usa a própria escada de baixo brilho, fora dos tokens do tema: fundo `#000000` (`--night-background`), texto `#8f8f8f` (`--night-foreground`) e texto secundário `#767676` (`--night-muted`).
- Relógio principal `HH:MM` em `Atkinson Hyperlegible Mono` `tabular-nums` 80 px peso 600, seguido da data por extenso em 12 px maiúsculas com 0,08em em `--night-muted`; sem cartões, fios nem destaque.
- Clima resumido em uma linha (ícone de 20 px, temperatura de 16 px, mínima e máxima de 14 px) e a hora da última atualização em 12 px; sem local, "Local do clima não configurado."; sem dado por falha, "Clima indisponível.".
- O link "Configurações" fica no canto superior direito, em `--night-muted`, com alvo de 44 px; a camada cobre o carrossel e respeita `env(safe-area-inset-*)`.

### Painel Produtividade

No Cabine v2 desde a #68: vale a subseção "Painel Produtividade (Cabine v2)". O texto abaixo descreve o Cabine atual.

- Duas abas no topo, "Pomodoro" e "Timer" (`role="tablist"`, alvo de 44 px), no estilo dos filtros do painel Tarefas: a aba atual com fundo `--muted` e texto `--accent`, a outra em `--muted-foreground`. Quando a aba de fora tem contagem rodando, o rótulo leva o restante em mono (`Timer · 04:12`); concluída, "· Concluído".
- Tempo em `Atkinson Hyperlegible Mono` `tabular-nums` 64 px peso 600, `MM:SS` (acima de 99 minutos, os minutos crescem: `180:00`). Abaixo, a fase ("Foco", "Pausa curta", "Pausa longa"), "Timer" ou "Concluído" em 12 px maiúsculas com 0,08em em `--muted-foreground` (no estado concluído, "Concluído" em `--accent` peso 600), e "Pausado" ao lado em `--foreground` na contagem pausada.
- Botões de fase e de duração lado a lado, com alvo de 44 px: o nome em 14 px e a duração (`25 min`) em 12 px mono; o atual com `aria-pressed="true"`, fundo `--muted` e texto `--accent`.
- Quatro marcadores de sessão de 10 px (borda de 1 px em `--accent`, preenchidos em `--accent`) e o texto `N sessões` em 12 px mono `--muted-foreground`.
- Controles: o principal ("Iniciar", "Continuar", "Próxima fase" ou, no timer concluído, "Dispensar") em botão primário; "Pausar", "Reiniciar" e "Dispensar" do pomodoro em botão de borda (`--border`, texto `--foreground`). Sem transição nem escala: o único movimento do painel é o número contando.
- Em paisagem, o tempo à esquerda e os botões à direita; em retrato, um sobre o outro.
- Ação que falha: "Não foi possível salvar a ação. Tente de novo." abaixo dos botões, no formato de "Mensagem de erro de formulário". Rodapé com o `SourceStatus`; sem dado por falha, "Produtividade indisponível." e "Tentar de novo" (fantasma); sem sessão, "Sessão encerrada." e "Entrar".

### Aviso de conclusão da produtividade

No Cabine v2 desde a #68: vale a subseção "Painel Produtividade (Cabine v2)".

- Exibido sobre o carrossel quando uma contagem conclui durante a sessão enquanto outro painel está ativo e o modo noturno está desligado.
- Cartão discreto em `--card` com fio de 1 px em `--border`, ponto indicador em `--accent`, texto em 14 px ("Pomodoro concluído", "Timer concluído" ou ambos), botão "Abrir" em `--accent` e botão "Fechar" em `--muted-foreground`, ambos com alvo de pelo menos 44 px, sem cobrir "Configurações" nem bloquear a navegação.

### Alerta de preferência inválida

- Quando uma preferência guardada tem um valor que o app não reconhece, o campo usa o padrão e um alerta explica isso: texto 14 px em `--destructive` sobre `--card`, fio de 1 px em `--border`, raio 16 px, com `role="alert"`.
- Fixo no topo e centrado, acima do carrossel, deixando os cantos livres (lá ficam "Configurações" e "Voltar") e respeitando `env(safe-area-inset-*)`.
- Uma linha por preferência: qual é, que o padrão está valendo e um link para Configurações. O valor guardado não aparece.

### Tela de configurações

- Desde a #64, a tela segue o Cabine v2 (seção "Cabine v2", subseção "Configurações"). O que vem abaixo continua valendo para a estrutura e os controles; as cores e os raios são os do v2.
- Em `/settings`, aberta pelo link fantasma "Configurações" no canto superior direito da página inicial. Não é painel: coluna centrada de no máximo 480 px, com rolagem vertical.
- "Voltar" (link fantasma) no canto superior esquerdo; título de tela "Configurações"; "Sair" (botão fantasma) no fim, abaixo de um fio em `--border`.
- Tema e cor de ação em grupos de rádios com rótulo de grupo de 12 px em maiúsculas; a opção marcada ganha fundo `--muted`, e cada cor mostra uma amostra redonda no próprio destaque.
- Painéis em cartões, um por painel, com "Visível", "Inicial", "Subir" e "Descer" (os dois últimos desabilitados nas pontas); todo controle com alvo de pelo menos 44 px.
- Relógios (outros fusos) em cartões, até 4 itens, com campo de fuso IANA (`<datalist>` de fusos comuns), rótulo opcional (até 30 caracteres), botão "Remover" e botão "Adicionar relógio"; todo controle com alvo de pelo menos 44 px.
- Local do clima em quatro campos (nome, latitude, longitude e fuso IANA) num cartão, com o nome até 40 caracteres e a ajuda de que os quatro vazios escondem o clima; todo campo com alvo de pelo menos 44 px.
- Modo noturno em um cartão, com a caixa "Ativar modo noturno", os horários "Início" e "Fim" (`type="time"`, passo de 1 min) e a ajuda de que a janela mostra o relógio e o clima em tela escura e pausa as atualizações; todo controle com alvo de pelo menos 44 px.
- Produtividade em um cartão, com "Foco", "Pausa curta" e "Pausa longa" (`type="number"`, 1 a 180, sufixo "min", números em mono) e a ajuda de que uma duração nova vale a partir da próxima fase; abaixo de um fio em `--border`, o grupo de rádios "Alertas" ("Só visual", "Visual e vibração", "Visual e som"), o botão "Testar som" com o estado local do áudio, a caixa "Notificação do navegador" com o estado da permissão e o botão "Permitir notificações" quando não solicitada; todo controle com alvo de pelo menos 44 px.
- Neste aparelho (#161, ADR 0010), num cartão depois do "Salvar" e fora dele, porque vale na hora: a caixa "Manter tela acesa" e a ajuda de que ela vale só neste aparelho, com o Skopia aberto nos painéis e fora do horário do modo noturno. Sem a API no navegador, a caixa fica desabilitada, com 50% de opacidade e o aviso; sem poder guardar a escolha, o motivo em `--v2-danger`, com `role="alert"`.
- Um botão primário "Salvar" grava tudo junto ("Salvando…" durante o envio). Sucesso: "Preferências salvas." em `--muted-foreground`, com `role="status"`. Erro: no formato de "Mensagem de erro de formulário".

## Cabine v2 (fundações)

Contrato visual do Cabine v2 (PRD, F17 e F12; SPEC-63; ADR 0008). Ele convive com as seções acima: **cada tela segue o Cabine atual até a issue dela migrar** (#64 a #72; desde a #72, todas as telas estão no v2), e só então passa a usar os tokens `--v2-*` desta seção. Referências de origem: `docs/referencias/cabine-v2/` (DESIGN-SKOPIA-002, RES-SKOPIA-002, mockups e Lab v0.3).

### Identidades e invariantes

| Identidade | Código (`data-identity`) | Personalidade | Linguagem |
| --- | --- | --- | --- |
| Precision Instrument | `precision` | técnica, industrial | geometria angular, display robusto, laranja funcional, superfícies carvão |
| Ambient Intelligence | `ambient` | contemplativa, imersiva | display leve, superfícies suaves e translúcidas, pêssego e lavanda |
| Personal Cockpit (padrão) | `cockpit` | editorial, contemporânea | composição modular, display serifado, azul-marinho e violeta |
| Relay (#101) | `relay` | hardware tátil | casco de porcelana ou grafite, número herói num visor OLED, controles e trilho como teclas físicas, sinal vermelhão |
| Estação (#101) | `station` | escura, direta | quase preto, numeral grande e fino, sinal amarelo no item ativo |
| Groove (#101) | `groove` | monocromo, gráfica | off-white e preto, numeral em matriz de pontos, fundo de sulcos de vinil, sinal vermelho |
| Focus Dock (#103) | `dock` | neutra, discreta | o design system do Focus Dock: escada neutra de luminância (tema Cockpit) no escuro, papel quente (Paper Light) no claro, números em mono extralight, verde de sinal |
| Evangelion (#122) | `eva` | console de comando | componentes do Evangelion UI: dígitos de 7 segmentos, placas de estado, medidor em células, alarmes que piscam, âmbar sobre preto ou papel |
| Sci-Fi (#130) | `scifi` | terminal de nave | componentes do scificn/ui: painéis com cantos chanfrados, linhas de varredura, etiquetas de estado, barra em caracteres, verde fosforescente sobre preto ou papel de impressora |
| Cosmic (#138) | `cosmic` | painel de HUD | componentes do Cosmic UI: molduras angulares desenhadas em SVG, medidor de sinal, título que se decodifica, azul elétrico sobre azul-noite ou papel de planta técnica |
| Glass (#140) | `glass` | vidro translúcido | componentes do shadcn-glass-ui: cartões de vidro fumê ou branco sobre luzes coloridas que flutuam, anel de progresso, botão em degradê violeta |
| Neobrutal (#154) | `neobrutal` | contorno e cor chapada | componentes do neobrutalism-components: contorno preto de 2 px, sombra dura de 4 px, relógio num bloco de cor viva, botão que afunda na sombra |
| Caderno (#164) | `sketch` e `sketch-board` | papel e traço à mão | componentes do sketchbook-ui: contorno tremido, relógio num adesivo preso com fita, tarefas em folha pautada, títulos manuscritos; papel branco, grafite ou quadro de escola |

- As três da #101 são recriadas a partir dos design systems Relay, Frame 2 e Frame 3 do Pencil, só com tokens e CSS próprios (nenhuma imagem, logo ou ilustração dos arquivos). Elas herdam a expressão em cartões do `cockpit` (a variante `cockpit:` vale nas quatro), e o que muda vem dos tokens. Só o Relay muda forma de componente, pela variante `relay:` (`relay-visor`, `relay-key`, `relay-key-pressed` em `src/app/globals.css`).
- A `dock` (#103) é portada do `DESIGN.md` e do `app/globals.css` do Focus Dock (`smart-desk-dock-ui`, commit `460dd40`), o painel que o skopia substitui: escuro = tema Cockpit (`0.07` / `0.13` / `0.2`), claro = Paper Light, raios de 16 e 14 px, fundo quase liso. O texto secundário (`0.55` no original), a borda e o vermelho foram clareados para passar no contraste da Cabine, e as superfícies claras ficam acima do papel (no original, abaixo) para as cores de ação passarem 4,5:1. Também herda a expressão em cartões do `cockpit`. Blue Hour, Warm Desk, as cores ciano e magenta e a Inter do Focus Dock ficaram de fora.

- Uma identidade muda só a apresentação: nunca permissões, regras, dados, integrações nem o significado dos estados. A marca, a ordem de navegação, os controles essenciais e os nomes acessíveis são os mesmos em todas, sem árvores de componentes por identidade. Exceção: a `eva`, a `scifi`, a `cosmic`, a `glass`, a `neobrutal` e a `sketch` trocam componentes de apresentação, nunca regras ou dados (ADR 0009, seções "Evangelion", "Sci-Fi", "Cosmic", "Glass", "Neobrutal" e "Caderno").
- A identidade vem do servidor (`user_preferences.identity`). Nula, vale `cockpit`; valor desconhecido também vale `cockpit` e entra no alerta de preferência inválida como "Identidade visual".
- O tema claro/escuro continua independente da identidade: são seis paletas.
- Trocar de identidade não reinicia sessão, timer nem reprodução.

### Aplicação

- O `<html>` leva `data-identity`, a classe de tema (`dark`/`light`) e `data-accent-choice`. Os blocos `[data-identity="<id>"].dark|.light` do `src/app/globals.css` definem os tokens, e qualquer elemento que declare os três atributos resolve a própria paleta. Assim a amostra mostra as seis lado a lado.
- No Tailwind: `bg-v2-canvas`, `text-v2-muted`, `rounded-v2-card`, `font-v2-display` etc.
- Cores em `oklch()` no código-fonte. O build (Lightning CSS, pelo Tailwind 4) já gera sozinho um fallback hex e a versão `lab()` sob `@supports`. O piso de navegadores é o do Tailwind CSS 4 (Safari 16.4+, Chrome 111+, Firefox 128+); o iOS 15 está fora (#59).
- Contraste conferido por teste a partir do próprio CSS (`src/app/globals.test.ts`, com `src/lib/cabine-v2/contrast.ts`): texto ≥ 4,5:1, foco ≥ 3:1, e superfície translúcida composta sobre o `--v2-canvas`. Toda cor cabe na gama sRGB.

### Tokens

| Token | Papel |
| --- | --- |
| `--v2-canvas` | fundo dominante (sólido) |
| `--v2-surface` | cartão ou módulo (translúcido no `ambient`) |
| `--v2-surface-raised` | camada acima do cartão |
| `--v2-control` | fundo de controle (botão secundário, aba, campo) |
| `--v2-border` | fio decorativo; nunca é o único meio de identificar um controle |
| `--v2-foreground` / `--v2-muted` | texto principal / secundário e rótulos |
| `--v2-accent` / `--v2-on-accent` | acento (estado ativo, ação principal) / texto sobre ele |
| `--v2-danger` / `--v2-on-danger` | erro e ação destrutiva / texto sobre ele |
| `--v2-focus` | anel de foco: `var(--v2-accent)`, 3 px, afastado 2 px |
| `--v2-radius-card` / `--v2-radius-control` | raio de cartão / de controle |
| `--v2-font-display`, `--v2-display-weight`, `--v2-display-tracking` | display da identidade |

**Escuro**

| Token | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| `--v2-canvas` | `oklch(0.145 0.002 60)` | `oklch(0.19 0.035 290)` | `oklch(0.165 0.018 268)` |
| `--v2-surface` | `oklch(0.195 0.003 60)` | `oklch(0.28 0.04 294 / 0.8)` | `oklch(0.23 0.028 266)` |
| `--v2-surface-raised` | `oklch(0.235 0.004 60)` | `oklch(0.33 0.042 300 / 0.85)` | `oklch(0.27 0.032 266)` |
| `--v2-control` | `oklch(0.275 0.005 60)` | `oklch(0.35 0.045 300)` | `oklch(0.31 0.036 268)` |
| `--v2-border` | `oklch(0.39 0.006 60)` | `oklch(0.47 0.05 326)` | `oklch(0.36 0.038 268)` |
| `--v2-foreground` | `oklch(0.962 0.006 270)` | `oklch(0.962 0.008 280)` | `oklch(0.962 0.008 279)` |
| `--v2-muted` | `oklch(0.79 0.004 60)` | `oklch(0.87 0.03 314)` | `oklch(0.82 0.028 268)` |
| `--v2-accent` | `oklch(0.76 0.165 58)` | `oklch(0.84 0.075 52)` | `oklch(0.76 0.125 282)` |
| `--v2-on-accent` | `oklch(0.17 0.02 58)` | `oklch(0.2 0.04 290)` | `oklch(0.18 0.03 280)` |
| `--v2-danger` | `oklch(0.68 0.19 25)` | `oklch(0.74 0.15 22)` | `oklch(0.7 0.18 22)` |
| `--v2-on-danger` | `oklch(0.17 0.02 25)` | `oklch(0.2 0.04 290)` | `oklch(0.18 0.03 280)` |

**Claro**

| Token | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| `--v2-canvas` | `oklch(0.955 0.004 80)` | `oklch(0.95 0.018 300)` | `oklch(0.965 0.006 265)` |
| `--v2-surface` | `oklch(0.985 0.002 80)` | `oklch(0.99 0.004 300 / 0.75)` | `oklch(0.99 0.004 265)` |
| `--v2-surface-raised` | `oklch(1 0 0)` | `oklch(1 0 0 / 0.85)` | `oklch(1 0 0)` |
| `--v2-control` | `oklch(0.915 0.005 80)` | `oklch(0.91 0.025 300)` | `oklch(0.925 0.012 265)` |
| `--v2-border` | `oklch(0.82 0.006 80)` | `oklch(0.82 0.03 310)` | `oklch(0.85 0.016 266)` |
| `--v2-foreground` | `oklch(0.2 0.004 60)` | `oklch(0.24 0.04 290)` | `oklch(0.22 0.03 266)` |
| `--v2-muted` | `oklch(0.44 0.006 60)` | `oklch(0.45 0.04 300)` | `oklch(0.45 0.03 266)` |
| `--v2-accent` | `oklch(0.53 0.14 50)` | `oklch(0.52 0.12 40)` | `oklch(0.5 0.16 280)` |
| `--v2-on-accent` | `oklch(0.99 0.003 80)` | `oklch(0.99 0.004 300)` | `oklch(0.99 0.004 265)` |
| `--v2-danger` | `oklch(0.5 0.18 28)` | `oklch(0.5 0.18 25)` | `oklch(0.5 0.18 25)` |
| `--v2-on-danger` | `oklch(0.99 0.003 80)` | `oklch(0.99 0.004 300)` | `oklch(0.99 0.004 265)` |

**Formas e display** (iguais nos dois temas)

| | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Raio cartão / controle | 5 / 4 px | 24 / 16 px | 18 / 12 px |
| Display | JetBrains Mono 700, espaçamento 0 | Geist 200, -0,01em | Newsreader 300 (instância estática `opsz` 60, desde a #65), -0,01em |

**Contraste** (WCAG 2.x; as superfícies translúcidas foram compostas sobre o canvas)

| Par | precision escuro | precision claro | ambient escuro | ambient claro | cockpit escuro | cockpit claro |
| --- | --- | --- | --- | --- | --- | --- |
| foreground / canvas | 17,72 | 15,88 | 16,61 | 14,27 | 17,25 | 15,66 |
| foreground / surface | 16,38 | 17,35 | 13,92 | 15,63 | 15,13 | 16,85 |
| foreground / surface-raised | 14,94 | 18,11 | 11,92 | 16,22 | 13,51 | 17,34 |
| foreground / control | 13,29 | 14,07 | 10,27 | 12,62 | 11,81 | 13,89 |
| muted / canvas | 10,23 | 6,82 | 12,40 | 6,50 | 11,03 | 6,73 |
| muted / surface | 9,45 | 7,45 | 10,40 | 7,11 | 9,68 | 7,24 |
| muted / surface-raised | 8,62 | 7,78 | 8,90 | 7,38 | 8,64 | 7,45 |
| muted / control | 7,67 | 6,04 | 7,67 | 5,74 | 7,55 | 5,97 |
| accent (e foco) / canvas | 8,82 | 4,89 | 11,15 | 5,00 | 8,75 | 5,72 |
| accent (e foco) / surface | 8,15 | 5,34 | 9,35 | 5,47 | 7,67 | 6,15 |
| danger / canvas | 6,30 | 5,77 | 7,54 | 5,67 | 6,65 | 5,96 |
| danger / surface | 5,82 | 6,30 | 6,32 | 6,21 | 5,83 | 6,41 |
| on-accent / accent | 8,54 | 5,42 | 10,95 | 5,64 | 8,56 | 6,15 |
| on-danger / danger | 6,11 | 6,40 | 7,40 | 6,40 | 6,50 | 6,41 |

### Cor de ação × identidade

- Sem cor escolhida (`accent` nulo) ou com "Cor da identidade" (`accent = 'identity'`), vale o `--v2-accent` da identidade. O `data-accent-choice` fica `identity`.
- Com uma das cinco cores de ação, ela vale em qualquer identidade. Os blocos `[data-identity].<tema>[data-accent-choice="<cor>"]` trocam `--v2-accent` e `--v2-on-accent` pelos pares abaixo (os mesmos do Cabine atual, em OKLCH), e o foco segue a cor.
- Uma cor guardada continua valendo até o usuário trocá-la: nenhuma preferência é resetada. Nas telas ainda no Cabine atual, `identity` aparece como verde (o padrão do Cabine atual). Desde a #64, "Cor da identidade" é a primeira opção da cor de ação em `/settings` (subseção "Configurações").

| Cor | Escuro (`--v2-accent` / `--v2-on-accent`) | Contraste mínimo nas três identidades | Claro | Contraste mínimo |
| --- | --- | --- | --- | --- |
| Verde | `oklch(0.725 0.184 153.7)` / `oklch(0.17 0 0)` | 6,89 | `oklch(0.507 0.136 151.3)` / `oklch(0.99 0 0)` | 4,70 |
| Azul | `oklch(0.698 0.159 258.4)` / `oklch(0.17 0 0)` | 5,73 | `oklch(0.505 0.171 259.6)` / `oklch(0.99 0 0)` | 5,18 |
| Âmbar | `oklch(0.763 0.155 77.3)` / `oklch(0.17 0 0)` | 7,18 | `oklch(0.494 0.109 66.9)` / `oklch(0.99 0 0)` | 5,45 |
| Violeta | `oklch(0.713 0.166 293.7)` / `oklch(0.17 0 0)` | 5,79 | `oklch(0.496 0.195 293.1)` / `oklch(0.99 0 0)` | 5,76 |
| Ciano | `oklch(0.739 0.123 210.5)` / `oklch(0.17 0 0)` | 7,01 | `oklch(0.492 0.087 215.3)` / `oklch(0.99 0 0)` | 5,17 |

O contraste mínimo é o da cor sobre o canvas ou o cartão. No escuro, o pior caso é sempre o cartão do `ambient`; no claro, o canvas do `ambient`. O texto sobre a cor fica entre 5,31 e 8,82.

### Tipografia

- **Corpo, rótulos e títulos:** Atkinson Hyperlegible Next 400/600 nas três identidades, como no Cabine atual. Números pequenos em Atkinson Hyperlegible Mono com `tabular-nums`.
- **Display** (relógio, temperatura, timer e números grandes): uma fonte por identidade, sempre com `tabular-nums`. Os dígitos têm a mesma largura (teste: `00:00` e `11:11` diferem no máximo 0,5 px).

| Identidade | Fonte | Origem | Licença | Pesos carregados | Subconjunto | Tamanho do `.woff2` `latin` |
| --- | --- | --- | --- | --- | --- | --- |
| `precision` | JetBrains Mono | `next/font/google` | OFL (metadados da Google Fonts) | 700 | `latin` | 21,5 KB (21 964 B) |
| `ambient` | Geist | `next/font/google` | OFL (metadados da Google Fonts) | 200 | `latin` | 12,9 KB (13 232 B) |
| `cockpit` | Newsreader | `next/font/local`, em `src/lib/cabine-v2/fonts/` (desde a #65) | OFL (`OFL.txt` ao lado da fonte) | estática `opsz` 60 / `wght` 300 | `latin` | 22,8 KB (23 348 B) |
| `relay` | Geist Mono | `next/font/google` | OFL (metadados da Google Fonts) | 500 | `latin` | — |
| `station` | Geist | `next/font/google` | OFL (metadados da Google Fonts) | 200 | `latin` | — |
| `groove` | Doto | `next/font/google` | OFL (metadados da Google Fonts) | 600 | `latin` | — |
| `dock` | JetBrains Mono | `next/font/google`, variável própria (`--font-v2-dock`) | OFL (metadados da Google Fonts) | 200 | `latin` | — |
| `eva` | Share Tech Mono | `next/font/google`, variável própria (`--font-v2-eva`) | OFL (metadados da Google Fonts) | 400 | `latin` | — |
| `scifi` | IBM Plex Mono | `next/font/google`, variável própria (`--font-v2-scifi`) | OFL (metadados da Google Fonts) | 500 e 700 | `latin` | — |
| `cosmic` | Orbitron | `next/font/google`, variável própria (`--font-v2-cosmic`) | OFL (metadados da Google Fonts) | 500 e 700 | `latin` | — |
| `glass` | Geist | `next/font/google`, variável própria (`--font-v2-glass`) | OFL (metadados da Google Fonts) | 600 | `latin` | — |
| `neobrutal` | DM Sans | `next/font/google`, variável própria (`--font-v2-neobrutal`) | OFL (metadados da Google Fonts) | 700 | `latin` | — |
| `sketch` e `sketch-board` | Caveat | `next/font/google`, variável própria (`--font-v2-sketch`) | OFL (metadados da Google Fonts) | 700 | `latin` | — |

- **Glifos PT-BR:** o subconjunto `latin` cobre U+0000–00FF (á, ã, â, à, ç, é, ê, í, ó, õ, ô, ú, ü) nas três fontes.
- **Carga:** `src/lib/cabine-v2/fonts.ts`, importado pelo layout raiz desde a #65 (o painel Hoje é a primeira tela de `/` com o display), que aplica as três variáveis ao `<html>`. As três têm `preload: false`: cada bloco `[data-identity]` só cita a própria família, e o navegador só baixa uma fonte quando renderiza texto com ela. Assim, o `/` baixa só a fonte da identidade ativa (que o relógio do modo noturno reaproveita desde a #72), o `/login` não baixa nenhuma, e `/settings` e `/cabine-v2` baixam as três (miniaturas e amostra). Conferido por e2e em `e2e/cabine-v2.spec.ts` (CA16 da SPEC-65). Os tamanhos acima são do arquivo `latin`; o navegador baixa os outros subconjuntos só se a página usar aqueles caracteres.
- **Por que estas:** a JetBrains Mono dá ao `precision` o instrumento robusto e tabular dos mockups. Ela substituiu a Barlow Semi Condensed e a Chakra Petch, que não têm algarismos tabulares. A Geist 200 dá ao `ambient` o relógio fino e contemplativo. A Newsreader dá ao `cockpit` a serifa editorial do mockup. Desde a #65 ela vem na instância estática `opsz` 60, perto do `opsz` automático do relógio grande, em vez da variável de 128,8 KB.

### Fontes display: avaliação de peso e carga

Avaliação pedida pelo operador na #63, feita na #64 (SPEC-64). Nada mudou na #64: o `/` não carrega o display, e só `/settings` e `/cabine-v2` usam as três fontes ao mesmo tempo (cerca de 163 KB no total). Medições da Google Fonts em 2026-12-07, arquivo `latin`:

| Arquivo da Newsreader | Tamanho |
| --- | --- |
| variável (`opsz` 6–72, `wght` 200–800), o atual | 132.000 B |
| estática `wght` 300 com o `opsz` padrão | 22.976 B |
| estática `opsz` 72 e `wght` 300 | 22.700 B |
| estática `opsz` 60 e `wght` 300 | 23.348 B |

- **Peso (recomendação para a #65):** a instância estática `opsz` 60/`wght` 300, perto do `opsz` automático aprovado no relógio, auto-hospedada pelo `next/font/local` com a licença OFL ao lado. Ela corta cerca de 82%. O `next/font/google` recusa `axes` com peso fixo, e a instância de `opsz` padrão é o desenho de texto, pior no relógio grande.
- **Carga (recomendação para a #65):** com as fontes no layout raiz, `preload: false` nas três. Cada bloco `[data-identity]` só cita a própria família, e o navegador só baixa uma fonte do `@font-face` quando renderiza texto com ela; assim, só a fonte da identidade ativa chega ao `/`. Esse comportamento não foi verificado: a #65 confirma por e2e antes de depender dele.
- **Resultado na #65 (SPEC-65):** as duas recomendações foram adotadas. A Newsreader estática (`opsz` 60, `wght` 300, `latin`) tem 23 348 B (SHA-256 `0642321463bbe14197a2c97c71adb5f7ca7b36c791afa9fdb1ffb2e5430f29b5`), saiu da CSS2 API da Google Fonts (`family=Newsreader:opsz,wght@60,300`) e mantém os dígitos tabulares (CA15 da SPEC-63). Com `preload: false`, o Chromium, num contexto novo, baixa no `/` só a fonte da identidade ativa: a JetBrains Mono no `precision`, a Geist no `ambient` e a Newsreader no `cockpit`. O `/login` não baixa nenhuma. O `/settings` e o `/cabine-v2` somam cerca de 58 KB nas três.

### Shell do carrossel

> Desde a #93, o trilho, o cabeçalho e a reserva do shell seguem a seção "Cabine v3 (fundações)". O resto desta subseção (fundo atmosférico, avisos globais, engrenagem) continua valendo.

Primeira tela no Cabine v2 (#64). O painel Hoje migrou por dentro na #65 (subseção "Painel Hoje"), a Agenda na #69 (subseção "Painel Agenda"), Tarefas na #70 (subseção "Painel Tarefas"), Clima na #67 (subseção "Painel Clima" do Cabine v2) Produtividade na #68 (subseção "Painel Produtividade (Cabine v2)"), Spotify na #66 (subseção "Painel Spotify (Cabine v2)") e o Mapa Windy na #71 (subseção "Painel Mapa Windy (Cabine v2)").

- **Duas formas, só por CSS, pela largura:**
  - **larga (600 px ou mais, inclusive 600):** uma barra superior de 44 px abaixo do topo seguro, com a marca e o painel atual à esquerda, a navegação ao centro e a engrenagem à direita. Sem barra inferior.
  - **estreita (até 599 px):** a barra superior mantém a marca, o painel e a engrenagem; a navegação desce para uma barra inferior de 44 px acima da base segura.
- **Marca:** "skopia" em Atkinson 600, 14 px, `--v2-foreground`, seguido de " · " e do título do painel atual em 400, 14 px, `--v2-muted`. Truncado com reticências, nunca invade a navegação. É texto comum (nem `heading` nem região viva).
- **Indicadores:** um por painel visível, botão de 44 × 44 px com o nome "Ir para o painel <título>". Desenho de 6 × 6 px em `--v2-muted`; no atual, pílula de 16 × 6 px em `--v2-accent` com `aria-current="true"` (forma, não só cor).
- **Setas:** só com `(hover: hover) and (pointer: fine)` (variante `mouse` do Tailwind, no `src/app/globals.css`) **e** viewport larga. Ficam ao lado dos indicadores, sempre visíveis (sem depender de hover), com alvo de 44 × 44 px, ícone de 24 px em `--v2-muted` (hover: `--v2-foreground`) e 40% de opacidade quando desabilitadas na ponta. Em toque ou na estreita, `display: none`: fora do Tab e da árvore de acessibilidade. O mouse navega pelos indicadores e o teclado pelas setas.
- **Engrenagem:** link "Configurações" (nome acessível, sem texto visível) para `/settings`, ícone de 20 px em `--v2-muted` e alvo de 44 × 44 px. Não aparece com o modo noturno ativo, que tem o próprio link.
- **Foco:** anel de 3 px em `--v2-focus`, afastado 2 px. Ordem: marca, navegação, engrenagem e trilho.
- **Reserva do shell:** as variáveis `--shell-inset-top|right|bottom|left` e `--shell-notice-top` do `src/app/globals.css`. Topo: área segura + 44 px. Base: área segura + 44 px na estreita e `max(0,5rem, área segura)` na larga. Laterais: `max(1rem, área segura)`. Avisos: área segura + 48 px. **Todo painel usa a moldura comum** `PANEL_FRAME_CLASS` (`src/components/carousel/panel-frame.ts`), inclusive o fallback do `ErrorBoundary`; nenhum painel repete a reserva. Em 667 × 375, a área do painel tem 635 × 323 px; em 390 × 844, 756 px de altura.
- **Fundo atmosférico:** o `--v2-canvas` mais o `--v2-backdrop` da identidade (utilitário `bg-v2-backdrop`), estático e só com gradientes CSS entre `--v2-canvas` e `--v2-atmosphere`, a cor mais extrema: textura diagonal (`repeating-linear-gradient`) no `precision`, horizonte (`linear-gradient`) no `ambient` e luz radial (`radial-gradient`) no `cockpit`. No escuro, a atmosfera é mais clara que o canvas; no claro, mais clara também (um brilho), porque escurecer derrubaria o verde do Cabine atual abaixo de 4,5:1. As barras não têm fundo próprio. Contraste testado em `src/app/globals.test.ts`:

| Paleta | `--v2-atmosphere` | Mínimo v2 sobre a atmosfera (texto, acentos, perigo) | Texto v2 sobre a superfície na atmosfera | Mínimo v1 sobre o canvas | Mínimo v1 sobre a atmosfera |
| --- | --- | --- | --- | --- | --- |
| precision escuro | `oklch(0.205 0.004 60)` | 5,70 | 9,45 | 5,44 | 4,92 |
| precision claro | `oklch(0.985 0.003 80)` | 5,23 | 7,45 | 4,79 | 5,23 |
| ambient escuro | `oklch(0.245 0.055 322)` | 6,08 | 10,11 | 5,10 | 4,54 |
| ambient claro | `oklch(0.975 0.012 60)` | 5,07 | 7,25 | 4,70 | 5,07 |
| cockpit escuro | `oklch(0.235 0.04 272)` | 5,77 | 9,68 | 5,30 | 4,60 |
| cockpit claro | `oklch(0.99 0.004 265)` | 5,31 | 7,24 | 4,93 | 5,31 |

  "v2" cobre `--v2-foreground`, `--v2-muted`, `--v2-accent` (da identidade e das cinco cores) e `--v2-danger`, todos ≥ 4,5:1, com o foco ≥ 3:1. "v1" cobre os tokens do Cabine atual que os painéis ainda usam por cima do fundo v2: `--foreground`, `--muted-foreground`, `--destructive` e as cinco cores de ação, todos ≥ 4,5:1.
- **Movimento:** o trilho desliza em 200 ms `ease-out`, e a pílula muda de largura em 200 ms. Com `prefers-reduced-motion: reduce`, as duas valem 0 s. Nada mais no shell se move, e não há animação contínua.
- **Avisos globais:** o alerta de preferência inválida e o aviso de conclusão da produtividade ficam logo abaixo da barra (`--shell-notice-top`), centrados, com largura máxima de 100% − 2 rem, sem cobrir controles do shell. O alerta de preferência inválida usa o v2: fundo `--v2-canvas` sólido, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, texto em `--v2-danger` e link sublinhado em `--v2-foreground`. O aviso de produtividade também usa o v2 desde a #68 (subseção "Painel Produtividade (Cabine v2)").
- **Lista vazia:** barra com marca e engrenagem, sem navegação, e "Nenhum painel para mostrar." em `--v2-muted`.

### Painel Hoje

Primeiro painel no Cabine v2 por dentro (#65, SPEC-65). Mesmos dados, textos, estados e ações de antes: relógio, data, clima resumido, relógios de outros fusos, próximo compromisso e tarefas do dia. Os atalhos são só os existentes: "Entrar" (sessão do skopia encerrada), "Tentar de novo" (falha do kairo, refaz só aquele bloco) e "Configurar" (sem local de clima). Nada de previsão por hora, pomodoro ou estatística.

- **Composição** (igual nas três identidades; código em `src/components/today/` e `src/lib/cabine-v2/classes.ts`):
  - **paisagem** (`orientation: landscape`): a coluna do tempo à esquerda (relógio, data, clima resumido e fusos) e a área complementar à direita ("Próximo compromisso" acima de "Tarefas do dia"), em `1,25fr` / `1fr`, com 16 px entre elas (24 px no `ambient`). A área complementar acompanha o conteúdo e fica centrada na altura;
  - **retrato:** a coluna do tempo em cima e os dois blocos empilhados abaixo, em largura total;
  - o conteúdo é alinhado à esquerda, e a grade tem no máximo 1152 px de largura.
- **Relógio dominante:** `font-v2-display`, com o peso e o espaçamento da identidade, `tabular-nums` e altura de linha 1, numa linha só. O tamanho vem do contêiner (a grade do painel, `container-type: size`): `clamp(88px, min(15,5cqw, 32cqh), 192px)` em paisagem e `clamp(88px, min(28cqw, 32cqh), 192px)` em retrato. Fica com cerca de 98 px em 667 × 375, 108 px em 844 × 390, 100 px em 390 × 844 e 179 px em 1280 × 800, sempre ≥ 3 × a hora dos fusos.
- **Fusos:** grade de 2 por linha em paisagem e de colunas de no mínimo 140 px em retrato. Rótulo em Atkinson 600, 12 px, caixa alta, `--v2-muted`, truncado; hora em Atkinson Mono 600, 20 px, `--v2-foreground`.
- **Data:** texto do `formatTodayDate`, em 16 px e `--v2-muted`, sempre inteira: cabe numa linha e, se faltar espaço, quebra, sem reticências. A caixa vem do CSS.
- **Clima resumido:** ícone de 20 px e temperatura em Atkinson Mono 600 em `--v2-foreground`, mínima em `--v2-muted`, máxima em `--v2-foreground` e local em caixa alta em `--v2-muted`. "Desatualizado" em `--v2-muted`; "Erro ao atualizar" e "Clima indisponível." em `--v2-danger`. "Configurar" usa o `V2_GHOST_LINK_CLASS` sublinhado.
- **Cartões:** título do bloco em Atkinson 600, 12 px, `--v2-muted`; título do item em 14 px, `--v2-foreground`, truncado com o texto inteiro no `title`; horários e "+N" em Atkinson Mono; "Em andamento" em `--v2-accent`; falhas em `--v2-danger`; "Entrar" e "Tentar de novo" com o `V2_GHOST_LINK_CLASS` (44 × 44 px); o `SourceStatus` com `palette="v2"`.
- **Expressão por identidade** (variantes `precision:`, `ambient:` e `cockpit:` do `src/app/globals.css`; os decorativos são `aria-hidden` e ficam escondidos onde não se aplicam):

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Relógio | módulo-instrumento: `--v2-surface`, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, barra de 3 px em `--v2-accent` na borda esquerda; dois-pontos em `--v2-accent` | solto sobre o fundo atmosférico | solto, com um fio de 32 × 2 px em `--v2-accent` acima |
| Data | acima do relógio, dentro do módulo, em caixa alta, Atkinson Mono 600 de 14 px, espaçamento 0,12em (0,02em com a grade do painel abaixo de 640 px) | abaixo, em caixa alta, espaçamento 0,2em (0,08em com a grade do painel abaixo de 640 px) | abaixo, com a inicial maiúscula |
| Fusos | células com fio de 1 px em `--v2-border`, raio `--v2-radius-control` | só texto | cartões em `--v2-surface`, raio `--v2-radius-control` |
| Área complementar | um módulo só (`--v2-surface`, fio, raio `--v2-radius-card`), com os blocos separados por um fio; títulos em caixa alta; contagem de tarefas em `--v2-accent` | dois módulos em `--v2-surface` translúcida, raio de 24 px, sem fio, 20 px de espaço interno; títulos sem caixa alta | dois cartões em `--v2-surface` com fio e raio de 18 px; cabeçalho com o título e a contagem, e um fio de 1 px abaixo |

- **Estados:** padrão, vazio (sem eventos, sem tarefas e sem local), agenda encerrada, falha do kairo ("O kairo não respondeu." com "Tentar de novo"), sessão encerrada ("Entrar", mantendo os dados), clima indisponível e o máximo (4 fusos de 30 caracteres, título de 200 caracteres e 60 tarefas), sempre sem rolagem nas 4 viewports. Capturas em `e2e/telas/painel-hoje.spec.ts`.
- **Movimento:** nenhum. A troca do minuto só atualiza os textos: o foco em "Entrar", "Tentar de novo" ou "Configurar" continua no mesmo elemento.
- **Contraste:** só os pares já testados (texto v2 sobre canvas, atmosfera, superfície e superfície elevada). Nenhum texto fica sobre `--v2-control` nem sobre `--v2-accent`.

### Painel Agenda

Segundo painel no Cabine v2 por dentro (#69, SPEC-69). Mesmos dados, regras, textos, estados e ações da SPEC-14: mês navegável ("‹", "Hoje", "›"), marca nos dias com evento, lista do dia selecionado paginada de 4 em 4 e as falhas de `describeAgendaFailure` ("Entrar" com a sessão do skopia encerrada; "Tentar de novo" nas falhas do kairo). Sem marcador por tipo (o kairo não manda tipo nem cor), sem dias dos meses vizinhos, sem descrição e sem contagem de compromissos.

- **Composição** (igual nas três identidades; código em `src/components/agenda/agenda-panel.tsx` e `src/lib/cabine-v2/classes.ts`), numa grade com áreas nomeadas e `container-type: size`:
  - **paisagem:** a grade do mês à esquerda e a coluna do dia à direita, de cima para baixo: barra do mês (título no `h3`, "‹", "Hoje", "›"), destaque da data (com a paginação à direita), lista e linha de estado. 16 px entre as colunas (24 px no `ambient`), no máximo 1152 × 416 px, centrada;
  - **retrato:** barra do mês, grade em largura total, destaque, lista e linha de estado, empilhados (até 640 px de altura);
  - **por que a barra fica na coluna do dia em paisagem:** em 667 × 375 o painel tem 323 px de altura, e seis semanas de 44 px mais os dias da semana já usam cerca de 284 px. Como o dia selecionado sempre pertence ao mês exibido, o título do mês fica junto do destaque.
- **Grade:** dias da semana em três letras ("DOM" … "SÁB", Atkinson 600 de 11 px, `--v2-muted`), com o nome inteiro no `aria-label`. Células de `clamp(44px, min(5,5cqw, 8,5cqh), 56px)` em paisagem e de 44 px de altura (largura de 1/7) em retrato; número em Atkinson Mono 14 px `tabular-nums`; marca de evento de 4 px abaixo do número. As células fora do mês ficam vazias, e o mês tem 4 a 6 linhas.
- **Estados do dia** (forma, não só cor): selecionado preenchido em `--v2-accent` com o número em `--v2-on-accent`; hoje com contorno interno de 2 px em `--v2-accent`; hoje e selecionado com o preenchimento e um anel interno de 2 px em `--v2-on-accent`; com evento, marca em `--v2-accent` (em `--v2-on-accent` no selecionado); `hover` só com mouse, em `--v2-surface-raised`.
- **Destaque editorial:** o número do dia selecionado com dois dígitos na fonte display da identidade (`clamp(40px, min(7cqw, 14cqh), 96px)` em paisagem, `aria-hidden`), o rótulo de `formatDayHeader` (12 px, `--v2-accent` quando é hoje, `--v2-muted` nos outros dias) e o dia da semana por extenso (`formatWeekdayLong`, 14 px).
- **Controles** (barra do mês e paginação): 44 × 44 px, fundo `--v2-control`, ícone de 20 px ou texto em `--v2-muted`, raio `--v2-radius-control`, 40% de opacidade quando desabilitados. Eles nunca encolhem; quem cede é o título do mês.
- **Lista e estado:** cada item numa linha (horário em Atkinson Mono 12 px, `--v2-muted`, e título em 14 px truncado com o texto inteiro no `title`). A linha de estado tem o `SourceStatus` com `palette="v2"`, a mensagem em `--v2-danger` e a ação com o `V2_GHOST_LINK_CLASS`, quebrando a ação para a linha de baixo quando falta largura.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Grade | módulo `--v2-surface` com fio e raio de 5 px; fio abaixo dos dias da semana | módulo translúcido de raio 24 px, sem fio | cartão `--v2-surface` com fio e raio de 18 px |
| Célula selecionada | raio de 4 px | circular | raio de 12 px |
| Número do destaque | `--v2-accent`, com barra de 3 px à esquerda | `--v2-foreground` | `--v2-foreground`, com fio de 32 × 2 px acima |
| Rótulo do dia | caixa alta, Atkinson Mono, 0,12em | caixa alta, 0,2em | caixa normal, 0,08em |
| Itens | fio, raio de 4 px e traço de 3 px em `--v2-accent` | translúcidos, raio de 16 px | `--v2-surface` com fio, raio de 12 px |
| Barra do mês | título em caixa alta | título em caixa normal | fio de 1 px abaixo |

- **Estados:** padrão, mês de seis semanas, máximo (9 eventos de 200 caracteres no dia), vazio, erro sem cache, erro com cache e sessão encerrada, sempre sem rolagem e sem colisão nas 4 viewports. Capturas em `e2e/telas/agenda.spec.ts`; testes em `e2e/agenda-cabine-v2.spec.ts`.
- **Movimento:** nenhum. Trocar de mês, de dia ou de página só troca o conteúdo, e o foco fica no controle tocado.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera, superfícies e (só `--v2-muted`) sobre `--v2-control`, e `--v2-on-accent` sobre `--v2-accent` na célula selecionada.

### Painel Tarefas

Terceiro painel no Cabine v2 por dentro (#70, SPEC-70). Mesmos dados, regras, textos, estados e ações das SPEC-15 e SPEC-16: filtros "Próximas", "Sem data" e "Concluídas" com contagem, lista paginada de 4 em 4, conclusão em dois toques ("Concluir" → "Confirmar", desarma em 4 s → "Concluindo…"), "Nova tarefa no kairo" numa aba nova e as falhas de `describeTasksFailure`. Sem quadro, metas, anel de progresso, contextos, gráfico da semana, busca ou criação local.

- **Composição** (igual nas três identidades; código em `src/components/tasks/` e `src/lib/cabine-v2/classes.ts`), numa grade com áreas nomeadas e `container-type: size`:
  - **paisagem:** a coluna lateral à esquerda (resumo, filtros um abaixo do outro e "Nova tarefa no kairo"), com `clamp(13rem, 32cqw, 17rem)` (era 15rem; o mínimo caiu na #93 para caber na área de 587 px ao lado do trilho), e a lista com a barra de baixo à direita. 16 px entre as colunas (24 px no `ambient`), no máximo 1152 × 416 px, centrada;
  - **retrato:** resumo, os três filtros lado a lado, o link, a lista e a barra de baixo, empilhados (até 640 px de altura).
- **Resumo das pendências** (grupo "Resumo das tarefas"): o total de abertas (Próximas + Sem data) na fonte display (`clamp(40px, min(7cqw, 14cqh), 80px)`), seguido de "pendente(s)" em 12 px, e uma grade 2 × 2 com "N atrasada(s)", "N hoje", "N futura(s)" e "N sem data" (número em Atkinson Mono 600 de 14 px; atrasadas em `--v2-danger` e hoje em `--v2-accent` quando maiores que zero; traço decorativo de 3 × 12 px na mesma cor). A divisão soma exatamente os filtros (`summarizeTasks`). Antes da primeira resposta, sem números, mantendo a altura.
- **Filtros:** botões de 44 px com rótulo e contagem; o ativo é preenchido em `--v2-accent` com o texto em `--v2-on-accent` (forma, não só cor); os outros sem fundo, contagem em `--v2-muted`, `hover` só com mouse em `--v2-surface-raised`.
- **Item:** título em 14 px truncado (texto inteiro no `title`) e detalhe em 12 px `--v2-muted`, com datas e horas em Atkinson Mono. "Atrasada" e "Hoje" viram etiqueta com contorno interno de 1 px (`--v2-danger` e `--v2-accent`), sem mudar o texto do detalhe. A concluída fica riscada em `--v2-muted`. Mínimo de 48 px de altura.
- **Concluir:** alvo de 44 × 44 px à direita do item. "Concluir" sobre `--v2-control` com círculo decorativo; "Confirmar" preenchido em `--v2-accent` com marca de verificação; "Concluindo…" sobre `--v2-control` em `--v2-muted`, a 60%. A mensagem de falha da conclusão (`--v2-danger`, 12 px) desce para uma linha própria em toda a largura do item.
- **Vazio estruturado:** ícone decorativo de 32 px, a frase do filtro e uma linha de apoio ("As tarefas com prazo aparecem aqui.", "As tarefas sem prazo aparecem aqui.", "As tarefas concluídas aparecem aqui."), centrados na área da lista. Sem dados, a área fica vazia.
- **Barra de baixo:** paginação com os controles da Agenda (`AGENDA_CONTROL_CLASS`) à esquerda e, à direita, o `SourceStatus` com `palette="v2"`, a mensagem em `--v2-danger` e a ação com o `V2_GHOST_LINK_CLASS`, quebrando linha quando falta largura. "Nova tarefa no kairo" também usa o desenho dos controles, com o ícone "+".
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Coluna lateral | módulo `--v2-surface` com fio e raio de 5 px; fio entre o resumo e os filtros | módulo translúcido de raio 24 px, sem fio | cartão `--v2-surface` com fio e raio de 18 px |
| Número de pendentes | `--v2-accent`, com barra de 3 px à esquerda | `--v2-foreground` | `--v2-foreground`, com fio de 32 × 2 px acima |
| Palavras do resumo | caixa alta, Atkinson Mono ("pendentes" com 0,12em) | caixa normal | caixa normal |
| Filtro ativo e "Concluir" | raio de 4 px | pílula | raio de 12 px |
| Itens | fio, raio de 4 px e traço de 3 px na cor da urgência | translúcidos, raio de 16 px | `--v2-surface` com fio, raio de 12 px |
| Etiqueta de urgência | caixa alta, Atkinson Mono, 0,08em, raio de 2 px | pílula | raio de 6 px |
| Vazio | contorno tracejado, raio de 5 px | translúcido, raio de 24 px | cartão com fio, raio de 18 px |

- **Estados:** padrão, armado ("Confirmar"), concluídas, máximo (9 abertas de 200 caracteres e "Concluídas 50+"), vazio, falha de conclusão no item, erro sem cache, erro com cache e sessão encerrada, sempre sem rolagem e sem colisão nas 4 viewports. Capturas em `e2e/telas/tarefas.spec.ts`; testes em `e2e/tasks-cabine-v2.spec.ts`.
- **Movimento:** nenhum. Trocar de filtro, de página, armar ou desarmar a conclusão só troca conteúdo e estilo.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera e superfícies; `--v2-foreground` e `--v2-muted` sobre `--v2-control`; e `--v2-on-accent` sobre `--v2-accent` (filtro ativo e "Confirmar").

### Painel Clima (Cabine v2)

Quarto painel no Cabine v2 por dentro (#67, SPEC-67). Mesmos dados, cache, textos e estados da SPEC-24: local, temperatura atual, condição, mínima e máxima de hoje, 5 dias com condição, mínima e máxima (que podem faltar) e as falhas de `describeWeatherFailure`. Sem próximas horas, curvas, precipitação, umidade, vento, pressão, UV, sol ou sensação térmica: o skopia não busca esses dados.

- **Composição** (igual nas três identidades; código em `src/components/weather/weather-panel.tsx` e `src/lib/cabine-v2/classes.ts`), numa grade com áreas nomeadas e `container-type: size`:
  - **paisagem:** o módulo "agora" à esquerda (`clamp(15rem, 36cqw, 20rem)`), a previsão à direita e a barra de baixo embaixo das duas, alinhada à direita. 16 px entre as colunas (24 px no `ambient`), no máximo 1152 × 416 px, centrada;
  - **retrato:** módulo "agora", previsão e barra de baixo, empilhados (até 640 px de altura).
- **Módulo "agora"** (grupo "Agora"): o local em 12 px (truncado, texto inteiro no `title`), o ícone da condição (48 a 56 px) e a temperatura na fonte display (`clamp(56px, min(11cqw, 24cqh), 112px)`), o nome da condição em 16 px e os blocos "mín." / "máx." com "↓ 18°" / "↑ 30°" em Atkinson Mono 600 de 16 px.
- **Previsão de 5 dias:** rótulo decorativo "Previsão de 5 dias" e a lista com o mesmo nome. Cada linha (mínimo de 40 px, colunas alinhadas por `subgrid`): dia ("Hoje", "SEX.") com o número abaixo, ícone de 24 a 28 px, mínima (`--v2-muted`), barra de amplitude e máxima (`--v2-foreground`, 600), com "mínima" e "máxima" só para leitor de tela. "--°" para temperatura ausente.
- **Barra de amplitude** (decorativa): trilha de 4 px em `--v2-border` (mínimo de 64 px) e o segmento do dia em `--v2-accent`, na **escala comum** de `temperatureScale` (`src/lib/weather/scale.ts`): da menor mínima à maior máxima dos 5 dias, incluindo a temperatura atual. Segmento de no mínimo 6 px; sem segmento quando falta a mínima ou a máxima. Na linha "Hoje", um ponto de 8 px em `--v2-foreground` marca a temperatura atual.
- **Ícones** (`WeatherGlyph`, `src/components/weather/weather-glyph.tsx`): os 8 casos de `WeatherCondition` em dois tons por tokens, traço de 1,5 px: estrutura em `--v2-foreground` com preenchimento em `--v2-surface-raised`; sol e raio em `--v2-accent`; gotas, flocos e faixas de neblina em `--v2-muted`. Reconhecíveis sem cor. Só no painel Clima; o Hoje e o modo noturno continuam com o `WeatherIcon`.
- **Sem local:** bloco centrado com o ícone decorativo de 32 px, "Local do clima não configurado.", a linha de apoio "Escolha a cidade em Configurações." e "Configurar" com o desenho dos controles da Agenda. **Falha sem dado:** o mesmo bloco, com a mensagem em `--v2-danger` e a ação com o `V2_GHOST_LINK_CLASS`.
- **Barra de baixo:** `SourceStatus` com `palette="v2"`, "· HH:MM" em Atkinson Mono 12 px e, com falha, a mensagem em `--v2-danger` e a ação (alvo de 44 × 44 px), quebrando linha quando falta largura.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Módulo "agora" | `--v2-surface` com fio e raio de 5 px; barra de 3 px em `--v2-accent` à esquerda da temperatura | solto, sem fundo nem fio | cartão `--v2-surface` com fio e raio de 18 px; fio de 32 × 2 px em `--v2-accent` acima do local |
| Previsão | `--v2-surface` com fio, raio de 5 px e fio entre as linhas | translúcida, raio de 24 px | cartão com fio e raio de 18 px |
| Local e rótulos | caixa alta, Atkinson Mono, 0,12em | caixa normal | caixa alta, 0,08em |
| Linha "Hoje" | traço de 3 px em `--v2-accent` | fundo `--v2-surface-raised` | fundo `--v2-surface-raised` com fio |
| Barra | régua (raio de 1 px) | pílula de 6 px | pílula de 4 px |
| Bloco sem local / falha | contorno tracejado, raio de 5 px | translúcido, raio de 24 px | cartão com fio, raio de 18 px |

- **Estados:** padrão, ícones, máximo (local de 40 caracteres, "-12°" e dias de -15° a 41°), nulos, sem local, erro sem cache, erro com cache, limite (429) e sessão encerrada, sempre sem rolagem e sem colisão nas 4 viewports. Capturas em `e2e/telas/clima.spec.ts`; testes em `e2e/weather-cabine-v2.spec.ts`.
- **Movimento:** nenhum. Uma atualização só troca números, ícones e posições.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera e superfícies, `--v2-foreground` sobre `--v2-control`; ícones e segmento em `--v2-accent`, `--v2-muted` e `--v2-foreground` (≥ 3:1). Nenhum token novo.

### Painel Produtividade (Cabine v2)

Quinto painel no Cabine v2 por dentro (#68, SPEC-68), junto com o aviso global de conclusão. Mesmo estado no servidor, ações, textos, `TabSuffix`, alertas e recuperação de interrupções das SPEC-37 e SPEC-38. Sem sessão atual, meta, tempo de foco, concentração, sequência de dias, gráfico da semana nem botão de pular fase: o skopia não guarda esses dados, e a Tarefa em Foco é do M9.

- **Composição** (igual nas três identidades; código em `src/components/productivity/` e `src/lib/cabine-v2/classes.ts`), numa grade com áreas nomeadas (`dial`, `tabs`, `body`, `foot`):
  - **paisagem:** o mostrador à esquerda, na altura toda, e a coluna de comandos à direita (`clamp(18rem, 45%, 24rem)`): abas, opções e controles, barra de baixo. 16 px entre as colunas (24 px no `ambient`), no máximo 896 × 416 px, centrada;
  - **retrato:** abas, mostrador, opções e controles, barra de baixo, empilhados (até 640 px de altura).
  - O `tabpanel` cobre a grade inteira como subgrade (`grid-template: subgrid`), para o mostrador e os comandos da aba irem cada um para a sua área; as abas e a barra ficam por cima dele (`z-index`). O fundo da coluna de comandos é um elemento decorativo próprio.
- **Anel** (`src/components/productivity/progress-ring.tsx`, decorativo): trilha inteira em `--v2-border` e o arco em `--v2-accent`, do topo no sentido horário, com diâmetro de `min(100cqw, 100cqh, 360px)` do mostrador. O arco mostra o tempo que **falta**: `remainingFraction(segundos exibidos, duração)` (`src/lib/productivity/view.ts`), com os mesmos segundos do contador. Cheio parado, encolhe a cada segundo rodando, fixo na pausa e some na conclusão. O comprimento usa `pathLength`, então não depende do tamanho.
- **Dentro do anel:** o rótulo (fase, "Timer" ou "Concluído" em `--v2-accent`), o contador e a linha de estado ("Pausado" e, no pomodoro, os quatro marcadores de 8 px e "N sessões" em Atkinson Mono 12 px).
- **Contador:** na fonte display da identidade, `tabular-nums`, altura de linha 1, com `font-size` de 22% do anel (17% para "180:00"), entre 40 e 96 px. Cabe inteiro no círculo interno e não muda de largura enquanto conta.
- **Abas:** metade da largura cada, alvo de 44 px; a atual preenchida em `--v2-accent` com `--v2-on-accent`, a outra em `--v2-control`. O `TabSuffix` fica numa linha só.
- **Opções** (fases ou durações): alvo de 44 a 48 px, fundo `--v2-control`; a atual com fundo `--v2-surface-raised` e contorno interno de 2 px em `--v2-accent`.
- **Controles grandes:** 56 px de altura, ícone de 20 px (`src/components/productivity/control-icons.tsx`, decorativo) e texto visível, dividindo a largura da coluna. O principal ("Iniciar", "Continuar", "Próxima fase", "Dispensar" do timer) tem no mínimo 136 px, em `--v2-accent` com `--v2-on-accent`; os secundários ("Pausar", "Reiniciar", "Dispensar" do pomodoro), no mínimo 56 px, em `--v2-control`. Desabilitados com 40% de opacidade.
- **Falhas:** a da ação abaixo dos controles, 12 px em `--v2-danger`. Sem dado: bloco centrado com "Produtividade indisponível." e "Tentar de novo" (`V2_GHOST_LINK_CLASS`). Barra de baixo com `SourceStatus palette="v2"` e, sem sessão, "Sessão encerrada." e "Entrar".
- **Aviso global de conclusão:** mesmo componente, posição e textos, com fundo `--v2-canvas` sólido, fio de 1 px em `--v2-border`, raio `--v2-radius-card`, ponto de 8 px em `--v2-accent`, texto em `--v2-foreground`, "Abrir" em `--v2-accent` 600 e "Fechar" em `--v2-muted`, ambos com alvo de 44 px. O formato compacto foi avaliado e não adotado.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Mostrador | `--v2-surface` com fio e raio de 5 px | solto | solto |
| Anel | pontas retas, trilha e arco recortados em 60 segmentos (máscara) | fino, pontas redondas, ponto na ponta do arco | grosso, pontas redondas, contínuo |
| Coluna de comandos | `--v2-surface` com fio, raio de 5 px | translúcida, raio de 24 px | cartão com fio, raio de 18 px |
| Rótulo e "N sessões" | caixa alta, Atkinson Mono, 0,12em | caixa normal | caixa alta, 0,08em |
| Abas, opções e controles | raio de 4 px | pílulas | raio de 12 px |
| Bloco sem dado | contorno tracejado, raio de 5 px | translúcido, raio de 24 px | cartão com fio, raio de 18 px |

- **Estados:** parado, rodando, pausado e concluído no pomodoro e no timer, máximo ("180:00", timer rodando na aba de fora, falha de ação e sessão encerrada), erro de ação, erro sem dado e sessão encerrada, sempre sem rolagem e sem colisão nas 4 viewports. Capturas em `e2e/telas/produtividade.spec.ts`; testes em `e2e/productivity-cabine-v2.spec.ts`.
- **Movimento:** só o número contando e o arco acompanhando, em degraus de um segundo; nenhuma transição.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera e superfícies, `--v2-foreground` sobre `--v2-control`, `--v2-on-accent` sobre `--v2-accent`; arco e marcadores em `--v2-accent`. Nenhum token novo.

### Painel Spotify (Cabine v2)

Sexto painel no Cabine v2 por dentro (#66, SPEC-66), junto com os diálogos de playlists e dispositivos. Mesma fonte, comandos, trava, avisos, rate limit, OAuth, marca e estados das SPEC-39 e SPEC-40. Sem seek, slider de volume, fila, favoritos, menu "…", criação de playlist, estatísticas nem playlists com miniatura no painel.

- **Composição** (igual nas três identidades; código em `src/components/spotify/` e `src/lib/cabine-v2/classes.ts`), numa grade com áreas nomeadas (`cover`, `head`, `body`, `status`):
  - **paisagem:** a capa à esquerda, na altura toda, com os avisos acima dela e o estado da fonte (`SourceStatus palette="v2"`) abaixo; o player à direita (`clamp(18rem, 50%, 30rem)`): cabeçalho, metadados, progresso, controles, volume e a barra de baixo com "Playlists" e "Dispositivos". 16 px entre as colunas (24 px no `ambient`), no máximo 960 × 416 px, centrada;
  - **retrato:** cabeçalho, avisos, capa (até 300 px), player e estado da fonte, empilhados (até 720 px de altura).
  - O fundo do player é um elemento decorativo próprio, atrás do cabeçalho e do corpo.
- **Capa:** o maior quadrado que cabe na área (`min(100cqw, 100cqh, 360px)`), inteira (`object-fit: cover` sobre a imagem 1:1), sem nada por cima e com no máximo 8 px de raio. Sem capa, o mesmo quadrado em `--v2-control` com a nota musical e "Sem capa" (decorativo). A ambientação pela cor da capa foi avaliada e não adotada (CORS do CDN, contraste variando a cada faixa).
- **Cabeçalho:** logo oficial de 20 px em `#1DB954` (a única cor literal), "Spotify", "· dispositivo" truncado em `--v2-muted` e o estado, "Tocando" ou "Pausado".
- **Metadados:** o nome da faixa na fonte display da identidade, de 20 a 32 px (`7cqw`), até duas linhas, como link para o Spotify; artistas em 14 px; álbum em 12 px `--v2-muted`, escondido só visualmente deitado com menos de 420 px de altura.
- **Progresso vivo** (`src/components/spotify/spotify-progress.tsx`): barra decorativa em `--v2-accent` sobre `--v2-border` e os tempos em Atkinson Mono `tabular-nums`. A posição é `livePosition` (`src/lib/spotify/progress.ts`): tocando, a posição informada pelo Spotify mais o tempo passado no aparelho desde a resposta (`fetchedAt`), limitada à duração; pausado, a posição informada. Cada resposta nova recoloca a posição. O relógio local só roda tocando, com o painel atual, a aba visível e fora do modo noturno, em degraus de 1 s.
- **Controles circulares:** Aleatório, Faixa anterior, Tocar/Pausar, Próxima faixa e Repetir, só com ícone (`src/components/spotify/player-icons.tsx`, decorativo) e o nome acessível no `aria-label` e no `title`. O principal tem 56 px (64 px no `ambient`), em `--v2-accent` com `--v2-on-accent`; os secundários, 44 px. Ligados (`aria-pressed`) preenchidos em `--v2-accent`; "Repetir faixa" leva um "1" no ícone. Desabilitados com 40% de opacidade.
- **Volume:** "Diminuir volume" e "Aumentar volume" de 44 × 44 px em `--v2-control`, um medidor decorativo com a fração do volume e "NN%"; sem capacidade, os dois desabilitados, o medidor vazio e "Volume indisponível".
- **Aviso de conexão** (#116): "Spotify conectado com sucesso." aparece quando o painel fica à vista depois do OAuth, sai da URL (`spotify=connected`) e some em 8 s, sem voltar ao recarregar. Os demais avisos de retorno ficam na tela e na URL.
- **Sem reprodução** (desconectado, autorização expirada, sessão expirada, não configurado, indisponível, restrito, limite, nada tocando, carregando): bloco centrado com a marca, a mensagem e a ação de hoje como botão em `--v2-accent`; "Playlists" e "Dispositivos" quando a conta está conectada. Estado da fonte abaixo do bloco.
- **Diálogos:** mesmo componente, com fundo `--v2-canvas`, fio `--v2-border`, raio `--v2-radius-card`, linhas de 48 px separadas por fio, "Ativo" com ponto em `--v2-accent`, botões de 44 px (tocar e transferir em `--v2-accent`). Só a lista rola.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Capa | módulo `--v2-surface` com fio, raio de 5 px e 12 px de respiro; capa com raio de 2 px | solta, raio de 8 px, sombra | solta, raio de 8 px, fio |
| Player | `--v2-surface` com fio, raio de 5 px | solto | cartão com fio, raio de 18 px |
| Estado | caixa alta, Atkinson Mono, 0,12em, num quadro de 1 px | caixa normal | caixa alta, 0,08em |
| Secundários | contorno de 1 px, sem fundo | sem fundo nem contorno | `--v2-control` |
| Principal | 56 px com anel externo em `--v2-accent` | 64 px | 56 px |
| Progresso | 4 px, pontas retas, marcas a cada 10% | 4 px, pontas redondas, ponto na posição | 6 px, pontas redondas |
| Medidor de volume | 20 traços | barra de 4 px | barra de 6 px |
| Botões da barra e dos diálogos | raio de 4 px | pílulas | raio de 12 px |
| Bloco sem reprodução | contorno tracejado, raio de 5 px | translúcido, raio de 24 px | cartão com fio, raio de 18 px |

- **Estados:** tocando, pausado, ligados, sem volume, sem capa, máximo (título e artistas longos, dispositivo longo, sem volume, aviso do OAuth e falha de comando), limite com dado e os estados sem reprodução, sempre sem rolagem e sem colisão nas 4 viewports. Capturas em `e2e/telas/spotify.spec.ts`; testes em `e2e/spotify-cabine-v2.spec.ts`.
- **Movimento:** só o tempo decorrido e a barra, em degraus de um segundo; nenhuma transição.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera e superfícies, `--v2-foreground` sobre `--v2-control`, `--v2-on-accent` sobre `--v2-accent`; barras e medidor em `--v2-accent` e `--v2-border`. Nenhum token novo.

### Painel Mapa Windy (Cabine v2)

Sétimo painel no Cabine v2 por dentro (#71, SPEC-71). Mesmo embed oficial, `sandbox`, `referrerPolicy`, `frame-src`, montagem só com o painel ativo, fora do modo noturno e com a aba visível, timeout de 15 s e "Tentar novamente" da SPEC-41. Sem controle de camada, linha do tempo, legenda, zoom próprio nem dados meteorológicos ao lado do mapa.

- **Composição** (igual nas três identidades e nas duas orientações; código em `src/components/windy-map/` e `src/lib/cabine-v2/classes.ts`): a moldura do mapa em toda a largura e na altura que sobra, e a barra de baixo, com 8 px entre as duas. Sem limite de tamanho: o mapa cresce com a tela e tem no mínimo 90% da largura e 75% da altura úteis do painel.
- **Nada sobre o mapa:** nenhum elemento do painel cobre a área do `<iframe>`, para a marca e o link do Windy ficarem sempre livres. Fundo da moldura em `--v2-surface`, visível antes do `onLoad` e com o mapa desmontado.
- **Barra de baixo** (44 px no mínimo): alfinete decorativo em `--v2-accent` e o nome do local (12 px, `--v2-muted`, uma linha, reticências e nome inteiro no `title`); "Carregando mapa do Windy…" em `--v2-muted` (`role="status"`) ou "O mapa do Windy demorou para responder." em `--v2-danger` (`role="alert"`); "Tentar novamente" e "Abrir no Windy" com o `V2_GHOST_LINK_CLASS`, alvo de 44 px. Em retrato ou sem largura, as ações descem para uma segunda linha.
- **Zona de navegação:** toques no mapa ficam no mapa; um swipe horizontal na barra de baixo troca de painel, além das setas e dos indicadores do shell. O escudo de interação sobre o mapa foi avaliado e não adotado (cobriria a marca do Windy até o primeiro toque); fica como candidato para a homologação #53.
- **Sem local:** bloco centrado com o desenho de vazio do Clima, ícone de mapa dobrado decorativo, "Local do clima não configurado.", "Escolha a cidade em Configurações." e "Configurar" com o `AGENDA_CONTROL_CLASS`.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Moldura | `--v2-surface` com fio, raio de 5 px, recuo de 4 px e quatro cantoneiras de 10 px em `--v2-accent` dentro do recuo | sem fio nem recuo, raio de 24 px | cartão com fio, raio de 18 px, recuo de 6 px |
| Local | caixa alta, Atkinson Mono, 0,12em | caixa normal | caixa alta, 0,08em |
| Barra de baixo | fio superior em `--v2-border` | sem fundo nem fio | sem fundo nem fio |
| Bloco sem local | contorno tracejado, raio de 5 px | `--v2-surface`, raio de 24 px | cartão com fio, raio de 18 px |

- **Estados:** carregado, carregando, demora, máximo (local de 40 caracteres com o aviso de demora) e sem local, sem rolagem nem colisão nas 4 viewports. Capturas em `e2e/telas/mapa-windy.spec.ts`; testes em `e2e/windy-cabine-v2.spec.ts`.
- **Movimento:** nenhum fora do `<iframe>`.
- **Contraste:** só pares já testados: texto v2 sobre canvas, atmosfera e superfície, `--v2-foreground` sobre `--v2-control`; alfinete, cantoneiras e ícone do vazio são decorativos. Nenhum token novo.

### Painel Central de Atenção (Cabine v2)

Oitavo painel, "Atenção" (#86, SPEC-86), já nascido no Cabine v2: quantas coisas do GitHub pedem o Fernando agora e quais são, com o que está em andamento e o que foi concluído nos últimos 7 dias a um toque. Consome o retrato de `GET /api/attention` (SPEC-84, SPEC-85) pela `getAttentionSource(repos)`; os repositórios vêm do servidor. Sem gráficos, métricas, avatares, filtro por repositório nem qualquer ação no GitHub além de abrir o link.

- **Composição:** o esqueleto do Painel Tarefas (mesma grade, `container-type: size`, coluna lateral de `clamp(13rem, 32cqw, 17rem)` em paisagem e tudo empilhado em retrato). Código em `src/components/attention/`, `src/lib/attention/view.ts` e `src/lib/cabine-v2/classes.ts` (`ATTENTION_ITEM_CLASS`, `ATTENTION_TONE_CLASS`).
- **Resumo "Precisa de você":** o total das seis categorias de atenção na fonte display (`clamp(32px, min(7cqw, 11cqh), 80px)`) com "pede você"/"pedem você", e uma contagem por linha: "Escalonadas", "Ação externa", "CI falhou", "Specs para aprovar", "Aguardando info", "PRs para revisar". Uma por linha, e não numa grade 2 × 3, para o rótulo nunca ser cortado (a caixa alta do `precision` não cabe em duas colunas em 667 × 375). Acima de 99, "99+". Sem retrato, sem números.
- **Cores das categorias**, em três níveis e sempre com o rótulo escrito: escalonada, ação externa e CI falhou em `--v2-danger`; spec para aprovar, aguardando info e PR para revisar em `--v2-accent`; em andamento, concluída e zero em `--v2-muted` (traço do item em `--v2-border`). A cor vale para o número e o traço do resumo, o contorno e o texto da etiqueta e o traço do `precision`.
- **Filtros:** "Atenção" (padrão), "Em andamento" e "Concluído", 44 px, com contagem e `aria-pressed`, no desenho dos filtros de Tarefas. No retrato ficam lado a lado, cada um com a largura do próprio texto. Trocar de filtro volta à página 1.
- **Item:** o item inteiro é um link (`target="_blank"`, `rel="noopener noreferrer"`) para a página no GitHub, com nome acessível "<categoria>: <título>, <repositório> #<número>", mínimo de 48 px e foco de 3 px. Título em 14 px truncado (inteiro no `title`, sempre texto puro); detalhe em 12 px `--v2-muted` com a etiqueta (no singular; "Mergeado" no PR concluído, "Concluída" na issue), o repositório (sem o dono quando todos são do mesmo dono), o ícone de PR ou issue com `#número` e a idade ("há 3 h") em Atkinson Mono à direita. O item de CI da branch padrão não tem número.
- **Barra de baixo:** paginação de 4 em 4 com os controles da Agenda à esquerda; à direita, "N repositório(s) sem acesso" (nomes no nome acessível e no `title`), "Lista cortada em <repo>", o `SourceStatus` v2, a mensagem em `--v2-danger` (limite com a hora em que o GitHub volta, sem botão) e "Tentar de novo" ou "Entrar".
- **Vazios:** no lugar da lista, com o desenho do vazio de Tarefas: "Escolha os repositórios que a Central acompanha." com "Abrir Configurações" (`/settings#central-de-atencao`); token ausente ou recusado, com o ícone de alerta; "Nada pede você agora." com "Os itens que precisam de você aparecem aqui.", "Nada em andamento." e "Nada concluído nos últimos 7 dias.". Erro com cache mantém a lista.
- **Expressão por identidade** (a árvore de acessibilidade é a mesma):

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Coluna lateral | módulo com fio, raio de 5 px; fio entre o resumo e os filtros | translúcido, raio de 24 px, sem fio | cartão com fio, raio de 18 px |
| Total "pede você" | `--v2-accent`, barra de 3 px à esquerda | `--v2-foreground` | `--v2-foreground`, fio de 32 × 2 px acima |
| Rótulos do resumo | caixa alta, Atkinson Mono | caixa normal | caixa normal |
| Itens | fio, raio de 4 px, traço de 3 px na cor da categoria | translúcidos, raio de 16 px | superfície com fio, raio de 12 px |
| Etiqueta da categoria | caixa alta, Atkinson Mono, raio de 2 px | pílula | raio de 6 px |

- **Estados:** padrão, máximo ("99+", 32 páginas, títulos de 200 caracteres, todos os avisos), em andamento, concluído, nada pede você, sem repositórios, token recusado, repositório sem acesso, erro, erro com cache, limite e sessão encerrada, sem rolagem nem colisão nas 4 viewports. Capturas em `e2e/telas/central-de-atencao.spec.ts`; testes em `e2e/attention-cabine-v2.spec.ts`.
- **Movimento:** nenhum.
- **Contraste:** só pares já testados (texto v2, `--v2-danger` e `--v2-accent` sobre canvas e superfícies; `--v2-on-accent` sobre `--v2-accent` no filtro ativo). Nenhum token novo.

### Login (Cabine v2)

`/login` no Cabine v2 (#72, SPEC-72). Mesma autenticação, POST nativo (SPEC-59), limite de 5 tentativas por 60 s, mensagens e SSR de antes; só a aparência muda. Código em `src/app/login/` e `src/lib/cabine-v2/classes.ts`.

- **Identidade sem sessão:** o cookie de apresentação `skopia-identity` (`HttpOnly`, `SameSite=Lax`, `Path=/`, 400 dias, `Secure` com a URL base em HTTPS) guarda só o nome da identidade e é gravado pela Server Action de `/settings` ao salvar. Sem sessão, `getCurrentPreferences` o lê: ausente ou qualquer valor fora dos três vale `cockpit`, sem alerta. Com sessão, vale o banco. Sair não apaga o cookie.
- **Tema e fontes:** sempre escuro e sem fonte display; a marca "skopia" (`h1`) usa Atkinson 600, 24 px, como a marca do shell.
- **Composição:** o fundo atmosférico da identidade (`bg-v2-backdrop`) e uma coluna centrada de até 360 px com a marca e o cartão do formulário (`--v2-surface`, `--v2-radius-card`, recuo de 20 px). Campos de 44 px em `--v2-control` com fio `--v2-border` e texto de 16 px (sem zoom no Safari), fio `--v2-danger` com `aria-invalid`; "Entrar" em `--v2-accent` com `--v2-on-accent`; erro em `--v2-danger`, 14 px, com ícone de alerta decorativo. Em telas de até 420 px de altura, recuo de 16 px e espaços de 12 px, para caber em 667 × 375 com a mensagem de erro.
- **Expressão por identidade:**

| Elemento | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| Cartão | fio de 1 px, raio de 5 px | translúcido, sem fio, raio de 24 px | fio de 1 px, raio de 18 px |
| Marca | caixa alta, Atkinson Mono, 0,12em, quadrado de 8 px em `--v2-accent` | caixa normal | caixa normal, fio de 24 × 2 px em `--v2-accent` abaixo |
| Rótulos | Atkinson Mono, caixa alta, 0,12em | caixa normal | caixa alta, 0,08em |
| Botão | raio de 4 px | pílula | raio de 12 px |

- **Movimento:** só o `active:scale-[0.96]` do botão, em 150 ms; 0 s com `prefers-reduced-motion`.
- **Contraste:** só pares já testados (texto v2 sobre a superfície na atmosfera e sobre `--v2-control`, `--v2-on-accent` sobre `--v2-accent`). Testes em `e2e/login-cabine-v2.spec.ts`; capturas em `e2e/telas/login.spec.ts`.

### Modo noturno (Cabine v2)

A camada do modo noturno no Cabine v2 (#72, SPEC-72). Mesmo ciclo por horário, pausa do runtime principal, runtime próprio do clima, textos e link "Configurações" da SPEC-25. Código em `src/components/night-mode/`.

- **Escada de baixo brilho por identidade**, igual nos dois temas (o noturno continua preto também com o tema claro), nos blocos `[data-identity]` do `src/app/globals.css`. Nenhum token fica mais claro que o `#8f8f8f` da SPEC-25, e os de texto têm ≥ 4,5:1 sobre o preto (teste em `src/app/globals.test.ts`). A escada `--night-*` antiga saiu.

| Token | `precision` | `ambient` | `cockpit` |
| --- | --- | --- | --- |
| `--v2-night-canvas` | `#000000` | `#000000` | `#000000` |
| `--v2-night-foreground` | `oklch(0.64 0.012 60)` | `oklch(0.64 0.03 50)` | `oklch(0.64 0.03 282)` |
| `--v2-night-muted` | `oklch(0.575 0.01 60)` | `oklch(0.575 0.026 50)` | `oklch(0.575 0.026 282)` |

- **Composição:** na larga em paisagem (600 px ou mais), o relógio à esquerda e a coluna lateral (data e clima, até 192 px) à direita, 32 px entre os dois; na estreita ou em retrato, uma coluna centrada. Só relógio, data, clima e o link: sem marca, indicadores, cartões, acento ou fundo atmosférico.
- **Relógio dominante** na fonte display da identidade, `tabular-nums`, `clamp(5rem, min(32vh, 22vw), 10rem)`, em `--v2-night-foreground`. Data em 12 px caixa alta em `--v2-night-muted`; clima com o `WeatherIcon` de 20 px, temperatura em Atkinson Mono 20 px e mínima, máxima e atualização em `--v2-night-muted`.
- **Saída:** "Configurações" no canto superior direito, 44 × 44 px, em `--v2-night-muted`, com anel de foco de 3 px em `--v2-night-foreground`.
- **Expressão por identidade:** fio vertical de 1 px em `--v2-night-muted` entre o relógio e a coluna só no `precision` (larga em paisagem); data com 0,12em em Atkinson Mono no `precision`, 0,3em no `ambient` e 0,08em no `cockpit`; relógio em JetBrains Mono 700, Geist 200 ou Newsreader 300.
- **Movimento:** nenhum. Fora: pixel shift, níveis de luminosidade, sair por toque e os cartões de agenda, tarefas e Spotify dos mockups. Testes em `e2e/night-mode-cabine-v2.spec.ts`; capturas em `e2e/telas/modo-noturno.spec.ts`.

### Configurações

- `/settings` inteira no Cabine v2 (#64), sobre `--v2-canvas` sólido, sem fundo atmosférico, com a estrutura da seção "Tela de configurações". Rótulos de grupo em `--v2-muted`; cartões em `--v2-surface` com `--v2-border` e `--v2-radius-card`; campos e opções marcadas em `--v2-control`; "Salvar" em `--v2-accent` com `--v2-on-accent`; erro em `--v2-danger`; foco em `--v2-focus`. As classes reaproveitadas ficam em `src/lib/cabine-v2/classes.ts`.
- **Identidade visual** (primeiro grupo): três cartões lado a lado em toda viewport, um por identidade (Precision Instrument, "Técnica e industrial"; Ambient Intelligence, "Contemplativa e imersiva"; Personal Cockpit, "Editorial e contemporânea"), com rádio visualmente oculto (`name="identity"`), nome acessível e descrição. Cada cartão traz uma miniatura decorativa e estática (`aria-hidden`): "skopia · Hoje", o relógio `10:46` na fonte display da identidade (com `clamp()` para caber), a data, um módulo com `23°` e a pílula "Em foco", e três indicadores. A miniatura declara a própria identidade e o tema e a cor marcados no formulário (ainda não salvos). A opção marcada tem borda de 2 px em `--v2-accent` e um círculo preenchido com marca de verificação; as outras, borda de 1 px em `--v2-border` e círculo vazio. Na estreita, a marca fica acima do nome.
- **Cor de ação:** seis opções, com "Cor da identidade" em primeiro. A amostra de cada uma usa o `--v2-accent` no escopo da identidade e do tema marcados; a de "Cor da identidade" acompanha a identidade marcada. Com `accent` nulo, vem marcada "Cor da identidade".
- **Gravação:** "Salvar" grava tudo junto, inclusive a identidade, e aplica a identidade, o tema e a cor ao `<html>` sem recarregar. A prévia antes de salvar fica só nas miniaturas e nas amostras.
- **Central de Atenção** (#85, #91): o cartão lista os repositórios que o token de leitura enxerga (`GET /api/attention/repositories`), com caixas de marcar de 44 px dentro do `fieldset` "Repositórios acompanhados": os já escolhidos no topo e marcados (`--v2-control`), depois os outros pelo push mais recente; nome em Atkinson Mono de 14 px, quebrando onde precisar, e selos em pílula com fio `--v2-border` ("privado", "arquivado", "sem acesso pelo token"). Abaixo, "N de 10 escolhidos" e a ajuda (ou "Limite de 10 atingido. Desmarque um para escolher outro.", com as desmarcadas a 50%). Com mais de 10 repositórios, o campo "Filtrar repositórios" acima esconde sem desmarcar; a lista tem até 288 px e rola dentro do cartão. "Digitar a lista" troca para o campo de texto da #85 ("Escolher da lista" volta); o campo de texto também é a reserva quando a lista não carrega, com o motivo em `--v2-muted` acima. Enquanto carrega, "Carregando repositórios do token…". Capturas em `e2e/telas/configuracoes.spec.ts` (`configuracoes-central--*`).

### Amostra

- `/cabine-v2` mostra as seis paletas, a tipografia, os tokens com o valor e os estados (acento, erro, foco). A rota é autenticada e não tem link na navegação. É a referência da aprovação estética do Cabine v2 e pode ser aberta no iPhone 8.

## Cabine v3 (fundações)

Evolução do Cabine v2 para leitura à distância (#93), desenhada no canvas da ferramenta de design do Claude. Esta issue troca só o shell e cria os componentes; cada painel migra depois numa issue própria.

- Canvas (pranchetas de cada tela e estado): https://claude.ai/artifact/A7iCXwYZP7V9AmWagxaSYz
- Design system "Skopia Cabine" (tokens e componentes): https://claude.ai/artifact/FL8v3i51E9LH6uiNaY4NZ2

### Princípios
- **Um herói por tela:** um número ou estado lido a 1,5 m, no `HeroNumeral`.
- **Trilho vivo:** o trilho mostra o estado de cada painel, para decidir para onde ir sem abrir.
- **Forma além de cor:** todo estado tem forma (▲ ● ○, anel, barra, contagem) e texto ou nome acessível.
- **Piso de 15 px em listas** nas migrações dos painéis.

### Trilho
- **Larga (600 px ou mais):** coluna de 56 px à esquerda, depois da área segura esquerda, com um item de 44 × 44 px por painel visível, na ordem de `/settings`, centrada na altura e sem espaço entre os itens (8 × 44 = 352 px cabem em 375). Se não couber, rola na vertical sem barra visível. **Estreita (até 599 px):** os mesmos itens numa barra inferior de 44 px acima da base segura.
- **Item:** ícone de 22 px (`PanelIcon`, `src/components/cabine-v2/icons.tsx`) em `--v2-muted` (`--v2-foreground` no hover com mouse). Atual: fundo `--v2-surface-raised`, ícone em `--v2-accent`, barra de 3 × 20 px em `--v2-accent` na borda esquerda (20 × 3 na base, na estreita) e `aria-current="true"`. Raio do item: 4 px com fio de 1 px em `--v2-border` no `precision`, 16 px no `ambient`, 12 px no `cockpit`.
- **Nome acessível:** "Ir para o painel <título>", mais o estado do selo depois de uma vírgula.
- As setas de mouse e os pontos saíram; o teclado troca de painel pelas setas e o toque pelo swipe, fora do trilho.
- **Movimento:** o fundo do item atual troca em 200 ms `ease-out`; com `prefers-reduced-motion: reduce`, 0 s.

### Selos
Decorativos (`aria-hidden`), calculados por `railBadges` (`src/lib/cabine-v2/rail-badges.ts`) a partir da **leitura passiva** do runtime (`subscribePassive`, `usePassiveSource`): o trilho lê o último retrato que a fonte já tem e nunca dispara busca nem muda intervalo.

| Painel | Quando | Selo | Nome acessível |
| --- | --- | --- | --- |
| Atenção | total das seis categorias humanas > 0 | pílula de 18 px, número em `--v2-on-danger` sobre `--v2-danger`, "99+" acima de 99 | "…, 7 pedem você" |
| Tarefas | alguma tarefa aberta atrasada | ▲ de 12 × 10 px em `--v2-danger` | "…, 2 atrasadas" |
| Agenda | compromisso de hoje, com horário, começa em até 30 min e ainda não começou | ponto de 8 px em `--v2-accent` | "…, compromisso em 28 min" |
| Produtividade | pomodoro ou timer rodando ou pausado (o pomodoro vence) | anel de 2,5 px em `--v2-accent` com a fração que falta, em degraus de 1 s, parado na pausa | "…, foco rodando" / "…, timer pausado" |
| Spotify | tocando, com retrato de até 2 min | três barras de 2 px em `--v2-accent`, paradas | "…, tocando" |

- Sem selo com a fonte em `loading`, `error` ou `unauthorized`, ou sem dado. Um painel fora da tela tem a fonte em `paused` com o último dado: esse dado vale, como valeria ao abrir o painel. O Spotify é a exceção, porque "tocando" envelhece rápido.
- Contraste (testado em `src/app/globals.test.ts`): número do selo ≥ 4,5:1; `--v2-danger` e `--v2-accent` ≥ 3:1 sobre `--v2-canvas` e `--v2-surface-raised`, nas seis paletas.

### Cabeçalho
`PanelHeader`, 40 px abaixo do topo seguro e à direita do trilho: "skopia" em Atkinson 600, 13 px, `--v2-muted`, "/" e o título do painel atual em 600, 15 px, `--v2-foreground`, truncado (Atkinson Mono, caixa alta e 0,12em no `precision`). À direita, o espaço do estado da fonte (vazio até cada painel migrar) e a engrenagem de 44 px, que some com o modo noturno ativo. Na lista vazia, o cabeçalho volta à lateral da área segura, sem trilho.

### Reserva
Topo: área segura + 44 px: o cabeçalho tem 40 px, mas a engrenagem de 44 px fica presa ao topo e passa 4 px da linha, e a reserva a respeita para não colidir com o painel. Larga: esquerda = área segura + 56 px do trilho + 8 px; base `max(0,5rem, área segura)`; direita `max(1rem, área segura)`. Estreita: base = área segura + 44 px; laterais `max(1rem, área segura)`. Avisos globais: área segura + 48 px. Em 667 × 375 a área do painel tem 587 × 323 px (era 635 × 323); em 390 × 844, 756 px de altura. A moldura `PANEL_FRAME_CLASS` continua a única reserva. Único ajuste por dentro de um painel: o mínimo da coluna lateral de Tarefas caiu de 15rem para 13rem, porque a lista quebrava linha e passava 7 px da altura.

### Componentes (`src/components/ui/`)
Um arquivo por componente, com teste ao lado, só com tokens `--v2-*` e as variantes de identidade. Mostrados na amostra `/cabine-v2`.
- `NavRail` e `PanelHeader`: o shell.
- `StatusBadge`: crítico (▲, `--v2-danger`), pede ação (●, `--v2-accent`), informativo (○, `--v2-control`), sempre com rótulo; raio de 6 px no `cockpit`, pílula no `ambient`, 2 px com Atkinson Mono em caixa alta no `precision`.
- `HeroNumeral`: fonte display da identidade, `tabular-nums`, nos tamanhos `xl` 124, `l` 88, `m` 56 e `s` 32 px, com rótulo e unidade opcionais.
- `SegmentedControl`: botões de 44 px com `aria-pressed` e contagem opcional; o ativo em `--v2-accent`.
- `Pager`: anterior, "N de M" e próxima, em controles de 44 px.
- `Card`: `--v2-surface`, fio `--v2-border` e `--v2-radius-card` (5 / 24 / 18 px); translúcido e sem fio no `ambient`.

### Design system gerado do código
`make ds-tokens` grava `docs/design-system/tokens.json` a partir de `src/lib/cabine-v2/tokens.ts` (paletas e escada noturna, espelhos testados do `globals.css`): 15 tokens de cor × 6 temas, tipografia, espaçamento, raios por identidade e as medidas do shell. O `scripts/ds-tokens.test.ts` falha se o arquivo versionado não bater com o gerado. O design system é republicado a partir desse arquivo; ninguém edita token direto nele.

## Evangelion (`eva`, #122)

Identidade feita com os componentes do [Evangelion UI](https://www.ff.bio/ui/evangelion), tema Original, copiados para `src/components/evangelion/` (MIT). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). O kit só tem temas escuros: o claro ("papel de comando") é do skopia. A `eva` herda a expressão em cartões do `cockpit` nas telas que ainda não têm peças próprias.

| Onde | Componente |
| --- | --- |
| Relógio do Hoje e contador da Produtividade | dígitos de 7 segmentos (`EvaSevenSeg`), decorativos, com o texto ao lado para leitor de tela |
| Clima e outros fusos no Hoje | Stat Tile |
| Tempo que falta na Produtividade | Meter em 24 células: verde, âmbar abaixo de 25%, vermelho abaixo de 10% |
| Abas, opções e controles da Produtividade | Tabs, Segmented Control e Button do `@ui-sdk/react`, com o CSS do kit e alvos de 44 px |
| Dia da Agenda, total de Tarefas e total da Central de Atenção | dígitos de 7 segmentos (`EvaNumeral`), com o número em texto para leitor de tela |
| Botão de concluir e tarefa concluída | um conector do Connectors (`EvaConnector`): solto na tarefa aberta, encostando em "Confirmar" e encaixado na concluída; vermelho na atrasada |
| Resumo "Precisa de você" | mapa inspirado no System Map (`EvaAttentionMap`): total na placa central, uma chapa por categoria, vermelha e com o elo rompido quando é crítica |
| Temperatura no Clima | dígitos de 7 segmentos, com o grau desenhado pelo CSS |
| Previsão no Clima | Area Chart das mínimas e máximas (`EvaAreaBand`), decorativo, e as barras de amplitude em células |
| Progresso do Spotify | Waveform (`EvaTrackWave`), acesa até o ponto da faixa e em movimento só enquanto toca |
| Espera do Mapa Windy | curvas de nível em SVG (`EvaContours`) atrás do mapa, vermelhas se ele demorar; o Topo Map do kit depende do three.js e ficou fora |
| Cartões, botões, filtros e calendário da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com o desenho do Card, do Button e do Segmented Control em `src/components/eva/panels.css`; os do Clima, do Spotify e do Mapa Windy ficam em `panels-media.css` |
| Configurações | uma chapa por seção (Card), Radio, Checkbox, Switch, Input, Textarea e Button do kit, por CSS sobre os controles nativos (`src/components/eva/forms.css`) |
| Login e diálogos de playlists e dispositivos | Dialog com a faixa zebrada; borda e faixa vermelhas quando há erro |
| Cabeçalho | kanji decorativo do painel e Status Plate com o pior estado entre as fontes dele |

| Alarme | Efeito | Para |
| --- | --- | --- |
| Pomodoro ou timer concluído | Emergency em tela cheia, "CONCLUÍDO", no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc; sem toque, fica aceso sem piscar depois de 30 s |
| Compromisso começando | Alert Flash dentro do cartão | em 15 s |
| Tarefa atrasada | placa "Atrasada" no Hoje e selo do trilho piscando, Hex Field em vermelho | quando não há mais atraso |
| Tarefa atrasada em Tarefas e item crítico na Central de Atenção | etiqueta vermelha piscando na lista | quando a tarefa ou o item sai da lista |
| Fonte com erro ou sem acesso | Status Plate vermelha piscando no cabeçalho | quando a fonte volta |

- **Ritmo:** compasso de 500 ms. Placas e selos piscam 1 vez por segundo e o Emergency, 2. O limite é 3.
- **Pausas:** modo noturno, página oculta, painel fora de vista. Com "Reduzir movimento", aceso sem piscar.
- **Hex Field:** canvas a 30 quadros por segundo atrás do relógio. As cores ficam em `src/components/evangelion/field-skin.ts` e passam 4,5:1 com os dígitos em qualquer combinação (`field-skin.test.ts`). Por isso os dígitos ficam em `--eva-digit`, o âmbar da identidade, com qualquer cor de ação.
- **Fontes extras:** Barlow Condensed 700 nos rótulos (`--font-eva-label`) e Shippori Mincho B1 800 nos kanji (`--font-eva-kanji`), auto-hospedada em `src/lib/cabine-v2/fonts/` só com os caracteres de `src/components/eva/labels.ts` (12,8 KB). Caractere novo exige gerar o arquivo de novo. O texto corrido continua em Atkinson Hyperlegible.
- **Som:** os sinais sintetizados do kit, só com "Visual e som": um por alarme e um curto por toque em botão, link ou opção (`EvaTouch`, no layout raiz). O login é sempre mudo.

## Sci-Fi (`scifi`, #130)

Identidade feita com os componentes do [scificn/ui](https://www.scificn.dev/), paleta Sci-Fi, copiados para `src/components/scificn/`. O repositório do kit não tem licença formal; o site autoriza copiar e modificar, e cada arquivo cita a origem (`LICENSE.txt` na pasta). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). As paletas Star Wars e Alien ficaram fora. O kit só tem temas escuros: o claro ("papel de impressora") é do skopia, sem brilho. A `scifi` parte da expressão em cartões do `cockpit`.

| Onde | Componente |
| --- | --- |
| Relógio do Hoje e contador da Produtividade | Panel de canto grande com linhas de varredura |
| Clima e outros fusos no Hoje | Stat Card |
| Próximo compromisso e Tarefas do dia | Panel com cabeçalho; Badge em "em 15 min", na contagem e em "Atrasada"; Skeleton na carga |
| Tempo que falta na Produtividade | Progress em caracteres, 20 células, decorativo |
| Abas, opções e controles da Produtividade | Tabs e Button (EXEC no principal, ABORT em "Reiniciar"), com alvos de 44 px; Spinner na carga |
| Agenda | calendário no desenho do Grid, com o dia marcado por um quadrado; Panel e Button na barra do mês e nos eventos |
| Tarefas | Checkbox `[■]` decorativo no botão de concluir e na concluída (`ScifiTaskCheck`); etiquetas no desenho do Badge |
| Resumo "Precisa de você" | Status Grid (`ScifiAttentionStatus`): o total no cabeçalho e uma linha por categoria, com o ponto vermelho na crítica. O Node Graph do kit ficou fora: escreve em 8 e 10 px |
| Botões, filtros e listas da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com o desenho do kit em `src/components/scifi/panels.css` |
| Clima | Line Chart das máximas e mínimas (`ScifiForecastChart`), decorativo e sem os números dos eixos (9 px no kit); amplitude de cada dia em células, como o Progress |
| Spotify | "Tocando" no desenho do Badge; progresso e volume em células; botões retos; capa com a quina cortada |
| Espera do Mapa Windy | Terminal (`ScifiWindyTerminal`) atrás do mapa, vermelho se ele demorar |
| Configurações | uma chapa por seção (Panel), Checkbox, Switch, Input, Textarea e Button do kit, por CSS sobre os controles nativos (`src/components/scifi/forms.css`) |
| Login e diálogos de playlists e dispositivos | Dialog, com linhas de varredura no login; borda vermelha quando há erro |
| Cartões e botões do Clima, do Spotify e do Mapa Windy | os elementos das outras identidades, com o desenho do kit em `src/components/scifi/panels-media.css` |
| Cabeçalho | Badge decorativo com o pior estado entre as fontes do painel: Ativo, Buscando, Aviso, Crítico ou Inativo |

| Movimento | Efeito | Para |
| --- | --- | --- |
| Relógio do Hoje | tremula uma vez a cada 8 s | nas pausas abaixo |
| Cursor no fim de Tarefas do dia | pisca 1 vez por segundo | nas pausas abaixo |
| Ponto de "Tocando" no Spotify | pisca 1 vez por segundo | na pausa e nas pausas abaixo |
| Cursor do Terminal no Mapa Windy | pisca 1 vez por segundo | quando o mapa chega e nas pausas abaixo |
| Pomodoro ou timer concluído | Dialog com tremor de 300 ms e borda pulsando, no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc; sem toque, fica aceso sem pulsar depois de 30 s |
| Compromisso começando | Alert dentro do cartão, pulsando | em 15 s |
| Tarefa atrasada | etiqueta "Atrasada" no Hoje e selo do trilho pulsando | quando não há mais atraso |
| Tarefa atrasada em Tarefas e item crítico na Central de Atenção | contorno da etiqueta pulsando na lista | quando a tarefa ou o item sai da lista |
| Fonte com erro ou sem acesso | etiqueta "Crítico" pulsando no cabeçalho | quando a fonte volta |

- **Ritmo:** pulsos de 2 s. Nenhum efeito passa de 3 piscadas por segundo. No kit o pulso apaga o elemento; aqui só a borda pulsa, e o texto fica legível o tempo todo.
- **Pausas:** modo noturno, página oculta, painel fora de vista e "Reduzir movimento".
- **Linhas de varredura:** preto a 12% no escuro e 5% no claro (`--scifi-scan`). O relógio passa 4,5:1 debaixo delas com qualquer cor de ação (`src/components/scifi/scifi.test.tsx`).
- **Som:** o kit não tem sons; a conclusão usa o som de sempre.

## Cosmic (`cosmic`, #138)

Identidade feita com os componentes do [Cosmic UI](https://cosmic-ui.com/docs/), copiados para `src/components/cosmic-ui/` (MIT; cada arquivo cita a origem e as mudanças). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). O kit só tem tema escuro: o claro ("papel de planta técnica") é do skopia, sem brilho. O laranja do kit não passava no contraste e foi clareado. A `cosmic` parte da expressão em cartões do `cockpit`.

| Onde | Componente |
| --- | --- |
| Relógio do Hoje e contador da Produtividade | Frame com moldura de HUD; numerais em células fixas (`CosmicDigits`) |
| Clima, outros fusos, próximo compromisso e Tarefas do dia | Card com a moldura Bevel |
| Tarefa atrasada no Hoje | etiqueta "Atrasada" em Frame na cor de erro |
| Abas Pomodoro e Timer | Tabs |
| Fases e durações | Button Group |
| Comandos da Produtividade | Button com a moldura Slant |
| Tempo que falta na Produtividade | 20 segmentos inclinados, peça do skopia: o kit não tem barra de progresso |
| Fonte buscando sem dados | Orbit Loader |
| Título do painel | Glitch Text |
| Item ativo do trilho | Frame com a moldura Bracket |
| Cabeçalho | Signal Meter decorativo com o pior estado entre as fontes do painel: Ao vivo, Buscando, Sinal fraco, Sem sinal, Sem acesso ou Pausado |
| Agenda | calendário e eventos com a moldura Bevel; dia marcado preenchido e hoje com contorno, com a quina cortada; dia com evento leva uma luz inclinada. O Date Picker do kit ficou fora: é um campo que abre um calendário flutuante |
| Tarefas | Checkbox decorativo no botão de concluir e na concluída (`CosmicTaskCheck`); coluna e itens com a moldura Bevel |
| Resumo "Precisa de você" | Radar Scan decorativo (`CosmicAttentionRadar`), com um alvo por categoria que tem itens: os críticos em laranja, mais perto do centro |
| Clima | gráfico das máximas e mínimas dos 5 dias (`CosmicForecastChart`), decorativo, em SVG: o Chart do kit é só um invólucro do Chart.js, que pesaria mais que o resto da identidade; amplitude de cada dia em segmentos inclinados |
| Spotify | botões com a quina cortada; progresso e volume em segmentos inclinados; etiqueta acesa só em "Tocando"; a capa fica inteira, com a mira do Bracket em volta |
| Espera do Mapa Windy | Terminal Typewriter (`CosmicWindyTerminal`), decorativo, que sai quando o mapa chega e avisa em vermelho se ele demorar |
| Cartões e botões do Clima, do Spotify e do Mapa Windy | os elementos das outras identidades, com o desenho em `src/components/cosmic/panels-media.css` |
| Configurações | um Card por seção; Radio Group, Checkbox, Switch (no desenho Slant), Input, Textarea e Button do kit, por CSS sobre os controles nativos (`src/components/cosmic/forms.css`) |
| Login e diálogos de playlists e dispositivos | Dialog com a moldura Bevel, com a linha na cor de erro quando algo falha; os diálogos abrem sem movimento, como nas outras identidades |
| Botões, filtros, itens e etiquetas da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com os desenhos Bevel e Slant por CSS em `src/components/cosmic/panels.css`, sem um SVG por item |

- **Molduras:** Bevel, Slant e Bracket vêm da galeria do kit. A do HUD, as das abas e a da etiqueta não existem na galeria e foram desenhadas pelo skopia, sobre o mesmo Frame (`src/components/cosmic-ui/paths.ts`).

| Movimento | Efeito | Para |
| --- | --- | --- |
| Entrada no painel | módulo do relógio e cartões se montam (`build-on` e `stroke-n-fill`), e o título se decodifica | uma vez, em menos de 1 s |
| Medidor de sinal | barras respiram enquanto a fonte está ao vivo ou buscando | nas pausas abaixo |
| Orbit Loader | gira enquanto a fonte busca | na resposta e nas pausas abaixo |
| Tarefa atrasada | etiqueta pisca na chegada (`blinky`, 1,4 s) | uma vez |
| Tarefa atrasada em Tarefas e item crítico na Central de Atenção | etiqueta pisca (`blinky`, 1,4 s) | uma vez a cada entrada no painel |
| Radar da Central de Atenção | feixe dá uma volta a cada 4 s, e cada alvo acende quando ele passa | nas pausas abaixo |
| Terminal do Mapa Windy | texto digitado a 38 letras por segundo e cursor piscando 1 vez por segundo | o texto, uma vez; o cursor, quando o mapa chega e nas pausas abaixo |
| Compromisso começando | Alert sobre o cartão, com entrada `glitch` e moldura pulsando | em 15 s |
| Pomodoro ou timer concluído | Alert Dialog com entrada `crash-n-blink` e moldura pulsando, no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc; sem toque, fica aceso sem pulsar depois de 30 s |

- **Ritmo:** nenhum efeito passa de 3 piscadas por segundo. Só a moldura pulsa, e o texto fica legível o tempo todo.
- **Pausas:** modo noturno, página oculta, painel fora de vista e "Reduzir movimento".
- **Som:** o kit não tem sons; a conclusão usa o som de sempre.

## Glass (`glass`, #140)

Identidade feita com os componentes do [shadcn-glass-ui](https://artyhoo.github.io/shadcn-glass-ui-library/), copiados para `src/components/glass-ui/` (Apache 2.0; cada arquivo cita a origem e as mudanças). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). O escuro é o tema `glass` do kit com vidro fumê no lugar do véu branco, porque nas cores originais o texto secundário dava 2,68:1. O claro é o `light` dele, com os tons de texto escurecidos. A `glass` parte da expressão em cartões do `cockpit`.

| Onde | Componente |
| --- | --- |
| Fundo de todas as telas | Animated Background: degradê e quatro luzes em degradê radial, atrás do carrossel, que não andam com ele |
| Relógio do Hoje e contador da Produtividade | Card forte |
| Clima, outros fusos, próximo compromisso e Tarefas do dia | Card médio |
| "Em 15 min", "2 tarefas" e "Atrasada" | Badge, com ponto na de atraso |
| Contador da Produtividade | Circular Progress em volta do número |
| Sessões do pomodoro | Stepper decorativo, com ✓ nas feitas, ao lado do texto "N sessões" |
| Abas Pomodoro e Timer | Tabs |
| Fases e durações | Segmented Control, como grupo de rádios |
| Comandos da Produtividade | Button |
| Item ativo do trilho | o degradê do Icon Button, por CSS |
| Cabeçalho | Status Indicator decorativo com o pior estado entre as fontes do painel: Ao vivo, Buscando, Desatualizado, Com erro, Sem acesso ou Pausado |
| Fonte buscando sem dados | Skeleton |
| Agenda | calendário, barra do mês, dia e eventos em cartões; dia marcado com o degradê do Button e hoje com contorno |
| Tarefas | Checkbox decorativo no botão de concluir e na concluída (`GlassTaskCheck`); coluna e itens em cartões |
| Itens da Central de Atenção | Notification: ícone decorativo numa caixa colorida (`GlassAttentionIcon`), de alerta nas categorias críticas, de verificação nas concluídas e de informação nas outras |
| Filtros, botões e etiquetas da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com o desenho do Button e do Badge por CSS em `src/components/glass/panels.css` |
| Clima | Sparkline decorativa com as máximas dos 5 dias (`GlassForecastChart`), com a base na menor mínima; barras de amplitude com o degradê da Rainbow Progress, do frio ao quente. A Recharts, que o kit usa, ficou fora pelo peso |
| Spotify | Progress no tempo e no volume; Button nos controles; "Tocando" como Badge com ponto; capa inteira numa moldura de vidro. O Slider ficou fora, porque o volume muda por botões |
| Mapa Windy | moldura em cartão; Skeleton até o mapa chegar (`GlassWindyBackdrop`) |
| Configurações | um Card por seção; Segmented Control no tema e nos alertas; Switch, Checkbox, Input e Button sobre os controles nativos (`forms.css`). O Select ficou fora: não há lista de escolha única |
| Login | cartão de vidro com Input e Button; borda do campo na cor de erro quando falha |
| Playlists e Dispositivos | Modal com desfoque real do painel atrás, sem movimento; "Ativo" como Badge. O Sheet ficou fora, porque entra deslizando pela lateral |

- **Regra de cor:** direto sobre o fundo de luzes, só texto principal e secundário. Destaque, erro e cor de ação escolhida ficam sempre sobre vidro, onde passam 4,5:1.
- **Desfoque:** nenhum cartão, trilho ou cabeçalho usa `backdrop-filter`: sobre o fundo de luzes, a diferença medida foi de 2 em 255. Só o aviso de conclusão e os diálogos do Spotify usam, numa camada, e sem o efeito eles ficam opacos.
- **Cor de ação:** com uma cor escolhida em Configurações, o botão principal, o item do trilho e o anel a seguem.

| Movimento | Efeito | Para |
| --- | --- | --- |
| Luzes do fundo | flutuam num ciclo de 8 s (`orb-float`) | nas pausas abaixo e com um diálogo aberto |
| Entrada no painel | cartões surgem (`fade-in`) | uma vez, em 0,5 s |
| Botão | onda a partir do toque | em 0,6 s |
| Skeleton | brilho deslizante enquanto a fonte busca | na resposta e nas pausas abaixo |
| Compromisso começando | Alert sobre o cartão, com brilho pulsando na borda a cada 2 s (`pulse-glow`) | em 15 s |
| Pomodoro ou timer concluído | Modal com o mesmo brilho na borda, no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc; sem toque, fica aceso sem pulsar depois de 30 s |

- **Pausas:** modo noturno, página oculta, painel fora de vista e "Reduzir movimento".
- **Som:** o kit não tem sons; a conclusão usa o som de sempre.

## Neobrutal (`neobrutal`, #154)

Identidade feita com os componentes do [neobrutalism-components](https://github.com/ekmas/neobrutalism-components), copiados para `src/components/neobrutalism/` (MIT; cada arquivo cita a origem e as mudanças). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). O claro é a paleta azul do kit; o escuro é o modo escuro que ele teve até setembro de 2026, com o fundo escurecido. O contorno é preto nos dois. A `neobrutal` parte da expressão em cartões do `cockpit`.

| Onde | Componente |
| --- | --- |
| Fundo de todas as telas | quadriculado estático de 40 px, só com CSS |
| Relógio do Hoje | Card preenchido com a cor viva, texto preto |
| Clima, outros fusos, próximo compromisso, Tarefas do dia e contador da Produtividade | Card |
| "Em 15 min", "2 tarefas" e "Atrasada" | Badge: cor viva, neutro e vermelho |
| Tempo da Produtividade | Progress, embaixo do contador |
| Sessões do pomodoro | Star, cheia nas feitas, ao lado do texto "N sessões" |
| Abas Pomodoro e Timer | Tabs |
| Fases e durações | Toggle Group, como grupo de rádios |
| Comandos da Produtividade | Button |
| Item ativo do trilho | caixa com contorno e cor viva, por CSS |
| Cabeçalho | Badge decorativo com o pior estado entre as fontes do painel: Ao vivo, Buscando, Desatualizado, Com erro, Sem acesso ou Pausado |
| Fonte buscando sem dados | Skeleton |
| Agenda | Calendar em cartão: dia marcado com a cor viva e contorno, hoje com contorno (marcado e hoje, contorno duplo); eventos no desenho do Item |
| Tarefas | Checkbox decorativo no botão de concluir e na concluída (`NeobrutalTaskCheck`); coluna em Card e tarefas no desenho do Item |
| Itens da Central de Atenção | Item: ícone decorativo numa caixa de cor viva (`NeobrutalAttentionIcon`), vermelha nas categorias críticas, verde nas concluídas e na cor do tema nas outras |
| Filtros, botões e etiquetas da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com o desenho do Button (variante sem sombra) e do Badge por CSS em `src/components/neobrutal/panels.css` |
| Clima | Chart de barras decorativo com as máximas dos 5 dias (`NeobrutalForecastChart`), com a base na menor mínima e a maior na cor viva; barras de amplitude no desenho da Progress. A Recharts, que o kit usa, ficou fora pelo peso |
| Spotify | Image Card em volta da capa inteira; Progress no tempo e no volume; Button nos controles, com sombra só no principal; "Tocando" como Badge com ponto. O Slider ficou fora, porque o volume muda por botões |
| Mapa Windy | moldura em Card; Skeleton até o mapa chegar (`NeobrutalWindyBackdrop`) |
| Configurações | um Card por seção; Toggle Group no tema e nos alertas; Switch, Checkbox, Input e Button sobre os controles nativos (`forms.css`) |
| Login | Card com Input e Button; borda do campo na cor de erro quando falha |
| Playlists e Dispositivos | Dialog com contorno e sombra, sem a entrada com zoom; linhas no desenho do Item; "Ativo" como Badge |

- **Regra de cor:** a cor viva (`--main` e `--fill-*`) só preenche, sempre com texto ou ícone preto. Texto colorido usa `--v2-accent` e `--v2-danger`, ajustados para 4,5:1 no fundo, nas linhas do quadriculado e no cartão.
- **Cor de ação:** com uma cor escolhida em Configurações, os preenchimentos passam ao tom vivo equivalente do kit.
- **Sombra:** 4 px para a direita e para baixo, sem desfoque; o arranjo reserva esse espaço.
- **Foco:** anel de 3 px na cor de destaque, a 2 px do controle.

| Movimento | Efeito | Para |
| --- | --- | --- |
| Botão | afunda 4 px e cobre a própria sombra | ao soltar |
| Skeleton | pulsa enquanto a fonte busca | na resposta e nas pausas abaixo |
| Compromisso começando | Alert em cor viva sobre o cartão, com o nome parado e repetido numa Marquee decorativa | em 15 s |
| Pomodoro ou timer concluído | Alert Dialog com uma estrela girando, no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc; sem toque, a estrela para depois de 30 s |

- **Pausas:** modo noturno, página oculta, painel fora de vista e "Reduzir movimento".
- **Som:** o kit não tem sons; a conclusão usa o som de sempre.

## Caderno (`sketch` e `sketch-board`, #164)

Identidade feita com os componentes do [sketchbook-ui](https://github.com/SarthakRawat-1/sketchbook-ui), copiados para `src/components/sketchbook-ui/` (MIT; cada arquivo cita a origem e as mudanças). Decisão e limites no [ADR 0009](adr/0009-componentes-por-identidade.md). Parte da expressão em cartões do `cockpit`.

| Papel | Código | Tema | Fundo |
| --- | --- | --- | --- |
| Branco | `sketch` | claro | papel creme com pautas de 24 px, o original do kit |
| Grafite | `sketch` | escuro | quase preto, com as mesmas pautas |
| Quadro de escola | `sketch-board` | escuro | verde de quadro-negro, com manchas de giz apagado |

Em Configurações há um cartão só, "Caderno", e com ele marcado o grupo Tema mostra os três papéis. Quem chega com o tema escuro cai no Quadro de escola; com o claro, no Branco. Ao sair, Grafite e Quadro viram Escuro, e Branco vira Claro. `sketch-board` com o tema claro é igual ao Branco.

| Onde | Componente |
| --- | --- |
| Relógio do Hoje | Card adesivo com fita |
| Clima, outros fusos, próximo compromisso e contador da Produtividade | Card de papel |
| Tarefas do dia | Card de caderno: furos, margem e pautas |
| "Em 15 min", "2 tarefas" e "Atrasada" | Badge em hexágono deitado, para caber numa linha |
| Tempo da Produtividade | Progress com rabisco, embaixo do contador |
| Sessões do pomodoro | quatro Checkbox decorativos, ao lado do texto "N sessões" |
| Abas Pomodoro e Timer | Tabs em pílula |
| Fases e durações | rádios nativos com o contorno das abas |
| Comandos da Produtividade | Button, inclinado 0,8 grau, com a estrelinha do kit |
| Item ativo do trilho | contorno das abas (`SketchRailFrame`) |
| Cabeçalho | ponto de cor e texto com o pior estado entre as fontes do painel |
| Fonte buscando sem dados | Skeleton, e a ampulheta do Spinner na Produtividade |
| Agenda | grade do DatePicker em Card: dia marcado com mancha e contorno picotado, hoje com contorno na cor de destaque, os dois juntos com mancha e contorno inteiro; eventos em Card |
| Tarefas | Checkbox decorativo no botão de concluir e na concluída (`SketchTaskCheck`); lista na folha de caderno, com furos e margem |
| Itens da Central de Atenção | Avatar decorativo com um símbolo (`SketchAttentionIcon`): exclamação nas categorias críticas, risco nas concluídas e "i" nas outras |
| Entre os itens das três listas | Divider tracejado |
| Filtros, botões e etiquetas da Agenda, das Tarefas e da Central de Atenção | os elementos das outras identidades, com o desenho das Tabs, do Button e do Badge por máscaras de CSS em `src/components/sketch/panels.css` |
| Clima | "agora" no Card adesivo com fita; previsão em Card, com a amplitude no Progress com rabisco e hoje no contorno das abas. O kit não tem gráfico |
| Spotify | capa inteira numa moldura de papel, sem nada por cima; Progress com rabisco no tempo e no volume; controles no círculo do Avatar; "Tocando" em Badge |
| Mapa Windy | moldura de papel; ampulheta do Spinner até o mapa chegar (`SketchWindyBackdrop`) |
| Configurações | um Card por seção; Tabs no papel e nos alertas; Switch (sem o deslize), Checkbox, Radio, Input e Button sobre os controles nativos (`forms.css`); Divider entre os painéis |
| Login | Card adesivo com fita, Input e Button; contorno do campo na cor de erro quando falha |
| Playlists e Dispositivos | Modal sem a entrada quicando; Divider entre as linhas; "Ativo" em Badge |

O contorno dos campos de texto é a imagem de fundo deles, porque um `input` não aceita pseudo-elemento: as cores vão por extenso em `forms.css`, e um teste as compara com a paleta.

- **Letra manuscrita:** Caveat 700 só em relógio, números grandes, títulos, abas e botões, com 18 px ou mais.
- **Item selecionado e botão principal:** 24% da cor de ação sobre o cartão, com o texto na cor normal. No Quadro de escola, o azul e o violeta não chegam a 4,5:1 sobre o controle nem sobre o adesivo: ali o texto usa a cor normal.
- **Traço:** 2 px em toda peça, sem filtro SVG, `filter` nem `backdrop-filter`.
- **Foco:** anel de 3 px na cor de destaque, a 2 px do controle.

| Movimento | Efeito | Para |
| --- | --- | --- |
| Botão | sobe 2 px e inclina mais | ao soltar |
| Sessão de foco concluída e toque em "Concluir" | o risco da caixa se desenha em 0,4 s | uma vez |
| Carregando | a ampulheta vira e o Skeleton pulsa | na resposta |
| Compromisso começando | Toast com fita entra de lado em 0,6 s, sobre o cartão | em 15 s |
| Pomodoro ou timer concluído | Modal adesivo quica por 0,5 s, no lugar do aviso global | em "Reconhecer", "Abrir" ou Esc |

- **Pausas:** modo noturno, página oculta, painel fora de vista e "Reduzir movimento".
- **Som:** o kit não tem sons; a conclusão usa o som de sempre.

## Histórico

- 2026-11-24: primeira versão (issue #6).
- 2026-11-25: cores de ação, alerta de preferência inválida e tela de configurações (issue #10).
- 2026-11-26: tamanho do relógio principal do painel Hoje e bloco de relógios em Configurações (issue #12).
- 2026-11-26: painel Clima, clima resumido no painel Hoje e local do clima em Configurações (issue #24).
- 2026-11-27: modo noturno, com a escada de baixo brilho e o bloco em Configurações (issue #25).
- 2026-11-27: painel Produtividade (pomodoro e timer) e bloco de durações em Configurações (issue #37).
- 2026-12-01: destaque de conclusão e aviso global da produtividade, e controles de alerta em Configurações (issue #38).
- 2026-12-07: fundações do Cabine v2: identidades, seis paletas OKLCH, cor de ação × identidade, tipografia display e amostra `/cabine-v2` (issue #63).
- 2026-12-08: shell do carrossel e Configurações no Cabine v2: barra, indicadores, setas só com mouse, moldura comum, fundo atmosférico, seletor de identidades e "Cor da identidade"; avaliação das fontes display (issue #64).
- 2026-12-08: painel Hoje no Cabine v2 nas três identidades, fontes display no layout raiz sem preload e Newsreader estática auto-hospedada (issue #65).
- 2026-12-09: painel Agenda no Cabine v2 nas três identidades, com células de 44 px, dia selecionado inequívoco e destaque editorial da data (issue #69).
- 2026-12-09: painel Tarefas no Cabine v2 nas três identidades, com resumo das pendências, filtros preenchidos, etiquetas de urgência, estado vazio estruturado e "Confirmar" preenchido (issue #70).
- 2026-12-09: painel Clima no Cabine v2 nas três identidades, com a condição atual em destaque, ícones próprios em dois tons e barras de amplitude numa escala comum (issue #67).
- 2026-12-09: painel Produtividade e aviso global de conclusão no Cabine v2 nas três identidades, com o anel do tempo que falta, o contador na fonte display e controles grandes com ícone e texto (issue #68).
- 2026-12-09: painel Spotify no Cabine v2 nas três identidades: capa protagonista, controles circulares, progresso vivo e diálogos de playlists e dispositivos (issue #66).
- 2026-12-09: painel Mapa Windy no Cabine v2 nas três identidades: mapa protagonista em moldura discreta, nada sobre o mapa e barra de baixo como zona de swipe (issue #71).
- 2026-12-09: login e modo noturno no Cabine v2 nas três identidades: cookie de identidade para o login, escada de baixo brilho por identidade com teto no `#8f8f8f` e relógio na fonte display (issue #72).
- 2026-12-10: painel Central de Atenção no Cabine v2 nas três identidades: resumo "Precisa de você" por categoria, filtros, itens como link para o GitHub e avisos de repositório sem acesso e lista cortada (issue #86).
- 2026-12-10: Central de Atenção em Configurações escolhe os repositórios marcando a lista do que o token de leitura enxerga, com o campo de texto como reserva (issue #91).
- 2026-12-11: fundação da Cabine v3: trilho lateral com o estado de cada painel, cabeçalho de 40 px, componentes compartilhados em `src/components/ui/` e tokens do design system gerados do código (issue #93).
- 2026-12-29: identidade Evangelion, com componentes do Evangelion UI no trilho, no cabeçalho, no Hoje e na Produtividade, e alarmes que piscam (issue #122, ADR 0009).
- 2026-12-29: Evangelion na Agenda, nas Tarefas e na Central de Atenção: número em 7 segmentos, conectores e mapa por categoria (issue #124).
- 2026-12-29: Evangelion no Clima, no Spotify e no Mapa Windy: gráfico da previsão, onda da faixa e curvas de nível na espera do mapa (issue #126).
- 2026-12-29: Evangelion em Configurações, no login e nos diálogos do Spotify, com som de toque (issue #127).
- 2026-12-29: identidade Sci-Fi, com componentes do scificn/ui no trilho, no cabeçalho, no Hoje e na Produtividade (issue #130, ADR 0009).
- 2026-12-29: Sci-Fi na Agenda, nas Tarefas e na Central de Atenção: Checkbox, Status Grid e calendário em grade (issue #132).
- 2026-12-29: Sci-Fi no Clima, no Spotify e no Mapa Windy: Line Chart, barras em células e Terminal na espera do mapa (issue #134).
- 2026-12-29: Sci-Fi em Configurações, no login e nos diálogos do Spotify (issue #136).
- 2026-12-29: identidade Cosmic, com componentes do Cosmic UI no trilho, no cabeçalho, no Hoje e na Produtividade, e registro de peças no lugar dos desvios por identidade (issue #138, ADR 0009).
- 2026-12-29: Cosmic na Agenda, nas Tarefas e na Central de Atenção: Checkbox, Radar Scan e calendário com as molduras do kit (issue #141).
- 2026-12-29: Cosmic no Clima, no Spotify e no Mapa Windy: gráfico da previsão, barras em segmentos inclinados e Terminal Typewriter na espera do mapa (issue #143).
- 2026-12-29: Cosmic em Configurações, no login e nos diálogos do Spotify (issue #145).
- 2026-12-29: identidade Glass, com componentes do shadcn-glass-ui no fundo, no trilho, no cabeçalho, no Hoje e na Produtividade (issue #140, ADR 0009).
- 2026-12-29: Glass na Agenda, nas Tarefas e na Central de Atenção: Checkbox, ícones da Notification e cartões de vidro no lugar da folha única (issue #148).
- 2026-12-29: Glass no Clima, no Spotify e no Mapa Windy: Sparkline, Progress e Skeleton na espera do mapa (issue #150).
- 2026-12-30: Glass nas Configurações, no login e nos diálogos do Spotify, a última etapa: Card, Segmented Control, Switch, Checkbox, Input, Button e Modal (issue #152).
- 2026-12-30: identidade Neobrutal, com componentes do neobrutalism-components no trilho, no cabeçalho, no Hoje e na Produtividade (issue #154, ADR 0009).
- 2026-12-30: Neobrutal na Agenda, nas Tarefas e na Central de Atenção: Calendar, Checkbox e Item, com botões e etiquetas do kit (issue #156).
- 2026-12-30: Neobrutal no Clima, no Spotify e no Mapa Windy: Chart, Progress, Image Card e Skeleton na espera do mapa (issue #158).
- 2026-12-30: cartão "Neste aparelho" em Configurações, com "Manter tela acesa" (issue #161, ADR 0010).
- 2026-12-30: Neobrutal nas Configurações, no login e nos diálogos do Spotify, a última etapa: Card, Toggle Group, Switch, Checkbox, Input, Button e Dialog (issue #160).
- 2026-12-30: identidade Caderno, com componentes do sketchbook-ui no trilho, no cabeçalho, no Hoje e na Produtividade, em três papéis: branco, grafite e quadro de escola (issue #164, ADR 0009).
- 2026-12-30: Caderno na Agenda, nas Tarefas e na Central de Atenção: DatePicker, Checkbox, Avatar e Divider, com botões e etiquetas do kit (issue #166).
- 2026-12-30: Caderno no Clima, no Spotify e no Mapa Windy: Card adesivo, Progress com rabisco, controles desenhados e ampulheta na espera do mapa (issue #168).
- 2026-12-30: Caderno nas Configurações, no login e nos diálogos do Spotify, a última etapa: Card, Tabs, Switch, Checkbox, Radio, Input, Button e Modal (issue #170).
