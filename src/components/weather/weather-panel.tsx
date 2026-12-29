"use client";

import Link from "next/link";
import type { ReactNode } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { PANEL_FRAME_CLASS } from "@/components/carousel/panel-frame";
import { EvaForecastChart, EvaNumeral } from "@/components/eva/lazy";
import { ScifiForecastChart } from "@/components/scifi/lazy";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import {
  AGENDA_CONTROL_CLASS,
  V2_GHOST_LINK_CLASS,
  WEATHER_DAY_CLASS,
  WEATHER_DAYS_CLASS,
  WEATHER_EMPTY_CLASS,
  WEATHER_LABEL_CLASS,
  WEATHER_NOW_CLASS,
  WEATHER_TODAY_CLASS,
  WEATHER_TRACK_CLASS,
} from "@/lib/cabine-v2/classes";
import { formatClockTime } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { CONDITION_LABELS } from "@/lib/weather/conditions";
import { WeatherFetchError } from "@/lib/weather/fetch-weather";
import { type DaySegment, temperatureScale } from "@/lib/weather/scale";
import { getWeatherSource } from "@/lib/weather/source";
import type { WeatherResponse } from "@/lib/weather/types";

import { WeatherGlyph } from "./weather-glyph";

export type WeatherFailure = {
  message: string;
  action: "retry" | "login" | "settings" | null;
};

const FETCH_FAILURES: Record<string, WeatherFailure> = {
  unavailable: { message: "O Open-Meteo não respondeu.", action: "retry" },
  rate_limited: { message: "Limite do Open-Meteo atingido.", action: null },
  invalid_response: { message: "Resposta inesperada do Open-Meteo.", action: "retry" },
  not_configured: { message: "Local do clima não configurado.", action: "settings" },
  location_changed: {
    message: "O local do clima mudou. Recarregue a página.",
    action: null,
  },
};

export function describeWeatherFailure(error: Error): WeatherFailure {
  if (error instanceof UnauthorizedError) {
    return { message: "Sessão encerrada.", action: "login" };
  }
  const known = error instanceof WeatherFetchError ? FETCH_FAILURES[error.code] : undefined;
  return known ?? { message: "Não foi possível atualizar o clima.", action: "retry" };
}

function formatTemp(value: number | null): string {
  return value === null ? "--°" : `${value}°`;
}

// Calcula o rótulo do dia pela data AAAA-MM-DD em UTC, sem depender do fuso do navegador.
function formatDayHeader(date: string, index: number): { label: string; dayNumber: string } {
  const dayNumber = date.slice(8, 10);
  if (index === 0) return { label: "Hoje", dayNumber };
  const [year, month, day] = date.split("-").map(Number);
  const utcDate = new Date(Date.UTC(year, month - 1, day));
  const weekday = new Intl.DateTimeFormat("pt-BR", {
    weekday: "short",
    timeZone: "UTC",
  })
    .format(utcDate)
    .toUpperCase();
  return { label: weekday, dayNumber };
}

