// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/badge/badge.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// texto de 11 px, símbolos fora do leitor de tela e o pulso (`pulse-glow` do kit) por propriedade.
import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

const badgeVariants = cva(
  [
    "sf-font inline-flex items-center gap-1.5",
    "px-2 py-0.5",
    "text-[0.6875rem] leading-4 font-medium uppercase tracking-widest",
    "border border-solid",
    "rounded-none",
    "whitespace-nowrap",
  ],
  {
    variants: {
      variant: {
        ACTIVE: ["border-(--sf-green)", "text-(--sf-green)"],
        OFFLINE: ["border-(--sf-border)", "text-(--sf-muted)"],
        WARNING: ["border-(--sf-amber)", "text-(--sf-amber)"],
        CRITICAL: ["border-(--sf-red)", "text-(--sf-red)"],
        SCANNING: ["border-(--sf-green)", "text-(--sf-green)"],
      },
    },
    defaultVariants: { variant: "ACTIVE" },
  },
);

const SYMBOLS = { ACTIVE: "●", SCANNING: "●", OFFLINE: "○", WARNING: "⚠\uFE0E", CRITICAL: "✕" };

export type BadgeProps = HTMLAttributes<HTMLSpanElement> &
  VariantProps<typeof badgeVariants> & { symbol?: boolean; pulse?: boolean };

export function Badge({
  className,
  variant,
  symbol = true,
  pulse = false,
  children,
  ...props
}: BadgeProps) {
  const kind = variant ?? "ACTIVE";
  return (
    <span className={cn(badgeVariants({ variant }), pulse && "sf-pulse", className)} {...props}>
      {symbol && (
        <span aria-hidden="true" className={kind === "SCANNING" ? "sf-blink" : undefined}>
          {SYMBOLS[kind]}
        </span>
      )}
      {children}
    </span>
  );
}
