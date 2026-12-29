// Regras puras do bloco "Próximo compromisso" do painel Hoje (SPEC-13).

import {
  eventIncludesDay,
  eventsForDay,
  parseCalendarDate,
  TIME_ZONE,
  todayInSaoPaulo,
} from "@/lib/agenda/calendar";
import type { AgendaEvent } from "@/lib/agenda/types";

export type NextEventResult =
  | {
      kind: "event";
      event: AgendaEvent;
      status: "ongoing" | "upcoming" | "all-day";
      minutesUntil: number | null;
    }
  | {
      kind: "empty";
      reason: "no-events" | "ended";
    };

const SAO_PAULO_MINUTE_FORMAT = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function nowMinutesInSaoPaulo(now: Date): number {
  const parts = Object.fromEntries(
    SAO_PAULO_MINUTE_FORMAT.formatToParts(now).map((part) => [part.type, part.value]),
  );
  return (
    Date.UTC(
      Number(parts.year),
      Number(parts.month) - 1,
      Number(parts.day),
      Number(parts.hour),
      Number(parts.minute),
    ) / 60_000
  );
}

function toWallMinutes(date: string, time: string): number | null {
  const dateMs = parseCalendarDate(date);
  if (dateMs === null) return null;
  const [hourText, minuteText] = time.split(":");
  const hour = Number(hourText);
  const minute = Number(minuteText);
  if (!Number.isInteger(hour) || !Number.isInteger(minute)) return null;
  return dateMs / 60_000 + hour * 60 + minute;
}

function compareText(a: string, b: string): number {
  if (a === b) return 0;
  return a < b ? -1 : 1;
}

function isTimedEvent(event: AgendaEvent): boolean {
  return !event.allDay && Boolean(event.startTime);
}

/**
 * Escolhe o próximo compromisso de hoje em São Paulo:
 * 1. Evento com horário que ainda não terminou (fim > agora), menor início.
 * 2. Primeiro evento de dia inteiro (ou sem `startTime`) na ordem de `eventsForDay`.
 * 3. Vazio (`no-events` ou `ended`).
 */
export function nextEvent(events: AgendaEvent[], now: Date): NextEventResult {
  const today = todayInSaoPaulo(now);
  const todayEvents = events.filter((event) => eventIncludesDay(event, today));
  if (todayEvents.length === 0) {
    return { kind: "empty", reason: "no-events" };
  }

  const nowMin = nowMinutesInSaoPaulo(now);

  const pendingTimed = todayEvents
    .filter(isTimedEvent)
    .flatMap((event) => {
      const startMin = toWallMinutes(event.startDate, event.startTime!);
      const effectiveEndDate = event.endDate < event.startDate ? event.startDate : event.endDate;
      const endMin = toWallMinutes(effectiveEndDate, event.endTime || event.startTime!);
      if (startMin === null || endMin === null || endMin <= nowMin) return [];
      return [{ event, startMin, endMin }];
    })
    .sort(
      (a, b) =>
        a.startMin - b.startMin ||
        a.event.title.localeCompare(b.event.title, "pt-BR") ||
        compareText(a.event.id, b.event.id),
    );

  if (pendingTimed.length > 0) {
    const chosen = pendingTimed[0];
    if (chosen.startMin <= nowMin) {
      return { kind: "event", event: chosen.event, status: "ongoing", minutesUntil: null };
    }
    return {
      kind: "event",
      event: chosen.event,
      status: "upcoming",
      minutesUntil: chosen.startMin - nowMin,
    };
  }

  const allDay = eventsForDay(todayEvents, today).find((event) => !isTimedEvent(event));
  if (allDay) {
    return { kind: "event", event: allDay, status: "all-day", minutesUntil: null };
  }

  return { kind: "empty", reason: "ended" };
}

/** Texto da situação do compromisso (`Em andamento`, `Em N min`, `Em NhMM`, ou `null`). */
export function formatEventStatus(result: NextEventResult): string | null {
  if (result.kind === "empty" || result.status === "all-day") return null;
  if (result.status === "ongoing") return "Em andamento";
  const minutes = result.minutesUntil ?? 0;
  if (minutes < 60) return `Em ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  const rem = minutes % 60;
  return `Em ${hours}h${String(rem).padStart(2, "0")}`;
}

/**
 * Minutos até o próximo compromisso de hoje, com horário, que ainda não começou (SPEC-93, selo
 * da Agenda no trilho). `null` quando não há nenhum.
 */
export function minutesUntilNextStart(events: AgendaEvent[], now: Date): number | null {
  const today = todayInSaoPaulo(now);
  const nowMin = nowMinutesInSaoPaulo(now);
  let best: number | null = null;
  for (const event of events) {
    if (!isTimedEvent(event) || event.startDate !== today) continue;
    const startMin = toWallMinutes(event.startDate, event.startTime!);
    if (startMin === null || startMin <= nowMin) continue;
    const minutes = startMin - nowMin;
    if (best === null || minutes < best) best = minutes;
  }
  return best;
}

const MINUTE_MS = 60_000;

/**
 * Compromisso com horário que começa neste minuto (SPEC-122, alarme da identidade Evangelion), com
 * o instante do início. Com mais de um, vale o mesmo desempate do cartão: título e `id`.
 */
export function startingEvent(
  events: AgendaEvent[],
  now: Date,
): { event: AgendaEvent; startsAt: number } | null {
  const nowMin = nowMinutesInSaoPaulo(now);
  const [event] = events
    .filter(
      (item) => isTimedEvent(item) && toWallMinutes(item.startDate, item.startTime!) === nowMin,
    )
    .sort((a, b) => a.title.localeCompare(b.title, "pt-BR") || compareText(a.id, b.id));
  if (!event) return null;
  return { event, startsAt: Math.floor(now.getTime() / MINUTE_MS) * MINUTE_MS };
}
