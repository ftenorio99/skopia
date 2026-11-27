import { describe, expect, it } from "vitest";

import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { getWeatherSource } from "./source";

describe("getWeatherSource (CA10)", () => {
  const brasilia = {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  };

  it("usa a política weather, cache: true e chave derivada das coordenadas e do fuso", () => {
    const sourceA = getWeatherSource(brasilia);
    const sourceRenamed = getWeatherSource({ ...brasilia, name: "Casa" });
    const sourceLisbon = getWeatherSource({
      name: "Lisboa",
      latitude: 38.72,
      longitude: -9.14,
      timeZone: "Europe/Lisbon",
    });

    expect(sourceA).toBe(sourceRenamed);
    expect(sourceLisbon).not.toBe(sourceA);
    expect(sourceA.key).toMatch(/^weather-[0-9a-f]{8}$/);
    expect(sourceA.intervalMs).toBe(refreshPolicies.weather.intervalMs);
    expect(sourceA.staleAfterMs).toBe(refreshPolicies.weather.staleAfterMs);
    expect(sourceA.cache).toBe(true);
  });
});
