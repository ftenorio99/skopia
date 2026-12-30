// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/button.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; `button` nativo no lugar do Base UI; só as variantes principal e neutra; a tecla
// afunda ao toque, e não ao passar o mouse; altura de 48 px; foco com o anel da Cabine.
import type { ComponentProps } from "react";

export function Button({
  variant = "neutral",
  className = "",
  ...props
}: ComponentProps<"button"> & { variant?: "default" | "neutral" }) {
  return (
    <button
      type="button"
      data-slot="button"
      data-variant={variant}
      className={`nb-btn ${className}`}
      {...props}
    />
  );
}
