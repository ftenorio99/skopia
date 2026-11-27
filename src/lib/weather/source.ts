import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { defineSource, type Source } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchWeather } from "./fetch-weather";
import { weatherLocationKey } from "./location-key";
import type { WeatherResponse } from "./types";

const sources = new Map<string, Source<WeatherResponse>>();

// Chave derivada das coordenadas e do fuso: local novo nunca lê o cache do anterior (SPEC-24).
export function getWeatherSource(
  location: Pick<WeatherLocation, "latitude" | "longitude" | "timeZone"> & { name?: string },
): Source<WeatherResponse> {
  const key = weatherLocationKey(location);
  let source = sources.get(key);
  if (!source) {
    const expected = {
      latitude: location.latitude,
      longitude: location.longitude,
      timeZone: location.timeZone,
    };
    source = defineSource({
      key,
      fetcher: (signal) => fetchWeather(expected, signal),
      ...refreshPolicies.weather,
      cache: true,
    });
    sources.set(key, source);
  }
  return source;
}
