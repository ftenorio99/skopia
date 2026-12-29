"use client";

import { useEffect, useState } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { EvaTodayTime } from "@/components/eva/lazy";
import { ScifiTodayTime } from "@/components/scifi/lazy";
import { TODAY_COMPLEMENT_CLASS } from "@/lib/cabine-v2/classes";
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

// Painel Hoje (SPEC-12, SPEC-13, SPEC-24 e SPEC-65): relógio principal, clima resumido, relógios
// secundários, próximo compromisso e tarefas do dia.
export function TodayPanel({ clocks, weatherLocation }: TodayPanelProps) {
  const [now, setNow] = useState<Date | null>(null);
  const eva = useIsEva();
  const scifi = useIsScifi();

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
  const [hours, minutes] = mainTime.split(":");
  const todayDate = now ? formatTodayDate(now) : "\u00A0";

  // Cabine v2 (SPEC-65, docs/design.md "Painel Hoje"): coluna do tempo e área complementar lado
  // a lado em paisagem e empilhadas em retrato. O relógio acompanha a área do painel (`cqw` e
  // `cqh` do contêiner), entre 88 e 192 px. A expressão da identidade vem só do CSS.
  return (
    <section
      aria-label="Hoje"
      className={`relative flex h-full flex-col overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Hoje</h2>
      <div className="mx-auto grid min-h-0 w-full max-w-6xl flex-1 grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)] gap-4 [container-type:size] ambient:gap-6 portrait:grid-cols-1 portrait:grid-rows-[auto_minmax(0,1fr)]">
        {eva ? (
          <EvaTodayTime now={now} time={mainTime} date={todayDate} clocks={clocks}>
            <WeatherSummary location={weatherLocation} />
          </EvaTodayTime>
        ) : scifi ? (
          <ScifiTodayTime now={now} time={mainTime} date={todayDate} clocks={clocks}>
            <WeatherSummary location={weatherLocation} />
          </ScifiTodayTime>
        ) : (
          <div
            data-testid="today-time"
            className="flex min-h-0 min-w-0 flex-col justify-center gap-2 ambient:gap-3"
          >
            <div
              data-testid="today-clock-module"
              className="relative flex min-w-0 flex-col gap-1 precision:rounded-v2-card precision:border precision:border-v2-border precision:bg-v2-surface precision:px-4 precision:py-2"
            >
              <span
                aria-hidden="true"
                className="hidden h-0.5 w-8 bg-v2-accent cockpit:mb-1 cockpit:block"
              />
              <span
                aria-hidden="true"
                className="absolute top-1/2 left-0 hidden h-1/2 w-[3px] -translate-y-1/2 bg-v2-accent precision:block"
              />
              <time
                dateTime={now ? mainTime : undefined}
                className="block font-v2-display text-[clamp(88px,min(15.5cqw,32cqh),192px)] leading-none whitespace-nowrap text-v2-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] relay:relay-visor relay:w-fit portrait:text-[clamp(88px,min(28cqw,32cqh),192px)]"
              >
                {hours}
                <span className="precision:text-v2-accent">:</span>
                {minutes}
              </time>
              <p className="text-base text-v2-muted first-letter:uppercase precision:order-first precision:text-sm precision:font-mono precision:font-semibold precision:tracking-[0.12em] precision:uppercase ambient:tracking-[0.2em] ambient:uppercase precision:@max-[40rem]:tracking-[0.02em] ambient:@max-[40rem]:tracking-[0.08em]">
                {todayDate}
              </p>
            </div>
            <WeatherSummary location={weatherLocation} />

            {clocks.length > 0 && (
              <ul
                aria-label="Relógios de outros fusos"
                className="grid w-full grid-cols-2 gap-2 portrait:grid-cols-[repeat(auto-fit,minmax(140px,1fr))]"
              >
                {clocks.map((clock, index) => {
                  const label = clock.label ?? formatTimeZoneShortName(clock.timeZone);
                  const time = now ? formatClockTime(now, clock.timeZone) : "--:--";
                  return (
                    <li
                      key={`${clock.timeZone}-${index}`}
                      className="flex min-w-0 flex-col gap-0.5 py-1 precision:rounded-v2-control precision:border precision:border-v2-border precision:px-3 cockpit:rounded-v2-control cockpit:bg-v2-surface cockpit:px-3"
                    >
                      <span className="w-full truncate text-xs font-semibold tracking-[0.08em] text-v2-muted uppercase">
                        {label}
                      </span>
                      <time
                        dateTime={now ? time : undefined}
                        className="font-mono text-xl leading-tight font-semibold text-v2-foreground tabular-nums"
                      >
                        {time}
                      </time>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <div data-testid="today-complement" className={TODAY_COMPLEMENT_CLASS}>
          <NextEventCard now={now} />
          <DayTasksCard now={now} />
        </div>
      </div>
    </section>
  );
}
