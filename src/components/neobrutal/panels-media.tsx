"use client";

import { BarChart } from "@/components/neobrutalism/chart";
import { Skeleton } from "@/components/neobrutalism/skeleton";
import { FoldedMapIcon } from "@/components/windy-map/windy-icons";
import type { WeatherDay } from "@/lib/weather/types";

import "./panels-media.css";

// Máximas dos 5 dias (#158), com a base na menor mínima. Decorativo: os números estão na lista. Um dia sem máxima
// fica fora.
export function NeobrutalForecastChart({ days }: { days: readonly WeatherDay[] }) {
  const highs = days.flatMap(({ max }) => (max === null ? [] : [max]));
  if (highs.length < 2) return null;
  const lows = days.flatMap(({ min }) => (min === null ? [] : [min]));
  return (
    <BarChart data={highs} floor={Math.min(...lows, ...highs)} data-testid="neobrutal-forecast" />
  );
}

// Skeleton no lugar do mapa que ainda não chegou (#158). Sai de cena quando ele carrega; o estado é anunciado pela
// barra de baixo, como nas outras identidades.
export function NeobrutalWindyBackdrop({ status }: { status: "loading" | "timeout" | null }) {
  return (
    <div
      aria-hidden="true"
      data-testid="neobrutal-windy"
      data-status={status ?? "idle"}
      className="neobrutal-windy"
    >
      {status === "loading" && <Skeleton className="neobrutal-windy-skeleton" />}
      <FoldedMapIcon className="neobrutal-windy-icon" />
    </div>
  );
}
