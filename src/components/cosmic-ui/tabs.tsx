// Copiado do Cosmic UI (https://github.com/rizznme/cosmic-ui, commit 847dc60), arquivo
// `src/components/ui/react/tabs.tsx`, de Left4code (MIT, em LICENSE.txt, nesta pasta). Mudanças do
// Skopia: uma moldura por aba conforme a posição, com cortes que se encaixam; sem a moldura e a entrada
// lateral do conteúdo, que aqui é a grade da tela; alvo de 44 px; classes na folha kit.css.
"use client";

import { normalizeProps, useMachine } from "@zag-js/react";
import * as tabs from "@zag-js/tabs";
import { createContext, useContext, useId, type ComponentProps, type ReactNode } from "react";

import { Frame } from "./frame";
import { TAB_FIRST, TAB_LAST } from "./paths";

const TabsContext = createContext<ReturnType<typeof tabs.connect> | null>(null);

function useTabsContext() {
  const api = useContext(TabsContext);
  if (!api) throw new Error("Tabs parts must be used within <TabsRoot>");
  return api;
}

export function TabsRoot({
  value,
  onValueChange,
  children,
  ...props
}: Omit<ComponentProps<"div">, "onChange"> & {
  value: string;
  onValueChange: (value: string) => void;
}) {
  const service = useMachine(tabs.machine, {
    id: useId(),
    value,
    activationMode: "manual",
    onValueChange: (details) => onValueChange(details.value),
  });
  const api = tabs.connect(service, normalizeProps);
  return (
    <TabsContext.Provider value={api}>
      <div {...api.getRootProps()} {...props}>
        {children}
      </div>
    </TabsContext.Provider>
  );
}

export function TabsList({ children, className = "", ...props }: ComponentProps<"div">) {
  const api = useTabsContext();
  return (
    <div {...api.getListProps()} {...props} className={`cx-tabs ${className}`}>
      {children}
      {/* Embaixo da aba escolhida, desliza até a próxima. */}
      <div {...api.getIndicatorProps()} data-slot="tabs-indicator" className="cx-tabs-indicator" />
    </div>
  );
}

export function TabsTrigger({
  value,
  last = false,
  children,
}: {
  value: string;
  last?: boolean;
  children: ReactNode;
}) {
  const api = useTabsContext();
  return (
    <button {...api.getTriggerProps({ value })} data-slot="tabs-trigger" className="cx-tab">
      <Frame paths={last ? TAB_LAST : TAB_FIRST} />
      <span>{children}</span>
    </button>
  );
}

export function TabsContent({
  value,
  className,
  children,
}: {
  value: string;
  className?: string;
  children: ReactNode;
}) {
  const api = useTabsContext();
  return (
    // O conteúdo já tem controles com foco: o painel em si não entra na ordem do Tab.
    <div {...api.getContentProps({ value })} tabIndex={-1} className={className}>
      {children}
    </div>
  );
}
