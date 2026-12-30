"use client";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { Outline } from "@/components/sketchbook-ui/outline";
import { pill } from "@/components/sketchbook-ui/paths";
import type { SourceState } from "@/lib/runtime/runtime";

const STATES: Record<SourceState, { tone: "ok" | "idle" | "warn" | "danger"; label: string }> = {
  ready: { tone: "ok", label: "Ao vivo" },
  loading: { tone: "idle", label: "Buscando" },
  stale: { tone: "warn", label: "Desatualizado" },
  error: { tone: "danger", label: "Com erro" },
  unauthorized: { tone: "danger", label: "Sem acesso" },
  paused: { tone: "idle", label: "Pausado" },
};

// Estado das fontes do painel no cabeçalho, num ponto de cor com texto (#164). Fora do
// leitor de tela: o estado de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
export function SketchHeaderStatus(props: HeaderStatusProps) {
  return (
    <PanelSourceState
      {...props}
      render={(state) => (
        <span
          aria-hidden="true"
          data-testid="sketch-source-status"
          data-state={state}
          data-tone={STATES[state].tone}
          className="sketch-status"
        >
          {STATES[state].label}
        </span>
      )}
    />
  );
}

const ITEM = pill(42, 40);

// Contorno das abas do kit em volta do painel atual no trilho.
export function SketchRailFrame() {
  return <Outline shape={ITEM} />;
}

// Peça do layout raiz: não desenha nada, só traz a folha da identidade às telas sem painel (Configurações e login). O
// fundo de papel é o `--v2-backdrop` do globals.css.
export function SketchPage() {
  return null;
}
