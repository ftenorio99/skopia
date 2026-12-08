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
