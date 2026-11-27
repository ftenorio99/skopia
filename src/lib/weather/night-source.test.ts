import { describe, expect, it } from "vitest";

import { refreshPolicies } from "@/lib/runtime/refresh-policies";

import { getNightWeatherSource } from "./night-source";
import { getWeatherSource } from "./source";

describe("getNightWeatherSource (CA11)", () => {
  const brasilia = {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  };

  it("usa a política de baixo consumo, cache e a mesma chave da fonte de clima", () => {
    const night = getNightWeatherSource(brasilia);
    const day = getWeatherSource(brasilia);

    expect(night.key).toBe(day.key);
    expect(night.intervalMs).toBe(refreshPolicies.nightWeather.intervalMs);
    expect(night.staleAfterMs).toBe(refreshPolicies.nightWeather.staleAfterMs);
    expect(night.cache).toBe(true);
    expect(getNightWeatherSource({ ...brasilia, name: "Casa" })).toBe(night);
  });

  it("muda a fonte quando mudam as coordenadas ou o fuso", () => {
    const lisbon = getNightWeatherSource({
      name: "Lisboa",
      latitude: 38.72,
      longitude: -9.14,
      timeZone: "Europe/Lisbon",
    });
    expect(lisbon.key).not.toBe(getNightWeatherSource(brasilia).key);
  });
});
