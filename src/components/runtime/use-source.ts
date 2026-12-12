"use client";

import { useCallback, useEffect, useRef, useSyncExternalStore } from "react";

import type { Source } from "@/lib/runtime/define-source";
import {
  INITIAL_SNAPSHOT,
  type SourceSnapshot,
  type SubscriptionHandle,
} from "@/lib/runtime/runtime";

import { usePanelScope } from "./panel-scope";
import { useRefreshRuntime } from "./refresh-runtime-provider";

function getServerSnapshot() {
  return INITIAL_SNAPSHOT;
}

// Assina a fonte (definida no nível do módulo) e devolve o retrato dela. Fora de um
// `PanelScope`, o assinante conta como visível.
export function useSource<T>(source: Source<T>): SourceSnapshot<T> & { refresh: () => void } {
  const runtime = useRefreshRuntime();
  const active = usePanelScope()?.current ?? true;
  const activeRef = useRef(active);
  const handleRef = useRef<SubscriptionHandle | null>(null);

  // A troca de painel não refaz a assinatura: isso abortaria a busca em andamento.
  useEffect(() => {
    activeRef.current = active;
    handleRef.current?.setActive(active);
  }, [active]);

  const subscribe = useCallback(
    (onChange: () => void) => {
      const handle = runtime.subscribe(source, { active: activeRef.current }, onChange);
      handleRef.current = handle;
      return () => handle.unsubscribe();
    },
    [runtime, source],
  );

  const snapshot = useSyncExternalStore<SourceSnapshot<T>>(
    subscribe,
    () => runtime.getSnapshot(source),
    getServerSnapshot,
  );

  const refresh = useCallback(() => runtime.refresh(source), [runtime, source]);

  return { ...snapshot, refresh };
}

// Leitura passiva (SPEC-93): o último retrato da fonte, sem contar como assinante visível. Usada
// pelo trilho da Cabine v3, que mostra o estado dos painéis sem disparar busca.
export function usePassiveSource<T>(source: Source<T>): SourceSnapshot<T> {
  const runtime = useRefreshRuntime();
  const subscribe = useCallback(
    (onChange: () => void) => runtime.subscribePassive(source, onChange),
    [runtime, source],
  );
  return useSyncExternalStore<SourceSnapshot<T>>(
    subscribe,
    () => runtime.getSnapshot(source),
    getServerSnapshot,
  );
}
