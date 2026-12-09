"use client";

import { useSource } from "@/components/runtime/use-source";
import { WeatherIcon } from "@/components/weather/weather-icon";
import { formatClockTime } from "@/lib/preferences/clocks";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";
import { getNightWeatherSource } from "@/lib/weather/night-source";

function formatTemp(value: number): string {
  return `${value}°`;
}

// Clima da camada noturna (SPEC-25, no Cabine v2 desde a SPEC-72): resumo e hora da última
// atualização, na escada de baixo brilho --v2-night-*.
export function NightWeather({ location }: { location: WeatherLocation }) {
  const source = getNightWeatherSource(location);
  const { data, error, state, fetchedAt } = useSource(source);

  if (error instanceof UnauthorizedError) {
    return <p className="text-sm text-v2-night-muted">Clima indisponível.</p>;
  }

  if (!data && error) {
    return <p className="text-sm text-v2-night-muted">Clima indisponível.</p>;
  }

  if (!data) {
    return <p className="font-mono text-xl text-v2-night-muted tabular-nums">--°</p>;
  }

  const updated = fetchedAt == null ? "--:--" : formatClockTime(new Date(fetchedAt));
  const stale = state === "stale" || state === "error";

  return (
    <div className="flex flex-col items-center gap-1 min-[600px]:landscape:items-start">
      <div className="flex items-center gap-2">
        <WeatherIcon condition={data.current.condition} className="size-5 text-v2-night-muted" />
        <span className="font-mono text-xl text-v2-night-foreground tabular-nums">
          {formatTemp(data.current.temperature)}
        </span>
        <span className="text-sm text-v2-night-muted tabular-nums">
          ↓ {formatTemp(data.today.min)}
        </span>
        <span className="text-sm text-v2-night-muted tabular-nums">
          ↑ {formatTemp(data.today.max)}
        </span>
      </div>
      <p className="text-xs text-v2-night-muted tabular-nums">
        {stale ? `Desatualizado · ${updated}` : `Atualizado às ${updated}`}
      </p>
    </div>
  );
}
