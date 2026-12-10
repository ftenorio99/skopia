import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";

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
// Configuração com todos os painéis ocultos (CA6 da SPEC-8): um dado antigo, já que o salvar
// de /settings recusa esse caso (SPEC-10).
vi.mock("@/lib/preferences/current", () => ({
  getCurrentPreferences: vi.fn(async () => ({
    theme: "dark",
    accent: "green",
    panels: {
      order: [],
      hidden: [
        "today",
        "agenda",
        "tasks",
        "weather",
        "productivity",
        "spotify",
        "windy",
        "attention",
      ],
      initial: "today",
    },
    clocks: [],
    weatherLocation: null,
    nightMode: DEFAULT_NIGHT_MODE,
    invalid: [],
  })),
}));

test("com todos os painéis ocultos, a página mostra o estado vazio, sem setas nem pontos", async () => {
  render(await Home());

  expect(screen.getByText("Nenhum painel para mostrar.")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Painel anterior" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Próximo painel" })).toBeNull();
  expect(screen.queryAllByRole("button", { name: /^Ir para o painel/ })).toHaveLength(0);
  expect(screen.getByRole("link", { name: "Configurações" })).toBeDefined();
});
