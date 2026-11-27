// Modo noturno (SPEC-25): janela por horário, calculada no relógio local do aparelho.
// Funções puras: o banco e o formulário não são confiáveis, e a janela não depende do servidor.

export type NightModeConfig = {
  enabled: boolean;
  start: string;
  end: string;
};

export const DEFAULT_NIGHT_MODE: NightModeConfig = {
  enabled: false,
  start: "22:00",
  end: "06:00",
};

const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

export function isValidTimeOfDay(value: unknown): value is string {
  return typeof value === "string" && TIME_PATTERN.test(value);
}

export function isNightModeConfig(value: unknown): value is NightModeConfig {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  return (
    typeof item.enabled === "boolean" &&
    isValidTimeOfDay(item.start) &&
    isValidTimeOfDay(item.end) &&
    item.start !== item.end
  );
}

function timeToMinutes(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

// Início inclusivo e fim exclusivo. Com start > end a janela atravessa a meia-noite; com
// start == end nunca vale (a configuração já é inválida). Os segundos são ignorados.
export function isNightModeActive(config: NightModeConfig, now: Date): boolean {
  if (!config.enabled) return false;

  const current = now.getHours() * 60 + now.getMinutes();
  const start = timeToMinutes(config.start);
  const end = timeToMinutes(config.end);
  if (start === end) return false;
  if (start < end) return current >= start && current < end;
  return current >= start || current < end;
}
