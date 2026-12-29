// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/dialog/dialog.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// sem o botão ✕ e sem as classes do tailwindcss-animate; a entrada é o `glitch` do kit; o fundo não
// tira o foco do diálogo.
import * as DialogPrimitive from "@radix-ui/react-dialog";
import type { ComponentProps, HTMLAttributes } from "react";

import { cn } from "./utils";

export const Dialog = DialogPrimitive.Root;
export const DialogDescription = DialogPrimitive.Description;

export function DialogContent({
  className,
  children,
  ...props
}: ComponentProps<typeof DialogPrimitive.Content>) {
  return (
    <DialogPrimitive.Portal>
      {/* Tocar fora não tira o foco do diálogo; sem ele, as setas trocariam o painel atrás. */}
      <DialogPrimitive.Overlay
        className="sf-overlay fixed inset-0 z-50"
        onMouseDown={(event) => event.preventDefault()}
      />
      <DialogPrimitive.Content
        className={cn(
          "sf-font fixed inset-0 z-50 m-auto h-fit",
          "w-[calc(100%-2rem)] max-w-lg",
          "border border-(--sf-green)",
          "bg-(--sf-surface-raised)",
          "rounded-none",
          "focus:outline-none",
          className,
        )}
        style={{ clipPath: "var(--sf-clip-lg)" }}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  );
}

export function DialogTitle({
  className,
  style,
  ...props
}: ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      className={cn(className)}
      style={{
        fontWeight: 700,
        color: "var(--sf-green)",
        textShadow: "var(--sf-text-glow-green)",
        letterSpacing: "0.1em",
        textTransform: "uppercase",
        ...style,
      }}
      {...props}
    />
  );
}

export function DialogFooter({ className, style, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn(className)}
      style={{
        display: "flex",
        justifyContent: "flex-end",
        gap: "0.75rem",
        padding: "1rem",
        borderTop: "1px solid var(--sf-border)",
        ...style,
      }}
      {...props}
    />
  );
}
