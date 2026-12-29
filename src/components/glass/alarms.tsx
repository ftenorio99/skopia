"use client";

import { useEffect, useRef, useState } from "react";

import { PanelIcon } from "@/components/cabine-v2/icons";
import { Alert, AlertDescription, AlertTitle } from "@/components/glass-ui/alert";
import { Button } from "@/components/glass-ui/button";
import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalTitle,
} from "@/components/glass-ui/modal";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";
import type { TimerKind } from "@/lib/productivity/types";

// Compromisso começando (#140): o Alert do kit cobre o cartão por 15 s, com o brilho pulsando na borda. Sem
// som: o kit não tem.
export function GlassEventAlarm(props: EventAlarmProps) {
  const alarm = useEventAlarm(props);
  return (
    alarm && (
      <Alert icon={<PanelIcon icon="agenda" />} className="glass-event-alarm">
        <AlertTitle>Compromisso começando</AlertTitle>
        <AlertDescription>{alarm.title}</AlertDescription>
      </Alert>
    )
  );
}

// Sem toque, o aviso para de pulsar e fica na tela (tabela de movimento da #140).
export const COMPLETION_PULSE_MS = 30_000;

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer no Modal do kit, no lugar do aviso discreto das outras identidades.
// "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel. Tocar fora não fecha. O som de
// sempre sai do observador.
export function GlassCompletionAlarm({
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
  const previousFocus = useRef<Element | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setPulsing(false), COMPLETION_PULSE_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <ModalContent
        role="alertdialog"
        data-pulse={pulsing}
        className={pulsing ? "gl-pulse-glow" : ""}
        onInteractOutside={(event) => event.preventDefault()}
        onOpenAutoFocus={(event) => {
          event.preventDefault();
          previousFocus.current = document.activeElement;
          acknowledge.current?.focus();
        }}
        // O Radix só devolve o foco a um botão que abre o diálogo, e este abre sozinho.
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          if (previousFocus.current instanceof HTMLElement) previousFocus.current.focus();
        }}
        // As setas não trocam o painel atrás do aviso.
        onKeyDown={(event) => {
          if (event.key === "ArrowLeft" || event.key === "ArrowRight") event.stopPropagation();
        }}
      >
        <ModalTitle>Concluído</ModalTitle>
        <ModalDescription>{kinds.map((kind) => MESSAGES[kind]).join(" · ")}</ModalDescription>
        <ModalFooter>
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
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
