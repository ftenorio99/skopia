"use client";

import { useSyncExternalStore } from "react";

import {
  PanelSourceState,
  type HeaderStatusProps,
} from "@/components/cabine-v2/panel-source-state";
import { AnimatedBackground } from "@/components/glass-ui/animated-background";
import { StatusIndicator, type StatusTone } from "@/components/glass-ui/status-indicator";
import type { SourceState } from "@/lib/runtime/runtime";

import "./forms.css";

const STATES: Record<SourceState, { tone: StatusTone; label: string }> = {
  ready: { tone: "ok", label: "Ao vivo" },
  loading: { tone: "idle", label: "Buscando" },
  stale: { tone: "warn", label: "Desatualizado" },
  error: { tone: "danger", label: "Com erro" },
  unauthorized: { tone: "danger", label: "Sem acesso" },
  paused: { tone: "idle", label: "Pausado" },
};

// Estado das fontes do painel no cabeçalho, no Status Indicator do kit com o texto ao lado (#140). Fora do
// leitor de tela: o estado de cada fonte já é anunciado pelo texto do painel ("Erro ao atualizar").
export function GlassHeaderStatus(props: HeaderStatusProps) {
  return (
    <PanelSourceState
      {...props}
      render={(state) => (
        <span
          aria-hidden="true"
          data-testid="glass-source-status"
          data-state={state}
          className="glass-source"
        >
          <StatusIndicator tone={STATES[state].tone} />
          {STATES[state].label}
        </span>
      )}
    />
  );
}

function subscribeVisibility(notify: () => void) {
  document.addEventListener("visibilitychange", notify);
  return () => document.removeEventListener("visibilitychange", notify);
}

// Fundo de luzes de todas as telas, no layout raiz (Configurações e login são só CSS, no forms.css): fica atrás do carrossel e não anda com ele. Parado com a
// página oculta; o glass.css também o para no modo noturno, com um diálogo aberto e com "Reduzir movimento".
export function GlassPage() {
  const hidden = useSyncExternalStore(
    subscribeVisibility,
    () => document.hidden,
    () => false,
  );
  return <AnimatedBackground paused={hidden} />;
}
