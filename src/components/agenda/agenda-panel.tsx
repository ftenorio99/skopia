"use client";

import Link from "next/link";
import { useState } from "react";

import { useIsEva } from "@/components/cabine-v2/identity-context";
import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { EvaNumeral } from "@/components/eva/lazy";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  AGENDA_CALENDAR_CLASS,
  AGENDA_CONTROL_CLASS,
  AGENDA_ITEM_CLASS,
  V2_GHOST_LINK_CLASS,
} from "@/lib/cabine-v2/classes";
import {
  currentMonthInSaoPaulo,
  daysWithEvents,
  eventsForDay,
  formatDayHeader,
  formatEventTime,
  formatMonthTitle,
  formatWeekdayLong,
  monthGrid,
  paginateDayEvents,
  shiftMonth,
  todayInSaoPaulo,
  WEEKDAY_HEADERS,
} from "@/lib/agenda/calendar";
import { AgendaFetchError, AgendaUnauthorizedError } from "@/lib/agenda/fetch-agenda";
import { getAgendaSource } from "@/lib/agenda/source";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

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

function Chevron({ direction }: { direction: "left" | "right" }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className="size-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={direction === "left" ? "M15 6l-6 6 6 6" : "M9 6l6 6-6 6"} />
    </svg>
  );
}

function NavButton({
  label,
  direction,
  disabled = false,
  onClick,
}: {
  label: string;
  direction: "left" | "right";
  disabled?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className={AGENDA_CONTROL_CLASS}
    >
      <Chevron direction={direction} />
    </button>
  );
}

// Classes da célula do dia (SPEC-69): selecionado preenchido, hoje com contorno interno e hoje
// selecionado com o preenchimento e um anel interno em --v2-on-accent (forma, não só cor).
function dayCellClass(isSelected: boolean, isToday: boolean): string {
  const base =
    "relative flex h-(--cell) w-full items-center justify-center rounded-v2-control font-mono text-sm tabular-nums ambient:rounded-full focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-v2-focus";
  if (isSelected) {
    return `${base} bg-v2-accent font-semibold text-v2-on-accent ${isToday ? "inset-ring-2 inset-ring-v2-on-accent" : ""}`;
  }
  if (isToday) return `${base} font-semibold text-v2-foreground inset-ring-2 inset-ring-v2-accent`;
  return `${base} text-v2-foreground mouse:hover:bg-v2-surface-raised`;
}

