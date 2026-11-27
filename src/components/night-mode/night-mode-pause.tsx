"use client";

import { useEffect } from "react";

import { useRefreshRuntime } from "@/components/runtime/refresh-runtime-provider";

// Pausa global do runtime principal enquanto a camada noturna está ativa (SPEC-25). A pausa
// muda num efeito por transição; o `false` só no unmount, para não abrir uma busca entre a
// saída e a entrada.
export function NightModePause({ active }: { active: boolean }) {
  const runtime = useRefreshRuntime();

  useEffect(() => {
    runtime.setPaused(active);
  }, [runtime, active]);

  useEffect(() => {
    return () => runtime.setPaused(false);
  }, [runtime]);

  return null;
}
