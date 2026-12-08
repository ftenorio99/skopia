// Moldura externa comum a todo painel do carrossel (SPEC-64, docs/design.md "Shell do
// carrossel"): o padding reserva a área do shell (barras e laterais) pelas variáveis
// --shell-inset-* do src/app/globals.css, que mudam com a largura da viewport.
export const PANEL_FRAME_CLASS =
  "pt-(--shell-inset-top) pr-(--shell-inset-right) pb-(--shell-inset-bottom) pl-(--shell-inset-left)";
