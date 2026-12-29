"use client";

import type { ReactNode } from "react";

import { Card, CardTitle } from "@/components/cosmic-ui/card";
import { Frame } from "@/components/cosmic-ui/frame";
import { OrbitLoader } from "@/components/cosmic-ui/orbit-loader";
import { CHIP, HUD } from "@/components/cosmic-ui/paths";
import { WeatherIcon } from "@/components/weather/weather-icon";
import {
  formatClockTime,
  formatTimeZoneShortName,
  type ClockConfig,
} from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import type { SourceState } from "@/lib/runtime/runtime";
import type { WeatherResponse } from "@/lib/weather/types";

import { CosmicDigits } from "./digits";
import { useEntrance } from "./use-entrance";

// Coluna do tempo do Hoje (#138): o relógio na moldura de HUD, que se desenha ao entrar no painel, e o
// clima e os outros fusos em cartões pequenos.
export function CosmicTodayTime({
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
  const ref = useEntrance<HTMLDivElement>("stroke-n-fill");
  return (
    <div data-testid="today-time" className="cosmic-time" data-clocks={clocks.length}>
      <div ref={ref} data-testid="today-clock-module" className="cosmic-hud">
        <Frame paths={HUD} />
        <time dateTime={now ? time : undefined} className="cosmic-clock">
          <CosmicDigits text={time} />
        </time>
        <p className="cosmic-date">{date}</p>
      </div>
      {children}
      {clocks.length > 0 && (
        <ul
          aria-label="Relógios de outros fusos"
          data-count={clocks.length}
          className="cosmic-clocks"
        >
          {clocks.map((clock, index) => {
            const local = now ? formatClockTime(now, clock.timeZone) : "--:--";
            return (
              <li key={`${clock.timeZone}-${index}`} className="min-w-0">
                <Tile label={clock.label ?? formatTimeZoneShortName(clock.timeZone)}>
                  <time dateTime={now ? local : undefined} className="cosmic-tile-value">
                    <CosmicDigits text={local} />
                  </time>
                </Tile>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

function Tile({
  label,
  children,
  ...props
}: {
  label: string;
  children: ReactNode;
  "data-testid"?: string;
  "data-tone"?: string;
}) {
  const ref = useEntrance<HTMLDivElement>("build-on");
  return (
    <Card ref={ref} size="sm" {...props}>
      <p className="cosmic-tile-label">{label}</p>
      <div className="cosmic-tile-row">{children}</div>
    </Card>
  );
}

// Clima resumido num Card, com os mesmos dados e avisos da linha das outras identidades.
export function CosmicWeatherTile({
  location,
  data,
  state,
}: {
  location: WeatherLocation;
  data: WeatherResponse;
  state: SourceState;
}) {
  const tone = state === "error" ? "danger" : state === "stale" ? "warn" : undefined;
  return (
    <Tile label={location.name} data-testid="cosmic-weather" data-tone={tone}>
      <WeatherIcon condition={data.current.condition} className="size-5.5 shrink-0" />
      <span className="cosmic-tile-value">
        <CosmicDigits text={`${data.current.temperature}°`} />
      </span>
      <span className="cosmic-tile-detail">
        <span>↓ {data.today.min}°</span> <span>↑ {data.today.max}°</span>
        {state === "stale" && <span> Desatualizado</span>}
        {state === "error" && <span> Erro ao atualizar</span>}
      </span>
    </Tile>
  );
}

export function CosmicCard({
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
  const ref = useEntrance<HTMLDivElement>("build-on");
  return (
    <Card as="section" ref={ref} aria-label={title}>
      <div className="cosmic-card-head">
        <CardTitle as="h3">{title}</CardTitle>
        {count && <span className="cosmic-count">{count}</span>}
      </div>
      {loading && <OrbitLoader className="cosmic-card-loader" />}
      {children}
      {alarm}
    </Card>
  );
}

// Etiqueta de estado. A de atraso pisca uma vez, quando a tarefa atrasa.
export function CosmicTag({
  tone,
  children,
}: {
  tone: "active" | "idle" | "overdue";
  children: ReactNode;
}) {
  return tone === "overdue" ? (
    <OverdueTag>{children}</OverdueTag>
  ) : (
    <span className="cosmic-status" data-tone={tone}>
      {children}
    </span>
  );
}

function OverdueTag({ children }: { children: ReactNode }) {
  const ref = useEntrance<HTMLSpanElement>("blinky", { once: true });
  return (
    <span ref={ref} data-testid="cosmic-overdue" className="cosmic-tag">
      <Frame paths={CHIP} />
      {children}
    </span>
  );
}

// Lugar do clima enquanto ele não chega.
export function CosmicSkeleton({ className = "" }: { className?: string }) {
  return (
    <div data-testid="cosmic-skeleton" className={`cosmic-skeleton ${className}`}>
      <OrbitLoader />
    </div>
  );
}

export function CosmicLoader() {
  return <OrbitLoader className="cosmic-loader" />;
}
