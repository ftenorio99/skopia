// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/button/Button.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; sem o sublinhado e sem os efeitos do mouse; a inclinação muda ao apertar.
import type { ComponentProps } from "react";

import { Outline } from "./outline";
import { BUTTON, BUTTON_STAR } from "./paths";

export function Button({
  variant = "default",
  className = "",
  children,
  ...props
}: ComponentProps<"button"> & { variant?: "default" | "primary" }) {
  return (
    <button
      type="button"
      data-slot="button"
      data-variant={variant}
      className={`sk-btn ${className}`}
      {...props}
    >
      <Outline shape={BUTTON} shadow>
        <path d={BUTTON_STAR} className="sk-star" />
      </Outline>
      {children}
    </button>
  );
}
