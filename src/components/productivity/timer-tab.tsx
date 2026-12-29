"use client";

import { unlockAudio } from "@/lib/productivity/alerts";
import { MINUTE_MS, TIMER_PRESETS } from "@/lib/productivity/state";
import type { CountdownView, TimerAction } from "@/lib/productivity/types";

import { ActionError, CommandsBody, DialLabel } from "./commands";
import { CommandButton, Options } from "./controls";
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
        <Options
          label="Durações do timer"
          value={view.durationMs / MINUTE_MS}
          disabled={pending}
          onSelect={(minutes) => send({ kind: "timer", action: "select-duration", minutes })}
          options={TIMER_PRESETS.map((minutes) => ({
            value: minutes as number,
            content: (
              <span className="font-mono font-semibold whitespace-nowrap tabular-nums">
                {minutes} min
              </span>
            ),
          }))}
        />
        <div className="flex justify-center gap-2">
          {status === "completed" ? (
            <CommandButton
              icon="dismiss"
              primary
              disabled={pending}
              onClick={() => send({ kind: "timer", action: "dismiss" })}
            >
              Dispensar
            </CommandButton>
          ) : (
            <>
              {status === "running" ? (
                <CommandButton
                  icon="pause"
                  disabled={pending}
                  onClick={() => send({ kind: "timer", action: "pause" })}
                >
                  Pausar
                </CommandButton>
              ) : (
                <CommandButton
                  icon="play"
                  primary
                  disabled={pending}
                  onClick={() => {
                    void unlockAudio();
                    send({ kind: "timer", action: "start" });
                  }}
                >
                  {status === "paused" ? "Continuar" : "Iniciar"}
                </CommandButton>
              )}
              <CommandButton
                icon="reset"
                disabled={pending || status === "idle"}
                onClick={() => send({ kind: "timer", action: "reset" })}
              >
                Reiniciar
              </CommandButton>
            </>
          )}
        </div>
        {failed && <ActionError>{ACTION_ERROR}</ActionError>}
      </CommandsBody>
    </>
  );
}
