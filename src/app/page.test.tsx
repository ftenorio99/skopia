import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";

import { requireSession } from "@/lib/auth/session";
import { createFakeStorage } from "@/test/fake-storage";

import Home from "./page";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn(), refresh: vi.fn() }) }));
vi.mock("@/lib/auth/client", () => ({ authClient: { signOut: vi.fn() } }));
vi.mock("@/lib/auth/session", () => ({
  requireSession: vi.fn(async () => ({ user: { id: "user-1" } })),
}));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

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

test("a página inicial mostra o carrossel com os painéis de exemplo e o botão Sair", async () => {
  render(await Home());

  expect(screen.getByRole("region", { name: "Painéis" })).toBeDefined();
  const groups = screen.getAllByRole("group", { hidden: true });
  expect(groups.map((group) => group.getAttribute("aria-label"))).toEqual([
    "1 de 3: Hoje",
    "2 de 3: Agenda",
    "3 de 3: Tarefas",
  ]);
  expect(
    groups.filter((group) => !group.hasAttribute("inert")).map((group) => group.textContent),
  ).toEqual(["HojeEm construção."]);
  expect(
    screen
      .getAllByRole("button", { name: /^Ir para o painel/ })
      .filter((dot) => dot.getAttribute("aria-current") === "true")
      .map((dot) => dot.getAttribute("aria-label")),
  ).toEqual(["Ir para o painel Hoje"]);
  expect(screen.getByRole("button", { name: "Sair" })).toBeDefined();
  expect(screen.queryByRole("status", { hidden: true })).toBeNull();
  expect(requireSession).toHaveBeenCalledOnce();
});
