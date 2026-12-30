"use client";

import { useEffect } from "react";

import { isWakeLockSupported } from "@/lib/wake-lock/keep-screen-on";

const RETRY_MS = 60_000;
// O Safari só aceita o primeiro pedido durante um toque. O `touchend` cobre o gesto de arrastar,
// que não termina em `pointerup`.
const TOUCH_EVENTS = ["pointerup", "touchend"] as const;

// Mantém a tela acesa enquanto `enabled` (#161). O sistema solta a trava quando a página é
// ocultada e pode recusá-la ou soltá-la com pouca bateria: o pedido se repete quando a página
// volta, a cada 60 s e no próximo toque.
export function useScreenWakeLock(enabled: boolean) {
  useEffect(() => {
    if (!enabled || !isWakeLockSupported()) return;

    let disposed = false;
    let pending = false;
    // A página voltou com um pedido ainda sem resposta: se ele falhar, outro sai na hora.
    let askAgain = false;
    let held: WakeLockSentinel | null = null;
    let timer: ReturnType<typeof setTimeout> | undefined;

    const isVisible = () => document.visibilityState === "visible";

    function scheduleRetry() {
      clearTimeout(timer);
      if (!disposed && isVisible()) timer = setTimeout(acquire, RETRY_MS);
    }

    async function acquire() {
      if (disposed || pending || held || !isVisible()) return;
      clearTimeout(timer);
      pending = true;
      askAgain = false;
      try {
        const sentinel = await navigator.wakeLock.request("screen");
        if (disposed) {
          sentinel.release().catch(() => {});
        } else if (!sentinel.released) {
          held = sentinel;
          sentinel.addEventListener("release", () => {
            held = null;
            scheduleRetry();
          });
        }
      } catch {
        // Recusa do sistema (bateria, economia de energia) ou falta de toque: tenta de novo.
      }
      pending = false;
      if (disposed || held) return;
      if (askAgain) void acquire();
      else scheduleRetry();
    }

    function handleVisibility() {
      if (!isVisible()) {
        clearTimeout(timer);
        return;
      }
      if (pending) askAgain = true;
      else void acquire();
    }

    const handleTouch = () => void acquire();

    void acquire();
    document.addEventListener("visibilitychange", handleVisibility);
    for (const type of TOUCH_EVENTS) document.addEventListener(type, handleTouch);
    return () => {
      disposed = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", handleVisibility);
      for (const type of TOUCH_EVENTS) document.removeEventListener(type, handleTouch);
      held?.release().catch(() => {});
    };
  }, [enabled]);
}
