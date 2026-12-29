// Copiado do Evangelion UI (https://www.ff.bio/ui/evangelion), arquivo `progress.tsx`, licença MIT (LICENSE.txt
// nesta pasta). Mudanças do Skopia: só os tipos e as funções que o Meter usa; o Progress ficou de fora.
import type { ReactNode } from "react";

/** The colour a gauge draws in. Each theme maps it (Mono to greys only). */
export type EvaGaugeTone = "mint" | "amber" | "red" | "grey";
/** Track thickness. */
export type EvaGaugeSize = "sm" | "md" | "lg";

/** What `formatValue` receives after the value. */
export interface EvaGaugeValueDetails {
  min: number;
  max: number;
  /** Where the value sits between min and max, 0 to 100. */
  percent: number;
}

type FormatValue = (value: number, details: EvaGaugeValueDetails) => ReactNode;

export const cx = (...parts: (string | false | null | undefined)[]) =>
  parts.filter(Boolean).join(" ");

export function gaugeValueLabel(
  formatValue: FormatValue | undefined,
):
  | ((
      value: number | null,
      d: { formatted: string; percent: number | null; min: number; max: number },
    ) => string)
  | undefined {
  if (!formatValue) return undefined;
  return (value, d) => {
    if (value === null) return d.formatted;
    const out = formatValue(value, { min: d.min, max: d.max, percent: d.percent ?? 0 });
    return typeof out === "string" || typeof out === "number" ? String(out) : d.formatted;
  };
}
