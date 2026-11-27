import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import type { WeatherResponse } from "@/lib/weather/types";

import { WeatherSummary } from "./weather-summary";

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

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("WeatherSummary (CA12, CA13, CA14)", () => {
  it("sem local mostra mensagem e link Configurar sem chamar /api/weather", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(
      <RefreshRuntimeProvider userId="sum-1">
        <WeatherSummary location={null} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByText("Local do clima não configurado.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Configurar" }).getAttribute("href")).toBe("/settings");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("com local mostra ícone, temperatura atual, mínima, máxima e nome", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(FORECAST)));

    render(
      <RefreshRuntimeProvider userId="sum-2">
        <WeatherSummary location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByRole("img", { name: "Parcialmente nublado" })).toBeTruthy();
    expect(screen.getByText("28°")).toBeTruthy();
    expect(screen.getByText("↓ 18°")).toBeTruthy();
    expect(screen.getByText("↑ 30°")).toBeTruthy();
    expect(screen.getByText("Brasília")).toBeTruthy();
  });

  it("em falha sem dado mostra Clima indisponível.", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "weather_unavailable" }, { status: 502 })),
    );

    render(
      <RefreshRuntimeProvider userId="sum-3">
        <WeatherSummary location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByText("Clima indisponível.")).toBeTruthy();
  });
});
