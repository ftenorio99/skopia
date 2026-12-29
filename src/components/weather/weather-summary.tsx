"use client";

import Link from "next/link";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaWeatherTile } from "@/components/eva/lazy";
import { ScifiSkeleton, ScifiWeatherTile } from "@/components/scifi/lazy";
import { useSource } from "@/components/runtime/use-source";
import { V2_GHOST_LINK_CLASS } from "@/lib/cabine-v2/classes";
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { getWeatherSource } from "@/lib/weather/source";

import { WeatherIcon } from "./weather-icon";

function ConfiguredWeatherSummary({ location }: { location: WeatherLocation }) {
  const source = getWeatherSource(location);
  const snapshot = useSource(source);
  const { data, error, state } = snapshot;
  const eva = useIsEva();
  const scifi = useIsScifi();

  if (!data && error) {
    return (
      <div className="flex h-6 items-center">
        <p className="text-xs text-v2-danger">Clima indisponível.</p>
      </div>
    );
  }

  if (!data) {
    if (scifi) return <ScifiSkeleton className="h-13" />;
    return <div className="h-6" aria-hidden="true" />;
  }

  if (eva) return <EvaWeatherTile location={location} data={data} state={state} />;
  if (scifi) return <ScifiWeatherTile location={location} data={data} state={state} />;

  return (
    <div className="flex h-6 min-w-0 items-center gap-2 whitespace-nowrap">
      <WeatherIcon
        condition={data.current.condition}
        className="size-5 shrink-0 text-v2-foreground"
      />
      <span className="font-mono text-base font-semibold text-v2-foreground tabular-nums">
        {data.current.temperature}°
      </span>
      <span className="font-mono text-sm text-v2-muted tabular-nums">↓ {data.today.min}°</span>
      <span className="font-mono text-sm text-v2-foreground tabular-nums">↑ {data.today.max}°</span>
      <span className="max-w-40 min-w-0 truncate text-xs tracking-[0.08em] text-v2-muted uppercase">
        {location.name}
      </span>
      {state === "stale" && <span className="text-xs text-v2-muted">Desatualizado</span>}
      {state === "error" && <span className="text-xs text-v2-danger">Erro ao atualizar</span>}
    </div>
  );
}

// Linha resumida do clima abaixo da data no painel Hoje (SPEC-24, F1), no Cabine v2 (SPEC-65).
export function WeatherSummary({ location }: { location: WeatherLocation | null }) {
  if (!location) {
    return (
      <div className="flex min-h-11 items-center gap-1 text-xs text-v2-muted">
        <span>Local do clima não configurado.</span>
        <Link href="/settings" className={`${V2_GHOST_LINK_CLASS} underline underline-offset-2`}>
          Configurar
        </Link>
      </div>
    );
  }

  return <ConfiguredWeatherSummary location={location} />;
}
