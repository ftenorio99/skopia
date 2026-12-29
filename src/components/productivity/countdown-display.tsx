"use client";

import type { ReactNode } from "react";

import { useIsEva, useIsScifi } from "@/components/cabine-v2/identity-context";
import { EvaDial } from "@/components/eva/lazy";
import { ScifiDial } from "@/components/scifi/lazy";
import { PRODUCTIVITY_DIAL_CLASS } from "@/lib/cabine-v2/classes";
import type { CountdownView } from "@/lib/productivity/types";
import { endsAtMs, formatClock, remainingFraction, stoppedSeconds } from "@/lib/productivity/view";

import { ProgressRing } from "./progress-ring";
import { useCountdown } from "./use-countdown";

export const ACTION_ERROR = "Não foi possível salvar a ação. Tente de novo.";

// Mostrador (SPEC-68): o anel com o rótulo, o contador e a linha de estado dentro. O anel e o
// número saem dos mesmos segundos: rodando, contam a cada segundo a partir do `endsAt`;
// parados, mostram a duração cheia, o restante ou zero. `expired` vem do painel: chegou a zero
// no aparelho. Sem transição nem escala: o único movimento é o número contando, com o arco.
export function CountdownDial({
  view,
  clockOffsetMs,
  expired,
  label,
  status,
}: {
  view: CountdownView;
  clockOffsetMs: number;
  expired: boolean;
  label: ReactNode;
  status?: ReactNode;
}) {
  const live = useCountdown(endsAtMs(view), clockOffsetMs);
  const seconds = expired ? 0 : (live ?? stoppedSeconds(view));
  const text = formatClock(seconds);
  const eva = useIsEva();
  const scifi = useIsScifi();
  if (eva || scifi) {
    const Dial = eva ? EvaDial : ScifiDial;
    return (
      <Dial
        text={text}
        fraction={remainingFraction(seconds, view.durationMs)}
        label={label}
        status={status}
      />
    );
  }
  return (
    <div data-testid="productivity-dial" className={`${PRODUCTIVITY_DIAL_CLASS} [grid-area:dial]`}>
      <div className="relative aspect-square w-[min(100cqw,100cqh,360px)]">
        <ProgressRing fraction={remainingFraction(seconds, view.durationMs)} />
        <div className="absolute inset-[14%] flex flex-col items-center justify-center gap-1.5 text-center">
          {label}
          {/* "180:00" tem um caractere a mais: a fonte encolhe para caber no círculo interno. A
              caixa tem 1ch (a largura do "0") por caractere, para a largura não mudar enquanto
              conta mesmo onde a fonte display não aplica os algarismos tabulares. */}
          <p
            data-testid="productivity-clock"
            style={{ width: `${text.length}ch` }}
            className={`font-v2-display leading-none whitespace-nowrap text-v2-foreground text-center tabular-nums [font-weight:var(--v2-display-weight)] [letter-spacing:var(--v2-display-tracking)] ${
              text.length > 5
                ? "text-[clamp(40px,calc(min(100cqw,100cqh,360px)*0.17),96px)]"
                : "text-[clamp(40px,calc(min(100cqw,100cqh,360px)*0.22),96px)]"
            }`}
          >
            {text}
          </p>
          {status}
        </div>
      </div>
    </div>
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
