// Tipos do pomodoro e do timer sincronizados no servidor (SPEC-37).
import type { PomodoroDurations } from "@/lib/preferences/pomodoro-durations";

export type TimerKind = "pomodoro" | "timer";
export type PomodoroMode = "focus" | "short-break" | "long-break";
export type TimerStatus = "idle" | "running" | "paused" | "completed";

export const TIMER_KINDS: readonly TimerKind[] = ["pomodoro", "timer"];
export const POMODORO_MODES: readonly PomodoroMode[] = ["focus", "short-break", "long-break"];
export const TIMER_STATUSES: readonly TimerStatus[] = ["idle", "running", "paused", "completed"];

// Estado de uma contagem no servidor. `endsAt` (ms desde a época, relógio do servidor) só em
// `running`; `remainingMs` só em `paused`.
type CountdownState = {
  status: TimerStatus;
  durationMs: number;
  endsAt: number | null;
  remainingMs: number | null;
};

export type PomodoroState = CountdownState & {
  kind: "pomodoro";
  mode: PomodoroMode;
  completedFocus: number;
};

export type TimerState = CountdownState & { kind: "timer" };

export type ProductivityState = PomodoroState | TimerState;

export type PomodoroCommand = "start" | "pause" | "reset" | "next-phase" | "dismiss";
export type TimerCommand = "start" | "pause" | "reset" | "dismiss";

export type PomodoroAction =
  | { kind: "pomodoro"; action: "select-mode"; mode: PomodoroMode }
  | { kind: "pomodoro"; action: PomodoroCommand };

export type TimerAction =
  | { kind: "timer"; action: "select-duration"; minutes: number }
  | { kind: "timer"; action: TimerCommand };

export type ProductivityAction = PomodoroAction | TimerAction;

// Corpo de `GET` e `POST /api/productivity`.
export type CountdownView = {
  status: TimerStatus;
  durationMs: number;
  endsAt: string | null;
  remainingMs: number | null;
};

export type PomodoroView = CountdownView & { mode: PomodoroMode; completedFocus: number };

export type ProductivityResponse = {
  pomodoro: PomodoroView;
  timer: CountdownView;
  durations: PomodoroDurations;
  serverNow: string;
};

// O que o navegador guarda: a resposta e a diferença entre o relógio do servidor e o do
// aparelho, medida quando ela chegou.
export type ProductivitySnapshot = ProductivityResponse & { clockOffsetMs: number };
