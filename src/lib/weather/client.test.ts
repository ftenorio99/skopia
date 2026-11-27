// @vitest-environment node
import { afterEach, describe, expect, it, vi } from "vitest";

import { getForecast } from "./client";
import { WeatherError } from "./errors";

const LOCATION = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

function validBody(overrides: Record<string, unknown> = {}) {
  return {
    latitude: -15.75,
    longitude: -47.875,
    current: { temperature_2m: 27.5, weather_code: 2 },
    daily: {
      time: ["2026-01-15", "2026-01-16", "2026-01-17", "2026-01-18", "2026-01-19"],
      weather_code: [2, 0, 3, 63, 95],
      temperature_2m_max: [30.2, 31, 28, 25, 29],
      temperature_2m_min: [18.4, 19, 17, 16, 18],
    },
    ...overrides,
  };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("getForecast (CA5, CA7, CA8)", () => {
  it("chama /v1/forecast com os parâmetros corretos, arredonda e devolve a coordenada pedida", async () => {
    vi.stubEnv("OPEN_METEO_URL", "http://127.0.0.1:3102");
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(
      Response.json(
        validBody({
          current: { temperature_2m: -0.4, weather_code: 2 },
          daily: {
            time: ["2026-01-15", "2026-01-16"],
            weather_code: [2, null],
            temperature_2m_max: [27.5, null],
            temperature_2m_min: [-2.6, null],
          },
        }),
      ),
    );

    const result = await getForecast(LOCATION, { fetcher });

    expect(fetcher).toHaveBeenCalledTimes(1);
    const [rawUrl, init] = fetcher.mock.calls[0];
    const url = new URL(String(rawUrl));
    expect(url.origin).toBe("http://127.0.0.1:3102");
    expect(url.pathname).toBe("/v1/forecast");
    expect(url.searchParams.get("latitude")).toBe("-15.79");
    expect(url.searchParams.get("longitude")).toBe("-47.88");
    expect(url.searchParams.get("timezone")).toBe("America/Sao_Paulo");
    expect(url.searchParams.get("forecast_days")).toBe("5");
    expect(url.searchParams.get("current")).toBe("temperature_2m,weather_code");
    expect(url.searchParams.get("daily")).toBe(
      "weather_code,temperature_2m_max,temperature_2m_min",
    );
    expect(init?.signal).toBeInstanceOf(AbortSignal);

    expect(result).toEqual({
      location: {
        latitude: -15.79,
        longitude: -47.88,
        timeZone: "America/Sao_Paulo",
      },
      current: { temperature: 0, condition: "partly-cloudy" },
      today: { min: -3, max: 28 },
      days: [
        { date: "2026-01-15", condition: "partly-cloudy", min: -3, max: 28 },
        { date: "2026-01-16", condition: "unknown", min: null, max: null },
      ],
    });
    expect(Object.is(result.current.temperature, -0)).toBe(false);
  });

  it("limita a resposta a no máximo 5 dias", async () => {
    const body = validBody({
      daily: {
        time: [
          "2026-01-15",
          "2026-01-16",
          "2026-01-17",
          "2026-01-18",
          "2026-01-19",
          "2026-01-20",
        ],
        weather_code: [0, 0, 0, 0, 0, 0],
        temperature_2m_max: [30, 30, 30, 30, 30, 30],
        temperature_2m_min: [20, 20, 20, 20, 20, 20],
      },
    });
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(Response.json(body));

    const result = await getForecast(LOCATION, { fetcher });
    expect(result.days).toHaveLength(5);
  });

  it("traduz 429 em rate_limited", async () => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 429 }));
    await expect(getForecast(LOCATION, { fetcher })).rejects.toMatchObject({
      name: "WeatherError",
      code: "rate_limited",
    });
  });

  it("traduz 5xx e erro de rede em unavailable", async () => {
    const fetcher500 = vi.fn<typeof fetch>().mockResolvedValue(new Response("", { status: 503 }));
    await expect(getForecast(LOCATION, { fetcher: fetcher500 })).rejects.toMatchObject({
      code: "unavailable",
    });

    const fetcherNet = vi.fn<typeof fetch>().mockRejectedValue(new Error("ECONNREFUSED"));
    await expect(getForecast(LOCATION, { fetcher: fetcherNet })).rejects.toMatchObject({
      code: "unavailable",
    });
  });

  it.each([
    ["400 da API", new Response(JSON.stringify({ error: true, reason: "bad" }), { status: 400 })],
    ["JSON inválido", new Response("{nao-json", { status: 200 })],
    ["zero dias", Response.json(validBody({ daily: { time: [], weather_code: [], temperature_2m_max: [], temperature_2m_min: [] } }))],
    [
      "arrays de tamanhos diferentes",
      Response.json(
        validBody({
          daily: {
            time: ["2026-01-15", "2026-01-16"],
            weather_code: [0],
            temperature_2m_max: [30, 31],
            temperature_2m_min: [20, 21],
          },
        }),
      ),
    ],
    [
      "data fora de AAAA-MM-DD",
      Response.json(
        validBody({
          daily: {
            time: ["15/01/2026"],
            weather_code: [0],
            temperature_2m_max: [30],
            temperature_2m_min: [20],
          },
        }),
      ),
    ],
    [
      "current sem número finito",
      Response.json(validBody({ current: { temperature_2m: null, weather_code: 0 } })),
    ],
    [
      "primeiro dia com mínima null",
      Response.json(
        validBody({
          daily: {
            time: ["2026-01-15"],
            weather_code: [0],
            temperature_2m_max: [30],
            temperature_2m_min: [null],
          },
        }),
      ),
    ],
  ])("traduz %s em invalid_response", async (_, response) => {
    const fetcher = vi.fn<typeof fetch>().mockResolvedValue(response);
    await expect(getForecast(LOCATION, { fetcher })).rejects.toBeInstanceOf(WeatherError);
    await expect(getForecast(LOCATION, { fetcher })).rejects.toMatchObject({
      code: "invalid_response",
    });
  });
});
