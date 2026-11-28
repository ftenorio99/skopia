"use client";

import { useCallback, useRef, useState } from "react";

import { postProductivityAction } from "@/lib/productivity/fetch-productivity";
import type { ProductivityAction, ProductivitySnapshot, TimerKind } from "@/lib/productivity/types";

type PerKind = Record<TimerKind, boolean>;

const NONE: PerKind = { pomodoro: false, timer: false };

// Envio das ações (SPEC-37): uma por aba de cada vez, com os botões da aba desabilitados até a
// resposta. A resposta vai para `onResult`; a falha só acende o aviso da aba, e nada vale só
// no aparelho.
export function useProductivityAction(onResult: (snapshot: ProductivitySnapshot) => void) {
  const [pending, setPending] = useState<PerKind>(NONE);
  const [failed, setFailed] = useState<PerKind>(NONE);
  // O estado do React só muda no próximo render: o ref barra o segundo toque na hora.
  const inFlight = useRef<PerKind>({ ...NONE });

  const send = useCallback(
    async (action: ProductivityAction) => {
      const { kind } = action;
      if (inFlight.current[kind]) return;
      inFlight.current[kind] = true;
      setPending((current) => ({ ...current, [kind]: true }));
      try {
        const snapshot = await postProductivityAction(action);
        onResult(snapshot);
        setFailed((current) => ({ ...current, [kind]: false }));
      } catch {
        setFailed((current) => ({ ...current, [kind]: true }));
      } finally {
        inFlight.current[kind] = false;
        setPending((current) => ({ ...current, [kind]: false }));
      }
    },
    [onResult],
  );

  return { send, pending, failed };
}
