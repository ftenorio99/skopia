"use client";

import { useRef } from "react";

import {
  Modal,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalTitle,
} from "@/components/sketchbook-ui/modal";
import { Button } from "@/components/sketchbook-ui/button";
import { Checkbox } from "@/components/sketchbook-ui/checkbox";
import { Toast } from "@/components/sketchbook-ui/toast";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";
import type { TimerKind } from "@/lib/productivity/types";

// Compromisso começando (#164): o Toast do kit entra de lado e cobre o cartão por 15 s, preso com fita. Sem som: o kit não
// tem.
export function SketchEventAlarm(props: EventAlarmProps) {
  const alarm = useEventAlarm(props);
  return (
    alarm && (
      <Toast role="alert" key={alarm.key} className="sketch-event-alarm">
        <p>Compromisso começando</p>
        <p>{alarm.title}</p>
      </Toast>
    )
  );
}

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer no Modal do kit, no lugar do aviso discreto das outras identidades.
// "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel. Tocar fora não fecha. O som de
// sempre sai do observador.
export function SketchCompletionAlarm({
  kinds,
  onOpenPanel,
  onDismiss,
}: {
  kinds: readonly TimerKind[];
  sound: boolean;
  onOpenPanel?: () => void;
  onDismiss: () => void;
}) {
  const acknowledge = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<Element | null>(null);

  return (
    <Modal
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <ModalContent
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
        <Checkbox checked draw />
        <div>
          <ModalTitle>Concluído</ModalTitle>
          <ModalDescription>{kinds.map((kind) => MESSAGES[kind]).join(" · ")}</ModalDescription>
        </div>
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
          <Button ref={acknowledge} variant="primary" className="flex-1" onClick={onDismiss}>
            Reconhecer
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
