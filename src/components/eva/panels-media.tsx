"use client";

import { useIdentity } from "@/components/cabine-v2/identity-context";
import { EvaAreaBand } from "@/components/evangelion/area-chart";
import { EvaWaveform, type WaveSkin } from "@/components/evangelion/waveform";
import type { Theme } from "@/lib/preferences/options";
import type { WeatherDay } from "@/lib/weather/types";

import { CONTOUR_HEIGHT, CONTOUR_WIDTH, contourPaths } from "./contours";
import "./panels-media.css";

// Mínimas e máximas dos 5 dias num gráfico de área (#126). Decorativo: os números estão na lista. Um
// dia sem mínima ou sem máxima fica fora da curva.
export function EvaForecastChart({ days }: { days: readonly WeatherDay[] }) {
  const known = days.flatMap(({ min, max }, index) =>
    min === null || max === null ? [] : [{ x: index / Math.max(1, days.length - 1), min, max }],
  );
  if (known.length < 2) return null;
  const lo = Math.min(...known.map((day) => day.min));
  const hi = Math.max(...known.map((day) => day.max));
  const y = (value: number) => (hi === lo ? 0.5 : (hi - value) / (hi - lo));
  return (
    <EvaAreaBand
      className="eva-forecast"
      top={known.map((day) => [day.x, y(day.max)])}
      base={known.map((day) => [day.x, y(day.min)])}
    />
  );
}

// Cores do canvas, que não lê CSS. As escuras são as do tema Original do kit; as claras são do Skopia.
const WAVE_SKINS: Record<Theme, WaveSkin> = {
  dark: {
    back: "rgba(175, 22, 16, 0.6)",
    main: ["rgba(72, 124, 255, 0.9)", "rgba(216, 78, 180, 0.9)", "rgba(248, 96, 36, 0.92)"],
    offset: "rgba(240, 110, 52, 0.65)",
  },
  light: {
    back: "rgba(175, 22, 16, 0.35)",
    main: ["rgba(38, 78, 190, 0.9)", "rgba(160, 32, 124, 0.9)", "rgba(176, 58, 8, 0.92)"],
    offset: "rgba(176, 80, 20, 0.6)",
  },
};

// Onda da faixa: acesa até o ponto atual e em movimento só enquanto o progresso corre.
export function EvaTrackWave({ fraction, ticking }: { fraction: number; ticking: boolean }) {
  const { theme } = useIdentity();
  return (
    <EvaWaveform
      skin={WAVE_SKINS[theme]}
      fraction={fraction}
      paused={!ticking}
      className="eva-wave"
    />
  );
}

const LEVELS = [0.08, 0.18, 0.28, 0.38, 0.48, 0.58, 0.68, 0.78, 0.88];
const CONTOURS = contourPaths(LEVELS);

// Curvas de nível no lugar do mapa que ainda não chegou. Saem de cena quando ele carrega.
export function EvaContours({ status }: { status: "loading" | "timeout" | null }) {
  return (
    <svg
      viewBox={`0 0 ${CONTOUR_WIDTH} ${CONTOUR_HEIGHT}`}
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      data-testid="eva-contours"
      data-status={status ?? "idle"}
      className="eva-contours"
    >
      {CONTOURS.map((path, index) => (
        <path key={LEVELS[index]} d={path} style={{ animationDelay: `${index * 160}ms` }} />
      ))}
    </svg>
  );
}
