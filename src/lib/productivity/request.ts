// Validação do corpo de `POST /api/productivity` (SPEC-37). Pura: o corpo vem do navegador
// e não é confiável. Qualquer campo a mais, faltando ou fora das opções recusa o envio.
import { isTimerPreset } from "./state";
import { POMODORO_MODES, type PomodoroMode, type ProductivityAction } from "./types";

export const MAX_BODY_BYTES = 1024;

const POMODORO_COMMANDS = ["start", "pause", "reset", "next-phase", "dismiss"] as const;
const TIMER_COMMANDS = ["start", "pause", "reset", "dismiss"] as const;

function hasExactKeys(value: Record<string, unknown>, keys: readonly string[]): boolean {
  const own = Object.keys(value);
  return own.length === keys.length && keys.every((key) => Object.hasOwn(value, key));
}

function includes<T extends string>(list: readonly T[], value: unknown): value is T {
  return typeof value === "string" && (list as readonly string[]).includes(value);
}

export function parseProductivityRequest(body: unknown): ProductivityAction | null {
  if (typeof body !== "object" || body === null || Array.isArray(body)) return null;
  const value = body as Record<string, unknown>;
  const { kind, action } = value;

  if (kind === "pomodoro") {
    if (action === "select-mode") {
      if (!hasExactKeys(value, ["kind", "action", "mode"])) return null;
      if (!includes<PomodoroMode>(POMODORO_MODES, value.mode)) return null;
      return { kind, action, mode: value.mode };
    }
    if (!includes(POMODORO_COMMANDS, action)) return null;
    if (!hasExactKeys(value, ["kind", "action"])) return null;
    return { kind, action };
  }

  if (kind === "timer") {
    if (action === "select-duration") {
      if (!hasExactKeys(value, ["kind", "action", "minutes"])) return null;
      if (!isTimerPreset(value.minutes)) return null;
      return { kind, action, minutes: value.minutes };
    }
    if (!includes(TIMER_COMMANDS, action)) return null;
    if (!hasExactKeys(value, ["kind", "action"])) return null;
    return { kind, action };
  }

  return null;
}
