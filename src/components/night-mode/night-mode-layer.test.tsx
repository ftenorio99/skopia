import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import type { WeatherLocation } from "@/lib/preferences/weather-location";

import { NightModeLayer } from "./night-mode-layer";

const NOW = new Date(2026, 0, 15, 22, 30, 0);
const BRASILIA: WeatherLocation = {
  name: "Brasília",
  latitude: -15.79,
  longitude: -47.88,
  timeZone: "America/Sao_Paulo",
};
const BODY = {
  location: { latitude: -15.79, longitude: -47.88, timeZone: "America/Sao_Paulo" },
  current: { temperature: 28, condition: "partly-cloudy" },
  today: { min: 18, max: 30 },
  days: [],
};

beforeEach(() => {
  window.localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn(async () => new Response(JSON.stringify(BODY), { status: 200 })),
  );
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it("mostra relógio, data, aviso sem local e o link de Configurações (CA6, CA13)", () => {
  render(<NightModeLayer now={NOW} weatherLocation={null} userId="A" />);

  expect(screen.getByRole("region", { name: "Modo noturno" })).toBeDefined();
  expect(screen.getByText("22:30")).toBeDefined();
  expect(screen.getByText(/janeiro/)).toBeDefined();
  expect(screen.getByText("Local do clima não configurado.")).toBeDefined();
  const link = screen.getByRole("link", { name: "Configurações" });
  expect(link.getAttribute("href")).toBe("/settings");
  expect(fetch).not.toHaveBeenCalled();
});

it("com local, mostra temperatura, mínima, máxima e a hora da última atualização (CA14)", async () => {
  render(<NightModeLayer now={NOW} weatherLocation={BRASILIA} userId="A" />);

  expect(await screen.findByText("28°")).toBeDefined();
  expect(screen.getByText("↓ 18°")).toBeDefined();
  expect(screen.getByText("↑ 30°")).toBeDefined();
  expect(screen.getByText(/Atualizado às/)).toBeDefined();
  expect(screen.getByRole("img", { name: "Parcialmente nublado" })).toBeDefined();
});

it("com falha e sem dado, mostra Clima indisponível (CA13)", async () => {
  vi.mocked(fetch).mockResolvedValueOnce(
    new Response(JSON.stringify({ error: "weather_unavailable" }), { status: 502 }),
  );
  render(<NightModeLayer now={NOW} weatherLocation={BRASILIA} userId="B" />);

  expect(await screen.findByText("Clima indisponível.")).toBeDefined();
  expect(screen.getByText("22:30")).toBeDefined();
});

it("aplica os quatro safe-area-inset-* independentemente na camada noturna (CA6)", () => {
  render(<NightModeLayer now={NOW} weatherLocation={null} userId="A" />);

  const region = screen.getByRole("region", { name: "Modo noturno" });
  const classes = region.className.split(/\s+/);

  expect(classes).toContain("pt-[max(1rem,env(safe-area-inset-top))]");
  expect(classes).toContain("pr-[max(1rem,env(safe-area-inset-right))]");
  expect(classes).toContain("pb-[max(1rem,env(safe-area-inset-bottom))]");
  expect(classes).toContain("pl-[max(1rem,env(safe-area-inset-left))]");
  expect(region.className).not.toContain("px-[max(1rem,env(safe-area-inset-left))]");
});
