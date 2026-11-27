"use client";

import { useEffect, useState } from "react";

import {
  formatClockTime,
  formatTimeZoneShortName,
  formatTodayDate,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { WeatherSummary } from "../weather/weather-summary";
import { DayTasksCard } from "./day-tasks-card";
import { NextEventCard } from "./next-event-card";

export type TodayPanelProps = {
  clocks: ClockConfig[];
  weatherLocation: WeatherLocation | null;
};

// Painel Hoje (SPEC-12, SPEC-13 e SPEC-24): relógio principal, clima resumido, relógios
// secundários, próximo compromisso e tarefas do dia.
export function TodayPanel({ clocks, weatherLocation }: TodayPanelProps) {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;

    function syncAndSchedule() {
      const current = new Date();
      setNow(current);
      const msToNextMinute = 60_000 - (current.getSeconds() * 1000 + current.getMilliseconds());
      timer = setTimeout(syncAndSchedule, msToNextMinute);
    }

    syncAndSchedule();
    return () => {
      if (timer !== undefined) clearTimeout(timer);
    };
  }, []);

  const mainTime = now ? formatClockTime(now) : "--:--";
  const todayDate = now ? formatTodayDate(now) : "\u00A0";

  return (
    <section
      aria-label="Hoje"
      className="relative flex h-full flex-col items-center justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
    >
      <h2 className="sr-only">Hoje</h2>
      <div className="flex w-full max-w-2xl flex-col items-center gap-0">
        <div className="flex flex-col items-center gap-1 text-center">
          <time
            dateTime={now ? mainTime : undefined}
            className="font-mono text-[4rem] leading-none font-semibold tracking-tight text-foreground tabular-nums"
          >
            {mainTime}
          </time>
          <p className="text-base text-muted-foreground">{todayDate}</p>
          <WeatherSummary location={weatherLocation} />
        </div>

        {clocks.length > 0 && (
          <ul
            aria-label="Relógios de outros fusos"
            className="flex w-full flex-wrap justify-center gap-2"
          >
            {clocks.map((clock, index) => {
              const label = clock.label ?? formatTimeZoneShortName(clock.timeZone);
              const time = now ? formatClockTime(now, clock.timeZone) : "--:--";
              return (
                <li
                  key={`${clock.timeZone}-${index}`}
                  className="flex min-w-28 max-w-40 flex-1 flex-col items-center gap-0.5 rounded-card border border-border bg-card px-3 py-1.5 text-center"
                >
                  <span className="w-full truncate text-xs tracking-[0.08em] text-muted-foreground uppercase">
                    {label}
                  </span>
                  <time
                    dateTime={now ? time : undefined}
                    className="font-mono text-2xl leading-tight font-semibold text-foreground tabular-nums"
                  >
                    {time}
                  </time>
                </li>
              );
            })}
          </ul>
        )}

        <div className="grid w-full grid-cols-2 gap-1 portrait:grid-cols-1">
          <NextEventCard now={now} />
          <DayTasksCard now={now} />
        </div>
      </div>
    </section>
  );
}
