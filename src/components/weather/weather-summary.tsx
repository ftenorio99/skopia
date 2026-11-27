"use client";

import Link from "next/link";

import { useSource } from "@/components/runtime/use-source";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { getWeatherSource } from "@/lib/weather/source";

import { WeatherIcon } from "./weather-icon";

function ConfiguredWeatherSummary({ location }: { location: WeatherLocation }) {
  const source = getWeatherSource(location);
  const snapshot = useSource(source);
  const { data, error, state } = snapshot;

  if (!data && error) {
    return (
      <div className="flex h-5 items-center justify-center">
        <p className="text-xs text-destructive">Clima indisponível.</p>
      </div>
    );
  }

  if (!data) {
    return <div className="h-5" aria-hidden="true" />;
  }

  return (
    <div className="flex h-6 items-center justify-center gap-2 whitespace-nowrap">
      <WeatherIcon condition={data.current.condition} className="size-5 shrink-0 text-foreground" />
      <span className="text-base font-medium text-foreground tabular-nums">
        {data.current.temperature}°
      </span>
      <span className="text-sm text-muted-foreground tabular-nums">↓ {data.today.min}°</span>
      <span className="text-sm text-foreground tabular-nums">↑ {data.today.max}°</span>
      <span className="max-w-40 truncate text-xs tracking-[0.08em] text-muted-foreground uppercase">
        {location.name}
      </span>
      {state === "stale" && <span className="text-xs text-muted-foreground">Desatualizado</span>}
      {state === "error" && <span className="text-xs text-destructive">Erro ao atualizar</span>}
    </div>
  );
}

// Linha resumida do clima abaixo da data no painel Hoje (SPEC-24, F1).
export function WeatherSummary({ location }: { location: WeatherLocation | null }) {
  if (!location) {
    return (
      <div className="flex h-4 items-center justify-center gap-2 whitespace-nowrap text-xs text-muted-foreground">
        <span>Local do clima não configurado.</span>
        <Link
          href="/settings"
          className="inline-flex min-h-11 items-center px-2 text-xs text-muted-foreground underline underline-offset-2 hover:text-foreground focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          Configurar
        </Link>
      </div>
    );
  }

  return <ConfiguredWeatherSummary location={location} />;
}
