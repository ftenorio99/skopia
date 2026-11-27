"use client";

import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";

import { getLocalStorage, removeOtherUsersCache } from "@/lib/runtime/cache";
import { createRefreshRuntime, type RefreshRuntime } from "@/lib/runtime/runtime";

const RuntimeContext = createContext<RefreshRuntime | null>(null);

export function useRefreshRuntime() {
  const runtime = useContext(RuntimeContext);
  if (!runtime) throw new Error("useRefreshRuntime precisa de um RefreshRuntimeProvider");
  return runtime;
}

function isPageVisible() {
  return document.visibilityState === "visible";
}

// Um runtime por montagem, para o usuário da sessão. `paused` é aplicado já na criação, antes
// de os filhos assinarem (modo noturno da SPEC-25); mudanças depois disso ficam com o chamador.
export function RefreshRuntimeProvider({
  userId,
  paused = false,
  children,
}: {
  userId: string;
  paused?: boolean;
  children: ReactNode;
}) {
  const [runtime] = useState(() => {
    const created = createRefreshRuntime({ userId, storage: getLocalStorage() });
    // Antes dos efeitos dos filhos: com a aba oculta ou o modo noturno, nenhuma fonte busca.
    if (typeof document !== "undefined") created.setPageVisible(isPageVisible());
    created.setPaused(paused);
    return created;
  });

  useEffect(() => {
    removeOtherUsersCache(getLocalStorage(), userId);
  }, [userId]);

  useEffect(() => {
    const handleVisibility = () => runtime.setPageVisible(isPageVisible());
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      document.removeEventListener("visibilitychange", handleVisibility);
      runtime.dispose();
    };
  }, [runtime]);

  return <RuntimeContext value={runtime}>{children}</RuntimeContext>;
}
