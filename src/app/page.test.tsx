import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { resetE2EPanelFaults } from "@/components/carousel/e2e-panel-fault";
import { requireSession } from "@/lib/auth/session";
import { getCurrentPreferences } from "@/lib/preferences/current";
import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";
import { DEFAULT_POMODORO_DURATIONS } from "@/lib/preferences/pomodoro-durations";
import { DEFAULT_PRODUCTIVITY_ALERTS } from "@/lib/preferences/productivity-alerts";
import { createFakeStorage } from "@/test/fake-storage";

import Home from "./page";

vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));
vi.mock("@/lib/productivity/store", () => ({
  readProductivity: vi.fn(async () => ({
    pomodoro: {
      mode: "focus",
      status: "idle",
      durationMs: 1_500_000,
      endsAt: null,
      remainingMs: null,
      completedFocus: 0,
    },
    timer: {
      status: "idle",
      durationMs: 300_000,
      endsAt: null,
      remainingMs: null,
    },
    durations: { focus: 25, shortBreak: 5, longBreak: 15 },
    serverNow: "2026-12-01T22:00:00.000Z",
  })),
}));
vi.mock("@/lib/preferences/current", () => ({
  getCurrentPreferences: vi.fn(async () => ({
    theme: "dark",
    accent: "green",
    panels: { order: ["today", "agenda", "tasks"], hidden: [], initial: "today" },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
    productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
    attentionRepos: [],
    identity: "cockpit",
    accentChoice: "identity",
    invalid: [],
  })),
}));

// O painel Tarefas busca com `fetch` quando é o atual: aqui o jsdom não pode sair para a rede.
const fetchFake = vi.fn(async () => new Response("{}", { status: 500 }));

beforeEach(() => {
  fetchFake.mockClear();
  vi.stubGlobal("fetch", fetchFake);
});

afterEach(() => {
  cleanup();
  resetE2EPanelFaults();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// Só os grupos que são painéis do carrossel: um painel pode ter grupos próprios.
function panelGroups() {
  return screen
    .getAllByRole("group", { hidden: true })
    .filter((group) => group.getAttribute("aria-roledescription") === "painel");
}

test("a página inicial liga o runtime ao usuário da sessão", async () => {
  const storage = createFakeStorage({
    "skopia:cache:user-1:demo": "1",
    "skopia:cache:other:demo": "1",
  });
  vi.spyOn(window, "localStorage", "get").mockReturnValue(storage);

  render(await Home());

  expect(storage.getItem("skopia:cache:user-1:demo")).toBe("1");
  expect(storage.getItem("skopia:cache:other:demo")).toBeNull();
});

test("a página inicial mostra o carrossel com os painéis e o link Configurações", async () => {
  render(await Home());

  expect(screen.getByRole("region", { name: "Painéis" })).toBeDefined();
  const groups = panelGroups();
  expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
    "1 de 8: Hoje",
    "2 de 8: Agenda",
    "3 de 8: Tarefas",
    "4 de 8: Clima",
    "5 de 8: Produtividade",
    "6 de 8: Spotify",
    "7 de 8: Mapa Windy",
    "8 de 8: Atenção",
  ]);
  expect(
    groups
      .filter((group) => !group.hasAttribute("inert"))
      .map((group) => group.querySelector("h2")?.textContent),
  ).toEqual(["Hoje"]);
  expect(
    screen
      .getAllByRole("button", { name: /^Ir para o painel/ })
      .filter((dot) => dot.getAttribute("aria-current") === "true")
      .map((dot) => dot.getAttribute("aria-label")),
  ).toEqual(["Ir para o painel Hoje"]);
  expect(screen.getByRole("link", { name: "Configurações" }).getAttribute("href")).toBe(
    "/settings",
  );
  expect(screen.queryByRole("button", { name: "Sair" })).toBeNull();
  // Com Hoje na tela, as fontes dele (compartilhadas com Agenda e Tarefas) iniciam a busca;
  // Produtividade, Spotify e Atenção, fora da tela e sem outro assinante, ficam pausadas e não buscam.
  expect(
    screen.getAllByRole("status", { hidden: true }).map((status) => status.textContent),
  ).toEqual([
    "Carregando…",
    "Carregando…",
    "Carregando…",
    "Carregando…",
    "Pausado",
    "Pausado",
    "Pausado",
  ]);
  expect(fetchFake).toHaveBeenCalledTimes(2);
  expect(requireSession).toHaveBeenCalledOnce();
});

test("a página inicial segue a ordem, os ocultos e o painel inicial das preferências (CA6)", async () => {
  vi.mocked(getCurrentPreferences).mockResolvedValueOnce({
    theme: "dark",
    accent: "green",
    panels: { order: ["tasks", "today", "agenda"], hidden: ["agenda"], initial: "today" },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    pomodoroDurations: DEFAULT_POMODORO_DURATIONS,
    productivityAlerts: DEFAULT_PRODUCTIVITY_ALERTS,
    attentionRepos: [],
    identity: "cockpit",
    accentChoice: "identity",
    invalid: [],
  });

  render(await Home());

  expect(panelGroups().map((group) => group.getAttribute("aria-label"))).toEqual([
    "1 de 7: Tarefas",
    "2 de 7: Hoje",
    "3 de 7: Clima",
    "4 de 7: Produtividade",
    "5 de 7: Spotify",
    "6 de 7: Mapa Windy",
    "7 de 7: Atenção",
  ]);
  expect(
    screen
      .getAllByRole("button", { name: /^Ir para o painel/ })
      .filter((dot) => dot.getAttribute("aria-current") === "true")
      .map((dot) => dot.getAttribute("aria-label")),
  ).toEqual(["Ir para o painel Hoje"]);
});

test("ignora e2eFailPanel fora de E2E_TEST=1 e renderiza o painel normalmente (CA9)", async () => {
  vi.stubEnv("E2E_TEST", "");

  render(await Home({ searchParams: Promise.resolve({ e2eFailPanel: "today" }) }));

  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getByRole("heading", { name: "Hoje" })).toBeDefined();
});

test.each(["", "inexistente", "<script>alert(1)</script>"])(
  "sob E2E_TEST=1, valor inválido ou malicioso (%s) em e2eFailPanel não derruba nenhum painel (CA9)",
  async (value) => {
    vi.stubEnv("E2E_TEST", "1");

    const { container } = render(
      await Home({ searchParams: Promise.resolve({ e2eFailPanel: value }) }),
    );

    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByRole("heading", { name: "Hoje" })).toBeDefined();
    expect(container.querySelector("script")).toBeNull();
  },
);
