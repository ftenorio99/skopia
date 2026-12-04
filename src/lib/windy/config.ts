import type { WeatherLocation } from "../preferences/weather-location";

export const DEFAULT_WINDY_EMBED_URL = "https://embed.windy.com/embed.html";
export const DEFAULT_WINDY_ORIGIN = "https://embed.windy.com";

export class WindyConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "WindyConfigError";
  }
}

function isControlledTestEnvironment(env: Record<string, string | undefined>): boolean {
  return env.NODE_ENV === "test" || env.PLAYWRIGHT_TEST === "1" || env.E2E_TEST === "1";
}

function isLoopbackHost(hostname: string): boolean {
  return hostname === "127.0.0.1" || hostname === "localhost";
}

function resolveAppOrigin(env: Record<string, string | undefined>): string | null {
  const raw = env.BETTER_AUTH_URL?.trim();
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    return null;
  }
}

function validateBaseUrl(
  raw: string,
  env: Record<string, string | undefined>,
): { parsed: URL; normalized: string } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    throw new WindyConfigError("WINDY_EMBED_URL inválida.");
  }

  if (parsed.username || parsed.password) {
    throw new WindyConfigError("WINDY_EMBED_URL não pode conter credenciais.");
  }
  if (parsed.search || parsed.hash) {
    throw new WindyConfigError("WINDY_EMBED_URL não pode conter query ou fragmento.");
  }

  const appOrigin = resolveAppOrigin(env);
  if (appOrigin && parsed.origin === appOrigin) {
    throw new WindyConfigError("WINDY_EMBED_URL não pode apontar para a mesma origem do skopia.");
  }

  const isOfficial =
    parsed.protocol === "https:" &&
    parsed.origin === DEFAULT_WINDY_ORIGIN &&
    parsed.pathname === "/embed.html";

  if (isOfficial) {
    return { parsed, normalized: DEFAULT_WINDY_EMBED_URL };
  }

  if (
    isControlledTestEnvironment(env) &&
    parsed.protocol === "http:" &&
    isLoopbackHost(parsed.hostname)
  ) {
    return { parsed, normalized: parsed.toString() };
  }

  throw new WindyConfigError(
    "WINDY_EMBED_URL deve ser https://embed.windy.com/embed.html em produção.",
  );
}

// Lê e valida a URL base do embed (A1): em produção aceita apenas a origem oficial HTTPS do
// Windy; endpoints alternativos em loopback são aceitos apenas em ambiente de teste controlado.
export function readWindyEmbedUrl(env: Record<string, string | undefined> = process.env): string {
  const raw = env.WINDY_EMBED_URL?.trim() ?? "";
  if (!raw) return DEFAULT_WINDY_EMBED_URL;
  return validateBaseUrl(raw, env).normalized;
}

// Origem permitida para a diretiva `frame-src` da CSP, coerente com `readWindyEmbedUrl`.
export function buildWindyCspFrameSrc(
  env: Record<string, string | undefined> = process.env,
): string {
  return new URL(readWindyEmbedUrl(env)).origin;
}

function assertValidCoordinates(location: Pick<WeatherLocation, "latitude" | "longitude">): void {
  const { latitude, longitude } = location;
  if (!Number.isFinite(latitude) || latitude < -90 || latitude > 90) {
    throw new WindyConfigError("Latitude inválida para o mapa Windy.");
  }
  if (!Number.isFinite(longitude) || longitude < -180 || longitude > 180) {
    throw new WindyConfigError("Longitude inválida para o mapa Windy.");
  }
}

// Monta a URL completa do iframe oficial do Windy com camada inicial `wind`.
export function buildWindyEmbedUrl(
  baseUrl: string,
  location: Pick<WeatherLocation, "latitude" | "longitude">,
): string {
  assertValidCoordinates(location);
  let parsed: URL;
  try {
    parsed = new URL(baseUrl);
  } catch {
    throw new WindyConfigError("URL base inválida para o mapa Windy.");
  }
  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    throw new WindyConfigError("URL base do mapa Windy contém partes não permitidas.");
  }
  const isOfficial =
    parsed.protocol === "https:" &&
    parsed.origin === DEFAULT_WINDY_ORIGIN &&
    parsed.pathname === "/embed.html";
  const isLoopback = parsed.protocol === "http:" && isLoopbackHost(parsed.hostname);
  if (!isOfficial && !isLoopback) {
    throw new WindyConfigError("Origem inválida para o mapa Windy.");
  }

  const url = new URL(isOfficial ? DEFAULT_WINDY_EMBED_URL : parsed.toString());
  const lat = String(location.latitude);
  const lon = String(location.longitude);

  url.searchParams.set("lat", lat);
  url.searchParams.set("lon", lon);
  url.searchParams.set("detailLat", lat);
  url.searchParams.set("detailLon", lon);
  url.searchParams.set("overlay", "wind");
  url.searchParams.set("product", "ecmwf");
  url.searchParams.set("level", "surface");
  url.searchParams.set("zoom", "8");
  url.searchParams.set("type", "map");

  return url.toString();
}

// Monta o link externo para abrir a mesma localização diretamente no site do Windy.
export function buildWindyExternalUrl(
  location: Pick<WeatherLocation, "latitude" | "longitude">,
): string {
  assertValidCoordinates(location);
  return `https://www.windy.com/${location.latitude}/${location.longitude}`;
}
