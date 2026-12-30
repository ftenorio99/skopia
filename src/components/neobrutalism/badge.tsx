// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/badge.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; `span` nativo no lugar do Base UI; variante de atraso, no vermelho dos gráficos do
// kit; ponto de cor opcional, fora do leitor de tela.
import type { ComponentProps } from "react";

export type DotTone = "ok" | "idle" | "warn" | "danger";

export function Badge({
  variant = "neutral",
  dot,
  children,
  ...props
}: ComponentProps<"span"> & { variant?: "default" | "neutral" | "danger"; dot?: DotTone }) {
  return (
    <span data-slot="badge" data-variant={variant} className="nb-badge" {...props}>
      {dot && <span aria-hidden="true" data-tone={dot} className="nb-dot" />}
      {children}
    </span>
  );
}
