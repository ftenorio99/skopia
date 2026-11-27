import { describe, expect, it } from "vitest";

import { weatherLocationKey } from "./location-key";

describe("weatherLocationKey (CA10)", () => {
  const brasilia = {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  };

  it("gera weather- mais 8 dígitos hex e mantém a mesma chave ao trocar só o nome", () => {
    const key = weatherLocationKey(brasilia);
    expect(key).toMatch(/^weather-[0-9a-f]{8}$/);
    expect(weatherLocationKey({ ...brasilia, name: "Plano Piloto" })).toBe(key);
  });

  it("muda a chave quando muda latitude, longitude ou fuso", () => {
    const base = weatherLocationKey(brasilia);
    expect(weatherLocationKey({ ...brasilia, latitude: -15.8 })).not.toBe(base);
    expect(weatherLocationKey({ ...brasilia, longitude: -47.89 })).not.toBe(base);
    expect(weatherLocationKey({ ...brasilia, timeZone: "UTC" })).not.toBe(base);
  });
});