function FailureAction({
  action,
  onRetry,
}: {
  action: WeatherFailure["action"];
  onRetry: () => void;
}) {
  if (action === "login") {
    return (
      <Link href="/login" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
        Entrar
      </Link>
    );
  }
  if (action === "settings") {
    return (
      <Link href="/settings" className={`${V2_GHOST_LINK_CLASS} shrink-0`}>
        Configurar
      </Link>
    );
  }
  if (action === "retry") {
    return (
      <button
        type="button"
        onClick={onRetry}
        className={`${V2_GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
      >
        Tentar de novo
      </button>
    );
  }
  return null;
}

// Moldura do painel: a região "Clima" com o título oculto.
function WeatherFrame({ children }: { children: ReactNode }) {
  return (
    <section
      aria-label="Clima"
      className={`relative flex h-full flex-col items-center justify-center overflow-hidden ${PANEL_FRAME_CLASS}`}
    >
      <h2 className="sr-only">Clima</h2>
      {children}
    </section>
  );
}

function UnconfiguredWeatherPanel() {
  return (
    <WeatherFrame>
      <div data-testid="weather-empty" className={WEATHER_EMPTY_CLASS}>
        <WeatherGlyph condition="partly-cloudy" decorative className="size-8" />
        <p className="text-sm text-v2-foreground">Local do clima não configurado.</p>
        <p className="text-xs text-v2-muted">Escolha a cidade em Configurações.</p>
        <Link
          href="/settings"
          className={`${AGENDA_CONTROL_CLASS} mt-1 px-4 text-sm whitespace-nowrap text-v2-foreground`}
        >
          Configurar
        </Link>
      </div>
    </WeatherFrame>
  );
}

// Módulo "agora": a condição atual é o destaque do painel (SPEC-67).
function NowModule({ name, data }: { name: string; data: WeatherResponse }) {
  const eva = useIsEva();
  const scifi = useIsScifi();
  const temperature = formatTemp(data.current.temperature);
  return (
    <div
      role="group"
      aria-label="Agora"
      data-testid="weather-now"
      className={`${WEATHER_NOW_CLASS} self-center [grid-area:now]`}
    >
      <span
        aria-hidden="true"
        className="absolute top-1.5 left-3 hidden h-0.5 w-8 bg-v2-accent cockpit:block"
      />
      <p data-testid="weather-location" title={name} className={`truncate ${WEATHER_LABEL_CLASS}`}>
        {name}
      </p>
      <div className="relative flex min-w-0 items-center gap-3 precision:pl-3">
        <span
          aria-hidden="true"
          className="absolute top-1 bottom-1 left-0 hidden w-[3px] bg-v2-accent precision:block"
        />
        <WeatherGlyph
          condition={data.current.condition}
          className="size-[clamp(48px,16cqh,56px)] portrait:size-14"
        />
        <span
          data-testid="weather-temperature"
          className="font-v2-display text-[clamp(56px,min(11cqw,24cqh),112px)] leading-none whitespace-nowrap text-v2-foreground tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] portrait:text-[clamp(56px,20cqw,112px)]"
        >
          {eva ? <EvaNumeral text={temperature} /> : temperature}
        </span>
      </div>
      <p data-testid="weather-condition" className="truncate text-base text-v2-foreground">
        {CONDITION_LABELS[data.current.condition]}
      </p>
      {eva && <EvaForecastChart days={data.days} />}
      {scifi && <ScifiForecastChart days={data.days} />}
      <div className="flex gap-6">
        <p className="flex flex-col">
          <span className="text-xs text-v2-muted">mín.</span>
          <span className="font-mono text-base font-semibold text-v2-foreground tabular-nums">
            ↓ {formatTemp(data.today.min)}
          </span>
        </p>
        <p className="flex flex-col">
          <span className="text-xs text-v2-muted">máx.</span>
          <span className="font-mono text-base font-semibold text-v2-foreground tabular-nums">
            ↑ {formatTemp(data.today.max)}
          </span>
        </p>
      </div>
    </div>
  );
}

// Barra de amplitude (decorativa): trilha em --v2-border e o segmento do dia em --v2-accent,
// na escala comum aos 5 dias; na linha "Hoje", o ponto da temperatura atual.
function RangeBar({ segment, marker }: { segment: DaySegment | null; marker: number | null }) {
  return (
    <span aria-hidden="true" data-testid="weather-track" className={WEATHER_TRACK_CLASS}>
      {segment && (
        <span
          data-testid="weather-segment"
          className="absolute inset-y-0 min-w-1.5 rounded-[inherit] bg-v2-accent"
          style={{
            left: `min(${segment.start * 100}%, 100% - 6px)`,
            width: `${(segment.end - segment.start) * 100}%`,
          }}
        />
      )}
      {marker !== null && (
        <span
          data-testid="weather-marker"
          className="absolute top-1/2 size-2 -translate-x-1/2 -translate-y-1/2 rounded-full bg-v2-foreground ring-2 ring-v2-surface-raised precision:ring-v2-surface"
          style={{ left: `${marker * 100}%` }}
        />
      )}
    </span>
  );
}

function ForecastModule({ data }: { data: WeatherResponse }) {
  const scale = temperatureScale(data.current.temperature, data.days);
  return (
    <div
      data-testid="weather-days"
      className={`${WEATHER_DAYS_CLASS} self-center [grid-area:days]`}
    >
      <p aria-hidden="true" className={`px-2 ${WEATHER_LABEL_CLASS}`}>
        Previsão de 5 dias
      </p>
      <ul
        aria-label="Previsão de 5 dias"
        className="grid grid-cols-[minmax(2.75rem,auto)_auto_minmax(2.5rem,auto)_minmax(4rem,1fr)_minmax(2.5rem,auto)] gap-x-3 precision:divide-y precision:divide-v2-border cockpit:gap-y-0.5"
      >
        {data.days.map((day, index) => {
          const { label, dayNumber } = formatDayHeader(day.date, index);
          const isToday = index === 0;
          return (
            <li
              key={day.date}
              data-testid="weather-day"
              className={`${WEATHER_DAY_CLASS} ${isToday ? WEATHER_TODAY_CLASS : ""}`}
            >
              {isToday && (
                <span
                  aria-hidden="true"
                  className="absolute top-2 bottom-2 left-0 hidden w-[3px] bg-v2-accent precision:block"
                />
              )}
              <span className="flex flex-col leading-tight">
                <span className="text-sm font-semibold text-v2-foreground">{label}</span>
                <span className="font-mono text-xs text-v2-muted tabular-nums">{dayNumber}</span>
              </span>
              <WeatherGlyph condition={day.condition} className="size-[clamp(24px,8cqh,28px)]" />
              <span className="text-right font-mono text-sm whitespace-nowrap text-v2-muted tabular-nums">
                <span className="sr-only">mínima </span>
                <span>{formatTemp(day.min)}</span>
              </span>
              <RangeBar
                segment={scale.days[index]}
                marker={isToday ? scale.position(data.current.temperature) : null}
              />
              <span className="font-mono text-sm font-semibold whitespace-nowrap text-v2-foreground tabular-nums">
                <span className="sr-only">máxima </span>
                <span>{formatTemp(day.max)}</span>
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

function ConfiguredWeatherPanel({ location }: { location: WeatherLocation }) {
  const source = getWeatherSource(location);
  const { refresh, ...snapshot } = useSource(source);
  const { data, error, fetchedAt } = snapshot;
  const failure = error ? describeWeatherFailure(error) : null;

  if (!data && failure) {
    return (
      <WeatherFrame>
        <div data-testid="weather-empty" className={WEATHER_EMPTY_CLASS}>
          <p role="alert" className="text-sm text-v2-danger">
            {failure.message}
          </p>
          <FailureAction action={failure.action} onRetry={refresh} />
        </div>
      </WeatherFrame>
    );
  }

  if (!data) {
    return (
      <WeatherFrame>
        <SourceStatus snapshot={snapshot} palette="v2" />
      </WeatherFrame>
    );
  }

  return (
    <WeatherFrame>
      {/* Paisagem: módulo "agora" à esquerda, previsão à direita e a barra de baixo embaixo.
          Retrato: tudo empilhado (SPEC-67, docs/design.md "Painel Clima"). */}
      <div
        data-testid="weather-layout"
        className="mx-auto grid max-h-104 min-h-0 w-full max-w-6xl flex-1 grid-cols-[clamp(15rem,36cqw,20rem)_minmax(0,1fr)] grid-rows-[auto_auto] content-center gap-x-4 gap-y-1.5 [container-type:size] [grid-template-areas:'now_days'_'foot_foot'] ambient:gap-x-6 portrait:max-h-160 portrait:grid-cols-1 portrait:grid-rows-[auto_auto_auto] portrait:gap-y-3 portrait:[grid-template-areas:'now'_'days'_'foot']"
      >
        <NowModule name={location.name} data={data} />
        <ForecastModule data={data} />

        {/* Barra de baixo: a mensagem pode quebrar, a ação nunca é cortada. */}
        <div
          data-testid="weather-footer"
          className="flex min-h-11 min-w-0 flex-wrap items-center justify-end gap-x-2 [grid-area:foot]"
        >
          <div className="flex items-center gap-1.5">
            <SourceStatus snapshot={snapshot} palette="v2" />
            {fetchedAt != null && (
              <span className="font-mono text-xs text-v2-muted tabular-nums">
                · {formatClockTime(new Date(fetchedAt))}
              </span>
            )}
          </div>
          {failure && (
            <p role="alert" className="min-w-0 text-xs text-v2-danger">
              {failure.message}
            </p>
          )}
          {failure && <FailureAction action={failure.action} onRetry={refresh} />}
        </div>
      </div>
    </WeatherFrame>
  );
}

// Painel Clima (SPEC-24): previsão atual e 5 dias pelo Open-Meteo para o local salvo. No
// Cabine v2 (SPEC-67), com a condição atual em destaque, os ícones em dois tons e as barras de
// amplitude numa escala comum.
export function WeatherPanel({ location }: { location: WeatherLocation | null }) {
  if (!location) return <UnconfiguredWeatherPanel />;
  return <ConfiguredWeatherPanel location={location} />;
}
