"use client";

import Link from "next/link";

import { describeAgendaFailure } from "@/components/agenda/agenda-panel";
import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { EvaEventAlarm } from "@/components/eva/lazy";
import { ScifiBadge, ScifiCard, ScifiEventAlarm, ScifiSkeleton } from "@/components/scifi/lazy";
import { currentMonthInSaoPaulo, formatEventTime } from "@/lib/agenda/calendar";
import { getAgendaSource } from "@/lib/agenda/source";
import {
  TODAY_CARD_CLASS,
  TODAY_CARD_HEADER_CLASS,
  TODAY_CARD_TITLE_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import { formatEventStatus, nextEvent } from "@/lib/today/next-event";

export function NextEventCard({ now }: { now: Date | null }) {
  const month = currentMonthInSaoPaulo(now ?? new Date());
  const { refresh, ...snapshot } = useSource(getAgendaSource(month));
  const { data, error } = snapshot;
  const eva = useIsEva();
  const scifi = useIsScifi();

  const failure = error ? describeAgendaFailure(error) : null;
  const result = now && data ? nextEvent(data.events, now) : null;
  const statusText = result ? formatEventStatus(result) : null;

  const body = (
    <>
      {result?.kind === "empty" && (
        <p className="text-sm text-v2-muted">
          {result.reason === "no-events" ? "Sem eventos hoje." : "Agenda encerrada por hoje."}
        </p>
      )}

      {result?.kind === "event" && (
        <div className="min-w-0">
          <p className="truncate text-sm text-v2-foreground" title={result.event.title}>
            {result.event.title}
          </p>
          <div className="flex items-center gap-2 text-xs">
            <span className="font-mono text-v2-muted tabular-nums">
              {formatEventTime(
                result.status === "all-day" ? { ...result.event, allDay: true } : result.event,
              )}
            </span>
            {statusText && scifi && (
              <ScifiBadge
                variant={result.status === "ongoing" ? "ACTIVE" : "OFFLINE"}
                symbol={false}
              >
                {statusText}
              </ScifiBadge>
            )}
            {statusText && !scifi && (
              <span
                className={
                  eva
                    ? "eu-badge"
                    : result.status === "ongoing"
                      ? "font-medium text-v2-accent"
                      : "text-v2-muted"
                }
                data-variant={eva && result.status === "ongoing" ? "mint" : undefined}
              >
                {statusText}
              </span>
            )}
          </div>
        </div>
      )}

      <div className="flex min-h-6 flex-wrap items-center justify-between gap-2">
        <SourceStatus snapshot={snapshot} palette="v2" />
        {failure && (
          <div className="flex min-w-0 items-center gap-2">
            {failure.message && (
              <p role="alert" className="min-w-0 text-xs text-v2-danger">
                {failure.message}
              </p>
            )}
            {failure.action === "login" && (
              <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        )}
      </div>
    </>
  );

  if (scifi) {
    return (
      <ScifiCard
        title="Próximo compromisso"
        alarm={<ScifiEventAlarm events={data?.events} now={now} />}
      >
        {!data && !error && <ScifiSkeleton className="h-10" />}
        {body}
      </ScifiCard>
    );
  }

  return (
    <section aria-label="Próximo compromisso" className={eva ? "eva-card" : TODAY_CARD_CLASS}>
      <div className={eva ? "eva-card-head" : TODAY_CARD_HEADER_CLASS}>
        <h3 className={eva ? "eva-card-title" : TODAY_CARD_TITLE_CLASS}>Próximo compromisso</h3>
      </div>

      {body}
      {eva && <EvaEventAlarm events={data?.events} now={now} />}
    </section>
  );
}
