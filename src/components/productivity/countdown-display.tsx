"use client";

import type { CountdownView } from "@/lib/productivity/types";
import { endsAtMs, formatClock, stoppedSeconds } from "@/lib/productivity/view";

import { useCountdown } from "./use-countdown";

// Classes dos tokens do docs/design.md, divididas pelas abas. Sem transição nem escala: no
// painel, o único movimento é o número contando (SPEC-37).
const FOCUS_RING =
  "focus-visible:outline-[3px] focus-visible:outline-offset-2 focus-visible:outline-ring";
const DISABLED = "disabled:cursor-not-allowed disabled:opacity-50";

export const PRIMARY_BUTTON_CLASS = `min-h-11 rounded-base bg-primary px-5 font-semibold text-primary-foreground hover:opacity-90 hover:shadow-primary-hover ${FOCUS_RING} ${DISABLED} disabled:shadow-none`;
export const SECONDARY_BUTTON_CLASS = `min-h-11 rounded-base border border-border px-5 text-sm text-foreground hover:bg-muted ${FOCUS_RING} ${DISABLED}`;
export const OPTION_BUTTON_CLASS = `flex min-h-11 flex-1 flex-col items-center justify-center rounded-base px-2 py-1 text-sm aria-pressed:bg-muted aria-pressed:text-accent not-aria-pressed:text-muted-foreground not-aria-pressed:hover:text-foreground ${FOCUS_RING} ${DISABLED}`;
export const LABEL_CLASS = "text-xs uppercase tracking-[0.08em] text-muted-foreground";
export const ACTION_ERROR = "Não foi possível salvar a ação. Tente de novo.";

// Tempo da contagem em `MM:SS`. Rodando, conta a cada segundo a partir do `endsAt`; parada,
// mostra a duração cheia, o restante ou zero. `expired` vem do painel: chegou a zero no aparelho.
export function CountdownDisplay({
  view,
  clockOffsetMs,
  expired,
}: {
  view: CountdownView;
  clockOffsetMs: number;
  expired: boolean;
}) {
  const live = useCountdown(endsAtMs(view), clockOffsetMs);
  const seconds = expired ? 0 : (live ?? stoppedSeconds(view));
  return (
    <p className="font-mono text-[64px] leading-none font-semibold tabular-nums">
      {formatClock(seconds)}
    </p>
  );
}

// Rótulo da aba de fora: o restante rodando, "Concluído" ou nada.
export function TabSuffix({
  view,
  clockOffsetMs,
  expired,
}: {
  view: CountdownView;
  clockOffsetMs: number;
  expired: boolean;
}) {
  const live = useCountdown(endsAtMs(view), clockOffsetMs);
  if (view.status === "completed" || (view.status === "running" && expired)) {
    return <> · Concluído</>;
  }
  if (view.status !== "running" || live === null) return null;
  return <span className="font-mono tabular-nums"> · {formatClock(live)}</span>;
}
