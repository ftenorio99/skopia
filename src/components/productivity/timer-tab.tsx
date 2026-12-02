"use client";

import { unlockAudio } from "@/lib/productivity/alerts";
import { MINUTE_MS, TIMER_PRESETS } from "@/lib/productivity/state";
import type { CountdownView, TimerAction } from "@/lib/productivity/types";

import {
  ACTION_ERROR,
  CountdownDisplay,
  LABEL_CLASS,
  OPTION_BUTTON_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "./countdown-display";

type Send = (action: TimerAction) => void;

// Aba Timer (SPEC-37): durações prontas, sem duração livre. Ao concluir, só "Dispensar".
export function TimerTab({
  view,
  clockOffsetMs,
  expired,
  pending,
  failed,
  send,
}: {
  view: CountdownView;
  clockOffsetMs: number;
  expired: boolean;
  pending: boolean;
  failed: boolean;
  send: Send;
}) {
  const status = view.status === "running" && expired ? "completed" : view.status;
  const label = status === "completed" ? "Concluído" : status === "paused" ? "Pausado" : "Timer";

  return (
    <div className="grid gap-4 landscape:grid-cols-2 landscape:items-center">
      <div className="flex flex-col items-center gap-2">
        <CountdownDisplay view={view} clockOffsetMs={clockOffsetMs} expired={expired} />
        <p
          className={
            status === "completed"
              ? "text-xs font-semibold tracking-[0.08em] text-accent uppercase"
              : LABEL_CLASS
          }
        >
          {label}
        </p>
      </div>

      <div className="flex flex-col gap-3">
        <div role="group" aria-label="Durações do timer" className="flex gap-1">
          {TIMER_PRESETS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={view.durationMs === minutes * MINUTE_MS}
              disabled={pending}
              onClick={() => send({ kind: "timer", action: "select-duration", minutes })}
              className={OPTION_BUTTON_CLASS}
            >
              <span className="font-mono whitespace-nowrap tabular-nums">{minutes} min</span>
            </button>
          ))}
        </div>
        <div className="flex justify-center gap-2">
          {status === "completed" ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => send({ kind: "timer", action: "dismiss" })}
              className={PRIMARY_BUTTON_CLASS}
            >
              Dispensar
            </button>
          ) : (
            <>
              {status === "running" ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => send({ kind: "timer", action: "pause" })}
                  className={SECONDARY_BUTTON_CLASS}
                >
                  Pausar
                </button>
              ) : (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    void unlockAudio();
                    send({ kind: "timer", action: "start" });
                  }}
                  className={PRIMARY_BUTTON_CLASS}
                >
                  {status === "paused" ? "Continuar" : "Iniciar"}
                </button>
              )}
              <button
                type="button"
                disabled={pending || status === "idle"}
                onClick={() => send({ kind: "timer", action: "reset" })}
                className={SECONDARY_BUTTON_CLASS}
              >
                Reiniciar
              </button>
            </>
          )}
        </div>
        {failed && (
          <p role="alert" className="text-center text-sm text-destructive">
            {ACTION_ERROR}
          </p>
        )}
      </div>
    </div>
  );
}
