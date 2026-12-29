"use client";

import { Alert, AlertDescription, AlertTitle } from "@/components/scificn/alert";
import { useEventAlarm, type EventAlarmProps } from "@/components/today/use-event-alarm";

// Compromisso começando (#130): o Alert do kit cobre o cartão por 15 s, pulsando. Sem som: o kit não
// tem.
export function ScifiEventAlarm(props: EventAlarmProps) {
  const alarm = useEventAlarm(props);
  if (!alarm) return null;
  return (
    <Alert className="sf-event-alarm sf-pulse-inset">
      <AlertTitle>Compromisso começando</AlertTitle>
      <AlertDescription className="line-clamp-2 font-sans text-[15px] leading-5 font-semibold text-v2-foreground">
        {alarm.title}
      </AlertDescription>
    </Alert>
  );
}
