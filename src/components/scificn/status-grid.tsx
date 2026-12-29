// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/status-grid/status-grid.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis
// `--sf-*`, uma coluna, linhas de 18 px com texto de 12 px, cabeçalho e linhas em ReactNode, e a contagem no lugar
// do nome do estado.
import type { HTMLAttributes, ReactNode } from "react";

import { cn } from "./utils";

export type SystemStatus = "ACTIVE" | "OFFLINE" | "CRITICAL";

const STATUS = {
  ACTIVE: { color: "var(--sf-green)", glow: "var(--sf-glow-green)" },
  OFFLINE: { color: "var(--sf-muted)", glow: "none" },
  CRITICAL: { color: "var(--sf-red)", glow: "var(--sf-glow-red)" },
};

export function StatusGrid({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("sf-font flex flex-col", className)} {...props} />;
}

export function StatusGridHeader({ className, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(
        "flex items-center gap-2.5 border-b border-(--sf-border) pb-1",
        "text-xs font-medium tracking-widest text-(--sf-muted) uppercase",
        className,
      )}
      {...props}
    />
  );
}

export function StatusGridRow({
  status,
  value,
  children,
  className,
  ...props
}: Omit<HTMLAttributes<HTMLParagraphElement>, "children"> & {
  status: SystemStatus;
  value: ReactNode;
  children: ReactNode;
}) {
  const { color, glow } = STATUS[status];
  return (
    <p
      data-status={status}
      className={cn(
        "flex min-w-0 items-center gap-1.5 border-b border-(--sf-border) text-xs leading-[17px] last:border-b-0",
        className,
      )}
      {...props}
    >
      <span
        aria-hidden="true"
        className="size-1.5 shrink-0 rounded-full"
        style={{ background: color, boxShadow: glow }}
      />
      <span className="order-last ml-auto font-bold tabular-nums" style={{ color }}>
        {value}
      </span>{" "}
      <span className="truncate text-(--sf-text)">{children}</span>
    </p>
  );
}
