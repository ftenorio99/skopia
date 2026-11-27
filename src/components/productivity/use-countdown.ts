"use client";

import { useEffect, useRef, useState } from "react";

import { remainingSeconds } from "@/lib/productivity/view";

// Relógio do servidor estimado no aparelho: o local corrigido pela diferença medida na última
// resposta (SPEC-37).
export function serverNow(clockOffsetMs: number): number {
  return Date.now() + clockOffsetMs;
}

// Segundos que faltam até `endsAt`, redesenhados a cada virada de segundo enquanto a contagem
// roda; `null` sem contagem. Só o componente que chama redesenha: o resto do painel não depende
// do tique.
export function useCountdown(endsAt: number | null, clockOffsetMs: number): number | null {
  const [, setTick] = useState(0);

  useEffect(() => {
    if (endsAt === null) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const left = endsAt! - serverNow(clockOffsetMs);
      if (left <= 0) return;
      // Acorda na próxima virada do número mostrado; se acordar cedo, agenda o resto.
      const delay = left % 1000 || 1000;
      timer = setTimeout(() => {
        setTick((tick) => tick + 1);
        schedule();
      }, delay);
    }
    schedule();
    return () => clearTimeout(timer);
  }, [endsAt, clockOffsetMs]);

  if (endsAt === null) return null;
  return remainingSeconds(endsAt, serverNow(clockOffsetMs));
}

// Diz se a contagem que termina em `endsAt` já chegou a zero, com um redesenho só, no instante
// do fim, e chama `onExpire` uma vez por `endsAt` (a busca que faz o servidor fechar a contagem).
export function useExpired(
  endsAt: number | null,
  clockOffsetMs: number,
  onExpire: () => void,
): boolean {
  const [expiredAt, setExpiredAt] = useState<number | null>(null);
  const onExpireRef = useRef(onExpire);
  const firedFor = useRef<number | null>(null);

  useEffect(() => {
    onExpireRef.current = onExpire;
  }, [onExpire]);

  useEffect(() => {
    if (endsAt === null) return;
    const delay = Math.max(0, endsAt - serverNow(clockOffsetMs));
    const timer = setTimeout(() => {
      setExpiredAt(endsAt);
      if (firedFor.current === endsAt) return;
      firedFor.current = endsAt;
      onExpireRef.current();
    }, delay);
    return () => clearTimeout(timer);
  }, [endsAt, clockOffsetMs]);

  if (endsAt === null) return false;
  return expiredAt === endsAt || endsAt <= serverNow(clockOffsetMs);
}
