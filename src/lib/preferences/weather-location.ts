// Tipos, constantes e validação do local do clima (SPEC-24).
import { isValidTimeZone } from "./clocks";

export type WeatherLocation = {
  name: string;
  latitude: number;
  longitude: number;
  timeZone: string;
};

export const MAX_WEATHER_LOCATION_NAME_LENGTH = 40;
export const MIN_LATITUDE = -90;
export const MAX_LATITUDE = 90;
export const MIN_LONGITUDE = -180;
export const MAX_LONGITUDE = 180;

const DECIMAL_PATTERN = /^[+-]?(?:\d+(?:\.\d*)?|\.\d+)(?:[eE][+-]?\d+)?$/;

function isValidCoordinate(value: unknown, min: number, max: number): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
}

// Valida o objeto lido do banco (SPEC-24): os quatro campos são obrigatórios juntos.
export function isWeatherLocation(value: unknown): value is WeatherLocation {
  if (typeof value !== "object" || value === null || Array.isArray(value)) return false;
  const item = value as Record<string, unknown>;
  if (
    typeof item.name !== "string" ||
    item.name.trim() !== item.name ||
    item.name.length === 0 ||
    item.name.length > MAX_WEATHER_LOCATION_NAME_LENGTH
  ) {
    return false;
  }
  if (!isValidCoordinate(item.latitude, MIN_LATITUDE, MAX_LATITUDE)) return false;
  if (!isValidCoordinate(item.longitude, MIN_LONGITUDE, MAX_LONGITUDE)) return false;
  return typeof item.timeZone === "string" && isValidTimeZone(item.timeZone);
}

// Converte uma coordenada vinda do formulário (ponto ou vírgula decimal) dentro dos limites.
export function parseCoordinate(raw: string, min: number, max: number): number | null {
  const normalized = raw.trim().replace(",", ".");
  if (!DECIMAL_PATTERN.test(normalized)) return null;
  const parsed = Number(normalized);
  if (!isValidCoordinate(parsed, min, max)) return null;
  return parsed === 0 ? 0 : parsed;
}
