// Tipos, constantes e formatação pura dos relógios do painel Hoje (SPEC-12).

export type ClockConfig = {
  timeZone: string;
  label: string | null;
};

export const MAX_CLOCKS = 4;
export const MAX_CLOCK_LABEL_LENGTH = 30;
export const MAX_TIMEZONE_LENGTH = 64;

export const COMMON_TIMEZONES: readonly string[] = [
  "America/Sao_Paulo",
  "America/New_York",
  "America/Chicago",
  "America/Denver",
  "America/Los_Angeles",
  "America/Toronto",
  "America/Mexico_City",
  "America/Argentina/Buenos_Aires",
  "Europe/London",
  "Europe/Lisbon",
  "Europe/Paris",
  "Europe/Berlin",
  "Europe/Madrid",
  "Europe/Rome",
  "Asia/Tokyo",
  "Asia/Seoul",
  "Asia/Shanghai",
  "Asia/Singapore",
  "Asia/Dubai",
  "Australia/Sydney",
  "Pacific/Auckland",
  "UTC",
];

// Valida se o fuso é um identificador IANA aceito pelo Intl.DateTimeFormat dentro do limite.
export function isValidTimeZone(timeZone: string): boolean {
  if (timeZone.length === 0 || timeZone.length > MAX_TIMEZONE_LENGTH) return false;
  if (timeZone.trim() !== timeZone) return false;
  try {
    new Intl.DateTimeFormat("pt-BR", { timeZone });
    return true;
  } catch {
    return false;
  }
}

// Nome curto derivado do fuso IANA (último segmento após `/`, trocando `_` por espaço).
export function formatTimeZoneShortName(timeZone: string): string {
  const segment = timeZone.split("/").at(-1) ?? timeZone;
  return segment.replaceAll("_", " ");
}

// Hora em 24h (`HH:mm`), usando hourCycle h23 para evitar "24:00" à meia-noite.
export function formatClockTime(date: Date, timeZone?: string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
    ...(timeZone ? { timeZone } : {}),
  }).format(date);
}

// Data por extenso em português no fuso local do navegador (ex.: "quinta-feira, 15 de janeiro").
export function formatTodayDate(date: Date): string {
  return new Intl.DateTimeFormat("pt-BR", {
    weekday: "long",
    day: "numeric",
    month: "long",
  }).format(date);
}
