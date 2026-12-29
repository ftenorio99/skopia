"use client";

import { useEffect, useMemo, useState } from "react";

import { usePanelScope } from "@/components/runtime/panel-scope";
import type { AgendaEvent } from "@/lib/agenda/types";
import { startingEvent } from "@/lib/today/next-event";

export const EVENT_ALARM_MS = 15_000;

export type EventAlarmProps = { events: AgendaEvent[] | undefined; now: Date | null };

// Compromisso começando, nas identidades com alarme (SPEC-122, #130): do início do compromisso até
// 15 s depois, só no painel à vista e fora do modo noturno. `null` com o alarme apagado.
export function useEventAlarm({ events, now }: EventAlarmProps) {
  const scope = usePanelScope();
  const visible = scope === null || (scope.current && scope.nightModeActive !== true);
  const starting = useMemo(
    () => (events && now ? startingEvent(events, now) : null),
    [events, now],
  );
  const key = starting ? `${starting.event.id}:${starting.startsAt}` : null;
  const [doneKey, setDoneKey] = useState<string | null>(null);

  const startsAt = starting?.startsAt ?? null;
  useEffect(() => {
    if (key === null || startsAt === null) return;
    const left = startsAt + EVENT_ALARM_MS - Date.now();
    const timer = setTimeout(() => setDoneKey(key), Math.max(0, left));
    return () => clearTimeout(timer);
  }, [key, startsAt]);

  const active =
    visible &&
    starting !== null &&
    now !== null &&
    key !== doneKey &&
    now.getTime() < starting.startsAt + EVENT_ALARM_MS;

  return active ? { key: key!, title: starting.event.title } : null;
}
