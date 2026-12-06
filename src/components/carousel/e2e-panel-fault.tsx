"use client";

import { useEffect, useState, type ReactNode } from "react";

export type E2EFaultMode = "once" | "always";

const triggeredOncePanels = new Set<string>();

// Limpa o registro do modo "once" entre testes unitários.
export function resetE2EPanelFaults(): void {
  triggeredOncePanels.clear();
}

// Gatilho controlado de falha de renderização React usado exclusivamente sob E2E_TEST=1
// (SPEC-50): preserva SSR e hidratação inicial e lança erro no cliente após a montagem para
// exercitar o PanelErrorBoundary real no navegador.
export function E2EPanelFault({
  panelId,
  mode,
  children,
}: {
  panelId: string;
  mode: E2EFaultMode;
  children: ReactNode;
}) {
  const [shouldThrow, setShouldThrow] = useState(false);

  useEffect(() => {
    let cancelled = false;
    queueMicrotask(() => {
      if (cancelled) return;
      if (mode === "always") {
        setShouldThrow(true);
        return;
      }
      if (!triggeredOncePanels.has(panelId)) {
        triggeredOncePanels.add(panelId);
        setShouldThrow(true);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [mode, panelId]);

  if (shouldThrow) {
    throw new Error(`Falha simulada E2E no painel "${panelId}"`);
  }

  return <>{children}</>;
}
