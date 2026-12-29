"use client";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { Badge, type BadgeProps } from "@/components/scificn/badge";
import type { SourceState } from "@/lib/runtime/runtime";

export const SOURCE_BADGES: Record<SourceState, { variant: BadgeProps["variant"]; label: string }> =
  {
    ready: { variant: "ACTIVE", label: "Ativo" },
    loading: { variant: "SCANNING", label: "Buscando" },
    stale: { variant: "WARNING", label: "Aviso" },
    error: { variant: "CRITICAL", label: "Crítico" },
    unauthorized: { variant: "CRITICAL", label: "Crítico" },
    paused: { variant: "OFFLINE", label: "Inativo" },
  };

// Estado das fontes do painel no cabeçalho, no Badge do kit. Fora do leitor de tela: o estado de cada
// fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
export function ScifiHeaderStatus(props: HeaderStatusProps) {
  return (
    <PanelSourceState
      {...props}
      render={(state) => {
        const { variant, label } = SOURCE_BADGES[state];
        return (
          <Badge
            aria-hidden="true"
            data-testid="scifi-source-badge"
            data-state={state}
            variant={variant}
            pulse={variant === "CRITICAL"}
          >
            {label}
          </Badge>
        );
      }}
    />
  );
}
