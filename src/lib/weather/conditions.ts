import type { WeatherCondition } from "./types";

export const CONDITION_LABELS: Record<WeatherCondition, string> = {
  clear: "Céu limpo",
  "partly-cloudy": "Parcialmente nublado",
  clouds: "Nublado",
  fog: "Neblina",
  rain: "Chuva",
  snow: "Neve",
  thunderstorm: "Tempestade",
  unknown: "Condição não informada",
};

// Mapeia o código WMO do Open-Meteo; códigos desconhecidos viram "unknown", nunca "clear".
export function conditionFromWmo(code: number | null): WeatherCondition {
  if (code === null || !Number.isInteger(code)) return "unknown";
  if (code === 0 || code === 1) return "clear";
  if (code === 2) return "partly-cloudy";
  if (code === 3) return "clouds";
  if (code === 45 || code === 48) return "fog";
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return "rain";
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return "snow";
  if (code >= 95 && code <= 99) return "thunderstorm";
  return "unknown";
}
