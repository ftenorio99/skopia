// Máquina de estados do pomodoro e do timer (SPEC-37), pura: o servidor aplica cada ação
// sobre a linha bloqueada, com o próprio relógio (`now`, em ms).
import {
  DEFAULT_POMODORO_DURATIONS,
  type PomodoroDurations,
} from "@/lib/preferences/pomodoro-durations";

import type {
  PomodoroAction,
  PomodoroMode,
  PomodoroState,
  ProductivityAction,
  ProductivityResponse,
  ProductivityState,
  TimerAction,
  TimerState,
} from "./types";

export const MINUTE_MS = 60_000;

// Durações prontas do timer, em minutos.
export const TIMER_PRESETS: readonly number[] = [5, 10, 15, 30];

export const DEFAULT_TIMER_MINUTES = 5;

export function isTimerPreset(value: unknown): value is number {
  return typeof value === "number" && TIMER_PRESETS.includes(value);
}

const DURATION_KEYS: Record<PomodoroMode, keyof PomodoroDurations> = {
  focus: "focus",
  "short-break": "shortBreak",
  "long-break": "longBreak",
};

export function modeDurationMs(mode: PomodoroMode, durations: PomodoroDurations): number {
  return durations[DURATION_KEYS[mode]] * MINUTE_MS;
}

export const DEFAULT_POMODORO_STATE: PomodoroState = Object.freeze({
  kind: "pomodoro",
  mode: "focus",
  status: "idle",
  durationMs: modeDurationMs("focus", DEFAULT_POMODORO_DURATIONS),
  endsAt: null,
  remainingMs: null,
  completedFocus: 0,
});

export const DEFAULT_TIMER_STATE: TimerState = Object.freeze({
  kind: "timer",
  status: "idle",
  durationMs: DEFAULT_TIMER_MINUTES * MINUTE_MS,
  endsAt: null,
  remainingMs: null,
});

// Fase depois de concluir `mode`. `completedFocus` já inclui o foco que acabou de terminar.
export function nextMode(mode: PomodoroMode, completedFocus: number): PomodoroMode {
  if (mode !== "focus") return "focus";
  return completedFocus > 0 && completedFocus % 4 === 0 ? "long-break" : "short-break";
}

// Fecha a contagem vencida (`endsAt <= now`, o próprio instante conta). Um foco concluído
// soma 1 ao contador; sobre `completed`, nada muda, então nunca soma duas vezes.
export function settle<S extends ProductivityState>(state: S, now: number): S {
  if (state.status !== "running" || state.endsAt === null || state.endsAt > now) return state;
  const completed = { ...state, status: "completed", endsAt: null, remainingMs: null } as S;
  if (completed.kind === "pomodoro" && completed.mode === "focus") {
    return { ...completed, completedFocus: completed.completedFocus + 1 };
  }
  return completed;
}

function idle<S extends ProductivityState>(state: S, durationMs: number): S {
  return { ...state, status: "idle", durationMs, endsAt: null, remainingMs: null };
}

function run<S extends ProductivityState>(
  state: S,
  durationMs: number,
  remainingMs: number,
  now: number,
): S {
  return { ...state, status: "running", durationMs, endsAt: now + remainingMs, remainingMs: null };
}

// Começar, continuar e pausar valem igual no pomodoro e no timer.
function applyCommon<S extends ProductivityState>(
  state: S,
  command: "start" | "pause",
  idleDurationMs: number,
  now: number,
): S {
  if (command === "start") {
    if (state.status === "idle") return run(state, idleDurationMs, idleDurationMs, now);
    if (state.status === "paused") return run(state, state.durationMs, state.remainingMs ?? 0, now);
    return state;
  }
  // `pause`: o `settle` já fechou a contagem vencida, então aqui o restante é positivo.
  if (state.status !== "running" || state.endsAt === null) return state;
  return { ...state, status: "paused", endsAt: null, remainingMs: state.endsAt - now };
}

function applyPomodoro(
  state: PomodoroState,
  action: PomodoroAction,
  durations: PomodoroDurations,
  now: number,
): PomodoroState {
  switch (action.action) {
    case "select-mode":
      return idle({ ...state, mode: action.mode }, modeDurationMs(action.mode, durations));
    case "start":
    case "pause":
      return applyCommon(state, action.action, modeDurationMs(state.mode, durations), now);
    case "reset":
      if (state.status !== "running" && state.status !== "paused") return state;
      return idle(state, modeDurationMs(state.mode, durations));
    case "next-phase": {
      if (state.status !== "completed") return state;
      const mode = nextMode(state.mode, state.completedFocus);
      const durationMs = modeDurationMs(mode, durations);
      return run({ ...state, mode }, durationMs, durationMs, now);
    }
    case "dismiss":
      if (state.status !== "completed") return state;
      return idle(state, modeDurationMs(state.mode, durations));
  }
}

function applyTimer(state: TimerState, action: TimerAction, now: number): TimerState {
  switch (action.action) {
    case "select-duration":
      return idle(state, action.minutes * MINUTE_MS);
    case "start":
    case "pause":
      return applyCommon(state, action.action, state.durationMs, now);
    case "reset":
      if (state.status !== "running" && state.status !== "paused") return state;
      return idle(state, state.durationMs);
    case "dismiss":
      if (state.status !== "completed") return state;
      return idle(state, state.durationMs);
  }
}

// Aplica a ação sobre o estado já fechado pelo `settle`. Ação que não vale no status
// encontrado devolve o estado sem mudança. `durations` vale só para o pomodoro.
export function applyAction<S extends ProductivityState>(
  state: S,
  action: ProductivityAction,
  durations: PomodoroDurations,
  now: number,
): S {
  const settled = settle(state, now);
  if (settled.kind === "pomodoro" && action.kind === "pomodoro") {
    return applyPomodoro(settled, action, durations, now) as S;
  }
  if (settled.kind === "timer" && action.kind === "timer") {
    return applyTimer(settled, action, now) as S;
  }
  return settled;
}

function iso(value: number | null): string | null {
  return value === null ? null : new Date(value).toISOString();
}

// Corpo da resposta da API. O pomodoro parado mostra a duração das preferências atuais da fase;
// a contagem rodando ou pausada guarda a própria.
export function toProductivityResponse(
  pomodoro: PomodoroState,
  timer: TimerState,
  durations: PomodoroDurations,
  now: number,
): ProductivityResponse {
  const pomodoroDurationMs =
    pomodoro.status === "idle" ? modeDurationMs(pomodoro.mode, durations) : pomodoro.durationMs;
  return {
    pomodoro: {
      mode: pomodoro.mode,
      status: pomodoro.status,
      durationMs: pomodoroDurationMs,
      endsAt: iso(pomodoro.endsAt),
      remainingMs: pomodoro.remainingMs,
      completedFocus: pomodoro.completedFocus,
    },
    timer: {
      status: timer.status,
      durationMs: timer.durationMs,
      endsAt: iso(timer.endsAt),
      remainingMs: timer.remainingMs,
    },
    durations: { ...durations },
    serverNow: new Date(now).toISOString(),
  };
}
