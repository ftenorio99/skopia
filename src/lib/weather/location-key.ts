import type { WeatherLocation } from "@/lib/preferences/weather-location";

// Hash FNV-1a de 32 bits: o nome não entra na chave para não perder o cache ao renomear.
export function weatherLocationKey(
  location: Pick<WeatherLocation, "latitude" | "longitude" | "timeZone"> & { name?: string },
): string {
  const input = `${location.latitude}|${location.longitude}|${location.timeZone}`;
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return `weather-${hash.toString(16).padStart(8, "0")}`;
}