// Painel Agenda (SPEC-14 e SPEC-69): calendário mensal navegável com lista paginada do dia
// selecionado, no Cabine v2 (docs/design.md "Painel Agenda"). Em paisagem, a grade fica à
// esquerda e a coluna do dia à direita (barra do mês, destaque da data, lista e estado); em
// retrato, tudo empilhado. Nada rola, e a expressão da identidade vem só do CSS.
export function AgendaPanel() {
  const eva = useIsEva();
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
  const dayNumber = view.selectedDate.slice(8, 10);
  const page = paginateDayEvents(dayEvents, view.page);
  const monthTitle = formatMonthTitle(view.month);
  const isAtToday = view.month === currentMonth && view.selectedDate === today;
  const selectedIsToday = view.selectedDate === today;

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
    <section
      aria-label="Agenda"
      className={`relative flex h-full flex-col justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Agenda</h2>
      <div
        data-testid="agenda-layout"
        className="mx-auto grid max-h-104 min-h-0 w-full max-w-6xl flex-1 grid-cols-[auto_minmax(0,1fr)] grid-rows-[auto_auto_minmax(0,1fr)_auto] gap-x-4 gap-y-1.5 [container-type:size] [grid-template-areas:'cal_bar'_'cal_day'_'cal_list'_'cal_status'] ambient:gap-x-6 portrait:max-h-160 portrait:grid-cols-1 portrait:grid-rows-[auto_auto_auto_minmax(0,1fr)_auto] portrait:gap-y-2 portrait:[grid-template-areas:'bar'_'cal'_'day'_'list'_'status']"
      >
        <section aria-label="Calendário mensal" className="contents">
          {/* Barra do mês: título e controles, que nunca encolhem (quem cede é o título). */}
          <div
            data-testid="agenda-month-bar"
            className="flex min-h-11 min-w-0 items-center justify-between gap-2 [grid-area:bar] cockpit:border-b cockpit:border-v2-border"
          >
            <h3 className="min-w-0 truncate text-base font-semibold text-v2-foreground precision:tracking-[0.08em] precision:uppercase">
              {monthTitle}
            </h3>
            <div className="flex shrink-0 items-center gap-1">
              <NavButton label="Mês anterior" direction="left" onClick={() => goToMonth(-1)} />
              <button
                type="button"
                disabled={isAtToday}
                onClick={goToToday}
                className={`${AGENDA_CONTROL_CLASS} px-3 text-xs font-semibold`}
              >
                Hoje
              </button>
              <NavButton label="Próximo mês" direction="right" onClick={() => goToMonth(1)} />
            </div>
          </div>

          {/* Grade mensal: células de no mínimo 44 × 44 px (--cell). */}
          <div
            data-testid="agenda-calendar"
            className={`${AGENDA_CALENDAR_CLASS} [grid-area:cal] [--cell:clamp(44px,min(5.5cqw,8.5cqh),56px)] portrait:self-start portrait:[--cell:44px]`}
          >
            <div role="grid" aria-label={monthTitle} className="flex flex-col">
              <div
                role="row"
                className="grid grid-cols-[repeat(7,var(--cell))] portrait:grid-cols-7 precision:mb-0.5 precision:border-b precision:border-v2-border"
              >
                {WEEKDAY_HEADERS.map((weekday) => (
                  <span
                    key={weekday.short}
                    role="columnheader"
                    aria-label={weekday.long}
                    className="flex h-5 items-center justify-center text-[11px] font-semibold tracking-[0.04em] text-v2-muted"
                  >
                    {weekday.short}
                  </span>
                ))}
              </div>

              {weeks.map((week, weekIndex) => (
                <div
                  key={weekIndex}
                  role="row"
                  className="grid grid-cols-[repeat(7,var(--cell))] portrait:grid-cols-7"
                >
                  {week.map((cell, dayIndex) => {
                    if (!cell) {
                      return <div key={dayIndex} aria-hidden="true" className="h-(--cell)" />;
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
                        className={dayCellClass(isSelected, isToday)}
                      >
                        <span className="leading-none">{cell.day}</span>
                        {hasEvent && (
                          <span
                            aria-hidden="true"
                            className={`absolute bottom-1.5 left-1/2 size-1 -translate-x-1/2 rounded-full ${isSelected ? "bg-v2-on-accent" : "bg-v2-accent"}`}
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section aria-label="Eventos do dia selecionado" className="contents">
          {/* Destaque editorial da data selecionada, com a paginação à direita. */}
          <div
            data-testid="agenda-day"
            className="relative flex min-w-0 items-center gap-2.5 [grid-area:day] precision:pl-3"
          >
            <span
              aria-hidden="true"
              className="absolute top-1/2 left-0 hidden h-3/4 w-[3px] -translate-y-1/2 bg-v2-accent precision:block"
            />
            <span className="relative shrink-0">
              <span
                aria-hidden="true"
                className="absolute -top-1.5 left-0 hidden h-0.5 w-8 bg-v2-accent cockpit:block"
              />
              <span
                aria-hidden="true"
                data-testid="agenda-day-number"
                className="block font-v2-display text-[clamp(40px,min(7cqw,14cqh),96px)] leading-none text-v2-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] precision:text-v2-accent portrait:text-[clamp(40px,14cqw,96px)]"
              >
                {eva ? <EvaNumeral text={dayNumber} /> : dayNumber}
              </span>
            </span>
            <div className="flex min-w-0 flex-1 flex-col">
              <p
                className={`truncate text-xs font-semibold tracking-[0.08em] precision:font-mono precision:tracking-[0.12em] precision:uppercase ambient:tracking-[0.2em] ambient:uppercase ${selectedIsToday ? "text-v2-accent" : "text-v2-muted"}`}
              >
                {formatDayHeader(view.selectedDate, today)}
              </p>
              <p className="truncate text-sm text-v2-foreground">
                {formatWeekdayLong(view.selectedDate)}
              </p>
            </div>
            {page.pageCount > 1 && (
              <div className="flex shrink-0 items-center gap-1">
                <NavButton
                  label="Página anterior"
                  direction="left"
                  disabled={page.page === 1}
                  onClick={() => setView({ ...view, page: page.page - 1 })}
                />
                <span className="font-mono text-xs whitespace-nowrap text-v2-muted tabular-nums">
                  {page.page} de {page.pageCount}
                </span>
                <NavButton
                  label="Próxima página"
                  direction="right"
                  disabled={page.page === page.pageCount}
                  onClick={() => setView({ ...view, page: page.page + 1 })}
                />
              </div>
            )}
          </div>

          <div data-testid="agenda-list" className="min-h-0 min-w-0 [grid-area:list]">
            {data && page.items.length === 0 ? (
              <p className="text-sm text-v2-muted">Nenhum evento neste dia.</p>
            ) : (
              <ul className="flex flex-col gap-1">
                {page.items.map((event) => (
                  <li key={event.id} className={AGENDA_ITEM_CLASS}>
                    <span className="w-[5.5rem] shrink-0 font-mono text-xs text-v2-muted tabular-nums">
                      {formatEventTime(event)}
                    </span>
                    <span
                      aria-hidden="true"
                      className="hidden h-4 w-[3px] shrink-0 bg-v2-accent precision:block"
                    />
                    <span
                      className="min-w-0 flex-1 truncate text-sm text-v2-foreground"
                      title={event.title}
                    >
                      {event.title}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        {/* Linha de estado: a mensagem pode quebrar; a ação nunca é cortada. */}
        <div
          data-testid="agenda-footer"
          className="flex min-h-11 min-w-0 flex-wrap items-center gap-x-2 [grid-area:status]"
        >
          <SourceStatus snapshot={snapshot} palette="v2" />
          {failure?.message && (
            <p role="alert" className="min-w-0 text-xs text-v2-danger">
              {failure.message}
            </p>
          )}
          {failure?.action === "login" && (
            <Link href="/login" className={`${V2_GHOST_LINK_CLASS} ml-auto shrink-0`}>
              Entrar
            </Link>
          )}
          {failure?.action === "retry" && (
            <button
              type="button"
              onClick={refresh}
              className={`${V2_GHOST_LINK_CLASS} ml-auto shrink-0 whitespace-nowrap`}
            >
              Tentar de novo
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
