import type { WeatherLocation } from "@/lib/preferences/weather-location";
import { defineSource, type Source } from "@/lib/runtime/define-source";
import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { fetchWeather } from "./fetch-weather";
import { weatherLocationKey } from "./location-key";
import type { WeatherResponse } from "./types";

const sources = new Map<string, Source<WeatherResponse>>();

// Clima da camada noturna (SPEC-25): mesma chave de cache da fonte de clima, para abrir com o
// dado que o painel Clima já tinha, mas com a política de baixo consumo.
export function getNightWeatherSource(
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
      ...refreshPolicies.nightWeather,
      cache: true,
    });
    sources.set(key, source);
  }
  return source;
}
