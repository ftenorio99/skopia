"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { useRefreshRuntime } from "@/components/runtime/refresh-runtime-provider";
import type { ProductivityAlertsConfig } from "@/lib/preferences/productivity-alerts";
import {
  buildAlertEventId,
  claimAlertEmission,
  publishProductivitySync,
  subscribeProductivitySync,
} from "@/lib/productivity/alert-dedupe";
import { dispatchCompletionAlerts } from "@/lib/productivity/alerts";
import { fetchProductivity } from "@/lib/productivity/fetch-productivity";
import { productivitySource } from "@/lib/productivity/source";
import {
  TIMER_KINDS,
  type CountdownView,
  type ProductivityResponse,
  type ProductivitySnapshot,
  type TimerKind,
} from "@/lib/productivity/types";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { EvaCompletionAlarm, playEvaSfx } from "@/components/eva/lazy";
import { ScifiCompletionAlarm } from "@/components/scifi/lazy";

import { ProductivityGlobalNotice } from "./productivity-global-notice";

const MAX_CONFIRM_ATTEMPTS = 3;
const RETRY_BACKOFF_MS = [1000, 2000, 4000] as const;

function viewOf(snapshot: ProductivitySnapshot, kind: TimerKind): CountdownView {
  return kind === "pomodoro" ? snapshot.pomodoro : snapshot.timer;
}

function nextRunningDeadlineMs(snapshot: ProductivitySnapshot): number | null {
  let earliest: number | null = null;
  for (const kind of TIMER_KINDS) {
    const view = viewOf(snapshot, kind);
    if (view.status === "running" && view.endsAt) {
      const target = Date.parse(view.endsAt) - snapshot.clockOffsetMs;
      if (earliest === null || target < earliest) {
        earliest = target;
      }
    }
  }
  return earliest;
}

