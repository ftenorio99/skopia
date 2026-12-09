"use client";

import { useEffect, useState } from "react";

import type { SourceSnapshot, SourceState } from "@/lib/runtime/runtime";

const TICK_MS = 30_000;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

const LABELS: Record<Exclude<SourceState, "ready">, string> = {
  loading: "Carregando…",
  stale: "Desatualizado",
  error: "Erro ao atualizar",
  paused: "Pausado",
  unauthorized: "Sem autorização",
};

function updatedLabel(fetchedAt: number) {
  const age = Date.now() - fetchedAt;
  if (age < MINUTE) return "Atualizado agora";
  if (age < HOUR) return `Atualizado há ${Math.floor(age / MINUTE)} min`;
  return `Atualizado há ${Math.floor(age / HOUR)} h`;
}

const TONES = {
  v1: { normal: "text-muted-foreground", error: "text-destructive" },
  // Cabine v2: os painéis já migrados (Hoje, SPEC-65; Agenda, SPEC-69) passam `palette="v2"`.
  v2: { normal: "text-v2-muted", error: "text-v2-danger" },
} as const;

// Indicador discreto do estado de uma fonte, um por painel.
export function SourceStatus({
  snapshot,
  palette = "v1",
}: {
  snapshot: SourceSnapshot<unknown>;
  palette?: "v1" | "v2";
}) {
  // Redesenha a cada 30 s para o tempo relativo andar sem nova busca.
  const [, setTick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setTick((tick) => tick + 1), TICK_MS);
    return () => clearInterval(timer);
  }, []);

  const { state, fetchedAt } = snapshot;
  // `ready` sempre tem `fetchedAt`.
  const label = state === "ready" ? updatedLabel(fetchedAt!) : LABELS[state];

  return (
    <p
      role="status"
      className={`text-xs whitespace-nowrap ${state === "error" ? TONES[palette].error : TONES[palette].normal}`}
    >
      {label}
    </p>
  );
}
