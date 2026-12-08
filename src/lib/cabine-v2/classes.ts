// Classes do Cabine v2 reaproveitadas pelas telas que já o adotaram (SPEC-64). Ficam aqui, e
// não em src/app/ghost-link.ts, porque os painéis ainda usam as classes do Cabine atual.

// Anel de foco de 3 px no --v2-focus, afastado 2 px.
export const V2_FOCUS_CLASS =
  "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";

// Botão fantasma aplicado a links ("Voltar").
export const V2_GHOST_LINK_CLASS = `inline-flex min-h-11 min-w-11 items-center justify-center rounded-v2-control px-4 text-sm text-v2-muted hover:text-v2-foreground ${V2_FOCUS_CLASS}`;
