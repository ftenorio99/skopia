// Classes do Cabine v2 reaproveitadas pelas telas que já o adotaram (SPEC-64). Ficam aqui, e
// não em src/app/ghost-link.ts, porque os painéis ainda usam as classes do Cabine atual.

// Anel de foco de 3 px no --v2-focus, afastado 2 px.
export const V2_FOCUS_CLASS =
  "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

// Botão fantasma aplicado a links ("Voltar").
export const V2_GHOST_LINK_CLASS = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-v2-control px-4 text-sm text-v2-muted hover:text-v2-foreground ${V2_FOCUS_CLASS}`;

// Painel Hoje no Cabine v2 (SPEC-65, docs/design.md "Painel Hoje"). A expressão de cada
// identidade vem das variantes `precision:`, `ambient:` e `cockpit:` do src/app/globals.css,
// sempre sobre os mesmos elementos.

// Área complementar: no `precision`, um módulo só, com os blocos separados por um fio.
export const TODAY_COMPLEMENT_CLASS =
  "flex min-h-0 min-w-0 flex-col gap-3 self-center portrait:self-start ambient:gap-4 precision:gap-0 precision:divide-y precision:divide-v2-border precision:rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface";

// Cartão de cada bloco: módulo translúcido no `ambient` e cartão editorial no `cockpit`.
export const TODAY_CARD_CLASS =
  "flex min-w-0 flex-col gap-1.5 px-3.5 py-2.5 ambient:rounded-v2-card ambient:bg-v2-surface ambient:p-5 cockpit:rounded-v2-card cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Cabeçalho do bloco (título à esquerda, contagem à direita); fio abaixo só no `cockpit`.
export const TODAY_CARD_HEADER_CLASS =
  "flex items-baseline justify-between gap-2 cockpit:border-b cockpit:border-v2-border cockpit:pb-1.5";

// Título do bloco: caixa alta no `precision` e no `cockpit`, caixa normal no `ambient`.
export const TODAY_CARD_TITLE_CLASS =
  "text-xs font-semibold text-v2-muted precision:tracking-[0.08em] precision:uppercase cockpit:tracking-[0.08em] cockpit:uppercase";

// Painel Agenda no Cabine v2 (SPEC-69, docs/design.md "Painel Agenda"), com as mesmas
// variantes de identidade do Hoje.

// Controle de 44 × 44 px da barra do mês e da paginação, sobre o --v2-control.
export const AGENDA_CONTROL_CLASS = `inline-flex h-11 min-w-11 shrink-0 items-center justify-center rounded-v2-control bg-v2-control text-v2-muted mouse:hover:text-v2-foreground disabled:cursor-not-allowed disabled:opacity-40 mouse:hover:disabled:text-v2-muted ${V2_FOCUS_CLASS}`;

// Coluna do calendário: módulo-instrumento no `precision`, translúcido no `ambient` e cartão
// editorial no `cockpit`.
export const AGENDA_CALENDAR_CLASS =
  "flex min-w-0 flex-col self-center bg-v2-surface precision:rounded-v2-card precision:border precision:border-v2-border precision:p-1.5 ambient:rounded-v2-card ambient:px-3 ambient:py-2 cockpit:rounded-v2-card cockpit:border cockpit:border-v2-border cockpit:p-2";

// Item da lista do dia: fio no `precision`, translúcido no `ambient` e cartão no `cockpit`.
export const AGENDA_ITEM_CLASS =
  "flex min-h-8 min-w-0 items-center gap-2.5 rounded-v2-control px-3 py-1.5 precision:border precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Painel Tarefas no Cabine v2 (SPEC-70, docs/design.md "Painel Tarefas"), com as mesmas
// variantes de identidade do Hoje e da Agenda.

// Coluna lateral (resumo, filtros e link do kairo): módulo-instrumento no `precision`,
// translúcido no `ambient` e cartão editorial no `cockpit`.
export const TASKS_SIDE_CLASS =
  "flex min-w-0 flex-col gap-1.5 bg-v2-surface precision:rounded-v2-card precision:border precision:border-v2-border precision:p-2 ambient:rounded-v2-card ambient:px-3 ambient:py-2.5 cockpit:rounded-v2-card cockpit:border cockpit:border-v2-border cockpit:p-2";

// Filtro de 44 px: o ativo é preenchido em --v2-accent (forma, não só cor).
const TASKS_FILTER_BASE = `flex min-h-11 min-w-11 items-center justify-between gap-1.5 rounded-v2-control px-3 text-sm ambient:rounded-full portrait:justify-center portrait:gap-1 portrait:px-2 ${V2_FOCUS_CLASS}`;
export const TASKS_FILTER_ACTIVE_CLASS = `${TASKS_FILTER_BASE} bg-v2-accent font-semibold text-v2-on-accent`;
export const TASKS_FILTER_INACTIVE_CLASS = `${TASKS_FILTER_BASE} text-v2-foreground mouse:hover:bg-v2-surface-raised`;

// Item da lista: fio no `precision`, translúcido no `ambient` e cartão no `cockpit`. Quebra
// linha para a mensagem de falha da conclusão ocupar a largura toda.
export const TASKS_ITEM_CLASS =
  "flex min-h-12 min-w-0 flex-wrap items-center gap-x-2.5 gap-y-1 rounded-v2-control px-3 py-1 precision:border precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Etiqueta de urgência ("Atrasada", "Hoje"), com contorno interno de 1 px na cor do texto.
export const TASKS_TAG_CLASS =
  "inline-block rounded-[6px] px-1.5 font-semibold inset-ring-1 precision:rounded-[2px] precision:font-mono precision:tracking-[0.08em] precision:uppercase ambient:rounded-full";

// Botão de concluir nos três estados (SPEC-16): "Concluir", "Confirmar" (armado, preenchido)
// e "Concluindo…".
const TASKS_COMPLETE_BASE = `inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-v2-control px-3 text-sm whitespace-nowrap ambient:rounded-full disabled:cursor-not-allowed ${V2_FOCUS_CLASS}`;
export const TASKS_COMPLETE_CLASS = {
  idle: `${TASKS_COMPLETE_BASE} bg-v2-control text-v2-foreground`,
  armed: `${TASKS_COMPLETE_BASE} bg-v2-accent font-semibold text-v2-on-accent`,
  pending: `${TASKS_COMPLETE_BASE} bg-v2-control text-v2-muted disabled:opacity-60`,
} as const;

// Estado vazio estruturado: tracejado no `precision`, translúcido no `ambient` e cartão no
// `cockpit`.
export const TASKS_EMPTY_CLASS =
  "flex min-h-44 flex-col items-center justify-center gap-1.5 rounded-v2-card px-4 text-center precision:border precision:border-dashed precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Painel Central de Atenção no Cabine v2 (SPEC-86, docs/design.md "Painel Central de Atenção"):
// o esqueleto do Painel Tarefas (coluna lateral, filtros, item, etiqueta, vazio), com o item
// inteiro como link para o GitHub.
export const ATTENTION_ITEM_CLASS = `${TASKS_ITEM_CLASS} flex-nowrap mouse:hover:bg-v2-surface-raised ${V2_FOCUS_CLASS}`;

// Cor da categoria em três níveis: texto e contorno da etiqueta, traço do `precision` e número
// do resumo. Classes inteiras, para o Tailwind gerá-las.
export const ATTENTION_TONE_CLASS = {
  danger: {
    tag: "text-v2-danger inset-ring-v2-danger",
    bar: "bg-v2-danger",
    count: "text-v2-danger",
  },
  accent: {
    tag: "text-v2-accent inset-ring-v2-accent",
    bar: "bg-v2-accent",
    count: "text-v2-accent",
  },
  neutral: {
    tag: "text-v2-muted inset-ring-v2-border",
    bar: "bg-v2-border",
    count: "text-v2-muted",
  },
} as const;

// Painel Clima no Cabine v2 (SPEC-67, docs/design.md "Painel Clima"), com as mesmas variantes
// de identidade do Hoje, da Agenda e de Tarefas.

// Módulo "agora": módulo-instrumento no `precision`, solto no `ambient` e cartão editorial no
// `cockpit`.
export const WEATHER_NOW_CLASS =
  "relative flex min-w-0 flex-col justify-center gap-2 precision:rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface precision:p-3 ambient:px-1 cockpit:rounded-v2-card cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface cockpit:p-3";

// Previsão de 5 dias: módulo com fio no `precision`, translúcido no `ambient` e cartão no
// `cockpit`.
export const WEATHER_DAYS_CLASS =
  "flex min-w-0 flex-col gap-1 rounded-v2-card bg-v2-surface p-2 precision:border precision:border-v2-border ambient:px-3 cockpit:border cockpit:border-v2-border";

// Local e rótulos: caixa alta em Atkinson Mono no `precision`, caixa normal no `ambient` e
// caixa alta no `cockpit`.
export const WEATHER_LABEL_CLASS =
  "text-xs font-semibold text-v2-muted precision:font-mono precision:tracking-[0.12em] precision:uppercase cockpit:tracking-[0.08em] cockpit:uppercase";

// Linha de um dia, alinhada às outras pelo subgrid da lista.
export const WEATHER_DAY_CLASS =
  "relative col-span-5 grid min-h-10 grid-cols-subgrid items-center px-2 py-1";

// Linha "Hoje": traço no `precision`, fundo elevado no `ambient` e no `cockpit` (com fio).
export const WEATHER_TODAY_CLASS =
  "ambient:rounded-v2-control ambient:bg-v2-surface-raised cockpit:rounded-v2-control cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface-raised";

// Trilha da barra de amplitude: régua no `precision`, pílula de 6 px no `ambient` e de 4 px no
// `cockpit`.
export const WEATHER_TRACK_CLASS =
  "relative h-1 min-w-16 rounded-full bg-v2-border precision:rounded-[1px] ambient:h-1.5";

// Bloco sem local e de falha sem dado: tracejado no `precision`, translúcido no `ambient` e
// cartão no `cockpit`.
export const WEATHER_EMPTY_CLASS =
  "flex min-h-44 w-full max-w-md flex-col items-center justify-center gap-2 rounded-v2-card px-6 py-6 text-center precision:border precision:border-dashed precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Painel Produtividade no Cabine v2 (SPEC-68, docs/design.md "Painel Produtividade"), com as
// mesmas variantes de identidade dos outros painéis.

// Mostrador (o anel e o contador): módulo-instrumento no `precision`, solto no `ambient` e no
// `cockpit`.
export const PRODUCTIVITY_DIAL_CLASS =
  "grid min-h-0 min-w-0 place-items-center p-1 [container-type:size] precision:rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface precision:p-3";

// Fundo da coluna de comandos (decorativo, atrás das abas, opções, controles e barra):
// módulo com fio no `precision`, translúcido no `ambient` e cartão no `cockpit`.
export const PRODUCTIVITY_COMMANDS_CLASS =
  "pointer-events-none rounded-v2-card bg-v2-surface precision:border precision:border-v2-border cockpit:border cockpit:border-v2-border";

// Rótulo da fase e "N sessões": caixa alta em Atkinson Mono no `precision`, caixa normal no
// `ambient` e caixa alta no `cockpit`.
export const PRODUCTIVITY_LABEL_CLASS =
  "text-xs font-semibold precision:font-mono precision:tracking-[0.12em] precision:uppercase cockpit:tracking-[0.08em] cockpit:uppercase";

// Raio dos botões: do token no `precision` e no `cockpit`, pílula no `ambient`.
const PRODUCTIVITY_SHAPE = "rounded-v2-control ambient:rounded-full";
const PRODUCTIVITY_DISABLED = "disabled:cursor-not-allowed disabled:opacity-40";

// Aba de 44 px: a atual é preenchida em --v2-accent (forma, não só cor), como os filtros de
// Tarefas.
const PRODUCTIVITY_TAB_BASE = `inline-flex min-h-11 min-w-0 flex-1 items-center justify-center px-3 text-sm whitespace-nowrap ${PRODUCTIVITY_SHAPE} ${V2_FOCUS_CLASS}`;
export const PRODUCTIVITY_TAB_ACTIVE_CLASS = `${PRODUCTIVITY_TAB_BASE} bg-v2-accent font-semibold text-v2-on-accent`;
export const PRODUCTIVITY_TAB_INACTIVE_CLASS = `${PRODUCTIVITY_TAB_BASE} bg-v2-control text-v2-foreground`;

// Opção de fase ou de duração: a atual com fundo elevado e contorno interno de 2 px em
// --v2-accent.
export const PRODUCTIVITY_OPTION_CLASS = `flex min-h-11 min-w-0 flex-1 flex-col items-center justify-center px-2 py-1 text-sm text-v2-foreground bg-v2-control aria-pressed:bg-v2-surface-raised aria-pressed:inset-ring-2 aria-pressed:inset-ring-v2-accent landscape:min-h-[clamp(44px,14cqh,48px)] ${PRODUCTIVITY_SHAPE} ${PRODUCTIVITY_DISABLED} ${V2_FOCUS_CLASS}`;

// Controles grandes: 56 px de altura, com ícone e texto, dividindo a largura da coluna.
const PRODUCTIVITY_CONTROL_BASE = `inline-flex h-14 min-w-0 flex-1 items-center justify-center gap-2 px-4 whitespace-nowrap ${PRODUCTIVITY_SHAPE} ${PRODUCTIVITY_DISABLED} ${V2_FOCUS_CLASS}`;
export const PRODUCTIVITY_PRIMARY_CLASS = `${PRODUCTIVITY_CONTROL_BASE} min-w-34 grow-[1.4] bg-v2-accent text-base font-semibold text-v2-on-accent`;
export const PRODUCTIVITY_SECONDARY_CLASS = `${PRODUCTIVITY_CONTROL_BASE} min-w-14 bg-v2-control text-sm text-v2-foreground`;

// Bloco sem dado: tracejado no `precision`, translúcido no `ambient` e cartão no `cockpit`.
export const PRODUCTIVITY_EMPTY_CLASS =
  "flex min-h-44 w-full max-w-md flex-col items-center justify-center gap-2 rounded-v2-card px-6 py-6 text-center precision:border precision:border-dashed precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Painel Spotify no Cabine v2 (SPEC-66, docs/design.md "Painel Spotify (Cabine v2)"), com as
// mesmas variantes de identidade dos outros painéis.

const SPOTIFY_DISABLED = "disabled:cursor-not-allowed disabled:opacity-40";

// Moldura da capa: módulo-instrumento no `precision` (com 12 px de respiro), capa solta com
// sombra no `ambient` e com fio no `cockpit`. A capa nunca passa de 8 px de raio.
export const SPOTIFY_COVER_FRAME_CLASS =
  "flex shrink-0 [--cover-pad:0px] precision:rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface precision:p-3 precision:[--cover-pad:26px]";
export const SPOTIFY_COVER_CLASS =
  "aspect-square w-[calc(min(100cqw,100cqh,var(--cover-max,360px))-var(--cover-pad))] shrink-0 object-cover precision:rounded-[2px] ambient:rounded-[8px] ambient:shadow-xl cockpit:rounded-[8px] cockpit:border cockpit:border-v2-border";

// Fundo do player (decorativo, atrás do cabeçalho, metadados, controles e barra): módulo com
// fio no `precision`, solto no `ambient` e cartão no `cockpit`.
export const SPOTIFY_PLAYER_CLASS =
  "pointer-events-none rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// "Tocando"/"Pausado": caixa alta em Atkinson Mono num quadro de 1 px no `precision`, caixa
// normal no `ambient` e caixa alta no `cockpit`.
export const SPOTIFY_STATE_CLASS =
  "shrink-0 text-xs font-semibold text-v2-muted precision:rounded-[2px] precision:border precision:border-v2-border precision:px-1.5 precision:font-mono precision:tracking-[0.12em] precision:uppercase cockpit:tracking-[0.08em] cockpit:uppercase";

// Controles circulares. Secundários de 44 px: contorno no `precision`, sem fundo no `ambient`
// e preenchidos no `cockpit`; ligados (`aria-pressed`) preenchidos em --v2-accent.
export const SPOTIFY_SECONDARY_CLASS = `relative inline-flex size-11 shrink-0 items-center justify-center rounded-full text-v2-foreground precision:border precision:border-v2-border cockpit:bg-v2-control aria-pressed:border-v2-accent aria-pressed:bg-v2-accent aria-pressed:text-v2-on-accent ${SPOTIFY_DISABLED} ${V2_FOCUS_CLASS}`;
// Principal de 56 px (64 px no `ambient`), com um anel externo em --v2-accent no `precision`.
export const SPOTIFY_PRIMARY_CLASS = `inline-flex size-14 shrink-0 items-center justify-center rounded-full bg-v2-accent text-v2-on-accent ambient:size-16 precision:shadow-[0_0_0_3px_var(--v2-surface),0_0_0_5px_var(--v2-accent)] ${SPOTIFY_DISABLED} ${V2_FOCUS_CLASS}`;

// Botões de volume: 44 × 44 px, sobre o --v2-control.
export const SPOTIFY_VOLUME_BUTTON_CLASS = `inline-flex size-11 shrink-0 items-center justify-center rounded-v2-control bg-v2-control text-v2-foreground ambient:rounded-full ${SPOTIFY_DISABLED} ${V2_FOCUS_CLASS}`;

// Botões da barra de baixo e dos diálogos: 44 px, raio da identidade (pílula no `ambient`).
const SPOTIFY_BUTTON_BASE = `inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center gap-1.5 rounded-v2-control px-3 text-sm whitespace-nowrap ambient:rounded-full ${SPOTIFY_DISABLED} ${V2_FOCUS_CLASS}`;
export const SPOTIFY_BUTTON_CLASS = `${SPOTIFY_BUTTON_BASE} bg-v2-control text-v2-foreground`;
export const SPOTIFY_ACCENT_BUTTON_CLASS = `${SPOTIFY_BUTTON_BASE} bg-v2-accent font-semibold text-v2-on-accent`;

// Bloco sem reprodução: tracejado no `precision`, translúcido no `ambient` e cartão no
// `cockpit`.
export const SPOTIFY_EMPTY_CLASS =
  "flex min-h-44 w-full max-w-md flex-col items-center justify-center gap-3 rounded-v2-card px-6 py-6 text-center precision:border precision:border-dashed precision:border-v2-border ambient:bg-v2-surface cockpit:border cockpit:border-v2-border cockpit:bg-v2-surface";

// Painel Mapa Windy no Cabine v2 (SPEC-71, docs/design.md "Painel Mapa Windy (Cabine v2)"), com
// as mesmas variantes de identidade dos outros painéis. Nada fica sobre a área do mapa.

// Moldura do mapa: módulo-instrumento com recuo de 4 px no `precision`, mapa direto na atmosfera
// no `ambient` e cartão com recuo de 6 px no `cockpit`.
export const WINDY_FRAME_CLASS =
  "relative flex min-h-0 w-full flex-1 overflow-hidden rounded-v2-card bg-v2-surface precision:border precision:border-v2-border precision:p-1 cockpit:border cockpit:border-v2-border cockpit:p-1.5";

// Área do iframe dentro da moldura: raio da moldura menos o recuo.
export const WINDY_MAP_CLASS =
  "relative flex min-h-0 min-w-0 flex-1 overflow-hidden precision:rounded-[3px] cockpit:rounded-[12px]";

// Cantoneiras do `precision`: traços de 2 px em --v2-accent dentro do recuo, fora do mapa.
export const WINDY_CORNER_CLASS =
  "pointer-events-none absolute hidden bg-v2-accent precision:block";

// Barra de baixo: local, estado e ações; também é a zona de swipe do carrossel. Fio superior no
// `precision`.
export const WINDY_BAR_CLASS =
  "flex min-h-11 w-full shrink-0 flex-wrap items-center justify-end gap-x-3 gap-y-1 precision:border-t precision:border-v2-border precision:pt-1";

// Login no Cabine v2 (SPEC-72, docs/design.md "Login (Cabine v2)"). Em telas baixas (375 px de
// altura), os espaços encolhem para o cartão caber com a mensagem de erro. As classes ficam
// escritas por inteiro para o Tailwind encontrá-las.
export const LOGIN_COLUMN_CLASS =
  "flex w-full max-w-[360px] flex-col gap-6 [@media(max-height:420px)]:gap-3";

// Marca: caixa alta em Atkinson Mono no `precision`; os enfeites em --v2-accent são decorativos.
export const LOGIN_BRAND_CLASS =
  "flex items-center justify-center gap-2 text-2xl font-semibold text-v2-foreground precision:font-mono precision:tracking-[0.12em] precision:uppercase";

// Cartão: módulo-instrumento no `precision`, translúcido no `ambient` e editorial no `cockpit`.
export const LOGIN_CARD_CLASS =
  "flex flex-col gap-4 rounded-v2-card bg-v2-surface p-5 [@media(max-height:420px)]:gap-3 [@media(max-height:420px)]:p-4 precision:border precision:border-v2-border cockpit:border cockpit:border-v2-border";

// Campo: 16 px de texto para o Safari não dar zoom no foco; fio em --v2-danger quando inválido.
export const LOGIN_INPUT_CLASS = `min-h-11 w-full rounded-v2-control border border-v2-border bg-v2-control px-3 text-base text-v2-foreground placeholder:text-v2-muted aria-invalid:border-v2-danger disabled:opacity-50 ${V2_FOCUS_CLASS}`;

// Botão principal: pílula no `ambient`; o toque encolhe em 150 ms, sem movimento com
// `prefers-reduced-motion`.
export const LOGIN_BUTTON_CLASS = `min-h-11 w-full rounded-v2-control bg-v2-accent px-4 font-semibold text-v2-on-accent transition-transform duration-150 active:scale-[0.96] motion-reduce:transition-none motion-reduce:duration-0 mouse:hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50 ambient:rounded-full ${V2_FOCUS_CLASS}`;

// Modo noturno no Cabine v2 (SPEC-72, docs/design.md "Modo noturno (Cabine v2)"): só a escada
// --v2-night-*, sem acento, superfície nem fundo atmosférico. Na larga em paisagem, relógio à
// esquerda e coluna lateral à direita; na estreita ou em retrato, uma coluna centrada. A larga
// em paisagem é `min-[600px]:landscape:`, escrita por inteiro para o Tailwind encontrá-la.
export const NIGHT_BODY_CLASS =
  "flex flex-col items-center gap-4 min-[600px]:landscape:flex-row min-[600px]:landscape:gap-8";

// Relógio dominante na fonte display da identidade.
export const NIGHT_CLOCK_CLASS =
  "font-v2-display text-[clamp(5rem,min(32vh,22vw),10rem)] leading-none whitespace-nowrap text-v2-night-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)]";

// Fio vertical entre o relógio e a coluna lateral, só no `precision` e na larga em paisagem.
export const NIGHT_SEPARATOR_CLASS =
  "hidden w-px self-stretch bg-v2-night-muted min-[600px]:landscape:precision:block";

export const NIGHT_SIDE_CLASS =
  "flex max-w-48 min-w-0 flex-col items-center gap-3 text-center min-[600px]:landscape:items-start min-[600px]:landscape:text-left";

// Data: caixa alta nas três, com o espaçamento e a família de cada identidade.
export const NIGHT_DATE_CLASS =
  "text-xs font-semibold text-v2-night-muted uppercase precision:font-mono precision:tracking-[0.12em] ambient:tracking-[0.3em] cockpit:tracking-[0.08em]";
