import type { ReactNode } from "react";

export type StatusLevel = "critical" | "action" | "info";

// Forma além de cor (SPEC-93): ▲ crítico, ● pede ação, ○ informativo, sempre com o rótulo escrito.
const LEVELS: Record<StatusLevel, { symbol: string; className: string }> = {
  critical: { symbol: "▲", className: "bg-v2-danger text-v2-on-danger" },
  action: { symbol: "●", className: "bg-v2-accent text-v2-on-accent" },
  info: { symbol: "○", className: "bg-v2-control text-v2-foreground" },
};

// Etiqueta de estado em três níveis (SPEC-93, item 1), com a forma da identidade.
export function StatusBadge({ level, children }: { level: StatusLevel; children: ReactNode }) {
  const { symbol, className } = LEVELS[level];
  return (
    <span
      data-level={level}
      className={`inline-flex h-6 items-center gap-1 rounded-[6px] px-2 text-[13px] leading-none font-semibold whitespace-nowrap precision:rounded-[2px] precision:font-mono precision:uppercase ambient:rounded-full ${className}`}
    >
      <span aria-hidden="true" className="text-[10px]">
        {symbol}
      </span>
      {children}
    </span>
  );
}
