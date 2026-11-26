"use client";

import Link from "next/link";
import { useState } from "react";
import type { ReactNode } from "react";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  currentMonthInSaoPaulo,
  daysWithEvents,
  eventsForDay,
  formatDayHeader,
  formatEventTime,
  formatMonthTitle,
  monthGrid,
  paginateDayEvents,
  shiftMonth,
  todayInSaoPaulo,
} from "@/lib/agenda/calendar";
import { AgendaFetchError, AgendaUnauthorizedError } from "@/lib/agenda/fetch-agenda";
import { getAgendaSource } from "@/lib/agenda/source";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

const WEEKDAYS = ["D", "S", "T", "Q", "Q", "S", "S"];

export type AgendaFailure = { message: string | null; action: "login" | "retry" | null };

const FETCH_FAILURES: Record<string, AgendaFailure> = {
  not_configured: { message: "Kairo não configurado.", action: "retry" },
  rate_limited: { message: "Limite do kairo atingido.", action: null },
  unavailable: { message: "O kairo não respondeu.", action: "retry" },
  invalid_response: { message: "Resposta inesperada do kairo.", action: "retry" },
};

export function describeAgendaFailure(error: Error): AgendaFailure {
  if (error instanceof UnauthorizedError) {
    return error instanceof AgendaUnauthorizedError && error.origin === "integration"
      ? { message: "Token do kairo recusado.", action: "retry" }
      : { message: "Sessão encerrada.", action: "login" };
  }
  const known = error instanceof AgendaFetchError ? FETCH_FAILURES[error.code] : undefined;
  return known ?? { message: null, action: "retry" };
}

const NAV_BUTTON =
  "inline-flex h-9 min-w-9 items-center justify-center rounded-base px-2 text-lg text-muted-foreground hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50";

function NavButton({
  label,
  disabled = false,
  onClick,
  children,
}: {
  label: string;
  disabled?: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={NAV_BUTTON}
    >
      <span aria-hidden="true">{children}</span>
    </button>
  );
}

