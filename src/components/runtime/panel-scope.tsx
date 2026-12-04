"use client";

import { createContext, useContext, useMemo } from "react";
import type { ReactNode } from "react";

type PanelScopeValue = { panelId: string; current: boolean; nightModeActive?: boolean };

const PanelScopeContext = createContext<PanelScopeValue | null>(null);

// `null` fora de um painel (camadas globais, como o modo noturno).
export function usePanelScope() {
  return useContext(PanelScopeContext);
}

// Diz aos `useSource` de dentro qual painel é o deles e se ele é o atual.
export function PanelScope({
  panelId,
  current,
  nightModeActive = false,
  children,
}: PanelScopeValue & { children: ReactNode }) {
  const value = useMemo(
    () => ({ panelId, current, nightModeActive }),
    [panelId, current, nightModeActive],
  );
  return <PanelScopeContext value={value}>{children}</PanelScopeContext>;
}
