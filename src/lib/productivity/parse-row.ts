// Linha de `productivity_timers` → estado (SPEC-37). Pura: a linha pode ter qualquer valor
// gravado direto no banco, e o que não for reconhecido vale o `idle` padrão do `kind`.
import { MAX_POMODORO_MINUTES } from "@/lib/preferences/pomodoro-durations";

import { DEFAULT_POMODORO_STATE, DEFAULT_TIMER_STATE, isTimerPreset, MINUTE_MS } from "./state";
import {
  POMODORO_MODES,
  TIMER_STATUSES,
  type PomodoroMode,
  type PomodoroState,
  type TimerKind,
  type TimerState,
  type TimerStatus,
} from "./types";

export type ProductivityRow = {
  mode: string | null;
  status: string;
  durationMs: number;
  endsAt: Date | null;
  remainingMs: number | null;
  completedFocus: number;
};

const MAX_DURATION_MS = MAX_POMODORO_MINUTES * MINUTE_MS;

function isStatus(value: unknown): value is TimerStatus {
  return TIMER_STATUSES.includes(value as TimerStatus);
}

function isMode(value: unknown): value is PomodoroMode {
  return POMODORO_MODES.includes(value as PomodoroMode);
}

function isDuration(value: unknown): value is number {
  return (
    typeof value === "number" && Number.isInteger(value) && value > 0 && value <= MAX_DURATION_MS
  );
}

type Countdown = Pick<PomodoroState, "status" | "durationMs" | "endsAt" | "remainingMs">;

// Status, duração e os campos que cada status exige; null se algo não fecha.
function parseCountdown(row: ProductivityRow): Countdown | null {
  if (!isStatus(row.status) || !isDuration(row.durationMs)) return null;
  const countdown: Countdown = {
    status: row.status,
    durationMs: row.durationMs,
    endsAt: null,
    remainingMs: null,
  };
  if (row.status === "running") {
    const endsAt = row.endsAt instanceof Date ? row.endsAt.getTime() : NaN;
    if (!Number.isFinite(endsAt)) return null;
    countdown.endsAt = endsAt;
  }
  if (row.status === "paused") {
    const { remainingMs } = row;
    if (typeof remainingMs !== "number" || !Number.isInteger(remainingMs)) return null;
    if (remainingMs <= 0 || remainingMs > MAX_DURATION_MS) return null;
    countdown.remainingMs = remainingMs;
  }
  return countdown;
}

export function parsePomodoroRow(row: ProductivityRow | undefined): PomodoroState {
  if (!row) return DEFAULT_POMODORO_STATE;
  const countdown = parseCountdown(row);
  const { completedFocus } = row;
  if (!countdown || !isMode(row.mode)) return DEFAULT_POMODORO_STATE;
  if (!Number.isInteger(completedFocus) || completedFocus < 0) return DEFAULT_POMODORO_STATE;
  return { kind: "pomodoro", mode: row.mode, completedFocus, ...countdown };
}

export function parseTimerRow(row: ProductivityRow | undefined): TimerState {
  if (!row) return DEFAULT_TIMER_STATE;
  const countdown = parseCountdown(row);
  if (!countdown || row.mode !== null) return DEFAULT_TIMER_STATE;
  if (!isTimerPreset(countdown.durationMs / MINUTE_MS)) return DEFAULT_TIMER_STATE;
  return { kind: "timer", ...countdown };
}

export function parseRow(kind: "pomodoro", row: ProductivityRow | undefined): PomodoroState;
export function parseRow(kind: "timer", row: ProductivityRow | undefined): TimerState;
export function parseRow(kind: TimerKind, row: ProductivityRow | undefined) {
  return kind === "pomodoro" ? parsePomodoroRow(row) : parseTimerRow(row);
}
