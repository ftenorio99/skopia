"use client";

import type { PomodoroDurations } from "@/lib/preferences/pomodoro-durations";
import { unlockAudio } from "@/lib/productivity/alerts";
import type { PomodoroAction, PomodoroMode, PomodoroView } from "@/lib/productivity/types";
import { filledMarkers, sessionsLabel } from "@/lib/productivity/view";

import {
  ACTION_ERROR,
  CountdownDisplay,
  LABEL_CLASS,
  OPTION_BUTTON_CLASS,
  PRIMARY_BUTTON_CLASS,
  SECONDARY_BUTTON_CLASS,
} from "./countdown-display";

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
          className={PRIMARY_BUTTON_CLASS}
        >
          Próxima fase
        </button>
        <button
          type="button"
          disabled={disabled}
          onClick={command("dismiss")}
          className={SECONDARY_BUTTON_CLASS}
        >
          Dispensar
        </button>
      </>
    );
  }
  const main =
    status === "running"
      ? { label: "Pausar", action: "pause" as const, className: SECONDARY_BUTTON_CLASS }
      : {
          label: status === "paused" ? "Continuar" : "Iniciar",
          action: "start" as const,
          className: PRIMARY_BUTTON_CLASS,
        };
  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={command(main.action)}
        className={main.className}
      >
        {main.label}
      </button>
      <button
        type="button"
        disabled={disabled || status === "idle"}
        onClick={command("reset")}
        className={SECONDARY_BUTTON_CLASS}
      >
        Reiniciar
      </button>
    </>
  );
}

// Aba Pomodoro (SPEC-37). `expired`: a contagem chegou a zero no aparelho e o servidor ainda
// não respondeu; a tela já mostra "Concluído", e o contador soma depois da busca.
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
          {status === "completed" ? "Concluído" : MODE_LABELS[view.mode]}
          {status === "paused" && <span className="ml-2 text-foreground">Pausado</span>}
        </p>
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="flex gap-1">
            {[0, 1, 2, 3].map((index) => (
              <span
                key={index}
                data-filled={index < filled}
                className="size-2.5 rounded-full border border-accent data-[filled=true]:bg-accent"
              />
            ))}
          </span>
          <span className="font-mono text-xs text-muted-foreground tabular-nums">
            {sessionsLabel(view.completedFocus)}
          </span>
        </div>
      </div>

      <div className="flex flex-col gap-3">
        {status !== "completed" && (
          <div role="group" aria-label="Fases do pomodoro" className="flex gap-1">
            {MODES.map(({ mode, label, key }) => (
              <button
                key={mode}
                type="button"
                aria-pressed={view.mode === mode}
                disabled={pending}
                onClick={() => send({ kind: "pomodoro", action: "select-mode", mode })}
                className={OPTION_BUTTON_CLASS}
              >
                <span>{label}</span>
                <span className="font-mono text-xs whitespace-nowrap tabular-nums">
                  {durations[key]} min
                </span>
              </button>
            ))}
          </div>
        )}
        <div className="flex justify-center gap-2">
          <Controls status={status} disabled={pending} send={send} />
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
