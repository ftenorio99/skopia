// Busca de `GET /api/weather` no navegador, com erros traduzidos (ADR 0007).
import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import type { WeatherResponse } from "./types";

const PREFIX = "weather_";

export class WeatherUnauthorizedError extends UnauthorizedError {
  constructor() {
    super();
    this.name = "WeatherUnauthorizedError";
  }
}

export class WeatherFetchError extends Error {
  readonly code: string;

  constructor(code: string) {
    super(`Falha ao buscar o clima: ${code}`);
    this.name = "WeatherFetchError";
    this.code = code;
  }
}

async function readBody(response: Response): Promise<Record<string, unknown> | null> {
  try {
    const body: unknown = await response.json();
    return typeof body === "object" && body !== null && !Array.isArray(body)
      ? (body as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
}

function isSameLocation(
  actual: unknown,
  expected: Pick<WeatherLocation, "latitude" | "longitude" | "timeZone">,
): boolean {
  if (typeof actual !== "object" || actual === null || Array.isArray(actual)) return false;
  const loc = actual as Record<string, unknown>;
  return (
    loc.latitude === expected.latitude &&
    loc.longitude === expected.longitude &&
    loc.timeZone === expected.timeZone
  );
}

export async function fetchWeather(
  expected: Pick<WeatherLocation, "latitude" | "longitude" | "timeZone">,
  signal: AbortSignal,
): Promise<WeatherResponse> {
  const response = await fetch("/api/weather", { signal });
  if (response.status === 401) throw new WeatherUnauthorizedError();

  const body = await readBody(response);
  if (response.status !== 200) {
    const error = body?.error;
    if (typeof error !== "string") throw new WeatherFetchError("unknown");
    throw new WeatherFetchError(error.startsWith(PREFIX) ? error.slice(PREFIX.length) : error);
  }

  if (
    !body ||
    typeof body.current !== "object" ||
    body.current === null ||
    typeof body.today !== "object" ||
    body.today === null ||
    !Array.isArray(body.days)
  ) {
    throw new WeatherFetchError("invalid_body");
  }

  if (!isSameLocation(body.location, expected)) {
    throw new WeatherFetchError("location_changed");
  }

  return body as WeatherResponse;
}
