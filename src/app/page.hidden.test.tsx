import { render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";

import Home from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));
vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));
// Configuração com todos os painéis ocultos (CA6).
vi.mock("./panels", async (importOriginal) => {
  const original = await importOriginal<typeof import("./panels")>();
  return {
    ...original,
    defaultPanelConfig: { order: [], hidden: ["today", "agenda", "tasks"], initial: "today" },
  };
});

test("com todos os painéis ocultos, a página mostra o estado vazio, sem setas nem pontos", async () => {
  render(await Home());

  expect(screen.getByText("Nenhum painel para mostrar.")).toBeDefined();
  expect(screen.queryByRole("button", { name: "Painel anterior" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Próximo painel" })).toBeNull();
  expect(screen.queryAllByRole("button", { name: /^Ir para o painel/ })).toHaveLength(0);
  expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
});
