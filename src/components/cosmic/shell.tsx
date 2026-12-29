"use client";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { Frame } from "@/components/cosmic-ui/frame";
import { BRACKET } from "@/components/cosmic-ui/paths";
import { SignalMeter } from "@/components/cosmic-ui/signal-meter";
import type { SourceState } from "@/lib/runtime/runtime";

import "./forms.css";

const SIGNALS: Record<
  SourceState,
  { level: number; tone: "default" | "warn" | "danger"; label: string }
> = {
  ready: { level: 5, tone: "default", label: "Ao vivo" },
  loading: { level: 3, tone: "default", label: "Buscando" },
  stale: { level: 2, tone: "warn", label: "Sinal fraco" },
  error: { level: 1, tone: "danger", label: "Sem sinal" },
  unauthorized: { level: 1, tone: "danger", label: "Sem acesso" },
  paused: { level: 0, tone: "default", label: "Pausado" },
};

// Estado das fontes do painel no cabeçalho, no Signal Meter do kit (#138). Fora do leitor de tela: o estado
// de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
export function CosmicHeaderStatus(props: HeaderStatusProps) {
  return (
    <PanelSourceState
      {...props}
      render={(state) => {
        const { level, tone, label } = SIGNALS[state];
        return (
          <span
            aria-hidden="true"
            data-testid="cosmic-source-meter"
            data-state={state}
            data-tone={tone}
            className="cosmic-signal"
          >
            {label}
            <SignalMeter
              level={level}
              tone={tone}
              live={state === "ready" || state === "loading"}
            />
          </span>
        );
      }}
    />
  );
}

// Mira do kit em volta do painel atual no trilho.
export function CosmicRailFrame() {
  return <Frame paths={BRACKET} />;
}

// Configurações e login são só CSS sobre os controles nativos (forms.css). Esta peça não desenha nada: no
// layout raiz, traz as folhas da identidade às telas sem painel.
export function CosmicPage() {
  return null;
}
