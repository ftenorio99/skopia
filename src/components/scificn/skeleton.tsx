// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/skeleton/skeleton.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`
// e o pulso do kit no lugar do `animate-pulse`, para seguir as mesmas pausas.
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

export function Skeleton({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      aria-hidden="true"
      className={cn(
        "sf-skeleton rounded-none border border-(--sf-border) bg-(--sf-surface-raised)",
        className,
      )}
      {...props}
    />
  );
}
