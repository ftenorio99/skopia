"use client";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { Badge, type DotTone } from "@/components/neobrutalism/badge";
import type { SourceState } from "@/lib/runtime/runtime";

const STATES: Record<SourceState, { tone: DotTone; label: string }> = {
  ready: { tone: "ok", label: "Ao vivo" },
  loading: { tone: "idle", label: "Buscando" },
  stale: { tone: "warn", label: "Desatualizado" },
  error: { tone: "danger", label: "Com erro" },
  unauthorized: { tone: "danger", label: "Sem acesso" },
  paused: { tone: "idle", label: "Pausado" },
};

// Estado das fontes do painel no cabeçalho, num Badge do kit com ponto de cor e texto (#154). Fora do
// leitor de tela: o estado de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
export function NeobrutalHeaderStatus(props: HeaderStatusProps) {
  return (
    <PanelSourceState
      {...props}
      render={(state) => (
        <Badge
          aria-hidden="true"
          data-testid="neobrutal-source-status"
          data-state={state}
          dot={STATES[state].tone}
        >
          {STATES[state].label}
        </Badge>
      )}
    />
  );
}

// Peça do layout raiz: não desenha nada, só traz a folha da identidade às telas sem painel (Configurações e login). O
// fundo quadriculado é o `--v2-backdrop` do globals.css.
export function NeobrutalPage() {
  return null;
}
