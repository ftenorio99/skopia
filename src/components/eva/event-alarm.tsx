"use client";

import { useEffect } from "react";

import { useIdentity } from "@/components/cabine-v2/identity-context";
import { EvaAlertFlash } from "@/components/evangelion/alert-flash";
import { playSfx } from "@/components/evangelion/sfx";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";
import { claimAlertEmission } from "@/lib/productivity/alert-dedupe";

import "./eva.css";
import { EVENT_KANJI } from "./labels";

// Compromisso começando (SPEC-122): o Alert Flash cobre o cartão, com o título correndo. O som toca
// uma vez por compromisso entre as abas, com a preferência "Visual e som".
export function EvaEventAlarm(props: EventAlarmProps) {
  const { alertSound, userId } = useIdentity();
  const alarm = useEventAlarm(props);
  const key = alarm?.key ?? null;

  useEffect(() => {
    if (key === null || !alertSound || document.hidden) return;
    void claimAlertEmission({ userId, eventId: `${userId}:agenda:${key}` }).then((claimed) =>
      claimed ? playSfx("alert") : false,
    );
  }, [alertSound, key, userId]);

  if (!alarm) return null;
  return (
    <EvaAlertFlash
      contained
      variant="alert"
      word={alarm.title}
      jp={EVENT_KANJI}
      tag="COMPROMISSO"
      className="eva-event-alarm"
    />
  );
}
