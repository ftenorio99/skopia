"use client";

import Link from "next/link";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { describeAgendaFailure } from "@/components/agenda/agenda-panel";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { currentMonthInSaoPaulo, formatEventTime } from "@/lib/agenda/calendar";
import { getAgendaSource } from "@/lib/agenda/source";
import { formatEventStatus, nextEvent } from "@/lib/today/next-event";

export function NextEventCard({ now }: { now: Date | null }) {
  const month = currentMonthInSaoPaulo(now ?? new Date());
  const { refresh, ...snapshot } = useSource(getAgendaSource(month));
  const { data, error } = snapshot;

  const failure = error ? describeAgendaFailure(error) : null;
  const result = now && data ? nextEvent(data.events, now) : null;
  const statusText = result ? formatEventStatus(result) : null;

  return (
    <section
      aria-label="Próximo compromisso"
      className="flex min-w-0 flex-col justify-between gap-1 rounded-card border border-border bg-card px-3.5 py-2"
    >
      <h3 className="text-xs tracking-[0.08em] text-muted-foreground uppercase">
        Próximo compromisso
      </h3>

      {result?.kind === "empty" && (
        <p className="text-sm text-muted-foreground">
          {result.reason === "no-events" ? "Sem eventos hoje." : "Agenda encerrada por hoje."}
        </p>
      )}

      {result?.kind === "event" && (
        <div className="min-w-0">
          <p className="truncate text-sm text-foreground" title={result.event.title}>
            {result.event.title}
          </p>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-muted-foreground tabular-nums">
              {formatEventTime(
                result.status === "all-day" ? { ...result.event, allDay: true } : result.event,
              )}
            </span>
            {statusText && (
              <span
                className={
                  result.status === "ongoing" ? "font-medium text-accent" : "text-muted-foreground"
                }
              >
                {statusText}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <SourceStatus snapshot={snapshot} />
        {failure && (
          <div className="flex min-w-0 items-center gap-2">
            {failure.message && (
              <p role="alert" className="min-w-0 text-xs text-destructive">
                {failure.message}
              </p>
            )}
            {failure.action === "login" && (
              <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>
    </section>
  );
}
