"use client";

import { useEffect, useRef, useState } from "react";

import { Button } from "@/components/scificn/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@/components/scificn/dialog";
import type { TimerKind } from "@/lib/productivity/types";

// Sem toque, o aviso para de pulsar e fica na tela (tabela de movimento da #130).
export const COMPLETION_PULSE_MS = 30_000;

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer no Dialog do kit, no lugar do aviso discreto das outras
// identidades. "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel. Tocar
// fora não fecha. O som de sempre sai do observador.
export function ScifiCompletionAlarm({
  kinds,
  onOpenPanel,
  onDismiss,
}: {
  kinds: readonly TimerKind[];
  sound: boolean;
  onOpenPanel?: () => void;
  onDismiss: () => void;
}) {
  const [pulsing, setPulsing] = useState(true);
  const acknowledge = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const timer = setTimeout(() => setPulsing(false), COMPLETION_PULSE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <DialogContent
        role="alertdialog"
        data-pulse={pulsing}
        className={`sf-alarm ${pulsing ? "sf-pulse-inset" : ""}`}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          acknowledge.current?.focus();
        }}
        // As setas não trocam o painel atrás do aviso.
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
        }}
      >
        <div className="px-6 py-6 text-center">
          <DialogTitle className="text-[clamp(32px,9vw,56px)] leading-tight">Concluído</DialogTitle>
          <DialogDescription className="mt-2 text-base text-v2-foreground">
            {kinds.map((kind) => MESSAGES[kind]).join(" · ")}
          </DialogDescription>
        </div>
        <DialogFooter>
          {onOpenPanel && (
            <Button
              size="LG"
              className="flex-1"
              onClick={() => {
                onDismiss();
                onOpenPanel();
              }}
            >
              Abrir
            </Button>
          )}
          <Button ref={acknowledge} variant="EXEC" size="LG" className="flex-1" onClick={onDismiss}>
            Reconhecer
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
