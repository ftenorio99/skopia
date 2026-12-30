"use client";

import { useEffect, useRef, useState } from "react";

import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogTitle,
} from "@/components/neobrutalism/alert-dialog";
import { Button } from "@/components/neobrutalism/button";
import { Marquee } from "@/components/neobrutalism/marquee";
import { Star } from "@/components/neobrutalism/star";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";
import type { TimerKind } from "@/lib/productivity/types";

// Compromisso começando (#154): por 15 s, o cartão ganha a cor do tema, com o nome parado e a faixa do kit correndo
// embaixo. Sem som: o kit não tem.
export function NeobrutalEventAlarm(props: EventAlarmProps) {
  const alarm = useEventAlarm(props);
  return (
    alarm && (
      <div role="alert" className="neobrutal-event-alarm">
        <p>Compromisso começando</p>
        <p>{alarm.title}</p>
        <Marquee text={alarm.title} />
      </div>
    )
  );
}

// Sem toque, a estrela para de girar e o aviso fica na tela (tabela de movimento da #154).
export const COMPLETION_SPIN_MS = 30_000;

const MESSAGES: Record<TimerKind, string> = {
  pomodoro: "Pomodoro concluído",
  timer: "Timer concluído",
};

// Conclusão do pomodoro ou do timer no Alert Dialog do kit, no lugar do aviso discreto das outras identidades.
// "Reconhecer" e Esc dispensam o aviso, como o "Fechar"; "Abrir" leva ao painel. Tocar fora não fecha. O som de
// sempre sai do observador.
export function NeobrutalCompletionAlarm({
  kinds,
  onOpenPanel,
  onDismiss,
}: {
  kinds: readonly TimerKind[];
  sound: boolean;
  onOpenPanel?: () => void;
  onDismiss: () => void;
}) {
  const [spinning, setSpinning] = useState(true);
  const acknowledge = useRef<HTMLButtonElement>(null);
  const previousFocus = useRef<Element | null>(null);
  useEffect(() => {
    const timer = setTimeout(() => setSpinning(false), COMPLETION_SPIN_MS);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open) onDismiss();
      }}
    >
      <AlertDialogContent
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
        <Star className={`neobrutal-star ${spinning ? "neobrutal-spin" : ""}`} />
        <div>
          <AlertDialogTitle>Concluído</AlertDialogTitle>
          <AlertDialogDescription>
            {kinds.map((kind) => MESSAGES[kind]).join(" · ")}
          </AlertDialogDescription>
        </div>
        <AlertDialogFooter>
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
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
