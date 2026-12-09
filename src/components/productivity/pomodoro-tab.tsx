"use client";

import {
  PRODUCTIVITY_OPTION_CLASS,
  PRODUCTIVITY_PRIMARY_CLASS,
  PRODUCTIVITY_SECONDARY_CLASS,
} from "@/lib/cabine-v2/classes";
import type { PomodoroDurations } from "@/lib/preferences/pomodoro-durations";
import { unlockAudio } from "@/lib/productivity/alerts";
import type { PomodoroAction, PomodoroMode, PomodoroView } from "@/lib/productivity/types";
import { filledMarkers, sessionsLabel } from "@/lib/productivity/view";

import { ControlGlyph } from "./control-icons";
import { ACTION_ERROR, CountdownDial } from "./countdown-display";
import { ActionError, CommandsBody, DialLabel } from "./commands";

const MODES: { mode: PomodoroMode; label: string; key: keyof PomodoroDurations }[] = [
  { mode: "focus", label: "Foco", key: "focus" },
  { mode: "short-break", label: "Pausa curta", key: "shortBreak" },
  { mode: "long-break", label: "Pausa longa", key: "longBreak" },
];

export const MODE_LABELS: Record<PomodoroMode, string> = {
  focus: "Foco",
  "short-break": "Pausa curta",
  "long-break": "Pausa longa",
};

type Send = (action: PomodoroAction) => void;

function Controls({
  status,
  disabled,
  send,
}: {
  status: PomodoroView["status"];
  disabled: boolean;
  send: Send;
}) {
  const command = (action: Exclude<PomodoroAction["action"], "select-mode">) => () => {
    if (action === "start") void unlockAudio();
    send({ kind: "pomodoro", action });
  };

  if (status === "completed") {
    return (
      <>
        <button
          type="button"
          disabled={disabled}
          onClick={command("next-phase")}
          className={PRODUCTIVITY_PRIMARY_CLASS}
        >
          <ControlGlyph icon="next" />
          Próxima fase
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={command("dismiss")}
          className={PRODUCTIVITY_SECONDARY_CLASS}
        >
          <ControlGlyph icon="dismiss" />
          Dispensar
        </button>
      </>
    );
  }
  const running = status === "running";
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={command(running ? "pause" : "start")}
        className={running ? PRODUCTIVITY_SECONDARY_CLASS : PRODUCTIVITY_PRIMARY_CLASS}
      >
        <ControlGlyph icon={running ? "pause" : "play"} />
        {running ? "Pausar" : status === "paused" ? "Continuar" : "Iniciar"}
      </button>
      <button
        type="button"
        disabled={disabled || status === "idle"}
        onClick={command("reset")}
        className={PRODUCTIVITY_SECONDARY_CLASS}
      >
        <ControlGlyph icon="reset" />
        Reiniciar
      </button>
    </>
  );
}

// Aba Pomodoro (SPEC-37; Cabine v2 na SPEC-68): o mostrador vai para a área `dial` e as
// opções e os controles para a área `body` da grade do painel. `expired`: a contagem chegou a
// zero no aparelho e o servidor ainda não respondeu; a tela já mostra "Concluído", e o
// contador soma depois da busca.
export function PomodoroTab({
  view,
  durations,
  clockOffsetMs,
  expired,
  pending,
  failed,
  send,
}: {
  view: PomodoroView;
  durations: PomodoroDurations;
  clockOffsetMs: number;
  expired: boolean;
  pending: boolean;
  failed: boolean;
  send: Send;
}) {
  const status = view.status === "running" && expired ? "completed" : view.status;
  const filled = filledMarkers(view.completedFocus);

  return (
    <>
      <CountdownDial
        view={view}
        clockOffsetMs={clockOffsetMs}
        expired={expired}
        label={
          <DialLabel completed={status === "completed"}>
            {status === "completed" ? "Concluído" : MODE_LABELS[view.mode]}
          </DialLabel>
        }
        status={
          <div className="flex flex-col items-center gap-1">
            {status === "paused" && <p className="text-xs text-v2-foreground">Pausado</p>}
            <div className="flex items-center gap-2">
              <span aria-hidden="true" className="flex gap-1">
                {[0, 1, 2, 3].map((index) => (
                  <span
                    key={index}
                    data-filled={index < filled}
                    className="size-2 rounded-full border-[1.5px] border-v2-accent data-[filled=true]:bg-v2-accent"
                  />
                ))}
              </span>
              <span className="font-mono text-xs text-v2-muted tabular-nums precision:tracking-[0.12em] precision:uppercase cockpit:tracking-[0.08em] cockpit:uppercase">
                {sessionsLabel(view.completedFocus)}
              </span>
            </div>
          </div>
        }
      />

      <CommandsBody>
        {status !== "completed" && (
          <div role="group" aria-label="Fases do pomodoro" className="flex gap-1.5">
            {MODES.map(({ mode, label, key }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view.mode === mode}
                disabled={pending}
                onClick={() => send({ kind: "pomodoro", action: "select-mode", mode })}
                className={PRODUCTIVITY_OPTION_CLASS}
              >
                <span className="font-semibold whitespace-nowrap">{label}</span>
                <span className="font-mono text-xs whitespace-nowrap text-v2-muted tabular-nums">
                  {durations[key]} min
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-center gap-2">
          <Controls status={status} disabled={pending} send={send} />
        </div>
        {failed && <ActionError>{ACTION_ERROR}</ActionError>}
      </CommandsBody>
    </>
  );
}
