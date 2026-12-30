"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/sketchbook-ui/badge";
import { Card, CardTitle } from "@/components/sketchbook-ui/card";
import { Skeleton } from "@/components/sketchbook-ui/skeleton";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherResponse } from "@/lib/weather/types";

import { SketchDigits } from "./digits";

// Coluna do tempo do Hoje (#164): o relógio no cartão adesivo, preso com fita, e o clima e os outros fusos em cartões de
// papel.
export function SketchTodayTime({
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
    <div data-testid="today-time" className="sketch-time" data-clocks={clocks.length}>
      <Card variant="sticky" data-testid="today-clock-module" className="sketch-hero">
        <time dateTime={now ? time : undefined} className="sketch-clock">
          <SketchDigits text={time} />
        </time>
        <p className="sketch-date">{date}</p>
      </Card>
      {children}
      {clocks.length > 0 && (
        <ul
          aria-label="Relógios de outros fusos"
          data-count={clocks.length}
          className="sketch-clocks"
        >
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <Card as="li" key={`${clock.timeZone}-${index}`} className="sketch-tile">
                <p className="sketch-tile-label">
                  {clock.label ?? formatTimeZoneShortName(clock.timeZone)}
                </p>
                <time dateTime={now ? local : undefined} className="sketch-tile-value">
                  <SketchDigits text={local} />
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
export function SketchWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  return (
    <Card data-testid="sketch-weather" className="sketch-tile sketch-weather">
      <WeatherIcon condition={data.current.condition} className="size-6.5" />
      <div className="sketch-weather-now">
        <p className="sketch-tile-label">{location.name}</p>
        <span className="sketch-tile-value">{data.current.temperature}°</span>
      </div>
      <div className="sketch-weather-range">
        <p>
          <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
        </p>
        {state === "stale" && <p data-tone="warn">Desatualizado</p>}
        {state === "error" && <p data-tone="danger">Erro ao atualizar</p>}
      </div>
    </Card>
  );
}

export function SketchCard({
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
  // Só as Tarefas do dia: na Caderno, a lista vai na folha pautada.
  cursor?: boolean;
  alarm?: ReactNode;
  children: ReactNode;
}) {
  return (
    <Card
      as="section"
      variant={cursor ? "notebook" : "paper"}
      aria-label={title}
      className="sketch-block"
    >
      <div className="sketch-block-head">
        <CardTitle as="h3">{title}</CardTitle>
        {count && <Badge>{count}</Badge>}
      </div>
      {loading && (
        <div data-testid="sketch-loading" className="sketch-block-loading">
          <Skeleton style={{ width: "80%" }} />
          <Skeleton style={{ width: "50%" }} />
        </div>
      )}
      {children}
      {alarm}
    </Card>
  );
}

const VARIANTS = { active: "active", idle: "active", overdue: "danger" } as const;

export function SketchTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  return (
    <Badge variant={VARIANTS[tone]} data-testid={`sketch-tag-${tone}`}>
      {children}
    </Badge>
  );
}

// Lugar do clima enquanto ele não chega.
export function SketchSkeleton() {
  return (
    <Card data-testid="sketch-skeleton" className="sketch-tile sketch-weather">
      <div className="sketch-block-loading">
        <Skeleton style={{ width: "40%" }} />
        <Skeleton style={{ width: "65%" }} />
      </div>
    </Card>
  );
}
