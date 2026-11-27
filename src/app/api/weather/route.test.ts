// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";

import { requireSession, type Session } from "@/lib/auth/session";
import { getUserPreferences } from "@/lib/preferences/store";
import { getForecast } from "@/lib/weather/client";
import { WeatherError, type WeatherErrorCode } from "@/lib/weather/errors";
import type { WeatherResponse } from "@/lib/weather/types";

import { GET } from "./route";

vi.mock("@/lib/auth/session", () => ({ requireSession: vi.fn() }));
vi.mock("@/lib/preferences/store", () => ({ getUserPreferences: vi.fn() }));
vi.mock("@/lib/weather/client", () => ({ getForecast: vi.fn() }));

const LOCATION = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};

const FORECAST: WeatherResponse = {
  location: { latitude: -15.79, longitude: -47.88, timeZone: "America/Sao_Paulo" },
  current: { temperature: 28, condition: "partly-cloudy" },
  today: { min: 18, max: 30 },
  days: [{ date: "2026-01-15", condition: "partly-cloudy", min: 18, max: 30 }],
};

const makeRequest = () => new Request("http://localhost/api/weather");

beforeEach(() => {
  vi.mocked(requireSession)
    .mockReset()
    .mockResolvedValue({ user: { id: "user-1" } } as Session);
  vi.mocked(getUserPreferences)
    .mockReset()
    .mockResolvedValue({
      theme: null,
      accent: null,
      panels: null,
      clocks: null,
      weatherLocation: LOCATION,
    });
  vi.mocked(getForecast).mockReset().mockResolvedValue(FORECAST);
});

describe("GET /api/weather (CA5, CA8, CA22)", () => {
  it("sem sessão responde 401 unauthorized sem chamar getForecast", async () => {
    vi.mocked(requireSession).mockRejectedValue(new Error("Não autenticado"));

    const response = await GET(makeRequest());

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "unauthorized" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(getForecast).not.toHaveBeenCalled();
  });

  it("sem local salvo responde 503 weather_not_configured sem chamar getForecast", async () => {
    vi.mocked(getUserPreferences).mockResolvedValue(undefined);

    const response = await GET(makeRequest());

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "weather_not_configured" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(getForecast).not.toHaveBeenCalled();
  });

  it("com sessão e local salvo responde 200 com a previsão e Cache-Control: no-store", async () => {
    const response = await GET(makeRequest());

    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("no-store");
    expect(await response.json()).toEqual(FORECAST);
    expect(getForecast).toHaveBeenCalledWith(
      LOCATION,
      expect.objectContaining({ signal: expect.any(AbortSignal) }),
    );
  });

  it.each<[WeatherErrorCode, number, string]>([
    ["not_configured", 503, "weather_not_configured"],
    ["rate_limited", 429, "weather_rate_limited"],
    ["unavailable", 502, "weather_unavailable"],
    ["invalid_response", 502, "weather_invalid_response"],
  ])("traduz WeatherError(%s) em %i %s", async (code, status, error) => {
    vi.mocked(getForecast).mockRejectedValue(new WeatherError(code));

    const response = await GET(makeRequest());

    expect(response.status).toBe(status);
    expect(await response.json()).toEqual({ error });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });

  it("erro inesperado responde 500 internal", async () => {
    vi.mocked(getForecast).mockRejectedValue(new Error("boom"));

    const response = await GET(makeRequest());

    expect(response.status).toBe(500);
    expect(await response.json()).toEqual({ error: "internal" });
    expect(response.headers.get("Cache-Control")).toBe("no-store");
  });
});
