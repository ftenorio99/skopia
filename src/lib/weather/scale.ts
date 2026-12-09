import type { WeatherDay } from "./types";

export type DaySegment = { start: number; end: number };

export type TemperatureScale = {
  lo: number;
  hi: number;
  // Fração de 0 a 1 da trilha para uma temperatura; com `hi = lo`, o centro.
  position: (value: number) => number;
  // Segmento de cada dia, na mesma ordem; `null` quando falta a mínima ou a máxima.
  days: Array<DaySegment | null>;
};

// Escala comum da previsão (SPEC-67): vai da menor mínima à maior máxima dos dias, sempre
// incluindo a temperatura atual, para o marcador de "Hoje" nunca sair da trilha.
export function temperatureScale(current: number, days: WeatherDay[]): TemperatureScale {
  const mins = days.flatMap((day) => (day.min === null ? [] : [day.min]));
  const maxes = days.flatMap((day) => (day.max === null ? [] : [day.max]));
  const lo = Math.min(current, ...mins);
  const hi = Math.max(current, ...maxes);

  function position(value: number): number {
    if (hi === lo) return 0.5;
    return Math.min(1, Math.max(0, (value - lo) / (hi - lo)));
  }

  return {
    lo,
    hi,
    position,
    days: days.map((day) => {
      if (day.min === null || day.max === null) return null;
      const a = position(Math.min(day.min, day.max));
      const b = position(Math.max(day.min, day.max));
      return { start: a, end: b };
    }),
  };
}
