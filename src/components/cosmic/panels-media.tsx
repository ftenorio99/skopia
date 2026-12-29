"use client";

import { TerminalTypewriter, type TerminalLine } from "@/components/cosmic-ui/terminal-typewriter";
import type { WeatherDay } from "@/lib/weather/types";

import "./panels-media.css";

const GRID = [0, 1 / 3, 2 / 3, 1];
// Folga para o ponto não ser cortado na borda.
const PAD = 8;
const at = (value: number) => (PAD + value * (100 - 2 * PAD)).toFixed(1);

// Máximas e mínimas dos 5 dias (#143). O Chart do kit é só um invólucro do Chart.js, que pesaria mais que
// todo o resto da identidade: aqui, o mesmo desenho em SVG. Decorativo: os números estão na lista. Um dia sem
// mínima ou sem máxima fica fora das linhas.
export function CosmicForecastChart({ days }: { days: readonly WeatherDay[] }) {
  const known = days.flatMap(({ min, max }, index) =>
    min === null || max === null ? [] : [{ x: index / Math.max(1, days.length - 1), min, max }],
  );
  if (known.length < 2) return null;
  const lo = Math.min(...known.map((day) => day.min));
  const hi = Math.max(...known.map((day) => day.max));
  const y = (value: number) => (hi === lo ? 0.5 : (hi - value) / (hi - lo));
  const point = (day: (typeof known)[number], key: "min" | "max") =>
    `${at(day.x)} ${at(y(day[key]))}`;
  const line = (key: "min" | "max") => `M${known.map((day) => point(day, key)).join("L")}`;
  const band = `${line("max")}L${known
    .toReversed()
    .map((day) => point(day, "min"))
    .join("L")}Z`;
  return (
    <svg
      aria-hidden="true"
      data-testid="cosmic-forecast"
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="cosmic-forecast"
    >
      {GRID.map((value) => (
        <path key={value} data-part="grid" d={`M0 ${at(value)}H100`} />
      ))}
      <path data-part="band" d={band} />
      {(["min", "max"] as const).map((key) => (
        <g key={key} data-line={key}>
          <path d={line(key)} />
          {/* Um traço de comprimento zero com ponta quadrada é um ponto que não achata com o SVG. */}
          <path data-part="dots" d={known.map((day) => `M${point(day, key)}h0.01`).join("")} />
        </g>
      ))}
    </svg>
  );
}

const WAITING: TerminalLine[] = [
  { kind: "command", text: "abrir windy.com" },
  { text: "carregando camadas do mapa" },
];

// Terminal Typewriter no lugar do mapa que ainda não chegou (#143). Sai de cena quando ele carrega; o estado
// é anunciado pela barra de baixo, como nas outras identidades.
export function CosmicWindyTerminal({ status }: { status: "loading" | "timeout" | null }) {
  const failed = status === "timeout";
  return (
    <div
      aria-hidden="true"
      data-testid="cosmic-terminal"
      data-status={status ?? "idle"}
      className="cosmic-terminal"
    >
      <TerminalTypewriter
        lines={failed ? [...WAITING, { kind: "error", text: "sem resposta" }] : WAITING}
      />
    </div>
  );
}
