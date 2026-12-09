"use client";

import {
  PRODUCTIVITY_OPTION_CLASS,
  PRODUCTIVITY_PRIMARY_CLASS,
  PRODUCTIVITY_SECONDARY_CLASS,
} from "@/lib/cabine-v2/classes";
import { unlockAudio } from "@/lib/productivity/alerts";
import { MINUTE_MS, TIMER_PRESETS } from "@/lib/productivity/state";
import type { CountdownView, TimerAction } from "@/lib/productivity/types";

import { ActionError, CommandsBody, DialLabel } from "./commands";
import { ControlGlyph } from "./control-icons";
import { ACTION_ERROR, CountdownDial } from "./countdown-display";

type Send = (action: TimerAction) => void;

// Aba Timer (SPEC-37; Cabine v2 na SPEC-68): durações prontas, sem duração livre. Ao concluir,
// só "Dispensar".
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

  return (
    <>
      <CountdownDial
        view={view}
        clockOffsetMs={clockOffsetMs}
        expired={expired}
        label={
          <DialLabel completed={status === "completed"}>
            {status === "completed" ? "Concluído" : "Timer"}
          </DialLabel>
        }
        status={status === "paused" && <p className="text-xs text-v2-foreground">Pausado</p>}
      />

      <CommandsBody>
        <div role="group" aria-label="Durações do timer" className="flex gap-1.5">
          {TIMER_PRESETS.map((minutes) => (
            <button
              key={minutes}
              type="button"
              aria-pressed={view.durationMs === minutes * MINUTE_MS}
              disabled={pending}
              onClick={() => send({ kind: "timer", action: "select-duration", minutes })}
              className={PRODUCTIVITY_OPTION_CLASS}
            >
              <span className="font-mono font-semibold whitespace-nowrap tabular-nums">
                {minutes} min
              </span>
            </button>
          ))}
        </div>
        <div className="flex justify-center gap-2">
          {status === "completed" ? (
            <button
              type="button"
              disabled={pending}
              onClick={() => send({ kind: "timer", action: "dismiss" })}
              className={PRODUCTIVITY_PRIMARY_CLASS}
            >
              <ControlGlyph icon="dismiss" />
              Dispensar
            </button>
          ) : (
            <>
              {status === "running" ? (
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => send({ kind: "timer", action: "pause" })}
                  className={PRODUCTIVITY_SECONDARY_CLASS}
                >
                  <ControlGlyph icon="pause" />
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
                  className={PRODUCTIVITY_PRIMARY_CLASS}
                >
                  <ControlGlyph icon="play" />
                  {status === "paused" ? "Continuar" : "Iniciar"}
                </button>
              )}
              <button
                type="button"
                disabled={pending || status === "idle"}
                onClick={() => send({ kind: "timer", action: "reset" })}
                className={PRODUCTIVITY_SECONDARY_CLASS}
              >
                <ControlGlyph icon="reset" />
                Reiniciar
              </button>
            </>
          )}
        </div>
        {failed && <ActionError>{ACTION_ERROR}</ActionError>}
      </CommandsBody>
    </>
  );
}
