import { afterEach, describe, expect, it, vi } from "vitest";

import { UnauthorizedError } from "@/lib/runtime/fetch-json";

import { fetchWeather, WeatherFetchError, WeatherUnauthorizedError } from "./fetch-weather";
import type { WeatherResponse } from "./types";

const LOCATION = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

const VALID_RESPONSE: WeatherResponse = {
  location: {
    latitude: -15.79,
    longitude: -47.88,
    timeZone: "America/Sao_Paulo",
  },
  current: { temperature: 28, condition: "partly-cloudy" },
  today: { min: 18, max: 30 },
  days: [{ date: "2026-01-15", condition: "partly-cloudy", min: 18, max: 30 }],
};

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("fetchWeather (CA9)", () => {
  it("traduz 401 em WeatherUnauthorizedError que estende UnauthorizedError", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "unauthorized" }, { status: 401 })),
    );

    const promise = fetchWeather(LOCATION, new AbortController().signal);
    await expect(promise).rejects.toBeInstanceOf(WeatherUnauthorizedError);
    await expect(promise).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("remove o prefixo weather_ dos erros da API", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "weather_rate_limited" }, { status: 429 })),
    );

    await expect(fetchWeather(LOCATION, new AbortController().signal)).rejects.toEqual(
      new WeatherFetchError("rate_limited"),
    );
  });

  it("falha com location_changed quando a resposta traz outro local", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        Response.json({
          ...VALID_RESPONSE,
          location: { latitude: 38.72, longitude: -9.14, timeZone: "Europe/Lisbon" },
        }),
      ),
    );

    await expect(fetchWeather(LOCATION, new AbortController().signal)).rejects.toEqual(
      new WeatherFetchError("location_changed"),
    );
  });

  it("devolve a previsão quando o local bate", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(VALID_RESPONSE)));
    const data = await fetchWeather(LOCATION, new AbortController().signal);
    expect(data).toEqual(VALID_RESPONSE);
  });
});
