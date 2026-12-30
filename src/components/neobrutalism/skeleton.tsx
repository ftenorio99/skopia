// Copiado do neobrutalism-components (https://github.com/ekmas/neobrutalism-components, commit d9bc689), arquivo
// `src/components/ui/skeleton.tsx`, sob a MIT (LICENSE.txt, nesta pasta). Mudanças do Skopia:
// as classes vão para o kit.css.
import type { ComponentProps } from "react";

export function Skeleton({ className = "", ...props }: ComponentProps<"div">) {
  return <div data-slot="skeleton" className={`nb-skeleton ${className}`} {...props} />;
}
