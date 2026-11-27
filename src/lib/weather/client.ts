import "server-only";

import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { conditionFromWmo } from "./conditions";
import { readOpenMeteoUrl } from "./config";
import { WeatherError } from "./errors";
import type { WeatherDay, WeatherResponse } from "./types";

const REQUEST_TIMEOUT_MS = 10_000;
const MAX_FORECAST_DAYS = 5;
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

type ForecastOptions = {
  signal?: AbortSignal;
  fetcher?: typeof fetch;
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function roundTemperature(value: number): number {
  const rounded = Math.round(value);
  return rounded === 0 ? 0 : rounded;
}

function parseNullableTemp(value: unknown): number | null {
  if (value === null) return null;
  if (!isFiniteNumber(value)) throw new WeatherError("invalid_response");
  return roundTemperature(value);
}

function parseNullableWmo(value: unknown): number | null {
  if (value === null) return null;
  if (!isFiniteNumber(value)) throw new WeatherError("invalid_response");
  return value;
}

// Valida à mão a resposta do /v1/forecast sem expor o corpo do Open-Meteo (ADR 0007).
function parseOpenMeteoBody(
  body: unknown,
  location: WeatherLocation,
): WeatherResponse {
  if (!isRecord(body)) throw new WeatherError("invalid_response");

  const current = body.current;
  const daily = body.daily;
  if (!isRecord(current) || !isRecord(daily)) {
    throw new WeatherError("invalid_response");
  }

  if (!isFiniteNumber(current.temperature_2m) || !isFiniteNumber(current.weather_code)) {
    throw new WeatherError("invalid_response");
  }

  const time = daily.time;
  const codes = daily.weather_code;
  const maxes = daily.temperature_2m_max;
  const mins = daily.temperature_2m_min;

  if (
    !Array.isArray(time) ||
    !Array.isArray(codes) ||
    !Array.isArray(maxes) ||
    !Array.isArray(mins) ||
    time.length === 0 ||
    codes.length !== time.length ||
    maxes.length !== time.length ||
    mins.length !== time.length
  ) {
    throw new WeatherError("invalid_response");
  }

  if (!isFiniteNumber(mins[0]) || !isFiniteNumber(maxes[0])) {
    throw new WeatherError("invalid_response");
  }

  const count = Math.min(time.length, MAX_FORECAST_DAYS);
  const days: WeatherDay[] = [];
  for (let i = 0; i < count; i += 1) {
    const date = time[i];
    if (typeof date !== "string" || !DATE_PATTERN.test(date)) {
      throw new WeatherError("invalid_response");
    }
    const wmo = parseNullableWmo(codes[i]);
    const min = i === 0 ? roundTemperature(mins[0]) : parseNullableTemp(mins[i]);
    const max = i === 0 ? roundTemperature(maxes[0]) : parseNullableTemp(maxes[i]);
    days.push({
      date,
      condition: conditionFromWmo(wmo),
      min,
      max,
    });
  }

  return {
    location: {
      latitude: location.latitude,
      longitude: location.longitude,
      timeZone: location.timeZone,
    },
    current: {
      temperature: roundTemperature(current.temperature_2m),
      condition: conditionFromWmo(current.weather_code),
    },
    today: {
      min: roundTemperature(mins[0]),
      max: roundTemperature(maxes[0]),
    },
    days,
  };
}

export async function getForecast(
  location: WeatherLocation,
  options: ForecastOptions = {},
): Promise<WeatherResponse> {
  const baseUrl = readOpenMeteoUrl();
  const url = new URL(`${baseUrl}/v1/forecast`);
  url.searchParams.set("latitude", String(location.latitude));
  url.searchParams.set("longitude", String(location.longitude));
  url.searchParams.set("timezone", location.timeZone);
  url.searchParams.set("forecast_days", String(MAX_FORECAST_DAYS));
  url.searchParams.set("current", "temperature_2m,weather_code");
  url.searchParams.set("daily", "weather_code,temperature_2m_max,temperature_2m_min");

  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  const signal = options.signal ? AbortSignal.any([options.signal, timeout]) : timeout;
  const fetcher = options.fetcher ?? fetch;

  let response: Response;
  try {
    response = await fetcher(url.toString(), {
      signal,
      headers: { Accept: "application/json" },
    });
  } catch {
    throw new WeatherError("unavailable");
  }

  if (response.status === 429) throw new WeatherError("rate_limited");
  if (response.status >= 500) throw new WeatherError("unavailable");
  if (!response.ok) throw new WeatherError("invalid_response");

  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new WeatherError("invalid_response");
  }

  return parseOpenMeteoBody(body, location);
}
