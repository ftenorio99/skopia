// Copiado do scificn/ui (https://github.com/baxy5/scificn-ui, commit 8b06737), arquivo
// `src/ui/tabs/tabs.tsx`, de baxy5; termos em LICENSE.txt, nesta pasta. Mudanças do Skopia: variáveis `--sf-*`,
// alvo de 44 px, texto de 13 px, foco com o anel da Cabine e sem a margem do conteúdo.
import * as TabsPrimitive from "@radix-ui/react-tabs";
import type { ComponentProps } from "react";

import { cn } from "./utils";

export const Tabs = TabsPrimitive.Root;
export const TabsContent = TabsPrimitive.Content;

export function TabsList({ className, ...props }: ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      className={cn("inline-flex items-end border-b border-(--sf-border) w-full gap-0", className)}
      {...props}
    />
  );
}

export function TabsTrigger({ className, ...props }: ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      className={cn(
        "sf-font inline-flex items-center justify-center",
        "min-h-11 min-w-0 px-2",
        "text-[0.8125rem] font-medium uppercase tracking-widest whitespace-nowrap",
        "border-b-2 border-transparent",
        "-mb-px",
        "text-(--sf-muted)",
        "cursor-pointer",
        "transition-all duration-150 motion-reduce:transition-none",
        "mouse:hover:text-(--sf-text)",
        "data-[state=active]:text-(--sf-green)",
        "data-[state=active]:border-b-(--sf-green)",
        "data-[state=active]:[text-shadow:var(--sf-text-glow-green)]",
        "focus-visible:outline-[3px] focus-visible:-outline-offset-3 focus-visible:outline-v2-focus",
        className,
      )}
      {...props}
    />
  );
}
