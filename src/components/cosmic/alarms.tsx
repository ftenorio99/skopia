"use client";

import { useEffect, useRef, useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/cosmic-ui/alert";
import { AlertDialog } from "@/components/cosmic-ui/alert-dialog";
import { Button } from "@/components/cosmic-ui/button";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";
import type { TimerKind } from "@/lib/productivity/types";

import { useEntrance } from "./use-entrance";

// Compromisso começando (#138): o Alert do kit cobre o cartão por 15 s, com a moldura pulsando. Sem som: o
// kit não tem.
export function CosmicEventAlarm(props: EventAlarmProps) {
  const alarm = useEventAlarm(props);
  return alarm && <EventAlert title={alarm.title} />;
}

function EventAlert({ title }: { title: string }) {
  const ref = useEntrance<HTMLDivElement>("glitch");
  return (
    <Alert ref={ref} role="alert" className="cosmic-event-alarm">
      <AlertTitle>Compromisso começando</AlertTitle>
      <AlertDescription>{title}</AlertDescription>
    </Alert>
  );
}

// Sem toque, o aviso para de pulsar e fica na tela (tabela de movimento da #138).
export const COMPLETION_PULSE_MS = 30_000;

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer no Alert Dialog do kit, no lugar do aviso discreto das outras
// identidades. "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel. Tocar fora não
// fecha. O som de sempre sai do observador.
export function CosmicCompletionAlarm({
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
  const content = useEntrance<HTMLDivElement>("crash-n-blink");
  useEffect(() => {
    const timer = setTimeout(() => setPulsing(false), COMPLETION_PULSE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AlertDialog
      title="Concluído"
      description={kinds.map((kind) => MESSAGES[kind]).join(" · ")}
      pulse={pulsing}
      contentRef={content}
      initialFocus={() => acknowledge.current}
      onDismiss={onDismiss}
      // As setas não trocam o painel atrás do aviso.
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
      }}
    >
      {onOpenPanel && (
        <Button
          className="flex-1"
          onClick={() => {
            onDismiss();
            onOpenPanel();
          }}
        >
          Abrir
        </Button>
      )}
      <Button ref={acknowledge} variant="default" className="flex-1" onClick={onDismiss}>
        Reconhecer
      </Button>
    </AlertDialog>
  );
}
