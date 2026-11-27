import "server-only";

import { WeatherError } from "./errors";

export const DEFAULT_OPEN_METEO_URL = "https://api.open-meteo.com";

// Lida a cada chamada (ADR 0006): vazia vale a API pública; URL fora de http/https falha.
export function readOpenMeteoUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = env.OPEN_METEO_URL?.trim() ?? "";
  if (!raw) return DEFAULT_OPEN_METEO_URL;

  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new WeatherError("not_configured");
  }
  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    throw new WeatherError("not_configured");
  }
  return raw.replace(/\/$/, "");
}
