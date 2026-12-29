// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/button/button.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// alvos de 44 px ou mais, estado marcado por `aria-pressed`, foco com o anel da Cabine, sem `asChild`.
import { cva, type VariantProps } from "class-variance-authority";
import type { ComponentProps } from "react";

import { cn } from "./utils";

const buttonVariants = cva(
  [
    "sf-font inline-flex items-center justify-center",
    "font-medium uppercase tracking-widest",
    "border border-solid",
    "cursor-pointer select-none",
    "transition-all duration-150 motion-reduce:transition-none",
    "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus",
    "disabled:opacity-40 disabled:cursor-not-allowed disabled:pointer-events-none",
    "rounded-none",
    "whitespace-nowrap",
  ],
  {
    variants: {
      variant: {
        EXEC: [
          "bg-(--sf-green) text-(--sf-on-green)",
          "border-(--sf-green)",
          "shadow-(--sf-glow-green)",
        ],
        OUTLINE: [
          "bg-(--sf-surface)",
          "border-(--sf-border)",
          "text-(--sf-text)",
          "mouse:hover:border-(--sf-green)",
          "mouse:hover:text-(--sf-green)",
          "aria-pressed:bg-(--sf-green) aria-pressed:text-(--sf-on-green)",
          "aria-pressed:border-(--sf-green) aria-pressed:shadow-(--sf-glow-green)",
          "mouse:hover:aria-pressed:text-(--sf-on-green)",
        ],
        ABORT: [
          "bg-transparent",
          "border-(--sf-red)",
          "text-(--sf-red)",
          "mouse:hover:bg-(--sf-red)",
          "mouse:hover:text-(--sf-on-red)",
          "mouse:hover:shadow-(--sf-glow-red)",
        ],
      },
      size: {
        MD: "min-h-12 px-2 text-xs gap-1",
        LG: "min-h-14 px-3 text-sm gap-2",
      },
    },
    defaultVariants: { variant: "OUTLINE", size: "MD" },
  },
);

type ButtonProps = ComponentProps<"button"> & VariantProps<typeof buttonVariants>;

export function Button({ className, variant, size, ...props }: ButtonProps) {
  return (
    <button type="button" className={cn(buttonVariants({ variant, size }), className)} {...props} />
  );
}
