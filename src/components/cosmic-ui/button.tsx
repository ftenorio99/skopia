// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/button.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: moldura Slant; só as variantes em uso, com fundo cheio no lugar da transparência, para o
// contraste ser conhecido; classes na folha kit.css, para não pesarem no CSS das outras identidades; alvo
// de 44 px; toque que acende a moldura em vez de encolher o botão, porque a moldura é medida na tela.
import type { ComponentProps } from "react";

import { Frame } from "./frame";
import { SLANT } from "./paths";

export function Button({
  variant = "outline",
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { variant?: "default" | "outline" }) {
  return (
    <button
      type="button"
      data-slot="button"
      data-variant={variant}
      {...props}
      className={`cx-button ${className}`}
    >
      <Frame paths={SLANT} />
      <span>{children}</span>
    </button>
  );
}
