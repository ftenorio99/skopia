"use client";

import { useEffect, useMemo, useState } from "react";

import { useIdentity } from "@/components/cabine-v2/identity-context";
import { EvaAlertFlash } from "@/components/evangelion/alert-flash";
import { playSfx } from "@/components/evangelion/sfx";
import { usePanelScope } from "@/components/runtime/panel-scope";
import type { AgendaEvent } from "@/lib/agenda/types";
import { claimAlertEmission } from "@/lib/productivity/alert-dedupe";
import { startingEvent } from "@/lib/today/next-event";

import "./eva.css";
import { EVENT_KANJI } from "./labels";

export const EVENT_ALARM_MS = 15_000;

// Compromisso começando (SPEC-122): o Alert Flash cobre o cartão do início do compromisso até 15 s
// depois, com o título correndo. Só no painel à vista e fora do modo noturno; o som, uma vez por
// compromisso entre as abas, com a preferência "Visual e som".
export function EvaEventAlarm({
  events,
  now,
}: {
  events: AgendaEvent[] | undefined;
  now: Date | null;
}) {
  const { alertSound, userId } = useIdentity();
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

  useEffect(() => {
    if (!active || !alertSound || key === null || document.hidden) return;
    void claimAlertEmission({ userId, eventId: `${userId}:agenda:${key}` }).then((claimed) =>
      claimed ? playSfx("alert") : false,
    );
  }, [active, alertSound, key, userId]);

  if (!active) return null;
  return (
    <EvaAlertFlash
      contained
      variant="alert"
      word={starting.event.title}
      jp={EVENT_KANJI}
      tag="COMPROMISSO"
      className="eva-event-alarm"
    />
  );
}
