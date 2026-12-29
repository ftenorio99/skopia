// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/stat-card/stat-card.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// valor em ReactNode, detalhe (`delta`) ao lado do valor e medidas menores, para caber na coluna do tempo.
import { cva, type VariantProps } from "class-variance-authority";
import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "./utils";

const statCardVariants = cva(
  ["sf-font relative flex min-w-0 flex-col", "border border-solid rounded-none"],
  {
    variants: {
      variant: {
        DEFAULT: ["border-(--sf-border)"],
        ACTIVE: ["border-(--sf-border)"],
        WARNING: ["border-(--sf-amber)"],
        CRITICAL: ["border-(--sf-red)"],
      },
    },
    defaultVariants: { variant: "DEFAULT" },
  },
);

const ACCENT = {
  DEFAULT: { color: "var(--sf-text)", textShadow: "none" },
  ACTIVE: { color: "var(--sf-green)", textShadow: "var(--sf-text-glow-green)" },
  WARNING: { color: "var(--sf-amber)", textShadow: "var(--sf-text-glow-amber)" },
  CRITICAL: { color: "var(--sf-red)", textShadow: "var(--sf-text-glow-red)" },
};

type StatCardProps = HTMLAttributes<HTMLDivElement> &
  VariantProps<typeof statCardVariants> & { label: string; value: ReactNode; delta?: ReactNode };

export function StatCard({
  className,
  variant,
  label,
  value,
  delta,
  style,
  ...props
}: StatCardProps) {
  return (
    <div
      className={cn(statCardVariants({ variant }), className)}
      style={{ padding: "0.35rem 0.6rem", background: "var(--sf-surface)", ...style }}
      {...props}
    >
      <div
        className="truncate"
        style={{
          fontSize: "0.6875rem",
          lineHeight: "1rem",
          color: "var(--sf-muted)",
          letterSpacing: "0.1em",
          textTransform: "uppercase",
        }}
      >
        {label}
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: "0.75rem", minWidth: 0 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: "0.4rem",
            fontSize: "1.375rem",
            fontWeight: 700,
            lineHeight: 1.2,
            letterSpacing: "-0.02em",
            ...ACCENT[variant ?? "DEFAULT"],
          }}
        >
          {value}
        </div>
        {delta !== undefined && (
          <div className="truncate" style={{ fontSize: "0.8125rem", color: "var(--sf-muted)" }}>
            {delta}
          </div>
        )}
      </div>
    </div>
  );
}
