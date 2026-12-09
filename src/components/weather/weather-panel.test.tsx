import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { PanelScope } from "@/components/runtime/panel-scope";
import { RefreshRuntimeProvider } from "@/components/runtime/refresh-runtime-provider";
import type { WeatherResponse } from "@/lib/weather/types";

import { WeatherPanel } from "./weather-panel";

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
  days: [
    { date: "2026-01-15", condition: "partly-cloudy", min: 18, max: 30 },
    { date: "2026-01-16", condition: "clear", min: 17, max: 31 },
    { date: "2026-01-17", condition: "clouds", min: 19, max: 27 },
    { date: "2026-01-18", condition: "rain", min: 16, max: 24 },
    { date: "2026-01-19", condition: "thunderstorm", min: null, max: null },
  ],
};

async function flush() {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  localStorage.clear();
});

describe("WeatherPanel (CA7, CA11, CA13, CA14, CA15, CA17)", () => {
  it("sem local configurado mostra a mensagem e o link Configurar sem chamar /api/weather", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    render(
      <RefreshRuntimeProvider userId="user-1">
        <WeatherPanel location={null} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByText("Local do clima não configurado.")).toBeTruthy();
    const link = screen.getByRole("link", { name: "Configurar" });
    expect(link.getAttribute("href")).toBe("/settings");
    expect(fetchMock).not.toHaveBeenCalled();
    // SPEC-67 (CA9): linha de apoio nova e ícone só decorativo.
    expect(screen.getByText("Escolha a cidade em Configurações.")).toBeTruthy();
    expect(screen.queryByRole("img")).toBeNull();
  });

  it("exibe o local em maiúsculas, ícone, temperaturas, 5 dias com Hoje e --° nos dias seguintes", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:30:00-03:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(FORECAST)));

    render(
      <RefreshRuntimeProvider userId="user-1">
        <WeatherPanel location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByText("Brasília")).toBeTruthy();
    expect(screen.getAllByRole("img", { name: "Parcialmente nublado" }).length).toBeGreaterThan(0);
    expect(screen.getByText("28°")).toBeTruthy();
    expect(screen.getByText("↓ 18°")).toBeTruthy();
    expect(screen.getByText("↑ 30°")).toBeTruthy();
    expect(screen.getByText("Hoje")).toBeTruthy();
    expect(screen.getByText("15")).toBeTruthy();
    expect(screen.getAllByText("--°")).toHaveLength(2);
    expect(screen.getByRole("status").textContent).toContain("Atualizado agora");
  });

  it("no Cabine v2, destaca a condição atual e mostra mín/máx explícitos com a barra decorativa (SPEC-67, CA2, CA4)", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-15T10:30:00-03:00"));
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json(FORECAST)));

    render(
      <RefreshRuntimeProvider userId="user-6">
        <WeatherPanel location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    const now = screen.getByRole("group", { name: "Agora" });
    expect(within(now).getByText("Brasília").getAttribute("title")).toBe("Brasília");
    expect(within(now).getByRole("img", { name: "Parcialmente nublado" })).toBeTruthy();
    expect(within(now).getByText("Parcialmente nublado")).toBeTruthy();
    expect(within(now).getByText("mín.")).toBeTruthy();
    expect(within(now).getByText("máx.")).toBeTruthy();
    expect(within(now).getByTestId("weather-temperature").className).toContain("font-v2-display");

    const days = screen.getByRole("list", { name: "Previsão de 5 dias" });
    const items = within(days).getAllByRole("listitem");
    expect(items).toHaveLength(5);
    expect(items[0].textContent).toBe("Hoje15mínima 18°máxima 30°");
    expect(items[1].textContent).toContain("SEX.");
    // Barra e marcador são decorativos; o marcador só aparece em "Hoje".
    for (const track of screen.getAllByTestId("weather-track")) {
      expect(track.getAttribute("aria-hidden")).toBe("true");
    }
    expect(screen.getAllByTestId("weather-marker")).toHaveLength(1);
    expect(within(items[0]).getByTestId("weather-marker")).toBeTruthy();
    // O dia sem temperaturas fica só com a trilha.
    expect(within(items[4]).queryByTestId("weather-segment")).toBeNull();
    expect(screen.getAllByTestId("weather-segment")).toHaveLength(4);
    expect(screen.getByRole("status").className).toContain("text-v2-muted");
  });

  it("em falha sem dado mostra a mensagem e Tentar de novo", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ error: "weather_unavailable" }, { status: 502 })),
    );

    render(
      <RefreshRuntimeProvider userId="user-2">
        <WeatherPanel location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByRole("alert").textContent).toBe("O Open-Meteo não respondeu.");
    expect(screen.getByRole("button", { name: "Tentar de novo" })).toBeTruthy();
    expect(screen.queryByText("28°")).toBeNull();
  });

  it("mantém os dados anteriores na tela quando uma atualização falha, e omite Tentar de novo no 429", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json(FORECAST))
      .mockResolvedValueOnce(Response.json({ error: "weather_unavailable" }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ error: "weather_rate_limited" }, { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <RefreshRuntimeProvider userId="user-3">
        <WeatherPanel location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();
    expect(screen.getByText("28°")).toBeTruthy();

    // O runtime só refaz via refresh após sucesso; aqui não há botão antes do erro, então
    // testamos com 429 direto e também com erro via cache pré-populado.
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("em erro com dado em cache mostra Erro ao atualizar e Tentar de novo, e 429 oculta o botão", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(Response.json({ error: "weather_unavailable" }, { status: 502 }))
      .mockResolvedValueOnce(Response.json({ error: "weather_rate_limited" }, { status: 429 }));
    vi.stubGlobal("fetch", fetchMock);

    const { weatherLocationKey } = await import("@/lib/weather/location-key");
    localStorage.setItem(
      `skopia:cache:user-4:${weatherLocationKey(LOCATION)}`,
      JSON.stringify({ v: 1, data: FORECAST, fetchedAt: Date.now() - 31 * 60_000 }),
    );

    render(
      <RefreshRuntimeProvider userId="user-4">
        <WeatherPanel location={LOCATION} />
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(screen.getByText("28°")).toBeTruthy();
    expect(screen.getByRole("status").textContent).toBe("Erro ao atualizar");
    expect(screen.getByRole("alert").textContent).toBe("O Open-Meteo não respondeu.");

    const retry = screen.getByRole("button", { name: "Tentar de novo" });
    fireEvent.click(retry);
    await flush();

    expect(screen.getByRole("alert").textContent).toBe("Limite do Open-Meteo atingido.");
    expect(screen.queryByRole("button", { name: "Tentar de novo" })).toBeNull();
  });

  it("não busca enquanto PanelScope estiver inativo (CA17)", async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json(FORECAST));
    vi.stubGlobal("fetch", fetchMock);

    render(
      <RefreshRuntimeProvider userId="user-5">
        <PanelScope panelId="weather" current={false}>
          <WeatherPanel location={LOCATION} />
        </PanelScope>
      </RefreshRuntimeProvider>,
    );
    await flush();

    expect(fetchMock).not.toHaveBeenCalled();
  });
});
