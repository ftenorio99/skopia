"use client";

import { Skeleton } from "@/components/glass-ui/skeleton";
import { Sparkline } from "@/components/glass-ui/sparkline";
import { FoldedMapIcon } from "@/components/windy-map/windy-icons";
import type { WeatherDay } from "@/lib/weather/types";

import "./panels-media.css";

// Máximas dos 5 dias (#150), com a base na menor mínima. Decorativo: os números estão na lista. Um dia sem máxima
// fica fora.
export function GlassForecastChart({ days }: { days: readonly WeatherDay[] }) {
  const highs = days.flatMap(({ max }) => (max === null ? [] : [max]));
  if (highs.length < 2) return null;
  const lows = days.flatMap(({ min }) => (min === null ? [] : [min]));
  return (
    <Sparkline data={highs} floor={Math.min(...lows, ...highs)} data-testid="glass-forecast" />
  );
}

// Skeleton no lugar do mapa que ainda não chegou (#150). Sai de cena quando ele carrega; o estado é anunciado pela
// barra de baixo, como nas outras identidades.
export function GlassWindyBackdrop({ status }: { status: "loading" | "timeout" | null }) {
  return (
    <div
      aria-hidden="true"
      data-testid="glass-windy"
      data-status={status ?? "idle"}
      className="glass-windy"
    >
      {status === "loading" && <Skeleton className="glass-windy-skeleton" />}
      <FoldedMapIcon className="glass-windy-icon" />
    </div>
  );
}
