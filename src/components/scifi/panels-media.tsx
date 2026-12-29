"use client";

import { LineChart, type LinePoint } from "@/components/scificn/line-chart";
import { Terminal, type TerminalLine } from "@/components/scificn/terminal";
import type { WeatherDay } from "@/lib/weather/types";

import "./panels-media.css";

// Máximas e mínimas dos 5 dias no Line Chart (#134). Decorativo: os números estão na lista. Um dia sem
// mínima ou sem máxima fica fora das linhas.
export function ScifiForecastChart({ days }: { days: readonly WeatherDay[] }) {
  const known = days.flatMap(({ min, max }, index) =>
    min === null || max === null ? [] : [{ x: index / Math.max(1, days.length - 1), min, max }],
  );
  if (known.length < 2) return null;
  const lo = Math.min(...known.map((day) => day.min));
  const hi = Math.max(...known.map((day) => day.max));
  const y = (value: number) => (hi === lo ? 0.5 : (hi - value) / (hi - lo));
  return (
    <LineChart
      data-testid="scifi-forecast"
      className="scifi-forecast"
      series={[
        { variant: "DEFAULT", points: known.map((day): LinePoint => [day.x, y(day.min)]) },
        { variant: "ACTIVE", points: known.map((day): LinePoint => [day.x, y(day.max)]) },
      ]}
    />
  );
}

const WAITING: TerminalLine[] = [
  { type: "input", text: "abrir windy.com" },
  { type: "output", text: "carregando camadas do mapa" },
];

// Terminal no lugar do mapa que ainda não chegou (#134). Sai de cena quando ele carrega; o estado
// é anunciado pela barra de baixo, como nas outras identidades.
export function ScifiWindyTerminal({ status }: { status: "loading" | "timeout" | null }) {
  const failed = status === "timeout";
  return (
    <Terminal
      data-testid="scifi-terminal"
      data-status={status ?? "idle"}
      title="Windy"
      failed={failed}
      lines={failed ? [...WAITING, { type: "error", text: "sem resposta" }] : WAITING}
      className="absolute inset-0"
    />
  );
}
