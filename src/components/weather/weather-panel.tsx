"use client";

import Link from "next/link";

import { GHOST_LINK_CLASS } from "@/app/ghost-link";
import { SourceStatus } from "@/components/runtime/source-status";
import { useSource } from "@/components/runtime/use-source";
import { formatClockTime } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { WeatherFetchError } from "@/lib/weather/fetch-weather";
import { getWeatherSource } from "@/lib/weather/source";

import { WeatherIcon } from "./weather-icon";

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
      <Link href="/login" className={`${GHOST_LINK_CLASS} shrink-0`}>
        Entrar
      </Link>
    );
  }
  if (action === "settings") {
    return (
      <Link href="/settings" className={`${GHOST_LINK_CLASS} shrink-0`}>
        Configurar
      </Link>
    );
  }
  if (action === "retry") {
    return (
      <button
        type="button"
        onClick={onRetry}
        className={`${GHOST_LINK_CLASS} shrink-0 whitespace-nowrap`}
      >
        Tentar de novo
      </button>
    );
  }
  return null;
}

function UnconfiguredWeatherPanel() {
  return (
    <section
      aria-label="Clima"
      className="relative flex h-full flex-col items-center justify-center gap-3 overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
    >
      <h2 className="sr-only">Clima</h2>
      <p className="text-center text-sm text-muted-foreground">Local do clima não configurado.</p>
      <Link href="/settings" className={GHOST_LINK_CLASS}>
        Configurar
      </Link>
    </section>
  );
}

function ConfiguredWeatherPanel({ location }: { location: WeatherLocation }) {
  const source = getWeatherSource(location);
  const { refresh, ...snapshot } = useSource(source);
  const { data, error, fetchedAt } = snapshot;
  const failure = error ? describeWeatherFailure(error) : null;

  return (
    <section
      aria-label="Clima"
      className="relative flex h-full flex-col justify-center overflow-hidden pt-[max(0.5rem,env(safe-area-inset-top))] pr-[calc(max(0.5rem,env(safe-area-inset-right))+3rem)] pb-[calc(env(safe-area-inset-bottom)+2.75rem)] pl-[calc(max(0.5rem,env(safe-area-inset-left))+3rem)] portrait:pt-[calc(env(safe-area-inset-top)+4rem)]"
    >
      <h2 className="sr-only">Clima</h2>
      <div className="mx-auto flex w-full max-w-2xl flex-col gap-4">
        {!data && failure ? (
          <div className="flex flex-col items-center justify-center gap-3 py-6 text-center">
            <p role="alert" className="text-sm text-destructive">
              {failure.message}
            </p>
            <FailureAction action={failure.action} onRetry={refresh} />
          </div>
        ) : !data ? (
          <div className="flex items-center justify-center py-6">
            <SourceStatus snapshot={snapshot} />
          </div>
        ) : (
          <>
            <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-6 portrait:grid-cols-1 portrait:gap-4">
              {/* Área agora */}
              <div className="flex flex-col gap-2 portrait:items-center portrait:text-center">
                <p className="truncate text-xs tracking-[0.08em] text-muted-foreground uppercase">
                  {location.name}
                </p>
                <div className="flex items-center gap-3">
                  <WeatherIcon
                    condition={data.current.condition}
                    className="size-10 shrink-0 text-foreground"
                  />
                  <span className="font-mono text-[4rem] leading-none font-semibold text-foreground tabular-nums">
                    {formatTemp(data.current.temperature)}
                  </span>
                </div>
                <p className="flex items-center gap-3 text-base tabular-nums">
                  <span className="text-muted-foreground">↓ {formatTemp(data.today.min)}</span>
                  <span className="text-foreground">↑ {formatTemp(data.today.max)}</span>
                </p>
              </div>

              {/* Área 5 dias */}
              <ul
                aria-label="Previsão de 5 dias"
                className="grid grid-cols-5 gap-3 border-l border-border pl-6 portrait:w-full portrait:border-t portrait:border-l-0 portrait:pt-4 portrait:pl-0"
              >
                {data.days.map((day, index) => {
                  const { label, dayNumber } = formatDayHeader(day.date, index);
                  return (
                    <li
                      key={day.date}
                      className="flex flex-col items-center gap-1.5 text-center"
                    >
                      <span className="text-xs text-muted-foreground uppercase">{label}</span>
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {dayNumber}
                      </span>
                      <WeatherIcon condition={day.condition} className="size-6 text-foreground" />
                      <span className="text-sm text-foreground tabular-nums">
                        {formatTemp(day.max)}
                      </span>
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {formatTemp(day.min)}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            {/* Rodapé de uma linha */}
            <div className="flex min-h-9 items-center justify-end gap-2 portrait:flex-wrap">
              <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <SourceStatus snapshot={snapshot} />
                {fetchedAt != null && (
                  <span className="tabular-nums">· {formatClockTime(new Date(fetchedAt))}</span>
                )}
              </div>
              {failure && (
                <p role="alert" className="min-w-0 text-sm text-destructive">
                  {failure.message}
                </p>
              )}
              {failure && <FailureAction action={failure.action} onRetry={refresh} />}
            </div>
          </>
        )}
      </div>
    </section>
  );
}

// Painel Clima (SPEC-24): previsão atual e 5 dias pelo Open-Meteo para o local salvo.
export function WeatherPanel({ location }: { location: WeatherLocation | null }) {
  if (!location) return <UnconfiguredWeatherPanel />;
  return <ConfiguredWeatherPanel location={location} />;
}
