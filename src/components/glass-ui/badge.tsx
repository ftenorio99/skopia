// Copiado do shadcn-glass-ui (https://github.com/Artyhoo/shadcn-glass-ui-library, commit 32d7625), arquivo
// `src/components/glass/ui/badge-glass.tsx`, sob a Apache 2.0 (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css; só as três variantes em uso; texto de 11 px; o ponto não pulsa e fica fora do
// leitor de tela.
import type { ReactNode } from "react";

export function Badge({
  variant = "default",
  dot = false,
  children,
  ...props
}: {
  variant?: "default" | "secondary" | "destructive";
  dot?: boolean;
  children: ReactNode;
  "data-testid"?: string;
}) {
  return (
    <span data-slot="badge" data-variant={variant} className="gl-badge" {...props}>
      {dot && <span aria-hidden="true" className="gl-badge-dot" />}
      {children}
    </span>
  );
}
