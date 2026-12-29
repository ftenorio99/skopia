"use client";

import { useEffect, useRef, type RefObject } from "react";

import { animate, type AnimatePreset } from "@/components/cosmic-ui/animate";
import { usePanelScope } from "@/components/runtime/panel-scope";

// Toca um efeito do kit quando o painel entra em cena (#138) e o corta quando ele sai, no modo noturno ou
// ao desmontar. Fora de um painel, toca ao montar. `once`: só na primeira vez.
export function useEntrance<T extends HTMLElement>(
  preset: AnimatePreset,
  { once = false }: { once?: boolean } = {},
): RefObject<T | null> {
  const ref = useRef<T>(null);
  const played = useRef(false);
  const scope = usePanelScope();
  const active = scope === null || (scope.current && !scope.nightModeActive);

  useEffect(() => {
    const el = ref.current;
    if (!el || !active || document.hidden || (once && played.current)) return;
    const handle = animate(el, preset);
    void handle.finished.then((ended) => {
      if (ended) played.current = true;
    });
    return () => handle.cancel();
  }, [active, once, preset]);

  return ref;
}