// Painel Agenda (SPEC-14): calendário mensal navegável com lista paginada do dia selecionado,
// cabendo em 667 x 375 px sem rolagem interna.
export function AgendaPanel() {
  const now = new Date();
  const today = todayInSaoPaulo(now);
  const currentMonth = currentMonthInSaoPaulo(now);

  const [view, setView] = useState<{ month: string; selectedDate: string; page: number }>(() => ({
    month: currentMonth,
    selectedDate: today,
    page: 1,
  }));

  const source = getAgendaSource(view.month);
  const { refresh, ...snapshot } = useSource(source);
  const { data, error } = snapshot;

  const events = data?.events ?? [];
  const weeks = monthGrid(view.month);
  const markedDays = daysWithEvents(events, view.month);
  const dayEvents = eventsForDay(events, view.selectedDate);
  const page = paginateDayEvents(dayEvents, view.page);
  const monthTitle = formatMonthTitle(view.month);
  const isAtToday = view.month === currentMonth && view.selectedDate === today;

  const failure = error ? describeAgendaFailure(error) : null;

  function goToMonth(delta: number) {
    const nextMonth = shiftMonth(view.month, delta);
    setView({
      month: nextMonth,
      selectedDate: nextMonth === currentMonth ? today : `${nextMonth}-01`,
      page: 1,
    });
  }

  function goToToday() {
    setView({
      month: currentMonth,
      selectedDate: today,
      page: 1,
    });
  }

  return (
    <div className="relative flex h-full flex-col justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]">
      <h2 className="sr-only">Agenda</h2>
      <div className="mx-auto flex h-full max-h-120 w-full max-w-2xl flex-col gap-1">
        <div className="grid min-h-0 flex-1 grid-cols-[auto_1fr] items-start gap-4 portrait:grid-cols-1 portrait:gap-3">
          {/* Coluna esquerda: cabeçalho do mês e grade mensal */}
          <section aria-label="Calendário mensal" className="flex flex-col gap-1">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-foreground">{monthTitle}</h3>
              <div className="flex items-center gap-0.5">
                <NavButton label="Mês anterior" onClick={() => goToMonth(-1)}>
                  ‹
                </NavButton>
                <button
                  type="button"
                  disabled={isAtToday}
                  onClick={goToToday}
                  className="inline-flex h-9 items-center justify-center rounded-base px-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring disabled:cursor-not-allowed disabled:opacity-50"
                >
                  Hoje
                </button>
                <NavButton label="Próximo mês" onClick={() => goToMonth(1)}>
                  ›
                </NavButton>
              </div>
            </div>

            <div role="grid" aria-label={monthTitle} className="flex flex-col gap-0.5">
              <div role="row" className="grid grid-cols-7 gap-0.5 text-center">
                {WEEKDAYS.map((weekday, index) => (
                  <span
                    key={index}
                    role="columnheader"
                    className="flex h-5 w-9 items-center justify-center text-xs font-semibold text-muted-foreground"
                  >
                    {weekday}
                  </span>
                ))}
              </div>

              {weeks.map((week, weekIndex) => (
                <div key={weekIndex} role="row" className="grid grid-cols-7 gap-0.5">
                  {week.map((cell, dayIndex) => {
                    if (!cell) {
                      return <div key={dayIndex} aria-hidden="true" className="h-8 w-9" />;
                    }
                    const isSelected = cell.date === view.selectedDate;
                    const isToday = cell.date === today;
                    const hasEvent = markedDays.has(cell.date);
                    return (
                      <button
                        key={cell.date}
                        type="button"
                        aria-pressed={isSelected}
                        aria-current={isToday ? "date" : undefined}
                        aria-label={`${cell.day} de ${monthTitle}${hasEvent ? ", tem evento" : ""}`}
                        data-date={cell.date}
                        data-has-event={hasEvent ? "true" : undefined}
                        onClick={() => setView({ ...view, selectedDate: cell.date, page: 1 })}
                        className={`relative flex h-8 w-9 flex-col items-center justify-center rounded-base font-mono text-sm tabular-nums focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring ${
                          isSelected
                            ? "border border-accent bg-muted font-semibold text-accent"
                            : isToday
                              ? "border border-border font-semibold text-foreground hover:bg-muted/60"
                              : "text-foreground hover:bg-muted/60"
                        }`}
                      >
                        <span className="leading-none">{cell.day}</span>
                        {hasEvent && (
                          <span
                            aria-hidden="true"
                            className={`mt-0.5 size-1 rounded-full ${isSelected ? "bg-foreground" : "bg-accent"}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </section>

          {/* Coluna direita: eventos do dia selecionado */}
          <section
            aria-label="Eventos do dia selecionado"
            className="flex min-h-0 min-w-0 flex-col gap-2"
          >
            <div className="flex min-h-9 items-center justify-between gap-2 border-b border-border pb-1">
              <p className="text-sm font-semibold text-foreground">
                {formatDayHeader(view.selectedDate, today)}
              </p>
              {page.pageCount > 1 && (
                <div className="flex shrink-0 items-center">
                  <NavButton
                    label="Página anterior"
                    disabled={page.page === 1}
                    onClick={() => setView({ ...view, page: page.page - 1 })}
                  >
                    ‹
                  </NavButton>
                  <span className="font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                    {page.page} de {page.pageCount}
                  </span>
                  <NavButton
                    label="Próxima página"
                    disabled={page.page === page.pageCount}
                    onClick={() => setView({ ...view, page: page.page + 1 })}
                  >
                    ›
                  </NavButton>
                </div>
              )}
            </div>

            {data && page.items.length === 0 ? (
              <p className="text-sm text-muted-foreground">Nenhum evento neste dia.</p>
            ) : (
              <ul className="flex flex-col gap-2">
                {page.items.map((event) => (
                  <li
                    key={event.id}
                    className="flex flex-col gap-0.5 rounded-base border border-border bg-card px-3 py-1.5"
                  >
                    <span className="font-mono text-xs text-muted-foreground tabular-nums">
                      {formatEventTime(event)}
                    </span>
                    <span className="truncate text-sm text-foreground">{event.title}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Rodapé */}
        <div
          data-testid="agenda-footer"
          className="flex min-h-9 items-center gap-2 portrait:flex-wrap"
        >
          <div className="ml-auto flex min-w-0 items-center gap-2 portrait:flex-wrap portrait:justify-end">
            <SourceStatus snapshot={snapshot} />
            {failure?.message && (
              <p role="alert" className="min-w-0 text-sm text-destructive">
                {failure.message}
              </p>
            )}
            {failure?.action === "login" && (
              <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
                Entrar
              </Link>
            )}
            {failure?.action === "retry" && (
              <button
                type="button"
                onClick={refresh}
                className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
              >
                Tentar de novo
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
