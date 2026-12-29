// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/alert/alert.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// só a variante WARNING, medidas para caber no cartão e título em `p`.
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

export function Alert({ className, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      role="alert"
      className={cn(
        "sf-font relative w-full rounded-none border border-l-[3px] border-solid px-3.5 py-2",
        "border-(--sf-border) border-l-(--sf-amber) bg-(--sf-surface)",
        className,
      )}
      {...props}
    >
      <div style={{ display: "flex", gap: "0.5rem", alignItems: "flex-start" }}>
        <span
          aria-hidden="true"
          style={{
            color: "var(--sf-amber)",
            textShadow: "var(--sf-text-glow-amber)",
            fontSize: "1rem",
            lineHeight: 1.25,
            flexShrink: 0,
          }}
        >
          {"⚠\uFE0E"}
        </span>
        <div style={{ flex: 1, minWidth: 0 }}>{children}</div>
      </div>
    </div>
  );
}

export function AlertTitle({ className, style, ...props }: HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn(className)}
      style={{
        fontSize: "0.8125rem",
        fontWeight: 500,
        lineHeight: "1.25rem",
        color: "var(--sf-amber)",
        letterSpacing: "0.08em",
        textTransform: "uppercase",
        ...style,
      }}
      {...props}
    />
  );
}

export function AlertDescription(props: HTMLAttributes<HTMLParagraphElement>) {
  return <p {...props} />;
}