// Observador global dos alertas de produtividade (SPEC-38): acompanha o estado sem depender
// da montagem do ProductivityPanel, não faz polling ocioso fora do painel, exige confirmação
// do servidor antes de emitir alertas e deduplica atomicamente entre abas.
export function ProductivityAlertObserver({
  userId,
  alertsConfig,
  isProductivityActive,
  nightModeActive,
  initialProductivity,
  onOpenProductivity,
  takeover = null,
}: {
  userId: string;
  alertsConfig: ProductivityAlertsConfig;
  isProductivityActive: boolean;
  nightModeActive: boolean;
  initialProductivity?: ProductivityResponse;
  onOpenProductivity?: () => void;
  // Na Evangelion (SPEC-122) e na Sci-Fi (#130), o aviso é o alarme do kit, que cobre a tela também
  // com o painel Produtividade à vista.
  takeover?: "eva" | "scifi" | null;
}) {
  const runtime = useRefreshRuntime();
  const [noticeKinds, setNoticeKinds] = useState<TimerKind[]>([]);

  const trackedRunningRef = useRef<Record<TimerKind, string | null>>({
    pomodoro: null,
    timer: null,
  });
  const latestSnapshotRef = useRef<ProductivitySnapshot | null>(null);
  const confirmTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const retryCountRef = useRef(0);
  const unauthorizedRef = useRef(false);
  const inFlightRef = useRef<AbortController | null>(null);

  const isProductivityActiveRef = useRef(isProductivityActive);
  const nightModeActiveRef = useRef(nightModeActive);
  const alertsConfigRef = useRef(alertsConfig);
  const takeoverRef = useRef(takeover);
  useEffect(() => {
    takeoverRef.current = takeover;
  }, [takeover]);
  useEffect(() => {
    isProductivityActiveRef.current = isProductivityActive;
    if (isProductivityActive && !takeoverRef.current) {
      queueMicrotask(() => setNoticeKinds([]));
    }
  }, [isProductivityActive]);
  useEffect(() => {
    nightModeActiveRef.current = nightModeActive;
    if (nightModeActive) {
      // Ao entrar no modo noturno, descarta expectativas para nunca disparar alerta tardio ao sair.
      trackedRunningRef.current = { pomodoro: null, timer: null };
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = undefined;
      queueMicrotask(() => setNoticeKinds([]));
    }
  }, [nightModeActive]);
  useEffect(() => {
    alertsConfigRef.current = alertsConfig;
  }, [alertsConfig]);

  const scheduleConfirmationRef = useRef<(snapshot: ProductivitySnapshot) => void>(() => {});

  const processSnapshot = useCallback(
    (
      snapshot: ProductivitySnapshot,
      { allowEmit, broadcast }: { allowEmit: boolean; broadcast: boolean },
    ) => {
      const previous = latestSnapshotRef.current;
      if (previous && Date.parse(snapshot.serverNow) < Date.parse(previous.serverNow)) {
        return;
      }
      latestSnapshotRef.current = snapshot;
      if (broadcast) {
        publishProductivitySync(userId, snapshot);
      }

      const serverNowMs = Date.parse(snapshot.serverNow);
      const completedToEmit: { kind: TimerKind; eventId: string }[] = [];
      const clearedKinds: TimerKind[] = [];

      for (const kind of TIMER_KINDS) {
        const view = viewOf(snapshot, kind);
        const trackedEndsAt = trackedRunningRef.current[kind];

        if (view.status === "running" && view.endsAt) {
          const endsAtMs = Date.parse(view.endsAt);
          if (endsAtMs > serverNowMs && !nightModeActiveRef.current) {
            trackedRunningRef.current[kind] = view.endsAt;
          } else if (trackedEndsAt && trackedEndsAt !== view.endsAt) {
            trackedRunningRef.current[kind] = null;
          }
          clearedKinds.push(kind);
        } else if (view.status === "completed") {
          if (trackedEndsAt) {
            trackedRunningRef.current[kind] = null;
            if (allowEmit && !nightModeActiveRef.current) {
              completedToEmit.push({
                kind,
                eventId: buildAlertEventId(userId, kind, trackedEndsAt),
              });
            }
          }
        } else {
          // idle ou paused: descarta expectativa sem emitir alerta e limpa aviso global desse kind.
          trackedRunningRef.current[kind] = null;
          clearedKinds.push(kind);
        }
      }

      if (allowEmit && clearedKinds.length > 0) {
        setNoticeKinds((current) => {
          const next = current.filter((kind) => !clearedKinds.includes(kind));
          return next.length === current.length ? current : next;
        });
      }

      if (completedToEmit.length > 0) {
        if (
          (takeoverRef.current || !isProductivityActiveRef.current) &&
          !nightModeActiveRef.current
        ) {
          setNoticeKinds((current) => {
            const next = [...current];
            for (const item of completedToEmit) {
              if (!next.includes(item.kind)) next.push(item.kind);
            }
            return next;
          });
        }
        for (const item of completedToEmit) {
          void claimAlertEmission({ userId, eventId: item.eventId }).then((claimed) => {
            if (!claimed || nightModeActiveRef.current) return;
            return dispatchCompletionAlerts({
              kind: item.kind,
              eventId: item.eventId,
              preferences: alertsConfigRef.current,
              playSound: takeoverRef.current === "eva" ? () => playEvaSfx("alert") : undefined,
            });
          });
        }
      }

      scheduleConfirmationRef.current(snapshot);
    },
    [userId],
  );

  const confirmRef = useRef<(isRetry?: boolean) => Promise<void>>(async () => {});

  const confirmWithServer = useCallback(
    async (isRetry = false) => {
      if (unauthorizedRef.current || nightModeActiveRef.current) return;
      if (typeof document !== "undefined" && document.visibilityState !== "visible") return;
      if (inFlightRef.current) return;

      const controller = new AbortController();
      inFlightRef.current = controller;
      try {
        const snapshot = await fetchProductivity(controller.signal);
        if (inFlightRef.current !== controller) return;
        inFlightRef.current = null;
        retryCountRef.current = 0;
        processSnapshot(snapshot, { allowEmit: true, broadcast: false });
      } catch (error) {
        if (inFlightRef.current !== controller) return;
        inFlightRef.current = null;
        if (error instanceof UnauthorizedError) {
          unauthorizedRef.current = true;
          retryCountRef.current = 0;
          clearTimeout(confirmTimerRef.current);
          confirmTimerRef.current = undefined;
          return;
        }
        if (error instanceof Error && error.name === "AbortError") return;

        // Recuperação limitada após falha transitória: máximo 3 tentativas com backoff.
        const hasTracked =
          trackedRunningRef.current.pomodoro !== null || trackedRunningRef.current.timer !== null;
        if (!hasTracked) return;
        const attempt = isRetry ? retryCountRef.current + 1 : 1;
        if (attempt > MAX_CONFIRM_ATTEMPTS) {
          retryCountRef.current = 0;
          return;
        }
        retryCountRef.current = attempt;
        const delayMs = RETRY_BACKOFF_MS[attempt - 1] ?? 4000;
        clearTimeout(confirmTimerRef.current);
        confirmTimerRef.current = setTimeout(() => {
          void confirmRef.current(true);
        }, delayMs);
      }
    },
    [processSnapshot],
  );

  useEffect(() => {
    confirmRef.current = confirmWithServer;
  }, [confirmWithServer]);

  useEffect(() => {
    scheduleConfirmationRef.current = (snapshot: ProductivitySnapshot) => {
      clearTimeout(confirmTimerRef.current);
      confirmTimerRef.current = undefined;

      if (
        isProductivityActiveRef.current ||
        nightModeActiveRef.current ||
        unauthorizedRef.current
      ) {
        return;
      }
      const deadline = nextRunningDeadlineMs(snapshot);
      if (deadline === null) {
        retryCountRef.current = 0;
        return;
      }
      const delay = deadline - Date.now();
      if (delay <= 0) {
        if (retryCountRef.current >= MAX_CONFIRM_ATTEMPTS) {
          retryCountRef.current = 0;
          return;
        }
        retryCountRef.current += 1;
        const backoff = RETRY_BACKOFF_MS[retryCountRef.current - 1] ?? 1000;
        confirmTimerRef.current = setTimeout(() => {
          void confirmWithServer(true);
        }, backoff);
        return;
      }
      retryCountRef.current = 0;
      confirmTimerRef.current = setTimeout(() => {
        void confirmWithServer(false);
      }, delay);
    };
  }, [confirmWithServer]);

  useEffect(() => {
    const handle = runtime.subscribe(productivitySource, { active: false }, () => {
      const snapshot = runtime.getSnapshot(productivitySource);
      if (snapshot.error instanceof UnauthorizedError) {
        unauthorizedRef.current = true;
        clearTimeout(confirmTimerRef.current);
        return;
      }
      if (snapshot.data) {
        // Quando o painel está ativo ou o runtime atualiza, processamos e propagamos para outras abas.
        const isInitial = latestSnapshotRef.current === null;
        processSnapshot(snapshot.data, {
          allowEmit: !isInitial,
          broadcast: isProductivityActiveRef.current,
        });
      }
    });

    const initial = runtime.getSnapshot(productivitySource);
    const seed: ProductivitySnapshot | undefined =
      initial.data ??
      (initialProductivity
        ? {
            ...initialProductivity,
            clockOffsetMs: Date.parse(initialProductivity.serverNow) - Date.now(),
          }
        : undefined);
    if (seed) {
      queueMicrotask(() => processSnapshot(seed, { allowEmit: false, broadcast: false }));
    } else if (!isProductivityActiveRef.current && !nightModeActiveRef.current) {
      // Sem snapshot inicial fora do painel Produtividade: uma única leitura para conhecer contagens em andamento.
      void confirmWithServer(false);
    }

    const unsubscribeSync = subscribeProductivitySync(userId, (snapshot) => {
      processSnapshot(snapshot, { allowEmit: true, broadcast: false });
    });

    const handleVisibility = () => {
      if (
        document.visibilityState === "visible" &&
        !isProductivityActiveRef.current &&
        !nightModeActiveRef.current &&
        !unauthorizedRef.current
      ) {
        retryCountRef.current = 0;
        void confirmWithServer(false);
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      handle.unsubscribe();
      unsubscribeSync();
      document.removeEventListener("visibilitychange", handleVisibility);
      clearTimeout(confirmTimerRef.current);
      inFlightRef.current?.abort();
    };
  }, [confirmWithServer, initialProductivity, processSnapshot, runtime, userId]);

  if (nightModeActive) return null;

  if (takeover) {
    const Alarm = takeover === "eva" ? EvaCompletionAlarm : ScifiCompletionAlarm;
    return noticeKinds.length > 0 ? (
      <Alarm
        kinds={noticeKinds}
        sound={alertsConfig.alertMode === "visual-sound"}
        onOpenPanel={isProductivityActive ? undefined : onOpenProductivity}
        onDismiss={() => setNoticeKinds([])}
      />
    ) : null;
  }

  if (isProductivityActive) return null;

  return (
    <ProductivityGlobalNotice
      kinds={noticeKinds}
      onOpen={onOpenProductivity}
      onDismiss={() => setNoticeKinds([])}
    />
  );
}
