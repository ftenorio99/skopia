"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/scificn/badge";
import { Panel, PanelContent, PanelHeader, PanelTitle } from "@/components/scificn/panel";
import { Skeleton } from "@/components/scificn/skeleton";
import { StatCard } from "@/components/scificn/stat-card";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherResponse } from "@/lib/weather/types";

// Coluna do tempo do Hoje (#130): o relógio no Panel com linhas de varredura, tremulando a cada 8 s,
// e o clima e os outros fusos em Stat Cards.
export function ScifiTodayTime({
  now,
  time,
  date,
  clocks,
  children,
}: {
  now: Date | null;
  time: string;
  date: string;
  clocks: readonly ClockConfig[];
  // Clima resumido, que tem os próprios estados.
  children: ReactNode;
}) {
  return (
    <div data-testid="today-time" className="scifi-time">
      <Panel notch="lg" scanlines data-testid="today-clock-module">
        <PanelHeader>
          <PanelTitle as="p">{date}</PanelTitle>
        </PanelHeader>
        <div className="scifi-clock">
          <time dateTime={now ? time : undefined} className="scifi-digits sf-flicker">
            {time}
          </time>
        </div>
      </Panel>
      {children}
      {clocks.length > 0 && (
        <ul
          aria-label="Relógios de outros fusos"
          data-count={clocks.length}
          className="scifi-clocks"
        >
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <li key={`${clock.timeZone}-${index}`} className="min-w-0">
                <StatCard
                  label={clock.label ?? formatTimeZoneShortName(clock.timeZone)}
                  value={<time dateTime={now ? local : undefined}>{local}</time>}
                />
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Clima resumido num Stat Card, com os mesmos dados e avisos da linha das outras identidades.
export function ScifiWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  const variant = state === "error" ? "CRITICAL" : state === "stale" ? "WARNING" : "ACTIVE";
  return (
    <StatCard
      data-testid="scifi-weather"
      variant={variant}
      label={location.name}
      value={
        <>
          <WeatherIcon condition={data.current.condition} className="size-5.5 shrink-0" />
          {data.current.temperature}°
        </>
      }
      delta={
        <>
          <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
          {state === "stale" && <span> Desatualizado</span>}
          {state === "error" && <span> Erro ao atualizar</span>}
        </>
      }
    />
  );
}

// Cartão do Hoje no Panel do kit. `cursor` põe o cursor do terminal no fim do conteúdo.
export function ScifiCard({
  title,
  count,
  loading = false,
  cursor = false,
  alarm,
  children,
}: {
  title: string;
  count?: string | null;
  loading?: boolean;
  cursor?: boolean;
  alarm?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Panel as="section" aria-label={title} className="min-w-0">
      <PanelHeader>
        <PanelTitle>{title}</PanelTitle>
        {count && <Badge symbol={false}>{count}</Badge>}
      </PanelHeader>
      <PanelContent className="flex flex-col gap-1.5">
        {loading && <Skeleton className="h-10" />}
        {children}
        {cursor && (
          <p aria-hidden="true" data-testid="scifi-cursor" className="scifi-cursor">
            &gt;
            <span className="sf-blink" />
          </p>
        )}
      </PanelContent>
      {alarm}
    </Panel>
  );
}

export function ScifiTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  if (tone === "overdue") {
    return (
      <Badge variant="CRITICAL" pulse>
        {children}
      </Badge>
    );
  }
  return (
    <Badge variant={tone === "active" ? "ACTIVE" : "OFFLINE"} symbol={false}>
      {children}
    </Badge>
  );
}
