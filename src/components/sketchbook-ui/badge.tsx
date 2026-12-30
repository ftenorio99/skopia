// Copiado do sketchbook-ui (https://github.com/SarthakRawat-1/sketchbook-ui, commit 1377765), arquivo
// `src/components/badge/Badge.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; variantes neutra, ativa e de perigo; hexágono deitado, que cabe numa linha.
import type { ComponentProps } from "react";

import { Outline } from "./outline";
import { BADGE } from "./paths";

export function Badge({
  variant = "neutral",
  children,
  ...props
}: ComponentProps<"span"> & { variant?: "neutral" | "active" | "danger" }) {
  return (
    <span data-slot="badge" data-variant={variant} className="sk-badge" {...props}>
      <Outline shape={BADGE} />
      {children}
    </span>
  );
}
