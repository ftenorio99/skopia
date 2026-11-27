import { describe, expect, it } from "vitest";

import {
  isWeatherLocation,
  MAX_LATITUDE,
  MAX_LONGITUDE,
  MAX_WEATHER_LOCATION_NAME_LENGTH,
  MIN_LATITUDE,
  MIN_LONGITUDE,
  parseCoordinate,
} from "./weather-location";

describe("isWeatherLocation", () => {
  const valid = {
    name: "Brasília",
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  };

  it("aceita um local válido, inclusive nos limites exatos", () => {
    expect(isWeatherLocation(valid)).toBe(true);
    expect(
      isWeatherLocation({
        name: "A".repeat(MAX_WEATHER_LOCATION_NAME_LENGTH),
        latitude: -90,
        longitude: 180,
        timeZone: "UTC",
      }),
    ).toBe(true);
    expect(
      isWeatherLocation({
        name: "B",
        latitude: 90,
        longitude: -180,
        timeZone: "Europe/Lisbon",
      }),
    ).toBe(true);
  });

  it.each([
    ["null", null],
    ["array", []],
    ["texto", "Brasília"],
    ["sem nome", { latitude: -15.79, longitude: -47.88, timeZone: "America/Sao_Paulo" }],
    ["nome vazio", { ...valid, name: "" }],
    ["nome com espaços nas pontas", { ...valid, name: " Brasília " }],
    ["nome com 41 caracteres", { ...valid, name: "A".repeat(41) }],
    ["latitude texto", { ...valid, latitude: "-15.79" }],
    ["latitude NaN", { ...valid, latitude: Number.NaN }],
    ["latitude Infinity", { ...valid, latitude: Number.POSITIVE_INFINITY }],
    ["latitude abaixo de -90", { ...valid, latitude: -90.0001 }],
    ["latitude acima de 90", { ...valid, latitude: 90.0001 }],
    ["longitude abaixo de -180", { ...valid, longitude: -180.0001 }],
    ["longitude acima de 180", { ...valid, longitude: 180.0001 }],
    ["fuso inválido", { ...valid, timeZone: "Mars/Olympus" }],
    ["fuso com espaços", { ...valid, timeZone: " America/Sao_Paulo " }],
  ])("recusa %s", (_, value) => {
    expect(isWeatherLocation(value)).toBe(false);
  });
});

describe("parseCoordinate", () => {
  it("aceita ponto ou vírgula decimal e limites inclusivos", () => {
    expect(parseCoordinate("-15.79", MIN_LATITUDE, MAX_LATITUDE)).toBe(-15.79);
    expect(parseCoordinate("-15,79", MIN_LATITUDE, MAX_LATITUDE)).toBe(-15.79);
    expect(parseCoordinate(" 90 ", MIN_LATITUDE, MAX_LATITUDE)).toBe(90);
    expect(parseCoordinate("-90", MIN_LATITUDE, MAX_LATITUDE)).toBe(-90);
    expect(parseCoordinate("180", MIN_LONGITUDE, MAX_LONGITUDE)).toBe(180);
    expect(parseCoordinate("-180", MIN_LONGITUDE, MAX_LONGITUDE)).toBe(-180);
    expect(parseCoordinate("-0", MIN_LATITUDE, MAX_LATITUDE)).toBe(0);
  });

  it.each(["", "   ", "abc", "Infinity", "NaN", "1e400", "90.0001", "-90.0001", "15,79,1", "0x10"])(
    "recusa %j",
    (raw) => {
      expect(parseCoordinate(raw, MIN_LATITUDE, MAX_LATITUDE)).toBeNull();
    },
  );
});
