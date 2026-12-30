"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/glass-ui/badge";
import { Card, CardTitle } from "@/components/glass-ui/card";
import { Skeleton } from "@/components/glass-ui/skeleton";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherResponse } from "@/lib/weather/types";

// Coluna do tempo do Hoje (#140): o relógio no vidro forte do kit, e o clima e os outros fusos em cartões
// pequenos.
export function GlassTodayTime({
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
    <div data-testid="today-time" className="glass-time" data-clocks={clocks.length}>
      <Card intensity="strong" data-testid="today-clock-module" className="glass-hero">
        <time dateTime={now ? time : undefined} className="glass-clock">
          {time}
        </time>
        <p className="glass-date">{date}</p>
      </Card>
      {children}
      {clocks.length > 0 && (
        <ul
          aria-label="Relógios de outros fusos"
          data-count={clocks.length}
          className="glass-clocks"
        >
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <Card as="li" key={`${clock.timeZone}-${index}`} className="glass-tile">
                <p className="glass-tile-label">
                  {clock.label ?? formatTimeZoneShortName(clock.timeZone)}
                </p>
                <time dateTime={now ? local : undefined} className="glass-tile-value">
                  {local}
                </time>
              </Card>
            );
          })}
        </ul>
      )}
    </div>
  );
}

// Clima resumido num cartão, com os mesmos dados e avisos da linha das outras identidades.
export function GlassWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  return (
    <Card data-testid="glass-weather" className="glass-tile glass-weather">
      <span className="gl-icon-box">
        <WeatherIcon condition={data.current.condition} className="size-5" />
      </span>
      <div className="glass-weather-now">
        <p className="glass-tile-label">{location.name}</p>
        <span className="glass-tile-value">{data.current.temperature}°</span>
      </div>
      <div className="glass-weather-range">
        <p>
          <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
        </p>
        {state === "stale" && <p data-tone="warn">Desatualizado</p>}
        {state === "error" && <p data-tone="danger">Erro ao atualizar</p>}
      </div>
    </Card>
  );
}

export function GlassCard({
  title,
  count,
  loading = false,
  alarm,
  children,
}: {
  title: string;
  count?: string | null;
  loading?: boolean;
  alarm?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card as="section" aria-label={title} className="glass-block">
      <div className="glass-block-head">
        <CardTitle as="h3">{title}</CardTitle>
        {count && <Badge variant="secondary">{count}</Badge>}
      </div>
      {loading && (
        <div data-testid="glass-loading" className="glass-block-loading">
          <Skeleton style={{ width: "80%" }} />
          <Skeleton style={{ width: "50%" }} />
        </div>
      )}
      {children}
      {alarm}
    </Card>
  );
}

const VARIANTS = { active: "default", idle: "secondary", overdue: "destructive" } as const;

export function GlassTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  return (
    <Badge variant={VARIANTS[tone]} dot={tone === "overdue"} data-testid={`glass-tag-${tone}`}>
      {children}
    </Badge>
  );
}

// Lugar do clima enquanto ele não chega.
export function GlassSkeleton() {
  return (
    <Card data-testid="glass-skeleton" className="glass-tile glass-weather">
      <Skeleton className="glass-skeleton-icon" />
      <div className="glass-block-loading">
        <Skeleton style={{ width: "40%" }} />
        <Skeleton style={{ width: "65%" }} />
      </div>
    </Card>
  );
}
