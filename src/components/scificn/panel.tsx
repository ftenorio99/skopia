// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/panel/panel.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// só as partes usadas, título de 11 px na cor de texto secundário e linhas de varredura (`scanlines`
// do globals.css do kit) por propriedade.
import type { HTMLAttributes } from "react";

import { cn } from "./utils";

const CLIP = {
  sm: "var(--sf-clip-sm)",
  md: "var(--sf-clip-md)",
  lg: "var(--sf-clip-lg)",
  none: "none",
};

type PanelProps = HTMLAttributes<HTMLElement> & {
  as?: "div" | "section";
  notch?: keyof typeof CLIP;
  scanlines?: boolean;
};

export function Panel({
  as: Tag = "div",
  className,
  notch = "md",
  scanlines = false,
  style,
  ...props
}: PanelProps) {
  return (
    <Tag
      className={cn("rounded-none", scanlines && "sf-scanlines", className)}
      style={{
        position: "relative",
        background: "var(--sf-surface)",
        border: "1px solid var(--sf-border)",
        clipPath: CLIP[notch],
        overflow: "hidden",
        ...style,
      }}
      {...props}
    />
  );
}

export function PanelHeader({ className, style, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(className)}
      style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        minHeight: "1.75rem",
        padding: "0.2rem 0.875rem",
        borderBottom: "1px solid var(--sf-border)",
        background: "var(--sf-surface-raised)",
        gap: "0.5rem",
        ...style,
      }}
      {...props}
    />
  );
}

export function PanelTitle({
  as: Tag = "h3",
  className,
  style,
  ...props
}: HTMLAttributes<HTMLElement> & { as?: "h3" | "p" }) {
  return (
    <Tag
      className={cn("sf-font", className)}
      style={{
        fontSize: "0.6875rem",
        fontWeight: 500,
        color: "var(--sf-muted)",
        letterSpacing: "0.12em",
        textTransform: "uppercase",
        margin: 0,
        ...style,
      }}
      {...props}
    />
  );
}

export function PanelContent({ className, style, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn(className)} style={{ padding: "0.5rem 0.875rem", ...style }} {...props} />
  );
}
