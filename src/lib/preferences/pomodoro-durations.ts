// Durações do pomodoro (SPEC-37), em minutos inteiros. Funções puras: o banco e o formulário
// não são confiáveis.

export type PomodoroDurations = {
  focus: number;
  shortBreak: number;
  longBreak: number;
};

export const MIN_POMODORO_MINUTES = 1;
export const MAX_POMODORO_MINUTES = 180;

export const DEFAULT_POMODORO_DURATIONS: PomodoroDurations = Object.freeze({
  focus: 25,
  shortBreak: 5,
  longBreak: 15,
});

export function isPomodoroMinutes(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isInteger(value) &&
    value >= MIN_POMODORO_MINUTES &&
    value <= MAX_POMODORO_MINUTES
  );
}

export function isPomodoroDurations(value: unknown): value is PomodoroDurations {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    isPomodoroMinutes(item.focus) &&
    isPomodoroMinutes(item.shortBreak) &&
    isPomodoroMinutes(item.longBreak)
  );
}

// Texto do formulário → minutos, ou null. Só dígitos, depois de tirar os espaços em volta:
// vazio, sinal, decimal e qualquer letra são recusados.
export function parsePomodoroMinutes(raw: unknown): number | null {
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!/^\d{1,4}$/.test(text)) return null;
  const minutes = Number(text);
  return isPomodoroMinutes(minutes) ? minutes : null;
}
