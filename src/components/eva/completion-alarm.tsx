"use client";

import { Button } from "@ui-sdk/react/button";
import { useEffect, useState } from "react";

import { EvaEmergency } from "@/components/evangelion/emergency";
import { playSfx } from "@/components/evangelion/sfx";
import type { TimerKind } from "@/lib/productivity/types";

import "./eva.css";
import { COMPLETION_KANJI } from "./labels";

// Sem toque, o alarme para de piscar e fica aceso (tabela de alarmes da SPEC-122).
export const COMPLETION_STROBE_MS = 30_000;

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer: o Emergency em tela cheia, no lugar do aviso discreto das
// outras identidades. "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel.
// O som da conclusão sai do observador, uma vez por alarme entre as abas.
export function EvaCompletionAlarm({
  kinds,
  sound,
  onOpenPanel,
  onDismiss,
}: {
  kinds: readonly TimerKind[];
  sound: boolean;
  onOpenPanel?: () => void;
  onDismiss: () => void;
}) {
  const [strobing, setStrobing] = useState(true);
  useEffect(() => {
    const timer = setTimeout(() => setStrobing(false), COMPLETION_STROBE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <EvaEmergency
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
      label="CONCLUÍDO"
      jp={COMPLETION_KANJI}
      message={kinds.map((kind) => MESSAGES[kind]).join(" · ")}
      acknowledgeLabel="Reconhecer"
      onAcknowledge={() => {
        if (sound) void playSfx("confirm");
      }}
      pulse={strobing ? "strobe" : "steady"}
      actions={
        onOpenPanel && (
          <Button
            type="button"
            className="eu-btn eva-emg-open"
            onClick={() => {
              onDismiss();
              onOpenPanel();
            }}
          >
            Abrir
          </Button>
        )
      }
    />
  );
}
