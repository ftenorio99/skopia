import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import { DEFAULT_NIGHT_MODE } from "@/lib/preferences/night-mode";

import Home from "./page";

vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));
// Configuração com todos os painéis ocultos (CA6 da SPEC-8): um dado antigo, já que o salvar
// de /settings recusa esse caso (SPEC-10).
vi.mock("@/lib/preferences/current", () => ({
  getCurrentPreferences: vi.fn(async () => ({
    theme: "dark",
    accent: "green",
    panels: {
      order: [],
      hidden: ["today", "agenda", "tasks", "weather", "productivity"],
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
