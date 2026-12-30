"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/neobrutalism/badge";
import { Card, CardTitle } from "@/components/neobrutalism/card";
import { Skeleton } from "@/components/neobrutalism/skeleton";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherResponse } from "@/lib/weather/types";

import { NeobrutalDigits } from "./digits";

// Coluna do tempo do Hoje (#154): o relógio no cartão pintado com a cor do tema, e o clima e os outros fusos em
// cartões pequenos.
export function NeobrutalTodayTime({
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
    <div data-testid="today-time" className="neobrutal-time" data-clocks={clocks.length}>
      <Card fill data-testid="today-clock-module" className="neobrutal-hero">
        <time dateTime={now ? time : undefined} className="neobrutal-clock">
          <NeobrutalDigits text={time} />
        </time>
        <p className="neobrutal-date">{date}</p>
      </Card>
      {children}
      {clocks.length > 0 && (
        <ul
          aria-label="Relógios de outros fusos"
          data-count={clocks.length}
          className="neobrutal-clocks"
        >
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <Card as="li" key={`${clock.timeZone}-${index}`} className="neobrutal-tile">
                <p className="neobrutal-tile-label">
                  {clock.label ?? formatTimeZoneShortName(clock.timeZone)}
                </p>
                <time dateTime={now ? local : undefined} className="neobrutal-tile-value">
                  <NeobrutalDigits text={local} />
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
export function NeobrutalWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  return (
    <Card data-testid="neobrutal-weather" className="neobrutal-tile neobrutal-weather">
      <span className="neobrutal-icon-box">
        <WeatherIcon condition={data.current.condition} className="size-5" />
      </span>
      <div className="neobrutal-weather-now">
        <p className="neobrutal-tile-label">{location.name}</p>
        <span className="neobrutal-tile-value">{data.current.temperature}°</span>
      </div>
      <div className="neobrutal-weather-range">
        <p>
          <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
        </p>
        {state === "stale" && <p data-tone="warn">Desatualizado</p>}
        {state === "error" && <p data-tone="danger">Erro ao atualizar</p>}
      </div>
    </Card>
  );
}

export function NeobrutalCard({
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
    <Card as="section" aria-label={title} className="neobrutal-block">
      <div className="neobrutal-block-head">
        <CardTitle as="h3">{title}</CardTitle>
        {count && <Badge>{count}</Badge>}
      </div>
      {loading && (
        <div data-testid="neobrutal-loading" className="neobrutal-block-loading">
          <Skeleton style={{ width: "80%" }} />
          <Skeleton style={{ width: "50%" }} />
        </div>
      )}
      {children}
      {alarm}
    </Card>
  );
}

const VARIANTS = { active: "default", idle: "default", overdue: "danger" } as const;

export function NeobrutalTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  return (
    <Badge variant={VARIANTS[tone]} data-testid={`neobrutal-tag-${tone}`}>
      {children}
    </Badge>
  );
}

// Lugar do clima enquanto ele não chega.
export function NeobrutalSkeleton() {
  return (
    <Card data-testid="neobrutal-skeleton" className="neobrutal-tile neobrutal-weather">
      <Skeleton className="neobrutal-skeleton-icon" />
      <div className="neobrutal-block-loading">
        <Skeleton style={{ width: "40%" }} />
        <Skeleton style={{ width: "65%" }} />
      </div>
    </Card>
  );
}
